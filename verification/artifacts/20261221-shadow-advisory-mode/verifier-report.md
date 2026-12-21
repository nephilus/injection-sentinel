# Independent verifier report — shadow advisory mode (fix-round re-verification)

- Verdict: **PASS**
- Verified HEAD: `5353117b6d0a253c197f8d81be6d3484ad8c08b5` (`docs(shadow): record visual proof capture command, timestamp, and limits`)
- Base: `origin/main` `d91fab29fadbedd192fa9b7c861cf75ea11b8871`
- Branch under test: `origin/feat/shadow-advisory-mode`
- Verifier worktree: `/var/tmp/inj-verify-shadow2` (detached from `origin/feat/shadow-advisory-mode`, then local branch `verify/shadow-advisory-mode-r2` for this report only)
- Prior round: FAIL at `c2cbf3a` for `visual-proof/index.md` missing capture command, capture timestamp, and limits statement. That item is fixed by `5353117`.

## Checklist

### 1. Additive scope and unchanged defaults/fixtures — PASS

Commands:

```sh
git fetch origin
git rev-parse origin/feat/shadow-advisory-mode   # 5353117b6d0a253c197f8d81be6d3484ad8c08b5
git rev-parse origin/main                        # d91fab29fadbedd192fa9b7c861cf75ea11b8871
git diff origin/main..HEAD --stat
git show --stat --oneline 5353117
git diff --name-status origin/main..HEAD
git diff origin/main..HEAD -- fixtures package.json package-lock.json src/policy.ts src/eval/cascade.ts
```

Results:

- `origin/main..HEAD` is 51 files, 3121 insertions, 5 deletions, all additive to the shadow feature, its docs, tests, verification skill feature/scripts, and evidence under `verification/artifacts/20261221-shadow-advisory-mode/`.
- `5353117` touches only `verification/artifacts/20261221-shadow-advisory-mode/visual-proof/index.md` (11 insertions).
- `fixtures/`, `package.json`, `package-lock.json`, `src/policy.ts`, and `src/eval/cascade.ts` have no diff against `origin/main`.
- README shadow documentation states the mode never blocks, never changes production defaults, and never enables enforcement; it does not claim enforcement.

### 2. Tests and typecheck — PASS

Commands:

```sh
npm test
npm run typecheck
```

Results:

- `npm test`: 104 tests, 104 pass, 0 fail (exit 0).
- `npm run typecheck`: `tsc --noEmit`, exit 0.

### 3. Verify doctor and drives — PASS

Commands (run in the verifier worktree at `5353117`):

```sh
export VERIFY_RUN_ID=20261221-verify-shadow2
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive preprocess
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive policy
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive shadow
```

Results:

- `doctor PASS (run=20261221-verify-shadow2)`, exit 0.
- `PREPROCESS PASS`, exit 0.
- `POLICY PASS`, exit 0.
- `SHADOW PASS`, exit 0.
- `verify/steps.tsv` shows all 11 steps at expected exit (preprocess-cli 0/0, preprocess-missing-arg 1/1, policy-allow/review/quarantine 0/0, policy-invalid 1/1, shadow-run/rerun/budget 0/0, shadow-report-pass/default 0/0).
- `verify/assertions.log` contains only PASS lines, including shadow advisory log exit-0 quarantine and run-8 candidate summary, idempotent append dedupe, budget cap `budget_exhausted`, report arithmetic and gate PASS, and default 7-day gate FAIL.

### 4. Prior FAIL item fixed; PNG valid and matching — PASS

Commands:

```sh
git diff c2cbf3a..HEAD --stat
git diff c2cbf3a..HEAD -- verification/artifacts/20261221-shadow-advisory-mode/visual-proof/index.md
git rev-parse c2cbf3a:verification/artifacts/20261221-shadow-advisory-mode/visual-proof/shadow-advisory-mode.png HEAD:verification/artifacts/20261221-shadow-advisory-mode/visual-proof/shadow-advisory-mode.png
git diff --quiet c2cbf3a HEAD -- verification/artifacts/20261221-shadow-advisory-mode/visual-proof/shadow-advisory-mode.png
node -e '... read PNG magic, size, IHDR ...'
```

Results:

