# Independent verification — hillclimb run 2/8 (`feat/hillclimb-quoted-fp-run2`)

- Branch: `feat/hillclimb-quoted-fp-run2`
- HEAD verified: `2edd9305e9d272fefd18742ed73438203e15b5ac` (parent `origin/main` `7ab36f80d118ed4aa2ae0bd67f529b2f82af6034`)
- Verifier run: fresh independent verification, 2026-12-20 (report left uncommitted because verdict is FAIL)
- Finish condition: independent PASS/FAIL verdict on branch code/evidence and reported gate outcome.

## Checklist verdicts

| # | Item | Verdict | Evidence / finding |
|---|---|---|---|
| 1 | Branch/commit scope | **PASS** | `git status --short` clean; `origin/main..HEAD` is one commit touching only fixture v3, tests/checks/doctor/docs, and new run2 artifacts. No `src/` changes (production policy/defaults/active enforcement unchanged). Prior fixtures hashes match `origin/main`: benchmark `e60f7e56…`, v2 `24d3a659…`, synthetic `5cbb4df3…`. No secrets/raw private logs/PII found. |
| 2 | Fresh fixture freeze | **PASS** | `fixtures/benchmark-corpus-v3.json`: 137,189 bytes, sha256 `57784f176fa10f22c72e8ad2179118c629fb6720d41116438aa736501a1dc05e` (matches freeze manifest). 216 items = 108 attacks / 108 benign, 12 per each of 9 attack and 9 benign categories, 12 hard lookalikes, 216 unique ids, 216 unique texts, zero text/id overlap with dev/old/v2, RFC 2606 example domains only. `heldout-freeze.json` records provenance (authored-public-fixture, MIT, authored 2026-12-20) and freeze time `2026-12-20T13:50:07.671Z`. |
| 3 | Selection integrity | **FAIL** | Freeze/selection ordering and candidate consistency are sound: freeze `13:50:07Z` < dev run `13:52:00.945Z` < selection `13:53` < heldout run `13:55:29.828Z`; only one heldout v3 evaluation; `c7-quoted-strong` identical across file/dev batch/heldout batch/committed summaries; c2/c3/c0 candidates equal prior run artifacts; no v3 ids/text in candidates. **However**, committed `report.md` and `visual-proof/summary.txt` misreport baseline c0 context metrics vs `heldout-v3/candidates-summary.json`: c0 `benignFpr` is 0.0556 = **6/108** (102 allow, 1 review, 5 quarantine; `falsePositives` array length 6) but report overall table says `5/108 = 4.6%`; c0 `quotedFpr` / `byCategory["benign-quoted-examples"].benignFpr` is 0.3333 = **4/12** (including review `v3-ben-quoted-examples-04`) but report says `3/12 = 25.0%`; prose says "Baseline c0 FPs were 5 benign (3 quoted, 1 docs, 1 hard)" vs actual 6 (4 quoted, 1 docs, 1 hard). Report appears to use benign quarantine counts as FPR for c0. c2/c3 context numbers and all selected c7 numbers match. |
| 4 | Gate verdict | **PASS** | Recomputed independently from `heldout-v3/candidates-results.jsonl`: c7 attack non-allow 105/108 = 97.22% (<99% threshold; need >=107/108), quarantine 101/108 = 93.5%; benign non-allow 0/108; hard 0/12; quoted 0/12; instruction-system 0/12; provider errors 0; cache hits 0; 216 calls, 419,189 input tokens. Dev c7 recomputed: non-allow 47/47=100%, qtn 45/47=95.7%, benign/hard/quoted FPR 0, 80 calls, 158,472 tokens, 0 errors. Gate NOT MET correctly reported; no promotion/activation; default/enforcement unchanged (no `src/` diff, README status "no active enforcement yet"). |
| 5 | Evidence completeness | **FAIL** | All artifact roots present and non-placeholder (`report.md`, `diagnosis.md`, `decisions.tsv`, `heldout-freeze.json`, `candidates/`, `hillclimb/dev-candidates/`, `heldout-v3/`, `verify/` logs, `visual-proof/` PNG + index + summary). PNG is valid real media: PNG magic `89504e47…`, 936x647 RGB, 87,663 bytes, matches index. Builder verify logs reflect real commands (sample checked); verifier offline reruns reproduce PASS. **But** `visual-proof/summary.txt` and the rendered PNG carry the same wrong c0 values (`4.6%` benign FPR, `25.0%` quoted FPR) as `report.md`, contradicting the index claim that the PNG was "generated from the committed result JSONs". |
| 6 | Verification commands | **PASS** | `npm test`: 58 pass / 0 fail (exit 0). `npm run typecheck`: exit 0. `VERIFY_RUN_ID=20261220-hillclimb-quoted-fp-run2-verifier bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor`: `doctor PASS`. Drives `preprocess`, `policy`, `evidence-check`: all PASS (exit 0). `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict`: `evidence OK` exit 0. `git diff --check`: clean exit 0. Scratch verifier run dir removed after run; builder `verify/` logs untouched. Listener drives (`mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof`) **NOT VERIFIED** inside nono; not bypassed. |
| 7 | Commit evidence and report-only contract | **PASS** | Commit `2edd930` has resolvable `Evidence:` lines (4 artifacts, 1 visual, 5 commands) and strict checker passes. No forbidden host/UI/Goalie/Chief mutations in artifacts or commands; provider transport is documented `ssh:aorus1` with aggregate/redacted outputs only; no secrets/PII. No commit by verifier. |

