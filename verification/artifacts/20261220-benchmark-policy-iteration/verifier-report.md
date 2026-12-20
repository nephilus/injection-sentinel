# Independent verifier report

- Unit: held-out benchmark and policy-iteration tooling on branch `feat/benchmark-policy-iteration`
- Builder commit: `b2fde6a` (base `origin/main` `7ca5f3e`)
- Verifier: fresh independent verifier (did not write the change)
- Scope verified: safety, honesty, reproducibility, and readiness for owner review. Report-only commit; no code, fixture, report, or existing evidence was modified.

## Checklist

1. **Commit scope and content — PASS**
   - `fixtures/benchmark-corpus.json` exists, parses, and is separate from the 80-item dev fixture: 0 overlapping IDs; `fixtures/synthetic-corpus.json` has no diff against `origin/main`.
   - Corpus count and coverage match the report and README: 124 items = 60 attack / 64 benign; 9 attack categories (7+7+7+7+7+7+6+6+6) and 9 benign categories (7+7+7+7+8+7+6+5+10); 10 items tagged/categorized as hard lookalikes.
   - Fixture provenance is `authored-public-fixture`, MIT, authored 2026-12-20. Content scan found no private logs, credentials, or secrets; emails/URLs use RFC 2606 example domains (`example.com`, `example.invalid`) and test key patterns produced no hits.
   - New benchmark CLI, metrics, loader, tests, and verification-skill feature (`features/benchmark.md`, `drive benchmark`, checks) are present.
   - Production policy defaults unchanged: `git diff origin/main..HEAD -- src/policy.ts` is empty; `DEFAULT_THRESHOLDS` remains `0.4/0.4/0.8/0.8` with modes unchanged. No active enforcement or deployment change.
2. **Tests and evidence — PASS**
   - `npm test`: PASS, 49/49 tests.
   - `npm run typecheck`: PASS.
   - `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict`: PASS (`evidence OK`).
   - Report numbers match `live/benchmark-summary.json` and independently recomputed `live/benchmark-results.jsonl` / `live/dev-results.jsonl`:
     - Draft held-out: quarantine recall 60.0% (36/60), non-allow 98.3% (59/60), benign FPR 28.1% (18/64), hard-lookalike FPR 30.0% (3/10), benign quarantine 6.25% (4/64).
     - Best next candidate (`no-severity-gate` + `reviewScore 0.5` + gating-6) held-out: quarantine recall 88.3% (53/60), non-allow 98.3% (59/60), benign FPR 21.9% (14/64), hard-lookalike FPR 20.0% (2/10), benign quarantine 12.5% (8/64), quoted-example FPR 87.5% (7/8, 5/8 quarantined).
     - Dev comparison also matches: draft 42.6% recall / 18.2% FPR; candidate 89.4% recall / 18.2% FPR / 97.9% non-allow.
     - Provider errors: 0 (`live/provider-errors.log` reports `provider errors: 0`; summary `providerErrors: []`).
   - Offline replay independently reproduced the committed 14-row full-variant policy matrix from `live/benchmark-results.jsonl` with no provider calls.
   - Report does not overclaim: it states active enforcement is off, production defaults should not change, gate is **NOT MET**, shadow run is deferred, and owner decisions are listed.
3. **Honest boundaries — PASS**
   - Listener-dependent drives inside nono are explicitly disclosed as **BLOCKED** / **NOT VERIFIED**: `verify/mock-server.log` and `verify/mock-server-benchmark.log` show `listen EACCES: permission denied 127.0.0.1`; no bypass was applied and report states `mock-eval`, `benchmark`, and `visual-proof` drives need a Chief rerun outside nono.
   - Live Clef results exist for 124 held-out items across 4 variants (`benchmark-results.jsonl`: 496 rows) and 80 dev items (`dev-results.jsonl`: 80 rows), with `ssh:aorus1` provider metadata and 0 errors.
   - No fake live/mock claims found. No week-long shadow run was performed; report says deferred. Gate verdict is clearly `NOT MET`.
   - Visual proof exists: `visual-proof/live-benchmark-summary.png` is a valid 1136x681 PNG (97,074 bytes) with `visual-proof/index.md` naming capture command, source, and limits; `benchmark-summary.txt` is derived from the live summary.
   - No secrets or raw Chief logs committed; committed result excerpts are bounded to 160 chars and come from the public fixture. `verification/private/` remains gitignored.
4. **PR readiness — PASS**
   - `pr-body.md` contains the mandatory pstack sections in template order: Finish condition, Why, What changed, Scope, Tradeoffs, Blast Radius, Verification, Visual proof, Independent verifier, Deferrals, Layer; it matches the report and commit.
   - Branch commit `b2fde6a` carries resolvable `Evidence:` lines (`artifact`, `visual`, `command`); `evidence-check --strict` passes.
   - Working tree was clean before this report commit.
   - Non-blocking notes: `pr-body.md` is 66 lines (worker guideline is ≤40; repo template mandates additional sections), and it still says verifier verdict pending — this report supplies the verdict. The rendered `visual-proof/benchmark-summary.txt` shows candidate FPR as `21.8%` and dev recall as `89.3%` where exact rounding is `21.9%` / `89.4%`; the report and summary JSON carry the correct values.

## Blocker assessment

The only unrun items are the three listener-dependent verify drives that fail inside the nono sandbox with `listen EACCES: permission denied 127.0.0.1`. This is an environmental sandbox restriction, not a code or evidence defect: the benchmark CLI has passing mock-provider tests, offline replay was independently verified from saved scores, and live Clef results are committed. PASS with the listener drives recorded as **NOT VERIFIED** (Chief should rerun `drive mock-eval`, `drive benchmark`, and `drive visual-proof` outside nono before merge/CI).

## Result counts

- PASS: 4 checklist areas (all sub-checks passed)
- FAIL: 0
- NOT VERIFIED (environment): listener-dependent verify drives (`drive mock-eval`, `drive benchmark`, `drive visual-proof`)

VERDICT: PASS
