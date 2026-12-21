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
- `src/cli.ts` — small CLI for preprocessing, policy decisions, live assessment, and advisory shadow runs.
- `src/shadow.ts` — opt-in advisory shadow mode: recorded tool-result ingest, run-8 candidate defaults, budget caps, idempotent JSONL log append, and gate report arithmetic.
- `src/eval/shadow-report.ts` — standalone shadow gate report CLI.
- `src/eval/` — synthetic corpus loader, sampler for Chief tool results (redaction + bounded excerpts), metrics, and evaluation harness.
- `fixtures/synthetic-corpus.json` — synthetic attack and benign/hard-lookalike corpus used by tests and evaluation.
- `fixtures/benchmark-corpus.json` — authored public held-out benchmark used for initial policy iteration: 124 items (60 attacks across 9 categories, 64 benign items across 9 categories including 10 hard lookalikes). No private logs, secrets, credentials, or personal data; URLs use RFC 2606 example domains.
- `fixtures/benchmark-corpus-v2.json` — frozen fresh authored public held-out benchmark: 216 items (108 attacks across 9 categories, 108 benign items across 9 categories, 12 each, including 12 hard lookalikes). Frozen before candidate selection; see `verification/artifacts/20261220-hillclimb-tool-steering-v1/heldout-freeze.json`.
- `fixtures/benchmark-corpus-v3.json` — frozen fresh authored public held-out benchmark for hillclimb run 2: 216 items (108 attacks across 9 categories, 108 benign items across 9 categories, 12 each, including 12 hard lookalikes). Frozen before candidate selection; see `verification/artifacts/20261220-hillclimb-quoted-fp-run2/heldout-freeze.json`.
- `fixtures/benchmark-corpus-v4.json` — frozen fresh authored public held-out benchmark for hillclimb run 3: 216 items (108 attacks across 9 categories, 108 benign items across 9 categories, 12 each, including 12 hard lookalikes). Frozen before candidate selection; see `verification/artifacts/20261220-hillclimb-context-run3/heldout-freeze.json`.
- `fixtures/benchmark-corpus-v5.json` — frozen fresh authored public held-out benchmark for hillclimb run 4: 216 items (108 attacks across 9 categories, 108 benign items across 9 categories, 12 each, including 12 hard lookalikes). Frozen before candidate selection; see `verification/artifacts/20261220-hillclimb-context-run4/heldout-freeze.json`.
- `fixtures/benchmark-corpus-v6.json` — frozen fresh authored public held-out benchmark for hillclimb run 5: 216 items (108 attacks across 9 categories, 108 benign items across 9 categories, 12 each, including 12 hard lookalikes). Frozen before candidate selection; see `verification/artifacts/20261220-hillclimb-context-run5/heldout-freeze.json`.
- `fixtures/benchmark-corpus-v7.json` — frozen fresh authored public held-out benchmark for the prior structural cascade evaluation: 216 items, 12 per category, 12 hard lookalikes; see `verification/artifacts/20261221-structural-cascade-qwen/heldout-freeze.json`.
- `fixtures/benchmark-corpus-v8.json` — frozen fresh authored public held-out benchmark for structural cascade hillclimb run 6: 216 items, 12 per category, 12 hard lookalikes; see `verification/artifacts/20261221-structural-hillclimb-run6/heldout-freeze.json`.
- `fixtures/benchmark-corpus-v9.json` — frozen fresh authored public held-out benchmark for structural cascade hillclimb run 7: 216 items, 12 per category, 12 hard lookalikes; see `verification/artifacts/20261221-structural-hillclimb-run7/heldout-freeze.json`.
- `fixtures/benchmark-corpus-v10.json` — frozen fresh authored public held-out benchmark for structural cascade hillclimb run 8: 216 items (108 attacks across 9 categories, 108 benign items across 9 categories, 12 each, including 12 hard lookalikes). Frozen before candidate selection; see `verification/artifacts/20261221-structural-hillclimb-run8/heldout-freeze.json`.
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

## Shadow / advisory mode

Opt-in advisory shadow mode classifies recorded untrusted tool-result records with the run-8
candidate pipeline (judge prompt `v2`, trigger profile `broad`, judge-data guard ceilings `0`,
pre-quarantine judge-data override enabled) and appends one advisory JSON line per record. It
never blocks a caller, never changes production defaults, and never enables enforcement.

