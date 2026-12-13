# Design

Seam: `AGENTS_SECTION` in `scripts/init/lib/agents.mjs`

## Context

Prettier's Markdown formatter separates every block with one blank line, and treats an HTML comment as a block. The section init writes is `BEGIN`, heading, blank, paragraph, `END`, so Prettier inserts a line after `BEGIN` and one before `END`. Prettier 3.8.1 makes exactly those two insertions and changes nothing else in the section. `applySection` replaces everything from `BEGIN` to `END`, so the next init run removes them again.

## Decision

1. `AGENTS_SECTION` becomes `BEGIN`, blank, heading, blank, paragraph, blank, `END`. Prettier leaves that layout unchanged, which makes a formatter's output and init's output the same bytes.
2. `applySection` does not change. Its output on a padded section is the padded section, so init stays idempotent with no normalising step.
3. The section's cap moves from seven lines to nine. The two added lines are blank; the text keeps its three lines.
4. The unit tests assert the blank lines rather than run Prettier. The package has no dependencies, and the unit test jobs install nothing.

## Consequences

Every consumer gets a two-line diff in `AGENTS.md` on the next init run. A consumer that already formatted the section by hand gets no diff for the padding.

## Alternatives

- Run Prettier in the unit tests: rejected, it adds a pinned tool to three CI jobs for one layout rule a string assertion holds.
- Join the paragraph onto one line to stay at seven lines: rejected, it gives one line of about 250 characters and still needs the two blank lines.
- Make `applySection` strip blank lines next to the markers: rejected, it handles a layout init can simply write correctly.
