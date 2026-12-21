#!/usr/bin/env node
import { resolve } from "node:path";
import {
  DEFAULT_SHADOW_MAX_DISTRIBUTION_DRIFT,
  DEFAULT_SHADOW_MAX_ERROR_RATE,
  DEFAULT_SHADOW_MIN_SAMPLES,
  DEFAULT_SHADOW_REPORT_DAYS,
  buildShadowReport,
  formatShadowReport,
  readShadowLabels,
  readShadowLog,
} from "../shadow.ts";

function parseArgs(argv: string[]): Map<string, string | true> {
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (!arg.startsWith("--")) throw new Error(`unexpected argument: ${arg}`);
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
  return flags;
}

function getFlag(flags: Map<string, string | true>, name: string): string | undefined {
  const value = flags.get(name);
  return typeof value === "string" ? value : undefined;
}

function nonNegativeNumber(value: string | undefined, name: string): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`--${name} must be a non-negative number`);
  }
  return parsed;
}

function main(): void {
  const flags = parseArgs(process.argv.slice(2));
  if (flags.has("help")) {
    process.stdout.write(
      "usage: shadow-report.ts --log <jsonl> [--days 7] [--labels <jsonl>] [--min-samples N] [--max-error-rate N] [--max-distribution-drift N] [--json]\n",
    );
    return;
  }
  const logPath = getFlag(flags, "log");
  if (logPath === undefined) throw new Error("--log is required");
  const days = nonNegativeNumber(getFlag(flags, "days"), "days") ?? DEFAULT_SHADOW_REPORT_DAYS;
  const minSamplesRaw = nonNegativeNumber(getFlag(flags, "min-samples"), "min-samples");
  if (minSamplesRaw !== undefined && !Number.isInteger(minSamplesRaw)) {
    throw new Error("--min-samples must be a non-negative integer");
  }
  const minSamples = minSamplesRaw ?? DEFAULT_SHADOW_MIN_SAMPLES;
  const maxErrorRate =
    nonNegativeNumber(getFlag(flags, "max-error-rate"), "max-error-rate") ??
    DEFAULT_SHADOW_MAX_ERROR_RATE;
  const maxDrift =
    nonNegativeNumber(getFlag(flags, "max-distribution-drift"), "max-distribution-drift") ??
    DEFAULT_SHADOW_MAX_DISTRIBUTION_DRIFT;
  const labelsPath = getFlag(flags, "labels");
  const labels = labelsPath !== undefined ? readShadowLabels(labelsPath) : undefined;
  const records = readShadowLog(logPath);
  const report = buildShadowReport(records, {
    days,
    minSamples,
    maxErrorRate,
    maxDistributionDrift: maxDrift,
    ...(labels !== undefined ? { labels } : {}),
  });
  if (flags.get("json") === true) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(formatShadowReport(report, resolve(logPath)));
  }
}

const isMain =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (isMain) {
  try {
    main();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`error: ${message}\n`);
    process.exitCode = 1;
  }
}