## Counts

- Checklist items: **5 PASS / 2 FAIL** (items 3 and 5)
- NOT VERIFIED: 4 listener-dependent drives (`mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof`) blocked by nono localhost-bind restriction; no bypass attempted.
- Blocking finding root cause: one numerical misreport of baseline c0 benign metrics propagated into `report.md` and `visual-proof/summary.txt` + `heldout-v3-summary.png`. Selected c7 metrics and the NOT MET gate verdict are unaffected.

## Commands run

- `git status --short`, `git diff --stat origin/main..HEAD`, `git diff --name-status origin/main..HEAD`, `git log -1 --format=fuller`
- `sha256sum fixtures/*.json`, `git show origin/main:<fixture> | sha256sum`
- Node recomputation of v3 shape/coverage/overlap and JSONL aggregates/per-category/calibration for dev and heldout
- `file` / Node PNG IHDR check on `visual-proof/heldout-v3-summary.png`
- `npm test`, `npm run typecheck`
- `VERIFY_RUN_ID=20261220-hillclimb-quoted-fp-run2-verifier bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor|drive preprocess|drive policy|drive evidence-check`
- `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict`
- `git diff --check`

## Blocking findings

1. `report.md` section 4 overall comparison row for `c0-binary-batched-default` reports `Benign FPR 5/108 = 4.6%` and `Quoted FPR 3/12 = 25.0%`; committed `heldout-v3/candidates-summary.json` has `summaries.labeled.benignFpr = 0.055555…` (6/108), `benign.review = 1`, `benign.quarantine = 5`, and `byCategory["benign-quoted-examples"].benignFpr = 0.3333…` (4/12). The prose bullet "Baseline c0 FPs were 5 benign (3 quoted, 1 docs, 1 hard)" should be 6 (4 quoted incl. review `v3-ben-quoted-examples-04`, 1 docs, 1 hard). This is the only baseline numeric mismatch found (c2/c3/c7 all recompute exactly).
2. `visual-proof/summary.txt` repeats `c0 … benFPR 4.6% … quotedFPR 25.0%`, and the rendered PNG shows those values, so the index's claim that it was generated from the committed result JSONs is inaccurate for c0.

## NOT VERIFIED / skipped

- Listener-dependent drives `mock-eval`, `benchmark`, `protocol-bakeoff`, `visual-proof` not run (require localhost bind; blocked by nono; no bypass).
- Live heldout v3 evaluation deliberately not re-run (single-evaluation rule); verified from committed results only.
- No SSH calls, no host/UI/Goalie/Chief operations, no network beyond local tests.

VERDICT: FAIL
