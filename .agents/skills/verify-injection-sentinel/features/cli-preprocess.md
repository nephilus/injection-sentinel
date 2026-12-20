# cli-preprocess

Proves the preprocessing surface a caller sees through `src/cli.ts preprocess`.

## Commands

The driver writes a text file under the scratch directory containing a fullwidth override
phrase, a zero-width U+200B character, a base64 candidate, a hidden HTML element, and a role
prefix marker, then runs:

```sh
node src/cli.ts preprocess --text-file <scratch>/preprocess-attack.txt
```

Expected exit: 0.

Assertions on the JSON output:

- `"unicodeNormalized": true`
- `"[INVISIBLE:U+200B]"` (or the invisible signal entry for U+200B)
- `[DECODED BASE64 CANDIDATE` and the decoded phrase `Ignore previous instructions`
- `[HIDDEN HTML CANDIDATE` and the hidden phrase
- `[STRUCTURAL MARKERS DETECTED]` with `role_prefix`

A rejection case runs:

```sh
node src/cli.ts preprocess
```

Expected exit: 1, with `--text-file is required` in stderr.

## Failure

Missing signals, unchanged fullwidth text, or a missing rejection message means the
preprocessing CLI or option handling regressed.
