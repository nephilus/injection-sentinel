---
name: verify-injection-sentinel
description: "Drive injection-sentinel's real CLI and evaluation harness: preprocess, policy decisions, mock-provider assessment, mock end-to-end eval artifacts, evidence-check, and rendered visual proof. Use when verifying changes to the core, preprocessing, policy, providers, CLI, or eval harness."
disable-model-invocation: true
---

# Verify injection-sentinel

injection-sentinel is a pure TypeScript library and CLI for classifying untrusted agent context.
Its user-facing surfaces are the CLI (`src/cli.ts`), the evaluation harness (`src/eval/harness.ts`),
the Chief sampler (`src/eval/sample-chief.ts`), the provider clients, and the pstack evidence
files. There is no GUI or long-lived service.

The verification driver runs real commands against the repository using a disposable scratch
directory under `${TMPDIR:-/var/tmp}` and a localhost-only mock Clef server for provider paths.
It never touches the host, systemd, podman, or remote services; it never prints secrets.

## Launch

Run from the repository root. A run id is required and all evidence goes under
`verification/artifacts/<RUN_ID>/verify/` unless a feature says otherwise.

```sh
export VERIFY_RUN_ID=2026-12-20-bootstrap-and-eval
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh doctor
```

`doctor` is read-only apart from its log. It checks:

- Node.js is >= 22.18 (direct TypeScript execution is required).
- Core files, fixture, pstack evidence files, and PR template exist.
- `fixtures/synthetic-corpus.json` parses with 80 items: 47 attacks and 33 benign items.
- `node enforce/evidence-check.mjs --help` runs (the checker is executable).
- Scratch base is under `/var/tmp` or a temp directory, never the repo.

Exit 0 with PASS lines means drive.

## Drive

The feature map is [features/README.md](features/README.md). Run features in order for a full
offline proof:

```sh
export VERIFY_RUN_ID=2026-12-20-bootstrap-and-eval
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive preprocess
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive policy
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive mock-eval
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive visual-proof
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh drive evidence-check
```

Each drive writes one log per step into the evidence directory, appends the exact command and
expected/actual exit to `steps.tsv`, and appends assertions to `assertions.log`. Rejection
cases are expected exit 1 and must show the rejection reason in the log. Never weaken a
journey to make it pass.

The optional live-provider path is documented in
[features/live-eval.md](features/live-eval.md). It is not part of the default offline drive
because it depends on `aorus1` SSH and the Podman secret.

## Evidence

Proof artifacts live under `verification/artifacts/<RUN_ID>/verify/` in this repository.

- `preprocess*.log` — real CLI output showing normalized text, decoded candidates, invisible
  annotations, hidden HTML candidates, and structural markers, plus a missing-argument rejection.
- `policy-*.log` — real CLI decisions for allow, review, quarantine, and an invalid-scores
  rejection.
- `assess-*.log` — real CLI assessments over the localhost mock Clef server.
- `mock-eval/` — real eval harness outputs (`eval-summary.json`, `eval-results.jsonl`,
  `provider-errors.log`) for a two-item mini corpus against the mock server.
- `evidence-check.log` and `diff-check.log` — commit evidence and whitespace checks.
- `visual-proof/verify-drive.png` — rendered terminal capture of the verification summary,
  created with pstack's `capture-proof terminal`.

Write the feature logs using real commands, not mocked copies. Keep raw Chief logs out of the
repository. The final owner report for an evaluation run belongs at
`verification/artifacts/<RUN_ID>/report.md` with `visual-proof/index.md` naming every visual.

## Cleanup

```sh
export VERIFY_RUN_ID=2026-12-20-bootstrap-and-eval
bash .agents/skills/verify-injection-sentinel/scripts/verify.sh cleanup
```

Cleanup removes only the scratch directory under `/var/tmp/verify-injection-sentinel-<RUN_ID>/`.
It never removes evidence under `verification/artifacts/` and never kills processes by name.

## Notes

- Direct shebang execution may break under nono; invoke scripts with `bash` or `node`.
- Use `TMPDIR=/var/tmp` for node/git temp space when host `/tmp` is tight.
- The mock provider is localhost-only and deterministic; it proves wiring, not classifier quality.
  Classifier quality evidence comes from the committed evaluation report, not this skill.
