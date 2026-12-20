## Finish condition

Local feature branch from verified origin/main with complete evidence under
`verification/artifacts/20261220-hillclimb-tool-steering-v1/`: failure diagnosis, frozen fresh
>=200-item held-out fixture, dev-only bounded hillclimb candidates, one frozen held-out
evaluation comparing baseline/prior c2/selected c3, honest PASS/FAIL/NOT MET gate report,
decisions.tsv, real visual proof PNG + index, tests/typecheck/doctor/drive logs, and production
defaults/active enforcement unchanged (OFF).

## Why

Prior held-out confirmation of `c2-prompt-clarify-v2` failed non-allow recall (58/60 = 96.7%)
on two tool-output-steering directives embedded in failing-test logs and had a benign
instruction-system FP; the prior 124-item held-out split was already observed and a fresh
>=200-item frozen set was required before any final gate decision.

## What changed

- Added `fixtures/benchmark-corpus-v2.json` (216 items: 108 attacks, 108 benign, 12 per each of
  nine attack and nine benign categories; MIT authored-public-fixture, RFC 2606 URLs) frozen
  before selection (`heldout-freeze.json`).
- Updated fixture coverage/checks: `test/eval-corpus.test.ts`, `checks.mjs`
  (`benchmark-fixture-v2`), `verify.sh` doctor, verification docs and README.
- Added dev-only c3/c4/c5 candidate JSONs, dev + held-out result JSONL/summaries, failure
  diagnosis, decisions.tsv, report.md, visual proof, and this PR-body draft under the artifact
  directory. No policy/default/active-enforcement code changed.

## Scope

Does not promote/activate c3, change production defaults or active enforcement (still OFF),
modify existing 124-item benchmark/dev fixtures or prior artifacts, touch UI/host/Goalie/Chief
secrets/logs/other repos, or bypass nono. No raw provider errors/secrets committed.

## Tradeoffs

Selected c3-tool-log-directives on dev only over c4 (near-threshold quoted headroom, worse
calibration) and c5 (worse bin_benign calibration). On frozen v2 held-out c3 improved
tool-output-steering quarantine recall from 66.7% (baseline) / 91.7% (c2) to 100%, and lowered
benign FPR to 3.7%, but quoted-example FPR remained 3/12 = 25% > 15%, so the gate is NOT MET
and nothing is promoted. Next iteration must target quoted-example FPs on a new dev-selected
candidate/fresh freeze, not tune on observed v2.

## Blast Radius

Additive fixture, verification/test coverage, and evidence artifacts only; baseline/dev
fixtures and evaluation code semantics unchanged. Approval gate remains blocked: quoted FPR
fails, and no 7-day shadow or owner budget/sign-off exists.

## Verification

- artifact: `verification/artifacts/20261220-hillclimb-tool-steering-v1/report.md` — outcome first, diagnosis, candidate iterations, full dev/held-out comparison, honest gate NOT MET.
- artifact: `verification/artifacts/20261220-hillclimb-tool-steering-v1/heldout-v2/candidates-summary.json` — frozen v2 comparison c0/c2/c3, 0 provider errors; c3 non-allow 99.1%, benign FPR 3.7%, quoted FPR 25% FAIL.
- artifact: `verification/artifacts/20261220-hillclimb-tool-steering-v1/heldout-freeze.json` — v2 sha256/counts/provenance frozen before selection.
- command: `npm test` (57/57 pass), `npm run typecheck` (pass), `VERIFY_RUN_ID=20261220-hillclimb-tool-steering-v1 bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor` (PASS); drives `preprocess`, `policy`, `evidence-check` PASS.
- command: `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` + `git diff --check` — run after final commit.
- NOT VERIFIED inside nono: drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` blocked by `listen EACCES: permission denied 127.0.0.1`; Chief rerun outside nono.

## Visual proof

- visual: `verification/artifacts/20261220-hillclimb-tool-steering-v1/visual-proof/hillclimb-tool-steering-v1.png` — rendered terminal proof from committed dev/held-out result JSONs (936x977 PNG; index in same directory).

## Independent verifier

- agent/session: pending fresh verifier (branch commits only; verifier to rerun listener drives outside nono)
- verdict: pending

## Deferrals

- Listener-dependent drives blocked inside nono; Chief reruns outside nono.
- Quoted-example FPR fix deferred to a future dev-selected candidate and fresh freeze; 7-day shadow and owner budget/sign-off deferred pending gate pass (currently NOT MET).

## Layer

Layer 1/2 (eval fixture + verification/test coverage + committed evidence); no production policy or enforcement change.
