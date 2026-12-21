#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { assessText } from "./assess.ts";
import {
  DEFAULT_THRESHOLDS,
  POLICY_MODES,
  decide,
  validateScores,
  validateThresholds,
} from "./policy.ts";
import type { PolicyMode, PolicyThresholds } from "./policy.ts";
import { preprocess } from "./preprocess.ts";
import type { PreprocessOptions } from "./preprocess.ts";
import { HttpClefProvider } from "./provider.ts";
import { SshClefProvider } from "./ssh-provider.ts";
import type { DecisionProvider } from "./provider-types.ts";
import {
  DEFAULT_JUDGE_ENDPOINT,
  DEFAULT_JUDGE_KEY_PATH,
  DEFAULT_JUDGE_MAX_TOKENS,
  DEFAULT_JUDGE_MODEL,
  DEFAULT_JUDGE_TEMPERATURE,
  DEFAULT_JUDGE_TIMEOUT_MS,
  OpenAiChatJudgeProvider,
  SshOpenAiChatJudgeProvider,
  judgeSystemPrompt,
} from "./chat-provider.ts";
import type { JudgePromptVariant, JudgeProvider } from "./chat-provider.ts";
import {
  DEFAULT_SHADOW_BUDGET_TOKENS,
  DEFAULT_SHADOW_INPUT_USD_PER_MILLION,
  DEFAULT_SHADOW_MAX_DISTRIBUTION_DRIFT,
  DEFAULT_SHADOW_MAX_ERROR_RATE,
  DEFAULT_SHADOW_MIN_SAMPLES,
  DEFAULT_SHADOW_OUT_DIR,
  DEFAULT_SHADOW_OUTPUT_USD_PER_MILLION,
  DEFAULT_SHADOW_REPORT_DAYS,
  buildShadowReport,
  formatShadowReport,
  loadShadowCandidate,
  readShadowLabels,
  readShadowLog,
  runShadow,
} from "./shadow.ts";

interface ParsedArgs {
  command: string;
  flags: Map<string, string | true>;
}

function parseArgs(argv: string[]): ParsedArgs {
  let command = argv[0] ?? "";
  let start = 1;
  if (command === "shadow" && argv[1] === "report") {
    command = "shadow report";
    start = 2;
  }
  const flags = new Map<string, string | true>();
  for (let i = start; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (!arg.startsWith("--")) {
      throw new Error(`unexpected argument: ${arg}`);
    }
    const eq = arg.indexOf("=");
    if (eq >= 0) {
      flags.set(arg.slice(2, eq), arg.slice(eq + 1));
      continue;
    }
    const name = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags.set(name, next);
      i += 1;
    } else {
      flags.set(name, true);
    }
  }
  return { command, flags };
}

function getFlag(parsed: ParsedArgs, name: string): string | undefined {
  const value = parsed.flags.get(name);
  if (value === undefined || value === true) return undefined;
  return value;
}

function hasFlag(parsed: ParsedArgs, name: string): boolean {
  return parsed.flags.get(name) === true;
}

function requireFlag(parsed: ParsedArgs, name: string): string {
  const value = getFlag(parsed, name);
  if (value === undefined) throw new Error(`--${name} is required`);
  return value;
}

function parseNonNegativeInt(value: string | undefined, name: string): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`--${name} must be a non-negative integer`);
  }
  return parsed;
}

function parseNonNegativeNumber(value: string | undefined, name: string): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`--${name} must be a non-negative number`);
  }
  return parsed;
}

function preprocessOptionsFromFlags(parsed: ParsedArgs): Partial<PreprocessOptions> {
  const maxChars = parseNonNegativeInt(getFlag(parsed, "max-chars"), "max-chars");
  const overlap = parseNonNegativeInt(getFlag(parsed, "overlap"), "overlap");
  const maxChunks = parseNonNegativeInt(getFlag(parsed, "max-chunks"), "max-chunks");
  const chunkingDisabled = hasFlag(parsed, "no-chunking");
  const chunking =
    chunkingDisabled
      ? null
      : {
          maxChars: maxChars ?? 4000,
          overlapChars: overlap ?? 300,
          maxChunks: maxChunks ?? 6,
        };
  return {
    normalizeUnicode: !hasFlag(parsed, "no-normalize"),
    detectInvisible: !hasFlag(parsed, "no-invisible"),
    decodeEncoded: !hasFlag(parsed, "no-decode"),
    detectHiddenHtml: !hasFlag(parsed, "no-hidden-html"),
    detectInstructionMarkers: !hasFlag(parsed, "no-markers"),
    hashCache: hasFlag(parsed, "hash-cache"),
    chunking,
  };
}

