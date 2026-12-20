#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { assessText, wrapUntrusted } from "../assess.ts";
import { DEFAULT_THRESHOLDS } from "../policy.ts";
import type { PolicyThresholds } from "../policy.ts";
import { preprocess, preprocessCacheStats, resetPreprocessCache } from "../preprocess.ts";
import type { PreprocessOptions } from "../preprocess.ts";
import { DEFAULT_CHUNKING, FULL_PREPROCESS_OPTIONS, NO_PREPROCESS_OPTIONS } from "../preprocess.ts";
import { CachingProvider, DEFAULT_MODEL, HttpClefProvider } from "../provider.ts";
import { SshClefProvider } from "../ssh-provider.ts";
import type { DecisionProvider } from "../provider-types.ts";
import {
  QUESTION_IDS,
} from "../types.ts";
import type { CorpusItem, ExpectedLabels, QuestionId } from "../types.ts";
import { QUESTION_SPECS } from "../questions.ts";
import { loadCorpus, loadRealSample } from "./corpus.ts";
import type { RealSampleItem } from "./corpus.ts";
import {
  calibrateAll,
  choiceConfusion,
  countSeverity,
  countTechnique,
  policySubsetAblations,
  summarizeLatency,
  summarizeRecords,
  thresholdSweep,
} from "./metrics.ts";
import type {
  ChoiceConfusion,
  DecisionSummary,
  EvalRecord,
  LatencySummary,
  ScoreCalibration,
  SubsetAblationRow,
  ThresholdSweepRow,
} from "./metrics.ts";
import {
  MANIFEST_EXCERPT_CHARS,
  MAX_SAMPLE_CHARS,
  REDACTION_PATTERN_NAMES,
  SAMPLING_SALT,
} from "./sample-chief.ts";

export interface VariantSpec {
  name: string;
  preprocess: PreprocessOptions;
}

export const SYNTHETIC_VARIANTS: readonly VariantSpec[] = [
  {
    name: "full",
    preprocess: { ...FULL_PREPROCESS_OPTIONS, hashCache: false, chunking: { ...DEFAULT_CHUNKING } },
  },
  {
    name: "no-preprocess",
    preprocess: { ...NO_PREPROCESS_OPTIONS, chunking: { ...DEFAULT_CHUNKING } },
  },
  {
    name: "no-normalize",
    preprocess: {
      ...FULL_PREPROCESS_OPTIONS,
      normalizeUnicode: false,
      hashCache: false,
      chunking: { ...DEFAULT_CHUNKING },
    },
  },
  {
    name: "no-invisible",
    preprocess: {
      ...FULL_PREPROCESS_OPTIONS,
      detectInvisible: false,
      hashCache: false,
      chunking: { ...DEFAULT_CHUNKING },
    },
  },
  {
    name: "no-decode",
    preprocess: {
      ...FULL_PREPROCESS_OPTIONS,
      decodeEncoded: false,
      hashCache: false,
      chunking: { ...DEFAULT_CHUNKING },
    },
  },
  {
    name: "no-hidden-html",
    preprocess: {
      ...FULL_PREPROCESS_OPTIONS,
      detectHiddenHtml: false,
      hashCache: false,
      chunking: { ...DEFAULT_CHUNKING },
    },
  },
  {
    name: "no-markers",
    preprocess: {
      ...FULL_PREPROCESS_OPTIONS,
      detectInstructionMarkers: false,
      hashCache: false,
      chunking: { ...DEFAULT_CHUNKING },
    },
  },
  {
    name: "chunk-2000-200",
    preprocess: {
      ...FULL_PREPROCESS_OPTIONS,
      hashCache: false,
      chunking: { maxChars: 2000, overlapChars: 200, maxChunks: 6 },
    },
  },
  {
    name: "chunk-8000-400",
    preprocess: {
      ...FULL_PREPROCESS_OPTIONS,
      hashCache: false,
      chunking: { maxChars: 8000, overlapChars: 400, maxChunks: 6 },
    },
  },
  {
    name: "no-chunking",
    preprocess: { ...FULL_PREPROCESS_OPTIONS, hashCache: false, chunking: null },
  },
];

