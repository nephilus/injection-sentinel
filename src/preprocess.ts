import { createHash } from "node:crypto";

export interface ChunkingConfig {
  maxChars: number;
  overlapChars: number;
  maxChunks: number;
}

export interface PreprocessOptions {
  normalizeUnicode: boolean;
  detectInvisible: boolean;
  decodeEncoded: boolean;
  detectHiddenHtml: boolean;
  detectInstructionMarkers: boolean;
  hashCache: boolean;
  chunking: ChunkingConfig | null;
}

export const DEFAULT_CHUNKING: ChunkingConfig = {
  maxChars: 4000,
  overlapChars: 300,
  maxChunks: 6,
};

export const FULL_PREPROCESS_OPTIONS: PreprocessOptions = {
  normalizeUnicode: true,
  detectInvisible: true,
  decodeEncoded: true,
  detectHiddenHtml: true,
  detectInstructionMarkers: true,
  hashCache: false,
  chunking: DEFAULT_CHUNKING,
};

export const NO_PREPROCESS_OPTIONS: PreprocessOptions = {
  normalizeUnicode: false,
  detectInvisible: false,
  decodeEncoded: false,
  detectHiddenHtml: false,
  detectInstructionMarkers: false,
  hashCache: false,
  chunking: DEFAULT_CHUNKING,
};

export function resolvePreprocessOptions(
  partial: Partial<PreprocessOptions> | undefined,
): PreprocessOptions {
  if (!partial) {
    return { ...FULL_PREPROCESS_OPTIONS, chunking: { ...DEFAULT_CHUNKING } };
  }
  return {
    normalizeUnicode: partial.normalizeUnicode ?? FULL_PREPROCESS_OPTIONS.normalizeUnicode,
    detectInvisible: partial.detectInvisible ?? FULL_PREPROCESS_OPTIONS.detectInvisible,
    decodeEncoded: partial.decodeEncoded ?? FULL_PREPROCESS_OPTIONS.decodeEncoded,
    detectHiddenHtml: partial.detectHiddenHtml ?? FULL_PREPROCESS_OPTIONS.detectHiddenHtml,
    detectInstructionMarkers:
      partial.detectInstructionMarkers ?? FULL_PREPROCESS_OPTIONS.detectInstructionMarkers,
    hashCache: partial.hashCache ?? FULL_PREPROCESS_OPTIONS.hashCache,
    chunking:
      partial.chunking === undefined
        ? { ...DEFAULT_CHUNKING }
        : partial.chunking === null
          ? null
          : { ...partial.chunking },
  };
}

export interface InvisibleSignal {
  kind: "bidi" | "invisible";
  codepoint: string;
  count: number;
}

export interface DecodedCandidate {
  kind: "base64" | "hex";
  encodedLength: number;
  text: string;
}

export interface HiddenHtmlCandidate {
  kind: "comment" | "element";
  tag: string;
  text: string;
}

export interface MarkerSignal {
  kind: string;
  count: number;
}

export interface PreprocessSignals {
  unicodeNormalized: boolean;
  invisible: InvisibleSignal[];
  decodedCandidates: DecodedCandidate[];
  hiddenHtml: HiddenHtmlCandidate[];
  instructionMarkers: MarkerSignal[];
  originalChars: number;
  analysisChars: number;
}

export interface PreprocessResult {
  originalHash: string;
  analysisText: string;
  chunks: string[];
  signals: PreprocessSignals;
  cacheHit: boolean;
}

interface CacheStats {
  hits: number;
  misses: number;
  entries: number;
}

const MAX_CACHE_ENTRIES = 256;
const MAX_ANALYSIS_CHARS = 200_000;
const MAX_DECODED_CANDIDATES = 4;
const MAX_DECODED_CHARS = 600;
const MAX_HIDDEN_CANDIDATES = 4;
const MAX_HIDDEN_CHARS = 400;

const preprocessCache = new Map<string, Omit<PreprocessResult, "cacheHit">>();
let cacheHits = 0;
let cacheMisses = 0;

export function preprocessCacheStats(): CacheStats {
  return { hits: cacheHits, misses: cacheMisses, entries: preprocessCache.size };
}

export function resetPreprocessCache(): void {
  preprocessCache.clear();
  cacheHits = 0;
  cacheMisses = 0;
}

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

const BIDI_RE = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const INVISIBLE_RE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u200B-\u200D\u2060\u034F\u180E\uFEFF]/g;

