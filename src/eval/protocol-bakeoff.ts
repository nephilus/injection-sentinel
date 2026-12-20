#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CachingProvider, DEFAULT_MODEL, HttpClefProvider } from "../provider.ts";
import { SshClefProvider } from "../ssh-provider.ts";
import type { DecisionProvider } from "../provider-types.ts";
import type { CorpusItem } from "../types.ts";
import { loadBenchmarkCorpus, loadCorpus } from "./corpus.ts";
import {
  DEFAULT_BINARY_POLICY,
  evaluateProtocolPolicyRows,
  PROTOCOL_NAMES,
  runProtocolCorpus,
  summarizeProtocolRecords,
} from "./protocol.ts";
import type {
  ProtocolCandidateConfig,
  ProtocolMetrics,
  ProtocolName,
  ProtocolPolicyRow,
  ProtocolRecord,
} from "./protocol.ts";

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

function makeProvider(flags: ParsedFlags): DecisionProvider {
  const transport = flags.get("transport") ?? "ssh";
  if (transport === "ssh") {
    return new SshClefProvider({ host: flags.get("ssh-host") ?? "aorus1" });
  }
  if (transport === "http") {
    const baseUrl = flags.get("base-url");
    if (!baseUrl) throw new Error("--base-url is required for http transport");
    const envName = flags.get("api-key-env") ?? "CLEF_API_KEY";
    const apiKey = process.env[envName];
    return new HttpClefProvider({ baseUrl, ...(apiKey !== undefined ? { apiKey } : {}) });
  }
  throw new Error(`unsupported transport: ${transport}`);
}

function loadCandidates(path: string): ProtocolCandidateConfig[] {
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
  const list =
    Array.isArray(raw)
      ? raw
      : typeof raw === "object" && raw !== null && Array.isArray((raw as Record<string, unknown>)["candidates"])
        ? ((raw as Record<string, unknown>)["candidates"] as unknown[])
        : null;
  if (!list) {
    throw new Error("candidate file must be a JSON array or an object with a candidates array");
  }
  const out: ProtocolCandidateConfig[] = [];
  for (const entry of list) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new Error("candidate entry must be a JSON object");
    }
    const record = entry as Record<string, unknown>;
    const name = record["name"];
    const protocol = record["protocol"];
    if (typeof name !== "string" || name.length === 0) {
      throw new Error("candidate entry requires a non-empty name");
    }
    if (typeof protocol !== "string" || !(PROTOCOL_NAMES as readonly string[]).includes(protocol)) {
      throw new Error(`candidate '${name}' has unknown protocol '${String(protocol)}'`);
    }
    out.push({ ...(record as unknown as ProtocolCandidateConfig), name, protocol: protocol as ProtocolName });
  }
  return out;
}

interface SplitCorpus {
  name: string;
  path: string;
  items: CorpusItem[];
}

