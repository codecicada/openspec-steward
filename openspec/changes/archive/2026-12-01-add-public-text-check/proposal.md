# Proposal

- A repository declares itself public in `openspec-steward.json`.
- `openspec-check-public` matches published text against a deny-list kept outside the tree.
- The flow runs it before every PR body, push, archive commit and squash message.

## Why

The flow never reads the text it publishes. In a public repository, PR bodies,
commit messages and archived change folders carried private context out, and
each had to be scrubbed after the push.

## What Changes

- `public` key in `openspec-steward.json`; this repository declares it.
- New bin: stdin, paths, and `git log <base>..HEAD`; a hit exits 1.
- Flow skill, `/archive-on-green`, docs, README, CHANGELOG.

## Non-goals

- Scanning the code diff.
- Running the check in CI.
- Shipping or committing any deny-list.

## Capabilities

### New Capabilities
- `public-text-check`: the declaration, the deny-list, the bin and where the flow runs it.

### Modified Capabilities

## Impact

`scripts/check-public/`, `scripts/check-specs/lib/config.mjs`, `package.json`,
`openspec-steward.json`, smoke test, skill, command, docs.
