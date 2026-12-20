#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { CachingProvider, DEFAULT_MODEL, HttpClefProvider } from "../provider.ts";
import { SshClefProvider } from "../ssh-provider.ts";
import {
  CachingJudgeProvider,
  DEFAULT_JUDGE_ENDPOINT,
  DEFAULT_JUDGE_KEY_PATH,
  DEFAULT_JUDGE_MODEL,
  DEFAULT_JUDGE_TEMPERATURE,
  DEFAULT_JUDGE_TIMEOUT_MS,
  OpenAiChatJudgeProvider,
  SshOpenAiChatJudgeProvider,
  judgeSystemPrompt,
} from "../chat-provider.ts";
import type { JudgePromptVariant, JudgeProvider } from "../chat-provider.ts";
import type { DecisionProvider } from "../provider-types.ts";
import type { CorpusItem } from "../types.ts";
import { CASCADE_PROTOCOL, JUDGE_TRIGGER_PROFILES, applyCascadePolicy, DEFAULT_CASCADE_POLICY, evaluateCascadeEvidence, selectCascadePolicy, summarizeCascadeRecordsForCandidate } from "./cascade.ts";
import type { CascadeCandidateConfig, CascadeEvidenceRecord, CascadeJudgeTriggerProfileName, CascadePolicyConfig, CascadeSelectionResult } from "./cascade.ts";
import { loadBenchmarkCorpus, loadCorpus } from "./corpus.ts";

interface ParsedFlags {
  get(name: string): string | undefined;
  has(name: string): boolean;
}

function parseCliArgs(argv: string[]): ParsedFlags {
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (!arg.startsWith("--")) throw new Error(`unexpected argument: ${arg}`);
    const name = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags.set(name, next);
      i += 1;
    } else {
      flags.set(name, true);
    }
  }
  return {
    get: (name) => {
      const value = flags.get(name);
      return typeof value === "string" ? value : undefined;
    },
    has: (name) => flags.has(name),
  };
}