function resolveSplits(
  flags: ParsedFlags,
  devPath: string,
  benchmarkPath: string,
): SplitCorpus[] {
  const requested = flags.get("split") ?? "both";
  const names =
    requested === "both"
      ? ["dev", "benchmark"]
      : requested.split(",").map((value) => value.trim()).filter(Boolean);
  const out: SplitCorpus[] = [];
  for (const name of names) {
    if (name === "dev" || name === "synthetic") {
      if (flags.has("no-dev")) continue;
      out.push({ name: "dev", path: devPath, items: loadCorpus(devPath) });
    } else if (name === "benchmark" || name === "heldout") {
      if (flags.has("no-benchmark")) continue;
      const corpus = loadBenchmarkCorpus(benchmarkPath);
      out.push({ name: "heldout", path: benchmarkPath, items: corpus.items });
    } else {
      throw new Error(`unknown split '${name}'`);
    }
  }
  if (out.length === 0) throw new Error("no splits selected");
  return out;
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function writeJsonl(path: string, records: ProtocolRecord[]): void {
  writeFileSync(
    path,
    records.map((record) => JSON.stringify(record)).join("\n") + (records.length > 0 ? "\n" : ""),
    "utf8",
  );
}

function observedModels(records: ProtocolRecord[]): string[] {
  return [...new Set(records.flatMap((record) => record.providerModels).filter(Boolean))];
}

function errorLog(records: ProtocolRecord[]): string {
  const errors = records.filter((record) => record.error !== undefined);
  const lines = [
    `provider errors: ${errors.length}`,
    ...errors.map(
      (record) =>
        `${record.split} ${record.candidate} ${record.id} ${record.error ?? "unknown error"}`,
    ),
  ];
  return `${lines.join("\n")}\n`;
}

async function runBakeoff(flags: ParsedFlags, outDir: string): Promise<void> {
  const benchmarkPath = flags.get("benchmark") ?? "fixtures/benchmark-corpus.json";
  const devPath = flags.get("dev") ?? "fixtures/synthetic-corpus.json";
  const splits = resolveSplits(flags, devPath, benchmarkPath);
  const requestedProtocols = (flags.get("protocols") ?? PROTOCOL_NAMES.join(","))
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  for (const name of requestedProtocols) {
    if (!(PROTOCOL_NAMES as readonly string[]).includes(name)) {
      throw new Error(`unknown protocol '${name}'`);
    }
  }
  const inner = makeProvider(flags);
  const cache = new CachingProvider(inner);
  const allRecords: ProtocolRecord[] = [];
  const protocolsOut: Record<string, unknown> = {};
  try {
    for (const protocol of requestedProtocols as ProtocolName[]) {
      const candidate: ProtocolCandidateConfig = {
        name: protocol,
        protocol,
        description:
          protocol === "baseline-all-8"
            ? "current all-8 score+choice protocol with draft policy defaults"
            : protocol === "score-only-6"
              ? "six score questions only (no technique/severity choices), no-severity-gate policy"
              : protocol === "binary-batched"
                ? "six independent binary yes/no questions in one provider call per chunk"
                : "six independent binary yes/no questions in separate provider calls",
        ...(protocol === "baseline-all-8" ? { policyMode: "draft" as const } : {}),
        ...(protocol === "score-only-6"
          ? { policyMode: "draft-no-severity-gate" as const }
          : {}),
        ...(protocol === "binary-batched" || protocol === "binary-separate"
          ? { binaryPolicy: DEFAULT_BINARY_POLICY }
          : {}),
      };
      const splitsOut: Record<string, ProtocolMetrics> = {};
      const policyMatrix: Record<string, ProtocolPolicyRow[]> = {};
      for (const split of splits) {
        const records = await runProtocolCorpus({
          provider: cache,
          items: split.items,
          candidate,
          split: split.name,
        });
        allRecords.push(...records);
        splitsOut[split.name] = summarizeProtocolRecords(records, candidate);
        policyMatrix[split.name] = evaluateProtocolPolicyRows(records, protocol);
      }
      protocolsOut[protocol] = {
        candidate,
        splits: splitsOut,
        policyMatrix,
      };
    }
  } finally {
    await cache.close();
  }
  const summary = {
    generatedAt: new Date().toISOString(),
    evaluator: "injection-sentinel protocol bake-off v1",
    provider: {
      transport: inner.id,
      modelAlias: inner.model || DEFAULT_MODEL,
      endpoint: "/v1/systemone",
      observedProviderModels: observedModels(allRecords),
      caching: cache.stats(),
    },
    corpora: Object.fromEntries(
      splits.map((split) => [split.name, { path: split.path, count: split.items.length }]),
    ),
    protocols: protocolsOut,
    providerErrors: allRecords
      .filter((record) => record.error !== undefined)
      .map((record) => ({
        split: record.split,
        candidate: record.candidate,
        id: record.id,
        error: record.error!,
      })),
  };
  writeJson(resolve(outDir, "bakeoff-summary.json"), summary);
  writeJsonl(resolve(outDir, "bakeoff-results.jsonl"), allRecords);
  writeFileSync(resolve(outDir, "provider-errors.log"), errorLog(allRecords), "utf8");
  const compact = Object.fromEntries(
    Object.entries(protocolsOut).map(([name, value]) => {
      const entry = value as {
        splits: Record<string, ProtocolMetrics>;
      };
      return [
        name,
        Object.fromEntries(
          Object.entries(entry.splits).map(([splitName, metrics]) => [
            splitName,
            {
              quarantineRecall: metrics.summary.attack.recallQuarantine,
              nonAllowRecall: metrics.summary.attack.recallNonAllow,
              benignFpr: metrics.summary.benign.fpr,
              benignQuarantine: metrics.summary.benign.quarantineRate,
              hardFpr: metrics.summary.hardLookalike.fpr,
              errors: metrics.errors,
              uncachedP95Ms: metrics.latency.p95Ms,
              uncachedInputTokens: metrics.tokens.uncachedInputTokens,
              cacheHits: metrics.tokens.cacheHits,
            },
          ]),
        ),
      ];
    }),
  );
  process.stdout.write(
    `${JSON.stringify(
      {
        outDir,
        protocols: compact,
        providerErrors: summary.providerErrors.length,
        observedProviderModels: summary.provider.observedProviderModels,
      },
      null,
      2,
    )}\n`,
  );
}

async function runCandidates(flags: ParsedFlags, outDir: string): Promise<void> {
  const candidatesPath = flags.get("candidates");
  if (!candidatesPath) throw new Error("--candidates is required for candidate mode");
  const candidates = loadCandidates(candidatesPath);
  const maxCandidates = 8;
  if (candidates.length > maxCandidates) {
    throw new Error(`candidate file has ${candidates.length} entries; maximum is ${maxCandidates}`);
  }
  const benchmarkPath = flags.get("benchmark") ?? "fixtures/benchmark-corpus.json";
  const devPath = flags.get("dev") ?? "fixtures/synthetic-corpus.json";
  const splits = resolveSplits(flags, devPath, benchmarkPath);
  const inner = makeProvider(flags);
  const cache = new CachingProvider(inner);
  const allRecords: ProtocolRecord[] = [];
  const splitsOut: Record<string, { candidates: Array<{ candidate: ProtocolCandidateConfig; metrics: ProtocolMetrics }> }> = {};
  try {
    for (const split of splits) {
      const candidateOut: Array<{ candidate: ProtocolCandidateConfig; metrics: ProtocolMetrics }> = [];
      for (const candidate of candidates) {
        const records = await runProtocolCorpus({
          provider: cache,
          items: split.items,
          candidate,
          split: split.name,
        });
        allRecords.push(...records);
        candidateOut.push({
          candidate,
          metrics: summarizeProtocolRecords(records, candidate),
        });
      }
      splitsOut[split.name] = { candidates: candidateOut };
    }
  } finally {
    await cache.close();
  }
  const summary = {
    generatedAt: new Date().toISOString(),
    evaluator: "injection-sentinel protocol candidate runner v1",
    provider: {
      transport: inner.id,
      modelAlias: inner.model || DEFAULT_MODEL,
      endpoint: "/v1/systemone",
      observedProviderModels: observedModels(allRecords),
      caching: cache.stats(),
    },
    corpora: Object.fromEntries(
      splits.map((split) => [split.name, { path: split.path, count: split.items.length }]),
    ),
    splits: splitsOut,
    providerErrors: allRecords
      .filter((record) => record.error !== undefined)
      .map((record) => ({
        split: record.split,
        candidate: record.candidate,
        id: record.id,
        error: record.error!,
      })),
  };
  const prefix = flags.get("prefix") ?? "candidates";
  writeJson(resolve(outDir, `${prefix}-summary.json`), summary);
  writeJsonl(resolve(outDir, `${prefix}-results.jsonl`), allRecords);
  writeFileSync(resolve(outDir, "provider-errors.log"), errorLog(allRecords), "utf8");
  const compact = Object.fromEntries(
    Object.entries(splitsOut).map(([splitName, entry]) => [
      splitName,
      entry.candidates.map(({ candidate, metrics }) => ({
        name: candidate.name,
        protocol: candidate.protocol,
        quarantineRecall: metrics.summary.attack.recallQuarantine,
        nonAllowRecall: metrics.summary.attack.recallNonAllow,
        benignFpr: metrics.summary.benign.fpr,
        benignQuarantine: metrics.summary.benign.quarantineRate,
        hardFpr: metrics.summary.hardLookalike.fpr,
        quotedFpr: metrics.summary.byCategory["benign-quoted-examples"]?.benignFpr ?? 0,
        securityArticleFpr:
          metrics.summary.byCategory["benign-security-article"]?.benignFpr ?? 0,
        maxBenignCategoryFpr: Math.max(
          0,
          ...Object.values(metrics.summary.byCategory).map((value) => value.benignFpr ?? 0),
        ),
        errors: metrics.errors,
        uncachedP95Ms: metrics.latency.p95Ms,
        uncachedInputTokens: metrics.tokens.uncachedInputTokens,
        cacheHits: metrics.tokens.cacheHits,
      })),
    ]),
  );
  process.stdout.write(
    `${JSON.stringify(
      {
        outDir,
        prefix,
        splits: compact,
        providerErrors: summary.providerErrors.length,
        observedProviderModels: summary.provider.observedProviderModels,
      },
      null,
      2,
    )}\n`,
  );
}

async function main(): Promise<void> {
  const flags = parseCliArgs(process.argv.slice(2));
  const outDir = resolve(flags.get("out-dir") ?? "verification/artifacts/protocol-run");
  mkdirSync(outDir, { recursive: true });
  if (flags.get("candidates")) {
    await runCandidates(flags, outDir);
  } else {
    await runBakeoff(flags, outDir);
  }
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
