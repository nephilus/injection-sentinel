# Visual proof index

- `shadow-advisory-mode.png` — rendered terminal proof of the opt-in shadow/advisory mode:
  npm test (104 pass), typecheck pass, offline verify harness steps/assertions, mock
  `shadow-log.jsonl` (allow/allow/quarantine, judge trigger), labeled shadow report PASS, and
  default 7-day report FAIL criteria with the owner sign-off note.
- `shadow-advisory-mode.txt` — plain-text input rendered into the PNG.

## Capture

- Command: `~/.agents/pstack/enforce/capture-proof terminal --input verification/artifacts/20261221-shadow-advisory-mode/visual-proof/shadow-advisory-mode.txt --out verification/artifacts/20261221-shadow-advisory-mode/visual-proof/shadow-advisory-mode.png --title "injection-sentinel shadow advisory mode"`
- Captured at: `2026-12-21 14:45:05 +0800` (`2026-12-21T06:45:05Z`).

## Limits

This is mock-provider/offline fetch-mock proof of the shadow harness only (3 synthetic records).
It is not a live 7-day shadow run, not a provider-quality measurement, and not owner budget or
sign-off evidence; production defaults remain unchanged and enforcement remains OFF.