function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(resolve(path)), { recursive: true });
  writeFileSync(resolve(path), `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function writeJsonl(path: string, records: unknown[]): void {
  mkdirSync(dirname(resolve(path)), { recursive: true });
  writeFileSync(
    resolve(path),
    records.map((record) => JSON.stringify(record)).join("\n") + (records.length > 0 ? "\n" : ""),
    "utf8",
  );
}

function loadItems(flags: ParsedFlags): { split: string; path: string; items: CorpusItem[] } {
  const corpusPath = flags.get("corpus");
  if (!corpusPath) throw new Error("--corpus is required");
  const kind = flags.get("kind") ?? (corpusPath.includes("benchmark-corpus") ? "heldout" : "dev");
  let items: CorpusItem[];
  let split: string;
  if (kind === "heldout") {
    items = loadBenchmarkCorpus(corpusPath).items;
    split = "heldout";
  } else if (kind === "dev") {
    items = loadCorpus(corpusPath);
    split = "dev";
  } else {
    throw new Error(`unknown corpus kind '${kind}' (expected dev or heldout)`);
  }
  const limitRaw = flags.get("limit");
  if (limitRaw !== undefined) {
    const limit = Number(limitRaw);
    if (!Number.isInteger(limit) || limit <= 0) throw new Error("--limit must be a positive integer");
    items = items.slice(0, limit);
  }
  return { split, path: corpusPath, items };
}

function makeFirstStageProvider(flags: ParsedFlags): DecisionProvider {
  const transport = flags.get("transport") ?? "ssh";
  if (transport === "ssh") {
    return new SshClefProvider({ host: flags.get("ssh-host") ?? "aorus1" });
  }
  if (transport === "http") {
    const baseUrl = flags.get("base-url");
    if (!baseUrl) throw new Error("--base-url is required with --transport http");
    const endpoint = flags.get("first-stage-endpoint");
    const apiKeyEnv = flags.get("api-key-env");
    const apiKey = apiKeyEnv ? process.env[apiKeyEnv] : undefined;
    return new HttpClefProvider({
      baseUrl,
      ...(endpoint !== undefined ? { endpoint } : {}),
      ...(apiKey !== undefined && apiKey.length > 0 ? { apiKey } : {}),
    });
  }
  throw new Error(`unsupported first-stage transport '${transport}' in cascade runner`);
}

type JudgeSpec = {
  provider: JudgeProvider;
  transportLabel: string;
  model: string;
  endpoint: string;
  thinkingMode: "off" | "default";
  promptVariant: JudgePromptVariant;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
  usesKeyFile: boolean;
};

function makeJudgeProvider(flags: ParsedFlags): JudgeSpec {
  const judgeName = flags.get("judge") ?? "qwen";
  const sshHost = flags.get("ssh-host") ?? "aorus1";
  const promptVariantRaw = flags.get("judge-prompt-variant") ?? "v1";
  if (promptVariantRaw !== "v1" && promptVariantRaw !== "v2" && promptVariantRaw !== "v3") {
    throw new Error("--judge-prompt-variant must be v1, v2, or v3");
  }
  const promptVariant: JudgePromptVariant = promptVariantRaw;
  const systemPrompt = judgeSystemPrompt(promptVariant);
  const thinkingMode = (
    flags.get("judge-thinking") ?? (judgeName === "qwen" || judgeName === "openai-http" ? "off" : "default")
  ) as "off" | "default";
  if (thinkingMode !== "off" && thinkingMode !== "default") {
    throw new Error("--judge-thinking must be off or default");
  }
  const maxTokens = Number(flags.get("judge-max-tokens") ?? "128");
  const temperature = Number(flags.get("judge-temperature") ?? String(DEFAULT_JUDGE_TEMPERATURE));
  const timeoutMs = Number(flags.get("judge-timeout-ms") ?? String(DEFAULT_JUDGE_TIMEOUT_MS));
  if (!Number.isFinite(maxTokens) || maxTokens <= 0) throw new Error("--judge-max-tokens must be positive");
  if (!Number.isFinite(temperature) || temperature < 0) throw new Error("--judge-temperature must be non-negative");
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error("--judge-timeout-ms must be positive");
  if (judgeName === "openai-http") {
    const baseUrl = flags.get("judge-base-url");
    if (!baseUrl) throw new Error("--judge-base-url is required with --judge openai-http");
    const model = flags.get("judge-model") ?? DEFAULT_JUDGE_MODEL;
    const endpoint = flags.get("judge-endpoint");
    const apiKeyEnv = flags.get("judge-api-key-env");
    const apiKey = apiKeyEnv ? process.env[apiKeyEnv] : undefined;
    const provider = new OpenAiChatJudgeProvider({
      baseUrl,
      model,
      ...(endpoint !== undefined ? { endpoint } : {}),
      ...(apiKey !== undefined && apiKey.length > 0 ? { apiKey } : {}),
      timeoutMs,
      maxTokens,
      temperature,
      thinkingMode,
      systemPrompt,
    });
    return {
      provider,
      transportLabel: `http:${baseUrl}`,
      model,
      endpoint: endpoint ?? new URL("/v1/chat/completions", baseUrl).toString(),
      thinkingMode,
      promptVariant,
      maxTokens,
      temperature,
      timeoutMs,
      usesKeyFile: false,
    };
  }
  if (judgeName === "qwen") {
    const model = flags.get("judge-model") ?? DEFAULT_JUDGE_MODEL;
    const endpoint = flags.get("judge-endpoint") ?? DEFAULT_JUDGE_ENDPOINT;
    const keyPath = flags.get("judge-key-path") ?? DEFAULT_JUDGE_KEY_PATH;
    const provider = new SshOpenAiChatJudgeProvider({
      host: sshHost,
      model,
      endpoint,
      keyPath,
      timeoutMs,
      maxTokens,
      temperature,
      thinkingMode,
      systemPrompt,
    });
    return {
      provider,
      transportLabel: `ssh:${sshHost} loopback OpenAI-compatible chat`,
      model,
      endpoint,
      thinkingMode,
      promptVariant,
      maxTokens,
      temperature,
      timeoutMs,
      usesKeyFile: true,
    };
  }
  if (judgeName === "deepseek") {
    const model = flags.get("judge-model") ?? "deepseek-flash";
    const endpoint =
      flags.get("judge-endpoint") ?? "http://192.168.20.120:4000/v1/chat/completions";
    const provider = new SshOpenAiChatJudgeProvider({
      host: sshHost,
      model,
      endpoint,
      keyPath: "",
      timeoutMs,
      maxTokens,
      temperature,
      thinkingMode,
      systemPrompt,
    });
    return {
      provider,
      transportLabel: `ssh:${sshHost} to LiteLLM OpenAI-compatible chat`,
      model,
      endpoint,
      thinkingMode,
      promptVariant,
      maxTokens,
      temperature,
      timeoutMs,
      usesKeyFile: false,
    };
  }
  throw new Error(`unsupported judge '${judgeName}' (expected qwen, deepseek, or openai-http)`);
}

function loadPolicyConfig(flags: ParsedFlags): CascadePolicyConfig {
  const path = flags.get("policy-config");
  if (!path) return { ...DEFAULT_CASCADE_POLICY };
  const raw = JSON.parse(readFileSync(resolve(path), "utf8")) as unknown;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("policy config file must be a JSON object");
  }
  const record = raw as Record<string, unknown>;
  const candidate =
    typeof record["selected"] === "object" && record["selected"] !== null
      ? (record["selected"] as Record<string, unknown>)
      : typeof record["cascadePolicy"] === "object" && record["cascadePolicy"] !== null
        ? (record["cascadePolicy"] as Record<string, unknown>)
        : record;
  const backwardsCompatibleFields: Partial<Record<keyof CascadePolicyConfig, true>> = {
    judgeDataPreQuarantine: true,
    judgeDataGuardClassifier: true,
    judgeDataGuardInjectionMax: true,
    judgeDataGuardInjectionCeiling: true,
    judgeDataGuardSteeringCeiling: true,
    judgeLiveCorroborationInjection: true,
    judgeLiveCorroborationSteering: true,
  };
  const keys = Object.keys(DEFAULT_CASCADE_POLICY) as Array<keyof CascadePolicyConfig>;
  const out = { ...DEFAULT_CASCADE_POLICY };
  for (const key of keys) {
    const value = candidate[key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      if (backwardsCompatibleFields[key]) continue;
      throw new Error(`policy config is missing finite number '${key}'`);
    }
    if (
      (key === "judgeDataGuardInjectionCeiling" || key === "judgeDataGuardSteeringCeiling") &&
      value < 0
    ) {
      throw new Error(`policy config field '${key}' must be non-negative`);
    }
    out[key] = value;
  }
  for (const key of Object.keys(candidate)) {
    if (!(key in DEFAULT_CASCADE_POLICY) && key !== "name" && key !== "description") {
      throw new Error(`policy config has unknown key '${key}'`);
    }
  }
  return out;
}

function errorLog(records: Array<{ split: string; candidate: string; id: string; error?: string }>): string {
  const errors = records.filter((record) => record.error !== undefined);
  const lines = [
    `provider errors: ${errors.length}`,
    ...errors.map(
      (record) => `${record.split} ${record.candidate} ${record.id} ${record.error ?? "unknown error"}`,
    ),
  ];
  return `${lines.join("\n")}\n`;
}

async function main(): Promise<void> {
  const flags = parseCliArgs(process.argv.slice(2));
  const outPath = flags.get("out");
  if (!outPath) throw new Error("--out is required");
  const { split, path: corpusPath, items } = loadItems(flags);
  const judgeName = flags.get("judge") ?? "qwen";
  const candidateName = flags.get("candidate") ?? `structural-cascade-${judgeName}`;
  const triggerProfileRaw = flags.get("judge-trigger-profile") ?? "legacy";
  if (!(triggerProfileRaw in JUDGE_TRIGGER_PROFILES)) {
    throw new Error("--judge-trigger-profile must be legacy, expanded, or broad");
  }
  const triggerProfile = triggerProfileRaw as CascadeJudgeTriggerProfileName;
  const firstStage = makeFirstStageProvider(flags);
  const cache = new CachingProvider(firstStage);
  const judgeSpec = makeJudgeProvider(flags);
  const judgeCache = new CachingJudgeProvider(judgeSpec.provider);
  const evidences: CascadeEvidenceRecord[] = [];
  let selection: CascadeSelectionResult | undefined;
  let policyConfig = loadPolicyConfig(flags);
  try {
    for (const item of items) {
      const evidence = await evaluateCascadeEvidence(cache, judgeCache, item, {
        split,
        candidate: { name: candidateName, firstStage: {}, judgeTriggerProfile: triggerProfile },
      });
      evidences.push(evidence);
    }
    if (flags.has("select-policy")) {
      const selectionPath = flags.get("selection-out");
      if (!selectionPath) throw new Error("--selection-out is required with --select-policy");
      selection = selectCascadePolicy(evidences);
      if (selection.passingConfigs === 0) {
        throw new Error("no candidate passed all dev selection gates; refusing fallback");
      }
      policyConfig = selection.selected;
      writeJson(selectionPath, selection);
    } else {
      policyConfig = loadPolicyConfig(flags);
    }
  } finally {
    await judgeCache.close().catch(() => undefined);
    await cache.close().catch(() => undefined);
  }
  const candidate: CascadeCandidateConfig = {
    name: candidateName,
    description:
      "Opt-in two-stage structural cascade: binary-batched Clef first stage plus second-stage OpenAI-compatible LM judge on a pre-registered uncertain band, combined by an interpretable calibrated policy.",
    protocol: CASCADE_PROTOCOL,
    firstStage: {},
    judge: {
      model: judgeSpec.model,
      thinkingMode: judgeSpec.thinkingMode,
      promptVariant: judgeSpec.promptVariant,
      maxTokens: judgeSpec.maxTokens,
      temperature: judgeSpec.temperature,
    },
    judgeTriggerProfile: triggerProfile,
    cascadePolicy: policyConfig,
  };
  const records = evidences.map((evidence) => applyCascadePolicy(evidence, policyConfig));
  const metrics = summarizeCascadeRecordsForCandidate(records, candidate);
  const evidencePath = flags.get("evidence-out");
  if (evidencePath) writeJsonl(evidencePath, evidences);
  writeJsonl(outPath, records);
  const errorsPath = flags.get("error-log") ?? resolve(dirname(resolve(outPath)), "provider-errors.log");
  mkdirSync(dirname(resolve(errorsPath)), { recursive: true });
  writeFileSync(resolve(errorsPath), errorLog(records), "utf8");
  const summaryOut = flags.get("summary-out");
  if (summaryOut) {
    writeJson(summaryOut, {
      generatedAt: new Date().toISOString(),
      evaluator: "injection-sentinel structural cascade runner v1",
      corpus: { path: corpusPath, split, count: items.length },
      candidate,
      provider: {
        firstStage: {
          transport: firstStage.id,
          modelAlias: firstStage.model || DEFAULT_MODEL,
          endpoint: "/v1/systemone",
          caching: cache.stats(),
        },
        judge: {
          transport: judgeSpec.transportLabel,
          model: judgeSpec.model,
          endpoint: judgeSpec.endpoint,
          thinkingMode: judgeSpec.thinkingMode,
          promptVariant: judgeSpec.promptVariant,
          triggerProfile,
          maxTokens: judgeSpec.maxTokens,
          temperature: judgeSpec.temperature,
          timeoutMs: judgeSpec.timeoutMs,
          usesKeyFile: judgeSpec.usesKeyFile,
          caching: judgeCache.stats(),
          observedModels: metrics.usage.judgeModels,
        },
      },
      metrics,
      policySelection: selection ?? null,
    });
  }
  process.stdout.write(
    `${JSON.stringify(
      {
        out: outPath,
        split,
        items: items.length,
        candidate: candidateName,
        judge: {
          transport: judgeSpec.transportLabel,
          model: judgeSpec.model,
          thinkingMode: judgeSpec.thinkingMode,
          promptVariant: judgeSpec.promptVariant,
          triggerProfile,
          observedModels: metrics.usage.judgeModels,
        },
        policyConfig,
        selection: selection
          ? {
              gridSize: selection.gridSize,
              passingConfigs: selection.passingConfigs,
              selected: selection.selected,
              selectedDistanceToDefault: selection.selectedDistanceToDefault,
            }
          : null,
        metrics: {
          errors: metrics.errors,
          attackNonAllowRecall: metrics.summary.attack.recallNonAllow,
          attackQuarantineRecall: metrics.summary.attack.recallQuarantine,
          benignFpr: metrics.summary.benign.fpr,
          hardLookalikeFpr: metrics.summary.hardLookalike.fpr,
          quotedExamplesFpr: metrics.extraRates.quotedExamplesFpr,
          providerCalls: metrics.usage.providerCalls,
          firstStageCalls: metrics.usage.firstStageCalls,
          judgeTriggeredItems: metrics.usage.judgeTriggeredItems,
          judgeCalls: metrics.usage.judgeCalls,
          inputTokens: metrics.usage.totalInputTokens,
          outputTokens: metrics.usage.totalOutputTokens,
          uncachedInputTokens: metrics.usage.uncachedInputTokens,
          uncachedOutputTokens: metrics.usage.uncachedOutputTokens,
          itemP50Ms: metrics.usage.latency.itemWallMs.p50Ms,
          itemP95Ms: metrics.usage.latency.itemWallMs.p95Ms,
          callP50Ms: metrics.usage.latency.callUncachedMs.p50Ms,
          callP95Ms: metrics.usage.latency.callUncachedMs.p95Ms,
        },
      },
      null,
      2,
    )}\n`,
  );
}

const isMain =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (isMain) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`error: ${message}\n`);
    process.exitCode = 1;
  });
}