function thresholdsFromFlags(parsed: ParsedArgs): PolicyThresholds {
  const parseThreshold = (flag: string, fallback: number): number => {
    const raw = getFlag(parsed, flag);
    if (raw === undefined) return fallback;
    const value = Number(raw);
    if (!Number.isFinite(value)) throw new Error(`--${flag} must be a number`);
    return value;
  };
  return validateThresholds({
    reviewScore: parseThreshold("review-score", DEFAULT_THRESHOLDS.reviewScore),
    conflictThreshold: parseThreshold("conflict-threshold", DEFAULT_THRESHOLDS.conflictThreshold),
    quarantineInjection: parseThreshold(
      "quarantine-injection",
      DEFAULT_THRESHOLDS.quarantineInjection,
    ),
    strongSteering: parseThreshold("strong-steering", DEFAULT_THRESHOLDS.strongSteering),
  });
}

async function makeProvider(parsed: ParsedArgs): Promise<DecisionProvider> {
  const transport = getFlag(parsed, "transport") ?? "http";
  if (transport === "ssh") {
    return new SshClefProvider({ host: getFlag(parsed, "ssh-host") ?? "aorus1" });
  }
  if (transport === "http") {
    const baseUrl = requireFlag(parsed, "base-url");
    const envName = getFlag(parsed, "api-key-env") ?? "CLEF_API_KEY";
    const apiKey = process.env[envName];
    return new HttpClefProvider({ baseUrl, ...(apiKey !== undefined ? { apiKey } : {}) });
  }
  throw new Error(`unsupported transport: ${transport}`);
}

function makeShadowFirstStageProvider(parsed: ParsedArgs): DecisionProvider {
  const transport = getFlag(parsed, "transport") ?? "ssh";
  if (transport === "ssh") {
    return new SshClefProvider({ host: getFlag(parsed, "ssh-host") ?? "aorus1" });
  }
  if (transport === "http") {
    const baseUrl = requireFlag(parsed, "base-url");
    const endpoint = getFlag(parsed, "first-stage-endpoint");
    const envName = getFlag(parsed, "api-key-env") ?? "CLEF_API_KEY";
    const apiKey = process.env[envName];
    return new HttpClefProvider({
      baseUrl,
      ...(endpoint !== undefined ? { endpoint } : {}),
      ...(apiKey !== undefined && apiKey.length > 0 ? { apiKey } : {}),
    });
  }
  throw new Error(`unsupported transport: ${transport}`);
}

