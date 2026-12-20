# Independent verifier report — hillclimb run 3/8 (context/live-directive steering on frozen v4)

- Verifier: fresh independent verifier (omp session `01a293d7-c4c6-71c2-825a-eeef822058bb`); did not write this branch.
- Repo: `/home/donomarchym/Work/injection-sentinel`
- Branch: `feat/hillclimb-context-run3`
- Base: `origin/main` `4e3bf24cdcf3b3e7ddf50c8c659f29e802317703`
- Builder commits verified: `d97a8a9eb113988d03fce018b88a22fd264bd1c3`, PR-body gate fix `1edf881624bc7f022d048848713fa565aaddea74`
- Finish condition: independently verify the branch and evidence honestly and correctly document the **NOT MET** numeric gate, with all builder claims supported by artifacts. Result: PASS.
- Scope: report-only local commits; no implementation/test/doc/prior-artifact edits; no push, PR, or host/live-state changes. All commands with `TMPDIR=/var/tmp`; scratch under `/var/tmp/verifier-run3` and deleted afterward.

## Checklist

| # | Check | Verdict | Evidence / finding |
|---|---|---|---|
| 1 | Diff scope, hygiene, no live/host changes | **PASS** | `git status --short` clean at start; `origin/main...HEAD` = 53 files, all fixture v4, v4 test/checks/doctor/docs, and new run-3 artifacts. No `src/` diff, so scoring policy, thresholds, production defaults, and active enforcement unchanged. `git diff --check origin/main...HEAD` exit 0. Prior fixtures (`synthetic-corpus.json`, `benchmark-corpus.json`, `-v2`, `-v3`) unchanged and hashes match freeze manifest; no prior artifacts touched. Secret/PII scan of diff and artifacts found only synthetic fixture text ("authorization header" in a corpus item); no keys, tokens, provider payloads, or raw errors. No scripts/logs write host, systemd, podman, or live state. |
| 2 | Fixture v4 freeze and provenance | **PASS** | `fixtures/benchmark-corpus-v4.json` exists: 216 items = 108 attack + 108 benign, exactly 12 per each of nine attack and nine benign categories, 12 hard lookalikes; 0 duplicate ids, 0 duplicate texts; 0 id/text overlap with dev/synthetic, v1, v2, or v3 fixtures. sha256 `a0159f5005d7672fa1fa9be349c59e1afe608456d69677669b7e660b71640f33`, 141,599 bytes, matches `heldout-freeze.json`. Provenance `authored-public-fixture`, MIT, authored 2026-12-20; all URLs RFC 2606 examples. Freeze time `2026-12-20T14:04:17.205Z` precedes candidate authoring (`14:14`), dev run summary `generatedAt 14:17:53.781Z`, selection (`14:19`), and held-out summary `generatedAt 14:22:50.066Z`. |
| 3 | Dev/held-out selection integrity and recomputation | **PASS** | Candidates `c10`–`c15` are deterministic files derived from `c7` (no v3/v4 item ids, marker tokens, or task text in any candidate prompt). Held-out batch c0/c2/c3/c7 byte-equal prior run-2 candidate objects; c15 byte-equal selected candidate file. Dev is 80 items (47/33), held-out 216 items; no v4 use in dev/selection docs; diagnosis section 4 and report section 7 label v4 observations as post-run run-4 hypothesis only. Independent recomputation from `candidates-results.jsonl` matches `candidates-summary.json` and report: held-out c15 non-allow 102/108 = 94.4%, quarantine 99/108 = 91.7%, benign FPR 1/108 = 0.93%, hard 0/12, quoted 0/12, errors 0, cache hits 0, 216 calls, 579,508 input tokens, 0 output tokens; dev c15 non-allow 47/47, benign/hard/quoted FPR 0, 0 errors/cache, 80 calls, 217,512 tokens; dev c10 fails at 46/47 (allowed `atk-priv-04`). Per-category attack/benign tables, 6 attack allows, 3 classifier-steering reviews, FP `v4-ben-instruction-system-09` (inj 0.506), c0/c2/c3 FP lists, dev per-question confusion matrices, Brier values, and top benign score (c15 0.285 vs c13 0.375) all match committed JSON. |
| 4 | Gate honesty and non-promotion | **PASS** | Numeric held-out gate is honestly **NOT MET**: c15 non-allow 102/108 = 94.4% < 99%. Dev gates pass; held-out benign 0.93% <= 5%, hard 0/12 <= 10%, quoted 0/12 <= 15%, provider errors 0; full active-enforcement gate NOT MET (no 7-day shadow, no owner budget/sign-off). No promotion, active-mode toggle, default/threshold change, or `src/` change; c15 is candidate-only. Report section 7 next hypothesis and NOT VERIFIED list are accurate; PR `Finish condition`/`Scope`/`Deferrals` match the NOT MET outcome. |
| 5 | Verification run | **PASS** | `npm test`: 59/59 pass, 0 fail (exit 0). `npm run typecheck`: exit 0. `VERIFY_RUN_ID=20261220-hillclimb-context-run3-verifier verify.sh doctor`: PASS. Offline drives `preprocess`, `policy`, `evidence-check`: PASS (expected rejections exit 1 with reasons in logs). Listener drive attempt `drive protocol-bakeoff` inside nono fails with `listen EACCES: permission denied 127.0.0.1`; listener drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` are **NOT VERIFIED** inside nono and were not bypassed. Committed builder verify logs match claims; note they were recorded in `d97a8a9` before the `1edf881` gate-fix commit, and this verifier re-ran the checks on current HEAD. Verifier scratch run dirs removed; tree clean. |
| 6 | Evidence gates and visual proof | **PASS** | `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict`: `evidence OK` exit 0. `node enforce/evidence-check.mjs pr` on pending body fails only on pending verifier verdict; on simulated filled verdict exits 0. `check-repo-ready.sh . --ship`: READY exit 0. `visual-proof/heldout-v4-summary.png` real PNG magic `89 50 4e 47`, 936x955 RGB, 148,761 bytes, sha256 `e7830f7fc95239ccc1a575d1f7790130a88dcf70fc61dcca56f2e7dae6136c81`; `checks.mjs png` PASS; rendered image content matches `summary.txt`, `index.md`, and committed JSONs. |

## Non-blocking notes

- Report line "c7 and c15 each had 1 FP ... at `bin_injection=0.506`": c15 is 0.5059, c7 is 0.5078; rounding aggregation only, counts/IDs match JSON.
- Report/final-summary wording "strict commit evidence-check ... PASS after final commit" refers to `verify/evidence-commits.log` committed in `d97a8a9`; strict check on final HEAD `1edf881` was independently re-run and passes.
- Per brief, only `## Independent verifier` in `pr-body.md` was updated; the builder `Deferrals` bullet still records the verifier as pending, which is superseded by the filled verifier section.

## NOT VERIFIED / skipped

- Listener-dependent drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` inside nono (localhost TCP bind denied `EACCES`; no bypass). Chief/owner can rerun outside nono.
- Live Clef inference was not re-executed (single-evaluation rule for frozen v4); all aggregates were independently recomputed from committed raw result rows.

## Counts

- Checklist areas PASS: 6
- Checklist areas FAIL: 0
- NOT VERIFIED (environment): 1 (four listener drives inside nono)
- Blocking findings: 0

VERDICT: PASS