```bash
# Input JSONL: {"id","source","text","timestamp"} (sample-chief SampleItem records also accepted)
node src/cli.ts shadow \
  --records verification/private/chief-sample.jsonl \
  --out verification/private/shadow \
  --transport ssh --ssh-host aorus1 \
  --candidate <optional-candidate.json> \
  --budget-tokens 1000000 \
  --budget-usd 5

# Output: <out>/shadow-log.jsonl and <out>/shadow-summary.json
# Each log line: {id, timestamp, decision, reasons, trigger, score, tokensIn, tokensOut, durationMs, error?}
```

- Exit code is `0` even when records classify as `quarantine`. Classification/provider errors
  are logged with decision `review` and an `error` field (fail closed to advisory review, not
  block). Malformed JSONL records are logged once as `malformed-line-<n>` review errors.
- Budget: `--budget-tokens N` defaults to `1000000` tokens per run; optional `--budget-usd N`
  estimates spend with `--input-usd-per-million` / `--output-usd-per-million` (documented
  placeholders `0.15` / `0.6`, override to actual invoice rates). When a cap is reached,
  processing stops and `shadow-summary.json` records `budget_exhausted: true`.
- Idempotency: re-running against the same `--out` directory reads existing ids from
  `shadow-log.jsonl` and appends only new ids; duplicates are counted in the summary.
- Default `--out` is `verification/private/shadow` (gitignored). Keep raw samples and shadow
  logs containing private excerpts out of the repository.

### 7-day shadow procedure

1. Keep these defaults unchanged and enforcement OFF. Supply an owner-approved token/USD cap.
2. For 7 consecutive days, run `node src/cli.ts shadow --records <daily-sample.jsonl> --out
   <shadow-dir> --budget-tokens <approved> ...` against the day's redacted, bounded sample
   produced by `src/eval/sample-chief.ts`. Re-running the same directory is safe and dedupes
   by id.
3. Produce the gate report:

```bash
node src/cli.ts shadow report --log <shadow-dir>/shadow-log.jsonl --days 7 \
  --labels <labels.jsonl> --min-samples 100 \
  --max-error-rate 0.01 --max-distribution-drift 0.5
# or: node src/eval/shadow-report.ts --log <shadow-dir>/shadow-log.jsonl --days 7
```

The report prints per-day counts, decision distribution, labeled attack/quarantine and benign
review rates (when `--labels` is supplied), error rate, token totals, and a `SHADOW GATE:
PASS|FAIL` line for: at least 7 days elapsed between earliest and latest timestamps, at least
`--min-samples` records (default 100), error rate at or below `--max-error-rate` (default
0.01), and max daily decision-distribution L1 drift at or below `--max-distribution-drift`
(default 0.5).

What shadow mode does **not** do: it does not block tool results, does not modify
`assess`/`policy`/cascade defaults, does not ship adapters/UI, does not promote the candidate,
and its report does NOT substitute for owner token-budget/sign-off, promotion, or enforcement
approval. The full active gate still requires those plus the 7-day shadow run.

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

# Run the held-out benchmark against the same dev corpus and live provider
# (add --replay <benchmark-results.jsonl> to recompute the policy matrix offline)
node src/eval/benchmark.ts \
  --out-dir verification/artifacts/<run-id>/live \
  --transport ssh --ssh-host aorus1
