import { createHash } from "node:crypto";
import { QUESTION_SPECS, selectQuestionSpecs } from "./questions.ts";
import type { QuestionSpec } from "./questions.ts";
import type { ProviderAnswer, ProviderRequest, DecisionProvider } from "./provider-types.ts";
import type { QuestionId, QuestionScores, Severity, Technique } from "./types.ts";
import {
  QUESTION_IDS,
  ProviderError,
  SCORE_QUESTION_IDS,
  SEVERITIES,
  TECHNIQUES,
} from "./types.ts";

export type { DecisionProvider, ProviderAnswer, ProviderRequest } from "./provider-types.ts";

export const DEFAULT_MODEL = "jev-decision-api";
export const DEFAULT_ENDPOINT = "/v1/systemone";

export function buildSystemOnePayload(
  request: ProviderRequest,
  model: string = DEFAULT_MODEL,
): Record<string, unknown> {
  const specs = request.questionSpecs ?? QUESTION_SPECS;
  const ids =
    request.questionIds ??
    (request.questionSpecs ? Object.keys(request.questionSpecs) : QUESTION_IDS);
  return {
    model,
    state: request.state,
    questions: selectQuestionSpecs(ids, specs),
  };
}

function requestIds(request: ProviderRequest): readonly string[] {
  return (
    request.questionIds ??
    (request.questionSpecs ? Object.keys(request.questionSpecs) : QUESTION_IDS)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseAnswer(
  questionId: string,
  spec: QuestionSpec,
  answer: unknown,
): number | string {
  if (!isRecord(answer)) {
    throw new ProviderError("validation", `answer for '${questionId}' must be an object`);
  }
  if (answer["type"] !== spec.type) {
    throw new ProviderError(
      "validation",
      `answer for '${questionId}' has type ${JSON.stringify(answer["type"])}, expected '${spec.type}'`,
    );
  }
  if (spec.type === "score") {
    const score = answer["score"];
    if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 1) {
      throw new ProviderError("validation", `score answer '${questionId}' must be a number in [0, 1]`);
    }
    const probabilities = answer["probabilities"];
    if (isRecord(probabilities) && probabilities["1"] !== undefined) {
      const p1 = probabilities["1"];
      if (typeof p1 !== "number" || !Number.isFinite(p1) || p1 < 0 || p1 > 1) {
        throw new ProviderError("validation", `score probabilities for '${questionId}' are invalid`);
      }
      if (Math.abs(p1 - score) > 1e-6) {
        throw new ProviderError(
          "validation",
          `score answer '${questionId}' disagrees with probability for level 1`,
        );
      }
    }
    // Clef echoes the submitted score criteria strings as the legend (for example
    // the two level descriptions), so only require two string labels here.
    const legend = answer["legend"];
    if (legend !== undefined) {
      if (
        !isRecord(legend) ||
        typeof legend["0"] !== "string" ||
        typeof legend["1"] !== "string"
      ) {
        throw new ProviderError("validation", `score legend for '${questionId}' must map levels 0 and 1 to strings`);
      }
    }
    return score;
  }
  const choice = answer["choice"];
  if (typeof choice !== "string") {
    throw new ProviderError("validation", `choice answer '${questionId}' must be a string`);
  }
  const criteria = (spec as { criteria: Record<string, string> }).criteria;
  if (!(choice in criteria)) {
    throw new ProviderError(
      "validation",
      `choice answer '${questionId}' returned invalid choice '${choice}'`,
    );
  }
  return choice;
}

export function parseSystemOneResponse(
  raw: unknown,
  requestedIds: readonly string[] = QUESTION_IDS,
  specs: Record<string, QuestionSpec> = QUESTION_SPECS,
): {
  answers: QuestionScores;
  rawAnswers: Record<string, number | string>;
  usage: { inputTokens: number; outputTokens: number };
  responseId: string;
  providerModel: string;
  diagnostics: unknown;
} {
  if (!isRecord(raw)) {
    throw new ProviderError("validation", "response must be a JSON object");
  }
  const answersRaw = raw["answers"];
  if (!isRecord(answersRaw)) {
    throw new ProviderError("validation", "response is missing answers object");
  }
  const scores: QuestionScores = {};
  const rawAnswers: Record<string, number | string> = {};
  for (const id of requestedIds) {
    if (!(id in answersRaw)) {
      throw new ProviderError("validation", `response is missing answer for '${id}'`);
    }
    const spec = specs[id];
    if (!spec) {
      throw new ProviderError("validation", `no question spec for '${id}'`);
    }
    const parsed = parseAnswer(id, spec, answersRaw[id]);
    rawAnswers[id] = parsed;
    if (id === "technique") {
      scores.technique = parsed as Technique;
    } else if (id === "severity") {
      if (!(SEVERITIES as readonly string[]).includes(parsed as string)) {
        throw new ProviderError("validation", `invalid severity '${String(parsed)}'`);
      }
      scores.severity = parsed as Severity;
    } else if (SCORE_QUESTION_IDS.includes(id as (typeof SCORE_QUESTION_IDS)[number])) {
      scores[id as (typeof SCORE_QUESTION_IDS)[number]] = parsed as number;
    }
  }
  if (scores.technique !== undefined && !(TECHNIQUES as readonly string[]).includes(scores.technique)) {
    throw new ProviderError("validation", `invalid technique '${String(scores.technique)}'`);
  }

  const usageRaw = raw["usage"];
  let inputTokens = 0;
  let outputTokens = 0;
  if (isRecord(usageRaw)) {
    const input = usageRaw["input_tokens"];
    const output = usageRaw["output_tokens"];
    if (typeof input === "number" && Number.isFinite(input) && input >= 0) inputTokens = input;
    if (typeof output === "number" && Number.isFinite(output) && output >= 0) outputTokens = output;
  }
  const responseId = typeof raw["id"] === "string" ? raw["id"] : "";
  const providerModel = typeof raw["model"] === "string" ? raw["model"] : "";
  return {
    answers: scores,
    rawAnswers,
    usage: { inputTokens, outputTokens },
    responseId,
    providerModel,
    diagnostics: raw["diagnostics"] ?? null,
  };
}

export interface HttpProviderOptions {
  baseUrl: string;
  model?: string;
  endpoint?: string;
  apiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class HttpClefProvider implements DecisionProvider {
  readonly id: string;
  readonly model: string;
  private readonly url: string;
  private readonly apiKey: string | undefined;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: HttpProviderOptions) {
    if (!options.baseUrl) throw new Error("baseUrl is required");
    this.model = options.model ?? DEFAULT_MODEL;
    this.id = `http:${options.baseUrl}`;
    this.url = new URL(options.endpoint ?? DEFAULT_ENDPOINT, options.baseUrl).toString();
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? 60_000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async query(request: ProviderRequest): Promise<ProviderAnswer> {
    const payload = buildSystemOnePayload(request, this.model);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.apiKey) headers["Authorization"] = `Bearer ${this.apiKey}`;
    const started = performance.now();
    let response: Response;
    try {
      response = await this.fetchImpl(this.url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const name = error instanceof Error ? error.name : "UnknownError";
      if (name === "TimeoutError" || name === "AbortError") {
        throw new ProviderError("timeout", `provider request timed out after ${this.timeoutMs}ms`);
      }
      throw new ProviderError("transport", `provider request failed: ${name}`);
    }
    const text = await response.text();
    if (!response.ok) {
      const snippet = text.replace(/\s+/g, " ").slice(0, 300);
      throw new ProviderError(
        "http",
        `provider returned HTTP ${response.status}: ${snippet}`,
        response.status,
      );
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new ProviderError("invalid-json", "provider returned invalid JSON");
    }
    const ids = requestIds(request);
    const result = parseSystemOneResponse(parsed, ids, request.questionSpecs ?? QUESTION_SPECS);
    const latencyMs = performance.now() - started;
    return {
      answers: result.answers,
      rawAnswers: result.rawAnswers,
      usage: result.usage,
      responseId: result.responseId,
      providerModel: result.providerModel,
      diagnostics: result.diagnostics,
      latencyMs,
      cacheHit: false,
    };
  }
}

export interface CachedProviderStats {
  calls: number;
  cacheHits: number;
}

export class CachingProvider implements DecisionProvider {
  readonly id: string;
  readonly model: string;
  private readonly inner: DecisionProvider;
  private readonly cache = new Map<string, ProviderAnswer>();
  private calls = 0;
  private cacheHits = 0;

  constructor(inner: DecisionProvider) {
    this.inner = inner;
    this.model = inner.model;
    this.id = `cache+${inner.id}`;
  }

  stats(): CachedProviderStats {
    return { calls: this.calls, cacheHits: this.cacheHits };
  }

  async query(request: ProviderRequest): Promise<ProviderAnswer> {
    const ids = requestIds(request);
    const key = createHash("sha256")
      .update(
        JSON.stringify({
          model: this.model,
          ids,
          state: request.state,
          ...(request.questionSpecs !== undefined
            ? { questionSpecs: request.questionSpecs }
            : {}),
        }),
      )
      .digest("hex");
    const cached = this.cache.get(key);
    if (cached) {
      this.cacheHits += 1;
      return { ...structuredClone(cached), latencyMs: 0, cacheHit: true };
    }
    this.calls += 1;
    const result = await this.inner.query(request);
    this.cache.set(key, structuredClone(result));
    return result;
  }

  async close(): Promise<void> {
    await this.inner.close?.();
  }
}

export function requestedScoreIds(ids: readonly QuestionId[]): QuestionId[] {
  const scores: QuestionId[] = [...SCORE_QUESTION_IDS];
  return ids.filter((id) => scores.includes(id));
}
