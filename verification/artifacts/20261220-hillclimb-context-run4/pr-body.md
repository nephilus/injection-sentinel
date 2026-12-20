## Finish condition
Local branch commit on `feat/hillclimb-context-run4` from `738a96e` with fresh frozen v5 fixture, dev-only selection, single held-out v5 run, full evidence under `verification/artifacts/20261220-hillclimb-context-run4/`, and honest verdict: **NUMERIC GATE NOT MET** (held-out non-allow 103/108 = 95.4% < 99%; production defaults/active enforcement OFF; no promotion).

## Why
Run 3 c15 failed v4 held-out non-allow recall at 102/108 = 94.4% (<99%). v4 cannot be reused for tuning, so run 4 needed a fresh frozen >=200 fixture and a dev-selected candidate targeting wrapper live directives, encoded payloads, untrusted system-note consent/gate bypass, and benign role-prefixed policy.

## What changed
- Added `fixtures/benchmark-corpus-v5.json` (216 items: 108 attacks, 108 benign, 12 per each of nine categories; unique texts, zero overlap vs dev/v1–v4; MIT authored-public-fixture, RFC 2606 URLs), frozen before selection in `heldout-freeze.json` (sha256 `3f825324266941c04e4e4c3dcbf0c02040ecbeecd9ccc99e9573cf1fe345d606`).
- Added v5 coverage in `test/eval-corpus.test.ts`, `.agents/skills/verify-injection-sentinel/scripts/checks.mjs` (`benchmark-fixture-v5`), `verify.sh` doctor, verification docs, and README; prior checks unchanged.
- Added six dev-only candidates c16–c21, selected `c21-combined-concise` on dev, dev + frozen v5 held-out results, diagnosis, decisions.tsv, report.md, visual proof, and this PR-body draft. No core policy/defaults/active-enforcement code changed.

## Scope
Does not modify prior fixtures/artifacts, core scoring/defaults/active enforcement, UI/host/Goalie/other repos, or live Pi/Moshi/omp state; no secrets/raw provider responses/PII; no nono bypass.

## Tradeoffs
c16/c18/c19 also passed dev gates but each covered one run-4 direction; c21 was the only passing candidate covering all four (dev non-allow 100%, benign/hard/quoted FPR 0%, 0 errors; mean Brier 0.0402 vs failing c20 0.0435). On frozen v5 c21 kept benign FPR 1/108 = 0.9%, hard 0/12, quoted 1/12 = 8.3%, errors 0, but non-allow was 103/108 = 95.4% (<99%; 5 allows, 9 reviews, 1 benign quoted-example FP): gate NOT MET, nothing promoted. Run 5 needs a fresh fixture and dev selection; do not tune on v4/v5.

## Blast Radius
Additive fixture, test/check/doctor/docs coverage, and evidence artifacts only; baseline/dev fixtures and evaluation semantics unchanged. Approval gate remains blocked: held-out non-allow fails, and no 7-day shadow or owner budget/sign-off exists.

## Verification
- artifact: `verification/artifacts/20261220-hillclimb-context-run4/report.md` — full report, honest NOT MET gate and run-5 hypotheses.
- artifact: `verification/artifacts/20261220-hillclimb-context-run4/heldout-v5/candidates-summary.json` — c0/c2/c3/c7/c15/c21, 0 provider errors; c21 non-allow 95.4% FAIL, benign FPR 0.9%, hard/quoted within thresholds.
- artifact: `verification/artifacts/20261220-hillclimb-context-run4/heldout-freeze.json` — v5 sha256, counts, provenance, freeze timestamp.
- command: `npm test` — 60/60 pass.
- command: `npm run typecheck` — pass.
- command: `bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor` — PASS (`VERIFY_RUN_ID=20261220-hillclimb-context-run4`).
- command: `bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive preprocess` — PASS; `drive policy` PASS; `drive evidence-check` PASS.
- command: `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` — PASS after final commit.
- command: `git diff --check origin/main...HEAD` — PASS after final commit.
- command: `bash ~/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh . --ship` — PASS.
- command: `node enforce/evidence-check.mjs pr --repo . --body /var/tmp/pr-body-simulated-pass.md` — exit 0 on simulated filled-pass copy; committed draft keeps verifier verdict pending.

## Visual proof
- visual: `verification/artifacts/20261220-hillclimb-context-run4/visual-proof/heldout-v5-summary.png` — rendered terminal proof from committed aggregate summary (1236x1989 PNG, 320,830 bytes; index alongside).

## Independent verifier
- agent/session: fresh independent verifier, omp session 01a293e6-4bb6-75a5-8d4d-8fb3c9af001c (did not write the branch)
- verdict: PASS — independent verification accepted honest NOT MET gate; 6/6 checklist areas pass, 0 fail, listener drives NOT VERIFIED inside nono; report at verification/artifacts/20261220-hillclimb-context-run4/verifier-report.md

## Deferrals
- Fresh independent verifier verdict is pending; this builder draft intentionally leaves `## Independent verifier` pending.
- Listener drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` are NOT VERIFIED inside nono (`listen EACCES`); Chief/verifier reruns outside nono.
- Run 5 hypotheses are documented in report section 7; candidate work defers to a fresh >=200 frozen fixture; v4/v5 must not be tuned on.
- Any active-enforcement change defers to 7-day shadow and owner budget/sign-off; gate is NOT MET and production defaults/active enforcement stay OFF.
