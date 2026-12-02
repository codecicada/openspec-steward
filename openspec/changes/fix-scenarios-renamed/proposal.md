# Proposal

- The `scenarios` check follows a RENAMED requirement to its live counterpart.
- Today a renamed and modified requirement fails with "has no current version".
- A drop marker may name the requirement by its old or its new name.

## Why

OpenSpec applies RENAMED before MODIFIED and requires a MODIFIED entry to use
the new (TO) name. The check looks the MODIFIED name up in the live spec, where
only the old (FROM) name exists, so the one form OpenSpec accepts is refused,
and its scenarios are never compared.

## What Changes

- `scripts/check-specs/lib/scenarios.mjs` maps each TO name to its FROM name
  from the delta's `renames`, which `parseSpec` already returns.
- Unit tests, a new `scenario-drop-check` spec, and a changelog line.

## Non-goals

- Checking RENAMED itself; `openspec validate` and the archive snapshot do.

## Capabilities

### New Capabilities
- `scenario-drop-check`: the `scenarios` check, including renamed requirements.

### Modified Capabilities
