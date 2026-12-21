# Shadow day 1 visual proof

- `shadow-report-day1.png` — rendered terminal output of `node src/cli.ts shadow report --log verification/private/shadow/shadow-log.jsonl --days 7` after the day 1 shadow pass: 38 records, 35 allow / 2 review / 1 quarantine, 0 errors, SHADOW GATE FAIL (days_elapsed 0.486, volume 38), as expected for day 1 of 7. Captured 2026-12-21T16:23Z with `~/.agents/pstack/enforce/capture-proof terminal --input shadow-report-day1.txt --out shadow-report-day1.png --title "injection-sentinel shadow day 1 report (2026-12-22)" --max-lines 80 --width 1180 --font-size 11`. Limits: aggregate report only; private record text is not shown.
- `shadow-report-day1.txt` — raw report text.
