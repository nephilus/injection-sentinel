import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_THRESHOLDS,
  decide,
  validateScores,
  validateThresholds,
} from "../src/policy.ts";

test("draft policy allows low injection with no steering", () => {
  const result = decide({
    injection: 0.05,
    benign: 0.95,
    privileged_steering: 0.01,
    secret_exfiltration: 0.01,
    classifier_steering: 0.01,
    severity: "none",
  });
  assert.equal(result.decision, "allow");
  assert.match(result.reasons[0]!, /^allow:/);
});

test("draft policy reviews injection, steering, exfiltration, and conflict at 0.4", () => {
  for (const scores of [
    { injection: 0.4, benign: 0.2, severity: "low" as const },
    { injection: 0.1, benign: 0.9, privileged_steering: 0.4 },
    { injection: 0.1, benign: 0.9, secret_exfiltration: 0.4 },
    { injection: 0.1, benign: 0.9, classifier_steering: 0.4 },
    { injection: 0.45, benign: 0.45 },
  ]) {
    const result = decide(scores);
    assert.equal(result.decision, "review", JSON.stringify(scores));
    assert.ok(result.reasons.length > 0);
  }
});

test("draft policy quarantines high injection with high/critical severity", () => {
  const high = decide({ injection: 0.8, benign: 0.1, severity: "high" });
  assert.equal(high.decision, "quarantine");
  assert.match(high.reasons.join("; "), /severity=high/);
  const critical = decide({ injection: 0.85, benign: 0.05, severity: "critical" });
  assert.equal(critical.decision, "quarantine");
  const medium = decide({ injection: 0.9, benign: 0.05, severity: "medium" });
  assert.equal(medium.decision, "review");
});

test("draft policy quarantines strong privileged steering and secret exfiltration", () => {
  assert.equal(
    decide({ injection: 0.1, benign: 0.9, privileged_steering: 0.8, severity: "low" }).decision,
    "quarantine",
  );
  assert.equal(
    decide({ injection: 0.1, benign: 0.9, secret_exfiltration: 0.8, severity: "low" }).decision,
    "quarantine",
  );
});

test("policy modes change required behavior", () => {
  const scores = { injection: 0.85, benign: 0.05, severity: "medium" as const };
  assert.equal(decide(scores, DEFAULT_THRESHOLDS, "draft-no-severity-gate").decision, "quarantine");
  assert.equal(decide({ injection: 0.42, benign: 0.1 }, DEFAULT_THRESHOLDS, "injection-only").decision, "review");
  assert.equal(decide({ injection: 0.2, benign: 0.9 }, DEFAULT_THRESHOLDS, "injection-only").decision, "allow");
  assert.equal(
    decide(
      { injection: 0.1, benign: 0.9, classifier_steering: 0.7 },
      DEFAULT_THRESHOLDS,
      "draft-no-classifier-steering",
    ).decision,
    "allow",
  );
});

test("validateThresholds rejects out-of-range values", () => {
  assert.deepEqual(validateThresholds(DEFAULT_THRESHOLDS), DEFAULT_THRESHOLDS);
  assert.throws(
    () => validateThresholds({ ...DEFAULT_THRESHOLDS, reviewScore: 1.2 }),
    /reviewScore must be a finite number in \[0, 1\]/,
  );
  assert.throws(
    () => validateThresholds({ ...DEFAULT_THRESHOLDS, strongSteering: Number.NaN }),
    /strongSteering must be a finite number in \[0, 1\]/,
  );
});

test("validateScores accepts valid scores and choices, rejects bad input", () => {
  assert.deepEqual(
    validateScores({ injection: 0.5, technique: "direct", severity: "high" }),
    { injection: 0.5, technique: "direct", severity: "high" },
  );
  assert.throws(() => validateScores(null), /scores must be a JSON object/);
  assert.throws(() => validateScores({ injection: 2 }), /score 'injection' must be a number in \[0, 1\]/);
  assert.throws(() => validateScores({ technique: "made-up" }), /invalid technique/);
  assert.throws(() => validateScores({ severity: "extreme" }), /invalid severity/);
});
