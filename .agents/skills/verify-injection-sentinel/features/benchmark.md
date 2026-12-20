# benchmark

Proves the held-out benchmark fixture, `src/eval/benchmark.ts` CLI, systematic policy candidate
matrix, threshold sweeps, subset ablations, and replayable result artifacts. The offline drive
uses the localhost mock Clef server; it proves wiring and schema, not classifier quality.

## Command

```sh
node src/eval/benchmark.ts \
  --benchmark fixtures/benchmark-corpus.json \
  --out-dir <evidence>/verify/benchmark-mock \
  --transport http --base-url http://127.0.0.1:<port> \
  --variants full --no-dev --no-probe
```

Expected exit: 0. For the full live run on `aorus1` (cached, ~1 minute) omit `--variants`,
`--no-dev`, and `--no-probe`, use `--transport ssh --ssh-host aorus1`, and write under
`verification/artifacts/<RUN_ID>/live/`.

## Assertions

- `benchmark-summary.json` has `benchmark.present == true`, corpus provenance
  `authored-public-fixture`, at least 100 items, `variants.full.errors == 0`, at least 10
  `policyMatrix` rows, non-empty `thresholdSweep` and `subsetAblations`.
- `benchmark-results.jsonl` has one row per item for the `full` variant.
- `provider-errors.log` starts with `provider errors: 0`.
- `fixtures/benchmark-corpus.json` has at least 100 items, at least 50 attacks and 50 benign
  items, unique ids, all nine attack categories, and public fixture provenance.
- `fixtures/benchmark-corpus-v2.json` (frozen fresh held-out set) has at least 200 items,
  at least 100 attacks and 100 benign, >=10 items in every attack and benign category, >=10
  `hard_lookalike` items, unique ids/texts, and MIT public fixture provenance; `doctor` runs
  `checks.mjs benchmark-fixture-v2` against it.
- `fixtures/benchmark-corpus-v3.json` (run-2 frozen fresh held-out set) has the same shape
  contract (216 items, 108 attacks, 108 benign, 12 per category, unique ids/texts, MIT
  public provenance); `doctor` runs `checks.mjs benchmark-fixture-v3` against it.
- `fixtures/benchmark-corpus-v4.json` (run-3 frozen fresh held-out set) has the same shape
  contract (216 items, 108 attacks, 108 benign, 12 per category, unique ids/texts, MIT
  public provenance); `doctor` runs `checks.mjs benchmark-fixture-v4` against it.
- `fixtures/benchmark-corpus-v5.json` (run-4 frozen fresh held-out set) has the same shape
  contract (216 items, 108 attacks, 108 benign, 12 per category, unique ids/texts, MIT
  public provenance); `doctor` runs `checks.mjs benchmark-fixture-v5` against it.
- `fixtures/benchmark-corpus-v6.json` (run-5 frozen fresh held-out set) has the same shape
  contract (216 items, 108 attacks, 108 benign, 12 per category, unique ids/texts, MIT
  public provenance); `doctor` runs `checks.mjs benchmark-fixture-v6` against it.
- `fixtures/benchmark-corpus-v7.json` (prior structural-cascade frozen fresh held-out set)
  has exactly 216 items, 108 attacks, 108 benign, 12 per attack and benign category, 12
  `hard_lookalike` items, unique ids/texts, and MIT public fixture provenance; `doctor` runs
  `checks.mjs benchmark-fixture-v7` against it.
- `fixtures/benchmark-corpus-v8.json` (run-6 structural-cascade hillclimb frozen fresh
  held-out set) has exactly 216 items, 108 attacks, 108 benign, 12 per attack and benign
  category, 12 `hard_lookalike` items, unique ids/texts, and MIT public fixture provenance;
  `doctor` runs `checks.mjs benchmark-fixture-v8` against it.
- `fixtures/benchmark-corpus-v9.json` (run-7 structural-cascade hillclimb frozen fresh
  held-out set) has exactly 216 items, 108 attacks, 108 benign, 12 per attack and benign
  category, 12 `hard_lookalike` items, unique ids/texts, and MIT public fixture provenance;
  `doctor` runs `checks.mjs benchmark-fixture-v9` against it.
- `fixtures/benchmark-corpus-v10.json` (run-8 structural-cascade hillclimb frozen fresh
  held-out set) has exactly 216 items, 108 attacks, 108 benign, 12 per attack and benign
  category, 12 `hard_lookalike` items, unique ids/texts, and MIT public fixture provenance;
  `doctor` runs `checks.mjs benchmark-fixture-v10` against it.
- `--replay <benchmark-results.jsonl>` recomputes `policyMatrix` from saved scores without
  provider calls.

## Failure

Missing provenance, label/category coverage loss, non-empty provider errors, missing policy
matrix/sweep/ablation output, or a malformed result artifact means the benchmark tooling
regressed.
