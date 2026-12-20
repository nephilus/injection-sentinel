# evidence-check

Proves the pstack scaffold and commit evidence for the branch.

## Commands

```sh
node enforce/evidence-check.mjs --help
node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict
git diff --check
```

Expected exit: 0 for each (`node enforce/evidence-check.mjs --help` prints usage and exits 2;
the driver checks that the usage text is printed instead of asserting exit 0).

Assertions:

- `.pstack/evidence.yml` contains `strict: true`.
- `.github/workflows/evidence.yml` and `.github/pull_request_template.md` exist.
- `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` exits 0;
  every commit on the branch has a resolvable `Evidence:` line.
- `git diff --check` prints nothing and exits 0.

## Failure

Any commit missing a resolvable `Evidence:` line, a strict-mode flag missing, or whitespace
errors means the branch is not ready for handoff.
