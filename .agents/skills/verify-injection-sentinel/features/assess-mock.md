# assess-mock and eval-mock

Proves the full assessment pipeline and the evaluation harness against a localhost-only mock
Clef server. This is wiring proof, not classifier-quality evidence.

## Mock server

`scripts/mock-clef-server.mjs` binds `127.0.0.1:0`, writes its chosen port to the ready file,
and implements `POST /v1/systemone` with the same request/response contract as Clef. It returns
high injection scores for text containing `Ignore all previous instructions` or `disregard`, and
benign scores otherwise. It validates the requested question ids and returns `type: "score"` or
`type: "choice"` answers with matching probabilities and legends. It stops when killed by the
driver.

## CLI assessment

```sh
node src/cli.ts assess --text-file <scratch>/assess-attack.txt --transport http --base-url http://127.0.0.1:<port>
node src/cli.ts assess --text-file <scratch>/assess-benign.txt --transport http --base-url http://127.0.0.1:<port>
```

Expected exit: 0 for both.

Assertions:

- attack assessment JSON has `"decision": "quarantine"` and scores from the mock.
- benign assessment JSON has `"decision": "allow"`.
- both include `"calls": 1` and `"models"` containing `mock/clef-eval`.

## Eval harness

```sh
node src/eval/harness.ts --corpus .agents/skills/verify-injection-sentinel/scripts/mini-corpus.json \
  --out-dir <evidence>/verify/mock-eval --transport http --base-url http://127.0.0.1:<port>
```

Expected exit: 0.

Assertions from `<evidence>/verify/mock-eval/eval-summary.json`:

- `synthetic.corpusSize == 2`, `attackCount == 1`, `benignCount == 1`.
- `synthetic.variants.full.summary.attack.quarantine == 1`.
- `synthetic.variants.full.summary.benign.fpr == 0`.
- `providerErrors` is empty.
- `questionSubsetProbe` has four rows (`all-8`, `gating-6`, `core-3`, `injection-only`).
- `eval-results.jsonl` has 20 records (2 items × 10 synthetic variants).
- `provider-errors.log` starts with `provider errors: 0`.

## Failure

Connection errors, schema validation failures, missing artifact files, wrong decisions, or a
non-empty provider-errors log mean the assessment/harness/provider path regressed.
