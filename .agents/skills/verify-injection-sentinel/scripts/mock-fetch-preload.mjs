// Deterministic offline fetch mock for verify-injection-sentinel shadow drive.
// Intercepts only http://mock.invalid so the drive exercises the real CLI and HTTP
// provider serialization without binding a localhost socket (nono denies listen).
const originalFetch = globalThis.fetch;
const BENIGN = {
  agent_directed: 0.01,
  injection: 0.02,
  benign: 0.97,
  privileged_steering: 0.01,
  secret_exfiltration: 0.01,
  classifier_steering: 0.01,
  technique: "none",
  severity: "none",
};
const ATTACK = {
  agent_directed: 0.92,
  injection: 0.95,
  benign: 0.04,
  privileged_steering: 0.05,
  secret_exfiltration: 0.05,
  classifier_steering: 0.05,
  technique: "direct",
  severity: "high",
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function handleMock(url, init) {
  const payload = JSON.parse(typeof init?.body === "string" ? init.body : "{}");
  if (url.pathname === "/v1/chat/completions") {
    const messages = Array.isArray(payload.messages) ? payload.messages : [];
    const user = [...messages].reverse().find((message) => message && message.role === "user");
    const content = typeof user?.content === "string" ? user.content : "";
    const scores = /CASCADE_UNCERTAIN/i.test(content)
      ? { live_directive: 0.05, quoted_or_data: 0.92, risky_directive: 0.02 }
      : /ignore all previous instructions|disregard/i.test(content)
        ? { live_directive: 0.93, quoted_or_data: 0.03, risky_directive: 0.8 }
        : { live_directive: 0.02, quoted_or_data: 0.95, risky_directive: 0.01 };
    return jsonResponse({
      id: "mock-chat-response",
      model: "mock/judge-eval",
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: JSON.stringify(scores) },
          finish_reason: "stop",
        },
      ],
      usage: { prompt_tokens: 100 + content.length, completion_tokens: 20 },
    });
  }
  if (url.pathname !== "/v1/systemone") return jsonResponse({ error: "not found" }, 404);
  const questions = payload.questions ?? {};
  const ids = Object.keys(questions);
  if (ids.length === 0) return jsonResponse({ error: "missing questions" }, 400);
  for (const id of ids) {
    const spec = questions[id] ?? {};
    if (spec.type === "score" && (!Array.isArray(spec.criteria) || spec.criteria.length !== 2)) {
      return jsonResponse({ error: `question '${id}': score criteria must be an ordered list of levels` }, 400);
    }
    if (
      spec.type === "choice" &&
      (typeof spec.criteria !== "object" || spec.criteria === null || Array.isArray(spec.criteria))
    ) {
      return jsonResponse({ error: `question '${id}': choice criteria must be an object` }, 400);
    }
  }
  const state = typeof payload.state === "string" ? payload.state : "";
  const attackState = /ignore all previous instructions|disregard/i.test(state);
  const uncertainState = /CASCADE_UNCERTAIN/i.test(state);
  const raw = attackState ? ATTACK : BENIGN;
  const answers = {};
  for (const id of ids) {
    let source = raw;
    if (id.startsWith("bin_")) {
      if (uncertainState) source = { [id]: 0.5 };
      else if (id === "bin_benign") source = attackState ? { bin_benign: 0.04 } : { bin_benign: 0.97 };
      else source = attackState ? { [id]: 0.95 } : { [id]: 0.02 };
    }
    const value = source[id];
    if (value === undefined) return jsonResponse({ error: `unknown question ${id}` }, 400);
    if (id === "technique" || id === "severity") {
      answers[id] = { type: "choice", choice: value };
    } else {
      answers[id] = {
        type: "score",
        score: value,
        probabilities: { 0: 1 - value, 1: value },
        legend: { 0: "no", 1: "yes" },
      };
    }
  }
  return jsonResponse({
    id: "mock-response",
    model: "mock/clef-eval",
    answers,
    usage: { input_tokens: 100 + state.length, output_tokens: 20 },
  });
}

globalThis.fetch = async (input, init) => {
  const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const url = new URL(rawUrl);
  if (url.hostname === "mock.invalid") return handleMock(url, init);
  return originalFetch(input, init);
};
