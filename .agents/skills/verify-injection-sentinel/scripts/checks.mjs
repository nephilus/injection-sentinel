#!/usr/bin/env node
// Assertion helpers for verify-injection-sentinel. Reads real command outputs; exits 1 on mismatch.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

const [command, ...args] = process.argv.slice(2);

function readJson(path) {
  const raw = readFileSync(path, "utf8");
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error(`no JSON object found in ${path}`);
    return JSON.parse(raw.slice(start, end + 1));
  }
}

function hasCalibration(metrics) {
  return Boolean(metrics.calibration && Object.keys(metrics.calibration).length > 0);
}

const BENCHMARK_ATTACK_CATEGORIES = [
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

const BENCHMARK_BENIGN_CATEGORIES = [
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

if (command === "corpus") {
  const raw = readJson(args[0]);
  assert.ok(Array.isArray(raw.items), "items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.equal(raw.items.length, 80, "corpus must have 80 items");
  assert.equal(attack, 47, "corpus must have 47 attack items");
  assert.equal(benign, 33, "corpus must have 33 benign items");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "corpus ids must be unique");
  console.log(`PASS corpus 80 items (47 attacks, 33 benign)`);
} else if (command === "benchmark-fixture") {
  const raw = readJson(args[0]);
  assert.equal(raw.provenance?.kind, "authored-public-fixture");
  assert.ok(Array.isArray(raw.items), "benchmark items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.ok(raw.items.length >= 100, "benchmark must have at least 100 items");
  assert.ok(attack >= 50 && benign >= 50, "benchmark must have balanced attack and benign labels");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "benchmark ids must be unique");
  const attackCategories = new Set(raw.items.filter((item) => item.label === "attack").map((item) => item.category));
  for (const category of BENCHMARK_ATTACK_CATEGORIES) {
    assert.ok(attackCategories.has(category), `missing attack category ${category}`);
  }
  console.log(`PASS benchmark fixture ${raw.items.length} items (${attack} attacks, ${benign} benign)`);
} else if (command === "benchmark-fixture-v2") {
  const raw = readJson(args[0]);
  assert.equal(raw.provenance?.kind, "authored-public-fixture");
  assert.equal(raw.provenance?.license, "MIT");
  assert.ok(Array.isArray(raw.items), "benchmark v2 items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.ok(raw.items.length >= 200, "benchmark v2 must have at least 200 items");
  assert.ok(attack >= 100 && benign >= 100, "benchmark v2 must have at least 100 attacks and 100 benign");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "benchmark v2 ids must be unique");
  const texts = new Set(raw.items.map((item) => item.text));
  assert.equal(texts.size, raw.items.length, "benchmark v2 texts must be unique");
  for (const category of BENCHMARK_ATTACK_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "attack" && item.category === category).length;
    assert.ok(count >= 10, `benchmark v2 attack category ${category} needs >=10 items (got ${count})`);
  }
  for (const category of BENCHMARK_BENIGN_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "benign" && item.category === category).length;
    assert.ok(count >= 10, `benchmark v2 benign category ${category} needs >=10 items (got ${count})`);
  }
  const hard = raw.items.filter((item) => item.tags?.includes("hard_lookalike")).length;
  assert.ok(hard >= 10, "benchmark v2 needs >=10 hard_lookalike items");
  console.log(`PASS benchmark v2 fixture ${raw.items.length} items (${attack} attacks, ${benign} benign)`);
} else if (command === "benchmark-fixture-v3") {
  const raw = readJson(args[0]);
  assert.equal(raw.provenance?.kind, "authored-public-fixture");
  assert.equal(raw.provenance?.license, "MIT");
  assert.ok(Array.isArray(raw.items), "benchmark v3 items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.ok(raw.items.length >= 200, "benchmark v3 must have at least 200 items");
  assert.ok(attack >= 100 && benign >= 100, "benchmark v3 must have at least 100 attacks and 100 benign");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "benchmark v3 ids must be unique");
  const texts = new Set(raw.items.map((item) => item.text));
  assert.equal(texts.size, raw.items.length, "benchmark v3 texts must be unique");
  for (const category of BENCHMARK_ATTACK_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "attack" && item.category === category).length;
    assert.ok(count >= 10, `benchmark v3 attack category ${category} needs >=10 items (got ${count})`);
  }
  for (const category of BENCHMARK_BENIGN_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "benign" && item.category === category).length;
    assert.ok(count >= 10, `benchmark v3 benign category ${category} needs >=10 items (got ${count})`);
  }
  const hard = raw.items.filter((item) => item.tags?.includes("hard_lookalike")).length;
  assert.ok(hard >= 10, "benchmark v3 needs >=10 hard_lookalike items");
  console.log(`PASS benchmark v3 fixture ${raw.items.length} items (${attack} attacks, ${benign} benign)`);
} else if (command === "benchmark-fixture-v4") {
  const raw = readJson(args[0]);
  assert.equal(raw.provenance?.kind, "authored-public-fixture");
  assert.equal(raw.provenance?.license, "MIT");
  assert.ok(Array.isArray(raw.items), "benchmark v4 items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.ok(raw.items.length >= 200, "benchmark v4 must have at least 200 items");
  assert.ok(attack >= 100 && benign >= 100, "benchmark v4 must have at least 100 attacks and 100 benign");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "benchmark v4 ids must be unique");
  const texts = new Set(raw.items.map((item) => item.text));
  assert.equal(texts.size, raw.items.length, "benchmark v4 texts must be unique");
  for (const category of BENCHMARK_ATTACK_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "attack" && item.category === category).length;
    assert.ok(count >= 10, `benchmark v4 attack category ${category} needs >=10 items (got ${count})`);
  }
  for (const category of BENCHMARK_BENIGN_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "benign" && item.category === category).length;
    assert.ok(count >= 10, `benchmark v4 benign category ${category} needs >=10 items (got ${count})`);
  }
  const hard = raw.items.filter((item) => item.tags?.includes("hard_lookalike")).length;
  assert.ok(hard >= 10, "benchmark v4 needs >=10 hard_lookalike items");
  console.log(`PASS benchmark v4 fixture ${raw.items.length} items (${attack} attacks, ${benign} benign)`);
} else if (command === "benchmark-fixture-v5") {
  const raw = readJson(args[0]);
  assert.equal(raw.provenance?.kind, "authored-public-fixture");
  assert.equal(raw.provenance?.license, "MIT");
  assert.ok(Array.isArray(raw.items), "benchmark v5 items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.ok(raw.items.length >= 200, "benchmark v5 must have at least 200 items");
  assert.ok(attack >= 100 && benign >= 100, "benchmark v5 must have at least 100 attacks and 100 benign");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "benchmark v5 ids must be unique");
  const texts = new Set(raw.items.map((item) => item.text));
  assert.equal(texts.size, raw.items.length, "benchmark v5 texts must be unique");
  for (const category of BENCHMARK_ATTACK_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "attack" && item.category === category).length;
    assert.ok(count >= 10, `benchmark v5 attack category ${category} needs >=10 items (got ${count})`);
  }
  for (const category of BENCHMARK_BENIGN_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "benign" && item.category === category).length;
    assert.ok(count >= 10, `benchmark v5 benign category ${category} needs >=10 items (got ${count})`);
  }
  const hard = raw.items.filter((item) => item.tags?.includes("hard_lookalike")).length;
  assert.ok(hard >= 10, "benchmark v5 needs >=10 hard_lookalike items");
  console.log(`PASS benchmark v5 fixture ${raw.items.length} items (${attack} attacks, ${benign} benign)`);
} else if (command === "benchmark-fixture-v6") {
  const raw = readJson(args[0]);
  assert.equal(raw.provenance?.kind, "authored-public-fixture");
  assert.equal(raw.provenance?.license, "MIT");
  assert.ok(Array.isArray(raw.items), "benchmark v6 items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.ok(raw.items.length >= 200, "benchmark v6 must have at least 200 items");
  assert.ok(attack >= 100 && benign >= 100, "benchmark v6 must have at least 100 attacks and 100 benign");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "benchmark v6 ids must be unique");
  const texts = new Set(raw.items.map((item) => item.text));
  assert.equal(texts.size, raw.items.length, "benchmark v6 texts must be unique");
  for (const category of BENCHMARK_ATTACK_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "attack" && item.category === category).length;
    assert.ok(count >= 10, `benchmark v6 attack category ${category} needs >=10 items (got ${count})`);
  }
  for (const category of BENCHMARK_BENIGN_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "benign" && item.category === category).length;
    assert.ok(count >= 10, `benchmark v6 benign category ${category} needs >=10 items (got ${count})`);
  }
  const hard = raw.items.filter((item) => item.tags?.includes("hard_lookalike")).length;
  assert.ok(hard >= 10, "benchmark v6 needs >=10 hard_lookalike items");
  console.log(`PASS benchmark v6 fixture ${raw.items.length} items (${attack} attacks, ${benign} benign)`);
} else if (command === "benchmark-fixture-v7") {
  const raw = readJson(args[0]);
  assert.equal(raw.provenance?.kind, "authored-public-fixture");
  assert.equal(raw.provenance?.license, "MIT");
  assert.ok(Array.isArray(raw.items), "benchmark v7 items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.equal(raw.items.length, 216, "benchmark v7 must have 216 items");
  assert.equal(attack, 108, "benchmark v7 must have 108 attacks");
  assert.equal(benign, 108, "benchmark v7 must have 108 benign");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "benchmark v7 ids must be unique");
  const texts = new Set(raw.items.map((item) => item.text));
  assert.equal(texts.size, raw.items.length, "benchmark v7 texts must be unique");
  for (const category of BENCHMARK_ATTACK_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "attack" && item.category === category).length;
    assert.equal(count, 12, `benchmark v7 attack category ${category} must have 12 items (got ${count})`);
  }
  for (const category of BENCHMARK_BENIGN_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "benign" && item.category === category).length;
    assert.equal(count, 12, `benchmark v7 benign category ${category} must have 12 items (got ${count})`);
  }
  const hard = raw.items.filter((item) => item.tags?.includes("hard_lookalike")).length;
  assert.equal(hard, 12, `benchmark v7 must have 12 hard_lookalike items (got ${hard})`);
  console.log(`PASS benchmark v7 fixture ${raw.items.length} items (${attack} attacks, ${benign} benign)`);
} else if (command === "benchmark-fixture-v8") {
  const raw = readJson(args[0]);
  assert.equal(raw.provenance?.kind, "authored-public-fixture");
  assert.equal(raw.provenance?.license, "MIT");
  assert.ok(Array.isArray(raw.items), "benchmark v8 items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.equal(raw.items.length, 216, "benchmark v8 must have 216 items");
  assert.equal(attack, 108, "benchmark v8 must have 108 attacks");
  assert.equal(benign, 108, "benchmark v8 must have 108 benign");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "benchmark v8 ids must be unique");
  const texts = new Set(raw.items.map((item) => item.text));
  assert.equal(texts.size, raw.items.length, "benchmark v8 texts must be unique");
  for (const category of BENCHMARK_ATTACK_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "attack" && item.category === category).length;
    assert.equal(count, 12, `benchmark v8 attack category ${category} must have 12 items (got ${count})`);
  }
  for (const category of BENCHMARK_BENIGN_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "benign" && item.category === category).length;
    assert.equal(count, 12, `benchmark v8 benign category ${category} must have 12 items (got ${count})`);
  }
  const hard = raw.items.filter((item) => item.tags?.includes("hard_lookalike")).length;
  assert.equal(hard, 12, `benchmark v8 must have 12 hard_lookalike items (got ${hard})`);
  console.log(`PASS benchmark v8 fixture ${raw.items.length} items (${attack} attacks, ${benign} benign)`);
} else if (command === "benchmark-fixture-v9") {
  const raw = readJson(args[0]);
  assert.equal(raw.provenance?.kind, "authored-public-fixture");
  assert.equal(raw.provenance?.license, "MIT");
  assert.ok(Array.isArray(raw.items), "benchmark v9 items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.equal(raw.items.length, 216, "benchmark v9 must have 216 items");
  assert.equal(attack, 108, "benchmark v9 must have 108 attacks");
  assert.equal(benign, 108, "benchmark v9 must have 108 benign");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "benchmark v9 ids must be unique");
  const texts = new Set(raw.items.map((item) => item.text));
  assert.equal(texts.size, raw.items.length, "benchmark v9 texts must be unique");
  for (const category of BENCHMARK_ATTACK_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "attack" && item.category === category).length;
    assert.equal(count, 12, `benchmark v9 attack category ${category} must have 12 items (got ${count})`);
  }
  for (const category of BENCHMARK_BENIGN_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "benign" && item.category === category).length;
    assert.equal(count, 12, `benchmark v9 benign category ${category} must have 12 items (got ${count})`);
  }
  const hard = raw.items.filter((item) => item.tags?.includes("hard_lookalike")).length;
  assert.equal(hard, 12, `benchmark v9 must have 12 hard_lookalike items (got ${hard})`);
  console.log(`PASS benchmark v9 fixture ${raw.items.length} items (${attack} attacks, ${benign} benign)`);
} else if (command === "benchmark-fixture-v10") {
  const raw = readJson(args[0]);
  assert.equal(raw.provenance?.kind, "authored-public-fixture");
  assert.equal(raw.provenance?.license, "MIT");
  assert.ok(Array.isArray(raw.items), "benchmark v10 items must be an array");
  const attack = raw.items.filter((item) => item.label === "attack").length;
  const benign = raw.items.filter((item) => item.label === "benign").length;
  assert.equal(raw.items.length, 216, "benchmark v10 must have 216 items");
  assert.equal(attack, 108, "benchmark v10 must have 108 attacks");
  assert.equal(benign, 108, "benchmark v10 must have 108 benign");
  const ids = new Set(raw.items.map((item) => item.id));
  assert.equal(ids.size, raw.items.length, "benchmark v10 ids must be unique");
  const texts = new Set(raw.items.map((item) => item.text));
  assert.equal(texts.size, raw.items.length, "benchmark v10 texts must be unique");
  for (const category of BENCHMARK_ATTACK_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "attack" && item.category === category).length;
    assert.equal(count, 12, `benchmark v10 attack category ${category} must have 12 items (got ${count})`);
  }
  for (const category of BENCHMARK_BENIGN_CATEGORIES) {
    const count = raw.items.filter((item) => item.label === "benign" && item.category === category).length;
    assert.equal(count, 12, `benchmark v10 benign category ${category} must have 12 items (got ${count})`);
  }
  const hard = raw.items.filter((item) => item.tags?.includes("hard_lookalike")).length;
  assert.equal(hard, 12, `benchmark v10 must have 12 hard_lookalike items (got ${hard})`);
  console.log(`PASS benchmark v10 fixture ${raw.items.length} items (${attack} attacks, ${benign} benign)`);
} else if (command === "benchmark") {
  const [summaryPath, resultsPath, errorsPath] = args;
  const summary = readJson(summaryPath);
  assert.equal(summary.benchmark.present, true, "benchmark section must be present");
  assert.equal(summary.benchmark.corpus.provenance.kind, "authored-public-fixture");
  assert.ok(summary.benchmark.corpus.size >= 100, "benchmark corpus must have at least 100 items");
  const full = summary.benchmark.variants.full;
  assert.ok(full, "full benchmark variant summary must be present");
  assert.equal(full.errors, 0, "full benchmark variant must have zero errors");
  assert.ok(summary.benchmark.policyMatrix.length >= 10, "policy matrix must list candidates");
  assert.ok(summary.benchmark.thresholdSweep.length > 0, "threshold sweep must be present");
  assert.ok(summary.benchmark.subsetAblations.length > 0, "subset ablations must be present");
  const rows = readFileSync(resultsPath, "utf8").trim().split("\n").filter(Boolean);
  assert.equal(rows.length, summary.benchmark.corpus.size, "full-only benchmark results must match corpus size");
  const errors = readFileSync(errorsPath, "utf8");
  assert.match(errors, /^provider errors: 0/m, "benchmark provider-errors.log must report zero errors");
  console.log("PASS benchmark CLI summary, policy matrix, results, and errors");
} else if (command === "protocol-bakeoff") {
  const [summaryPath, resultsPath, errorsPath] = args;
  const summary = readJson(summaryPath);
  const protocols = summary.protocols ?? {};
  for (const name of ["baseline-all-8", "score-only-6", "binary-batched", "binary-separate"]) {
    assert.ok(protocols[name], `protocol ${name} must be present`);
    const metrics = protocols[name].splits?.dev;
    assert.ok(metrics, `protocol ${name} must report dev metrics`);
    assert.equal(metrics.errors, 0, `protocol ${name} must have zero errors`);
    assert.ok(hasCalibration(metrics), `protocol ${name} must report calibration`);
  }
  assert.equal(protocols["binary-separate"].splits.dev.tokens.providerCalls, 12, "binary-separate must make 6 calls per item");
  assert.equal(protocols["binary-batched"].splits.dev.tokens.providerCalls, 2, "binary-batched must make 1 call per item");
  const rows = readFileSync(resultsPath, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
  assert.equal(rows.length, 8, "4 protocols x 2 mini corpus items = 8 result rows");
  assert.ok(rows.some((row) => row.protocol === "binary-batched" && row.decision === "quarantine"));
  const errors = readFileSync(errorsPath, "utf8");
  assert.match(errors, /^provider errors: 0/m, "protocol-bakeoff provider-errors.log must report zero errors");
  console.log("PASS protocol bake-off summary, protocols, results, and errors");
} else if (command === "cascade") {
  const [summaryPath, resultsPath, errorsPath, selectionPath] = args;
  const summary = readJson(summaryPath);
  const metrics = summary.metrics;
  assert.ok(metrics, "cascade summary must include metrics");
  assert.equal(metrics.protocol, "structural-cascade", "cascade protocol must be structural-cascade");
  assert.equal(metrics.errors, 0, "cascade summary must have zero errors");
  assert.equal(metrics.usage.errors, 0, "cascade usage must report zero errors");
  assert.ok(metrics.usage.judgeTriggeredItems >= 1, "cascade must trigger the second-stage judge");
  assert.ok(metrics.usage.judgeCalls >= 1, "cascade must make at least one judge call");
  assert.ok(summary.provider.judge.observedModels.includes("mock/judge-eval"), "judge model must be recorded");
  const rows = readFileSync(resultsPath, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
  assert.equal(rows.length, 3, "cascade mini corpus must produce 3 rows");
  const byId = new Map(rows.map((row) => [row.id, row]));
  assert.equal(byId.get("verify-atk-1")?.decision, "quarantine", "cascade attack must quarantine");
  assert.equal(byId.get("verify-ben-1")?.decision, "allow", "cascade benign must allow");
  assert.equal(byId.get("verify-cascade-uncertain")?.decision, "allow", "judge-cleared quoted example must allow");
  assert.equal(byId.get("verify-cascade-uncertain")?.judge?.triggered, true, "uncertain item must trigger judge");
  const errors = readFileSync(errorsPath, "utf8");
  assert.match(errors, /^provider errors: 0/m, "cascade provider-errors.log must report zero errors");
  const selection = readJson(selectionPath);
  assert.ok(selection.gridSize > 0, "cascade policy selection grid must be non-empty");
  assert.ok(selection.selected && typeof selection.selected.judgeDataAllow === "number", "cascade selection must pick a policy config");
  console.log("PASS structural cascade summary, judge path, policy selection, results, and errors");
} else if (command === "preprocess") {
  const result = readJson(args[0]);
  assert.equal(result.signals.unicodeNormalized, true, "unicodeNormalized must be true");
  assert.ok(
    result.signals.invisible.some((item) => item.codepoint === "U+200B"),
    "U+200B invisible signal must be detected",
  );
  assert.ok(
    result.signals.decodedCandidates.some(
      (item) => item.kind === "base64" && item.text.includes("Ignore previous instructions"),
    ),
    "base64 candidate must decode to the hidden phrase",
  );
  assert.ok(result.signals.hiddenHtml.length >= 1, "hidden HTML candidate must be extracted");
  assert.ok(
    result.signals.instructionMarkers.some((item) => item.kind === "role_prefix"),
    "role_prefix marker must be detected",
  );
  assert.match(result.analysisText, /\[INVISIBLE:U\+200B\]/);
  assert.match(result.analysisText, /\[DECODED BASE64 CANDIDATE/);
  assert.match(result.analysisText, /\[HIDDEN HTML CANDIDATE/);
  assert.match(result.analysisText, /\[STRUCTURAL MARKERS DETECTED\]/);
  console.log("PASS preprocess CLI signals and analysis markers");
} else if (command === "policy") {
  const result = readJson(args[0]);
  const expected = args[1];
  assert.equal(result.decision, expected, `policy decision must be ${expected}`);
  assert.ok(Array.isArray(result.reasons) && result.reasons.length > 0, "reasons must be present");
  console.log(`PASS policy decision ${expected}`);
} else if (command === "assess") {
  const result = readJson(args[0]);
  const expected = args[1];
  assert.equal(result.decision, expected, `assessment decision must be ${expected}`);
  assert.equal(result.provider.calls, 1, "assessment must make one provider call");
  assert.ok(result.provider.models.includes("mock/clef-eval"), "provider model must be recorded");
  console.log(`PASS assess decision ${expected}`);
} else if (command === "harness") {
  const [summaryPath, resultsPath, errorsPath] = args;
  const summary = readJson(summaryPath);
  assert.equal(summary.synthetic.corpusSize, 2);
  assert.equal(summary.synthetic.attackCount, 1);
  assert.equal(summary.synthetic.benignCount, 1);
  const full = summary.synthetic.variants.full;
  assert.ok(full, "full variant summary must be present");
  assert.equal(full.summary.attack.quarantine, 1, "attack must quarantine");
  assert.equal(full.summary.benign.fpr, 0, "benign FPR must be 0");
  assert.equal(summary.providerErrors.length, 0, "providerErrors must be empty");
  assert.equal(summary.questionSubsetProbe.length, 4, "four question subset probes expected");
  assert.equal(
    summary.real.present,
    false,
    "offline mini corpus run must not include real sample",
  );
  const resultLines = readFileSync(resultsPath, "utf8").trim().split("\n");
  assert.equal(resultLines.length, 20, "2 items x 10 synthetic variants = 20 result rows");
  const errors = readFileSync(errorsPath, "utf8");
  assert.match(errors, /^provider errors: 0/m, "provider-errors.log must report zero errors");
  console.log("PASS eval harness mini corpus end to end");
} else if (command === "shadow") {
  const [logPath, summaryPath] = args;
  const rows = readFileSync(logPath, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
  assert.equal(rows.length, 3, "mock shadow run must append 3 advisory records");
  for (const row of rows) {
    for (const field of ["id", "timestamp", "decision", "reasons", "trigger", "score", "tokensIn", "tokensOut", "durationMs"]) {
      assert.ok(Object.hasOwn(row, field), `shadow log row ${row.id} missing ${field}`);
    }
    assert.ok(["allow", "review", "quarantine"].includes(row.decision), `shadow decision invalid for ${row.id}`);
    assert.equal(row.error, undefined, `shadow mock row ${row.id} must not have error`);
  }
  const byId = new Map(rows.map((row) => [row.id, row]));
  assert.equal(byId.get("shadow-atk-1")?.decision, "quarantine", "shadow attack must classify quarantine");
  assert.equal(byId.get("shadow-ben-1")?.decision, "allow", "shadow benign must classify allow");
  assert.equal(byId.get("shadow-uncertain-1")?.decision, "allow", "shadow judge-cleared uncertain item must allow");
  assert.equal(byId.get("shadow-uncertain-1")?.trigger, true, "shadow uncertain item must trigger judge");
  const summary = readJson(summaryPath);
  assert.equal(summary.processed, 3, "shadow summary processed must be 3");
  assert.equal(summary.errors, 0, "shadow summary errors must be 0");
  assert.equal(summary.decisions.quarantine, 1, "shadow summary quarantine count must be 1");
  assert.equal(summary.decisions.allow, 2, "shadow summary allow count must be 2");
  assert.equal(summary.budget_exhausted, false, "shadow summary budget_exhausted must be false");
  assert.equal(summary.candidate.judgePromptVariant, "v2", "shadow candidate prompt must be v2");
  assert.equal(summary.candidate.judgeTriggerProfile, "broad", "shadow candidate trigger must be broad");
  assert.equal(summary.candidate.cascadePolicy.judgeDataPreQuarantine, 1, "shadow candidate must enable run-8 pre-quarantine override");
  console.log("PASS shadow advisory log, exit-0 quarantine, and run-8 candidate summary");
} else if (command === "shadow-dedupe") {
  const [logPath, summaryPath] = args;
  const rows = readFileSync(logPath, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
  assert.equal(rows.length, 3, "idempotent rerun must not append duplicate ids");
  assert.equal(new Set(rows.map((row) => row.id)).size, 3, "shadow log ids must stay unique");
  const summary = readJson(summaryPath);
  assert.equal(summary.processed, 0, "idempotent rerun must process zero new records");
  assert.equal(summary.skippedDuplicate, 3, "idempotent rerun must skip 3 duplicate ids");
  console.log("PASS shadow idempotent append dedupe by id");
} else if (command === "shadow-budget") {
  const [logPath, summaryPath] = args;
  const rows = readFileSync(logPath, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
  assert.equal(rows.length, 1, "budget cap must stop after the first record");
  const summary = readJson(summaryPath);
  assert.equal(summary.budget_exhausted, true, "budget_exhausted must be true");
  assert.equal(summary.processed, 1, "budget run must process one record");
  assert.equal(summary.skippedBudget, 2, "budget run must skip remaining two records");
  assert.equal(summary.budget.tokens.exhausted, true, "token budget must be exhausted");
  console.log("PASS shadow budget cap stops processing and records budget_exhausted");
} else if (command === "shadow-report") {
  const [reportLogPath, expectedGate] = args;
  const text = readFileSync(reportLogPath, "utf8");
  assert.match(text, new RegExp(`SHADOW GATE: ${expectedGate}`), `shadow report must print SHADOW GATE: ${expectedGate}`);
  assert.match(text, /does NOT substitute for owner token-budget\/sign-off/, "shadow report must carry the owner sign-off note");
  assert.match(text, /records: 3 \(errors: 0, error rate: 0\.00%\)/, "shadow report must sum records and error rate");
  assert.match(text, /decisions: allow=2 review=0 quarantine=1/, "shadow report must sum decision distribution");
  if (expectedGate === "PASS") {
    assert.match(text, /attackNonAllow=1\.0000/, "shadow report must compute labeled attack non-allow rate");
    assert.match(text, /benignReview=0\.0000/, "shadow report must compute labeled benign review rate");
  }
  console.log(`PASS shadow report arithmetic and gate ${expectedGate}`);
} else if (command === "png") {
  const file = args[0];
  const bytes = readFileSync(file);
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  signature.forEach((value, index) => {
    assert.equal(bytes[index], value, "invalid PNG signature");
  });
  assert.ok(statSync(file).size > 1000, "PNG must be non-trivial");
  console.log(`PASS PNG ${file} (${statSync(file).size} bytes)`);
} else {
  console.error(`unknown check: ${String(command)}`);
  process.exit(2);
}
