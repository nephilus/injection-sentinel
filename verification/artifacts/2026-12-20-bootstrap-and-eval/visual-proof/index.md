# Visual proof index

- `live-eval-summary.png` — rendered terminal summary of the live v1 policy evaluation against local Clef on `aorus1`, generated from `eval-live/eval-summary.json` and `real-sample-manifest.json`. Shows synthetic attack/benign metrics, real 44-item flag rate, key ablations, and readiness statement.
  - Capture command: `~/.agents/pstack/enforce/capture-proof terminal --input /var/tmp/injection-sentinel-live-eval-proof.txt --out verification/artifacts/2026-12-20-bootstrap-and-eval/visual-proof/live-eval-summary.png --title "injection-sentinel live eval summary (local Clef)" --max-lines 60`
  - Capture timestamp: 2026-12-20 (local session); input summary generated from `eval-summary.json` generated at `2026-12-20T09:28:20.620Z`.
  - Limits: this is a rendered text summary of actual evaluation JSON, not a GUI screenshot; it does not show per-item results (see `eval-live/eval-results.jsonl`, `eval-live/eval-summary.json`, and `report.md`). Raw Chief logs are intentionally not shown or committed.

- `verify-drive.png` — rendered terminal summary of the full offline verification drive, generated from `../verify/summary.txt` (11 steps all expected == actual; `../verify/assertions.log` 47 PASS / 0 FAIL) after the Chief ran `drive mock-eval` and `drive visual-proof` outside nono. Shows the verify step table, assertion lines, and mock-eval decision excerpt.
  - Dimensions/size: 936x1835, 180124 bytes, valid PNG.
  - Capture command: `~/.agents/pstack/enforce/capture-proof terminal --input verification/artifacts/2026-12-20-bootstrap-and-eval/verify/summary.txt --out verification/artifacts/2026-12-20-bootstrap-and-eval/visual-proof/verify-drive.png --title "injection-sentinel verify drive" --max-lines 80` (invoked by `verify.sh drive visual-proof`; output recorded in `../verify/tooling.log`).
  - Capture timestamp: 2026-12-20 (summary generated at `2026-12-20T09:30:37Z`).
  - Limits: rendered text summary of actual drive logs, not a GUI screenshot; the mock-server path is localhost-only. The builder's earlier in-nono listener denial (`listen EACCES`) is history in commit `c655710`; the successful drive ran outside nono. Running these listener-dependent drives inside nono remains unsupported.

## Not produced

- None. Both the live evaluation summary (`live-eval-summary.png`) and the full verify drive summary (`verify-drive.png`) are committed.
