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

The driver constructs `summary.txt` from `steps.tsv`, `assertions.log`, and the selected raw
logs, then calls `capture-proof`. Expected exit: 0.

Assertions:

- `verify-drive.png` exists, starts with PNG magic bytes, and is non-empty.
- `summary.txt` exists and contains the exact commands and PASS/FAIL counts.
- `verification/artifacts/<RUN_ID>/visual-proof/index.md` exists (the evaluation report owner
  maintains the index; the driver creates a placeholder if absent).

## Failure

Missing PNG, non-PNG bytes, or an empty summary means visual proof capture failed. Report the
limit instead of omitting it.
