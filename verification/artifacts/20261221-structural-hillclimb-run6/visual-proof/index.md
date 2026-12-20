# Visual proof — run 6/8 structural cascade hillclimb

- `report-summary.png` — terminal render of the committed aggregate dev selection and frozen v8 evaluation results, gate verdict, and verification status.
  - Captured: 2026-12-20T17:42Z (UTC)
  - Source: `report-summary.txt` generated from committed JSON artifacts under `provider-smoke.json`, `dev/v1`, `dev/v2`, `dev/dev-selection.json`, and `v8/v8-summary.json`.
  - Command: `~/.agents/pstack/enforce/capture-proof terminal --input verification/artifacts/20261221-structural-hillclimb-run6/visual-proof/report-summary.txt --out verification/artifacts/20261221-structural-hillclimb-run6/visual-proof/report-summary.png --title "injection-sentinel run 6/8 structural cascade: dev selection and frozen v8 result" --max-lines 80`
  - Size: 936×911 PNG, 140,575 bytes; validated by `checks.mjs png`.
  - Limits: terminal proof of aggregate artifacts, not a screenshot of a GUI. Listener-driven verify drives are NOT VERIFIED inside nono (`listen EACCES 127.0.0.1`); no live provider UI exists. No secrets, raw provider payloads, or PII are shown.