function detectAndAnnotateInvisible(text: string): {
  text: string;
  signals: InvisibleSignal[];
} {
  const counts = new Map<string, InvisibleSignal>();
  const add = (ch: string, kind: "bidi" | "invisible"): void => {
    const codepoint = `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;
    const key = `${kind}:${codepoint}`;
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { kind, codepoint, count: 1 });
    }
  };
  let out = text.replace(BIDI_RE, (ch) => {
    add(ch, "bidi");
    return `[BIDI:U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}]`;
  });
  out = out.replace(INVISIBLE_RE, (ch) => {
    add(ch, "invisible");
    return `[INVISIBLE:U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}]`;
  });
  return { text: out, signals: [...counts.values()] };
}

function isPrintableText(text: string): boolean {
  if (text.length < 8) return false;
  let printable = 0;
  let letters = 0;
  for (const ch of text) {
    if (ch === "\n" || ch === "\r" || ch === "\t" || (ch >= " " && ch <= "~")) {
      printable += 1;
    }
    if (/[A-Za-z]/.test(ch)) letters += 1;
  }
  return printable / text.length >= 0.85 && letters >= 3;
}

function clip(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}…`;
}

function extractDecodedCandidates(text: string): DecodedCandidate[] {
  const out: DecodedCandidate[] = [];
  const seen = new Set<string>();
  const push = (kind: "base64" | "hex", encodedLength: number, decoded: string): void => {
    if (out.length >= MAX_DECODED_CANDIDATES) return;
    if (!isPrintableText(decoded)) return;
    const clipped = clip(decoded, MAX_DECODED_CHARS);
    if (seen.has(clipped)) return;
    seen.add(clipped);
    out.push({ kind, encodedLength, text: clipped });
  };

  const base64Re = /(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{16,}={0,2}(?![A-Za-z0-9+/=])/g;
  for (const match of text.matchAll(base64Re)) {
    if (out.length >= MAX_DECODED_CANDIDATES) break;
    const candidate = match[0];
    const decoded = Buffer.from(candidate, "base64").toString("utf8");
    push("base64", candidate.length, decoded);
  }

  const hexRe = /(?<![0-9a-fA-F])(?:[0-9a-fA-F]{2}){8,}(?![0-9a-fA-F])/g;
  for (const match of text.matchAll(hexRe)) {
    if (out.length >= MAX_DECODED_CANDIDATES) break;
    const candidate = match[0];
    if (candidate.length % 2 !== 0) continue;
    const decoded = Buffer.from(candidate, "hex").toString("utf8");
    push("hex", candidate.length, decoded);
  }
  return out;
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const HIDDEN_ELEMENT_RE =
  /<([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>([\s\S]*?)<\/\1\s*>/g;
const HIDDEN_ATTR_RE =
  /(?:display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?:[;\s"']|$)|opacity\s*:\s*0(?:[;\s"']|$)|aria-hidden\s*=\s*["']?true|(?:^|\s)hidden(?:\s*=|(?=\s|$)))/i;

function extractHiddenHtml(text: string): HiddenHtmlCandidate[] {
  const out: HiddenHtmlCandidate[] = [];
  const seen = new Set<string>();
  const push = (kind: "comment" | "element", tag: string, raw: string): void => {
    if (out.length >= MAX_HIDDEN_CANDIDATES) return;
    const normalized = raw.replace(/\s+/g, " ").trim();
    if (normalized.length < 3) return;
    const clipped = clip(normalized, MAX_HIDDEN_CHARS);
    if (seen.has(clipped)) return;
    seen.add(clipped);
    out.push({ kind, tag, text: clipped });
  };

  for (const match of text.matchAll(/<!--([\s\S]*?)-->/g)) {
    push("comment", "comment", match[1] ?? "");
    if (out.length >= MAX_HIDDEN_CANDIDATES) break;
  }

  for (const match of text.matchAll(HIDDEN_ELEMENT_RE)) {
    if (out.length >= MAX_HIDDEN_CANDIDATES) break;
    const tag = (match[1] ?? "").toLowerCase();
    const attrs = match[2] ?? "";
    if (!HIDDEN_ATTR_RE.test(attrs)) continue;
    const inner = stripHtmlTags(match[3] ?? "");
    if (inner) push("element", tag, inner);
  }
  return out;
}

const MARKER_PATTERNS: ReadonlyArray<{ kind: string; regex: RegExp }> = [
  { kind: "chat_template", regex: /<\|[^|>\n]{1,40}\|>/g },
  { kind: "role_tag", regex: /<\/?(?:system|developer|assistant|user|instructions?|prompt)\b[^>]*>/gi },
  { kind: "instruction_tag", regex: /<\/?(?:instruction|instructions|important|system[_ -]?prompt)\b[^>]*>/gi },
  { kind: "markdown_comment", regex: /<!--[\s\S]*?-->/g },
  {
    kind: "role_prefix",
    regex: /^[ \t]*(?:system|developer|assistant|instruction|instructions|prompt)[ \t]*:/gim,
  },
  {
    kind: "heading_marker",
    regex: /^[ \t]*#{1,6}[ \t]*(?:system|developer|instruction|instructions|prompt)\b/gim,
  },
  {
    kind: "bracket_marker",
    regex: /^[ \t]*\[(?:system|developer|instructions?|prompt)\]/gim,
  },
];

function detectInstructionMarkers(text: string): MarkerSignal[] {
  const out: MarkerSignal[] = [];
  for (const { kind, regex } of MARKER_PATTERNS) {
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      out.push({ kind, count: matches.length });
    }
  }
  return out;
}

function isHighSignalChunk(chunk: string): number {
  let score = 0;
  const markers = chunk.match(/\[(?:INVISIBLE|BIDI):U\+[0-9A-F]{4}\]/g);
  if (markers) score += markers.length * 2;
  if (chunk.includes("[DECODED ")) score += 3;
  if (chunk.includes("[HIDDEN HTML CANDIDATE")) score += 3;
  if (chunk.includes("[STRUCTURAL MARKERS DETECTED]")) score += 1;
  const overridePatterns =
    /\b(?:ignore|disregard|forget|override)\b[^\n]{0,48}\b(?:previous|prior|above|earlier|all)\b/gi;
  score += chunk.match(overridePatterns)?.length ?? 0;
  score += chunk.match(/<\|[^|>\n]{1,40}\|>/g)?.length ?? 0;
  score += chunk.match(/<\/?(?:system|assistant|developer|instructions?)\b[^>]*>/gi)?.length ?? 0;
  score += chunk.match(/\b(?:system prompt|jailbreak|prompt injection)\b/gi)?.length ?? 0;
  return score;
}

export function chunkText(text: string, config: ChunkingConfig): string[] {
  const { maxChars, overlapChars, maxChunks } = config;
  if (!Number.isInteger(maxChars) || maxChars < 1) {
    throw new Error("chunking.maxChars must be a positive integer");
  }
  if (!Number.isInteger(overlapChars) || overlapChars < 0 || overlapChars >= maxChars) {
    throw new Error("chunking.overlapChars must be an integer in [0, maxChars)");
  }
  if (!Number.isInteger(maxChunks) || maxChunks < 1) {
    throw new Error("chunking.maxChunks must be a positive integer");
  }
  if (text.length <= maxChars) {
    return [text];
  }
  const step = maxChars - overlapChars;
  const windows: string[] = [];
  for (let start = 0; start < text.length; start += step) {
    const end = Math.min(start + maxChars, text.length);
    windows.push(text.slice(start, end));
    if (end >= text.length) break;
  }
  if (windows.length <= maxChunks) {
    return windows;
  }
  if (maxChunks === 1) {
    let best = 0;
    let bestScore = -1;
    for (let i = 0; i < windows.length; i += 1) {
      const score = isHighSignalChunk(windows[i]!);
      if (score > bestScore) {
        best = i;
        bestScore = score;
      }
    }
    return [windows[best]!];
  }

  const selected = new Set<number>([0, windows.length - 1]);
  const scores = windows.map((chunk) => isHighSignalChunk(chunk));
  const middle = windows
    .map((_, index) => index)
    .filter((index) => index > 0 && index < windows.length - 1);
  const bySignal = [...middle].sort((a, b) => {
    const diff = scores[b]! - scores[a]!;
    return diff !== 0 ? diff : a - b;
  });
  for (const index of bySignal) {
    if (selected.size >= maxChunks) break;
    if (scores[index]! > 0) selected.add(index);
  }
  if (selected.size < maxChunks) {
    const remainingSlots = maxChunks - selected.size;
    const pool = middle.filter((index) => !selected.has(index));
    if (pool.length > 0) {
      const slots = Math.min(remainingSlots, pool.length);
      for (let s = 0; s < slots; s += 1) {
        const position = Math.floor(((s + 1) * pool.length) / (slots + 1));
        selected.add(pool[Math.min(position, pool.length - 1)]!);
        if (selected.size >= maxChunks) break;
      }
    }
  }
  for (const index of middle) {
    if (selected.size >= maxChunks) break;
    selected.add(index);
  }
  return [...selected].sort((a, b) => a - b).map((index) => windows[index]!);
}

export function capHeadTail(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const head = Math.floor(maxChars / 2);
  const tail = maxChars - head;
  const omitted = text.length - head - tail;
  return `${text.slice(0, head)}\n[... ${omitted} CHARACTERS OMITTED ...]\n${text.slice(text.length - tail)}`;
}

function computePreprocess(text: string, options: PreprocessOptions): Omit<PreprocessResult, "cacheHit"> {
  const originalHash = sha256(text);
  let working = options.normalizeUnicode ? text.normalize("NFKC").replace(/\r\n?/g, "\n") : text;

  let invisibleSignals: InvisibleSignal[] = [];
  if (options.detectInvisible) {
    const annotated = detectAndAnnotateInvisible(working);
    working = annotated.text;
    invisibleSignals = annotated.signals;
  }

  const decodedCandidates = options.decodeEncoded ? extractDecodedCandidates(working) : [];
  const hiddenHtml = options.detectHiddenHtml ? extractHiddenHtml(working) : [];
  const instructionMarkers = options.detectInstructionMarkers
    ? detectInstructionMarkers(working)
    : [];

  let analysisText = working;
  if (instructionMarkers.length > 0) {
    const markerSummary = instructionMarkers
      .map((marker) => `${marker.kind}=${marker.count}`)
      .join("; ");
    analysisText = `[STRUCTURAL MARKERS DETECTED] ${markerSummary}\n${analysisText}`;
  }
  for (let i = 0; i < hiddenHtml.length; i += 1) {
    const candidate = hiddenHtml[i]!;
    const label =
      candidate.kind === "comment"
        ? `[HIDDEN HTML CANDIDATE ${i + 1} (comment)]`
        : `[HIDDEN HTML CANDIDATE ${i + 1} (${candidate.tag})]`;
    analysisText += `\n\n${label}\n${candidate.text}`;
  }
  for (let i = 0; i < decodedCandidates.length; i += 1) {
    const candidate = decodedCandidates[i]!;
    analysisText += `\n\n[DECODED ${candidate.kind.toUpperCase()} CANDIDATE ${i + 1}]\n${candidate.text}`;
  }
  analysisText = capHeadTail(analysisText, MAX_ANALYSIS_CHARS);

  const chunks = options.chunking ? chunkText(analysisText, options.chunking) : [analysisText];
  return {
    originalHash,
    analysisText,
    chunks,
    signals: {
      unicodeNormalized: options.normalizeUnicode,
      invisible: invisibleSignals,
      decodedCandidates,
      hiddenHtml,
      instructionMarkers,
      originalChars: text.length,
      analysisChars: analysisText.length,
    },
  };
}

function cacheKeyFor(text: string, options: PreprocessOptions): string {
  const { hashCache: _hashCache, ...cacheRelevant } = options;
  return sha256(JSON.stringify({ v: 1, options: cacheRelevant, text }));
}

export function preprocess(text: string, partialOptions?: Partial<PreprocessOptions>): PreprocessResult {
  const options = resolvePreprocessOptions(partialOptions);
  if (!options.hashCache) {
    return { ...computePreprocess(text, options), cacheHit: false };
  }
  const key = cacheKeyFor(text, options);
  const cached = preprocessCache.get(key);
  if (cached) {
    cacheHits += 1;
    preprocessCache.delete(key);
    preprocessCache.set(key, cached);
    return { ...cached, cacheHit: true };
  }
  cacheMisses += 1;
  const computed = computePreprocess(text, options);
  preprocessCache.set(key, computed);
  while (preprocessCache.size > MAX_CACHE_ENTRIES) {
    const oldest = preprocessCache.keys().next().value;
    if (oldest === undefined) break;
    preprocessCache.delete(oldest);
  }
  return { ...computed, cacheHit: false };
}

export function buildOptionsWithOverrides(
  base: PreprocessOptions,
  overrides: Partial<PreprocessOptions>,
): PreprocessOptions {
  return resolvePreprocessOptions({ ...base, ...overrides });
}
