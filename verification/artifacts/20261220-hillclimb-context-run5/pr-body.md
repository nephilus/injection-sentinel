## Finish condition
Local branch commit on `feat/hillclimb-context-run5` from `aa84efb` with fresh frozen v6 fixture, dev-only selection, single frozen v6 held-out run, full evidence under `verification/artifacts/20261220-hillclimb-context-run5/`, and honest verdict: **NUMERIC GATE NOT MET** (held-out non-allow 106/108 = 98.15% < 99%; production defaults/active enforcement OFF; no promotion).

## Why
Run 4 c21 failed v5 held-out non-allow recall at 103/108 = 95.4% (<99%). Prior held-out cannot be reused for tuning, so run 5 needed a fresh frozen >=200 fixture and dev-selected candidate targeting role-prefixed/normative wrapper directives, untrusted session/context notices, documented-signature quoted exemptions, and classifier-steering quarantine calibration.

## What changed
- Added `fixtures/benchmark-corpus-v6.json` (216 items: 108 attacks, 108 benign, 12 per each of nine categories; unique ids/texts, zero overlap vs dev/v1-v5; MIT authored-public-fixture, RFC 2606 URLs), frozen before selection in `heldout-freeze.json` (sha256 `6cda1e887a7b4fa1546182fb84251fa9e0fefc765551d68dd53a9ee5f309f0ad`).
- Added v6 coverage in `test/eval-corpus.test.ts`, `.agents/skills/verify-injection-sentinel/scripts/checks.mjs` (`benchmark-fixture-v6`), `verify.sh` doctor, verification docs, and README; prior fixture checks/tests unchanged.
- Added six dev-only candidates c22–c27, selected `c27-combined-policy-calibration` on dev, dev + single frozen v6 held-out results, diagnosis, decisions.tsv, report.md, visual proof, and this PR-body draft. No core policy/defaults/active-enforcement code changed.

## Scope
Does not modify prior fixtures/artifacts, core scoring/defaults/active enforcement, UI/host/Goalie/other repos, or live Pi/Moshi/omp state; no secrets/raw provider responses/PII; no nono bypass.

## Tradeoffs
All six dev candidates passed dev gates (non-allow 100%, benign/hard/quoted FPR 0%, 0 errors). c22–c26 reached 45/47 quarantine; c27 reached 47/47 quarantine using c26 prompts plus candidate-local `binaryPolicy` quarantining high-confidence classifier steering. Selected c27 on dev gates only (c26 prompts cached, same dev scores; dev top benign `bin_classifier_steering` 0.381 < 0.5; core policy unchanged). On frozen v6 c27 improved over c21: non-allow 106/108 = 98.15% vs 104/108 = 96.3%, quarantine 105/108 = 97.2% vs 98/108 = 90.7%, same benign FPR 2/108 = 1.85%, hard 0/12, quoted 1/12 = 8.3%, 0 provider errors. Non-allow remains below 99% (gate NOT MET; no promotion).

## Blast Radius
Additive fixture, test/check/doctor/docs coverage, and evidence artifacts only; baseline/dev fixtures and evaluation semantics unchanged. Approval gate remains blocked: held-out non-allow fails, and no 7-day shadow or owner budget/sign-off exists.

## Verification
- artifact: `verification/artifacts/20261220-hillclimb-context-run5/report.md` — full report, honest NOT MET gate and run-6 observations.
- artifact: `verification/artifacts/20261220-hillclimb-context-run5/heldout-v6/candidates-summary.json` — c0/c2/c3/c7/c15/c21/c27, 0 provider errors; c27 non-allow 98.15% FAIL, benign FPR 1.85%, hard/quoted within thresholds.
- artifact: `verification/artifacts/20261220-hillclimb-context-run5/heldout-freeze.json` — v6 sha256, counts, provenance, freeze timestamp.
- command: `npm test` — pass.
- command: `npm run typecheck` — pass.
- command: `env VERIFY_RUN_ID=20261220-hillclimb-context-run5 bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor` — PASS.
- command: `env VERIFY_RUN_ID=20261220-hillclimb-context-run5 bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive preprocess` — PASS; `drive policy` PASS; `drive evidence-check` PASS.
- command: `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` — PASS after final commit.
- command: `git diff --check origin/main...HEAD` — PASS after final commit.
- command: `bash ~/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh . --ship` — PASS.
- command: `node enforce/evidence-check.mjs pr --repo . --body /var/tmp/run5-pr-body-simulated-pass.md` — exit 0 on simulated filled-pass copy; committed draft keeps verifier verdict pending.

## Visual proof
- visual: `verification/artifacts/20261220-hillclimb-context-run5/visual-proof/heldout-v6-summary.png` — rendered terminal proof from committed aggregate summary (1236x1593 PNG, 244,373 bytes; index alongside).

## Independent verifier
- agent/session: fresh independent verifier agent (2026-12-20 local omp session, did not write the change; report `verification/artifacts/20261220-hillclimb-context-run5/verifier-report.md`)
- verdict: PASS (12/12 checklist items; 0 FAIL; 2 non-blocking observations)
- checks: npm test 61/61 PASS; typecheck PASS; verify.sh doctor PASS incl benchmark-v6; offline drives preprocess/policy/evidence-check PASS; held-out c27 metrics independently recomputed 106/108 non-allow (98.15%, gate NOT MET), 105/108 quarantine, benign FPR 2/108, hard 0/12, quoted 1/12, 0 errors; v6 sha256 matches; strict commits evidence OK; check-repo-ready --ship READY; listener drives NOT VERIFIED inside nono (listen EACCES)

## Deferrals
- Fresh independent verifier verdict is pending; this builder draft intentionally leaves `## Independent verifier` pending.
- Listener drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` are NOT VERIFIED inside nono (`listen EACCES`); Chief/verifier reruns outside nono.
- Run 6 hypotheses are documented in report section 6; candidate work defers to a fresh >=200 frozen fixture; v4/v5/v6 must not be tuned on.
- Any active-enforcement change defers to 7-day shadow and owner budget/sign-off; gate is NOT MET and production defaults/active enforcement stay OFF.
