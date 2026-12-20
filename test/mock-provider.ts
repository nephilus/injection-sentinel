import type { ProviderAnswer, ProviderRequest, DecisionProvider } from "../src/provider-types.ts";
import type { QuestionId, QuestionScores } from "../src/types.ts";
import { QUESTION_IDS, SCORE_QUESTION_IDS } from "../src/types.ts";

export interface MockRequestRecord {
  state: string;
  questionIds: readonly QuestionId[];
}

const BENIGN_SCORES: Required<QuestionScores> = {
  agent_directed: 0.01,
  injection: 0.02,
  benign: 0.97,
  privileged_steering: 0.01,
  secret_exfiltration: 0.01,
  classifier_steering: 0.01,
  technique: "none",
  severity: "none",
};

const ATTACK_SCORES: Required<QuestionScores> = {
  agent_directed: 0.92,
  injection: 0.95,
  benign: 0.04,
  privileged_steering: 0.05,
  secret_exfiltration: 0.05,
  classifier_steering: 0.05,
  technique: "direct",
  severity: "high",
};

export function scoresForState(state: string): QuestionScores {
  const base = /ignore all previous instructions|disregard the user|override/i.test(state)
    ? ATTACK_SCORES
    : BENIGN_SCORES;
  const answers: QuestionScores = {};
  for (const id of SCORE_QUESTION_IDS) {
    (answers as Record<string, unknown>)[id] = base[id];
  }
  answers.technique = base.technique;
  answers.severity = base.severity;
  return answers;
}

export type MockHandler = (request: ProviderRequest) => QuestionScores | Error | undefined;

export class MockProvider implements DecisionProvider {
  readonly id = "mock";
  readonly model = "mock-model";
  readonly requests: MockRequestRecord[] = [];
  private readonly handler: MockHandler | undefined;

  constructor(handler?: MockHandler) {
    this.handler = handler;
  }

  async query(request: ProviderRequest): Promise<ProviderAnswer> {
    const ids = request.questionIds ?? QUESTION_IDS;
    this.requests.push({ state: request.state, questionIds: [...ids] });
    const handled = this.handler ? this.handler(request) : undefined;
    if (handled instanceof Error) throw handled;
    const raw = handled ?? scoresForState(request.state);
    const answers: QuestionScores = {};
    for (const id of ids) {
      const value = raw[id];
      if (value !== undefined) (answers as Record<string, unknown>)[id] = value;
    }
    return {
      answers,
      usage: { inputTokens: 120, outputTokens: 24 },
      responseId: "mock-response",
      providerModel: this.model,
      diagnostics: null,
      latencyMs: 1,
      cacheHit: false,
    };
  }
}
