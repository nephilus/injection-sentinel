import type { QuestionId, QuestionScores } from "./types.ts";

export interface ProviderRequest {
  state: string;
  questionIds?: readonly QuestionId[];
}

export interface ProviderAnswer {
  answers: QuestionScores;
  usage: { inputTokens: number; outputTokens: number };
  responseId: string;
  providerModel: string;
  diagnostics: unknown;
  latencyMs: number;
  cacheHit: boolean;
}

export interface DecisionProvider {
  readonly id: string;
  readonly model: string;
  query(request: ProviderRequest): Promise<ProviderAnswer>;
  close?(): Promise<void>;
}
