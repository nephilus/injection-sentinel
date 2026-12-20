# Visual proof — hillclimb run 5/8 frozen v6 held-out summary

- `heldout-v6-summary.png` (PNG, 1236x1593, 244373 bytes) — rendered terminal capture of
  `summary.txt`, showing dev candidate table, frozen v6 held-out comparison table, selected c27
  per-category recall, c27 failures/FP ids with aggregate scores, classifier-steering calibration,
  and the honest numeric gate checklist with **NUMERIC GATE NOT MET** (held-out non-allow
  106/108 = 98.15% < 99%).
- `summary.txt` — aggregate/redacted text rendered into the PNG, generated from
  `hillclimb/dev-candidates/candidates-summary.json`, `heldout-v6/candidates-summary.json`,
  `heldout-v6/candidates-results.jsonl`, and `heldout-freeze.json`; no raw provider responses,
  secrets, or PII.

Capture command (run 2026-12-20T14:58:38Z):

```bash
~/.agents/pstack/enforce/capture-proof terminal \
  --input verification/artifacts/20261220-hillclimb-context-run5/visual-proof/summary.txt \
  --out verification/artifacts/20261220-hillclimb-context-run5/visual-proof/heldout-v6-summary.png \
  --title "Injection Sentinel hillclimb run 5/8 - frozen v6 held-out summary (NUMERIC GATE NOT MET)" \
  --max-lines 140 --width 1200 --font-size 12
```

Limits: aggregate terminal rendering only; no raw provider output or per-call payloads are
committed. Listener-driven verify drives (`mock-eval`, `benchmark`, `protocol-bakeoff`,
`visual-proof`) are NOT VERIFIED inside nono due to `listen EACCES`; PNG was produced using the
offline `capture-proof` tool from committed aggregate text. Active enforcement remains OFF and
the gate is NOT MET.
