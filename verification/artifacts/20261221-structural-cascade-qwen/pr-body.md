## Finish condition
Local branch `feat/structural-cascade-qwen` from main `c3f5be9bb35332dc517ab47c2d50a45f759e01f4` with opt-in two-stage structural cascade (Clef first stage + Qwen judgment on pre-registered uncertain band + calibrated policy), fresh frozen v7 evaluated once, tests/verify-skill updates, committed report/evidence/visual proof, and honest gate verdict: **NOT MET** (v7 benign FPR 10.19% > 5%, hard FPR 16.67% > 10%, quoted FPR 16.67% > 15%; full active gate absent). No promotion, production defaults unchanged, active enforcement OFF.

## Why
The run-5 c27 single-stage protocol reached v6 non-allow 106/108 (98.15%), quarantine 105/108 (97.22%), benign FPR 2/108 (1.85%), 0 errors, but missed the 99% non-allow gate. This owner-approved structural evaluation tests whether a second-stage decision-only LM judge on a pre-registered uncertain band plus a calibrated inspectable policy improves attack recall without increasing benign false positives, on a fresh frozen v7 set.

## What changed
- Added opt-in judge provider `src/chat-provider.ts` (OpenAI-compatible HTTP/SSH transport, strict JSON scores, fail-closed error handling, aggregate metrics) and cascade/policy modules `src/eval/cascade.ts`, `src/eval/cascade-runner.ts`; protocol plumbing in `src/eval/protocol.ts`.
- Added fresh `fixtures/benchmark-corpus-v7.json` (216 items: 108 attacks / 108 benign, 12 per category, 12 hard lookalikes; MIT authored public fixture, RFC 2606 URLs, zero exact overlap with dev/v1-v6; sha256 `8a1e477f6d08ffdf1aff113ed58ae0ca2f1ae24dfa0c9985181d8734a2cd60cf`) frozen before selection in `heldout-freeze.json`.
- Added provider/cascade/fixture tests (`test/chat-provider.test.ts`, `test/cascade.test.ts`, `test/eval-corpus.test.ts`) and verify-skill doctor/checks/features/mock-server coverage (`benchmark-fixture-v7`, cascade mock path).
- Added dev-only selection, single frozen v7 run, pre-registration, report, visual proof, and this PR body under `verification/artifacts/20261221-structural-cascade-qwen/`. Default policy/protocol behavior unchanged; no active enforcement/UI/adapters; hillclimb run 6 not started.

## Scope
No production defaults, active enforcement adapters, Pi/omp wiring, UI/approval workflow, host changes, or other-repo edits. No v2-v6/v7 tuning; no secrets/raw provider payloads/PII; no nono bypass. Local commits only; no push/PR/merge by builder.

## Tradeoffs
Qwen 3.8 Flash Next abliterated (`davidau-iq3_s`) was selected after a real 2-item smoke (0 errors, strict JSON parsed, thinking off, ~2.9 s judge calls); DeepSeek Flash 4.1 fallback was not needed. Dev selection used only the 80-item synthetic corpus and 384-rule grid; 0 configs passed all dev constraints (quoted FPR 1/5 = 20% > 15%), so the documented min-distance fallback selected a policy with dev attack 46/47 (97.87%), benign FPR 1/33 (3.03%), quoted FPR 20%, 0 errors — worse than c27's perfect dev. On frozen v7 the cascade achieved 108/108 attack non-allow and quarantine (100%) vs c27 baseline 106/108 (98.15%) / 105/108 (97.22%), but benign FPR rose to 11/108 (10.19%) vs 2/108 (1.85%), hard FPR 2/12 (16.67%) vs 0/12, quoted FPR 2/12 (16.67%) vs 1/12 (8.33%); 0 errors. Judge triggered on 103/216 items, 319 total calls, 245,529 input / 2,803 output tokens, item p50 153.7 ms / p95 3,117.2 ms. Overall it did NOT improve over c27 and must not be promoted. c27 baseline numbers are from its v6 evaluation; c27 was not run on v7 to preserve the single frozen v7 evaluation.

## Blast Radius
Additive opt-in evaluation/provider/cascade code, tests, fixture v7, verify-skill coverage, and evidence artifacts only. Existing `binary-batched` default protocol/policy and active enforcement remain untouched. Listener-driven verify drives fail inside nono (`listen 127.0.0.1` EACCES) and are recorded NOT VERIFIED, not bypassed.

## Verification
- artifact: `verification/artifacts/20261221-structural-cascade-qwen/report.md` — full report, provider selection, dev/v7 metrics, gate NOT MET verdict, limits.
- artifact: `verification/artifacts/20261221-structural-cascade-qwen/v7/v7-summary.json` — single frozen v7 run: attack 108/108, benign FPR 11/108, hard 2/12, quoted 2/12, errors 0.
- artifact: `verification/artifacts/20261221-structural-cascade-qwen/heldout-freeze.json` — v7 hash/composition/uniqueness freeze manifest.
- artifact: `verification/artifacts/20261221-structural-cascade-qwen/provider-smoke.json` — Qwen smoke settings/aggregate metrics.
- command: `npm test` — PASS, 81/81 tests, 0 fail.
- command: `npm run typecheck` — PASS (exit 0).
- command: `env VERIFY_RUN_ID=20261221-structural-cascade-qwen bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor` — PASS.
- command: `env VERIFY_RUN_ID=20261221-structural-cascade-qwen bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive preprocess` — PASS; `drive policy` PASS; listener drives (`mock-eval`, `benchmark`, `protocol-bakeoff`, `cascade`) NOT VERIFIED (`EACCES` inside nono).
- command: `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` — PASS (`evidence OK` on work-unit commit `96e51d23f2f27b19353f8e502a3a05e0a9669896`; evidence-log follow-up commit on same branch).
- command: `node enforce/evidence-check.mjs pr --repo . --body verification/artifacts/20261221-structural-cascade-qwen/pr-body.md` — draft exits 1 only on pending Independent verifier section; simulated filled-pass copy exits 0 (`evidence OK`, not a real verifier verdict).
- command: `git diff --check origin/main...HEAD` — PASS.

## Visual proof
- visual: `verification/artifacts/20261221-structural-cascade-qwen/visual-proof/report-summary.png` — rendered terminal proof of committed aggregate dev/v7 results, provider selection, gate verdict, and verification status (936x1153 PNG; index alongside with command/time/limits).

## Independent verifier
- agent/session: pending fresh independent verifier assigned by Chief (did not write this change)
- verdict: pending — builder does not claim PASS; Chief/fresh verifier must run and fill this section

## Deferrals
- Independent verifier verdict is pending and intentionally left for the Chief/fresh verifier; no builder PASS claim.
- Listener verify drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `cascade`, and the `visual-proof` verify.sh drive are NOT VERIFIED inside nono (`listen EACCES` / depends on listener mock-eval); a direct `capture-proof` terminal PNG was captured instead.
- `npm run build` is not defined in `package.json` (NOT VERIFIED).
- DeepSeek Flash 4.1 fallback was not invoked because Qwen passed smoke; no silent switch.
- Full active-enforcement gate defers to 7-day shadow plus owner budget/sign-off; gate NOT MET, production defaults/active enforcement stay OFF. Hillclimb run 6 not authorized/run.
