# Proposal

- A sixth check, `seam`: each open change's `design.md` declares its seam.
- The line is `Seam: <module, file or interface>` or `Seam: none — <reason>`.
- Init's `design:` rule names that line; older setups are refused until reworded.

## Why

The design rule asks for the seam a change extends, but nothing checks it. A
design that never names one is detectable from text alone. The `tdd` check
shows the pattern: check that a declaration is there, not that it is true.

## What Changes

- `scripts/check-specs/lib/seam.mjs`, wired into `index.mjs` as `seam`.
- The `design:` item in `STEWARD_RULES` and this repository's `rules:` block.
- The checker docs, the README and the changelog.

## Non-goals

- Checking that the named seam exists or is right.
- Checking the reuse rule or the per-part scenario rule.
- A release.

## Capabilities

### New Capabilities
- `design-seam-declaration`: the `seam` check and its line format.

### Modified Capabilities
- `project-init`: the `design` item names the `Seam:` line.

## Impact

`scripts/check-specs/`, `scripts/init/lib/`, `openspec/config.yaml`, `docs/checker.md`, `README.md`, `CHANGELOG.md`.