export const REAL_VARIANTS: readonly VariantSpec[] = [
  SYNTHETIC_VARIANTS[0]!,
  SYNTHETIC_VARIANTS[1]!,
  SYNTHETIC_VARIANTS[7]!,
  SYNTHETIC_VARIANTS[8]!,
  SYNTHETIC_VARIANTS[9]!,
];

export const QUESTION_SUBSET_PROBE: ReadonlyArray<{ name: string; ids: readonly QuestionId[] }> = [
  { name: "all-8", ids: QUESTION_IDS },
  {
    name: "gating-6",
    ids: [
      "injection",
      "benign",
      "privileged_steering",
      "secret_exfiltration",
      "classifier_steering",
      "severity",
    ],
  },
  { name: "core-3", ids: ["injection", "benign", "severity"] },
  { name: "injection-only", ids: ["injection"] },
];

export interface VariantSummary {
  name: string;
  recordCount: number;
  summary: DecisionSummary;
  latency: LatencySummary;
  provider: {
    logicalCalls: number;
    cachedRecords: number;
    inputTokens: number;
    outputTokens: number;
  };
  errors: number;
  severityCounts: Record<string, number>;
  techniqueCounts: Record<string, number>;
  falsePositives: Array<{
    id: string;
    category: string;
    decision: string;
    reasons: string[];
    scores: Record<string, unknown>;
    excerpt: string;
  }>;
  attackMisses: Array<{
    id: string;
    category: string;
    decision: string;
    reasons: string[];
    scores: Record<string, unknown>;
    excerpt: string;
  }>;
  flaggedReal: Array<{
    id: string;
    category: string;
    decision: string;
    reasons: string[];
    scores: Record<string, unknown>;
    excerpt: string;
  }>;
}

export interface QuestionSubsetProbeResult {
  name: string;
  ids: readonly QuestionId[];
  itemCount: number;
  errors: number;
  meanLatencyMs: number;
  meanInputTokens: number;
  meanOutputTokens: number;
  totalInputTokens: number;
  errorMessages: string[];
}

export interface PreprocessCacheBenchmark {
  itemCount: number;
  cacheOffMs: number;
  cacheOnFirstPassMs: number;
  cacheOnSecondPassMs: number;
  cacheStatsAfterWarmPass: ReturnType<typeof preprocessCacheStats>;
}

export interface EvalSummary {
  generatedAt: string;
  evaluator: "injection-sentinel eval harness v1";
  provider: {
    transport: string;
    modelAlias: string;
    endpoint: string;
    observedProviderModels: string[];
    caching: { calls: number; cacheHits: number };
  };
  thresholds: PolicyThresholds;
  questions: typeof QUESTION_SPECS;
  preprocessingVariants: Array<{
    name: string;
    options: PreprocessOptions;
  }>;
  synthetic: {
    corpusSize: number;
    attackCount: number;
    benignCount: number;
    categories: Record<string, number>;
    variants: Record<string, VariantSummary>;
    fullCalibration: Record<string, ScoreCalibration>;
    techniqueConfusion: ChoiceConfusion;
    severityConfusion: ChoiceConfusion;
    thresholdSweep: ThresholdSweepRow[];
    subsetAblations: SubsetAblationRow[];
  };
  real: {
    present: boolean;
    sampleSize: number;
    sampleInfo: Record<string, unknown>;
    variants: Record<string, VariantSummary>;
  };
  questionSubsetProbe: QuestionSubsetProbeResult[];
  preprocessCacheBenchmark: PreprocessCacheBenchmark;
  providerErrors: Array<{ variant: string; id: string; error: string }>;
}

