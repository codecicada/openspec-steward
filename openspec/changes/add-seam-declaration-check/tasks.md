# Tasks

## 1. Check

- [x] 1.1 Write `scripts/check-specs/lib/seam.test.mjs` against a stub `checkSeamDeclaration` in `scripts/check-specs/lib/seam.mjs` that returns `[]`, one case per scenario of `design-seam-declaration` that the pure function decides (declared, none declared, empty value, separators only, declared twice, `none` with and without a reason, list marker, case, fenced example). Verify: `npm test` fails on the new cases. Accept: every failing case names a scenario.
  - tdd: yes — the stub passes only the cases that expect no finding
  - red: `node --test --test-reporter=tap scripts/check-specs/lib/seam.test.mjs` → `# fail 9`, first `not ok 3 - scenario "No seam declared": a design without the line fails, naming the file`
- [x] 1.2 Implement `checkSeamDeclaration({ path, text })` in `scripts/check-specs/lib/seam.mjs`, returning at most one `createFailure` that names the file, and the line when there is one. Verify: `node --test scripts/check-specs/lib/seam.test.mjs` passes. Accept: no I/O in the module; each finding's fix names both `Seam:` forms.
  - tdd: yes — 1.1 is its red
  - red: as 1.1 → `# fail 9` against the stub; `# pass 15` after
- [x] 1.3 In `scripts/check-specs/index.mjs`, read `design.md` beside `tasks.md` for each active change and register `createResult('seam', …)` after `tdd`, skipping a change with no `design.md`; update the header comment and `USAGE`. Verify: `node scripts/check-specs/index.mjs --root .` prints `specification checks passed (6)`. Accept: no other check's output changes.
  - tdd: no — wiring; 1.4's smoke observation covers it
- [x] 1.4 In `scripts/check-specs/smoke-bin.sh`, expect `(6)` wherever `(5)` was, and add observation I: an active change's `design.md` without the line fails `seam` naming it, the same file under `archive/` does not, and a declared one passes. Verify: `npm run test:bin` passes. Accept: the header lists I.
  - tdd: yes — the `(6)` expectation fails against the five-check bin
  - red: `sh scripts/check-specs/smoke-bin.sh` in a copy with the five-check `index.mjs` → `4 smoke observation(s) failed`, among them `FAIL undeclared design should fail naming seam (got 0: specification checks passed (5): …`
- [x] 1.5 From code review: in `scripts/check-specs/lib/seam.mjs`, split lines on `\r?\n`, close a fence only on a bare fence line, read `none` only as a whole word, and say in the fix that the key is plain text at the start of a line; one `seam.test.mjs` case each. Verify: `node --test scripts/check-specs/lib/seam.test.mjs` passes. Accept: a CRLF design with the line passes.
  - tdd: yes — each case is a misread the review reproduced
  - red: `node --test --test-reporter=tap scripts/check-specs/lib/seam.test.mjs` → `# fail 3`, first `not ok 16 - CRLF line endings do not hide the declaration`

## 2. Rules

- [x] 2.1 In `scripts/init/lib/rules.test.mjs`, assert one `design` item names `Seam: ` and `Seam: none`, and change the expected parse, `SUPERSET` and the missing-`design:` case to the reworded item; change `DESIGN` in `scripts/init/lib/init.test.mjs` the same way. Run red, then reword the item in `STEWARD_RULES` (`scripts/init/lib/rules.mjs`) and in `openspec/config.yaml`, quoted. Verify: `npm test` passes, the config equality test included. Accept: the two blocks are identical.
  - tdd: yes — the new assertion fails against the old item
  - red: `node --test --test-reporter=tap scripts/init/lib/rules.test.mjs scripts/init/lib/init.test.mjs` → `# fail 6`, among them `not ok 24 - a steward design item gives both forms of the Seam: line`

## 3. Docs

- [x] 3.1 In `docs/checker.md`, say six checks; add `seam` to the table, the mermaid flowchart and sequence diagram, and a `### seam` section; make the passing summary `(6)` with every check named and the failing example `across 6 check(s)`. Verify: `grep -n 'five' docs/checker.md` shows only the smoke-test paragraph. Accept: the section states presence, not truth, is checked.
  - tdd: no — prose
- [x] 3.2 In `README.md`, add `seam` to the checker table, say six checks, change "Four of the five" to "Five of the six", and reword the lean-build bullet: the seam is declared and checked, scenario naming and reuse are left to the reader. Same counts in `docs/design.md` and `scripts/check-specs/lib/README.md`, which gets a `seam` section. Verify: `grep -rn 'of the five\|five checks\|Five checks' README.md docs/design.md scripts/check-specs/lib/README.md` prints nothing. Accept: the bullet no longer says no check enforces the rule.
  - tdd: no — prose
- [x] 3.3 In `CHANGELOG.md` under `## Unreleased`, add the `seam` check and the reworded rule under Added, and under `### Upgrading` that open changes without the line now fail and init refuses until the reworded item is added. Verify: `sed -n '/## Unreleased/,/## 0.10.0/p' CHANGELOG.md` shows both. Accept: Upgrading says what to do.
  - tdd: no — prose
- [x] 3.4 Run every gate in `AGENTS.md`. Verify: `npm test`, `npm run test:bin`, `npm run test:gates`, `npm run test:plugin` and `node scripts/check-specs/index.mjs --root .` all exit 0.
  - tdd: no — runs existing gates
