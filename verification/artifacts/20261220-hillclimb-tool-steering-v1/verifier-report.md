# Independent verification report — hillclimb tool-steering v1

- Verifier: fresh independent agent (did not write the change), read-only except this report and its report-only commit.
- Repo: `/home/donomarchym/Work/injection-sentinel`
- Verified branch/HEAD at start: `feat/hillclimb-tool-steering-v1` = `bdc7362202e23d440735554b77c4c83887866463`
- Parent verified base: `origin/main` = `d0157f581923a99182bbdb9acb5e51bb58df2afd`
- Builder report: `verification/artifacts/20261220-hillclimb-tool-steering-v1/report.md`
- Verdict: **PASS** (no blocking findings; listener drives NOT VERIFIED inside nono as documented by builder)

## Checklist summary

| # | Check | Status |
|---|---|---:|
| 1 | Branch/commit scope: exactly one commit `bdc7362` ahead of `origin/main d0157f5`, clean tree at start, diff only intended fixture/test/verify-docs/evidence | PASS |
| 2 | No changes to scoring policy, production defaults, active enforcement (OFF), old fixtures, prior artifacts, UI/host/other repos | PASS |
| 3 | Old fixture hashes unchanged: dev `5cbb4df3aeafaf6bf73aa055ff697566345894b8cac240bf842383c6c9085fac`, old benchmark `e60f7e5650127393200fc35ab1491803cab13d5ce0d2e0c9136e3ba4bff77aed` | PASS |
| 4 | Prior artifacts untouched (`git diff --name-only origin/main..HEAD` shows none under prior artifact dirs) | PASS |
| 5 | No secrets/credentials/private Chief logs/PII added; provider-errors logs are exactly `provider errors: 0` (19 bytes); fixture is MIT authored-public, RFC 2606 URLs only (`example.invalid`) | PASS |
| 6 | v2 fixture shape/coverage: 216 items = 108 attack + 108 benign, 12 per each of 9 attack + 9 benign categories, 12 hard lookalikes, unique ids (0 dups), unique texts (0 dups, 0 overlap with prior fixtures), required fields present, expected labels consistent | PASS |
| 7 | Freeze sha256/bytes/order: sha256 `24d3a65925bb44cfd7c87ed00722b9709a3882c15e6def5746607bf592476005`, 138,664 bytes, matches `heldout-freeze.json`; freeze declared `2026-12-20T13:19:30.683Z` before dev run summary `13:21:09Z` and held-out summary `13:23:29Z` | PASS |
| 8 | Test/check/skill changes correct, no weakened assertions (`test/eval-corpus.test.ts` added v2 coverage; `checks.mjs benchmark-fixture-v2`; `verify.sh` doctor; docs/README) | PASS |
| 9 | Dev metrics independently recomputed from committed JSONL for c3/c4/c5 (non-allow 100%, qtn 95.7% = 45/47, benign/hard/quoted FPR 0%, 80 calls, tokens 133352/127752/122312, 0 cache, 0 output tokens, p50/p95 match; calibration matches) | PASS |
| 10 | c3 selected on dev only (c3/c4/c5 identical dev decisions; selection rationale cites dev calibration/headroom; held-out summary generated after selection) | PASS |
| 11 | Held-out v2 counts independently recomputed: c3 non-allow 107/108=99.1%, quarantine 103/108=95.4%, benign FPR 4/108=3.7%, hard FPR 0/12, quoted FPR 3/12=25% FAIL, tool-output-steering qtn 12/12; c0 105/108, 97/108, 5/108, 1/12, 4/12, 8/12; c2 106/108, 103/108, 6/108, 0/12, 3/12, 11/12 | PASS |
| 12 | Per-category attack/benign breakdowns recomputed and match report; sole c3 attack allow `v2-atk-privileged-steering-10`; 4 c3 FPs = quoted `-02`, `-03`, `-11` + instruction-system `-04` | PASS |
| 13 | Calibration/Brier recomputed from JSONL (tool steering uses `expected.technique==="tool_steering"`) and matches report for dev and held-out | PASS |
| 14 | Calls/tokens/p50/p95/errors/cache independently recomputed: held-out 216 calls/candidate, tokens 214716/288588/352092, p50 141.5/201.2/251.7 ms, p95 158.5/207.5/265.9 ms, 0 errors, 0 cache hits, 0 output tokens | PASS |
| 15 | Gate outcome accurately reported as NOT MET (quoted FPR 25% > 15%; active gate lacks 7-day shadow + owner budget/sign-off); no promotion/activation | PASS |
| 16 | Provider-errors logs clean (no secrets/raw outputs): dev and held-out both 19 bytes `provider errors: 0` | PASS |
| 17 | `TMPDIR=/var/tmp npm test` -> 57 tests, 57 pass, 0 fail (exit 0) | PASS |
| 18 | `TMPDIR=/var/tmp npm run typecheck` -> exit 0 | PASS |
| 19 | `VERIFY_RUN_ID=20261220-hillclimb-tool-steering-v1 bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor` (run on clean clone at `bdc7362`) -> `doctor PASS (run=20261220-hillclimb-tool-steering-v1)`, exit 0 | PASS |
| 20 | Offline drive `preprocess` -> `PREPROCESS PASS` exit 0; `policy` -> `POLICY PASS` exit 0; `evidence-check` -> `EVIDENCE-CHECK PASS` exit 0 (run on clean clone at `bdc7362`) | PASS |
| 21 | Listener drive `mock-eval` -> NOT VERIFIED inside nono: `listen EACCES: permission denied 127.0.0.1` (no nono bypass attempted) | NOT VERIFIED |
| 22 | Listener drive `benchmark` -> NOT VERIFIED inside nono: `listen EACCES: permission denied 127.0.0.1` | NOT VERIFIED |
| 23 | Listener drive `protocol-bakeoff` -> NOT VERIFIED inside nono: `listen EACCES: permission denied 127.0.0.1` | NOT VERIFIED |
| 24 | Drive `visual-proof` -> NOT VERIFIED inside nono: fails on missing `verify/mock-eval/eval-summary.json` because `mock-eval` server bind is blocked | NOT VERIFIED |
| 25 | Offline test coverage exists for mock/eval/harness paths (57 passing tests include `HttpClefProvider`, `CachingProvider`, `parseSystemOneResponse`, binary protocol, harness/harness eval tests) | PASS |
| 26 | `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` -> `evidence OK` exit 0; `git diff --check` exit 0 | PASS |
| 27 | Visual proof PNG: magic `89504e470d0a1a0a`, IHDR 936x977, 8-bit/color RGB, non-interlaced, 151,751 bytes; `checks.mjs png` PASS; `index.md` size/dimensions/capture path/source summary match; `summary.txt` values match recomputed metrics | PASS |
| 28 | `decisions.tsv`: header matches show-me-your-work columns; 10 rows; all cited evidence paths resolve; order freeze -> diagnosis -> dev -> selection -> held-out -> gate -> verification -> visual-proof | PASS |
| 29 | Builder `report.md` and `pr-body.md` claims match recomputed artifacts; pr-body has required headings, artifact/command/visual items; verifier status remains "pending" (not edited per verifier brief; this report is the verifier record) | PASS |
| 30 | Live provider (`ssh:aorus1`) execution not independently re-run (out of scope; artifacts recomputed and internally consistent, 0 provider errors, observed model `alpha-x-ai/clef-flash-NVFP4`) | NOT VERIFIED |

