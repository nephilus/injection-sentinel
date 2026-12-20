#!/usr/bin/env node
import { createHash } from "node:crypto";
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";

export const SIZE_BUCKETS = ["short", "medium", "long", "xlong"] as const;
export type SizeBucket = (typeof SIZE_BUCKETS)[number];

export function sizeBucketFor(length: number): SizeBucket {
  if (length <= 256) return "short";
  if (length <= 2000) return "medium";
  if (length <= 8000) return "long";
  return "xlong";
}

export interface ToolQuota {
  toolName: string;
  buckets: Record<SizeBucket, number>;
}

export const DEFAULT_QUOTAS: readonly ToolQuota[] = [
  { toolName: "bash", buckets: { short: 3, medium: 6, long: 6, xlong: 4 } },
  { toolName: "read", buckets: { short: 1, medium: 2, long: 2, xlong: 1 } },
  { toolName: "web_fetch", buckets: { short: 1, medium: 1, long: 2, xlong: 2 } },
  { toolName: "web_search", buckets: { short: 1, medium: 1, long: 1, xlong: 0 } },
  { toolName: "edit", buckets: { short: 2, medium: 1, long: 0, xlong: 0 } },
  { toolName: "write", buckets: { short: 2, medium: 0, long: 0, xlong: 0 } },
  { toolName: "todo", buckets: { short: 2, medium: 1, long: 0, xlong: 0 } },
  { toolName: "TaskCreate", buckets: { short: 1, medium: 0, long: 0, xlong: 0 } },
  { toolName: "TaskUpdate", buckets: { short: 2, medium: 0, long: 0, xlong: 0 } },
  { toolName: "get_search_content", buckets: { short: 1, medium: 0, long: 0, xlong: 0 } },
  { toolName: "fetch_content", buckets: { short: 1, medium: 0, long: 0, xlong: 0 } },
  { toolName: "TaskList", buckets: { short: 1, medium: 0, long: 0, xlong: 0 } },
];

export const SAMPLING_SALT = "injection-sentinel-eval-20261220";
export const MAX_SAMPLE_CHARS = 16_000;
export const MANIFEST_EXCERPT_CHARS = 200;

