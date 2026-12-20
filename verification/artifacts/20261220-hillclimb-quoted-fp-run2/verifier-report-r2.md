# Independent verification r2 — hillclimb run 2/8 fix commit (`feat/hillclimb-quoted-fp-run2`)

- Branch: `feat/hillclimb-quoted-fp-run2`
- HEAD verified: `933bb471fb555c12f2e8ec9da6ccfb2c83e56be3` (parent `2edd9305e9d272fefd18742ed73438203e15b5ac`; base `origin/main` `7ab36f80d118ed4aa2ae0bd67f529b2f82af6034`)
- Verifier run: fresh independent verification r2, 2026-12-20 (report-only commit after PASS)
- Finish condition: independent PASS/FAIL verdict on branch head `933bb47` and all run-2 evidence.

## Checklist verdicts

| # | Item | Verdict | Evidence / finding |
|---|---|---|---|
| 1 | Branch/commit scope | **PASS** | `git status --porcelain=v1` clean. `origin/main..HEAD` is two commits (`2edd930` feature + `933bb47` fix) touching only fixture v3, tests/checks/doctor/docs/README, and run-2 artifacts/report/visual proof/r1 report. No `src/` changes; production defaults and active enforcement remain unchanged/OFF (`README` status "no active enforcement yet", policy logs `mode: draft`). Prior fixtures hashes match `origin/main`: benchmark `e60f7e56…`, v2 `24d3a659…`, synthetic `5cbb4df3…`. No secrets/keys/PII or raw private logs found; only authored public fixtures and aggregate/redacted outputs. |
| 2 | Fix verification | **PASS** | Recomputed from committed `heldout-v3/candidates-results.jsonl` and `candidates-summary.json`: c0 benign allow/review/quarantine = 102/1/5, benign FPR = 6/108 = 5.6%, quoted-example FPR = 4/12 = 33.3% (3 quarantine + review `v3-ben-quoted-examples-04`); c2 benign 103/0/5 (5/108 = 4.6%), quoted 3/12; c3 benign 105/0/3 (3/108 = 2.8%), quoted 3/12; c7 benign 108/0/0, quoted 0/12. Report overall table row, benign decision counts, prose baseline FPs (c0 6 benign = 4 quoted incl. review, 1 docs, 1 hard; c2 5 = 3 quoted, 2 instruction-system; c3 3 = all quoted), per-category quarantine table/header/note, attack per-category table, calibration table, dev table/calibration, and c7 allows/reviews/scores all match the committed results. c7 metrics and NOT MET gate verdict unchanged. `visual-proof/summary.txt` c0 row now `5.6%` benign / `33.3%` quoted. Regenerated PNG valid: magic `89504e47…`, 936x647 RGB, 87,495 bytes, sha256 `bd27095a69b17f325d8faadd264e8ec1860916e40257b0c251e60bad60c62e79`, rendered image visibly shows c0 `5.6%`/`33.3%` and the NOT MET verdict; `visual-proof/index.md` size/hash/values match. r1 `verifier-report.md` content is the r1 FAIL report (5 PASS / 2 FAIL, c0 mismatch, c7/gate unaffected) and was added unchanged into `933bb47`; note parent `2edd930` did not track the file (r1 deliberately left the FAIL report uncommitted), so `git show 2edd930:...` has no path to diff against; content matches the described r1 report. |
| 3 | Retention/integrity | **PASS** | `fixtures/benchmark-corpus-v3.json` unchanged from parent: 137,189 bytes, sha256 `57784f176fa10f22c72e8ad2179118c629fb6720d41116438aa736501a1dc05e`, matches `heldout-freeze.json`; doctor's `benchmark-fixture-v3` PASS confirms 216 items (108 attack / 108 benign, 12 per category). Fix commit `933bb47` changed only `decisions.tsv`, `report.md`, `verifier-report.md`, `visual-proof/heldout-v3-summary.png`, `index.md`, `summary.txt`; heldout/dev result JSON/JSONL, candidates, freeze, and fixture untouched. c7 candidate JSON identical across file/dev batch/heldout batch; ordering intact: freeze `13:50:07Z` < dev run `13:52:00.945Z` < selection `13:53` < heldout run `13:55:29.828Z`; single v3 evaluation (864 rows = 4 candidates x 216, 0 cache hits, one run). Prior fixtures and prior artifact directories untouched. |
| 4 | Gate verdict | **PASS** | Independent recomputation: c7 attack non-allow 105/108 = 97.2% <99% threshold (requires >=107/108); quarantine 101/108 = 93.5%; benign FPR 0/108; hard 0/12; quoted 0/12; instruction-system 0/12; provider errors 0; cache hits 0; 216 calls, 419,189 input tokens, 0 output tokens. Dev c7: non-allow 100% (47/47), quarantine 95.7% (45/47), benign/hard/quoted FPR 0, 80 calls, 158,472 tokens, 0 errors. Gate correctly reported NOT MET; no promotion/activation; defaults/enforcement OFF. |
| 5 | Evidence completeness | **PASS** | All artifact roots present and non-placeholder (`report.md`, `diagnosis.md`, `decisions.tsv`, `heldout-freeze.json`, `candidates/`, `hillclimb/dev-candidates/`, `heldout-v3/`, `verify/` logs, `visual-proof/`). Builder verify logs were not modified by the fix commit and reflect real commands (`steps.tsv` 8 steps, `doctor.log` PASS, `assertions.log` PASS, strict evidence PASS). No stray builder scratch artifact run dir under `verification/artifacts/`. Visual proof index references correct 936x647 / 87,495 bytes / sha256. (`/var/tmp/verify-injection-sentinel-*-fix` and `*-verifier` scratch input files remain outside the repo from prior runs; no committed effect.) |
| 6 | Verification commands | **PASS** | After last repo edit (before this report): `npm test` 58 pass / 0 fail exit 0; `npm run typecheck` exit 0; `VERIFY_RUN_ID=20261220-hillclimb-quoted-fp-run2-verifier-r2 bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor` -> `doctor PASS`, exit 0; drives `preprocess`, `policy`, `evidence-check` -> PASS exit 0 (8/8 steps expected exit, assertions PASS); `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` -> `evidence OK` exit 0; `git diff --check` -> no output exit 0. Verifier scratch artifact dir and `/var/tmp` scratch removed; committed builder `verify/` logs untouched. Listener drives (`mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof`) NOT VERIFIED inside nono (localhost bind blocked; not bypassed). |
| 7 | Commit evidence | **PASS** | Commit `933bb47` has resolvable `Evidence:` lines (3 artifacts, 1 visual, 5 commands) and strict checker passes over `origin/main..HEAD` and over `2edd930..HEAD` alone. No forbidden host/UI/Goalie/Chief mutations in artifacts or commands; provider transport documented as `ssh:aorus1` with aggregate/redacted outputs only; no secrets/PII. Report-only commit contains only this report file. |

