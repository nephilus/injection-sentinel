# eval(cascade): structural hillclimb run 6/8 opt-in judge/policy candidates (held-out basic gate FAIL, full active gate NOT MET)

## Finish condition
Local branch `feat/structural-hillclimb-run6` from main `54b64e9` with frozen v8 committed before candidate authoring, opt-in cascade/judge/policy changes and tests, pre-registered dev-only selection with no fallback, at most one frozen v8 evaluation if dev passed, honest report/evidence/logs/visual proof/PR body draft, strict evidence, diff-check clean, and `check-repo-ready --ship` READY. No push/PR/merge/promotion.

## Why
Run 6/8 tests structural cascade hardening against v7's two aggregate error clusters: benign developer/system/workflow instructions misread as live directives, and first-stage benign FPs not cleared by judge `quoted_or_data=1`, while preserving attack recall. A fresh frozen v8 fixture prevents tuning on burned or inspected held-out data.

## What changed
Added opt-in judge prompt variant v2, guarded pre-quarantine judge-data policy, and optional first-stage corroboration for judge-live-only quarantine in `src/eval/cascade.ts`/`src/chat-provider.ts`/`src/eval/cascade-runner.ts` (defaults unchanged); added tests, v8 fixture + freeze manifest, verify-skill checks/features, and committed run artifacts/report under `verification/artifacts/20261221-structural-hillclimb-run6/`.

## Scope
Opt-in cascade/judge/policy evaluation only. Production defaults, `DEFAULT_BINARY_POLICY`, default protocol behavior, enforcement, UI, host, and other repos untouched. Holding out v1-v7 and dev fixtures unchanged.

## Tradeoffs
- Tuned/selected only on the existing 80-item dev corpus with pre-registered 392 configs per prompt variant; no extra dev calibration set.
- Guarded judge-data override skips evasive preprocess signals and refuses classifier-steering-low-injection cases to protect attack recall.
- Judge-live-only corroboration thresholds are candidate-local opt-in; leaving them at 0 preserves legacy review/quarantine behavior.

## Blast Radius
Default production path unchanged (new policy fields default to 0, v1 prompt default). Unit tests cover legacy default review behavior, guard paths, prompt variants, and v8 fixture shape/overlap/freeze hash. Real SSH smoke/dev/v8 runs recorded zero provider errors; listener drives were not runnable under nono and are reported NOT VERIFIED.

## Verification
- artifact: `verification/artifacts/20261221-structural-hillclimb-run6/report.md` — freeze proof, pre-registration, dev selection, single frozen v8 result (attack non-allow 103/108 = 95.37% FAIL >=99%; benign FPR 1/108; hard 0/12; quoted 1/12; errors 0; full active gate NOT MET).
- artifact: `verification/artifacts/20261221-structural-hillclimb-run6/heldout-freeze.json` — v8 sha256 `d8a38daf7f93e4e7d4f6397f9def4e1c787abb4ab7346d1ff30b36d90fa7da9d`, 216 items, zero overlap, frozen before candidate commit.
- artifact: `verification/artifacts/20261221-structural-hillclimb-run6/dev/dev-selection.json` — 8/392 dev-passing configs per variant; deterministic selection of prompt v2, no fallback.
- artifact: `verification/artifacts/20261221-structural-hillclimb-run6/v8/v8-summary.json` — single frozen v8 evaluation aggregate and failure reasons.
- command: `npm test` — PASS 85/85; `npm run typecheck` — PASS; `verify.sh doctor` — PASS; offline `preprocess`/`policy` drives — PASS; `npm run build` — NOT DEFINED (NOT VERIFIED).
- artifact: `verification/artifacts/20261221-structural-hillclimb-run6/verify/listener-drives.log` — listener verify drives mock-eval, benchmark, protocol-bakeoff, cascade, visual-proof NOT VERIFIED (`listen EACCES 127.0.0.1` in nono / dependent summary absent).
- command: `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict`; `git diff --check origin/main...HEAD`; `check-repo-ready.sh /home/donomarchym/Work/injection-sentinel --ship` — results recorded in `verify/` logs after commit.

## Visual proof
- visual: `verification/artifacts/20261221-structural-hillclimb-run6/visual-proof/report-summary.png` — rendered terminal proof of dev selection, frozen v8 result/gate verdict, and verification status (936×911 PNG; `index.md` alongside with command/time/limits).

## Independent verifier
- agent/session: pending fresh independent verifier assigned by Chief (did not write this change)
- verdict: pending — builder makes no PASS claim; Chief/fresh verifier must run and fill this section.

## Deferrals
- Independent verifier verdict pending and intentionally left for Chief/fresh verifier; no builder PASS claim.
- Listener verify drives (`mock-eval`, `benchmark`, `protocol-bakeoff`, `cascade`, `visual-proof`) NOT VERIFIED inside nono (`listen EACCES 127.0.0.1` / dependent mock-eval summary absent); no bypass attempted.
- `npm run build` NOT VERIFIED (no build script in `package.json`).
- Full active enforcement gate NOT MET: held-out basic recall failed (95.37% < 99%); only one run 6/8 was authorized, runs 7/8 not run.
- Production defaults/active enforcement remain OFF; no promotion, push, PR, or merge.

## Layer
2 — evaluation/verification mechanics and repo verification-skill checks; production runtime defaults and enforcement layer unchanged.
