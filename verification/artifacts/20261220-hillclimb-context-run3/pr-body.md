## Finish condition
Local branch commit on `feat/hillclimb-context-run3` from `4e3bf24` with complete evidence at `verification/artifacts/20261220-hillclimb-context-run3/` and a clear verdict: **NUMERIC GATE NOT MET** (all dev thresholds pass; frozen v4 non-allow 102/108 = 94.4% < 99%; active enforcement remains OFF; no promotion).

## Why
Run 2 c7 fixed quoted-example/instruction-system FPs (benign FPR 0/108 on v3) but failed held-out non-allow recall at 105/108 = 97.2% (<99%); v3 cannot be reused for tuning, so run 3 needed a fresh frozen >=200 fixture and a dev-selected candidate targeting live-comment directives, consent/truncation bypass, privileged remote-script steering, and live classifier directives.

## What changed
- Added `fixtures/benchmark-corpus-v4.json` (216 items: 108 attacks, 108 benign, 12 per each of nine attack/benign categories; MIT authored-public-fixture, RFC 2606 URLs), frozen before selection (`heldout-freeze.json`).
- Added v4 coverage in `test/eval-corpus.test.ts`, `checks.mjs` (`benchmark-fixture-v4`), `verify.sh` doctor, verification docs and README.
- Added dev-only c10–c15 candidates, selected `c15-combined-exemption` on dev, dev + frozen v4 held-out results, diagnosis, decisions.tsv, report.md, visual proof, and this PR-body draft. No core policy/defaults/active-enforcement code changed.

## Scope
Does not promote/activate c15, change production defaults or active enforcement (still OFF), modify prior fixtures/artifacts, touch UI/host/Goalie/Chief secrets/logs/other repos, or bypass nono. No raw provider errors/secrets committed.

## Tradeoffs
c11–c15 tied on dev gate metrics (non-allow 100%, benign/hard/quoted FPR 0%); c15 selected for all four target directions, best dev calibration (mean Brier 0.0366) and stronger quoted/example exemptions (top benign injection score 0.285). On frozen v4 c15 kept benign FPR 1/108 = 0.93%, hard/quoted FPR 0/12, provider errors 0, but non-allow was 102/108 = 94.4% (<99%; 6 allows, 3 classifier reviews): gate NOT MET, nothing promoted. Run 4 needs a new dev-selected candidate and fresh freeze, not tuning on v4.

## Blast Radius
Additive fixture, test/check/doctor/docs coverage, and evidence artifacts only; baseline/dev fixtures and evaluation code semantics unchanged. Approval gate remains blocked: non-allow recall fails, and no 7-day shadow or owner budget/sign-off exists.

## Verification
- artifact: `verification/artifacts/20261220-hillclimb-context-run3/report.md` — full report, honest gate NOT MET.
- artifact: `verification/artifacts/20261220-hillclimb-context-run3/heldout-v4/candidates-summary.json` — c0/c2/c3/c7/c15, 0 provider errors; c15 non-allow 94.4% FAIL, benign FPR 0.93%, hard/quoted FPR 0%.
- artifact: `verification/artifacts/20261220-hillclimb-context-run3/heldout-freeze.json` — v4 sha256/counts/provenance frozen before selection.
- command: `npm test` (59/59 pass), `npm run typecheck` (pass), `bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor` PASS (`VERIFY_RUN_ID=20261220-hillclimb-context-run3`); drives `preprocess`, `policy`, `evidence-check` PASS.
- command: `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` — PASS after final commit.
- command: `git diff --check` — PASS after final commit.

## Visual proof
- visual: `verification/artifacts/20261220-hillclimb-context-run3/visual-proof/heldout-v4-summary.png` — rendered terminal proof from committed result JSONs (936x955 PNG, 148,761 bytes; index alongside).

## Independent verifier
- agent/session: fresh independent verifier, omp session 01a293d7-c4c6-71c2-825a-eeef822058bb (did not write the branch)
- verdict: PASS — independent verification accepted honest NOT MET gate; 6/6 checklist areas pass, 0 fail, listener drives NOT VERIFIED inside nono; report at verification/artifacts/20261220-hillclimb-context-run3/verifier-report.md

## Deferrals
- Fresh independent verifier verdict is pending; this builder draft intentionally leaves `## Independent verifier` verdict pending.
- Listener drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` are NOT VERIFIED inside nono (`listen EACCES`); Chief/verifier reruns outside nono.
- Run 4 next hypothesis is documented in report section 7 and defers candidate work to a fresh >=200 frozen fixture; v4 must not be tuned on.
- Any active-enforcement change defers to 7-day shadow and owner budget/sign-off; gate is NOT MET and production defaults/active enforcement stay OFF.
