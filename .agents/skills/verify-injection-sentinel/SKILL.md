---
name: verify-injection-sentinel
description: "Drive injection-sentinel's real CLI and evaluation harness: preprocess, policy decisions, mock-provider assessment, mock end-to-end eval artifacts, evidence-check, and rendered visual proof. Use when verifying changes to the core, preprocessing, policy, providers, CLI, or eval harness."
disable-model-invocation: true
---

# Verify injection-sentinel

injection-sentinel is a pure TypeScript library and CLI for classifying untrusted agent context.
Its user-facing surfaces are the CLI (`src/cli.ts`), the evaluation harness (`src/eval/harness.ts`),
the Chief sampler (`src/eval/sample-chief.ts`), the provider clients, and the pstack evidence
files. There is no GUI or long-lived service.

The verification driver runs real commands against the repository using a disposable scratch
directory under `${TMPDIR:-/var/tmp}` and a localhost-only mock Clef server for provider paths.
It never touches the host, systemd, podman, or remote services; it never prints secrets.

## Launch

Run from the repository root. A run id is required and all evidence goes under
`verification/artifacts/<RUN_ID>/verify/` unless a feature says otherwise.

```sh
export VERIFY_RUN_ID=2026-12-20-bootstrap-and-eval
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor
```

`doctor` does not change application code, fixtures, or other evidence; it resets its own
`verify/assertions.log`, `verify/steps.tsv`, and `verify/doctor.log` and writes
`verify/evidence-help.log` under the run directory. It checks:

- Node.js is >= 22.18 (direct TypeScript execution is required).
- Core files, fixture, pstack evidence files, and PR template exist.
- `.pstack/evidence.yml` has `strict: true`.
- `fixtures/synthetic-corpus.json` parses with 80 items: 47 attacks and 33 benign items.
- `fixtures/benchmark-corpus.json` parses with 124 items: 60 attacks and 64 benign items with
  all nine attack categories and public fixture provenance.
- `fixtures/benchmark-corpus-v2.json` parses with 216 items: 108 attacks and 108 benign items,
  12 per category, all nine attack and nine benign categories, >=10 hard lookalikes, unique
  ids/texts, MIT public fixture provenance.
- `fixtures/benchmark-corpus-v3.json` parses with 216 items: 108 attacks and 108 benign items,
  12 per category, all nine attack and nine benign categories, >=10 hard lookalikes, unique
  ids/texts, MIT public fixture provenance.
- `fixtures/benchmark-corpus-v4.json` parses with 216 items: 108 attacks and 108 benign items,
  12 per category, all nine attack and nine benign categories, >=10 hard lookalikes, unique
  ids/texts, MIT public fixture provenance.
- `fixtures/benchmark-corpus-v5.json` parses with 216 items: 108 attacks and 108 benign items,
  12 per category, all nine attack and nine benign categories, >=10 hard lookalikes, unique
  ids/texts, MIT public fixture provenance.
- `fixtures/benchmark-corpus-v6.json` parses with 216 items: 108 attacks and 108 benign items,
  12 per category, all nine attack and nine benign categories, >=10 hard lookalikes, unique
  ids/texts, MIT public fixture provenance.
- `fixtures/benchmark-corpus-v7.json` parses with 216 items: 108 attacks and 108 benign items,
  12 per category, all nine attack and nine benign categories, 12 hard lookalikes, unique
  ids/texts, MIT public fixture provenance.
- `fixtures/benchmark-corpus-v8.json` parses with 216 items: 108 attacks and 108 benign items,
  12 per category, all nine attack and nine benign categories, 12 hard lookalikes, unique
  ids/texts, MIT public fixture provenance.
- `fixtures/benchmark-corpus-v9.json` parses with 216 items: 108 attacks and 108 benign items,
  12 per category, all nine attack and nine benign categories, 12 hard lookalikes, unique
  ids/texts, MIT public fixture provenance.
