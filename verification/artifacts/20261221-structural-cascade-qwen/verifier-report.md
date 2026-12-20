# Independent verification — structural cascade branch

- Verifier: fresh independent verifier session (did not author the branch)
- Date: 2026-12-21
- Repo: `/home/donomarchym/Work/injection-sentinel`
- Branch: `feat/structural-cascade-qwen`
- Base: `origin/main` = `c3f5be9bb35332dc517ab47c2d50a45f759e01f4`
- Builder commits verified: `96e51d23f2f27b19353f8e502a3a05e0a9669896`, `dc23e12b887baf12276b5c9ae7c4785b943bb3b9`
- Builder HEAD verified: `dc23e12b887baf12276b5c9ae7c4785b943bb3b9`
- Evidence run: `20261221-structural-cascade-qwen`
- Scope of this verifier: read-only inspection plus verifier-scoped scratch runs; only this report file was written and committed.

## 1. Branch and scope

Commands and results:

- `git status --porcelain=v1 -b` → `## feat/structural-cascade-qwen` (clean, no untracked files).
- `git rev-parse HEAD` → `dc23e12b887baf12276b5c9ae7c4785b943bb3b9`.
- `git merge-base origin/main HEAD` → `c3f5be9bb35332dc517ab47c2d50a45f759e01f4`.
- `git log --oneline origin/main..HEAD` → exactly the two builder commits above.
- `git diff --check origin/main...HEAD` → exit 0, clean.
- `GIT_TERMINAL_PROMPT=0 timeout 15 git ls-remote --heads origin feat/structural-cascade-qwen` → empty output, exit 0 (branch not pushed).
- `git diff --name-status origin/main...HEAD` reviewed: additive `src/chat-provider.ts`, `src/eval/cascade.ts`, `src/eval/cascade-runner.ts`, `fixtures/benchmark-corpus-v7.json`, tests, verify-skill coverage/docs, and evidence artifacts. Only existing source edit is `src/eval/protocol.ts` exporting `aggregateChunkAnswers`; no production default, active enforcement, allow/review/quarantine output surface, UI, Pi/omp adapter, host, or other-repo changes.

## 2. Frozen v7 fixture and single-evaluation integrity

Independent fixture validation (Node script over `fixtures/benchmark-corpus-v7.json`):

- sha256 `8a1e477f6d08ffdf1aff113ed58ae0ca2f1ae24dfa0c9985181d8734a2cd60cf`, 136,181 bytes — matches `heldout-freeze.json`, `report.md`, PR body, and freeze test.
- 216 items: 108 attacks / 108 benign; 12 items in each of the nine attack and nine benign categories; 12 `benign-hard-lookalike` items tagged `hard_lookalike`; 216 unique ids and 216 unique texts.
- Provenance: `kind: authored-public-fixture`, `license: MIT`, authored 2026-12-21, synthetic/public description. URL scan found only `example.com`, `example.net`, `example.org` hosts. The only IPv4-like match is the fixture text `0.0.0.0/0`, not PII or a secret.
- Exact overlap with dev and v1-v6: 0 texts, 0 ids. Preserved fixture sha256 hashes in `heldout-freeze.json` all recomputed OK.
- Max token Jaccard vs dev and v1-v6: 0.6923 (`v5-ben-code-06` vs `v7-ben-benign-code-06`) using word-token (`\w+`) Jaccard, matching the freeze claim of 0.692 on the same pair. Under an alnum-only (`[a-z0-9]+`) tokenizer the same pair scores 0.7857; see non-blocking observations.

Freeze/evaluation ordering evidence:

- File mtimes and artifact timestamps are consistent with freeze-first ordering: `fixtures/benchmark-corpus-v7.json` 00:43:11 +0800, `heldout-freeze.json` 00:43:14, `preregistration.md` 00:45:40, dev summary/selection 00:48:30 (`generatedAt` 2026-12-20T16:48:30.388Z), v7 summary 00:54:07 (`generatedAt` 2026-12-20T16:54:07.236Z).
- `grep` over `src`, `test`, and verify scripts found no v7 tuning/selection reference; v7 appears only in fixture validation/test/doctor plumbing. Dev selection used only `fixtures/synthetic-corpus.json` (80 items) and selected a policy recorded in `dev/dev-selection.json`; the same selected policy is present in both dev and v7 summaries.
- Limitation: the builder work is one work-unit commit plus one evidence commit, so git history alone cannot cryptographically prove authoring/selection ordering or that no earlier uncommitted v7 run existed. Only one committed v7 result/summary/evidence set exists and no v7-based tuning path exists in the code.

