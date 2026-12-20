# visual-proof

Produces an owner-viewable rendered terminal proof from the real verification logs.

## Command

```sh
~/.agents/pstack/enforce/capture-proof terminal \
  --input <evidence>/verify/summary.txt \
  --out verification/artifacts/<RUN_ID>/visual-proof/verify-drive.png \
  --title "injection-sentinel verify drive" \
  --max-lines 80
```

The driver constructs `summary.txt` from `steps.tsv` (step name, expected exit, actual exit,
log filename), `assertions.log`, and a mock eval decision excerpt, then calls `capture-proof`
with title `injection-sentinel verify drive (offline mock)`. Exact commands are inside each
per-step log, not in `summary.txt`. Expected exit: 0.

Assertions:

- `verify-drive.png` exists, starts with PNG magic bytes, and is non-empty.
- `summary.txt` exists and contains the step rows, assertions, and PASS/FAIL counts.
- `verification/artifacts/<RUN_ID>/visual-proof/index.md` exists (the evaluation report owner
  maintains the index; the driver creates a placeholder if absent, and an existing index may
  record the title without the `(offline mock)` suffix).

## Failure

Missing PNG, non-PNG bytes, or an empty summary means visual proof capture failed. Report the
limit instead of omitting it.
