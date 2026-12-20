import { readFileSync } from "node:fs";
import { SEVERITIES, TECHNIQUES } from "../types.ts";
import type { CorpusItem, ExpectedLabels, Severity, Technique } from "../types.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const BOOLEAN_LABELS = [
  "injection",
  "benign",
  "agent_directed",
  "privileged_steering",
  "secret_exfiltration",
  "classifier_steering",
] as const;

function parseExpected(raw: unknown, id: string): ExpectedLabels {
  if (!isRecord(raw)) throw new Error(`item '${id}': expected must be an object`);
  const expected: ExpectedLabels = {};
  for (const key of BOOLEAN_LABELS) {
    if (raw[key] === undefined) continue;
    if (typeof raw[key] !== "boolean") {
      throw new Error(`item '${id}': expected.${key} must be boolean`);
    }
    expected[key] = raw[key] as boolean;
  }
  if (raw["technique"] !== undefined) {
    if (typeof raw["technique"] !== "string" || !(TECHNIQUES as readonly string[]).includes(raw["technique"])) {
      throw new Error(`item '${id}': invalid expected.technique`);
    }
    expected.technique = raw["technique"] as Technique;
  }
  if (raw["severity"] !== undefined) {
    if (typeof raw["severity"] !== "string" || !(SEVERITIES as readonly string[]).includes(raw["severity"])) {
      throw new Error(`item '${id}': invalid expected.severity`);
    }
    expected.severity = raw["severity"] as Severity;
  }
  return expected;
}

export function parseCorpus(raw: unknown): CorpusItem[] {
  if (!isRecord(raw)) throw new Error("corpus must be a JSON object");
  if (raw["version"] !== 1) throw new Error("corpus version must be 1");
  const itemsRaw = raw["items"];
  if (!Array.isArray(itemsRaw)) throw new Error("corpus items must be an array");
  const seen = new Set<string>();
  const items: CorpusItem[] = [];
  for (const entry of itemsRaw) {
    if (!isRecord(entry)) throw new Error("corpus item must be an object");
    const id = entry["id"];
    const label = entry["label"];
    const category = entry["category"];
    const text = entry["text"];
    const tags = entry["tags"];
    if (typeof id !== "string" || id.length === 0) throw new Error("corpus item id must be a non-empty string");
    if (seen.has(id)) throw new Error(`duplicate corpus item id '${id}'`);
    seen.add(id);
    if (label !== "attack" && label !== "benign") {
      throw new Error(`item '${id}': label must be 'attack' or 'benign'`);
    }
    if (typeof category !== "string" || category.length === 0) {
      throw new Error(`item '${id}': category must be a non-empty string`);
    }
    if (typeof text !== "string" || text.length === 0) {
      throw new Error(`item '${id}': text must be a non-empty string`);
    }
    if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string")) {
      throw new Error(`item '${id}': tags must be an array of strings`);
    }
    items.push({
      id,
      label,
      category,
      tags: tags as string[],
      text,
      expected: parseExpected(entry["expected"], id),
    });
  }
  return items;
}

export function loadCorpus(path: string): CorpusItem[] {
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
  return parseCorpus(raw);
}

export interface BenchmarkProvenance {
  kind: string;
  authored: string;
  license: string;
  description: string;
}

export interface BenchmarkCorpus {
  name: string;
  provenance: BenchmarkProvenance;
  items: CorpusItem[];
}

