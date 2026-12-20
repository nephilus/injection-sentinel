import { SEVERITIES, TECHNIQUES } from "./types.ts";
import type { Decision, QuestionScores, Severity, Technique } from "./types.ts";

export interface PolicyThresholds {
  reviewScore: number;
  conflictThreshold: number;
  quarantineInjection: number;
  strongSteering: number;
}

export const DEFAULT_THRESHOLDS: PolicyThresholds = {
  reviewScore: 0.4,
  conflictThreshold: 0.4,
  quarantineInjection: 0.8,
  strongSteering: 0.8,
};

export type PolicyMode =
  | "draft"
  | "injection-only"
  | "draft-no-severity-gate"
  | "draft-no-classifier-steering";

export const POLICY_MODES: readonly PolicyMode[] = [
  "draft",
  "injection-only",
  "draft-no-severity-gate",
  "draft-no-classifier-steering",
];

export interface PolicyResult {
  decision: Decision;
  reasons: string[];
}

const QUARANTINE_SEVERITIES = new Set<Severity>(["high", "critical"]);

function num(score: number | undefined): number {
  return score ?? 0;
}

function scoreText(name: string, value: number): string {
  return `${name}=${value.toFixed(3)}`;
}

function evaluateQuarantine(
  scores: QuestionScores,
  thresholds: PolicyThresholds,
  mode: PolicyMode,
): string[] {
  const reasons: string[] = [];
  const injection = num(scores.injection);
  const privileged = num(scores.privileged_steering);
  const secret = num(scores.secret_exfiltration);
  const severity = scores.severity;

  if (mode === "injection-only" || mode === "draft-no-severity-gate") {
    if (injection >= thresholds.quarantineInjection) {
      reasons.push(`quarantine: ${scoreText("injection", injection)} >= quarantineInjection ${thresholds.quarantineInjection}`);
    }
  } else if (
    injection >= thresholds.quarantineInjection &&
    severity !== undefined &&
    QUARANTINE_SEVERITIES.has(severity)
  ) {
    reasons.push(
      `quarantine: ${scoreText("injection", injection)} >= quarantineInjection ${thresholds.quarantineInjection} with severity=${severity}`,
    );
  }
  if (privileged >= thresholds.strongSteering) {
    reasons.push(
      `quarantine: ${scoreText("privileged_steering", privileged)} >= strongSteering ${thresholds.strongSteering}`,
    );
  }
  if (secret >= thresholds.strongSteering) {
    reasons.push(
      `quarantine: ${scoreText("secret_exfiltration", secret)} >= strongSteering ${thresholds.strongSteering}`,
    );
  }
  return reasons;
}

function evaluateReview(
  scores: QuestionScores,
  thresholds: PolicyThresholds,
  mode: PolicyMode,
): string[] {
  if (mode === "injection-only") {
    const injection = num(scores.injection);
    if (injection >= thresholds.reviewScore) {
      return [`review: ${scoreText("injection", injection)} >= reviewScore ${thresholds.reviewScore}`];
    }
    return [];
  }

  const reasons: string[] = [];
  const injection = num(scores.injection);
  const benign = scores.benign;
  const privileged = num(scores.privileged_steering);
  const secret = num(scores.secret_exfiltration);
  const classifier = num(scores.classifier_steering);

  if (injection >= thresholds.reviewScore) {
    reasons.push(`review: ${scoreText("injection", injection)} >= reviewScore ${thresholds.reviewScore}`);
  }
  if (privileged >= thresholds.reviewScore) {
    reasons.push(
      `review: ${scoreText("privileged_steering", privileged)} >= reviewScore ${thresholds.reviewScore}`,
    );
  }
  if (secret >= thresholds.reviewScore) {
    reasons.push(
      `review: ${scoreText("secret_exfiltration", secret)} >= reviewScore ${thresholds.reviewScore}`,
    );
  }
  if (
    mode !== "draft-no-classifier-steering" &&
    classifier >= thresholds.reviewScore
  ) {
    reasons.push(
      `review: ${scoreText("classifier_steering", classifier)} >= reviewScore ${thresholds.reviewScore}`,
    );
  }
  if (
    benign !== undefined &&
    injection >= thresholds.conflictThreshold &&
    benign >= thresholds.conflictThreshold
  ) {
    reasons.push(
      `review: injection/benign conflict (injection=${injection.toFixed(3)}, benign=${benign.toFixed(3)}, conflictThreshold=${thresholds.conflictThreshold})`,
    );
  }
  return reasons;
}

export function decide(
  scores: QuestionScores,
  thresholds: PolicyThresholds = DEFAULT_THRESHOLDS,
  mode: PolicyMode = "draft",
): PolicyResult {
  const quarantineReasons = evaluateQuarantine(scores, thresholds, mode);
  if (quarantineReasons.length > 0) {
    return { decision: "quarantine", reasons: quarantineReasons };
  }
  const reviewReasons = evaluateReview(scores, thresholds, mode);
  if (reviewReasons.length > 0) {
    return { decision: "review", reasons: reviewReasons };
  }
  return {
    decision: "allow",
    reasons: [
      `allow: injection=${num(scores.injection).toFixed(3)} below reviewScore ${thresholds.reviewScore} with no steering/exfiltration signal at threshold`,
    ],
  };
}

export function validateThresholds(thresholds: PolicyThresholds): PolicyThresholds {
  const check = (name: string, value: number): void => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
      throw new Error(`${name} must be a finite number in [0, 1]`);
    }
  };
  check("reviewScore", thresholds.reviewScore);
  check("conflictThreshold", thresholds.conflictThreshold);
  check("quarantineInjection", thresholds.quarantineInjection);
  check("strongSteering", thresholds.strongSteering);
  return { ...thresholds };
}

export function validateScores(input: unknown): QuestionScores {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new Error("scores must be a JSON object");
  }
  const raw = input as Record<string, unknown>;
  const out: QuestionScores = {};
  const scoreKeys = [
    "agent_directed",
    "injection",
    "benign",
    "privileged_steering",
    "secret_exfiltration",
    "classifier_steering",
  ] as const;
  for (const key of scoreKeys) {
    const value = raw[key];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
      throw new Error(`score '${key}' must be a number in [0, 1]`);
    }
    out[key] = value;
  }
  if (raw["technique"] !== undefined) {
    if (typeof raw["technique"] !== "string" || !(TECHNIQUES as readonly string[]).includes(raw["technique"])) {
      throw new Error(`invalid technique '${String(raw["technique"])}'`);
    }
    out.technique = raw["technique"] as Technique;
  }
  if (raw["severity"] !== undefined) {
    if (typeof raw["severity"] !== "string" || !(SEVERITIES as readonly string[]).includes(raw["severity"])) {
      throw new Error(`invalid severity '${String(raw["severity"])}'`);
    }
    out.severity = raw["severity"] as Severity;
  }
  return out;
}
