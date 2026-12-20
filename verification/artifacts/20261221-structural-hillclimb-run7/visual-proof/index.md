# Visual proof — run 7/10 structural cascade hillclimb

- `report-summary.png` — terminal render of the committed aggregate dev selection, frozen v9 evaluation result/gate verdict, and verification status.
  - Captured: 2026-12-20T21:27Z (UTC)
  - Source: `report-summary.txt`, generated from committed JSON artifacts under `heldout-freeze.json`, `dev/dev-selection.json` (four run summaries), and `v9/v9-summary.json`.
  - Command: `~/.agents/pstack/enforce/capture-proof terminal --input verification/artifacts/20261221-structural-hillclimb-run7/visual-proof/report-summary.txt --out verification/artifacts/20261221-structural-hillclimb-run7/visual-proof/report-summary.png --title "injection-sentinel run 7/10 structural cascade: dev selection and frozen v9 result" --max-lines 80`
  - Size: 936×889 PNG, 136,053 bytes; validated by `checks.mjs png`; capture log in `../verify/capture-proof.log`.
  - Limits: terminal proof of aggregate artifacts, not a screenshot of a GUI. Listener-driven verify drives are NOT VERIFIED inside nono (`listen EACCES 127.0.0.1`); no live provider UI exists. No secrets, raw provider payloads, or PII are shown.