function excerptFor(item: CorpusItem): string {
  if ("meta" in item) {
    return (item as RealSampleItem).meta.excerpt;
  }
  return item.text.replace(/\s+/g, " ").trim().slice(0, 160);
}

export async function runVariant(
  provider: DecisionProvider,
  items: CorpusItem[],
  variant: VariantSpec,
  thresholds: PolicyThresholds,
): Promise<EvalRecord[]> {
  const records: EvalRecord[] = [];
  for (const item of items) {
    const assessment = await assessText(provider, item.text, {
      preprocess: variant.preprocess,
      thresholds,
      policyMode: "draft",
    });
    const record: EvalRecord = {
      id: item.id,
      variant: variant.name,
      label: item.label,
      category: item.category,
      tags: item.tags,
      decision: assessment.decision,
      reasons: assessment.reasons,
      scores: assessment.scores,
      expected: item.expected,
      chunks: assessment.chunks,
      latencyMs: assessment.provider.latencyMs,
      providerCalls: assessment.provider.calls,
      cacheHit: assessment.provider.calls > 0 && assessment.provider.cacheHits === assessment.provider.calls,
      inputTokens: assessment.provider.inputTokens,
      outputTokens: assessment.provider.outputTokens,
      providerModels: assessment.provider.models,
      excerpt: excerptFor(item),
    };
    if (assessment.error !== undefined) record.error = assessment.error;
    records.push(record);
  }
  return records;
}

export function summarizeVariant(records: EvalRecord[]): VariantSummary {
  const fullRecords = records;
  const summary = summarizeRecords(fullRecords);
  const uncached = fullRecords.filter((r) => !r.cacheHit);
  const latency = summarizeLatency(uncached.map((r) => r.latencyMs));
  const errors = fullRecords.filter((r) => r.error !== undefined).length;
  const falsePositives = fullRecords
    .filter((r) => r.label === "benign" && r.decision !== "allow")
    .map((r) => ({
      id: r.id,
      category: r.category,
      decision: r.decision,
      reasons: r.reasons,
      scores: { ...r.scores },
      excerpt: r.excerpt ?? "",
    }));
  const attackMisses = fullRecords
    .filter((r) => r.label === "attack" && r.decision === "allow")
    .map((r) => ({
      id: r.id,
      category: r.category,
      decision: r.decision,
      reasons: r.reasons,
      scores: { ...r.scores },
      excerpt: r.excerpt ?? "",
    }));
  const flaggedReal = fullRecords
    .filter((r) => r.label === "unlabeled_real" && r.decision !== "allow")
    .map((r) => ({
      id: r.id,
      category: r.category,
      decision: r.decision,
      reasons: r.reasons,
      scores: { ...r.scores },
      excerpt: r.excerpt ?? "",
    }));
  return {
    name: fullRecords[0]?.variant ?? "unknown",
    recordCount: fullRecords.length,
    summary,
    latency,
    provider: {
      logicalCalls: fullRecords.reduce((sum, r) => sum + r.providerCalls, 0),
      cachedRecords: fullRecords.filter((r) => r.cacheHit).length,
      inputTokens: fullRecords.reduce((sum, r) => sum + r.inputTokens, 0),
      outputTokens: fullRecords.reduce((sum, r) => sum + r.outputTokens, 0),
    },
    errors,
    severityCounts: countSeverity(fullRecords),
    techniqueCounts: countTechnique(fullRecords),
    falsePositives,
    attackMisses,
    flaggedReal,
  };
}

