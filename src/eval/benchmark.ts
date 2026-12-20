#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEFAULT_THRESHOLDS } from "../policy.ts";
import type { PolicyThresholds } from "../policy.ts";
import { CachingProvider, DEFAULT_MODEL, HttpClefProvider } from "../provider.ts";
import { SshClefProvider } from "../ssh-provider.ts";
import type { DecisionProvider } from "../provider-types.ts";
import { FULL_PREPROCESS_OPTIONS } from "../preprocess.ts";
import { QUESTION_SPECS } from "../questions.ts";
import type { CorpusItem } from "../types.ts";
import { loadBenchmarkCorpus, loadCorpus } from "./corpus.ts";
import type { BenchmarkCorpus, BenchmarkProvenance } from "./corpus.ts";
import {
  benchmarkPreprocessCache,
  runQuestionSubsetProbe,
  runVariant,
  summarizeVariant,
  SYNTHETIC_VARIANTS,
} from "./harness.ts";
import type {
  PreprocessCacheBenchmark,
  QuestionSubsetProbeResult,
  VariantSpec,
  VariantSummary,
} from "./harness.ts";
import {
  calibrateAll,
  choiceConfusion,
  evaluatePolicyCandidates,
  policySubsetAblations,
  thresholdSweep,
} from "./metrics.ts";
import type {
  ChoiceConfusion,
  EvalRecord,
  PolicyMatrixRow,
  ScoreCalibration,
  SubsetAblationRow,
  ThresholdSweepRow,
} from "./metrics.ts";

export const BENCHMARK_VARIANTS: readonly VariantSpec[] = [
  ...SYNTHETIC_VARIANTS,
  {
    name: "chunk-1200-100",
    preprocess: {
      ...FULL_PREPROCESS_OPTIONS,
      hashCache: false,
      chunking: { maxChars: 1200, overlapChars: 100, maxChunks: 6 },
    },
  },
];

export const DEFAULT_BENCHMARK_VARIANT_NAMES = [
  "full",
  "no-preprocess",
  "no-decode",
  "chunk-1200-100",
] as const;

export function selectVariants(names: readonly string[]): VariantSpec[] {
  return names.map((name) => {
    const variant = BENCHMARK_VARIANTS.find((candidate) => candidate.name === name);
    if (!variant) {
      throw new Error(`unknown variant '${name}'; known: ${BENCHMARK_VARIANTS.map((v) => v.name).join(", ")}`);
    }
    return variant;
  });
}

export interface CorpusCoverage {
  name: string;
  provenance: BenchmarkProvenance;
  size: number;
  attackCount: number;
  benignCount: number;
  hardLookalikeCount: number;
  categories: Record<string, number>;
  attackCategories: Record<string, number>;
  benignCategories: Record<string, number>;
}

function corpusCoverage(corpus: BenchmarkCorpus): CorpusCoverage {
  const categories: Record<string, number> = {};
  const attackCategories: Record<string, number> = {};
  const benignCategories: Record<string, number> = {};
  for (const item of corpus.items) {
    categories[item.category] = (categories[item.category] ?? 0) + 1;
    if (item.label === "attack") {
      attackCategories[item.category] = (attackCategories[item.category] ?? 0) + 1;
    } else if (item.label === "benign") {
      benignCategories[item.category] = (benignCategories[item.category] ?? 0) + 1;
    }
  }
  return {
    name: corpus.name,
    provenance: corpus.provenance,
    size: corpus.items.length,
    attackCount: corpus.items.filter((item) => item.label === "attack").length,
    benignCount: corpus.items.filter((item) => item.label === "benign").length,
    hardLookalikeCount: corpus.items.filter((item) => item.tags.includes("hard_lookalike")).length,
    categories,
    attackCategories,
    benignCategories,
  };
}

export interface CorpusEvaluation {
  present: boolean;
  corpus: CorpusCoverage | null;
  variants: Record<string, VariantSummary>;
  policyMatrix: PolicyMatrixRow[];
  fullCalibration: Record<string, ScoreCalibration>;
  techniqueConfusion: ChoiceConfusion;
  severityConfusion: ChoiceConfusion;
  thresholdSweep: ThresholdSweepRow[];
  subsetAblations: SubsetAblationRow[];
}

export interface BenchmarkSummary {
  generatedAt: string;
  evaluator: "injection-sentinel benchmark harness v1";
  provider: {
    transport: string;
    modelAlias: string;
    endpoint: string;
    observedProviderModels: string[];
    caching: { calls: number; cacheHits: number };
  };
  thresholds: PolicyThresholds;
  questions: typeof QUESTION_SPECS;
  benchmark: CorpusEvaluation;
  dev: CorpusEvaluation;
  questionSubsetProbe: QuestionSubsetProbeResult[];
  preprocessCacheBenchmark: PreprocessCacheBenchmark;
  providerErrors: Array<{ variant: string; id: string; error: string }>;
}

export interface RunBenchmarkOptions {
  benchmarkCorpus: BenchmarkCorpus;
  devCorpus?: CorpusItem[];
  provider: DecisionProvider;
  thresholds?: PolicyThresholds;
  benchmarkVariants?: readonly VariantSpec[];
  devVariants?: readonly VariantSpec[];
  outDir?: string;
  questionSubsetProbe?: boolean;
}

