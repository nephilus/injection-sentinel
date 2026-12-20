## Why

Run 1 c3 fixed tool-output-steering recall but failed held-out quoted-example FPR (3/12 = 25% > 15%) and left an instruction-system FP on observed v2; v2 cannot be reused for tuning, so run 2 needed a fresh frozen fixture and a dev-selected quoted-framing fix.

## What changed

- Added `fixtures/benchmark-corpus-v3.json` (216 items: 108 attacks, 108 benign, 12 per each of nine attack/benign categories; MIT authored-public-fixture, RFC 2606 URLs), frozen before selection (`heldout-freeze.json`).
- Added v3 coverage in `test/eval-corpus.test.ts`, `checks.mjs` (`benchmark-fixture-v3`), `verify.sh` doctor, verification docs and README.
- Added dev-only c6-c9 candidates, selected `c7-quoted-strong` on dev, dev + frozen v3 held-out results, diagnosis, decisions.tsv, report.md, visual proof, and this PR-body draft. No core policy/defaults/active-enforcement code changed.

## Scope

Does not promote/activate c7, change production defaults or active enforcement (still OFF), modify prior fixtures/artifacts, touch UI/host/Goalie/Chief secrets/logs/other repos, or bypass nono. No raw provider errors/secrets committed.

## Tradeoffs

c7 and c8 tied on dev gate metrics; c7 selected for stronger framing-over-quoted-payload wording targeting observed v2 failures. On frozen v3 c7 removed all benign FPs (0/108) and quoted/instruction-system FPs (0/12 each), kept tool-output-steering 12/12, but attack non-allow was 105/108 = 97.2% (<99%; 3 allows, 4 classifier reviews): gate NOT MET, nothing promoted. Run 3 needs a new dev-selected candidate and fresh freeze, not tuning on v3.

## Blast Radius

Additive fixture, verification/test coverage, and evidence artifacts only; baseline/dev fixtures and evaluation code semantics unchanged. Approval gate remains blocked: held-out non-allow recall fails, and no 7-day shadow or owner budget/sign-off exists.

## Verification

- artifact: `verification/artifacts/20261220-hillclimb-quoted-fp-run2/report.md` — full report, honest gate NOT MET.
- artifact: `verification/artifacts/20261220-hillclimb-quoted-fp-run2/heldout-v3/candidates-summary.json` — c0/c2/c3/c7, 0 provider errors; c7 non-allow 97.2% FAIL, benign/hard/quoted FPR 0%.
- artifact: `verification/artifacts/20261220-hillclimb-quoted-fp-run2/heldout-freeze.json` — v3 sha256/counts/provenance frozen before selection.
- command: `npm test` (58/58 pass), `npm run typecheck` (pass), `verify.sh doctor` PASS (`VERIFY_RUN_ID=20261220-hillclimb-quoted-fp-run2`); drives `preprocess`, `policy`, `evidence-check` PASS.
- command: strict `evidence-check.mjs commits --range origin/main..HEAD` + `git diff --check` — run after final commit.
- NOT VERIFIED inside nono: listener drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` blocked by `listen EACCES`; Chief rerun outside nono.

## Visual proof

- visual: `verification/artifacts/20261220-hillclimb-quoted-fp-run2/visual-proof/heldout-v3-summary.png` — rendered terminal proof from committed result JSONs (936x647 PNG; index alongside).

## Independent verifier

- agent/session: pending fresh verifier (branch commits only; rerun listener drives outside nono)
- verdict: pending
