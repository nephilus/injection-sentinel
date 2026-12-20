# Visual proof index

- `hillclimb-tool-steering-v1.png` — rendered terminal proof (936x977, 151,751 bytes) of the
  real dev hillclimb and frozen v2 held-out comparison metrics, generated from the committed
  `hillclimb/dev-candidates/candidates-summary.json`, `heldout-v2/candidates-summary.json`,
  and `heldout-freeze.json` files.
  - Source text: `summary.txt` (generated 2026-12-20 from those real result files; provider
    errors dev=0, heldout=0; provider model `alpha-x-ai/clef-flash-NVFP4`).
  - Capture command: `~/.agents/pstack/enforce/capture-proof terminal --input verification/artifacts/20261220-hillclimb-tool-steering-v1/visual-proof/summary.txt --out verification/artifacts/20261220-hillclimb-tool-steering-v1/visual-proof/hillclimb-tool-steering-v1.png --title "Injection Sentinel hillclimb v1 - frozen v2 heldout comparison" --max-lines 80`
  - Timestamp: 2026-12-20 (UTC).
  - Limits: terminal-rendered aggregate metrics only (no raw prompts/model outputs or secrets);
    provider output tokens are 0 as reported by local Clef; input tokens and latency recorded.
  - PNG validation: `node .agents/skills/verify-injection-sentinel/scripts/checks.mjs png
    verification/artifacts/20261220-hillclimb-tool-steering-v1/visual-proof/hillclimb-tool-steering-v1.png`
    exited 0; `file` reports PNG image data 936 x 977, 8-bit/color RGB, non-interlaced.
