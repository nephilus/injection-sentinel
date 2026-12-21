# Verification feature map

| Feature | Surface | Command | Evidence |
| --- | --- | --- | --- |
| `cli-preprocess` | `src/cli.ts preprocess` | `drive preprocess` | CLI JSON with normalized text, base64/hex decode candidates, zero-width/bidi, hidden HTML, markers; missing-argument exit 1 |
| `cli-policy` | `src/cli.ts policy` | `drive policy` | allow/review/quarantine JSON decisions and invalid-scores exit 1 |
| `assess-mock` | `src/cli.ts assess` over HTTP provider | `drive mock-eval` | real CLI JSON for attack (quarantine) and benign (allow) against localhost mock |
| `eval-mock` | `src/eval/harness.ts` end to end | `drive mock-eval` | `eval-summary.json`, `eval-results.jsonl`, `provider-errors.log` for a 2-item mini corpus |
| `benchmark` | `src/eval/benchmark.ts` held-out benchmark and policy matrix | `drive benchmark` | `benchmark-summary.json`, `benchmark-results.jsonl`, `provider-errors.log` for `fixtures/benchmark-corpus.json` over the localhost mock |
| `protocol-bakeoff` | `src/eval/protocol.ts` / `src/eval/protocol-bakeoff.ts` binary yes/no protocol and candidate runner | `drive protocol-bakeoff` | `bakeoff-summary.json`, `bakeoff-results.jsonl`, `provider-errors.log` for 4 protocols on the mini corpus over the localhost mock; live commands in `features/protocol-bakeoff.md` |
| `cascade-mock` | `src/eval/cascade.ts` / `src/eval/cascade-runner.ts` two-stage cascade, `src/chat-provider.ts` OpenAI-compatible judge, and calibrated policy selection | `drive cascade` | `cascade-summary.json`, `cascade-results.jsonl`, `cascade-selection.json`, `cascade-evidence.jsonl`, `provider-errors.log` for 3 mini-cascade items over the localhost mock; live details in `features/cascade-mock.md` |
| `shadow-advisory` | `src/shadow.ts` / `src/eval/shadow-report.ts` advisory shadow runner, budget cap, idempotent append, and gate report | `drive shadow` | `shadow-log.jsonl`, `shadow-summary.json`, budget run, idempotent rerun, and PASS/FAIL report output over the localhost mock; details in `features/shadow-advisory.md` |
| `evidence-check` | `enforce/evidence-check.mjs`, `git diff --check` | `drive evidence-check` | commit evidence and whitespace checks exit 0 |
| `visual-proof` | pstack terminal capture | `drive visual-proof` | rendered PNG under `verification/artifacts/<RUN_ID>/visual-proof/` |
| `live-eval` (optional) | SSH + local Clef on aorus1 + full corpus | see `features/live-eval.md` | manifest and report under `verification/artifacts/<RUN_ID>/`; eval summary, results, and provider errors under `eval-live/` |

`eval-mock` is documented inside `features/assess-mock.md`; there is no separate
`features/eval-mock.md`. `benchmark` is documented in `features/benchmark.md`; the live
ssh/aorus1 command is in the same file and `features/live-eval.md`. Each feature file lists
the exact command, expected exit, assertions, and what would count as a failure. The default
drive is offline and deterministic.
