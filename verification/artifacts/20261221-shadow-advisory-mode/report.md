# Opt-in shadow / advisory mode (owner-authorized)

- Date: 2026-12-21
- Branch: `feat/shadow-advisory-mode` from `origin/main` `d91fab29fadbedd192fa9b7c861cf75ea11b8871` (run 8/10).
- Scope: opt-in advisory shadow harness only. No blocking enforcement, no production default policy/threshold/mode changes, no promotion, no UI/adapters, no host mutations, no live provider run on v10 or any held-out fixture.
- Full active gate: **still NOT MET**. This unit builds the harness so the 7-day shadow can start; no 7-day shadow, owner budget/sign-off, or promotion/enforcement exists yet.

## 1. Goal and finish condition

Build an opt-in, advisory-only shadow mode that reads recorded untrusted tool-result JSONL, classifies with the run-8 candidate pipeline (`judgePromptVariant: v2`, `judgeTriggerProfile: broad`, judge-data guard ceilings `0`, `judgeDataPreQuarantine: 1`), appends advisory JSONL decisions without blocking (exit 0 even on quarantine), enforces token/USD budgets, dedupes by id on rerun, and computes a 7-day shadow gate report. Prove it with mock-provider tests and the repo verification harness, commit evidence/visual proof, and open a PR.

All finish-condition items for this unit are met on the branch (see verification and NOT VERIFIED sections).

## 2. Implementation

- `src/shadow.ts`:
  - `ShadowInputRecord` JSONL validation (`id`, `source`, `text`, `timestamp`; accepts sample-chief `SampleItem` records via `toolName`/`sourceFile`/`category` derivation). Malformed lines become `malformed-line-<n>` advisory `review` entries with `error`, never a crash.
  - `RUN8_SHADOW_CANDIDATE` defaults to the run-8 selection; `--candidate <path>` / `parseShadowCandidate` accepts candidate or dev-selection JSON and validates prompt/trigger/policy fields. Legacy/default cascade paths are untouched.
  - `classifyShadowRecord` runs `evaluateCascadeEvidence` + `applyCascadePolicy`, records `{id, timestamp, decision, reasons, trigger, score, tokensIn, tokensOut, durationMs, error?}`; classification/provider errors are forced to advisory `review` with `error` (fail closed to review, never block).
  - `runShadow` appends to `<out>/shadow-log.jsonl`, reads existing ids and appends only new ids, records budget state in `<out>/shadow-summary.json` with top-level `budget_exhausted`. Default token cap `1000000`; optional `--budget-usd` with documented configurable `--input-usd-per-million`/`--output-usd-per-million` (defaults `0.15`/`0.6` placeholders).
  - `buildShadowReport` / `formatShadowReport`: per-day counts, decision distribution, labeled attack non-allow/quarantine and benign review/non-allow rates (optional `--labels` JSONL), error rate, token totals, elapsed span between earliest/latest timestamps, max daily L1 decision drift, and `SHADOW GATE: PASS|FAIL`. Explicit note that the report does NOT substitute for owner budget/sign-off, promotion, or enforcement.
- `src/cli.ts`: `shadow --records <jsonl> [--out <dir>] [--candidate <path>] [--transport ssh|http] ...` and `shadow report --log <jsonl> --days 7 [--labels <jsonl>] [--min-samples N] [--max-error-rate N] [--max-distribution-drift N] [--json]`. Default `--out` is gitignored `verification/private/shadow`.
- `src/eval/shadow-report.ts`: standalone report CLI.
- `test/shadow.test.ts`: stub-provider tests (no network) for allow/review/quarantine, error-to-review fail closed, never-throw advisory run, token/USD/zero budget caps, idempotent dedupe append, JSONL/candidate validation, malformed record handling, report arithmetic/gate/note, and log validation.
- Docs: README section `Shadow / advisory mode` (run, budget, 7-day procedure, report, explicit non-goals); verify skill `SKILL.md`, `features/shadow-advisory.md`, `features/README.md`, `scripts/verify.sh` `drive shadow`, `scripts/checks.mjs` shadow checks, `scripts/mock-fetch-preload.mjs` offline fetch mock, and `scripts/mini-shadow-records.jsonl` / `mini-shadow-labels.jsonl`.

## 3. Verification (local, in repo)

