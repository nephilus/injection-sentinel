# Injection Sentinel 7-day shadow run — day 1

- Date: 2026-12-21T16:23Z (2026-12-22 local)
- Branch: `docs/shadow-day1` from `origin/main` `559c9cb`
- Owner approval: turn on the 7-day shadow run; local inference, no meaningful token cap (used 10,000,000 as a runaway guard; actual use 160,260 tokens, estimated USD 0.025).

## What ran

1. Sampled the current Chief session (`~/.pi/agent/sessions/--home-donomarchym-.moshi-chief--/2026-12-20T17-49-45-584Z_01a29492-e8f0-71d3-b2b8-af8125800b26.jsonl`, copied to `~/.local/state/injection-sentinel/clef-logs/`) with `node src/eval/sample-chief.ts --input-dir ... --session 2026-12-20T17-49-45-584Z_01a29492-e8f0-71d3-b2b8-af8125800b26.jsonl --sample-out verification/private/chief-sample-day1-new.jsonl --manifest-out verification/artifacts/20261222-shadow-day1/real-sample-manifest.json`: 1,284 tool results available, 38 sampled (redacted, bounded, all `unlabeled_real`), timestamps 2026-12-20T17:49Z..2026-12-21T05:30Z.
2. `node src/cli.ts shadow --records verification/private/chief-sample-day1-new.jsonl --out verification/private/shadow --transport ssh --ssh-host aorus1 --judge qwen --judge-thinking off --budget-tokens 10000000`: run-8 candidate (`v2` / `broad`), exit 0, advisory only.

## Day 1 results

- processed=38, skippedDuplicate=0, errors=0
- decisions: allow=35, review=2, quarantine=1 (quarantine `real-chief-bash-medium-01`, reviews `real-chief-bash-xlong-01`, `real-chief-read-xlong-01`)
- tokens: in=158,910 out=1,350 total=160,260; estimated USD 0.024646
- `verification/private/shadow/shadow-log.jsonl` and `shadow-summary.json` written (gitignored)
- `node src/cli.ts shadow report --log verification/private/shadow/shadow-log.jsonl --days 7` -> `SHADOW GATE: FAIL` (expected on day 1: days_elapsed 0.486 < 7, volume 38 < 100; error_rate and distribution_stable PASS)

## Notes

- The gate measures the earliest/latest record timestamps in the log, so the 7-day window needs samples spanning 7 calendar days; one small daily pass is enough per day, and the sampler's per-session quota is 38-44 records, so `--min-samples 100` will be met by the 7-day total only if later days add records (rerun dedupes by id).
- Raw samples and shadow log stay under `verification/private/` (gitignored); this report carries aggregates only.
- Visual proof: `verification/artifacts/20261222-shadow-day1/visual-proof/shadow-report-day1.png`.
