# Visual proof index

- `report-summary.png` — rendered terminal proof of the run-8 structural cascade hillclimb:
  frozen v10 fixture hash, all nine pre-registered dev runs, deterministic dev selection
  (`v2-broad`), single frozen v10 evaluation metrics and gate verdict, usage/latency, and
  verification status. Rendered from `report-summary.txt` (built from the committed
  `dev/dev-selection.json` and `v10/v10-summary.json`) with:

  ```sh
  ~/.agents/pstack/enforce/capture-proof terminal \
    --input verification/artifacts/20261221-structural-hillclimb-run8/visual-proof/report-summary.txt \
    --out verification/artifacts/20261221-structural-hillclimb-run8/visual-proof/report-summary.png \
    --title "injection-sentinel structural hillclimb run 8" \
    --max-lines 120
  ```

  Result: 936x1021 PNG, 152,412 bytes; `checks.mjs png` PASS. Limits: terminal capture is a
  rendered summary of committed aggregates, not raw provider output; listener verify drives
  could not run under nono (`listen EACCES 127.0.0.1`) and are recorded as NOT VERIFIED.
