# Proposal

- The `strict` check validates open changes too, not only main specs.
- The flow skill runs `openspec validate <name> --strict` after propose.
- An open change failing strict validation now fails the checker.

## Why

`strict` runs `openspec validate --specs --strict`, so no gate validates an open
change. A delta requirement over the CLI's 500-character limit passes CI and
fails only after archive, costing another CI cycle.

## What Changes

- `strict` runs `openspec validate --specs --changes --strict`, once.
- A finding's fix names the `--strict` rerun.
- `openspec-change-flow` gains the validate step.
- The bin smoke test sees `strict` name an open change.

## Non-goals

- Restating the CLI's limits.
- A 150-word proposal check.
- Skipping `skip_specs` changes: the CLI passes them.

## Capabilities

### New Capabilities
- `strict-validation`: what `strict` validates and reports.

### Modified Capabilities

## Impact

`scripts/check-specs/`, the flow skill, docs, `CHANGELOG.md`.
