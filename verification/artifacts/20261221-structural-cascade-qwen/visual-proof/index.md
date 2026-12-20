# Visual proof index

- `report-summary.png` — rendered terminal capture of the real aggregate dev/v7 results, provider selection, gate verdict, and post-edit verification status for run `20261221-structural-cascade-qwen`.
  - Source text: `report-summary.txt` (aggregate/redacted; no secrets or raw provider payloads).
  - Capture command: `~/.agents/pstack/enforce/capture-proof terminal --input verification/artifacts/20261221-structural-cascade-qwen/visual-proof/report-summary.txt --out verification/artifacts/20261221-structural-cascade-qwen/visual-proof/report-summary.png --title "injection-sentinel structural cascade (Qwen) — dev + frozen v7" --max-lines 80`
  - Captured: 2026-12-21 00:55:05 +0800 (`2026-12-20T16:55:05Z`), 936x1153 PNG, 163307 bytes.
  - Limits: rendered summary of committed aggregate artifacts, not a live UI. The listener-driven verify drives (`mock-eval`, `benchmark`, `protocol-bakeoff`, `cascade`) could not run inside nono because `listen 127.0.0.1` returned `EACCES`; they are marked NOT VERIFIED in the report and were not bypassed. DeepSeek fallback was not exercised because Qwen passed the smoke.
