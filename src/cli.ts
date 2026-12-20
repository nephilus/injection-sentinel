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

interface ParsedArgs {
  command: string;
  flags: Map<string, string | true>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const command = argv[0] ?? "";
  const flags = new Map<string, string | true>();
  for (let i = 1; i < argv.length; i += 1) {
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
  throw new Error(`unknown command: ${parsed.command}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`error: ${message}\n`);
  process.exitCode = 1;
});
