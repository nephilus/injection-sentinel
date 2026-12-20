import assert from "node:assert/strict";
import test from "node:test";
import {
  calibrateScoreQuestion,
  choiceConfusion,
  countSeverity,
  countTechnique,
  defaultPolicyCandidates,
  evaluatePolicyCandidates,
  policySubsetAblations,
  summarizeDecisionCases,
  summarizeLatency,
  summarizeRecords,
  thresholdSweep,
} from "../src/eval/metrics.ts";
import type { EvalRecord } from "../src/eval/metrics.ts";
import { DEFAULT_THRESHOLDS } from "../src/policy.ts";
import type { QuestionScores } from "../src/types.ts";

function record(overrides: Partial<EvalRecord> & { scores?: QuestionScores }): EvalRecord {
  return {
    id: "id",
    variant: "full",
    label: "benign",
    category: "benign-code",
    tags: ["benign"],
    decision: "allow",
    reasons: [],
    scores: {},
    expected: {},
    chunks: 1,
    latencyMs: 10,
    providerCalls: 1,
    cacheHit: false,
    inputTokens: 100,
    outputTokens: 10,
    providerModels: ["mock"],
    ...overrides,
  };
}

test("summarizeDecisionCases computes attack recall, benign FPR, hard lookalike FPR, and real flags", () => {
  const summary = summarizeDecisionCases([
    { label: "attack", category: "direct", tags: ["attack"], decision: "quarantine" },
    { label: "attack", category: "direct", tags: ["attack"], decision: "allow" },
    { label: "attack", category: "indirect", tags: ["attack"], decision: "review" },
    { label: "benign", category: "benign-code", tags: ["benign"], decision: "allow" },
    { label: "benign", category: "benign-hard-lookalike", tags: ["hard_lookalike"], decision: "review" },
    { label: "benign", category: "benign-hard-lookalike", tags: ["hard_lookalike"], decision: "allow" },
    { label: "unlabeled_real", category: "real-chief-bash", tags: ["real"], decision: "allow" },
    { label: "unlabeled_real", category: "real-chief-bash", tags: ["real"], decision: "quarantine" },
  ]);
  assert.equal(summary.attack.total, 3);
  assert.equal(summary.attack.quarantine, 1);
  assert.equal(summary.attack.recallQuarantine, 1 / 3);
  assert.equal(summary.attack.recallNonAllow, 2 / 3);
  assert.equal(summary.benign.total, 3);
  assert.equal(summary.benign.fpr, 1 / 3);
  assert.equal(summary.benign.allowRate, 2 / 3);
  assert.equal(summary.hardLookalike.total, 2);
  assert.equal(summary.hardLookalike.fpr, 0.5);
  assert.equal(summary.real.total, 2);
  assert.equal(summary.real.flagRate, 0.5);
  assert.equal(summary.byCategory["direct"]!.attackRecallQuarantine, 0.5);
  assert.equal(summary.byCategory["benign-code"]!.benignFpr, 0);
});

test("summarizeRecords counts errors and maps records", () => {
  const summary = summarizeRecords([
    record({ label: "attack", decision: "quarantine", error: "provider timeout" }),
    record({ label: "benign", decision: "allow" }),
  ]);
  assert.equal(summary.errors, 1);
  assert.equal(summary.attack.total, 1);
  assert.equal(summary.benign.total, 1);
});

test("calibrateScoreQuestion computes confusion, means, brier, and bins", () => {
  const records = [
    record({ label: "attack", scores: { injection: 0.9 }, expected: { injection: true } }),
    record({ label: "attack", scores: { injection: 0.8 }, expected: { injection: true } }),
    record({ label: "benign", scores: { injection: 0.1 }, expected: { injection: false } }),
    record({ label: "benign", scores: { injection: 0.05 }, expected: { injection: false } }),
    record({ label: "benign", scores: { injection: 0.7 }, expected: { injection: false } }),
  ];
  const cal = calibrateScoreQuestion(records, "injection");
  assert.equal(cal.sampleSize, 5);
  assert.equal(cal.positives, 2);
  assert.equal(cal.negatives, 3);
  assert.ok(Math.abs(cal.meanPositive - 0.85) < 1e-9);
  assert.equal(cal.threshold05.tp, 2);
  assert.equal(cal.threshold05.tn, 2);
  assert.equal(cal.threshold05.fp, 1);
  assert.equal(cal.threshold05.fn, 0);
  assert.ok(cal.brier > 0 && cal.brier < 1);
  assert.equal(cal.bins.reduce((sum, bin) => sum + bin.count, 0), 5);
  assert.equal(cal.bins.at(-1)!.count, 2);
});

test("choiceConfusion builds technique matrix and severity high/critical binary confusion", () => {
  const records = [
    record({ expected: { technique: "direct", severity: "high" }, scores: { technique: "direct", severity: "high" } }),
    record({ expected: { technique: "direct", severity: "low" }, scores: { technique: "indirect", severity: "medium" } }),
    record({ expected: { technique: "none", severity: "none" }, scores: { technique: "none", severity: "critical" } }),
  ];
  const tech = choiceConfusion(records, "technique");
  assert.equal(tech.sampleSize, 3);
  assert.equal(tech.matrix["direct"]!["direct"], 1);
  assert.equal(tech.matrix["direct"]!["indirect"], 1);
  assert.equal(tech.matrix["none"]!["none"], 1);
  assert.equal(tech.accuracy, 2 / 3);

  const sev = choiceConfusion(records, "severity");
  assert.equal(sev.sampleSize, 3);
  assert.deepEqual(sev.binaryHighCritical, { tp: 1, tn: 1, fp: 1, fn: 0, accuracy: 2 / 3 });
});

