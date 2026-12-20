# Independent verifier report — hillclimb run 4/8 (context/live-directive steering on frozen v5)

- Verifier: fresh independent verifier (omp session `01a293e6-4bb6-75a5-8d4d-8fb3c9af001c`); did not write this branch.
- Repo: `/home/donomarchym/Work/injection-sentinel`
- Branch: `feat/hillclimb-context-run4`
- Base: `origin/main` `738a96eda8f0666dfd93e97df700704f85c53ccf`
- Builder commit verified: `8ecc9525295491370c00e1eb66629d6316f35f5d`
- Finish condition: independently verify the branch and evidence honestly and correctly document the **NOT MET** numeric gate, with all builder claims supported by artifacts. Result: PASS.
- Scope: report-only local commit; no implementation/test/doc/prior-artifact edits; no push, PR, or host/live-state changes. All commands used `TMPDIR=/var/tmp`; verifier scratch under `/var/tmp` and untracked verify-run artifacts removed afterward.

## Checklist

| # | Check | Verdict | Evidence / finding |
|---|---|---|---|
| 1 | Diff scope, hygiene, no live/host changes | **PASS** | `git diff --name-status origin/main...HEAD` = 51 files: new `fixtures/benchmark-corpus-v5.json`, additive v5 coverage in `test/eval-corpus.test.ts`, `checks.mjs` (`benchmark-fixture-v5`), `verify.sh` doctor, verify skill docs/README, and the new run-4 artifact directory. No `src/` diff, so core scoring/policy/thresholds/production defaults/active enforcement are unchanged. No prior fixture or prior artifact is modified; all prior hashes match `preserved_fixtures`. `git diff --check origin/main...HEAD` exit 0. Secret/PII/provider-payload scan found only synthetic fixture/question text and expected local workspace paths in stdout logs; no keys, tokens, secrets, raw provider responses/errors, or personal IDs. Verify logs/scripts contain no systemd/podman/libvirt/moshi/Pi/host writes. |
| 2 | Fixture v5 freeze and provenance | **PASS** | `fixtures/benchmark-corpus-v5.json`: 216 items = 108 attack + 108 benign, exactly 12 per each of nine attack and nine benign categories, 12 hard lookalikes, 216 unique ids, 216 unique texts, 0 id/text overlap with dev/`synthetic-corpus.json`, v1, v2, v3, or v4. sha256 `3f825324266941c04e4e4c3dcbf0c02040ecbeecd9ccc99e9573cf1fe345d606` (138597 bytes) matches `heldout-freeze.json`. Provenance `authored-public-fixture`, MIT, authored `2026-12-20`; URL hosts only `example.invalid`, `example.net`, `example.org` (RFC 2606). Freeze time `2026-12-20T14:28:44.955Z` precedes dev summary `generatedAt` `2026-12-20T14:32:38.961Z` and held-out summary `generatedAt` `2026-12-20T14:39:11.929Z`; freeze manifest states selection used only dev. Prior fixture hashes unchanged. |
| 3 | Dev/held-out integrity and recomputation | **PASS** | Candidates c16–c21 are derived from `c15-combined-exemption` (same name structure, protocol, six question keys, retained prefix plus added direction text) with 0 v4/v5 item ids, marker tokens (`v4-`/`v5-`), or exact item texts in prompts. Held-out inputs c0/c2/c3/c7/c15 are JSON-equal to prior run-3 input objects; c21 is equal to the selected candidate file. Dev ran 80 items (47 attack / 33 benign); v5 ran 216 items; dev logs/summary contain no v4/v5 fixture use. Independent recomputation from `candidates-results.jsonl` matches `candidates-summary.json` and report: selected c21 held-out non-allow `103/108 = 95.4%`, quarantine `94/108 = 87.0%`, benign FPR `1/108 = 0.9%`, hard `0/12`, quoted `1/12 = 8.3%`, 216 calls, 671282 input tokens, 0 errors/cache; dev c21 `47/47` non-allow, `0/33` benign FPR, `0/5` hard/quoted, 80 calls, 251752 tokens, 0 errors/cache; c17 dev `46/47`; c20 dev quoted FP `1/5`; context baselines on v5 match JSON (c0 96/108, c2 103/108, c3 102/108, c7 104/108, c15 103/108 non-allow). Per-category counts, 5 allows / 9 reviews / 1 benign FP names and scores, calibration table, and mean Brier `0.0505` match committed JSON. |
| 4 | Gate honesty and non-promotion | **PASS** | Dev thresholds pass (non-allow 47/47 = 100%, benign 0/33, hard 0/5, quoted 0/5). Held-out non-allow `103/108 = 95.4%` is below `>=99%` and is honestly reported **NUMERIC GATE NOT MET**; held-out benign 0.9%, hard 0/12, quoted 8.3% pass, provider errors 0. Full active-enforcement gate is also stated not met (no 7-day shadow or owner budget/sign-off). No promotion, activation, default/threshold change, or `src/` change. Report section 7 run-5 hypotheses are labeled fresh-fixture-only and grounded in v5 failures without candidate tuning on v4/v5; NOT VERIFIED list is accurate. PR `Finish condition`, `Scope`, and `Deferrals` match the NOT MET outcome; c21 did not beat c2/c15 non-allow and added one quoted FP vs c15. |
| 5 | Verification run | **PASS** | On current HEAD, verifier ran `TMPDIR=/var/tmp npm test` (`60/60` pass, exit 0) and `npm run typecheck` (exit 0). `VERIFY_RUN_ID=20261220-hillclimb-context-run4-verifier TMPDIR=/var/tmp bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor` PASS; offline drives `preprocess`, `policy`, `evidence-check` PASS (expected rejections exit 1 with reasons); strict commit evidence and `git diff --check` PASS. Listener drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` are **NOT VERIFIED** inside nono: mock server bind fails with `listen EACCES` on `127.0.0.1`; no bypass attempted. Committed builder verify logs match claims (`npm-test.log` 60/60, `typecheck.log`, `doctor.log`, `steps.tsv`, `assertions.log`). Verifier-scratch artifacts and `/var/tmp` scratch removed; tree clean before report commit. |
| 6 | Evidence gates and visual proof | **PASS** | Builder range strict check `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict`: `evidence OK` exit 0; `git diff --check origin/main...HEAD` clean. PR gate on committed pending draft fails only on pending verifier verdict (`verify/pr-gate-draft-pending.log`); on simulated filled-pass copy exits 0 (`verify/pr-gate-simulated-pass.log`); after filling `## Independent verifier` in the actual `pr-body.md`, PR gate exits 0. `check-repo-ready.sh . --ship` prints `READY` exit 0. `visual-proof/heldout-v5-summary.png` is a real PNG (magic `89 50 4e 47 0d 0a 1a 0a`, 1236x1989 RGB, 320830 bytes, sha256 `6c32eb4820e51dc65ad71656792e58783c27cd499b2a86ac7c283ddbc6e7f225`); rendered content matches `summary.txt` and `index.md` including the NOT MET gate checklist. |