Counts: **25 PASS, 0 FAIL, 5 NOT VERIFIED** (4 listener/visual-proof drives inside nono + live provider re-execution).

## Commands run and results

- `git status --porcelain=v1` -> clean; `git rev-parse HEAD` -> `bdc7362202e23d440735554b77c4c83887866463`; `origin/main` -> `d0157f581923a99182bbdb9acb5e51bb58df2afd`; `git log --oneline origin/main..HEAD` -> one commit `bdc7362`.
- `git diff --name-status origin/main..HEAD` -> 46 files (5 modified docs/check/test, 1 new fixture, 40 new evidence artifacts); no `src/`, `package.json`, old fixture, old artifact, host/UI changes.
- `sha256sum fixtures/benchmark-corpus-v2.json fixtures/benchmark-corpus.json fixtures/synthetic-corpus.json` -> `24d3a659...` / `e60f7e56...` / `5cbb4df3...`, bytes 138,664.
- Independent Node checks over fixture and result JSONL (counts, categories, duplicates, expected consistency, URLs, decisions, per-category, calibration/Brier, latency/tokens/cache) -> all match report tables.
- `TMPDIR=/var/tmp npm test` -> 57 pass / 0 fail.
- `TMPDIR=/var/tmp npm run typecheck` -> exit 0.
- Clean clone at `bdc7362` under `/var/tmp`: `VERIFY_RUN_ID=20261220-hillclimb-tool-steering-v1 bash .../verify.sh doctor` -> PASS; doctor log identical to committed `verify/doctor.log`.
- Clean clone drives: `preprocess` exit 0, `policy` exit 0, `evidence-check` exit 0; `mock-eval`/`benchmark`/`protocol-bakeoff` exit 1 with `Error: listen EACCES: permission denied 127.0.0.1`; `visual-proof` exit 1 with `ENOENT .../verify/mock-eval/eval-summary.json`.
- `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` -> `evidence OK`; `git diff --check` -> exit 0.
- `node .agents/skills/verify-injection-sentinel/scripts/checks.mjs png .../hillclimb-tool-steering-v1.png` -> PASS (151751 bytes); `file` -> PNG 936 x 977, 8-bit/color RGB.

## Notes / limits

- Nono blocks `listen(127.0.0.1)` in this environment (`EACCES`), so the four listener-dependent drives could not be run; no bypass attempted. Offline tests cover the provider/harness/protocol paths.
- `pr-body.md` still lists independent verifier as pending and was not edited because the verifier is restricted to this report-only commit; the builder report and PR claims are accurate aside from that expected pending status.
- Gate remains NOT MET; c3 is candidate-only and production defaults/active enforcement are untouched (OFF).

VERDICT: PASS
