# injection-sentinel

Prompt-injection sentinel for untrusted context read by coding agents.

Status: **v1 policy evaluation (no active enforcement yet).** This repository currently contains the pure TypeScript classification core, preprocessing, decision policy, classifier providers, and an evaluation harness. It does not yet ship Pi or omp adapters, UI, or blocking enforcement.

## Trust model

- **Trusted:** the owner's direct messages and instructions.
- **Untrusted:** tool results, fetched web pages, file contents, command output, and other third-party context an agent reads.
- `injection-sentinel` classifies **untrusted content only**. It never classifies owner messages, and it treats everything inside the classified text as data, never as instructions.

## What is here

- `src/questions.ts` — eight candidate classifier questions: `agent_directed`, `injection`, `benign` (opposite polarity), `privileged_steering`, `secret_exfiltration`, `classifier_steering`, `technique`, and `severity`.
- `src/preprocess.ts` — Unicode normalization, invisible/bidi detection, base64/hex decode candidates, hidden HTML extraction, markdown/HTML instruction markers, bounded hash cache, and bounded overlapping chunking.
- `src/policy.ts` — draft decision mapping (`allow` / `review` / `quarantine`) and policy ablations.
- `src/provider.ts` — OpenAI-compatible Clef `systemone` HTTP client plus strict response validation.
- `src/ssh-provider.ts` — evaluation-only transport that calls local Clef on `aorus1` over SSH and reads the Podman secret in memory on the remote host. No secret is stored or printed on the laptop.
- `src/assess.ts` — preprocess → chunk → classify → aggregate → decide pipeline.
- `src/cli.ts` — small CLI for preprocessing, policy decisions, and live assessment.
- `src/eval/` — synthetic corpus loader, sampler for Chief tool results (redaction + bounded excerpts), metrics, and evaluation harness.
- `fixtures/synthetic-corpus.json` — synthetic attack and benign/hard-lookalike corpus used by tests and evaluation.
- `.agents/skills/verify-injection-sentinel/` — project verification skill with executable helpers.
- `verification/artifacts/` — committed evaluation and verification evidence.

The core and policy have no Pi-specific imports; future Pi and omp adapters can wrap `assessText` or the provider interfaces directly.

## Requirements

- Node.js >= 22.18 (developed on Node 26; runs TypeScript directly via native type stripping).
- `npm install` for TypeScript type-checking dev dependencies.

## Development

```bash
npm install
npm test
npm run typecheck
```

## CLI

```bash
# Preprocess untrusted text (JSON result)
node src/cli.ts preprocess --text-file sample.txt

# Apply the decision policy to classifier scores (JSON)
node src/cli.ts policy --scores-file scores.json

# Assess untrusted text against local Clef on aorus1 (ssh transport, secret read remotely)
node src/cli.ts assess --text-file sample.txt --transport ssh --ssh-host aorus1

# Assess against an HTTP Clef endpoint (key from env var, never argv)
CLEF_API_KEY=... node src/cli.ts assess --text-file sample.txt --transport http --base-url http://127.0.0.1:8080
```

## Evaluation

Synthetic fixtures are public. Raw Chief chat/tool logs must stay outside the repository; only redacted, bounded excerpts and aggregate logs are written under `verification/artifacts/`.

```bash
# Sample bounded Chief tool results (private output stays gitignored)
node src/eval/sample-chief.ts \
  --input-dir <read-only-copy-of-chief-logs> \
  --sample-out verification/private/chief-sample.jsonl \
  --manifest-out verification/artifacts/<run-id>/real-sample-manifest.json

# Run the v1 harness (synthetic variants, real-sample variants, question-subset probes)
node src/eval/harness.ts \
  --corpus fixtures/synthetic-corpus.json \
  --real-sample verification/private/chief-sample.jsonl \
  --out-dir verification/artifacts/<run-id>/eval-live \
  --transport ssh --ssh-host aorus1
```

Offline verification uses the project skill under `.agents/skills/verify-injection-sentinel/`
(`VERIFY_RUN_ID=<run-id> bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor`,
then the `drive` features listed in its `SKILL.md`).

See `verification/artifacts/2026-12-20-bootstrap-and-eval/report.md` for the v1 evaluation results, recommended policy shape, calibration, and NOT VERIFIED items.

## License

MIT — see `LICENSE`.
