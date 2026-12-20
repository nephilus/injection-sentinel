# protocol-bakeoff

Proves the binary yes/no protocol bake-off and bounded candidate runner (`src/eval/protocol.ts`,
`src/eval/protocol-bakeoff.ts`) against the localhost mock Clef server. The offline drive proves
wiring, custom question-spec serialization, caching, batched vs separate call counts, summaries,
calibration diagnostics, and zero provider errors; it does not measure classifier quality.

## Command
```sh
VERIFY_RUN_ID=<run-id> bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive protocol-bakeoff
```
The driver starts `scripts/mock-clef-server.mjs` on `127.0.0.1:0`, which answers standard and
`bin_*` question ids, then runs:
```sh
node src/eval/protocol-bakeoff.ts \
  --dev .agents/skills/verify-injection-sentinel/scripts/mini-corpus.json \
  --no-benchmark --split dev \
  --out-dir <evidence>/verify/protocol-bakeoff-mock \
  --transport http --base-url http://127.0.0.1:<port>
```
Expected exit: 0.

## Assertions
- `bakeoff-summary.json` contains `baseline-all-8`, `score-only-6`, `binary-batched`, and
  `binary-separate`, each with dev metrics, zero errors, and a non-empty `calibration` map.
- `binary-batched` makes 1 provider call per item (2 total); `binary-separate` makes 6 calls per
  item (12 total).
- `bakeoff-results.jsonl` has 8 rows (4 protocols x 2 mini-corpus items), with binary-batched
  attack quarantined.
- `provider-errors.log` starts with `provider errors: 0`.

## Failure condition
Any missing protocol, nonzero error count, missing calibration diagnostics, wrong call counts,
or nonzero exit fails the drive. Live model-quality evidence comes from the separate `ssh:aorus1`
Clef run documented in the report under `verification/artifacts/<run-id>/`.

## Live runs
Use `--transport ssh --ssh-host aorus1 --split both` for the dev and held-out bake-off; use
`--candidates <file.json> --split dev` for bounded hillclimb iterations, then `--split benchmark`
once for final confirmation. Candidate files may contain at most 8 entries. Only authored public
fixtures may be sent; no secrets on argv/logs.
