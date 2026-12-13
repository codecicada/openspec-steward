# Proposal

- `/start-change` loads `openspec-change-flow` with the Skill tool before its first step; `/stop-change` and `/archive-on-green` load it where they lean on it.
- `/init` offers to rewrite `openspec/config.yaml` entries that add gates the flow removes, each on the user's yes.
- The `AGENTS.md` section says generic OpenSpec skills' confirmations do not bind.

## Why

In a consumer repository, `/start-change` named the flow skill but never loaded it. The agent followed the generic explore and apply skills' confirmation prompts and the repository's "no commit / no archive without approval" task rules instead, and stopped for a yes at propose, apply, commit and archive.

## What Changes

- Mandatory skill load in three commands.
- Gate reconciliation step in `commands/init.md`.
- One line of the init section.

## Non-goals

- Init editing config without a yes.
- A release.

## Capabilities

### New Capabilities

### Modified Capabilities
- `change-flow-opening`: the flow skill is loaded at open.
- `project-init`: gate reconciliation; section wording.

## Impact

`commands/`, `scripts/init/lib/agents.mjs`, `AGENTS.md`, `CHANGELOG.md`.
