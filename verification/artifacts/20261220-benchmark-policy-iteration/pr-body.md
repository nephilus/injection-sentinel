## Finish condition

Held-out benchmark, policy-iteration tooling, live Clef (`ssh:aorus1`) results, held-out-vs-dev
comparison, and an explicit active-mode gate/shadow plan are committed with reproducible
evidence; production defaults and active enforcement remain unchanged.

## Why

The v1 80-item synthetic evaluation cannot show whether the draft policy generalizes to harder
unseen attacks and benign lookalikes, and it was not ready for active enforcement (42.6%
quarantine recall, 18.2% benign FPR). The owner needs a held-out benchmark and a systematic
policy matrix to decide when a one-week shadow run and active mode are justified.

## What changed

- Added `fixtures/benchmark-corpus.json` (124 authored public held-out items: 60 attacks,
  64 benign, 10 hard lookalikes) and benchmark loader/validation in `src/eval/corpus.ts`.
- Added `src/eval/benchmark.ts` and policy-matrix/threshold-sweep/ablation metrics in
  `src/eval/metrics.ts`, plus tests and verification-skill feature docs/drive.
- Ran live local Clef on `aorus1` (`ssh:aorus1`) and committed aggregate results and report under
  `verification/artifacts/20261220-benchmark-policy-iteration/`.

## Scope

Does not enable active enforcement, change production policy defaults, deploy to UI/host, touch
Chief logs, or start the week-long shadow run. No secrets or raw logs are committed.

## Tradeoffs

Draft defaults retain 60.0% held-out quarantine recall but 28.1% benign FPR. The best next
candidate (`no-severity-gate`, `reviewScore=0.5`, gating-6) raises quarantine recall to 88.3%
and lowers benign FPR to 21.9% (hard-lookalike 20%), but still fails the active gate, especially
quoted examples (87.5% FPR) and benign quarantine (12.5%). Threshold-only changes cannot fix the
quoted-example false positives; quote/context-aware handling is the next iteration.

## Blast Radius

Only the fixture, evaluation tooling, tests, and project verification skill changed; production
CLI/policy/provider paths are unchanged. Existing 80-item dev corpus and v1 report are untouched.

## Verification

- artifact: `verification/artifacts/20261220-benchmark-policy-iteration/report.md` — full held-out/dev metrics, policy matrix, gate, shadow plan, verification status.
- artifact: `verification/artifacts/20261220-benchmark-policy-iteration/live/benchmark-summary.json` — live Clef (`ssh:aorus1`) benchmark output, 0 provider errors.
- command: `npm test` — 49/49 tests pass; `npm run typecheck` pass; verify skill `doctor`, `drive preprocess`, `drive policy`, `drive evidence-check` pass.
- artifact: `verification/artifacts/20261220-benchmark-policy-iteration/live/provider-errors.log` — `provider errors: 0`.

## Visual proof

- visual: `verification/artifacts/20261220-benchmark-policy-iteration/visual-proof/live-benchmark-summary.png` — rendered terminal proof of live held-out benchmark and candidate metrics.

## Independent verifier

- agent/session: pending fresh verifier (local commits only; verifier to rerun listener drives outside nono)
- verdict: pending

## Deferrals

- Listener-dependent verify drives (`mock-eval`, `benchmark`, `visual-proof`) blocked inside nono
  by `listen EACCES: permission denied 127.0.0.1`; Chief must rerun outside nono.
- Week-long read-only shadow run and any active-mode/default change deferred until owner decision
  and benchmark gate pass (currently NOT MET).

## Layer

Layer 1 (fixture/tooling/verification skill); no production defaults or enforcement layer change.
