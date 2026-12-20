# Visual proof index

- `live-eval-summary.png` — rendered terminal summary of the live v1 policy evaluation against local Clef on `aorus1`, generated from `eval-live/eval-summary.json` and `real-sample-manifest.json`. Shows synthetic attack/benign metrics, real 44-item flag rate, key ablations, and readiness statement.
  - Capture command: `~/.agents/pstack/enforce/capture-proof terminal --input /var/tmp/injection-sentinel-live-eval-proof.txt --out verification/artifacts/2026-12-20-bootstrap-and-eval/visual-proof/live-eval-summary.png --title "injection-sentinel live eval summary (local Clef)" --max-lines 60`
  - Capture timestamp: 2026-12-20 (local session); input summary generated from `eval-summary.json` generated at `2026-12-20T09:28:20.620Z`.
  - Limits: this is a rendered text summary of actual evaluation JSON, not a GUI screenshot; it does not show per-item results (see `eval-live/eval-results.jsonl`, `eval-live/eval-summary.json`, and `report.md`). Raw Chief logs are intentionally not shown or committed.

## Not produced

- `verify-drive.png` was **not produced**: the project verification skill's `drive mock-eval` feature failed at localhost listener bind under the active nono sandbox (`Error: listen EACCES: permission denied 127.0.0.1`; see `../verify/mock-server.log`), and `drive visual-proof` depends on that output. `doctor`, `drive preprocess`, `drive policy`, and `drive evidence-check` passed; see `../verify/` logs and `../report.md`.
