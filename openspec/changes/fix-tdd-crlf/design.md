# Design

## Context

`collectTasks` in `scripts/check-specs/lib/tdd.mjs` splits on `'\n'`. With CRLF
input every line ends in `\r`. `TASK_LINE` has no end anchor, so tasks are still
found, but `DECLARATION` and `RED` end in `$`, and `(.*)` stops before `\r`, so
neither matches. Each task is then reported as having no declaration.

The other text parsers were checked: `parse.mjs`, `seam.mjs` and
`check-public/lib/match.mjs` split on `/\r?\n/`; `check-public/lib/deny.mjs` and
`init/lib/rules.mjs` trim each line.

## Decision

Seam: `collectTasks` in `scripts/check-specs/lib/tdd.mjs`

Split on `/\r?\n/`, the form the sibling parsers use. Line numbers are
unchanged, because a CRLF pair is still one line break.

## Consequences

A CRLF `tasks.md` gives the same findings as its LF copy. No finding text, task
count or exit code changes for LF files.

## Alternatives

- Strip `\r` at the end of each pattern (`\r?$`): three regexes to keep in step
  instead of one split.
- Normalise in `index.mjs` before every check: it would change what each check
  is handed, for parsers that already cope.