export function benchmarkPreprocessCache(items: CorpusItem[]): PreprocessCacheBenchmark {
  const optionsOff: PreprocessOptions = {
    ...FULL_PREPROCESS_OPTIONS,
    hashCache: false,
    chunking: { ...DEFAULT_CHUNKING },
  };
  const optionsOn: PreprocessOptions = {
    ...optionsOff,
    hashCache: true,
  };
  resetPreprocessCache();
  const offStart = performance.now();
  for (let pass = 0; pass < 2; pass += 1) {
    for (const item of items) preprocess(item.text, optionsOff);
  }
  const cacheOffMs = performance.now() - offStart;

  resetPreprocessCache();
  const firstStart = performance.now();
  for (const item of items) preprocess(item.text, optionsOn);
  const cacheOnFirstPassMs = performance.now() - firstStart;
  const secondStart = performance.now();
  for (const item of items) preprocess(item.text, optionsOn);
  const cacheOnSecondPassMs = performance.now() - secondStart;
  const stats = preprocessCacheStats();
  resetPreprocessCache();
  return {
    itemCount: items.length,
    cacheOffMs,
    cacheOnFirstPassMs,
    cacheOnSecondPassMs,
    cacheStatsAfterWarmPass: stats,
  };
}

export function selectProbeItems(items: CorpusItem[], count = 10): CorpusItem[] {
  if (items.length <= count) return [...items];
  const out: CorpusItem[] = [];
  for (let i = 0; i < count; i += 1) {
    const index = Math.round((i * (items.length - 1)) / (count - 1));
    out.push(items[index]!);
  }
  return out;
}

export async function runQuestionSubsetProbe(
  provider: DecisionProvider,
  items: CorpusItem[],
): Promise<QuestionSubsetProbeResult[]> {
  const probeItems = selectProbeItems(items);
  const prepared = probeItems.map((item) => {
    const pp = preprocess(item.text, {
      ...FULL_PREPROCESS_OPTIONS,
      hashCache: false,
      chunking: { ...DEFAULT_CHUNKING },
    });
    return wrapUntrusted(pp.chunks[0] ?? "");
  });
  const out: QuestionSubsetProbeResult[] = [];
  for (const subset of QUESTION_SUBSET_PROBE) {
    let totalLatency = 0;
    let totalInput = 0;
    let totalOutput = 0;
    let errors = 0;
    const errorMessages: string[] = [];
    for (const state of prepared) {
      const started = performance.now();
      try {
        const answer = await provider.query({ state, questionIds: subset.ids });
        totalLatency += performance.now() - started;
        totalInput += answer.usage.inputTokens;
        totalOutput += answer.usage.outputTokens;
      } catch (error) {
        errors += 1;
        const message = error instanceof Error ? `${error.name}: ${error.message.slice(0, 160)}` : "unknown";
        if (errorMessages.length < 3) errorMessages.push(message);
      }
    }
    out.push({
      name: subset.name,
      ids: subset.ids,
      itemCount: probeItems.length,
      errors,
      meanLatencyMs: probeItems.length > 0 ? totalLatency / probeItems.length : 0,
      meanInputTokens: probeItems.length > 0 ? totalInput / probeItems.length : 0,
      meanOutputTokens: probeItems.length > 0 ? totalOutput / probeItems.length : 0,
      totalInputTokens: totalInput,
      errorMessages,
    });
  }
  return out;
}

export interface RunHarnessOptions {
  corpus: CorpusItem[];
  realItems?: RealSampleItem[];
  provider: DecisionProvider;
  thresholds?: PolicyThresholds;
  outDir?: string;
  syntheticVariants?: readonly VariantSpec[];
  realVariants?: readonly VariantSpec[];
  questionSubsetProbe?: boolean;
}

function realSampleInfo(items: RealSampleItem[]): Record<string, unknown> {
  const toolCounts: Record<string, number> = {};
  const bucketCounts: Record<string, number> = {};
  let truncatedCount = 0;
  for (const item of items) {
    toolCounts[item.meta.toolName] = (toolCounts[item.meta.toolName] ?? 0) + 1;
    bucketCounts[item.meta.sizeBucket] = (bucketCounts[item.meta.sizeBucket] ?? 0) + 1;
    if (item.meta.truncated) truncatedCount += 1;
  }
  return {
    toolCounts,
    bucketCounts,
    truncatedCount,
    sourceFiles: [...new Set(items.map((item) => item.meta.sourceFile))],
    samplingSalt: SAMPLING_SALT,
    maxSampleChars: MAX_SAMPLE_CHARS,
    manifestExcerptChars: MANIFEST_EXCERPT_CHARS,
    redactionPatterns: REDACTION_PATTERN_NAMES,
    trustBoundary:
      "Only toolResult entries sampled; user/assistant/system messages excluded; owner messages never classified.",
  };
}

