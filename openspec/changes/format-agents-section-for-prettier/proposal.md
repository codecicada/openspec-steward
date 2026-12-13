# Proposal

- The `AGENTS.md` section init writes has a blank line after its begin marker and before its end marker.
- Prettier's Markdown formatter leaves the section as init writes it, so a consumer's format check stays green after init.
- Init stays idempotent, also on a section a formatter has already padded.

## Why

Prettier puts a blank line between every pair of Markdown blocks, the steward markers included. The section has none inside its markers, so a consumer repository that checks formatting fails as soon as init writes the section. Formatting it by hand does not last: the next init run writes the unpadded section again.

## What Changes

- Two blank lines in `AGENTS_SECTION`.
- The section's line cap moves from seven to nine.

## Non-goals

- Formatter settings other than Prettier's defaults, such as `proseWrap: always`.
- New wording.
- A release.

## Capabilities

### New Capabilities

### Modified Capabilities
- `project-init`: section layout and line cap.

## Impact

`scripts/init/lib/agents.mjs`, its tests, `AGENTS.md`, `README.md`, `CHANGELOG.md`.
