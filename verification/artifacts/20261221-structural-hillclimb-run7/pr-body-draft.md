# eval(cascade): structural hillclimb run 7/10 opt-in trigger/corroboration candidates (held-out basic gate FAIL, full active gate NOT MET)

## Finish condition
Local branch `feat/structural-hillclimb-run7` from main `d3523c4` with frozen v9 committed before candidates, opt-in cascade/trigger/policy changes and tests, pre-registered dev-only selection with no fallback, at most one frozen v9 evaluation if dev passed, honest report/evidence/logs/visual proof/PR body draft, strict evidence, diff-check clean, `check-repo-ready --ship` READY. No push/PR/merge/promotion.

## Why
Run 6/8 on v8 reached 95.37% held-out attack recall with 0.93% benign FPR. Aggregate diagnosis showed judge-live-only attacks suppressed by first-stage corroboration thresholds, one low-signal attack below the judge band, and one benign first-stage quarantine FP before the judge ran. A fresh frozen v9 fixture prevents tuning on burned or inspected held-out data.

## What changed
Added opt-in `expanded` judge trigger profile (low-signal injection/steering and high-injection borderline coverage), added 64 run-7 targeted corroboration/guard policy configs (456 unique total) and policy-JSON tie-break in `src/eval/cascade.ts`; added `--judge-trigger-profile legacy|expanded` in `src/eval/cascade-runner.ts` (defaults unchanged). Added tests, v9 fixture + freeze manifest, verify-skill v9 fixture/doctor checks/docs, README note, and run artifacts under `verification/artifacts/20261221-structural-hillclimb-run7/`.

## Scope
Opt-in cascade/judge/policy evaluation only. Production defaults, `DEFAULT_BINARY_POLICY`, default protocol behavior, enforcement, UI, host, and other repos untouched. Held-out v1-v8 and dev fixtures unchanged (v9 added only).

## Tradeoffs
- Selected `v2-expanded` on a complete dev tie (same metrics/distance as `v2-legacy`) per pre-registered targeted-coverage tie preference.
- Expanded trigger profile makes more judge calls (46 vs 38 on dev; 119 on v9); it cleared benign FPs but exposed one judge data-override miss on v9.
- No new judge prompt variant was added; v2 kept as control/targeted prompt.

## Blast Radius
Default production path unchanged (trigger profile defaults to legacy, new policy fields default legacy/off, v1 prompt default). Unit tests cover legacy default behavior, expanded trigger boundaries, corroboration/pre-quarantine guards, 456-config grid, and v9 fixture shape/overlap/freeze hash. Real SSH dev/v9 runs recorded zero provider errors; listener drives were not runnable under nono and are reported NOT VERIFIED.

## Verification
- artifact: `verification/artifacts/20261221-structural-hillclimb-run7/report.md` — freeze proof, pre-registration, dev selection, single frozen v9 result (attack non-allow 106/108 = 98.15% FAIL >=99%; benign FPR 0/108; hard 0/12; quoted 0/12; errors 0; full active gate NOT MET).
- artifact: `verification/artifacts/20261221-structural-hillclimb-run7/heldout-freeze.json` — v9 sha256 `2b150e06b7e6bade7161e8437ee913225c4797da00f39501317418505cbff11b`, 216 items, zero overlap, frozen before candidate commit.
- artifact: `verification/artifacts/20261221-structural-hillclimb-run7/dev/dev-selection.json` — 4 pre-registered runs; 36/456, 36/456, 72/456, 72/456 passing configs; deterministic selection of v2 + expanded, no fallback.
- artifact: `verification/artifacts/20261221-structural-hillclimb-run7/v9/v9-summary.json` — single frozen v9 evaluation aggregate and gate failure reasons.
- command: `npm test` — PASS 90/90; `npm run typecheck` — PASS; `verify.sh doctor` — PASS; offline `preprocess`/`policy` drives — PASS; `npm run build` — NOT DEFINED (NOT VERIFIED).
- artifact: `verification/artifacts/20261221-structural-hillclimb-run7/verify/listener-drives.log` — listener verify drives mock-eval, benchmark, protocol-bakeoff, cascade, visual-proof NOT VERIFIED (`listen EACCES 127.0.0.1` in nono / dependent summary absent).
- command: `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict`; `git diff --check origin/main...HEAD`; `check-repo-ready.sh <worktree> --ship` — logs under `verify/`.

## Visual proof
- visual: `verification/artifacts/20261221-structural-hillclimb-run7/visual-proof/report-summary.png` — rendered terminal proof of dev selection, frozen v9 result/gate verdict, and verification status (936×889 PNG, 136,053 bytes; `index.md` alongside with command/time/limits).

## Independent verifier
- agent/session: pending fresh independent verifier assigned by Chief (did not write this change)
- verdict: pending — builder makes no PASS claim; Chief/fresh verifier must run and fill this section.

## Deferrals
- Independent verifier verdict pending and intentionally left for Chief/fresh verifier; no builder PASS claim.
- Listener verify drives NOT VERIFIED inside nono (`listen EACCES 127.0.0.1` / dependent summary absent); no bypass attempted.
- `npm run build` NOT VERIFIED (no build script).
- Full active enforcement gate NOT MET: held-out basic recall failed (98.15% < 99%); only run 7/10 was authorized.
- Production defaults/active enforcement remain OFF; no promotion, push, PR, or merge.

## Layer
2 — evaluation/verification mechanics and repo verification-skill checks; production runtime defaults and enforcement layer unchanged.
