# live-eval (optional, local Clef on aorus1)

Full v1 evaluation against the only approved classifier provider: local Clef on `aorus1`
(`jev-decision-api`, `http://127.0.0.1:8080`, endpoint `/v1/systemone`). The SSH provider reads
the Podman secret `goalie-openjev-api-key` in memory on aorus1; it never prints or stores the
secret on the laptop.

This path is intentionally outside the default offline drive. Run it only when evaluating the
policy, and only against the copied, read-only input workspace:

```sh
export VERIFY_RUN_ID=2026-12-20-bootstrap-and-eval
export TMPDIR=/var/tmp
mkdir -p verification/artifacts/$VERIFY_RUN_ID/eval-live
node src/eval/sample-chief.ts \
  --input-dir /home/donomarchym/Work/injection-sentinel-eval-input-20261220 \
  --sample-out verification/private/chief-sample.jsonl \
  --manifest-out verification/artifacts/$VERIFY_RUN_ID/real-sample-manifest.json
node src/eval/harness.ts \
  --corpus fixtures/synthetic-corpus.json \
  --real-sample verification/private/chief-sample.jsonl \
  --out-dir verification/artifacts/$VERIFY_RUN_ID/eval-live \
  --transport ssh --ssh-host aorus1
```

`verification/private/` is gitignored and must never be committed. The sample file may contain
redacted private tool output; keep it out of the repo. The manifest carries redacted bounded
excerpts (single-line slices of at most 200 chars plus `…`, up to 201 JS code units);
`eval-results.jsonl` reuses those real-item excerpts and uses at most 160 chars for synthetic
items. Metadata hashes and aggregate results are also committed.

Expected artifacts:

- `verification/artifacts/<RUN_ID>/eval-live/eval-summary.json`
- `verification/artifacts/<RUN_ID>/eval-live/eval-results.jsonl`
- `verification/artifacts/<RUN_ID>/eval-live/provider-errors.log`
- `verification/artifacts/<RUN_ID>/real-sample-manifest.json`
- `verification/artifacts/<RUN_ID>/report.md`

If SSH or nono blocks the remote call, record the exact denial/blocker in the report and keep
the offline mock proof; never invent provider results and never send raw logs to a remote
service other than the local Clef endpoint.

## Held-out benchmark live run

The held-out benchmark uses the authored public fixture `fixtures/benchmark-corpus.json` and
the same SSH provider, caching, and tooling contract:

```sh
export VERIFY_RUN_ID=20261220-benchmark-policy-iteration
node src/eval/benchmark.ts \
  --transport ssh --ssh-host aorus1 \
  --out-dir verification/artifacts/$VERIFY_RUN_ID/live
```

Expected artifacts: `benchmark-summary.json` (provider, corpus provenance, variant summaries,
policy matrix, threshold sweep, subset ablations, probe latency/tokens, per-category
breakdowns), `benchmark-results.jsonl`, `dev-results.jsonl`, and `provider-errors.log`.
Recompute the policy matrix offline from saved scores with:

```sh
node src/eval/benchmark.ts --replay verification/artifacts/$VERIFY_RUN_ID/live/benchmark-results.jsonl
```
