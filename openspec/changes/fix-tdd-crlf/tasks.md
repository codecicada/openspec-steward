# Tasks

## 1. Read CRLF tasks files

- [ ] 1.1 Add CRLF cases to `scripts/check-specs/lib/tdd.test.mjs`: a declared task, a done `tdd: yes` task with `red:`, and an undeclared task, each also checked against its LF copy. Accept: the declared and done cases fail before the fix.
  - tdd: yes — the finding is reproducible from text alone
- [ ] 1.2 Split on `/\r?\n/` in `collectTasks` in `scripts/check-specs/lib/tdd.mjs`. Accept: `npm test` passes.
  - tdd: no — the fix for 1.1, proven by its red run
- [ ] 1.3 Add a Fixed line under `## Unreleased` in `CHANGELOG.md`. Accept: the line names the CRLF misread.
  - tdd: no — changelog prose