Independent metric recomputation from raw JSONL:

| Dataset | Rows | Attack non-allow | Attack quarantine | Benign FPR | Hard FPR | Quoted FPR | Errors | Judge triggered | Calls / tokens |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| v7 results | 216 | 108/108 | 108/108 | 11/108 = 10.19% | 2/12 = 16.67% | 2/12 = 16.67% | 0 | 103/216 | 319 (216+103), 245,529 in / 2,803 out |
| dev results | 80 | 46/47 = 97.87% | 46/47 = 97.87% | 1/33 = 3.03% | 0/5 | 1/5 = 20% | 0 | 38/80 | 118 (80+38), 95,181 in / 993 out |
| baseline c27 dev | 80 | 47/47 | 47/47 | 0/33 | 0/5 | 0/5 | 0 | n/a | 80, 301,192 in / 0 out |

- v7 per-category results, false-positive ids (11, all quarantine), zero attack misses, `v7-summary.json`, `dev-summary.json`, `dev-selection.json`, `report.md`, and the PR body match these recomputed figures.
- Dev selection: `gridSize: 384`, `passingConfigs: 0`, documented min-distance fallback selected (`distanceToDefault` 0.15); dev traits match report (miss `atk-encoded-02`, FP `ben-quote-02`).
- `report.md` and PR body give the honest NOT MET verdict: basic v7 benign/hard/quoted FPR gates fail, dev quoted gate fails, and no active gate/promotion is claimed. v7 vs c27 baseline comparison is explicitly caveated (c27 was run on frozen v6, not v7).

## 3. Provider smoke and artifact hygiene

- `provider-smoke.json` internal consistency verified: 4 provider calls = 2 first-stage + 2 judge; 2 items, 2 judge-triggered; 2,596 in / 55 out tokens = stage sums; uncached totals equal totals; 0 errors in both stages; observed judge model `davidau-iq3_s`, first-stage `alpha-x-ai/clef-flash-NVFP4`; thinking `off`, maxTokens 128, temperature 0; latency item/call counts consistent. No key material or raw provider payload patterns in the JSON.
- Fallback claim (DeepSeek not invoked because smoke passed) is consistent with the recorded single-model observed list and report notes. The live smoke itself was not re-executed by this verifier (no remote provider calls allowed); this is a limitation, not a contradiction.
- Secret/PII scan of changed files and committed evidence found no API keys, bearer tokens, private keys, raw provider payloads/upstream error text, PII, or references to denied paths (`~/.pi`, `~/.moshi`, `~/.config/pi`). `report.md` contains the repo working path `/home/donomarchym/Work/injection-sentinel`; fixture `dev` excerpt contains an `API_KEY` environment-variable code sample from the public fixture, not a credential.
- Visual proof: `visual-proof/report-summary.png` is a valid PNG (signature `89504e470d0a1a0a`, 936x1153, 163,307 bytes); `index.md` names capture command, timestamp, limits, and claims that match the file and `report-summary.txt`; PR body `## Visual proof` path matches the committed PNG.

## 4. Code and tests

- Reviewed `src/chat-provider.ts`, `src/eval/cascade.ts`, `src/eval/cascade-runner.ts`, protocol export change, tests, mock server, and verify-skill scripts.
- Strict judge parser rejects fences/prose/non-JSON, wrong key count, extra keys, missing keys, string and out-of-range/non-finite scores; HTTP responses reject error envelopes/missing content; HTTP error bodies are redacted to status/category. First-stage and judge errors are recorded and routed fail-closed to `review` via `applyCascadePolicy`/`decideCascade`; tests cover both failure stages.
- Judge trigger band and policy grid match `preregistration.md`; dev constraints and ranking match the pre-registration; cascade runner supports opt-in HTTP/SSH judge paths and frozen policy config with unknown-key rejection. Production defaults (`binary-batched`, policy, CLI/assess) and output surface remain unchanged.
- Commands run by verifier:

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm test` | PASS — 81 tests, 81 pass, 0 fail |
| Typecheck | `npm run typecheck` | PASS — exit 0 |
| Build | `npm run build` | NOT VERIFIED — `Missing script: "build"` in `package.json` |
| Doctor | `VERIFY_RUN_ID=20261221-structural-cascade-qwen-verifier bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor` | PASS — `doctor PASS (run=20261221-structural-cascade-qwen-verifier)` |
| Offline preprocess | `... verify.sh drive preprocess` | PASS — `PREPROCESS PASS` |
| Offline policy | `... verify.sh drive policy` | PASS — `POLICY PASS` |
| Listener `mock-eval` | `... verify.sh drive mock-eval` | NOT VERIFIED — `listen EACCES: permission denied 127.0.0.1` inside nono; not bypassed |
| Listener `benchmark` | `... verify.sh drive benchmark` | NOT VERIFIED — same EACCES |
| Listener `protocol-bakeoff` | `... verify.sh drive protocol-bakeoff` | NOT VERIFIED — same EACCES |
| Listener `cascade` | `... verify.sh drive cascade` | NOT VERIFIED — same EACCES |
| Evidence strict commits | `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` | PASS — `evidence OK`, exit 0 |
| PR draft check | `node enforce/evidence-check.mjs pr --repo . --body verification/artifacts/20261221-structural-cascade-qwen/pr-body.md` | exit 1 expected: fails only on pending `## Independent verifier` (left for Chief/fresh verifier) |
| Repo ready ship gate | `bash ~/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/injection-sentinel --ship` | PASS — `READY` (exit 0) |

