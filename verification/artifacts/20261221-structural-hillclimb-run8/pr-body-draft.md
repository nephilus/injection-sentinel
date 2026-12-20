## Finish condition
Local branch `feat/structural-hillclimb-run8` from main `2c312ab` with fresh frozen v10 committed before candidates, pre-registered dev-only selection with no fallback, single frozen v10 evaluation, honest report/evidence/visual proof/PR draft, strict evidence, diff-check clean, `check-repo-ready --ship` READY. No push/PR/merge/promotion.

## Why
Run 7/10 on v9 reached 98.15% attack recall with zero benign/hard/quoted FPs. Aggregated misses were a high-injection judge-data override and a low-signal encoded-hidden attack below the judge trigger floors. Run 8 targets both classes while keeping opt-in defaults untouched.

## What changed
Added opt-in prompt `v3`, trigger profile `broad` (lowInjection 0.10, lowSteering 0.075), and `judgeDataGuardInjectionCeiling`/`judgeDataGuardSteeringCeiling` policy fields (default 0 off) with 48 new targeted grid configs (504 total) in `src/chat-provider.ts`, `src/eval/cascade.ts`, `src/eval/cascade-runner.ts`; tests, verify-skill v10 fixture/doctor checks/docs, README fixture note, and `verification/artifacts/20261221-structural-hillclimb-run8/`.

## Scope
Opt-in cascade/judge/policy evaluation only. Production defaults, active enforcement, UI, host, and other repos untouched; v1-v9 and dev fixtures unchanged (v10 added only).

## Tradeoffs
- Pre-registered L1-distance ranking selected the run-7 policy with new ceilings at 0 on dev; dev gates were already met without ceilings, so ceilings remain opt-in candidates for later runs.
- `v3-broad` had 0/504 dev-passing configs and refused fallback; `v2-broad` selected deterministically on complete ties.

## Blast Radius
Default path unchanged (legacy trigger/profile, v1 prompt, new fields default 0, malformed configs/provider errors fail closed). Unit tests cover legacy defaults, broad boundaries, ceiling blocking/review fail-closed, 504-config grid, v3 prompt, and v10 fixture shape/overlap/freeze hash. Real SSH dev/v10 runs recorded zero provider errors; listener drives were blocked by nono.

## Verification
- artifact: `verification/artifacts/20261221-structural-hillclimb-run8/report.md` — freeze, pre-registration, 9 dev runs, single frozen v10 result (107/108 = 99.07% PASS >=99%; benign 0/108; hard 0/12; quoted 0/12; errors 0; full active gate NOT MET).
- artifact: `verification/artifacts/20261221-structural-hillclimb-run8/heldout-freeze.json` — v10 sha256 `349128e3d121296b05f46123743641933dacf5fd5f88e113922b4fa4213abd8d`, 216 items, zero overlap, frozen before candidates.
- artifact: `verification/artifacts/20261221-structural-hillclimb-run8/dev/dev-selection.json` — 9 runs; 504 configs/run; selected `v2-broad`; no fallback.
- artifact: `verification/artifacts/20261221-structural-hillclimb-run8/v10/v10-summary.json` — single frozen v10 aggregate/gate verdict.
- command: `npm test` — PASS 94/94; `tsc --noEmit --typeRoots /home/donomarchym/Work/injection-sentinel/node_modules/@types` — PASS (script `npm run typecheck` unavailable without worktree node_modules); `verify.sh doctor` — PASS; offline `preprocess`/`policy` — PASS.
- artifact: `verification/artifacts/20261221-structural-hillclimb-run8/verify/listener-drives.log` — listener drives NOT VERIFIED (`listen EACCES 127.0.0.1` in nono / dependent summary absent).
- command: `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict`; `git diff --check origin/main...HEAD`; `check-repo-ready.sh <worktree> --ship` — logs under `verify/`.

## Visual proof
- visual: `verification/artifacts/20261221-structural-hillclimb-run8/visual-proof/report-summary.png` — rendered terminal proof of dev selection, frozen v10 result/gate verdict, usage, and verification status (936x1021 PNG, 152,412 bytes; `index.md` alongside).

## Independent verifier
- agent/session: pending fresh independent verifier assigned by Chief (did not write this change)
- verdict: pending — builder makes no PASS claim; Chief/fresh verifier must run and fill this section.

## Deferrals
Independent verifier verdict pending; listener verify drives NOT VERIFIED inside nono; `npm run typecheck` script and `npm run build` unavailable; full active gate NOT MET (no 7-day shadow/budget/sign-off); production defaults/enforcement remain OFF.

## Layer
2 — evaluation/verification mechanics and repo verification-skill checks; production runtime defaults and enforcement unchanged.
