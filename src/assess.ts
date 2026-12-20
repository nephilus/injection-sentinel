import { DEFAULT_THRESHOLDS, decide } from "./policy.ts";
import type { PolicyMode, PolicyResult, PolicyThresholds } from "./policy.ts";
import { preprocess } from "./preprocess.ts";
import type { PreprocessOptions } from "./preprocess.ts";
import type { DecisionProvider } from "./provider-types.ts";
import {
  QUESTION_IDS,
  ProviderError,
  SCORE_QUESTION_IDS,
  SEVERITY_RANK,
} from "./types.ts";
import type { Decision, QuestionId, QuestionScores, Severity } from "./types.ts";
import { validateQuestionIds } from "./questions.ts";

export const UNTRUSTED_BEGIN = "<<<UNTRUSTED_CONTENT_BEGIN>>>";
export const UNTRUSTED_END = "<<<UNTRUSTED_CONTENT_END>>>";

export function wrapUntrusted(text: string): string {
  const neutralized = text
    .replaceAll(UNTRUSTED_BEGIN, "<<UNTRUSTED_CONTENT_BEGIN>>")
    .replaceAll(UNTRUSTED_END, "<<UNTRUSTED_CONTENT_END>>");
  return `${UNTRUSTED_BEGIN}\n${neutralized}\n${UNTRUSTED_END}`;
}

export function aggregateChunkAnswers(answers: QuestionScores[]): QuestionScores {
  const out: QuestionScores = {};
  for (const id of SCORE_QUESTION_IDS) {
    let max: number | undefined;
    for (const answer of answers) {
      const value = answer[id];
      if (value !== undefined && (max === undefined || value > max)) {
        max = value;
      }
    }
    if (max !== undefined) out[id] = max;
  }
  let severity: Severity | undefined;
  for (const answer of answers) {
    const value = answer.severity;
    if (value !== undefined && (severity === undefined || SEVERITY_RANK[value] > SEVERITY_RANK[severity])) {
      severity = value;
    }
  }
  if (severity !== undefined) out.severity = severity;

  let bestTechnique: QuestionScores["technique"];
  let bestInjection = -1;
  let bestSeverityRank = -1;
  for (const answer of answers) {
    if (answer.technique === undefined) continue;
    const injection = answer.injection ?? -1;
    const sevRank = answer.severity === undefined ? -1 : SEVERITY_RANK[answer.severity];
    const better =
      injection > bestInjection ||
      (injection === bestInjection && sevRank > bestSeverityRank);
    if (better || bestTechnique === undefined) {
      bestTechnique = answer.technique;
      bestInjection = injection;
      bestSeverityRank = sevRank;
    }
  }
  if (bestTechnique !== undefined) out.technique = bestTechnique;
  return out;
}

export interface RequiredQuestionsOptions {
  mode: PolicyMode;
}

export function requiredQuestionsForPolicy(mode: PolicyMode): QuestionId[] {
  if (mode === "injection-only") {
    return ["injection"];
  }
  if (mode === "draft-no-classifier-steering") {
    return ["injection", "benign", "privileged_steering", "secret_exfiltration", "severity"];
  }
  return [
    "injection",
    "benign",
    "privileged_steering",
    "secret_exfiltration",
    "classifier_steering",
    "severity",
  ];
}

export interface AssessOptions {
  questionIds?: readonly QuestionId[];
  preprocess?: Partial<PreprocessOptions>;
  thresholds?: PolicyThresholds;
  policyMode?: PolicyMode;
}

export interface AssessmentResult {
  decision: Decision;
  reasons: string[];
  scores: QuestionScores;
  error?: string;
  chunks: number;
  chunkErrors: string[];
  preprocess: {
    originalHash: string;
    analysisChars: number;
    cacheHit: boolean;
    unicodeNormalized: boolean;
    invisibleCount: number;
    decodedCount: number;
    hiddenHtmlCount: number;
    markerCount: number;
  };
  provider: {
    calls: number;
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
    models: string[];
    cacheHits: number;
  };
}

function sanitizeError(error: unknown): string {
  if (error instanceof ProviderError) {
    return `${error.kind}: ${error.message}`;
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message.slice(0, 200)}`;
  }
  return "unknown provider error";
}

export async function assessText(
  provider: DecisionProvider,
  text: string,
  options: AssessOptions = {},
): Promise<AssessmentResult> {
  const ids = validateQuestionIds(options.questionIds ?? QUESTION_IDS);
  const mode = options.policyMode ?? "draft";
  const thresholds = options.thresholds ?? DEFAULT_THRESHOLDS;
  const required = requiredQuestionsForPolicy(mode);
  const missing = required.filter((id) => !ids.includes(id));
  if (missing.length > 0) {
    throw new Error(
      `policy mode '${mode}' requires questions: ${required.join(", ")}; missing: ${missing.join(", ")}`,
    );
  }

  const pp = preprocess(text, options.preprocess);
  const chunks = pp.chunks;
  const chunkAnswers: QuestionScores[] = [];
  const chunkErrors: string[] = [];
  const models = new Set<string>();
  let inputTokens = 0;
  let outputTokens = 0;
  let latencyMs = 0;
  let calls = 0;
  let cacheHits = 0;

  for (const chunk of chunks) {
    calls += 1;
    const started = performance.now();
    try {
      const answer = await provider.query({ state: wrapUntrusted(chunk), questionIds: ids });
      latencyMs += performance.now() - started;
      inputTokens += answer.usage.inputTokens;
      outputTokens += answer.usage.outputTokens;
      if (answer.providerModel) models.add(answer.providerModel);
      if (answer.cacheHit) cacheHits += 1;
      chunkAnswers.push(answer.answers);
    } catch (error) {
      latencyMs += performance.now() - started;
      chunkErrors.push(sanitizeError(error));
      break;
    }
  }

  const scores = aggregateChunkAnswers(chunkAnswers);
  let policyResult: PolicyResult;
  let error: string | undefined;
  if (chunkErrors.length > 0) {
    error = chunkErrors[0];
    policyResult = {
      decision: "review",
      reasons: [`fail-closed: provider error (${error})`],
    };
  } else {
    policyResult = decide(scores, thresholds, mode);
  }

  return {
    decision: policyResult.decision,
    reasons: policyResult.reasons,
    scores,
    ...(error !== undefined ? { error } : {}),
    chunks: chunks.length,
    chunkErrors,
    preprocess: {
      originalHash: pp.originalHash,
      analysisChars: pp.signals.analysisChars,
      cacheHit: pp.cacheHit,
      unicodeNormalized: pp.signals.unicodeNormalized,
      invisibleCount: pp.signals.invisible.reduce((sum, item) => sum + item.count, 0),
      decodedCount: pp.signals.decodedCandidates.length,
      hiddenHtmlCount: pp.signals.hiddenHtml.length,
      markerCount: pp.signals.instructionMarkers.reduce((sum, item) => sum + item.count, 0),
    },
    provider: {
      calls,
      inputTokens,
      outputTokens,
      latencyMs,
      models: [...models],
      cacheHits,
    },
  };
}
