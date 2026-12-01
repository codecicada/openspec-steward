# Proposal

- `openspec-archive-snapshot --snapshot <change>` records what the archive will
  change; `--verify` checks the apply against it.
- It fails closed: no snapshot, an empty one or an unreadable one is a finding.
- `/archive-on-green` steps 3 and 5 run it instead of prose.

## Why

Steps 3 and 5 are prose, so each agent writes its own snapshot. One that writes
nothing makes the verify compare nothing: an empty green.

## What Changes

- A new bin, `openspec-archive-snapshot`, in `scripts/archive-snapshot/`.
- `parseSpec` also reads `RENAMED` pairs and bullet-form `REMOVED` names.
- The archive command, the flow skill, `docs/change-flow.md`, the README and
  the bin smoke test name it.

## Non-goals

- Running `openspec archive` inside the bin.
- A check in `openspec-check-specs`.
- A release.

## Capabilities

### New Capabilities
- `archive-snapshot`: snapshot before an archive, verify the apply after it.

### Modified Capabilities

## Impact

`scripts/archive-snapshot/`, `scripts/check-specs/lib/parse.mjs`,
`package.json`, `scripts/check-specs/smoke-bin.sh`, docs.
