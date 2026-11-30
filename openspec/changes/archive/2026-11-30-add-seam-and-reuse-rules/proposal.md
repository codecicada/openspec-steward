# Proposal

- Design rule: name the seam extended, and the scenario each new part serves.
- Tasks rule: a task that would duplicate behaviour refactors its owner.
- Init writes both; earlier setups are told what they lack.

## Why

Apply's "keep changes minimal" reads as "smallest local patch", which breeds
copies. Nothing at propose, where scope is fixed, asks what a design extends
or stops a task copying owned behaviour.

## What Changes

- Two items in `STEWARD_RULES` and this repository's `rules:` block.
- The init spec's missing-rules scenario, which assumed one `design:` item.
- The README's init section.

## Non-goals

- Editing generated OpenSpec skills.
- A check enforcing either rule.
- Init appending to an existing block.
- A release.

## Capabilities

### New Capabilities

### Modified Capabilities
- `project-init`: init's rules guard against duplication.

## Impact

`openspec/config.yaml`, `scripts/init/lib/`, `README.md`.
