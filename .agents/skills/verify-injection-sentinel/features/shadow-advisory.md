# shadow-advisory

Proves the opt-in advisory shadow mode (`src/shadow.ts`, `src/eval/shadow-report.ts`, and
`src/cli.ts shadow` / `shadow report`) against a deterministic offline mock provider. The drive
uses `scripts/mock-fetch-preload.mjs` at the fetch boundary so it exercises the real CLI and
HTTP provider serialization without binding a localhost socket. The shadow mode only records
advisory decisions; it never blocks the caller.

## Command

```sh
VERIFY_RUN_ID=<run-id> bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive shadow
```

The driver sets `NODE_OPTIONS=--import scripts/mock-fetch-preload.mjs`, which answers only
`http://mock.invalid` with the same Clef/judge responses as the mock server, then runs:

```sh
node src/cli.ts shadow \
  --records .agents/skills/verify-injection-sentinel/scripts/mini-shadow-records.jsonl \
  --transport http --base-url http://mock.invalid \
  --judge openai-http --judge-base-url http://mock.invalid --judge-model mock/judge-eval \
  --out <evidence>/verify/shadow-advisory --budget-tokens 100000
```

A second identical run proves idempotency (no duplicate ids), a `--budget-tokens 1` run proves
the budget cap, and `node src/cli.ts shadow report` checks both the configurable PASS report
and the default 7-day FAIL report.

Expected exit: 0 for every run, including quarantine decisions and the default FAIL report.

## Assertions

- `shadow-log.jsonl` has one JSON line per input record with `id`, `timestamp`, `decision`,
  `reasons`, `trigger`, `score`, `tokensIn`, `tokensOut`, `durationMs`; the mock attack
  quarantines, the benign record allows, the uncertain quoted record triggers the judge and
  allows via the run-8 judge-data override; no `error` field.
- `shadow-summary.json` records `processed: 3`, `errors: 0`, decisions `allow: 2`,
  `quarantine: 1`, `budget_exhausted: false`, and the run-8 candidate (`judgePromptVariant:
  v2`, `judgeTriggerProfile: broad`, `judgeDataPreQuarantine: 1`).
- The duplicate rerun appends nothing (`processed: 0`, `skippedDuplicate: 3`, 3 log rows).
- The budget-1 run records `budget_exhausted: true`, processes 1 record, and skips 2.
- The report prints `SHADOW GATE: PASS` for the mock-shaped criteria with labels, computes
  `attackNonAllow=1.0000` and `benignReview=0.0000`, and the default 7-day report prints
  `SHADOW GATE: FAIL`. Both carry the owner budget/sign-off note.

## Failure condition

Any nonzero exit, duplicate append, missing schema field, wrong advisory decision, budget not
recorded, missing/incorrect report arithmetic, or missing note fails the drive. The shadow
harness never proves classifier quality and never enables blocking enforcement.
