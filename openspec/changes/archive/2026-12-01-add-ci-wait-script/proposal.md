# Proposal

- `openspec-wait-ci` waits for a pull request's CI on a pinned head SHA.
- It judges green by name against the base branch's required checks.
- `/verify-green`, `/archive-on-green` and the flow skill wait with it.

## Why

The commands forbid trusting `gh pr checks --watch` but give nothing to wait
with; hand-written loops let stale passes through. "Every required check"
never says which checks are required.

## What Changes

- `scripts/ci-wait/`: an I/O shell over a pure, tested core.
- A smoke observation; commands, skill and docs use it.
- The green rule: required checks, else every check.

## Non-goals

- Re-deriving the archive-head rule in the bin.
- Loosening a failing optional check.
- Any write to GitHub.

## Capabilities

### New Capabilities
- `ci-wait`: wait on a pinned head; judge required checks.

### Modified Capabilities
- `archive-head-ci`: the bin never counts `skipped` as green.

## Impact

`scripts/ci-wait/`, `package.json`, `commands/`, `skills/`, `docs/`, the
changelog.