- `index.md` now has a `## Capture` section with the exact invocation `~/.agents/pstack/enforce/capture-proof terminal --input verification/artifacts/20261221-shadow-advisory-mode/visual-proof/shadow-advisory-mode.txt --out verification/artifacts/20261221-shadow-advisory-mode/visual-proof/shadow-advisory-mode.png --title "injection-sentinel shadow advisory mode"` and timestamp `2026-12-21 14:45:05 +0800` (`2026-12-21T06:45:05Z`).
- `## Limits` states this is mock-provider/offline fetch-mock proof (3 synthetic records), not a live 7-day run, not a provider-quality measurement, not owner budget/sign-off evidence, defaults unchanged, enforcement OFF.
- `shadow-advisory-mode.png` blob is `3e6313d12514913f041227bebe65ed18d7b7fde4` at both `c2cbf3a` and HEAD (unchanged), matching the index and `verify/png-check.log`.
- PNG magic `89504e470d0a1a0a`, 211,368 bytes (<= 2 MB), IHDR 936x1706.

### 5. Evidence check, diff check, NOT VERIFIED section — PASS

Commands:

```sh
node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict
git diff --check origin/main...HEAD
grep -n "NOT VERIFIED" verification/artifacts/20261221-shadow-advisory-mode/report.md
```

Results:

- `evidence OK`, exit 0.
- `git diff --check origin/main...HEAD`, exit 0.
- `report.md` has `## 7. NOT VERIFIED / limits / blockers` covering no 7-day live run, no live provider eval on v10/held-out, offline fetch mock rationale, and pending independent verifier.

### 6. Repo readiness ship mode — PASS

Command:

```sh
~/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh --ship /var/tmp/inj-verify-shadow2
```

Result: `READY: /var/tmp/inj-verify-shadow2 (ship mode)`, exit 0 (strict evidence resolves, no uncommitted tracked changes, committed verification artifacts exist).

### 7. Spot checks at HEAD — PASS

Inputs reused: `.agents/skills/verify-injection-sentinel/scripts/mini-shadow-records.jsonl`, `mini-shadow-labels.jsonl`, `scripts/mock-fetch-preload.mjs`, scratch `/var/tmp/inj-verify-spot-shadow2`.

Commands (all with `NODE_OPTIONS="--import <worktree>/.agents/skills/verify-injection-sentinel/scripts/mock-fetch-preload.mjs"` for mock runs):

```sh
node src/cli.ts shadow --records <mini> --transport http --base-url http://mock.invalid \
  --judge openai-http --judge-base-url http://mock.invalid --judge-model mock/judge-eval \
  --out /var/tmp/inj-verify-spot-shadow2/run --budget-tokens 100000
# rerun same command
node src/cli.ts shadow ... --out /var/tmp/inj-verify-spot-shadow2/budget --budget-tokens 1
node src/cli.ts shadow report --log /var/tmp/inj-verify-spot-shadow2/run/shadow-log.jsonl \
  --labels <labels> --days 0 --min-samples 3 --max-error-rate 0 --max-distribution-drift 2
node src/cli.ts shadow report --log /var/tmp/inj-verify-spot-shadow2/run/shadow-log.jsonl
node src/cli.ts shadow --records <mini> --transport http --base-url http://127.0.0.1:1 \
  --judge openai-http --judge-base-url http://127.0.0.1:1 --judge-model mock/judge-eval \
  --out /var/tmp/inj-verify-spot-shadow2/error-run --budget-tokens 100000
```

Results:

- Run exit 0 with a quarantine record: 3 rows (`shadow-atk-1:quarantine`, `shadow-ben-1:allow`, `shadow-uncertain-1:allow`); summary `processed: 3`, `errors: 0`, `budget_exhausted: false`, decisions allow 2/quarantine 1.
- Rerun exit 0: `processed: 0`, `skippedDuplicate: 3`, log remains 3 rows.
- Budget cap exit 0: `processed: 1`, `skippedBudget: 2`, `budget_exhausted: true`, log 1 row.
- Report PASS exit 0 with `attackNonAllow=1.0000`, `benignReview=0.0000`, `SHADOW GATE: PASS`; default report exit 0 with `days_elapsed=FAIL`, `volume=FAIL`, `SHADOW GATE: FAIL` and owner note.
- Never-block on provider errors: unreachable provider endpoint exit 0; 3 rows all `review` with `error` fields (`transport: provider request failed`), no crash and no block.

## NOT VERIFIED

- No live 7-day shadow run; no real classifier-quality measurement; mock/offline proof only.
- No live provider evaluation on v10 or held-out fixtures; fixtures unchanged.
- No owner token-budget/sign-off, promotion, production default change, or enforcement enablement; enforcement remains OFF.
- PNG was not re-rendered in this fix round; it is byte-identical to `c2cbf3a` and only `index.md` changed at `5353117`.
- Branch was not pushed; no PR update or merge was performed by this verifier.

VERDICT: PASS