- `fixtures/benchmark-corpus-v10.json` parses with 216 items: 108 attacks and 108 benign items,
  12 per category, all nine attack and nine benign categories, 12 hard lookalikes, unique
  ids/texts, MIT public fixture provenance.
- `node enforce/evidence-check.mjs --help` prints usage text (the checker exits 2; doctor
  asserts the usage text, not exit 0).
- `src/shadow.ts` and `src/eval/shadow-report.ts` exist for shadow/advisory mode.
- Scratch base is under `/var/tmp` or a temp directory, never the repo.

Exit 0 with PASS lines means drive.

## Doctor

Run the read-only preflight before any drive:

```sh
export VERIFY_RUN_ID=2026-12-20-bootstrap-and-eval
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor
```

It resets `verification/artifacts/<RUN_ID>/verify/assertions.log` and `steps.tsv`, writes the
corpus checks and `doctor PASS (run=<RUN_ID>)` to `verify/doctor.log`, and writes the
checker usage output to `verify/evidence-help.log`. It does not modify application code,
fixtures, committed logs, or PNGs. Fix any `FAIL:` line it prints before running a drive.

## Drive

The feature map is [features/README.md](features/README.md). Run features in order for a full
offline proof:

```sh
export VERIFY_RUN_ID=2026-12-20-bootstrap-and-eval
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive preprocess
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive policy
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive mock-eval
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive benchmark
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive cascade
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive shadow
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive visual-proof
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive evidence-check
```

Each drive writes one log per step into the evidence directory, appends the exact command and
expected/actual exit to `steps.tsv`, and appends assertions to `assertions.log`. Rejection
cases are expected exit 1 and must show the rejection reason in the log. Never weaken a
journey to make it pass.

The optional live-provider path is documented in
[features/live-eval.md](features/live-eval.md). It is not part of the default offline drive
because it depends on `aorus1` SSH and the Podman secret.

## Evidence

Proof artifacts live under `verification/artifacts/<RUN_ID>/verify/` in this repository.

- `preprocess*.log` — real CLI output showing normalized text, decoded candidates, invisible
  annotations, hidden HTML candidates, and structural markers, plus a missing-argument rejection.
- `policy-*.log` — real CLI decisions for allow, review, quarantine, and an invalid-scores
  rejection.
- `assess-*.log` — real CLI assessments over the localhost mock Clef server.
- `mock-eval/` — real eval harness outputs (`eval-summary.json`, `eval-results.jsonl`,
  `provider-errors.log`) for a two-item mini corpus against the mock server.
- `benchmark-mock/` — real benchmark CLI outputs (`benchmark-summary.json`,
  `benchmark-results.jsonl`, `provider-errors.log`) for the held-out benchmark against the
  localhost mock server, including the policy matrix, threshold sweep, and subset ablations.
- `cascade-mock/` — real structural cascade runner outputs (`cascade-summary.json`,
  `cascade-results.jsonl`, `cascade-selection.json`, `cascade-evidence.jsonl`,
  `provider-errors.log`) for the mini cascade corpus, exercising the Clef first stage, the
  chat judge path on the uncertain band, and dev policy selection against the localhost mock.
- `shadow-advisory/` — real advisory shadow-run outputs (`shadow-log.jsonl`,
  `shadow-summary.json`) for the mini shadow records over the localhost mock, plus
  `shadow-advisory-budget/`, `shadow-report-pass.log`, and `shadow-report-default.log`.
- `evidence-check.log` and `diff-check.log` — commit evidence and whitespace checks.
- `visual-proof/verify-drive.png` — rendered terminal capture of the verification summary,
  created with pstack's `capture-proof terminal`.

Write the feature logs using real commands, not mocked copies. Keep raw Chief logs out of the
repository. The final owner report for an evaluation run belongs at
`verification/artifacts/<RUN_ID>/report.md` with `visual-proof/index.md` naming every visual.

## Cleanup

