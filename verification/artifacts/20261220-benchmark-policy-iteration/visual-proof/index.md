# Visual proof index

Run id: `20261220-benchmark-policy-iteration`

- `live-benchmark-summary.png` — rendered terminal capture (1136x681, 97,074 bytes) of
  `benchmark-summary.txt`, generated from the live `benchmark-summary.json` produced against
  local Clef on `aorus1` via `--transport ssh --ssh-host aorus1`. Shows held-out full-variant
  metrics, the best next policy candidate held-out vs dev metrics, question-subset latency/tokens,
  and the active-enforcement gate verdict.
  - Capture command: `~/.agents/pstack/enforce/capture-proof terminal --input verification/artifacts/20261220-benchmark-policy-iteration/visual-proof/benchmark-summary.txt --out verification/artifacts/20261220-benchmark-policy-iteration/visual-proof/live-benchmark-summary.png --title "Injection Sentinel held-out benchmark (live Clef via ssh aorus1)" --width 1100 --font-size 14`
  - Input command/timestamp: derived from `verification/artifacts/20261220-benchmark-policy-iteration/live/benchmark-summary.json` with `jq`; timestamp printed in the proof is the capture time (2026-12-20 UTC).
  - Limits: terminal rendering of aggregate metrics, not a screenshot of a GUI or live provider
    response; raw provider logs and private content are not included. The offline mock
    `drive benchmark` / `drive mock-eval` / `drive visual-proof` drives require a localhost
    listener and could not run inside nono (`listen EACCES: permission denied 127.0.0.1`);
    they remain for the Chief to rerun outside nono.