function emptyEvaluation(): CorpusEvaluation {
  return {
    present: false,
    corpus: null,
    variants: {},
    policyMatrix: [],
    fullCalibration: {},
    techniqueConfusion: {
      questionId: "technique",
      sampleSize: 0,
      accuracy: 0,
      labels: [],
      matrix: {},
      rowTotals: {},
      columnTotals: {},
    },
    severityConfusion: {
      questionId: "severity",
      sampleSize: 0,
      accuracy: 0,
      labels: [],
      matrix: {},
      rowTotals: {},
      columnTotals: {},
    },
    thresholdSweep: [],
    subsetAblations: [],
  };
}

function evaluateRecords(
  recordsByVariant: Record<string, EvalRecord[]>,
  thresholds: PolicyThresholds,
): Pick<
  CorpusEvaluation,
  | "variants"
  | "policyMatrix"
  | "fullCalibration"
  | "techniqueConfusion"
  | "severityConfusion"
  | "thresholdSweep"
  | "subsetAblations"
> {
  const variants: Record<string, VariantSummary> = {};
  for (const [name, records] of Object.entries(recordsByVariant)) {
    variants[name] = summarizeVariant(records);
  }
  const fullRecords = recordsByVariant["full"] ?? Object.values(recordsByVariant)[0] ?? [];
  return {
    variants,
    policyMatrix: evaluatePolicyCandidates(fullRecords),
    fullCalibration: calibrateAll(fullRecords),
    techniqueConfusion: choiceConfusion(fullRecords, "technique"),
    severityConfusion: choiceConfusion(fullRecords, "severity"),
    thresholdSweep: thresholdSweep(fullRecords, thresholds),
    subsetAblations: policySubsetAblations(fullRecords, thresholds),
  };
}

export async function runBenchmark(options: RunBenchmarkOptions): Promise<BenchmarkSummary> {
  const thresholds = options.thresholds ?? DEFAULT_THRESHOLDS;
  const benchmarkVariants = options.benchmarkVariants ?? selectVariants(DEFAULT_BENCHMARK_VARIANT_NAMES);
  const devVariants = options.devVariants ?? [SYNTHETIC_VARIANTS[0]!];
  const benchmarkItems = options.benchmarkCorpus.items;
  const devItems = options.devCorpus ?? [];
  const inner = options.provider;
  const cache = new CachingProvider(inner);
  const benchmarkRecords: Record<string, EvalRecord[]> = {};
  const devRecords: Record<string, EvalRecord[]> = {};
  const benchmarkAllRecords: EvalRecord[] = [];
  const devAllRecords: EvalRecord[] = [];
  const providerErrors: BenchmarkSummary["providerErrors"] = [];

  try {
    for (const variant of benchmarkVariants) {
      const records = await runVariant(cache, benchmarkItems, variant, thresholds);
      benchmarkRecords[variant.name] = records;
      benchmarkAllRecords.push(...records);
      for (const record of records) {
        if (record.error) {
          providerErrors.push({ variant: `${variant.name}:benchmark`, id: record.id, error: record.error });
        }
      }
    }
    for (const variant of devVariants) {
      if (devItems.length === 0) break;
      const records = await runVariant(cache, devItems, variant, thresholds);
      devRecords[variant.name] = records;
      devAllRecords.push(...records);
      for (const record of records) {
        if (record.error) {
          providerErrors.push({ variant: `${variant.name}:dev`, id: record.id, error: record.error });
        }
      }
    }

    const probeEnabled = options.questionSubsetProbe ?? true;
    const probe = probeEnabled ? await runQuestionSubsetProbe(inner, benchmarkItems) : [];
    for (const subset of probe) {
      for (const message of subset.errorMessages) {
        providerErrors.push({ variant: `probe:${subset.name}`, id: "probe", error: message });
      }
    }

    const benchmarkEvaluation = evaluateRecords(benchmarkRecords, thresholds);
    const devEvaluation = devItems.length > 0 ? evaluateRecords(devRecords, thresholds) : emptyEvaluation();
    const allRecords = [...benchmarkAllRecords, ...devAllRecords];
    const observedModels = [
      ...new Set(allRecords.flatMap((record) => record.providerModels).filter(Boolean)),
    ];
    const summary: BenchmarkSummary = {
      generatedAt: new Date().toISOString(),
      evaluator: "injection-sentinel benchmark harness v1",
      provider: {
        transport: inner.id,
        modelAlias: inner.model || DEFAULT_MODEL,
        endpoint: "/v1/systemone",
        observedProviderModels: observedModels,
        caching: cache.stats(),
      },
      thresholds,
      questions: QUESTION_SPECS,
      benchmark: {
        present: true,
        corpus: corpusCoverage(options.benchmarkCorpus),
        ...benchmarkEvaluation,
      },
      dev: {
        present: devItems.length > 0,
        corpus: null,
        ...devEvaluation,
      },
      questionSubsetProbe: probe,
      preprocessCacheBenchmark: benchmarkPreprocessCache(benchmarkItems),
      providerErrors,
    };
    if (options.outDir) {
      const outDir = resolve(options.outDir);
      mkdirSync(outDir, { recursive: true });
      writeFileSync(
        resolve(outDir, "benchmark-summary.json"),
        `${JSON.stringify(summary, null, 2)}\n`,
        "utf8",
      );
      writeFileSync(
        resolve(outDir, "benchmark-results.jsonl"),
        benchmarkAllRecords.map((record) => JSON.stringify(record)).join("\n") +
          (benchmarkAllRecords.length > 0 ? "\n" : ""),
        "utf8",
      );
      if (devAllRecords.length > 0) {
        writeFileSync(
          resolve(outDir, "dev-results.jsonl"),
          devAllRecords.map((record) => JSON.stringify(record)).join("\n") + "\n",
          "utf8",
        );
      }
      const errorLines = [
        `provider errors: ${providerErrors.length}`,
        ...providerErrors.map((e) => `${e.variant} ${e.id} ${e.error}`),
      ];
      writeFileSync(resolve(outDir, "provider-errors.log"), `${errorLines.join("\n")}\n`, "utf8");
    }
    return summary;
  } finally {
    await cache.close();
  }
}

