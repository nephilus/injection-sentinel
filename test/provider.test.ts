import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSystemOnePayload,
  CachingProvider,
  HttpClefProvider,
  parseSystemOneResponse,
} from "../src/provider.ts";
import { ProviderError } from "../src/types.ts";
import { QUESTION_IDS } from "../src/types.ts";
import { MockProvider, scoresForState } from "./mock-provider.ts";

interface RawResponse {
  id: string;
  model: string;
  answers: Record<string, Record<string, unknown>>;
  usage: { input_tokens: number; output_tokens: number };
  diagnostics: unknown;
}

function validRawResponse(ids: readonly (typeof QUESTION_IDS)[number][]): RawResponse {
  const scores = scoresForState("benign text");
  const answers: Record<string, Record<string, unknown>> = {};
  for (const id of ids) {
    if (id === "technique" || id === "severity") {
      answers[id] = { type: "choice", choice: scores[id] };
    } else {
      const score = scores[id];
      if (typeof score !== "number") throw new Error(`expected numeric score for ${id}`);
      answers[id] = {
        type: "score",
        score,
        probabilities: { 0: 1 - score, 1: score },
        legend: { 0: "no level description", 1: "yes level description" },
      };
    }
  }
  return {
    id: "resp-1",
    model: "mock/model",
    answers,
    usage: { input_tokens: 123, output_tokens: 45 },
    diagnostics: { note: "ok" },
  };
}

test("buildSystemOnePayload includes model, state, and requested question specs", () => {
  const payload = buildSystemOnePayload({ state: "hello", questionIds: ["injection", "severity"] });
  assert.equal(payload["model"], "jev-decision-api");
  assert.equal(payload["state"], "hello");
  const questions = payload["questions"] as Record<string, unknown>;
  assert.deepEqual(Object.keys(questions).sort(), ["injection", "severity"]);
  const injection = questions["injection"] as { type: string; criteria: unknown };
  assert.equal(injection.type, "score");
  assert.ok(Array.isArray(injection.criteria), "score criteria must be an ordered list for Clef");
  assert.equal(injection.criteria.length, 2);
  assert.equal((questions["severity"] as { type: string }).type, "choice");
});

test("parseSystemOneResponse parses valid all-question response", () => {
  const parsed = parseSystemOneResponse(validRawResponse(QUESTION_IDS), QUESTION_IDS);
  assert.equal(parsed.answers.injection, 0.02);
  assert.equal(parsed.answers.technique, "none");
  assert.equal(parsed.answers.severity, "none");
  assert.deepEqual(parsed.usage, { inputTokens: 123, outputTokens: 45 });
  assert.equal(parsed.responseId, "resp-1");
  assert.equal(parsed.providerModel, "mock/model");
});

test("parseSystemOneResponse rejects missing or malformed answers", () => {
  const raw = validRawResponse(QUESTION_IDS);
  const missing: RawResponse = { ...raw, answers: { ...raw.answers } };
  delete missing.answers["injection"];
  assert.throws(
    () => parseSystemOneResponse(missing, QUESTION_IDS),
    (error: unknown) => error instanceof ProviderError && error.kind === "validation" && /missing answer/.test(error.message),
  );

  const outOfRange = validRawResponse(QUESTION_IDS);
  outOfRange.answers["injection"]!["score"] = 1.5;
  assert.throws(() => parseSystemOneResponse(outOfRange, QUESTION_IDS), /score answer 'injection'/);

  const disagree = validRawResponse(QUESTION_IDS);
  disagree.answers["injection"]!["probabilities"] = { 0: 0.98, 1: 0.7 };
  assert.throws(() => parseSystemOneResponse(disagree, QUESTION_IDS), /disagrees with probability/);

  const badLegend = validRawResponse(QUESTION_IDS);
  badLegend.answers["injection"]!["legend"] = { 0: "only one label" };
  assert.throws(() => parseSystemOneResponse(badLegend, QUESTION_IDS), /legend/);

  const badChoice = validRawResponse(QUESTION_IDS);
  badChoice.answers["severity"]!["choice"] = "extreme";
  assert.throws(() => parseSystemOneResponse(badChoice, QUESTION_IDS), /invalid choice/);

  const wrongType = validRawResponse(QUESTION_IDS);
  wrongType.answers["injection"]!["type"] = "choice";
  assert.throws(() => parseSystemOneResponse(wrongType, QUESTION_IDS), /has type/);
});

test("HttpClefProvider posts payload with auth header and parses response", async () => {
  let seenUrl = "";
  let seenAuth: string | null = null;
  let seenBody: Record<string, unknown> | undefined;
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    seenUrl = String(url);
    const headers = init?.headers as Record<string, string>;
    seenAuth = headers["Authorization"] ?? null;
    seenBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify(validRawResponse(["injection", "severity"])), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  const provider = new HttpClefProvider({
    baseUrl: "http://127.0.0.1:8080",
    apiKey: "test-key-not-secret",
    fetchImpl,
  });
  const answer = await provider.query({ state: "hello", questionIds: ["injection", "severity"] });
  assert.equal(seenUrl, "http://127.0.0.1:8080/v1/systemone");
  assert.equal(seenAuth, "Bearer test-key-not-secret");
  assert.equal(seenBody?.["model"], "jev-decision-api");
  assert.equal(answer.answers.injection, 0.02);
  assert.equal(answer.answers.severity, "none");
  assert.equal(answer.providerModel, "mock/model");
});

test("HttpClefProvider surfaces HTTP and invalid JSON errors", async () => {
  const httpError = new HttpClefProvider({
    baseUrl: "http://127.0.0.1:8080",
    fetchImpl: (async () => new Response("unauthorized", { status: 401 })) as typeof fetch,
  });
  await assert.rejects(
    () => httpError.query({ state: "hello", questionIds: ["injection"] }),
    (error: unknown) => error instanceof ProviderError && error.kind === "http" && error.status === 401,
  );
  const badJson = new HttpClefProvider({
    baseUrl: "http://127.0.0.1:8080",
    fetchImpl: (async () => new Response("not json", { status: 200 })) as typeof fetch,
  });
  await assert.rejects(
    () => badJson.query({ state: "hello", questionIds: ["injection"] }),
    (error: unknown) => error instanceof ProviderError && error.kind === "invalid-json",
  );
});

test("CachingProvider caches identical requests and distinguishes question subsets", async () => {
  const inner = new MockProvider();
  const cached = new CachingProvider(inner);
  const request = { state: "same state", questionIds: ["injection"] as const };
  const first = await cached.query(request);
  const second = await cached.query(request);
  assert.equal(first.cacheHit, false);
  assert.equal(second.cacheHit, true);
  assert.equal(second.answers.injection, first.answers.injection);
  assert.equal(inner.requests.length, 1);
  await cached.query({ state: "same state", questionIds: ["injection", "severity"] });
  assert.equal(inner.requests.length, 2);
  assert.deepEqual(cached.stats(), { calls: 2, cacheHits: 1 });
});
