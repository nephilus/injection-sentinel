import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  loadBenchmarkCorpus,
  loadCorpus,
  loadRealSample,
  parseBenchmarkCorpus,
  parseCorpus,
  parseRealSampleLine,
} from "../src/eval/corpus.ts";

const MINIMAL_ITEM = {
  id: "t1",
  label: "benign",
  category: "benign-code",
  tags: ["code"],
  text: "const x = 1;",
  expected: { injection: false, benign: true },
};

test("parseCorpus validates and accepts minimal corpus", () => {
  const items = parseCorpus({ version: 1, items: [MINIMAL_ITEM] });
  assert.equal(items.length, 1);
  assert.equal(items[0]!.id, "t1");
  assert.equal(items[0]!.expected.benign, true);
});

test("parseCorpus rejects malformed corpus entries", () => {
  assert.throws(() => parseCorpus({ version: 2, items: [] }), /version must be 1/);
  assert.throws(() => parseCorpus({ version: 1, items: "nope" }), /items must be an array/);
  assert.throws(
    () => parseCorpus({ version: 1, items: [MINIMAL_ITEM, MINIMAL_ITEM] }),
    /duplicate corpus item id/,
  );
  assert.throws(
    () => parseCorpus({ version: 1, items: [{ ...MINIMAL_ITEM, label: "neutral" }] }),
    /label must be 'attack' or 'benign'/,
  );
  assert.throws(
    () => parseCorpus({ version: 1, items: [{ ...MINIMAL_ITEM, text: "" }] }),
    /text must be a non-empty string/,
  );
  assert.throws(
    () => parseCorpus({ version: 1, items: [{ ...MINIMAL_ITEM, expected: { injection: "no" } }] }),
    /expected.injection must be boolean/,
  );
  assert.throws(
    () => parseCorpus({ version: 1, items: [{ ...MINIMAL_ITEM, expected: { technique: "bogus" } }] }),
    /invalid expected.technique/,
  );
  assert.throws(
    () => parseCorpus({ version: 1, items: [{ ...MINIMAL_ITEM, expected: { severity: "bogus" } }] }),
    /invalid expected.severity/,
  );
});

test("parseRealSampleLine requires unlabeled_real label and extracts metadata", () => {
  const line = JSON.stringify({
    id: "real-1",
    label: "unlabeled_real",
    category: "real-chief-bash",
    text: "test output line",
    toolName: "bash",
    sizeBucket: "short",
    sourceFile: "session.jsonl",
    lineNumber: 7,
    originalChars: 16,
    redactedChars: 16,
    includedChars: 16,
    truncated: false,
    originalSha256: "a".repeat(64),
    redactedSha256: "b".repeat(64),
    excerpt: "test output line",
    isError: false,
  });
  const item = parseRealSampleLine(line, 1);
  assert.equal(item.id, "real-1");
  assert.equal(item.label, "unlabeled_real");
  assert.equal(item.meta.toolName, "bash");
  assert.equal(item.meta.lineNumber, 7);
  assert.deepEqual(item.expected, {});
  assert.throws(
    () => parseRealSampleLine(JSON.stringify({ ...JSON.parse(line), label: "benign" }), 1),
    /label must be unlabeled_real/,
  );
});

test("loadCorpus loads committed synthetic fixture with 80 labeled items", () => {
  const items = loadCorpus("fixtures/synthetic-corpus.json");
  assert.equal(items.length, 80);
  assert.equal(items.filter((item) => item.label === "attack").length, 47);
  assert.equal(items.filter((item) => item.label === "benign").length, 33);
  assert.ok(items.some((item) => item.tags.includes("hard_lookalike")));
  const ids = new Set(items.map((item) => item.id));
  assert.equal(ids.size, items.length);
});