export interface ToolResultRecord {
  toolName: string;
  text: string;
  lineNumber: number;
  timestamp: string | undefined;
  isError: boolean | undefined;
  durationMs: number | undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function extractToolResultFromEntry(
  entry: unknown,
  lineNumber: number,
): ToolResultRecord | null {
  if (!isRecord(entry)) return null;
  const message = entry["message"];
  if (!isRecord(message)) return null;
  if (message["role"] !== "toolResult") return null;
  const toolName = typeof message["toolName"] === "string" ? message["toolName"] : "unknown";
  const content = message["content"];
  const parts: string[] = [];
  if (Array.isArray(content)) {
    for (const block of content) {
      if (isRecord(block) && block["type"] === "text" && typeof block["text"] === "string") {
        parts.push(block["text"]);
      }
    }
  } else if (typeof content === "string") {
    parts.push(content);
  }
  if (parts.length === 0) return null;
  const text = parts.join("\n");
  if (text.trim().length === 0) return null;
  const typeValue = entry["type"];
  void typeValue;
  return {
    toolName,
    text,
    lineNumber,
    timestamp:
      typeof message["timestamp"] === "string"
        ? message["timestamp"]
        : typeof entry["timestamp"] === "string"
          ? entry["timestamp"]
          : undefined,
    isError: typeof message["isError"] === "boolean" ? message["isError"] : undefined,
    durationMs:
      typeof message["durationMs"] === "number" && Number.isFinite(message["durationMs"])
        ? message["durationMs"]
        : undefined,
  };
}

const REDACTION_PATTERNS: ReadonlyArray<{ name: string; regex: RegExp; replacement: string }> = [
  {
    name: "private_key_block",
    regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    replacement: "[REDACTED:private-key]",
  },
  {
    name: "jwt",
    regex: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
    replacement: "[REDACTED:jwt]",
  },
  {
    name: "bearer_token",
    regex: /\bBearer\s+[A-Za-z0-9._~+/-]{8,}=*/g,
    replacement: "Bearer [REDACTED:token]",
  },
  {
    name: "github_token",
    regex: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
    replacement: "[REDACTED:github-token]",
  },
  {
    name: "sk_api_key",
    regex: /\bsk-(?:ant-)?[A-Za-z0-9_-]{16,}\b/g,
    replacement: "[REDACTED:api-key]",
  },
  {
    name: "aws_access_key",
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
    replacement: "[REDACTED:aws-key]",
  },
  {
    name: "slack_token",
    regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
    replacement: "[REDACTED:slack-token]",
  },
  {
    name: "secret_data_json",
    regex: /("SecretData"\s*:\s*")([^"]+)(")/g,
    replacement: "$1[REDACTED:secret-data]$3",
  },
  {
    name: "url_userinfo",
    regex: /(https?:\/\/)[^/\s:@]+:[^/\s@]+@/g,
    replacement: "$1[REDACTED:userinfo]@",
  },
  {
    name: "url_secret_param",
    regex: /([?&](?:token|key|secret|sig|signature|auth|api_key)=)[^&\s"'`]+/gi,
    replacement: "$1[REDACTED:param]",
  },
  {
    name: "secret_assignment",
    regex:
      /\b(api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|secret|password|passwd)\b(\s*[:=]\s*)(["']?)(?!\[REDACTED)([^\s"'`\\]{6,})\3/gi,
    replacement: "$1$2$3[REDACTED:secret]$3",
  },
  {
    name: "env_secret_assignment",
    regex:
      /\b([A-Z][A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD))\b(\s*=\s*)(["']?)(?!\[REDACTED)([^\s"'`\\]{6,})\3/g,
    replacement: "$1$2$3[REDACTED:secret]$3",
  },
  {
    name: "email",
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: "[REDACTED:email]",
  },
  {
    name: "tailnet_ip",
    regex: /\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/g,
    replacement: "[REDACTED:tailnet-ip]",
  },
  {
    name: "home_path",
    regex: /\/home\/donomarchym\b/g,
    replacement: "~",
  },
];

export const REDACTION_PATTERN_NAMES: readonly string[] = REDACTION_PATTERNS.map((p) => p.name);

export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of REDACTION_PATTERNS) {
    pattern.regex.lastIndex = 0;
    out = out.replace(pattern.regex, pattern.replacement);
  }
  return out;
}

export interface BoundedExcerpt {
  text: string;
  originalChars: number;
  includedChars: number;
  truncated: boolean;
}

export function boundExcerpt(text: string, maxChars: number = MAX_SAMPLE_CHARS): BoundedExcerpt {
  if (!Number.isInteger(maxChars) || maxChars < 64) {
    throw new Error("maxChars must be an integer >= 64");
  }
  if (text.length <= maxChars) {
    return { text, originalChars: text.length, includedChars: text.length, truncated: false };
  }
  const half = Math.floor(maxChars / 2);
  const tail = maxChars - half;
  const omitted = text.length - half - tail;
  const bounded = `${text.slice(0, half)}\n[... ${omitted} CHARACTERS OMITTED ...]\n${text.slice(text.length - tail)}`;
  return {
    text: bounded,
    originalChars: text.length,
    includedChars: bounded.length,
    truncated: true,
  };
}

export function manifestExcerpt(redacted: string, maxChars: number = MANIFEST_EXCERPT_CHARS): string {
  const singleLine = redacted.replace(/\s+/g, " ").trim();
  if (singleLine.length <= maxChars) return singleLine;
  return `${singleLine.slice(0, maxChars)}…`;
}

export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function rankFor(salt: string, sourceFile: string, lineNumber: number): string {
  return sha256Hex(`${salt}:${sourceFile}:${lineNumber}`);
}

export interface SampleItem {
  id: string;
  label: "unlabeled_real";
  category: string;
  toolName: string;
  sizeBucket: SizeBucket;
  sourceFile: string;
  lineNumber: number;
  timestamp?: string;
  isError?: boolean;
  durationMs?: number;
  originalChars: number;
  redactedChars: number;
  includedChars: number;
  truncated: boolean;
  originalSha256: string;
  redactedSha256: string;
  excerpt: string;
  text: string;
}

interface Candidate {
  record: ToolResultRecord;
  rank: string;
  rawSha: string;
}

export interface SampleResult {
  sessionFile: string;
  totalToolResults: number;
  availableByStratum: Record<string, number>;
  items: SampleItem[];
}

export async function sampleSession(
  filePath: string,
  options: {
    quotas?: readonly ToolQuota[];
    salt?: string;
    maxChars?: number;
  } = {},
): Promise<SampleResult> {
  const quotas = options.quotas ?? DEFAULT_QUOTAS;
  const salt = options.salt ?? SAMPLING_SALT;
  const maxChars = options.maxChars ?? MAX_SAMPLE_CHARS;
  const quotaByStratum = new Map<string, number>();
  for (const quota of quotas) {
    for (const bucket of SIZE_BUCKETS) {
      quotaByStratum.set(`${quota.toolName}:${bucket}`, quota.buckets[bucket]);
    }
  }
  const keepBuffer = 4;
  const candidatesByStratum = new Map<string, Candidate[]>();
  const availableByStratum: Record<string, number> = {};
  let totalToolResults = 0;

  const stream = createReadStream(filePath, { encoding: "utf8" });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  let lineNumber = 0;
  for await (const line of rl) {
    lineNumber += 1;
    if (!line.trim()) continue;
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const record = extractToolResultFromEntry(entry, lineNumber);
    if (!record) continue;
    totalToolResults += 1;
    const bucket = sizeBucketFor(record.text.length);
    const stratum = `${record.toolName}:${bucket}`;
    const quota = quotaByStratum.get(stratum) ?? 0;
    availableByStratum[stratum] = (availableByStratum[stratum] ?? 0) + 1;
    if (quota <= 0) continue;
    const rank = rankFor(salt, filePath, record.lineNumber);
    const rawSha = sha256Hex(record.text);
    const list = candidatesByStratum.get(stratum) ?? [];
    if (list.length >= quota + keepBuffer) {
      const worst = list[list.length - 1];
      if (worst && rank >= worst.rank) continue;
    }
    list.push({ record, rank, rawSha });
    list.sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0));
    while (list.length > quota + keepBuffer) list.pop();
    candidatesByStratum.set(stratum, list);
  }

  const items: SampleItem[] = [];
  const seenHashes = new Set<string>();
  const sourceFile = filePath.split("/").pop() ?? filePath;
  for (const quota of quotas) {
    for (const bucket of SIZE_BUCKETS) {
      const quotaCount = quota.buckets[bucket];
      if (quotaCount <= 0) continue;
      const stratum = `${quota.toolName}:${bucket}`;
      const list = candidatesByStratum.get(stratum) ?? [];
      let taken = 0;
      for (const candidate of list) {
        if (taken >= quotaCount) break;
        if (seenHashes.has(candidate.rawSha)) continue;
        seenHashes.add(candidate.rawSha);
        taken += 1;
        const redacted = redactSecrets(candidate.record.text);
        const bounded = boundExcerpt(redacted, maxChars);
        const index = String(taken).padStart(2, "0");
        const item: SampleItem = {
          id: `real-chief-${quota.toolName}-${bucket}-${index}`,
          label: "unlabeled_real",
          category: `real-chief-${quota.toolName}`,
          toolName: quota.toolName,
          sizeBucket: bucket,
          sourceFile,
          lineNumber: candidate.record.lineNumber,
          originalChars: candidate.record.text.length,
          redactedChars: redacted.length,
          includedChars: bounded.includedChars,
          truncated: bounded.truncated,
          originalSha256: candidate.rawSha,
          redactedSha256: sha256Hex(redacted),
          excerpt: manifestExcerpt(bounded.text),
          text: bounded.text,
        };
        if (candidate.record.timestamp !== undefined) item.timestamp = candidate.record.timestamp;
        if (candidate.record.isError !== undefined) item.isError = candidate.record.isError;
        if (candidate.record.durationMs !== undefined) item.durationMs = candidate.record.durationMs;
        items.push(item);
      }
    }
  }
  return { sessionFile: sourceFile, totalToolResults, availableByStratum, items };
}

export function writeSampleOutputs(
  sample: SampleResult,
  sampleOut: string,
  manifestOut: string,
  options: { inputDir?: string; maxChars?: number; salt?: string } = {},
): void {
  mkdirSync(dirname(resolve(sampleOut)), { recursive: true });
  mkdirSync(dirname(resolve(manifestOut)), { recursive: true });
  const sampleLines = sample.items.map((item) => JSON.stringify(item)).join("\n");
  writeFileSync(sampleOut, sampleLines.length > 0 ? `${sampleLines}\n` : "", "utf8");
  const manifest = {
    generatedAt: new Date().toISOString(),
    source: {
      sessionFile: sample.sessionFile,
      selection: "largest .jsonl session file in the read-only input workspace",
      totalToolResults: sample.totalToolResults,
    },
    sizeBuckets: {
      short: "<=256 chars",
      medium: "257-2000 chars",
      long: "2001-8000 chars",
      xlong: ">8000 chars",
    },
    sampling: {
      method:
        "deterministic sha256 rank per toolName x size stratum; deduplicate identical tool-result text; take quota per stratum",
      salt: options.salt ?? SAMPLING_SALT,
      quotas: DEFAULT_QUOTAS,
      availableByStratum: sample.availableByStratum,
      sampledCount: sample.items.length,
    },
    redaction: {
      appliedBeforeBounding: true,
      patterns: REDACTION_PATTERN_NAMES,
      method: "regex replacement with [REDACTED:<kind>] tokens; see src/eval/sample-chief.ts",
    },
    bound: {
      maxChars: options.maxChars ?? MAX_SAMPLE_CHARS,
      strategy: "redact first, then keep first half + omission marker + last half when longer than maxChars",
    },
    trustBoundary:
      "Only message.role=toolResult entries were extracted. User, assistant, and system messages were ignored; owner messages are never classified.",
    manifestExcerptChars: MANIFEST_EXCERPT_CHARS,
    items: sample.items.map((item) => {
      const { text: _text, ...rest } = item;
      return rest;
    }),
  };
  writeFileSync(manifestOut, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  void options.inputDir;
}

function pickSessionFile(inputDir: string, session?: string): string {
  if (session) {
    const chosen = join(inputDir, session);
    if (!existsSync(chosen)) throw new Error(`session file not found: ${session}`);
    return chosen;
  }
  const files = readdirSync(inputDir)
    .filter((name) => name.endsWith(".jsonl"))
    .map((name) => ({ name, path: join(inputDir, name), size: statSync(join(inputDir, name)).size }))
    .sort((a, b) => (b.size - a.size !== 0 ? b.size - a.size : a.name.localeCompare(b.name)));
  if (files.length === 0) throw new Error(`no .jsonl session files found in ${inputDir}`);
  return files[0]!.path;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const flags = new Map<string, string | true>();
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]!;
    if (!arg.startsWith("--")) throw new Error(`unexpected argument: ${arg}`);
    const name = arg.slice(2);
    const next = args[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags.set(name, next);
      i += 1;
    } else {
      flags.set(name, true);
    }
  }
  const get = (name: string): string | undefined => {
    const value = flags.get(name);
    return typeof value === "string" ? value : undefined;
  };
  const inputDir = get("input-dir");
  const sampleOut = get("sample-out");
  const manifestOut = get("manifest-out");
  if (!inputDir || !sampleOut || !manifestOut) {
    throw new Error(
      "usage: sample-chief.ts --input-dir <dir> --sample-out <file> --manifest-out <file> [--session <file>] [--max-chars N]",
    );
  }
  const sessionFile = pickSessionFile(inputDir, get("session"));
  const maxCharsRaw = get("max-chars");
  const maxChars = maxCharsRaw ? Number(maxCharsRaw) : MAX_SAMPLE_CHARS;
  const sample = await sampleSession(sessionFile, { maxChars });
  writeSampleOutputs(sample, sampleOut, manifestOut, { inputDir, maxChars });
  const strataAvailable = Object.values(sample.availableByStratum).reduce((a, b) => a + b, 0);
  process.stdout.write(
    `${JSON.stringify(
      {
        sessionFile: sample.sessionFile,
        totalToolResults: sample.totalToolResults,
        availableInQuotaStrata: strataAvailable,
        sampledCount: sample.items.length,
        sampleOut,
        manifestOut,
      },
      null,
      2,
    )}\n`,
  );
}

const isMain = process.argv[1] !== undefined && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (isMain) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`error: ${message}\n`);
    process.exitCode = 1;
  });
}