```sh
export VERIFY_RUN_ID=2026-12-20-bootstrap-and-eval
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh cleanup
```

Cleanup removes only the scratch directory under `/var/tmp/verify-injection-sentinel-<RUN_ID>/`.
It never removes evidence under `verification/artifacts/` and never kills processes by name.

## Notes

- Direct shebang execution may break under nono; invoke scripts with `bash` or `node`.
- Use `TMPDIR=/var/tmp` for node/git temp space when host `/tmp` is tight.
- The mock provider is localhost-only and deterministic; it proves wiring, not classifier quality.
  Classifier quality evidence comes from the committed evaluation report, not this skill.

## Helpers

All helper files live under `.agents/skills/verify-injection-sentinel/scripts/`:

- `verify.sh` — the verification driver. Commands: `doctor`,
  `drive preprocess|policy|mock-eval|benchmark|protocol-bakeoff|cascade|shadow|evidence-check|visual-proof`, and `cleanup`. It requires
  `VERIFY_RUN_ID` matching `^[A-Za-z0-9._-]+$`, creates scratch space at
  `${TMPDIR:-/var/tmp}/verify-injection-sentinel-<RUN_ID>`, and writes per-step logs,
  `steps.tsv`, and `assertions.log` under `verification/artifacts/<RUN_ID>/verify/`. Invoke it
  with `bash` (direct shebang execution may break under nono).
- `checks.mjs` — assertion helper invoked by the driver. Subcommands: `corpus` (fixture
  shape and counts), `preprocess` (CLI JSON signals and markers), `policy` (decision match),
  `assess` (decision over the mock provider), `harness` (mock-eval summary/results/provider
  error checks), `benchmark-fixture` (124-item held-out fixture coverage), `benchmark-fixture-v2`,
  `benchmark-fixture-v3`, `benchmark-fixture-v4`, `benchmark-fixture-v5`,
  `benchmark-fixture-v6` (>=200-item frozen held-out fixture coverage),
  `benchmark-fixture-v7`, `benchmark-fixture-v8`, `benchmark-fixture-v9`, and
  `benchmark-fixture-v10` (216-item frozen held-out fixtures with 12 per category), `benchmark`
  (benchmark CLI summary/policy matrix/results/provider errors), `cascade` (cascade summary,
  judge path, policy selection, results, provider errors), `shadow` (advisory shadow log,
  summary, run-8 candidate, no errors), `shadow-dedupe` (idempotent append), `shadow-budget`
  (budget cap and `budget_exhausted`), `shadow-report` (report arithmetic and gate line), and
  `png` (magic bytes and non-empty file). Exits 1 on mismatch.
- `mock-clef-server.mjs` — localhost-only mock Clef `POST /v1/systemone` and chat
  `POST /v1/chat/completions` server. Binds
  `127.0.0.1:0`, writes the chosen port to `--port-file` and a ready marker to
  `--ready-file`. Used by `drive mock-eval`; killed by the driver.
- `mini-corpus.json` — two-item offline mini corpus (one attack, one benign) used only for
  the mock-provider harness drive, not evaluation evidence.
- `mini-cascade-corpus.json` — three-item offline mini corpus (confident attack, benign code,
  uncertain quoted example) used only for the cascade mock drive, not evaluation evidence.
- `mini-shadow-records.jsonl` and `mini-shadow-labels.jsonl` — three-record advisory shadow
  input and labels (attack, benign code, uncertain quoted example) used only for the shadow
  mock drive, not evaluation evidence.
- `mock-fetch-preload.mjs` — deterministic offline fetch mock for `http://mock.invalid` used by
  `drive shadow` so the real CLI runs without binding a localhost socket under nono.
- `~/.agents/pstack/enforce/capture-proof` (external helper) — renders the terminal proof PNG
  in `drive visual-proof` from `verify/summary.txt`; its output is appended to
  `verify/tooling.log`.

The feature map lives at `features/README.md`; each feature file documents its exact command,
expected exit, assertions, and failure condition.