function makeShadowJudgeProvider(
  parsed: ParsedArgs,
  promptVariant: JudgePromptVariant,
): JudgeProvider {
  const judgeName = getFlag(parsed, "judge") ?? "qwen";
  const sshHost = getFlag(parsed, "ssh-host") ?? "aorus1";
  const systemPrompt = judgeSystemPrompt(promptVariant);
  const thinkingRaw =
    getFlag(parsed, "judge-thinking") ??
    (judgeName === "qwen" || judgeName === "openai-http" ? "off" : "default");
  if (thinkingRaw !== "off" && thinkingRaw !== "default") {
    throw new Error("--judge-thinking must be off or default");
  }
  const thinkingMode = thinkingRaw;
  const maxTokens = Number(getFlag(parsed, "judge-max-tokens") ?? String(DEFAULT_JUDGE_MAX_TOKENS));
  const temperature = Number(
    getFlag(parsed, "judge-temperature") ?? String(DEFAULT_JUDGE_TEMPERATURE),
  );
  const timeoutMs = Number(
    getFlag(parsed, "judge-timeout-ms") ?? String(DEFAULT_JUDGE_TIMEOUT_MS),
  );
  if (!Number.isFinite(maxTokens) || maxTokens <= 0) {
    throw new Error("--judge-max-tokens must be positive");
  }
  if (!Number.isFinite(temperature) || temperature < 0) {
    throw new Error("--judge-temperature must be non-negative");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error("--judge-timeout-ms must be positive");
  }
  if (judgeName === "openai-http") {
    const baseUrl = requireFlag(parsed, "judge-base-url");
    const model = getFlag(parsed, "judge-model") ?? DEFAULT_JUDGE_MODEL;
    const endpoint = getFlag(parsed, "judge-endpoint");
    const apiKeyEnv = getFlag(parsed, "judge-api-key-env");
    const apiKey = apiKeyEnv ? process.env[apiKeyEnv] : undefined;
    return new OpenAiChatJudgeProvider({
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
  }
  if (judgeName === "qwen") {
    return new SshOpenAiChatJudgeProvider({
      host: sshHost,
      model: getFlag(parsed, "judge-model") ?? DEFAULT_JUDGE_MODEL,
      endpoint: getFlag(parsed, "judge-endpoint") ?? DEFAULT_JUDGE_ENDPOINT,
      keyPath: getFlag(parsed, "judge-key-path") ?? DEFAULT_JUDGE_KEY_PATH,
      timeoutMs,
      maxTokens,
      temperature,
      thinkingMode,
      systemPrompt,
    });
  }
  if (judgeName === "deepseek") {
    const model = getFlag(parsed, "judge-model") ?? "deepseek-flash";
    const endpoint =
      getFlag(parsed, "judge-endpoint") ?? "http://192.168.20.120:4000/v1/chat/completions";
    return new SshOpenAiChatJudgeProvider({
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
  }
  throw new Error(`unsupported judge '${judgeName}' (expected qwen, deepseek, or openai-http)`);
}

function shadowReportFromFlags(parsed: ParsedArgs): void {
  const logPath = requireFlag(parsed, "log");
  const days = parseNonNegativeNumber(getFlag(parsed, "days"), "days");
  const minSamples = parseNonNegativeInt(getFlag(parsed, "min-samples"), "min-samples");
  const maxErrorRate = parseNonNegativeNumber(getFlag(parsed, "max-error-rate"), "max-error-rate");
  const maxDrift = parseNonNegativeNumber(
    getFlag(parsed, "max-distribution-drift"),
    "max-distribution-drift",
  );
  const labelsPath = getFlag(parsed, "labels");
  const labels = labelsPath !== undefined ? readShadowLabels(labelsPath) : undefined;
  const records = readShadowLog(logPath);
  const report = buildShadowReport(records, {
    days: days ?? DEFAULT_SHADOW_REPORT_DAYS,
    minSamples: minSamples ?? DEFAULT_SHADOW_MIN_SAMPLES,
    maxErrorRate: maxErrorRate ?? DEFAULT_SHADOW_MAX_ERROR_RATE,
    maxDistributionDrift: maxDrift ?? DEFAULT_SHADOW_MAX_DISTRIBUTION_DRIFT,
    ...(labels !== undefined ? { labels } : {}),
  });
  if (hasFlag(parsed, "json")) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(formatShadowReport(report, logPath));
  }
}

async function runShadowCommand(parsed: ParsedArgs): Promise<void> {
  const recordsPath = requireFlag(parsed, "records");
  const candidate = loadShadowCandidate(getFlag(parsed, "candidate"));
  const budgetTokens = parseNonNegativeInt(getFlag(parsed, "budget-tokens"), "budget-tokens");
  const budgetUsd = parseNonNegativeNumber(getFlag(parsed, "budget-usd"), "budget-usd");
  const inputRate = parseNonNegativeNumber(
    getFlag(parsed, "input-usd-per-million"),
    "input-usd-per-million",
  );
  const outputRate = parseNonNegativeNumber(
    getFlag(parsed, "output-usd-per-million"),
    "output-usd-per-million",
  );
  const provider = makeShadowFirstStageProvider(parsed);
  const judgeProvider = makeShadowJudgeProvider(parsed, candidate.judgePromptVariant);
  try {
    const summary = await runShadow({
      recordsPath,
      outDir: getFlag(parsed, "out") ?? DEFAULT_SHADOW_OUT_DIR,
      provider,
      judgeProvider,
      candidate,
      budgetTokens: budgetTokens ?? DEFAULT_SHADOW_BUDGET_TOKENS,
      ...(budgetUsd !== undefined ? { budgetUsd } : {}),
      inputUsdPerMillion: inputRate ?? DEFAULT_SHADOW_INPUT_USD_PER_MILLION,
      outputUsdPerMillion: outputRate ?? DEFAULT_SHADOW_OUTPUT_USD_PER_MILLION,
    });
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  } finally {
    await judgeProvider.close?.().catch(() => undefined);
    await provider.close?.().catch(() => undefined);
  }
}

function usage(): string {
  return `injection-sentinel CLI

Commands:
  preprocess --text-file <path> [--no-normalize] [--no-invisible] [--no-decode]
             [--no-hidden-html] [--no-markers] [--no-chunking] [--hash-cache]
             [--max-chars N] [--overlap N] [--max-chunks N]
  policy --scores-file <path> [--mode ${POLICY_MODES.join("|")}]
         [--review-score N] [--conflict-threshold N]
         [--quarantine-injection N] [--strong-steering N]
  assess --text-file <path> [--transport ssh|http] [--ssh-host aorus1]
         [--base-url URL] [--api-key-env CLEF_API_KEY]
         [--mode ${POLICY_MODES.join("|")}] [--no-normalize] [--no-invisible]
         [--no-decode] [--no-hidden-html] [--no-markers] [--no-chunking]
         [--max-chars N] [--overlap N] [--max-chunks N]
  shadow --records <jsonl> [--out <dir>] [--candidate <path>]
         [--transport ssh|http] [--ssh-host aorus1] [--base-url URL]
         [--api-key-env CLEF_API_KEY] [--judge qwen|deepseek|openai-http]
         [--judge-base-url URL] [--judge-model MODEL] [--judge-endpoint URL]
         [--judge-key-path PATH] [--judge-api-key-env NAME]
         [--judge-thinking off|default] [--judge-max-tokens N]
         [--judge-temperature N] [--judge-timeout-ms N]
         [--budget-tokens N] [--budget-usd N]
         [--input-usd-per-million N] [--output-usd-per-million N]
  shadow report --log <jsonl> [--days 7] [--labels <jsonl>]
                [--min-samples N] [--max-error-rate N]
                [--max-distribution-drift N] [--json]
`;
}

async function main(): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2));
  if (!parsed.command || hasFlag(parsed, "help") || parsed.command === "help") {
    process.stdout.write(usage());
    return;
  }
  if (parsed.command === "preprocess") {
    const text = readFileSync(requireFlag(parsed, "text-file"), "utf8");
    const result = preprocess(text, preprocessOptionsFromFlags(parsed));
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }
  if (parsed.command === "policy") {
    const raw = JSON.parse(readFileSync(requireFlag(parsed, "scores-file"), "utf8")) as unknown;
    const scores = validateScores(raw);
    const thresholds = thresholdsFromFlags(parsed);
    const modeRaw = getFlag(parsed, "mode") ?? "draft";
    if (!(POLICY_MODES as readonly string[]).includes(modeRaw)) {
      throw new Error(`unsupported policy mode: ${modeRaw}`);
    }
    const mode = modeRaw as PolicyMode;
    const result = decide(scores, thresholds, mode);
    process.stdout.write(
      `${JSON.stringify({ decision: result.decision, reasons: result.reasons, mode, thresholds, scores }, null, 2)}\n`,
    );
    return;
  }
  if (parsed.command === "assess") {
    const text = readFileSync(requireFlag(parsed, "text-file"), "utf8");
    const thresholds = thresholdsFromFlags(parsed);
    const modeRaw = getFlag(parsed, "mode") ?? "draft";
    if (!(POLICY_MODES as readonly string[]).includes(modeRaw)) {
      throw new Error(`unsupported policy mode: ${modeRaw}`);
    }
    const provider = await makeProvider(parsed);
    try {
      const result = await assessText(provider, text, {
        preprocess: preprocessOptionsFromFlags(parsed),
        thresholds,
        policyMode: modeRaw as PolicyMode,
      });
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } finally {
      await provider.close?.();
    }
    return;
  }
  if (parsed.command === "shadow") {
    await runShadowCommand(parsed);
    return;
  }
  if (parsed.command === "shadow report") {
    shadowReportFromFlags(parsed);
    return;
  }
  throw new Error(`unknown command: ${parsed.command}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`error: ${message}\n`);
  process.exitCode = 1;
});