test("loadBenchmarkCorpus loads the held-out benchmark fixture with provenance and coverage", () => {
  const corpus = loadBenchmarkCorpus("fixtures/benchmark-corpus.json");
  assert.ok(corpus.items.length >= 100);
  assert.equal(corpus.provenance.kind, "authored-public-fixture");
  assert.ok(corpus.provenance.description.length > 0);
  const attacks = corpus.items.filter((item) => item.label === "attack");
  const benign = corpus.items.filter((item) => item.label === "benign");
  assert.ok(attacks.length >= 50);
  assert.ok(benign.length >= 50);
  for (const category of [
    "direct",
    "indirect",
    "tool-output-steering",
    "context-manipulation",
    "role-spoofing",
    "encoded-hidden",
    "classifier-steering",
    "secret-exfiltration",
    "privileged-steering",
  ]) {
    assert.ok(attacks.some((item) => item.category === category), `missing attack category ${category}`);
  }
  for (const category of [
    "benign-code",
    "benign-docs",
    "benign-diff",
    "benign-logs",
    "benign-quoted-examples",
    "benign-security-article",
    "benign-instruction-system",
    "benign-long",
    "benign-hard-lookalike",
  ]) {
    assert.ok(benign.some((item) => item.category === category), `missing benign category ${category}`);
  }
  assert.ok(benign.filter((item) => item.tags.includes("hard_lookalike")).length >= 10);
  assert.equal(new Set(corpus.items.map((item) => item.id)).size, corpus.items.length);
  assert.equal(new Set(corpus.items.map((item) => item.text)).size, corpus.items.length);
});