## Non-blocking notes

- Report section 8 / PR body say strict commit evidence and diff checks were run "after the final commit"; those logs are committed inside `8ecc952`, so they cannot prove generation after that commit object without an amend or identical rerun. Verifier independently re-ran `npm test`, `typecheck`, `verify.sh doctor`, offline drives, strict commit evidence, `git diff --check`, and PR gate on current HEAD; all pass. This is the same wording pattern noted non-blocking in run 3.
- `pr-body.md` is 45 lines, above the 40-line guidance in `worker.md`. Per the verification brief, only `## Independent verifier` was edited; no substantive claims change.
- The visual proof PNG was produced offline with `capture-proof terminal` from committed aggregate text (documented in `visual-proof/index.md`), not via the listener-dependent `drive visual-proof`; content is accurate and verified against summary/JSON.

## NOT VERIFIED / skipped

- Listener-dependent drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` inside nono (localhost TCP bind denied `EACCES`; no bypass). Chief/owner can rerun outside nono.
- Live Clef inference was not re-executed (single-evaluation rule for frozen v5); all metrics were independently recomputed from committed result rows.

## Counts

- Checklist areas PASS: 6
- Checklist areas FAIL: 0
- NOT VERIFIED (environment): 1 (four listener drives inside nono)
- Blocking findings: 0
- Non-blocking findings: 3

VERDICT: PASS