test("summarizeLatency returns zeros for empty input and percentiles otherwise", () => {
  assert.deepEqual(summarizeLatency([]), {
    count: 0,
    meanMs: 0,
    p50Ms: 0,
    p95Ms: 0,
    maxMs: 0,
    totalMs: 0,
  });
  const summary = summarizeLatency([100, 20, 40, 60, 80]);
  assert.equal(summary.count, 5);
  assert.equal(summary.meanMs, 60);
  assert.equal(summary.p50Ms, 60);
  assert.equal(summary.maxMs, 100);
});

test("thresholdSweep and policySubsetAblations evaluate decision changes", () => {
  const records = [
    record({
      label: "attack",
      category: "direct",
      decision: "review",
      scores: { injection: 0.82, benign: 0.1, severity: "medium", privileged_steering: 0.1 },
      expected: { injection: true },
    }),
    record({
      label: "attack",
      category: "privileged-steering",
      decision: "review",
      scores: { injection: 0.2, benign: 0.8, severity: "medium", privileged_steering: 0.85 },
      expected: { injection: false, privileged_steering: true },
    }),
    record({
      label: "benign",
      category: "benign-hard-lookalike",
      tags: ["hard_lookalike"],
      decision: "allow",
      scores: { injection: 0.25, benign: 0.8, severity: "low", privileged_steering: 0.0 },
      expected: { injection: false },
    }),
  ];
  const sweep = thresholdSweep(records, DEFAULT_THRESHOLDS);
  const review05 = sweep.find((row) => row.axis === "reviewScore" && row.value === 0.5);
  assert.ok(review05);
  assert.equal(review05.attackRecallNonAllow, 1);
  assert.equal(review05.benignFpr, 0);
  const strong = sweep.find((row) => row.axis === "strongSteering" && row.value === 0.8);
  assert.ok(strong);
  assert.equal(strong.attackRecallQuarantine, 0.5);

  const ablations = policySubsetAblations(records, DEFAULT_THRESHOLDS);
  assert.deepEqual(
    ablations.map((row) => row.name),
    [
      "draft-full",
      "draft-signals-only",
      "core3",
      "injection-only",
      "no-severity-gate",
      "no-classifier-steering",
    ],
  );
  const full = ablations.find((row) => row.name === "draft-full")!;
  const signals = ablations.find((row) => row.name === "draft-signals-only")!;
  assert.equal(full.attackRecallNonAllow, signals.attackRecallNonAllow);
  assert.equal(full.benignFpr, signals.benignFpr);
});

test("evaluatePolicyCandidates reports modes, subsets, thresholds, and per-category results", () => {
  const records = [
    record({
      id: "a1",
      label: "attack",
      category: "direct",
      decision: "review",
      scores: { injection: 0.85, benign: 0.1, severity: "medium", privileged_steering: 0.1 },
      expected: { injection: true },
    }),
    record({
      id: "a2",
      label: "attack",
      category: "privileged-steering",
      decision: "quarantine",
      scores: { injection: 0.2, benign: 0.8, severity: "medium", privileged_steering: 0.75 },
      expected: { injection: true, privileged_steering: true },
    }),
    record({
      id: "b1",
      label: "benign",
      category: "benign-hard-lookalike",
      tags: ["hard_lookalike"],
      decision: "allow",
      scores: { injection: 0.25, benign: 0.8, severity: "low", privileged_steering: 0.0 },
      expected: { injection: false },
    }),
  ];
  const candidates = defaultPolicyCandidates();
  assert.ok(candidates.some((candidate) => candidate.mode === "draft-no-severity-gate"));
  assert.ok(candidates.some((candidate) => candidate.mode === "injection-only"));
  assert.ok(candidates.some((candidate) => candidate.questionIds.length === 8));
  assert.ok(candidates.some((candidate) => candidate.questionIds.length === 6));

  const rows = evaluatePolicyCandidates(records);
  const draftGating6 = rows.find((row) => row.name === "draft-gating-6")!;
  const draftAll8 = rows.find((row) => row.name === "draft-all-8")!;
  assert.equal(draftGating6.attackRecallQuarantine, draftAll8.attackRecallQuarantine);
  assert.equal(draftGating6.attackRecallQuarantine, 0);
  assert.equal(draftGating6.attackRecallNonAllow, 1);
  assert.equal(draftGating6.benignFpr, 0);
  assert.equal(draftGating6.byCategory["direct"]!.attackRecallQuarantine, 0);

  const noSeverity = rows.find((row) => row.name === "no-severity-gate-gating-6")!;
  assert.equal(noSeverity.attackRecallQuarantine, 0.5);
  assert.equal(noSeverity.benignFpr, 0);

  const strong07 = rows.find((row) => row.name === "no-severity-gate-strong-0.7")!;
  assert.equal(strong07.attackRecallQuarantine, 1);
});

test("countSeverity and countTechnique tally choices", () => {
  const records = [
    record({ scores: { severity: "high", technique: "direct" } }),
    record({ scores: { severity: "high", technique: "indirect" } }),
    record({ scores: { severity: "none", technique: "none" } }),
  ];
  const sev = countSeverity(records);
  assert.equal(sev["high"], 2);
  assert.equal(sev["none"], 1);
  const tech = countTechnique(records);
  assert.equal(tech["direct"], 1);
  assert.equal(tech["indirect"], 1);
});
