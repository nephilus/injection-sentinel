# Visual proof index

- `protocol-bakeoff-hillclimb.png` — rendered terminal proof (936x867, 145,529 bytes) of the real
  live `ssh:aorus1` local Clef bake-off and hillclimb metrics, generated from the committed
  `bakeoff/bakeoff-summary.json`, `hillclimb/*/candidates-summary.json`, and
  `confirm-heldout/candidates-summary.json` files.
  - Source text: `summary.txt` (generated 2026-12-20 from those real result files).
  - Capture command: `~/.agents/pstack/enforce/capture-proof terminal --input verification/artifacts/20261220-binary-protocol-hillclimb/visual-proof/summary.txt --out verification/artifacts/20261220-binary-protocol-hillclimb/visual-proof/protocol-bakeoff-hillclimb.png --title "Injection Sentinel binary protocol bake-off + hillclimb (live Clef aorus1)" --max-lines 80`
  - Timestamp: 2026-12-20 (UTC).
  - Limits: terminal-rendered aggregate metrics only (no raw model prompts/outputs); provider
    output tokens are 0 as reported by local Clef, input tokens recorded; no secrets present.
  - PNG validation: `node .agents/skills/verify-injection-sentinel/scripts/checks.mjs png ...`
    exited 0.
