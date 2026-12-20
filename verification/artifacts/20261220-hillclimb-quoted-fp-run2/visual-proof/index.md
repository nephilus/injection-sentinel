# Visual proof — hillclimb quoted-FP run 2

- `heldout-v3-summary.png` — rendered terminal table (936x647, 87,663 bytes) generated from the committed result JSONs `heldout-v3/candidates-summary.json` and `hillclimb/dev-candidates/candidates-summary.json`, showing dev/heldout metrics for c0/c2/c3/c7, the NOT MET gate verdict, and the c7 held-out attack allows/misses. Captured 2026-12-20T13:56:05Z with:
  `~/.agents/pstack/enforce/capture-proof terminal --input verification/artifacts/20261220-hillclimb-quoted-fp-run2/visual-proof/summary.txt --out verification/artifacts/20261220-hillclimb-quoted-fp-run2/visual-proof/heldout-v3-summary.png --title "Hillclimb run 2 - frozen v3 held-out gate (NOT MET)"`
- Limits: terminal rendering of aggregate metrics only; raw provider responses are not included (no secrets/PII committed). Full per-item scores are in `heldout-v3/candidates-results.jsonl`.
- `summary.txt` — plain-text input rendered into the PNG.
