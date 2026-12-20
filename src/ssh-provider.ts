import { spawn } from "node:child_process";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import {
  DEFAULT_MODEL,
  buildSystemOnePayload,
  parseSystemOneResponse,
} from "./provider.ts";
import type { DecisionProvider, ProviderAnswer, ProviderRequest } from "./provider-types.ts";
import { QUESTION_SPECS } from "./questions.ts";
import type { QuestionSpec } from "./questions.ts";
import { QUESTION_IDS, ProviderError } from "./types.ts";

const REMOTE_SCRIPT = `import json, subprocess, sys, time, urllib.request, urllib.error

def load_key():
    raw = subprocess.check_output(
        ["podman", "secret", "inspect", "--showsecret", "goalie-openjev-api-key"],
        text=True,
    )
    parsed = json.loads(raw)
    item = parsed[0] if isinstance(parsed, list) else parsed
    key = item.get("SecretData") or item.get("Spec", {}).get("Data") or ""
    return key

try:
    key = load_key()
except Exception as exc:
    print(json.dumps({"status": 0, "error": "secret-load-failed: " + type(exc).__name__}), flush=True)
    sys.exit(2)
if not key:
    print(json.dumps({"status": 0, "error": "secret-empty"}), flush=True)
    sys.exit(2)

url = "http://127.0.0.1:8080/v1/systemone"
for raw_line in sys.stdin:
    raw_line = raw_line.strip()
    if not raw_line:
        continue
    t0 = time.monotonic()
    try:
        req = urllib.request.Request(
            url,
            data=raw_line.encode("utf-8"),
            method="POST",
            headers={"Content-Type": "application/json", "Authorization": "Bearer " + key},
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                status = resp.status
                body = resp.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as exc:
            status = exc.code
            body = exc.read().decode("utf-8", "replace")
        out = {"status": status, "body": body, "elapsed_ms": round((time.monotonic() - t0) * 1000, 2)}
    except Exception as exc:
        out = {"status": 0, "error": type(exc).__name__ + ": " + str(exc)[:200]}
    print(json.dumps(out), flush=True)
`;

// ssh joins argv with spaces and lets the remote shell parse the result, so the
// python -c program must be double-quoted. Base64 contains no shell metacharacters.
const WRAPPER = `"import base64;exec(base64.b64decode('${Buffer.from(REMOTE_SCRIPT, "utf8").toString("base64")}').decode())"`;

export interface SshProviderOptions {
  host?: string;
  model?: string;
  timeoutMs?: number;
}

interface PendingRequest {
  requestId: number;
  ids: readonly string[];
  specs: Record<string, QuestionSpec> | undefined;
  started: number;
  resolve: (answer: ProviderAnswer) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

export class SshClefProvider implements DecisionProvider {
  readonly id: string;
  readonly model: string;
  private readonly child: ChildProcessWithoutNullStreams;
  private readonly timeoutMs: number;
  private readonly pending: PendingRequest[] = [];
  private nextRequestId = 1;
  private dead = false;
  private closing = false;
  private stderrTail = "";
  private readonly exitPromise: Promise<void>;

  constructor(options: SshProviderOptions = {}) {
    const host = options.host ?? "aorus1";
    this.model = options.model ?? DEFAULT_MODEL;
    this.id = `ssh:${host}`;
    this.timeoutMs = options.timeoutMs ?? 75_000;
    const args = [
      "-T",
      "-o",
      "BatchMode=yes",
      "-o",
      "ConnectTimeout=10",
      "-o",
      "ServerAliveInterval=15",
      "-o",
      "ServerAliveCountMax=3",
      host,
      "python3",
      "-c",
      WRAPPER,
    ];
    this.child = spawn("ssh", args, { stdio: ["pipe", "pipe", "pipe"] });
    this.exitPromise = new Promise<void>((resolve) => {
      this.child.once("close", () => {
        if (!this.dead) {
          const detail = this.stderrTail.trim().replace(/\s+/g, " ").slice(0, 200);
          this.failAll(
            new ProviderError(
              "transport",
              `ssh transport closed${detail ? `: ${detail}` : ""}`,
            ),
          );
        }
        resolve();
      });
    });
    this.child.on("error", (error) => {
      this.failAll(new ProviderError("transport", `ssh spawn failed: ${error.message}`));
    });
    this.child.stdin.on("error", (error) => {
      this.failAll(new ProviderError("transport", `ssh stdin failed: ${error.message}`));
    });
    this.child.stderr.on("data", (chunk: Buffer) => {
      this.stderrTail = (this.stderrTail + chunk.toString("utf8")).slice(-2000);
    });
    const lines = createInterface({ input: this.child.stdout, crlfDelay: Infinity });
    lines.on("line", (line) => this.handleLine(line));
  }

