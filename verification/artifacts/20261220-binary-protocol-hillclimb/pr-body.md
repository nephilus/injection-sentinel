## Finish condition

Committed branch, artifacts, and PR-body draft proving the binary yes/no protocol bake-off
against the frozen dev 80 + held-out 124 corpora, a bounded dev-only hillclimb, live Clef
(`ssh:aorus1`) results with 0 provider errors, tests/typecheck, visual proof, decision trail,
and an honest PASS/FAIL/NOT VERIFIED gate report; production defaults and active enforcement
remain unchanged.

## Why

The owner found yes/no classification better than choosing among many labels, and the prior
11-way technique (64.5%) and 5-way severity (72.6%) diagnostics were weak while the severity gate
hurt recall. The current draft all-8 protocol had 60.0% held-out quarantine recall and 28.1%
benign FPR, far from the active-enforcement gate.

## What changed

- Added `src/eval/protocol.ts` and `src/eval/protocol-bakeoff.ts`: binary yes/no question specs
  over the existing `/v1/systemone` contract, batched vs separate call modes, candidate runner
  (max 8), caching, calibration/Brier, per-category metrics, latency/tokens, fail-closed handling.
- Extended provider payload/response plumbing for custom question specs and caching keys, with
  new unit tests (`test/protocol.test.ts`, `test/provider.test.ts`).
- Added verify skill feature doc/check/drive and mock-server binary question support.
- Committed live aggregate artifacts, report, decisions.tsv, candidate files, visual proof, and
  this PR-body draft under `verification/artifacts/20261220-binary-protocol-hillclimb/`.

## Scope

Does not change production defaults or active enforcement (still OFF), UI/host/Goalie/Chief
logs/secrets, fixtures/corpora, or prior artifacts. No raw logs/secrets committed; only authored
public fixtures sent to local Clef via `ssh:aorus1`; no nono bypass.

## Tradeoffs

Selected `binary-batched` (six binary questions, one provider call per chunk, technique/severity
removed from decisioning). It beats `binary-separate` on benign FPR (1.6% vs 7.8% held-out),
quoted-example FPR (12.5% vs 37.5%), 6x fewer calls, and 1.6x fewer tokens; separate has lower
per-call p95 (60 ms vs 159 ms) but higher per-item cumulative p95 (355 ms vs 159 ms). The
dev-selected hillclimb candidate `c2-prompt-clarify-v2` cleared every dev gate metric but failed
held-out non-allow recall (96.7% vs ≥99%, 2 tool-output-steering allows); the unmodified
`binary-batched` default passes numeric held-out thresholds but fails dev safety thresholds.
Full active-enforcement gate remains NOT MET (needs ≥200-item frozen benchmark, 7-day shadow,
owner budget/sign-off).

## Blast Radius

Evaluation-only changes plus additive custom question-spec plumbing; existing question ids,
default policy thresholds, assess/CLI behavior, and enforcement mode are unchanged. All prior
artifacts and corpora are preserved.

## Verification

- artifact: `verification/artifacts/20261220-binary-protocol-hillclimb/report.md` — full bake-off, hillclimb, calibration, gate checklist, blockers.
- artifact: `verification/artifacts/20261220-binary-protocol-hillclimb/bakeoff/bakeoff-summary.json` — live Clef 4-protocol dev+held-out results, 0 provider errors.
- artifact: `verification/artifacts/20261220-binary-protocol-hillclimb/confirm-heldout/candidates-summary.json` — c2 held-out confirmation (non-allow 96.7%).
- command: `npm test` (56/56 pass), `npm run typecheck` (pass), verify `doctor` (pass), strict commit evidence + `git diff --check` (pass).
- command: `.agents/skills/verify-injection-sentinel/scripts/verify.sh drive protocol-bakeoff` — NOT VERIFIED inside nono (`listen EACCES 127.0.0.1`); Chief reruns outside nono.

## Visual proof

- visual: `verification/artifacts/20261220-binary-protocol-hillclimb/visual-proof/protocol-bakeoff-hillclimb.png` — rendered terminal proof from real live result files (index in same directory).

## Independent verifier

- agent/session: pending fresh verifier (branch commits only; verifier to rerun listener drive outside nono)
- verdict: pending

## Deferrals

- Listener-dependent `drive protocol-bakeoff` blocked inside nono; Chief reruns outside nono.
- Further hillclimb deferred to a fresh ≥200-item frozen held-out set; 7-day shadow and any active-mode/default change deferred pending owner decision and gate pass (currently NOT MET).

## Layer

Layer 1 (eval protocol/tooling + verification skill); no production defaults or enforcement change.
