# Design

## Context

Release history is in 15 signed tag messages, mirrored as GitHub releases.
Between releases nothing records what has merged for consumers, so each set of
notes is reconstructed from `git log` at release time. The version a reader
sees is held equal across `package.json`, `.claude-plugin/plugin.json` and the
README `ref` by `checkVersions`; a changelog would be a fourth place to drift.

## Decision

1. **Seam.** `checkVersions` in `scripts/release/lib/versions.mjs` gains a
   `changelog` text, read like the other three and compared by the same
   majority rule. Scenarios: "Changelog behind the bump", "No released version
   in the changelog", "No Unreleased section". No new module.
2. **Format.** Keep a Changelog 1.1.0 headings, unlinked: `## Unreleased`
   first, then `## X.Y.Z - YYYY-MM-DD`, newest first, with Keep a Changelog's
   section types plus `### Upgrading`, for what a consumer must do, as the
   release notes already say it. Unlinked keeps the bump to one
   `sed` and the file free of URLs that a rename would break.
3. **Reader.** The changelog's version is its first `## X.Y.Z - YYYY-MM-DD`
   heading. `## Unreleased` must be the first `## ` heading. Either missing is
   a finding, never a skip.
4. **Backfill.** One section per tag, v0.1.0 to v0.9.0, summarised from the
   tag message, dated by the tagged commit. Entries since v0.9.0 go under
   `Unreleased`.
5. **Release.** The bump inserts `## X.Y.Z - <date>` under `## Unreleased`,
   so the entries move to the version and `Unreleased` starts empty. `/release`
   refuses a version whose `Unreleased` section is empty. Notes start from
   that section.
6. **Who writes entries.** `AGENTS.md`: a pull request that changes what a
   consumer gets adds a line under `Unreleased`. Not checked: internal and
   archive-only pull requests rightly add none.
7. **`.gitignore`.** `node_modules/` only, for the scenario "Install leaves
   the tree clean": `docs/maintaining.md` installs the CLI into the checkout,
   and `/start-change` refuses a dirty tree.

## Consequences

- A release touches four files, and a missed changelog heading turns
  `npm test` red.
- Contributors write the entry when they know the change best.

## Alternatives

- **Generate from Conventional Commits.** Rejected: subjects say what changed
  in the code, not what a consumer must do.
- **Linked headings.** Rejected: two more lines per release for no check.
- **Changelog without a version test.** Rejected: a fourth unchecked copy.