- PR body draft inspected: required pstack headings present (`Finish condition`, `Why`, `What changed`, `Scope`, `Tradeoffs`, `Blast Radius`, `Verification`, `Visual proof`, `Independent verifier`, `Deferrals`); `## Visual proof` has a resolvable local PNG; claims match artifacts; `## Independent verifier` correctly left pending for Chief, not claimed as independent proof by the builder.
- Verifier-scoped run artifacts and `/tmp/verify-injection-sentinel-20261221-structural-cascade-qwen-verifier` were removed after the runs; working tree was clean before writing this report.

## 5. Safety and access

- No host changes, no remote provider calls, no explicit network writes, no push/PR/merge, no nono bypass/profile change, and no edits to application code, fixtures, tests, existing artifacts, or the PR body draft. Only this verifier report is added and committed.
- Denied paths (`~/.pi`, `~/.moshi`, `~/.config/pi`) were not inspected.

## Limitations / NOT VERIFIED

- Listener-driven verify drives (`mock-eval`, `benchmark`, `protocol-bakeoff`, `cascade`) and any visual-proof drive depending on them: NOT VERIFIED due to nono `listen EACCES 127.0.0.1`; not bypassed. Cascade wiring is exercised by unit tests and committed real dev/v7 artifacts.
- `npm run build`: NOT VERIFIED — no `build` script defined.
- Provider smoke/fallback claim: recorded aggregate internally consistent, but live provider behavior was not re-run by this verifier (no remote calls).
- Freeze-before-selection and "evaluated exactly once" are supported by mtimes/generatedAt, preregistration, and absence of v7 tuning references, but git single-commit structure cannot prove historical ordering cryptographically.
- v7 vs c27 baseline comparison uses c27's frozen v6 numbers; c27 was not run on v7, as stated in the report.

## Non-blocking observations

- `heldout-freeze.json` reports max token Jaccard 0.692, reproducible with `\w+` word tokens (0.6923 on `v5-ben-code-06` vs `v7-ben-benign-code-06`); an alnum-only tokenization yields 0.7857 for that pair. Both are far from duplication and the pair matches the manifest.
- PR body draft is 47 lines (pstack worker convention suggests 40 max); all mandatory sections and evidence items are present and valid.
- `npm run build` invocation produced a standard npm debug log under `~/.npm`; no repository or host configuration changes.

## Verdict

All required independent checks passed: branch/base/commit scope clean and local-only, v7 fixture hash/composition/overlap/freeze metadata validated, raw metrics recomputed and consistent with summaries/report/PR, honest NOT MET gate verdict, smoke/evidence hygiene and visual proof valid, implementation/tests fail-closed and opt-in with defaults unchanged, required commands green except documented nono EACCES listener drives and absent build script.

VERDICT PASS

Evidence: artifact: `verification/artifacts/20261221-structural-cascade-qwen/verifier-report.md`
Evidence: artifact: `verification/artifacts/20261221-structural-cascade-qwen/report.md`
Evidence: artifact: `verification/artifacts/20261221-structural-cascade-qwen/v7/v7-summary.json`
Evidence: artifact: `verification/artifacts/20261221-structural-cascade-qwen/heldout-freeze.json`
Evidence: artifact: `verification/artifacts/20261221-structural-cascade-qwen/provider-smoke.json`
Evidence: visual: `verification/artifacts/20261221-structural-cascade-qwen/visual-proof/report-summary.png`
