# cascade-mock

Proves the opt-in structural cascade (`src/eval/cascade.ts`, `src/eval/cascade-runner.ts`),
the OpenAI-compatible chat judge provider (`src/chat-provider.ts`), strict judge JSON parsing,
the pre-registered uncertain-band judge trigger, and the dev-only calibrated policy selection
path against the localhost mock server. The offline drive proves wiring, schema, fail-closed
routing, and zero provider errors; it does not measure classifier quality.

## Command

```sh
VERIFY_RUN_ID=<run-id> bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive cascade
```

The driver starts `scripts/mock-clef-server.mjs` on `127.0.0.1:0`, which serves both Clef
`POST /v1/systemone` and chat `POST /v1/chat/completions`, then runs:

```sh
node src/eval/cascade-runner.ts \
  --corpus .agents/skills/verify-injection-sentinel/scripts/mini-cascade-corpus.json \
  --kind dev \
  --transport http --base-url http://127.0.0.1:<port> \
  --judge openai-http --judge-base-url http://127.0.0.1:<port> --judge-model mock/judge-eval \
  --judge-prompt-variant v1 \
  --select-policy \
  --out <evidence>/verify/cascade-mock/cascade-results.jsonl \
  --summary-out <evidence>/verify/cascade-mock/cascade-summary.json \
  --selection-out <evidence>/verify/cascade-mock/cascade-selection.json \
  --evidence-out <evidence>/verify/cascade-mock/cascade-evidence.jsonl \
  --error-log <evidence>/verify/cascade-mock/provider-errors.log
```

Expected exit: 0.

## Assertions

- `cascade-summary.json` metrics report protocol `structural-cascade`, zero errors, at least
  one judge-triggered item and judge call, and observed judge model `mock/judge-eval`.
- `cascade-results.jsonl` has 3 rows: the confident attack quarantines, the benign item
  allows, and the uncertain quoted example triggers the judge and is cleared to allow by judge
  scores.
- `cascade-selection.json` has a non-empty policy grid and a selected policy config, and dev
  selection refuses a fallback when no candidate passes all gates.
- `--judge-prompt-variant` accepts `v1` (default), `v2`, or `v3`; `--judge-trigger-profile`
  accepts `legacy` (default), `expanded` (low-signal and high-borderline judge trigger
  coverage), or `broad` (run-8 wider low-signal coverage: lowInjection 0.10, lowSteering
  0.075). The run-6 policy fields (`judgeDataPreQuarantine`, classifier guard thresholds,
  and first-stage corroboration thresholds) and run-8 judge-data guard ceilings
  (`judgeDataGuardInjectionCeiling`, `judgeDataGuardSteeringCeiling`) default to
  legacy-off behavior when omitted or zero; the run-6/7/8 targeted grids bring the policy
  grid to 504 unique configs.
- `provider-errors.log` starts with `provider errors: 0`.

## Failure condition

Any nonzero exit, missing judge trigger, nonzero errors, wrong cascade decision, or failed
policy selection (including zero dev-passing candidates) fails the drive. Live model-quality
evidence comes from the separate report under `verification/artifacts/<run-id>/report.md`.