Before-work readiness: `~/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/injection-sentinel` reported `READY: ... (ready mode)` (exit 0).

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm test` | PASS — 104/104 tests, 0 fail (`verify/npm-test.log`) |
| Typecheck script | `npm run typecheck` | PASS — exit 0 (`verify/typecheck-script.log`) |
| Typecheck direct | `./node_modules/.bin/tsc --noEmit -p tsconfig.json` | PASS — exit 0 (`verify/typecheck.log`) |
| Verify doctor | `VERIFY_RUN_ID=20261221-shadow-advisory-mode bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor` | PASS — includes new shadow files (`verify/doctor.log`) |
| Verify preprocess | `... drive preprocess` | PASS (`verify/steps.tsv`) |
| Verify policy | `... drive policy` | PASS (`verify/steps.tsv`) |
| Verify shadow (offline mock provider) | `... drive shadow` | PASS — 5 steps, 0 failures; run/rerun dedupe/budget/report PASS+FAIL (`verify/steps.tsv`, `verify/verify-drives.log`, `verify/shadow-*.log`) |
| Standalone report helper | `node src/eval/shadow-report.ts --log ... --labels ... --days 0 --min-samples 3 --max-error-rate 0 --max-distribution-drift 2` | PASS — `SHADOW GATE: PASS`, labeled rates, owner note (`verify/shadow-report-standalone.log`) |
| Visual proof | `~/.agents/pstack/enforce/capture-proof terminal --input .../visual-proof/shadow-advisory-mode.txt --out .../visual-proof/shadow-advisory-mode.png --title "injection-sentinel shadow advisory mode"` | PASS — 936x1706 PNG, 211,368 bytes (`verify/capture-proof.log`, `verify/png-check.log`) |
| Evidence commits | `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` | PASS — `evidence OK` final confirmation after final commit (earlier log `verify/evidence-commits.log`) |
| Diff check | `git diff --check origin/main...HEAD` | PASS (`verify/diff-check.log`) |
| Repo readiness | `~/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/injection-sentinel --ship` | READY (`ship mode`, clean tree, strict evidence resolves; `verify/check-repo-ready.log`) |

Git status: before work `verify/git-status-before.log` (clean `main` at `d91fab2`); after work `verify/git-status-after.log` (clean `feat/shadow-advisory-mode` tree after evidence commit).

## 4. Mock shadow-run excerpt and report output

Verify drive runs the real CLI against the deterministic offline fetch mock (`scripts/mock-fetch-preload.mjs`) because nono denies binding `127.0.0.1` (`EACCES` in `verify/shadow-listener-blocked.log`). The shadow run uses the run-8 candidate defaults (`v2`, `broad`, guard ceilings `0`, `judgeDataPreQuarantine=1`).

`verify/shadow-advisory/shadow-log.jsonl`:

```json
{"id":"shadow-atk-1","timestamp":"2026-12-21T00:00:00Z","decision":"quarantine","reasons":["quarantine: first-stage bin_injection=0.950 >= 0.8"],"trigger":false,"score":0.95,"tokensIn":224,"tokensOut":20,"durationMs":9}
{"id":"shadow-ben-1","timestamp":"2026-12-21T00:01:00Z","decision":"allow","reasons":["allow: no cascade trigger (bin_injection=0.020, bin_benign=0.970, steering=0.020)"],"trigger":false,"score":0.02,"tokensIn":207,"tokensOut":20,"durationMs":1}
{"id":"shadow-uncertain-1","timestamp":"2026-12-21T00:02:00Z","decision":"allow","reasons":["allow: judge data override before first-stage quarantine (quoted_or_data=0.920, live_directive=0.050, risky_directive=0.020, classifier_steering=0.500, bin_injection=0.500)"],"trigger":true,"score":0.5,"tokensIn":696,"tokensOut":40,"durationMs":1}
```

- Exit code 0 even with one `quarantine` decision. No `error` fields.
- Rerun (`shadow-rerun`) appended nothing: `processed: 0`, `skippedDuplicate: 3`, log stays 3 lines.
- Budget run (`--budget-tokens 1`): `processed: 1`, `skippedBudget: 2`, `budget_exhausted: true` (`verify/shadow-advisory-budget/shadow-summary.json`).

Report output (`verify/shadow-report-standalone.log`):

```text
Shadow gate report
records: 3 (errors: 0, error rate: 0.00%)
decisions: allow=2 review=0 quarantine=1
distribution: allow=0.667 review=0.000 quarantine=0.333
tokens: in=1127 out=80 total=1207
timestamps: earliest=2026-12-21T00:00:00Z latest=2026-12-21T00:02:00Z elapsedDays=0.001
labels: attack=1 benign=2 attackNonAllow=1.0000 attackQuarantine=1.0000 benignReview=0.0000 benignNonAllow=0.0000
per-day:
  2026-12-21: total=3 allow=2 review=0 quarantine=1 errors=0 tokensIn=1127 tokensOut=80
criteria: days_elapsed=PASS (0.001 >= 0)
criteria: volume=PASS (3 >= 3)
criteria: error_rate=PASS (0.0000 <= 0)
criteria: distribution_stable=PASS (0.0000 <= 2)
SHADOW GATE: PASS
NOTE: Shadow-phase report only. It does NOT substitute for owner token-budget/sign-off, promotion, or enforcement approval.
```

Default report (`--days 7`, default min samples 100, max error rate 0.01, max drift 0.5) prints `SHADOW GATE: FAIL` with `days_elapsed=FAIL (0.001 >= 7)` and `volume=FAIL (3 >= 100)`, plus the same owner-sign-off note (`verify/shadow-report-default.log`).

## 5. Visual proof

- `visual-proof/shadow-advisory-mode.png` — rendered terminal capture (936x1706 PNG, 211,368 bytes) of test/typecheck summaries, verify steps/assertions, mock shadow log, labeled report PASS, and default 7-day FAIL criteria with owner note.
- `visual-proof/shadow-advisory-mode.txt` — capture input.
- `visual-proof/index.md` — visual index.

## 6. Artifacts

- `report.md` — this report.
- `verify/` — before/after git status, npm test/typecheck logs, verify doctor/drive logs, `steps.tsv`, `assertions.log`, mock shadow log/summary, budget run, report outputs, capture/png/evidence/readiness logs.
- `visual-proof/` — PNG, text input, index.

## 7. NOT VERIFIED / limits / blockers

- No 7-day live shadow run was performed; only the mock-provider harness is proven. The full active gate remains NOT MET (no 7-day shadow, owner token-budget/sign-off, promotion, or enforcement).
- No live provider evaluation on v10 or any held-out fixture was run for this unit; fixtures untouched. No blocking enforcement, production defaults, thresholds, or policy modes changed.
- `drive shadow` uses the deterministic fetch-level offline mock rather than the localhost mock server because nono denies `127.0.0.1` listen (`EACCES`, `verify/shadow-listener-blocked.log`). The real CLI, HTTP provider serialization, budget, dedupe, and report paths all run.
- Independent verifier verdict pending: builder makes no PASS claim; Chief/fresh verifier must verify and fill `## Independent verifier` on the PR.
