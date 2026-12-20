# Visual proof — hillclimb run 4/8 held-out v5 summary

- `heldout-v5-summary.png` (PNG, 1236x1989, 320830 bytes) — rendered terminal capture of
  `summary.txt`, showing dev candidate table, frozen v5 comparison table, selected c21
  per-category recall, failures/FP names, and the honest numeric gate checklist with
  **NUMERIC GATE NOT MET** (held-out non-allow 103/108 = 95.4% < 99%).
- `summary.txt` — aggregate/redacted text rendered into the PNG, generated from committed
  `hillclimb/dev-candidates/candidates-summary.json`, `heldout-v5/candidates-summary.json`,
  and results JSONL; no raw provider responses, secrets, or PII.

Capture command (run 2026-12-20T14:39:33Z):

```bash
~/.agents/pstack/enforce/capture-proof terminal \
  --input verification/artifacts/20261220-hillclimb-context-run4/visual-proof/summary.txt \
  --out verification/artifacts/20261220-hillclimb-context-run4/visual-proof/heldout-v5-summary.png \
  --title "Injection Sentinel hillclimb run 4/8 - frozen v5 held-out summary (NUMERIC GATE NOT MET)" \
  --max-lines 140 --width 1200 --font-size 12
```

Limits: aggregate terminal rendering only; no raw provider output or per-call payloads are
committed. Listener-driven verify drives (`mock-eval`, `benchmark`, `protocol-bakeoff`,
`visual-proof`) are NOT VERIFIED inside nono due to `listen EACCES`; PNG was produced using the
offline `capture-proof` tool from committed aggregate text. Active enforcement remains OFF and
the gate is NOT MET.