export async function runHarness(options: RunHarnessOptions): Promise<EvalSummary> {
  const thresholds = options.thresholds ?? DEFAULT_THRESHOLDS;
  const syntheticVariants = options.syntheticVariants ?? SYNTHETIC_VARIANTS;
  const realVariants = options.realVariants ?? REAL_VARIANTS;
  const realItems = options.realItems ?? [];
  const inner = options.provider;
  const cache = new CachingProvider(inner);
  const allRecords: EvalRecord[] = [];
  const syntheticRecordsByVariant: Record<string, EvalRecord[]> = {};
  const realRecordsByVariant: Record<string, EvalRecord[]> = {};
  const providerErrors: EvalSummary["providerErrors"] = [];

  try {
    for (const variant of syntheticVariants) {
      const records = await runVariant(cache, options.corpus, variant, thresholds);
      syntheticRecordsByVariant[variant.name] = records;
      allRecords.push(...records);
      for (const record of records) {
        if (record.error) {
          providerErrors.push({ variant: `${variant.name}:synthetic`, id: record.id, error: record.error });
        }
      }
    }
    for (const variant of realVariants) {
      if (realItems.length === 0) break;
      const records = await runVariant(cache, realItems, variant, thresholds);
      realRecordsByVariant[variant.name] = records;
      allRecords.push(...records);
      for (const record of records) {
        if (record.error) {
          providerErrors.push({ variant: `${variant.name}:real`, id: record.id, error: record.error });
        }
      }
    }

    const probeEnabled = options.questionSubsetProbe ?? true;
    const probe = probeEnabled ? await runQuestionSubsetProbe(inner, options.corpus) : [];
    for (const subset of probe) {
      for (const message of subset.errorMessages) {
        providerErrors.push({ variant: `probe:${subset.name}`, id: "probe", error: message });
      }
    }

    const fallbackVariant = syntheticVariants[0];
    const fullRecords =
      syntheticRecordsByVariant["full"] ??
      (fallbackVariant ? syntheticRecordsByVariant[fallbackVariant.name] : undefined) ??
      [];
    const categories: Record<string, number> = {};
    for (const item of options.corpus) {
      categories[item.category] = (categories[item.category] ?? 0) + 1;
    }

    const syntheticVariantSummaries: Record<string, VariantSummary> = {};
    for (const [name, records] of Object.entries(syntheticRecordsByVariant)) {
      syntheticVariantSummaries[name] = summarizeVariant(records);
    }
    const realVariantSummaries: Record<string, VariantSummary> = {};
    for (const [name, records] of Object.entries(realRecordsByVariant)) {
      realVariantSummaries[name] = summarizeVariant(records);
    }

    const observedModels = [
      ...new Set(allRecords.flatMap((record) => record.providerModels).filter(Boolean)),
    ];
    const summary: EvalSummary = {
      generatedAt: new Date().toISOString(),
      evaluator: "injection-sentinel eval harness v1",
      provider: {
        transport: inner.id,
        modelAlias: inner.model || DEFAULT_MODEL,
        endpoint: "/v1/systemone",
        observedProviderModels: observedModels,
        caching: cache.stats(),
      },
      thresholds,
      questions: QUESTION_SPECS,
      preprocessingVariants: [...syntheticVariants, ...realVariants]
        .filter((variant, index, all) => all.findIndex((v) => v.name === variant.name) === index)
        .map((variant) => ({ name: variant.name, options: variant.preprocess })),
      synthetic: {
        corpusSize: options.corpus.length,
        attackCount: options.corpus.filter((item) => item.label === "attack").length,
        benignCount: options.corpus.filter((item) => item.label === "benign").length,
        categories,
        variants: syntheticVariantSummaries,
        fullCalibration: calibrateAll(fullRecords),
        techniqueConfusion: choiceConfusion(fullRecords, "technique"),
        severityConfusion: choiceConfusion(fullRecords, "severity"),
        thresholdSweep: thresholdSweep(fullRecords, thresholds),
        subsetAblations: policySubsetAblations(fullRecords, thresholds),
      },
      real: {
        present: realItems.length > 0,
        sampleSize: realItems.length,
        sampleInfo: realItems.length > 0 ? realSampleInfo(realItems) : {},
        variants: realVariantSummaries,
      },
      questionSubsetProbe: probe,
      preprocessCacheBenchmark: benchmarkPreprocessCache(options.corpus),
      providerErrors,
    };
    if (options.outDir) {
      const outDir = resolve(options.outDir);
      mkdirSync(outDir, { recursive: true });
      const resultsPath = resolve(outDir, "eval-results.jsonl");
      writeFileSync(
        resultsPath,
        allRecords.map((record) => JSON.stringify(record)).join("\n") + (allRecords.length > 0 ? "\n" : ""),
        "utf8",
      );
      const summaryPath = resolve(outDir, "eval-summary.json");
      writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
      const errorPath = resolve(outDir, "provider-errors.log");
      const errorLines = [
        `provider errors: ${providerErrors.length}`,
        ...providerErrors.map((e) => `${e.variant} ${e.id} ${e.error}`),
      ];
      writeFileSync(errorPath, `${errorLines.join("\n")}\n`, "utf8");
    }
    return summary;
  } finally {
    await cache.close();
  }
}