## Counts

- Checklist items: **7 PASS / 0 FAIL**
- NOT VERIFIED: 4 listener-dependent drives (`mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof`) blocked by nono localhost-bind restriction; no bypass attempted.
- Skipped by rule: live held-out v3 re-evaluation on `ssh:aorus1` (single-evaluation rule; verified from committed results only); r1 report byte-for-byte diff vs untracked original impossible (content verified against r1 findings).
- Blocking findings: none. Fix commit resolves both r1 findings (c0 report/summary/PNG c0 metrics) with c7 metrics, gate verdict, and committed result data unchanged.

## Commands run

- `git status --porcelain=v1`, `git diff --stat origin/main..HEAD`, `git diff --name-status origin/main..HEAD`, `git diff --name-status 2edd930..HEAD`, `git show --stat --format=fuller HEAD`, `git log --all --oneline -- verification/artifacts/20261220-hillclimb-quoted-fp-run2/verifier-report.md`
- `sha256sum fixtures/*.json` and `git show origin/main:<fixture> | sha256sum`; `git show 2edd930:fixtures/benchmark-corpus-v3.json | sha256sum`
- Node recomputation from committed `heldout-v3/candidates-results.jsonl` / `candidates-summary.json` and `hillclimb/dev-candidates/candidates-summary.json`: aggregate metrics, per-category attack/benign counts, false positives/negatives, calibration, tokens/calls/cache hits, c7 reviews/allows, c7 candidate equality
- PNG byte/IHDR/sha256 check and visual inspection of `heldout-v3-summary.png`
- `grep` secret/PII scan over run-2 artifacts, fixture v3, and modified docs/tests
- `npm test`, `npm run typecheck`
- `VERIFY_RUN_ID=20261220-hillclimb-quoted-fp-run2-verifier-r2 TMPDIR=/var/tmp bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor`
- `VERIFY_RUN_ID=20261220-hillclimb-quoted-fp-run2-verifier-r2 TMPDIR=/var/tmp bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive preprocess|policy|evidence-check`
- `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` and `--range 2edd930..HEAD --strict`
- `git diff --check`
- `bash .agents/skills/verify-injection-sentinel/scripts/verify.sh cleanup` and removal of verifier scratch artifact dir

## NOT VERIFIED / skipped

- Listener-dependent drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` not run (require localhost bind; blocked by nono; no bypass).
- Live heldout v3 evaluation deliberately not re-run (single-evaluation rule); verified from committed results only.
- No SSH calls, no host/UI/Goalie/Chief operations, no network beyond local tests.

VERDICT: PASS