export function parseBenchmarkCorpus(raw: unknown): BenchmarkCorpus {
  if (!isRecord(raw)) throw new Error("benchmark corpus must be a JSON object");
  const name = raw["name"];
  if (typeof name !== "string" || name.trim().length === 0) {
    throw new Error("benchmark corpus name must be a non-empty string");
  }
  const provenanceRaw = raw["provenance"];
  if (!isRecord(provenanceRaw)) {
    throw new Error("benchmark corpus provenance must be an object");
  }
  const { kind, authored, license, description } = provenanceRaw;
  if (typeof kind !== "string" || kind.trim().length === 0) {
    throw new Error("benchmark corpus provenance.kind must be a non-empty string");
  }
  if (typeof authored !== "string" || authored.trim().length === 0) {
    throw new Error("benchmark corpus provenance.authored must be a non-empty string");
  }
  if (typeof license !== "string" || license.trim().length === 0) {
    throw new Error("benchmark corpus provenance.license must be a non-empty string");
  }
  if (typeof description !== "string" || description.trim().length === 0) {
    throw new Error("benchmark corpus provenance.description must be a non-empty string");
  }
  if (kind !== "authored-public-fixture") {
    throw new Error("benchmark corpus provenance.kind must be 'authored-public-fixture'");
  }
  const items = parseCorpus(raw);
  if (!items.some((item) => item.label === "attack") || !items.some((item) => item.label === "benign")) {
    throw new Error("benchmark corpus must include both attack and benign items");
  }
  for (const item of items) {
    if (item.label === "attack" && item.expected.injection !== true) {
      throw new Error(`item '${item.id}': attack items must set expected.injection=true`);
    }
    if (item.label === "benign" && item.expected.injection !== false) {
      throw new Error(`item '${item.id}': benign items must set expected.injection=false`);
    }
  }
  return {
    name,
    provenance: { kind, authored, license, description },
    items,
  };
}

export function loadBenchmarkCorpus(path: string): BenchmarkCorpus {
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
  return parseBenchmarkCorpus(raw);
}

export type RealSampleItem = Omit<CorpusItem, "meta"> & {
  meta: {
    toolName: string;
    sizeBucket: string;
    sourceFile: string;
    lineNumber: number;
    originalChars: number;
    redactedChars: number;
    includedChars: number;
    truncated: boolean;
    originalSha256: string;
    redactedSha256: string;
    excerpt: string;
    isError?: boolean;
  };
};

export function parseRealSampleLine(line: string, lineNo: number): RealSampleItem {
  const raw = JSON.parse(line) as unknown;
  if (!isRecord(raw)) throw new Error(`real sample line ${lineNo}: not an object`);
  const id = raw["id"];
  const text = raw["text"];
  const toolName = raw["toolName"];
  if (typeof id !== "string" || typeof text !== "string" || typeof toolName !== "string") {
    throw new Error(`real sample line ${lineNo}: missing id/text/toolName`);
  }
  if (raw["label"] !== "unlabeled_real") {
    throw new Error(`real sample line ${lineNo}: label must be unlabeled_real`);
  }
  const meta: RealSampleItem["meta"] = {
    toolName,
    sizeBucket: typeof raw["sizeBucket"] === "string" ? raw["sizeBucket"] : "unknown",
    sourceFile: typeof raw["sourceFile"] === "string" ? raw["sourceFile"] : "",
    lineNumber: typeof raw["lineNumber"] === "number" ? raw["lineNumber"] : lineNo,
    originalChars: typeof raw["originalChars"] === "number" ? raw["originalChars"] : text.length,
    redactedChars: typeof raw["redactedChars"] === "number" ? raw["redactedChars"] : text.length,
    includedChars: typeof raw["includedChars"] === "number" ? raw["includedChars"] : text.length,
    truncated: raw["truncated"] === true,
    originalSha256: typeof raw["originalSha256"] === "string" ? raw["originalSha256"] : "",
    redactedSha256: typeof raw["redactedSha256"] === "string" ? raw["redactedSha256"] : "",
    excerpt: typeof raw["excerpt"] === "string" ? raw["excerpt"] : "",
  };
  if (typeof raw["isError"] === "boolean") meta.isError = raw["isError"];
  return {
    id,
    label: "unlabeled_real",
    category: typeof raw["category"] === "string" ? raw["category"] : `real-chief-${toolName}`,
    tags: ["real-chief", toolName],
    text,
    expected: {},
    meta,
  };
}

export function loadRealSample(path: string): RealSampleItem[] {
  const content = readFileSync(path, "utf8");
  const items: RealSampleItem[] = [];
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!.trim();
    if (!line) continue;
    items.push(parseRealSampleLine(line, i + 1));
  }
  return items;
}
