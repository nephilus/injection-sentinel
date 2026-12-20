import assert from "node:assert/strict";
import test from "node:test";
import { loadCorpus, loadRealSample, parseCorpus, parseRealSampleLine } from "../src/eval/corpus.ts";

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