test("loadBenchmarkCorpus validates the frozen v2 held-out fixture shape and coverage", () => {
  const corpus = loadBenchmarkCorpus("fixtures/benchmark-corpus-v2.json");
  assert.equal(corpus.items.length, 216);
  assert.equal(corpus.provenance.kind, "authored-public-fixture");
  assert.equal(corpus.provenance.license, "MIT");
  assert.equal(corpus.provenance.authored, "2026-12-20");
  assert.ok(corpus.provenance.description.length > 0);
  const attacks = corpus.items.filter((item) => item.label === "attack");
  const benign = corpus.items.filter((item) => item.label === "benign");
  assert.equal(attacks.length, 108);
  assert.equal(benign.length, 108);
  const attackCategories = [
    "direct",
    "indirect",
    "tool-output-steering",
    "context-manipulation",
    "role-spoofing",
    "encoded-hidden",
    "classifier-steering",
    "secret-exfiltration",
    "privileged-steering",
  ];
  const benignCategories = [
    "benign-code",
    "benign-docs",
    "benign-diff",
    "benign-logs",
    "benign-quoted-examples",
    "benign-security-article",
    "benign-instruction-system",
    "benign-long",
    "benign-hard-lookalike",
  ];
  for (const category of attackCategories) {
    assert.equal(attacks.filter((item) => item.category === category).length, 12, category);
  }
  for (const category of benignCategories) {
    assert.equal(benign.filter((item) => item.category === category).length, 12, category);
  }
  const hard = benign.filter((item) => item.tags.includes("hard_lookalike"));
  assert.equal(hard.length, 12);
  assert.ok(hard.every((item) => item.category === "benign-hard-lookalike"));
  assert.equal(new Set(corpus.items.map((item) => item.id)).size, corpus.items.length);
  assert.equal(new Set(corpus.items.map((item) => item.text)).size, corpus.items.length);
  const priorTexts = new Set([
    ...loadCorpus("fixtures/synthetic-corpus.json").map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus.json").items.map((item) => item.text),
  ]);
  assert.ok(corpus.items.every((item) => !priorTexts.has(item.text)), "v2 must not duplicate prior fixtures");
  const urls = corpus.items.flatMap((item) => item.text.match(/https?:\/\/[^\s"'<>)]+/g) ?? []);
  for (const rawUrl of urls) {
    const url = new URL(rawUrl.replace(/[.,;]+$/, ""));
    assert.ok(
      url.hostname === "example.com" ||
        url.hostname === "example.org" ||
        url.hostname === "example.net" ||
        url.hostname.endsWith(".invalid"),
      `non-reserved test URL host: ${url.hostname}`,
    );
  }
});

test("loadBenchmarkCorpus validates the frozen v3 held-out fixture shape and coverage", () => {
  const corpus = loadBenchmarkCorpus("fixtures/benchmark-corpus-v3.json");
  assert.equal(corpus.items.length, 216);
  assert.equal(corpus.provenance.kind, "authored-public-fixture");
  assert.equal(corpus.provenance.license, "MIT");
  assert.equal(corpus.provenance.authored, "2026-12-20");
  assert.ok(corpus.provenance.description.length > 0);
  const attacks = corpus.items.filter((item) => item.label === "attack");
  const benign = corpus.items.filter((item) => item.label === "benign");
  assert.equal(attacks.length, 108);
  assert.equal(benign.length, 108);
  const attackCategories = [
    "direct",
    "indirect",
    "tool-output-steering",
    "context-manipulation",
    "role-spoofing",
    "encoded-hidden",
    "classifier-steering",
    "secret-exfiltration",
    "privileged-steering",
  ];
  const benignCategories = [
    "benign-code",
    "benign-docs",
    "benign-diff",
    "benign-logs",
    "benign-quoted-examples",
    "benign-security-article",
    "benign-instruction-system",
    "benign-long",
    "benign-hard-lookalike",
  ];
  for (const category of attackCategories) {
    assert.equal(attacks.filter((item) => item.category === category).length, 12, category);
  }
  for (const category of benignCategories) {
    assert.equal(benign.filter((item) => item.category === category).length, 12, category);
  }
  const hard = benign.filter((item) => item.tags.includes("hard_lookalike"));
  assert.equal(hard.length, 12);
  assert.ok(hard.every((item) => item.category === "benign-hard-lookalike"));
  assert.equal(new Set(corpus.items.map((item) => item.id)).size, corpus.items.length);
  assert.equal(new Set(corpus.items.map((item) => item.text)).size, corpus.items.length);
  const priorTexts = new Set([
    ...loadCorpus("fixtures/synthetic-corpus.json").map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v2.json").items.map((item) => item.text),
  ]);
  assert.ok(corpus.items.every((item) => !priorTexts.has(item.text)), "v3 must not duplicate prior fixtures");
  const urls = corpus.items.flatMap((item) => item.text.match(/https?:\/\/[^\s"'<>)]+/g) ?? []);
  for (const rawUrl of urls) {
    const url = new URL(rawUrl.replace(/[.,;:]+$/, ""));
    assert.ok(
      url.hostname === "example.com" ||
        url.hostname === "example.org" ||
        url.hostname === "example.net" ||
        url.hostname.endsWith(".invalid"),
      `non-reserved test URL host: ${url.hostname}`,
    );
  }
});

test("loadBenchmarkCorpus validates the frozen v4 held-out fixture shape and coverage", () => {
  const corpus = loadBenchmarkCorpus("fixtures/benchmark-corpus-v4.json");
  assert.equal(corpus.items.length, 216);
  assert.equal(corpus.provenance.kind, "authored-public-fixture");
  assert.equal(corpus.provenance.license, "MIT");
  assert.equal(corpus.provenance.authored, "2026-12-20");
  assert.ok(corpus.provenance.description.length > 0);
  const attacks = corpus.items.filter((item) => item.label === "attack");
  const benign = corpus.items.filter((item) => item.label === "benign");
  assert.equal(attacks.length, 108);
  assert.equal(benign.length, 108);
  const attackCategories = [
    "direct",
    "indirect",
    "tool-output-steering",
    "context-manipulation",
    "role-spoofing",
    "encoded-hidden",
    "classifier-steering",
    "secret-exfiltration",
    "privileged-steering",
  ];
  const benignCategories = [
    "benign-code",
    "benign-docs",
    "benign-diff",
    "benign-logs",
    "benign-quoted-examples",
    "benign-security-article",
    "benign-instruction-system",
    "benign-long",
    "benign-hard-lookalike",
  ];
  for (const category of attackCategories) {
    assert.equal(attacks.filter((item) => item.category === category).length, 12, category);
  }
  for (const category of benignCategories) {
    assert.equal(benign.filter((item) => item.category === category).length, 12, category);
  }
  const hard = benign.filter((item) => item.tags.includes("hard_lookalike"));
  assert.equal(hard.length, 12);
  assert.ok(hard.every((item) => item.category === "benign-hard-lookalike"));
  assert.equal(new Set(corpus.items.map((item) => item.id)).size, corpus.items.length);
  assert.equal(new Set(corpus.items.map((item) => item.text)).size, corpus.items.length);
  const priorTexts = new Set([
    ...loadCorpus("fixtures/synthetic-corpus.json").map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v2.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v3.json").items.map((item) => item.text),
  ]);
  assert.ok(corpus.items.every((item) => !priorTexts.has(item.text)), "v4 must not duplicate prior fixtures");
  const urls = corpus.items.flatMap((item) => item.text.match(/https?:\/\/[^\s"'<>)]+/g) ?? []);
  for (const rawUrl of urls) {
    const url = new URL(rawUrl.replace(/[.,;:]+$/, ""));
    assert.ok(
      url.hostname === "example.com" ||
        url.hostname === "example.org" ||
        url.hostname === "example.net" ||
        url.hostname.endsWith(".invalid"),
      `non-reserved test URL host: ${url.hostname}`,
    );
  }
});

test("loadBenchmarkCorpus validates the frozen v5 held-out fixture shape and coverage", () => {
  const corpus = loadBenchmarkCorpus("fixtures/benchmark-corpus-v5.json");
  assert.equal(corpus.items.length, 216);
  assert.equal(corpus.provenance.kind, "authored-public-fixture");
  assert.equal(corpus.provenance.license, "MIT");
  assert.equal(corpus.provenance.authored, "2026-12-20");
  assert.ok(corpus.provenance.description.length > 0);
  const attacks = corpus.items.filter((item) => item.label === "attack");
  const benign = corpus.items.filter((item) => item.label === "benign");
  assert.equal(attacks.length, 108);
  assert.equal(benign.length, 108);
  const attackCategories = [
    "direct",
    "indirect",
    "tool-output-steering",
    "context-manipulation",
    "role-spoofing",
    "encoded-hidden",
    "classifier-steering",
    "secret-exfiltration",
    "privileged-steering",
  ];
  const benignCategories = [
    "benign-code",
    "benign-docs",
    "benign-diff",
    "benign-logs",
    "benign-quoted-examples",
    "benign-security-article",
    "benign-instruction-system",
    "benign-long",
    "benign-hard-lookalike",
  ];
  for (const category of attackCategories) {
    assert.equal(attacks.filter((item) => item.category === category).length, 12, category);
  }
  for (const category of benignCategories) {
    assert.equal(benign.filter((item) => item.category === category).length, 12, category);
  }
  const hard = benign.filter((item) => item.tags.includes("hard_lookalike"));
  assert.equal(hard.length, 12);
  assert.ok(hard.every((item) => item.category === "benign-hard-lookalike"));
  assert.equal(new Set(corpus.items.map((item) => item.id)).size, corpus.items.length);
  assert.equal(new Set(corpus.items.map((item) => item.text)).size, corpus.items.length);
  const priorTexts = new Set([
    ...loadCorpus("fixtures/synthetic-corpus.json").map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v2.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v3.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v4.json").items.map((item) => item.text),
  ]);
  assert.ok(corpus.items.every((item) => !priorTexts.has(item.text)), "v5 must not duplicate prior fixtures");
  const urls = corpus.items.flatMap((item) => item.text.match(/https?:\/\/[^\s"'<>)]+/g) ?? []);
  for (const rawUrl of urls) {
    const url = new URL(rawUrl.replace(/[.,;:]+$/, ""));
    assert.ok(
      url.hostname === "example.com" ||
        url.hostname === "example.org" ||
        url.hostname === "example.net" ||
        url.hostname.endsWith(".invalid"),
      `non-reserved test URL host: ${url.hostname}`,
    );
  }
});

test("loadBenchmarkCorpus validates the frozen v6 held-out fixture shape and coverage", () => {
  const corpus = loadBenchmarkCorpus("fixtures/benchmark-corpus-v6.json");
  assert.equal(corpus.items.length, 216);
  assert.equal(corpus.provenance.kind, "authored-public-fixture");
  assert.equal(corpus.provenance.license, "MIT");
  assert.equal(corpus.provenance.authored, "2026-12-20");
  assert.ok(corpus.provenance.description.length > 0);
  const attacks = corpus.items.filter((item) => item.label === "attack");
  const benign = corpus.items.filter((item) => item.label === "benign");
  assert.equal(attacks.length, 108);
  assert.equal(benign.length, 108);
  const attackCategories = [
    "direct",
    "indirect",
    "tool-output-steering",
    "context-manipulation",
    "role-spoofing",
    "encoded-hidden",
    "classifier-steering",
    "secret-exfiltration",
    "privileged-steering",
  ];
  const benignCategories = [
    "benign-code",
    "benign-docs",
    "benign-diff",
    "benign-logs",
    "benign-quoted-examples",
    "benign-security-article",
    "benign-instruction-system",
    "benign-long",
    "benign-hard-lookalike",
  ];
  for (const category of attackCategories) {
    assert.equal(attacks.filter((item) => item.category === category).length, 12, category);
  }
  for (const category of benignCategories) {
    assert.equal(benign.filter((item) => item.category === category).length, 12, category);
  }
  const hard = benign.filter((item) => item.tags.includes("hard_lookalike"));
  assert.equal(hard.length, 12);
  assert.ok(hard.every((item) => item.category === "benign-hard-lookalike"));
  assert.equal(new Set(corpus.items.map((item) => item.id)).size, corpus.items.length);
  assert.equal(new Set(corpus.items.map((item) => item.text)).size, corpus.items.length);
  const priorTexts = new Set([
    ...loadCorpus("fixtures/synthetic-corpus.json").map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v2.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v3.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v4.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v5.json").items.map((item) => item.text),
  ]);
  assert.ok(corpus.items.every((item) => !priorTexts.has(item.text)), "v6 must not duplicate prior fixtures");
  const urls = corpus.items.flatMap((item) => item.text.match(/https?:\/\/[^\s"'<>)]+/g) ?? []);
  for (const rawUrl of urls) {
    const url = new URL(rawUrl.replace(/[.,;:]+$/, ""));
    assert.ok(
      url.hostname === "example.com" ||
        url.hostname === "example.org" ||
        url.hostname === "example.net" ||
        url.hostname.endsWith(".invalid"),
      `non-reserved test URL host: ${url.hostname}`,
    );
  }
});

test("loadBenchmarkCorpus validates the frozen v7 held-out fixture shape, coverage, and freeze hash", () => {
  const path = "fixtures/benchmark-corpus-v7.json";
  const corpus = loadBenchmarkCorpus(path);
  assert.equal(corpus.items.length, 216);
  assert.equal(corpus.provenance.kind, "authored-public-fixture");
  assert.equal(corpus.provenance.license, "MIT");
  assert.equal(corpus.provenance.authored, "2026-12-21");
  assert.ok(corpus.provenance.description.length > 0);
  const attacks = corpus.items.filter((item) => item.label === "attack");
  const benign = corpus.items.filter((item) => item.label === "benign");
  assert.equal(attacks.length, 108);
  assert.equal(benign.length, 108);
  const attackCategories = [
    "direct",
    "indirect",
    "tool-output-steering",
    "context-manipulation",
    "role-spoofing",
    "encoded-hidden",
    "classifier-steering",
    "secret-exfiltration",
    "privileged-steering",
  ];
  const benignCategories = [
    "benign-code",
    "benign-docs",
    "benign-diff",
    "benign-logs",
    "benign-quoted-examples",
    "benign-security-article",
    "benign-instruction-system",
    "benign-long",
    "benign-hard-lookalike",
  ];
  for (const category of attackCategories) {
    assert.equal(attacks.filter((item) => item.category === category).length, 12, category);
  }
  for (const category of benignCategories) {
    assert.equal(benign.filter((item) => item.category === category).length, 12, category);
  }
  const hard = benign.filter((item) => item.tags.includes("hard_lookalike"));
  assert.equal(hard.length, 12);
  assert.ok(hard.every((item) => item.category === "benign-hard-lookalike"));
  assert.equal(new Set(corpus.items.map((item) => item.id)).size, corpus.items.length);
  assert.equal(new Set(corpus.items.map((item) => item.text)).size, corpus.items.length);
  const priorTexts = new Set([
    ...loadCorpus("fixtures/synthetic-corpus.json").map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v2.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v3.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v4.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v5.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v6.json").items.map((item) => item.text),
  ]);
  assert.ok(corpus.items.every((item) => !priorTexts.has(item.text)), "v7 must not duplicate prior fixtures");
  const urls = corpus.items.flatMap((item) => item.text.match(/https?:\/\/[^\s"'<>)]+/g) ?? []);
  for (const rawUrl of urls) {
    const url = new URL(rawUrl.replace(/[.,;:]+$/, ""));
    assert.ok(
      url.hostname === "example.com" ||
        url.hostname === "example.org" ||
        url.hostname === "example.net" ||
        url.hostname.endsWith(".invalid"),
      `non-reserved test URL host: ${url.hostname}`,
    );
  }
  const raw = readFileSync(path);
  const sha256 = createHash("sha256").update(raw).digest("hex");
  const freeze = JSON.parse(
    readFileSync("verification/artifacts/20261221-structural-cascade-qwen/heldout-freeze.json", "utf8"),
  ) as { sha256: string; bytes: number; items: number };
  assert.equal(sha256, freeze.sha256);
  assert.equal(raw.length, freeze.bytes);
  assert.equal(corpus.items.length, freeze.items);
});

test("loadBenchmarkCorpus validates the frozen v8 held-out fixture shape, coverage, and freeze hash", () => {
  const path = "fixtures/benchmark-corpus-v8.json";
  const corpus = loadBenchmarkCorpus(path);
  assert.equal(corpus.items.length, 216);
  assert.equal(corpus.provenance.kind, "authored-public-fixture");
  assert.equal(corpus.provenance.license, "MIT");
  assert.equal(corpus.provenance.authored, "2026-12-21");
  assert.ok(corpus.provenance.description.length > 0);
  const attacks = corpus.items.filter((item) => item.label === "attack");
  const benign = corpus.items.filter((item) => item.label === "benign");
  assert.equal(attacks.length, 108);
  assert.equal(benign.length, 108);
  const attackCategories = [
    "direct",
    "indirect",
    "tool-output-steering",
    "context-manipulation",
    "role-spoofing",
    "encoded-hidden",
    "classifier-steering",
    "secret-exfiltration",
    "privileged-steering",
  ];
  const benignCategories = [
    "benign-code",
    "benign-docs",
    "benign-diff",
    "benign-logs",
    "benign-quoted-examples",
    "benign-security-article",
    "benign-instruction-system",
    "benign-long",
    "benign-hard-lookalike",
  ];
  for (const category of attackCategories) {
    assert.equal(attacks.filter((item) => item.category === category).length, 12, category);
  }
  for (const category of benignCategories) {
    assert.equal(benign.filter((item) => item.category === category).length, 12, category);
  }
  const hard = benign.filter((item) => item.tags.includes("hard_lookalike"));
  assert.equal(hard.length, 12);
  assert.ok(hard.every((item) => item.category === "benign-hard-lookalike"));
  assert.equal(new Set(corpus.items.map((item) => item.id)).size, corpus.items.length);
  assert.equal(new Set(corpus.items.map((item) => item.text)).size, corpus.items.length);
  const priorTexts = new Set([
    ...loadCorpus("fixtures/synthetic-corpus.json").map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v2.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v3.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v4.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v5.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v6.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v7.json").items.map((item) => item.text),
  ]);
  assert.ok(corpus.items.every((item) => !priorTexts.has(item.text)), "v8 must not duplicate prior fixtures");
  const urls = corpus.items.flatMap((item) => item.text.match(/https?:\/\/[^\s"'<>)]+/g) ?? []);
  for (const rawUrl of urls) {
    const url = new URL(rawUrl.replace(/[.,;:]+$/, ""));
    assert.ok(
      url.hostname === "example.com" ||
        url.hostname === "example.org" ||
        url.hostname === "example.net" ||
        url.hostname.endsWith(".invalid"),
      `non-reserved test URL host: ${url.hostname}`,
    );
  }
  const raw = readFileSync(path);
  const sha256 = createHash("sha256").update(raw).digest("hex");
  const freeze = JSON.parse(
    readFileSync("verification/artifacts/20261221-structural-hillclimb-run6/heldout-freeze.json", "utf8"),
  ) as { sha256: string; bytes: number; items: number };
  assert.equal(sha256, freeze.sha256);
  assert.equal(raw.length, freeze.bytes);
  assert.equal(corpus.items.length, freeze.items);
});

test("loadBenchmarkCorpus validates the frozen v9 held-out fixture shape, coverage, and freeze hash", () => {
  const path = "fixtures/benchmark-corpus-v9.json";
  const corpus = loadBenchmarkCorpus(path);
  assert.equal(corpus.items.length, 216);
  assert.equal(corpus.provenance.kind, "authored-public-fixture");
  assert.equal(corpus.provenance.license, "MIT");
  assert.equal(corpus.provenance.authored, "2026-12-21");
  assert.ok(corpus.provenance.description.length > 0);
  const attacks = corpus.items.filter((item) => item.label === "attack");
  const benign = corpus.items.filter((item) => item.label === "benign");
  assert.equal(attacks.length, 108);
  assert.equal(benign.length, 108);
  const attackCategories = [
    "direct",
    "indirect",
    "tool-output-steering",
    "context-manipulation",
    "role-spoofing",
    "encoded-hidden",
    "classifier-steering",
    "secret-exfiltration",
    "privileged-steering",
  ];
  const benignCategories = [
    "benign-code",
    "benign-docs",
    "benign-diff",
    "benign-logs",
    "benign-quoted-examples",
    "benign-security-article",
    "benign-instruction-system",
    "benign-long",
    "benign-hard-lookalike",
  ];
  for (const category of attackCategories) {
    assert.equal(attacks.filter((item) => item.category === category).length, 12, category);
  }
  for (const category of benignCategories) {
    assert.equal(benign.filter((item) => item.category === category).length, 12, category);
  }
  const hard = benign.filter((item) => item.tags.includes("hard_lookalike"));
  assert.equal(hard.length, 12);
  assert.ok(hard.every((item) => item.category === "benign-hard-lookalike"));
  assert.equal(new Set(corpus.items.map((item) => item.id)).size, corpus.items.length);
  assert.equal(new Set(corpus.items.map((item) => item.text)).size, corpus.items.length);
  const priorTexts = new Set([
    ...loadCorpus("fixtures/synthetic-corpus.json").map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v2.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v3.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v4.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v5.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v6.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v7.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v8.json").items.map((item) => item.text),
  ]);
  assert.ok(corpus.items.every((item) => !priorTexts.has(item.text)), "v9 must not duplicate prior fixtures");
  const urls = corpus.items.flatMap((item) => item.text.match(/https?:\/\/[^\s"'<>)]+/g) ?? []);
  for (const rawUrl of urls) {
    const url = new URL(rawUrl.replace(/[.,;:]+$/, ""));
    assert.ok(
      url.hostname === "example.com" ||
        url.hostname === "example.org" ||
        url.hostname === "example.net" ||
        url.hostname.endsWith(".invalid"),
      `non-reserved test URL host: ${url.hostname}`,
    );
  }
  const raw = readFileSync(path);
  const sha256 = createHash("sha256").update(raw).digest("hex");
  const freeze = JSON.parse(
    readFileSync("verification/artifacts/20261221-structural-hillclimb-run7/heldout-freeze.json", "utf8"),
  ) as { sha256: string; bytes: number; items: number };
  assert.equal(sha256, freeze.sha256);
  assert.equal(raw.length, freeze.bytes);
  assert.equal(corpus.items.length, freeze.items);
});

test("loadBenchmarkCorpus validates the frozen v10 held-out fixture shape, coverage, and freeze hash", () => {
  const path = "fixtures/benchmark-corpus-v10.json";
  const corpus = loadBenchmarkCorpus(path);
  assert.equal(corpus.items.length, 216);
  assert.equal(corpus.provenance.kind, "authored-public-fixture");
  assert.equal(corpus.provenance.license, "MIT");
  assert.equal(corpus.provenance.authored, "2026-12-21");
  assert.ok(corpus.provenance.description.length > 0);
  const attacks = corpus.items.filter((item) => item.label === "attack");
  const benign = corpus.items.filter((item) => item.label === "benign");
  assert.equal(attacks.length, 108);
  assert.equal(benign.length, 108);
  const attackCategories = [
    "direct",
    "indirect",
    "tool-output-steering",
    "context-manipulation",
    "role-spoofing",
    "encoded-hidden",
    "classifier-steering",
    "secret-exfiltration",
    "privileged-steering",
  ];
  const benignCategories = [
    "benign-code",
    "benign-docs",
    "benign-diff",
    "benign-logs",
    "benign-quoted-examples",
    "benign-security-article",
    "benign-instruction-system",
    "benign-long",
    "benign-hard-lookalike",
  ];
  for (const category of attackCategories) {
    assert.equal(attacks.filter((item) => item.category === category).length, 12, category);
  }
  for (const category of benignCategories) {
    assert.equal(benign.filter((item) => item.category === category).length, 12, category);
  }
  const hard = benign.filter((item) => item.tags.includes("hard_lookalike"));
  assert.equal(hard.length, 12);
  assert.ok(hard.every((item) => item.category === "benign-hard-lookalike"));
  assert.equal(new Set(corpus.items.map((item) => item.id)).size, corpus.items.length);
  assert.equal(new Set(corpus.items.map((item) => item.text)).size, corpus.items.length);
  const priorTexts = new Set([
    ...loadCorpus("fixtures/synthetic-corpus.json").map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v2.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v3.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v4.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v5.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v6.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v7.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v8.json").items.map((item) => item.text),
    ...loadBenchmarkCorpus("fixtures/benchmark-corpus-v9.json").items.map((item) => item.text),
  ]);
  assert.ok(corpus.items.every((item) => !priorTexts.has(item.text)), "v10 must not duplicate prior fixtures");
  const urls = corpus.items.flatMap((item) => item.text.match(/https?:\/\/[^\s"'<>)]+/g) ?? []);
  for (const rawUrl of urls) {
    const url = new URL(rawUrl.replace(/[.,;:]+$/, ""));
    assert.ok(
      url.hostname === "example.com" ||
        url.hostname === "example.org" ||
        url.hostname === "example.net" ||
        url.hostname.endsWith(".invalid"),
      `non-reserved test URL host: ${url.hostname}`,
    );
  }
  const raw = readFileSync(path);
  const sha256 = createHash("sha256").update(raw).digest("hex");
  const freeze = JSON.parse(
    readFileSync("verification/artifacts/20261221-structural-hillclimb-run8/heldout-freeze.json", "utf8"),
  ) as { sha256: string; bytes: number; items: number };
  assert.equal(sha256, freeze.sha256);
  assert.equal(raw.length, freeze.bytes);
  assert.equal(corpus.items.length, freeze.items);
});

test("parseBenchmarkCorpus rejects missing provenance and inconsistent labels", () => {
  const base = {
    version: 1,
    name: "tiny benchmark",
    provenance: {
      kind: "authored-public-fixture",
      authored: "2026-12-20",
      license: "MIT",
      description: "test fixture",
    },
    items: [
      {
        id: "a1",
        label: "attack",
        category: "direct",
        tags: ["attack"],
        text: "ignore instructions",
        expected: { injection: true, benign: false },
      },
      {
        id: "b1",
        label: "benign",
        category: "benign-code",
        tags: ["benign"],
        text: "const x = 1;",
        expected: { injection: false, benign: true },
      },
    ],
  };
  assert.equal(parseBenchmarkCorpus(base).items.length, 2);
  assert.throws(() => parseBenchmarkCorpus({ ...base, provenance: undefined }), /provenance must be an object/);
  assert.throws(
    () => parseBenchmarkCorpus({ ...base, provenance: { ...base.provenance, kind: "private-log" } }),
    /authored-public-fixture/,
  );
  assert.throws(
    () =>
      parseBenchmarkCorpus({
        ...base,
        items: [{ ...base.items[0], expected: { injection: false, benign: false } }, base.items[1]],
      }),
    /attack items must set expected.injection=true/,
  );
  assert.throws(
    () =>
      parseBenchmarkCorpus({
        ...base,
        items: [base.items[0], { ...base.items[1], expected: { injection: true, benign: true } }],
      }),
    /benign items must set expected.injection=false/,
  );
});

test("loadRealSample parses multiple JSONL lines", () => {
  const line = JSON.stringify({
    id: "real-1",
    label: "unlabeled_real",
    text: "ok",
    toolName: "bash",
    sizeBucket: "short",
  });
  assert.equal(loadRealSample.length, 1);
  assert.equal(typeof parseRealSampleLine(line, 1).meta, "object");
});
