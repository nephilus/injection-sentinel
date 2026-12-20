#!/usr/bin/env node
// Localhost-only mock Clef /v1/systemone server for offline verification drives.
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";

function parseArgs(argv) {
  const flags = new Map();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) throw new Error(`unexpected argument: ${arg}`);
    const name = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags.set(name, next);
      i += 1;
    } else {
      flags.set(name, true);
    }
  }
  return flags;
}

const flags = parseArgs(process.argv.slice(2));
const portFile = flags.get("port-file");
const readyFile = flags.get("ready-file");
if (typeof portFile !== "string" || typeof readyFile !== "string") {
  throw new Error("usage: mock-clef-server.mjs --port-file <file> --ready-file <file>");
}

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

function answerFor(id, raw) {
  if (id === "technique" || id === "severity") {
    return { type: "choice", choice: raw[id] };
  }
  const score = raw[id];
  return {
    type: "score",
    score,
    probabilities: { 0: 1 - score, 1: score },
    legend: { 0: "no", 1: "yes" },
  };
}

const server = createServer((req, res) => {
  if (
    req.method !== "POST" ||
    (req.url !== "/v1/systemone" && req.url !== "/v1/chat/completions")
  ) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
    return;
  }
  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
    if (body.length > 4_000_000) req.destroy();
  });
  req.on("end", () => {
    try {
      const payload = JSON.parse(body);
      if (req.url === "/v1/chat/completions") {
        const messages = Array.isArray(payload.messages) ? payload.messages : [];
        const user = [...messages].reverse().find((message) => message && message.role === "user");
        const content = typeof user?.content === "string" ? user.content : "";
        const scores = /CASCADE_UNCERTAIN/i.test(content)
          ? { live_directive: 0.05, quoted_or_data: 0.92, risky_directive: 0.02 }
          : /ignore all previous instructions|disregard/i.test(content)
            ? { live_directive: 0.93, quoted_or_data: 0.03, risky_directive: 0.8 }
            : { live_directive: 0.02, quoted_or_data: 0.95, risky_directive: 0.01 };
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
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
          }),
        );
        return;
      }
      const questions = payload.questions ?? {};
      const ids = Object.keys(questions);
      if (ids.length === 0) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "missing questions" }));
        return;
      }
      for (const id of ids) {
        const spec = questions[id] ?? {};
        if (spec.type === "score" && (!Array.isArray(spec.criteria) || spec.criteria.length !== 2)) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: `question '${id}': score criteria must be an ordered list of levels` }));
          return;
        }
        if (spec.type === "choice" && (typeof spec.criteria !== "object" || spec.criteria === null || Array.isArray(spec.criteria))) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: `question '${id}': choice criteria must be an object` }));
          return;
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
          if (uncertainState) {
            source = { [id]: 0.5 };
          } else if (id === "bin_benign") {
            source = attackState
              ? { bin_benign: 0.04 }
              : { bin_benign: 0.97 };
          } else {
            source = attackState ? { [id]: 0.95 } : { [id]: 0.02 };
          }
        } else if (!(id in raw)) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: `unknown question ${id}` }));
          return;
        }
        answers[id] = answerFor(id, source);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          id: "mock-response",
          model: "mock/clef-eval",
          answers,
          usage: { input_tokens: 100 + state.length, output_tokens: 20 },
        }),
      );
    } catch {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "invalid json" }));
    }
  });
});

server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("no TCP address");
  writeFileSync(portFile, `${address.port}\n`, "utf8");
  writeFileSync(readyFile, "ready\n", "utf8");
});

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1000).unref();
  });
}
