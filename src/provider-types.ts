import type { QuestionScores } from "./types.ts";
import type { QuestionSpec } from "./questions.ts";

export interface ProviderRequest {
  state: string;
  questionIds?: readonly string[];
  // Optional protocol-specific question definitions. When present, the provider
  // sends exactly these specs instead of the default QUESTION_SPECS entries.
  questionSpecs?: Record<string, QuestionSpec>;
}

export interface ProviderAnswer {
  answers: QuestionScores;
  rawAnswers?: Record<string, number | string>;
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
