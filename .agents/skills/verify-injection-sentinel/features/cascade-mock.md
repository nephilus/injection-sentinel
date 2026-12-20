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
- `cascade-selection.json` has a non-empty policy grid and a selected policy config.
- `provider-errors.log` starts with `provider errors: 0`.

## Failure condition

Any nonzero exit, missing judge trigger, nonzero errors, wrong cascade decision, or failed
policy selection fails the drive. Live model-quality evidence comes from the separate report
under `verification/artifacts/<run-id>/report.md`.