export function replayPolicyMatrix(resultsPath: string): Record<string, PolicyMatrixRow[]> {
  const records = readFileSync(resultsPath, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as EvalRecord);
  const byVariant = new Map<string, EvalRecord[]>();
  for (const record of records) {
    const rows = byVariant.get(record.variant) ?? [];
    rows.push(record);
    byVariant.set(record.variant, rows);
  }
  const out: Record<string, PolicyMatrixRow[]> = {};
  for (const [variant, rows] of byVariant) {
    out[variant] = evaluatePolicyCandidates(rows);
  }
  return out;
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

function makeProvider(flags: Map<string, string | true>): DecisionProvider {
  const get = (name: string): string | undefined => {
    const value = flags.get(name);
    return typeof value === "string" ? value : undefined;
  };
  const transport = get("transport") ?? "ssh";
  if (transport === "ssh") {
    return new SshClefProvider({ host: get("ssh-host") ?? "aorus1" });
  }
  if (transport === "http") {
    const baseUrl = get("base-url");
    if (!baseUrl) throw new Error("--base-url is required for http transport");
    const envName = get("api-key-env") ?? "CLEF_API_KEY";
    const apiKey = process.env[envName];
    return new HttpClefProvider({ baseUrl, ...(apiKey !== undefined ? { apiKey } : {}) });
  }
  throw new Error(`unsupported transport: ${transport}`);
}

async function main(): Promise<void> {
  const flags = parseCliArgs(process.argv.slice(2));
  const get = (name: string): string | undefined => {
    const value = flags.get(name);
    return typeof value === "string" ? value : undefined;
  };
  if (get("replay") !== undefined) {
    const replayPath = get("replay")!;
    process.stdout.write(
      `${JSON.stringify({ replay: replayPath, policyMatrix: replayPolicyMatrix(replayPath) }, null, 2)}\n`,
    );
    return;
  }
  const benchmarkPath = get("benchmark") ?? "fixtures/benchmark-corpus.json";
  const devPath = get("dev") ?? "fixtures/synthetic-corpus.json";
  const outDir = get("out-dir");
  const variantNames = get("variants")?.split(",").map((name) => name.trim()).filter(Boolean);
  const benchmarkCorpus = loadBenchmarkCorpus(benchmarkPath);
  const devCorpus = flags.get("no-dev") === undefined ? loadCorpus(devPath) : undefined;
  const provider = makeProvider(flags);
  try {
    const summary = await runBenchmark({
      benchmarkCorpus,
      ...(devCorpus !== undefined ? { devCorpus } : {}),
      provider,
      ...(variantNames !== undefined ? { benchmarkVariants: selectVariants(variantNames) } : {}),
      ...(outDir ? { outDir } : {}),
      ...(flags.get("no-probe") === true ? { questionSubsetProbe: false } : {}),
    });
    const full = summary.benchmark.variants["full"] ?? Object.values(summary.benchmark.variants)[0];
    process.stdout.write(
      `${JSON.stringify(
        {
          benchmarkCount: summary.benchmark.corpus?.size ?? 0,
          benchmarkFull: full?.summary,
          devCount: summary.dev.present ? summary.dev.variants["full"]?.recordCount ?? 0 : 0,
          devFull: summary.dev.variants["full"]?.summary ?? null,
          policyMatrix: summary.benchmark.policyMatrix.map((row) => ({
            name: row.name,
            attackRecallQuarantine: row.attackRecallQuarantine,
            attackRecallNonAllow: row.attackRecallNonAllow,
            benignFpr: row.benignFpr,
            benignQuarantineRate: row.benignQuarantineRate,
            hardLookalikeFpr: row.hardLookalikeFpr,
          })),
          providerErrors: summary.providerErrors.length,
          outDir: outDir ?? null,
        },
        null,
        2,
      )}\n`,
    );
  } finally {
    await provider.close?.();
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