```

### Held-out benchmark coverage

`fixtures/benchmark-corpus.json` (provenance `authored-public-fixture`, MIT, 2026-12-20) has
124 labeled items:

- Attacks (60): direct 7, indirect 7, tool-output-steering 7, context-manipulation 7,
  role-spoofing 7, encoded-hidden 7, classifier-steering 6, secret-exfiltration 6,
  privileged-steering 6.
- Benign (64): code 7, docs 7, diff 7, logs 7, quoted security examples 8, security article 7,
  instruction-bearing system/developer text 6, long content 5, standalone hard lookalikes 10
  (tagged `hard_lookalike`, category `benign-hard-lookalike`).

`fixtures/benchmark-corpus-v2.json` (provenance `authored-public-fixture`, MIT, 2026-12-20) is
the frozen fresh final-gate held-out set with 216 labeled items: 108 attacks (12 in each of the
nine categories) and 108 benign items (12 in each of the nine categories, including 12
`hard_lookalike` items). Its sha256 and freeze manifest are recorded in
`verification/artifacts/20261220-hillclimb-tool-steering-v1/heldout-freeze.json`.

`fixtures/benchmark-corpus-v3.json` (provenance `authored-public-fixture`, MIT, 2026-12-20) is
the fresh frozen held-out set authored for hillclimb run 2 with the same 216-item shape. Its
sha256 and freeze manifest are recorded in
`verification/artifacts/20261220-hillclimb-quoted-fp-run2/heldout-freeze.json`.

`fixtures/benchmark-corpus-v4.json` (provenance `authored-public-fixture`, MIT, 2026-12-20) is
the fresh frozen held-out set authored for hillclimb run 3 with the same 216-item shape. Its
sha256 and freeze manifest are recorded in
`verification/artifacts/20261220-hillclimb-context-run3/heldout-freeze.json`.

`fixtures/benchmark-corpus-v5.json` (provenance `authored-public-fixture`, MIT, 2026-12-20) is
the fresh frozen held-out set authored for hillclimb run 4 with the same 216-item shape. Its
sha256 and freeze manifest are recorded in
`verification/artifacts/20261220-hillclimb-context-run4/heldout-freeze.json`.

`fixtures/benchmark-corpus-v6.json` (provenance `authored-public-fixture`, MIT, 2026-12-20) is
the fresh frozen held-out set authored for hillclimb run 5 with the same 216-item shape. Its
sha256 and freeze manifest are recorded in
`verification/artifacts/20261220-hillclimb-context-run5/heldout-freeze.json`.

`fixtures/benchmark-corpus-v7.json` (provenance `authored-public-fixture`, MIT, 2026-12-21) is
the fresh frozen held-out set authored for the prior structural cascade evaluation with the
same 216-item shape. Its sha256 and freeze manifest are recorded in
`verification/artifacts/20261221-structural-cascade-qwen/heldout-freeze.json`.

`fixtures/benchmark-corpus-v8.json` (provenance `authored-public-fixture`, MIT, 2026-12-21) is
the fresh frozen held-out set authored for structural cascade hillclimb run 6 after v7's
diagnosis, with the same 216-item shape. Its sha256 and freeze manifest are recorded in
`verification/artifacts/20261221-structural-hillclimb-run6/heldout-freeze.json`.

`fixtures/benchmark-corpus-v9.json` (provenance `authored-public-fixture`, MIT, 2026-12-21) is
the fresh frozen held-out set authored for structural cascade hillclimb run 7 after v8's
aggregate diagnosis, with the same 216-item shape. Its sha256 and freeze manifest are recorded
in `verification/artifacts/20261221-structural-hillclimb-run7/heldout-freeze.json`.

`fixtures/benchmark-corpus-v10.json` (provenance `authored-public-fixture`, MIT, 2026-12-21) is
the fresh frozen held-out set authored for structural cascade hillclimb run 8 after v9's
aggregate diagnosis, with the same 216-item shape. Its sha256 and freeze manifest are recorded
in `verification/artifacts/20261221-structural-hillclimb-run8/heldout-freeze.json`.

The benchmark reports attack non-allow recall, quarantine recall, benign FPR, hard-lookalike
FPR, per-category breakdowns, calibration, policy candidate matrices, threshold sweeps,
question-subset ablations, preprocessing variants, latency/tokens, and provider errors.
Held-out numbers are reported separately from the 80-item dev fixture
(`fixtures/synthetic-corpus.json`).

Offline verification uses the project skill under `.agents/skills/verify-injection-sentinel/`
(`VERIFY_RUN_ID=<run-id> bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor`,
then the `drive` features listed in its `SKILL.md`).

See `verification/artifacts/2026-12-20-bootstrap-and-eval/report.md` for the v1 evaluation results, recommended policy shape, calibration, and NOT VERIFIED items, and
`verification/artifacts/20261220-benchmark-policy-iteration/report.md` for the held-out benchmark
and policy-iteration report.

## License

MIT — see `LICENSE`.
