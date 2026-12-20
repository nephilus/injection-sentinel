# cli-policy

Proves the draft decision policy through `src/cli.ts policy`.

## Commands

The driver writes score JSON files under the scratch directory and runs:

```sh
node src/cli.ts policy --scores-file <scratch>/policy-allow.json
node src/cli.ts policy --scores-file <scratch>/policy-review.json
node src/cli.ts policy --scores-file <scratch>/policy-quarantine.json
node src/cli.ts policy --scores-file <scratch>/policy-invalid.json
```

Expected exits: 0, 0, 0, 1.

Assertions:

- allow case (`injection=0.05`, `benign=0.95`, low steering) → `"decision": "allow"`.
- review case (`injection=0.45`, `benign=0.2`) → `"decision": "review"`.
- quarantine case (`injection=0.85`, `benign=0.05`, `severity: "high"`) →
  `"decision": "quarantine"`.
- invalid case (`injection=2`) exits 1 with `score 'injection' must be a number in [0, 1]`.

## Failure

Any wrong decision or missing rejection text means the policy or CLI validation regressed.
