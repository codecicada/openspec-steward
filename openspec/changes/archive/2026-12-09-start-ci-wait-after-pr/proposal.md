# Proposal

- Opening a pull request starts `openspec-wait-ci` on the pinned head, in the same turn.
- Every later push starts it again on the new head.
- The agent never asks the human to say "green".

## Why

The flow archives on green without asking, but never says when the wait
starts. Sessions end their turn after opening the PR: one is woken by a CI
notification, another asks the human to say "green".

## What Changes

- `openspec-change-flow` skill: the wait starts when the PR opens or a push
  lands; a turn that ends mid-wait says so.
- `docs/change-flow.md`: match.

## Non-goals

- No change to `openspec-wait-ci` or the green rule.
- No change to the `AGENTS.md` section `openspec-steward-init` writes.

## Capabilities

### New Capabilities
- `ci-wait-start`: when the wait for green starts, and who triggers it.

## Impact

`skills/openspec-change-flow/SKILL.md`, `docs/change-flow.md`, `CHANGELOG.md`.