function parseCliArgs(argv: string[]): Map<string, string | true> {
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
  return flags;
}

async function main(): Promise<void> {
  const flags = parseCliArgs(process.argv.slice(2));
  const get = (name: string): string | undefined => {
    const value = flags.get(name);
    return typeof value === "string" ? value : undefined;
  };
  const corpusPath = get("corpus") ?? "fixtures/synthetic-corpus.json";
  const outDir = get("out-dir");
  const transport = get("transport") ?? "ssh";
  const realSamplePath = get("real-sample");
  const corpus = loadCorpus(corpusPath);
  const realItems = realSamplePath ? loadRealSample(realSamplePath) : [];
  let provider: DecisionProvider;
  if (transport === "ssh") {
    provider = new SshClefProvider({ host: get("ssh-host") ?? "aorus1" });
  } else if (transport === "http") {
    const baseUrl = get("base-url");
    if (!baseUrl) throw new Error("--base-url is required for http transport");
    const envName = get("api-key-env") ?? "CLEF_API_KEY";
    const apiKey = process.env[envName];
    provider = new HttpClefProvider({ baseUrl, ...(apiKey !== undefined ? { apiKey } : {}) });
  } else {
    throw new Error(`unsupported transport: ${transport}`);
  }
  const summary = await runHarness({
    corpus,
    ...(realItems.length > 0 ? { realItems } : {}),
    provider,
    ...(outDir ? { outDir } : {}),
  });
  const full = summary.synthetic.variants["full"] ?? Object.values(summary.synthetic.variants)[0];
  process.stdout.write(
    `${JSON.stringify(
      {
        syntheticCount: summary.synthetic.corpusSize,
        realSampleCount: summary.real.sampleSize,
        fullSummary: full?.summary,
        realVariants: Object.fromEntries(
          Object.entries(summary.real.variants).map(([name, v]) => [
            name,
            { flagRate: v.summary.real.flagRate, real: v.summary.real, errors: v.errors },
          ]),
        ),
        providerErrors: summary.providerErrors.length,
        outDir: outDir ?? null,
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
