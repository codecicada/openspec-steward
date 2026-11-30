# Proposal

- `CHANGELOG.md` in Keep a Changelog form, backfilled from all 15 tags.
- Consumer-facing pull requests add to `Unreleased`; a release dates it.
- The version test reads the changelog; `.gitignore` keeps installs out.

## Why

What shipped lives only in tags and GitHub releases, written from memory at
release time. Nothing says what waits to ship, and nothing holds a changelog's
version to the others.

## What Changes

- `CHANGELOG.md`.
- `checkVersions` reads the newest changelog version as a fourth file.
- `/release`, `docs/releasing.md` and `AGENTS.md` add the changelog step.
- `.gitignore` with `node_modules/`.

## Non-goals

- Rewriting tags or GitHub releases.
- Link references.
- Checking that a pull request added an entry.
- A release.

## Capabilities

### New Capabilities

### Modified Capabilities
- `release-versions`: the changelog is a version file.
- `tool-pins`: installing a pinned tool leaves the tree clean.

## Impact

`CHANGELOG.md`, `.gitignore`, `scripts/release/lib/`, `.claude/commands/release.md`,
`docs/releasing.md`, `AGENTS.md`.