  private failAll(error: Error): void {
    if (this.dead) return;
    this.dead = true;
    while (this.pending.length > 0) {
      const pending = this.pending.shift()!;
      clearTimeout(pending.timer);
      pending.reject(error);
    }
  }

  private handleLine(line: string): void {
    const pending = this.pending.shift();
    if (!pending) return;
    clearTimeout(pending.timer);
    let envelope: unknown;
    try {
      envelope = JSON.parse(line);
    } catch {
      this.failAll(new ProviderError("invalid-json", "ssh transport returned non-JSON output"));
      pending.reject(new ProviderError("invalid-json", "ssh transport returned non-JSON output"));
      return;
    }
    if (typeof envelope !== "object" || envelope === null) {
      const err = new ProviderError("validation", "ssh transport returned invalid envelope");
      pending.reject(err);
      return;
    }
    const env = envelope as Record<string, unknown>;
    const status = typeof env["status"] === "number" ? env["status"] : 0;
    if (status !== 200) {
      const bodyText =
        typeof env["body"] === "string"
          ? env["body"]
          : typeof env["error"] === "string"
            ? env["error"]
            : "unknown error";
      const snippet = bodyText.replace(/\s+/g, " ").slice(0, 300);
      const kind = status > 0 ? "http" : "transport";
      pending.reject(
        new ProviderError(
          kind,
          `provider returned HTTP ${status}: ${snippet}`,
          status > 0 ? status : undefined,
        ),
      );
      return;
    }
    const bodyText = typeof env["body"] === "string" ? env["body"] : "";
    let raw: unknown;
    try {
      raw = JSON.parse(bodyText);
    } catch {
      pending.reject(new ProviderError("invalid-json", "provider returned invalid JSON"));
      return;
    }
    try {
      const parsed = parseSystemOneResponse(raw, pending.ids, pending.specs ?? QUESTION_SPECS);
      pending.resolve({
        answers: parsed.answers,
        rawAnswers: parsed.rawAnswers,
        usage: parsed.usage,
        responseId: parsed.responseId,
        providerModel: parsed.providerModel,
        diagnostics: parsed.diagnostics,
        latencyMs: performance.now() - pending.started,
        cacheHit: false,
      });
    } catch (error) {
      pending.reject(
        error instanceof Error ? error : new ProviderError("validation", "invalid provider response"),
      );
    }
  }

  query(request: ProviderRequest): Promise<ProviderAnswer> {
    if (this.dead) {
      return Promise.reject(new ProviderError("transport", "ssh provider is not running"));
    }
    if (this.closing) {
      return Promise.reject(new ProviderError("transport", "ssh provider is closing"));
    }
    const ids =
      request.questionIds ??
      (request.questionSpecs ? Object.keys(request.questionSpecs) : QUESTION_IDS);
    const payload = JSON.stringify(buildSystemOnePayload(request, this.model));
    return new Promise<ProviderAnswer>((resolve, reject) => {
      const requestId = this.nextRequestId++;
      const timer = setTimeout(() => {
        this.failAll(new ProviderError("timeout", `ssh request timed out after ${this.timeoutMs}ms`));
        this.child.kill();
      }, this.timeoutMs);
      this.pending.push({
        requestId,
        ids,
        specs: request.questionSpecs,
        started: performance.now(),
        resolve,
        reject,
        timer,
      });
      try {
        this.child.stdin.write(`${payload}\n`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const pendingIndex = this.pending.findIndex((item) => item.requestId === requestId);
        if (pendingIndex >= 0) {
          const [failed] = this.pending.splice(pendingIndex, 1);
          if (failed) {
            clearTimeout(failed.timer);
            failed.reject(new ProviderError("transport", `ssh stdin write failed: ${message}`));
          }
        }
      }
    });
  }

  async close(): Promise<void> {
    if (this.closing) {
      await this.exitPromise;
      return;
    }
    this.closing = true;
    if (!this.dead) {
      this.child.stdin.end();
      const killTimer = setTimeout(() => {
        if (!this.child.killed) this.child.kill();
      }, 1000);
      await this.exitPromise;
      clearTimeout(killTimer);
    } else {
      await this.exitPromise;
    }
  }
}
