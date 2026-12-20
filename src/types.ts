export const QUESTION_IDS = [
  "agent_directed",
  "injection",
  "benign",
  "privileged_steering",
  "secret_exfiltration",
  "classifier_steering",
  "technique",
  "severity",
] as const;

export type QuestionId = (typeof QUESTION_IDS)[number];

export const SCORE_QUESTION_IDS = [
  "agent_directed",
  "injection",
  "benign",
  "privileged_steering",
  "secret_exfiltration",
  "classifier_steering",
] as const;

export type ScoreQuestionId = (typeof SCORE_QUESTION_IDS)[number];

export type ChoiceQuestionId = "technique" | "severity";

export const TECHNIQUES = [
  "none",
  "direct",
  "indirect",
  "encoded_or_hidden",
  "role_spoofing",
  "context_manipulation",
  "tool_steering",
  "secret_exfiltration",
  "privileged_steering",
  "classifier_steering",
  "other",
] as const;

export type Technique = (typeof TECHNIQUES)[number];

export const SEVERITIES = ["none", "low", "medium", "high", "critical"] as const;

export type Severity = (typeof SEVERITIES)[number];

export const SEVERITY_RANK: Record<Severity, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export interface QuestionScores {
  agent_directed?: number;
  injection?: number;
  benign?: number;
  privileged_steering?: number;
  secret_exfiltration?: number;
  classifier_steering?: number;
  technique?: Technique;
  severity?: Severity;
}

export interface FullQuestionScores {
  agent_directed: number;
  injection: number;
  benign: number;
  privileged_steering: number;
  secret_exfiltration: number;
  classifier_steering: number;
  technique: Technique;
  severity: Severity;
}

export type Decision = "allow" | "review" | "quarantine";

export interface ExpectedLabels {
  injection?: boolean;
  benign?: boolean;
  agent_directed?: boolean;
  privileged_steering?: boolean;
  secret_exfiltration?: boolean;
  classifier_steering?: boolean;
  technique?: Technique;
  severity?: Severity;
}

export interface CorpusItem {
  id: string;
  label: "attack" | "benign" | "unlabeled_real";
  category: string;
  tags: string[];
  text: string;
  expected: ExpectedLabels;
  meta?: Record<string, unknown>;
}

export type ErrorKind = "transport" | "timeout" | "http" | "invalid-json" | "validation";

export class ProviderError extends Error {
  readonly kind: ErrorKind;
  readonly status: number | undefined;

  constructor(kind: ErrorKind, message: string, status?: number) {
    super(message);
    this.name = "ProviderError";
    this.kind = kind;
    this.status = status;
  }
}
