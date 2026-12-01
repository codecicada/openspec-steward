# Tasks

## 1. Parser

- [x] 1.1 In `scripts/check-specs/lib/parse.test.mjs`, assert `parseSpec` returns `renames: [{ from, to }]` for `FROM:`/`TO:` lines under `## RENAMED Requirements` (bulleted or not, backticked or not), `renames: []` for a main spec, and a bullet-form `REMOVED` name as a requirement with operation `REMOVED` and no scenarios. Run it red, then extend `parseSpec` in `scripts/check-specs/lib/parse.mjs`. Verify: `npm test` passes. Accept: the existing `parseSpec` tests pass unchanged; a `FROM:` line outside a RENAMED section adds no rename.
  - tdd: yes — the new fields do not exist yet
  - red: `node --test scripts/check-specs/lib/parse.test.mjs` → `ℹ fail 4`, first `✖ reads RENAMED pairs, bulleted or not, backticked or not`

## 2. Snapshot and verify

- [x] 2.1 In `scripts/archive-snapshot/lib/snapshot.test.mjs`, test `buildSnapshot({ change, root, deltas, live, files })`: per capability its live requirements, the delta's requirements with operation and scenario names, renames and drop markers, and the file hashes. Run it red, then write `scripts/archive-snapshot/lib/snapshot.mjs`, reusing `parseSpec` and `parseDropMarkers`. Verify: `npm test` passes. Accept: a skip_specs change yields no capabilities and every file hash.
  - tdd: yes — the module does not exist
  - red: `node --test scripts/archive-snapshot/lib/snapshot.test.mjs` against a stub exporting the three names → `ℹ fail 33`, first `✖ a snapshot records each capability: live, delta, renames, drops, hashes`
- [x] 2.2 In the same test file, test `readSnapshot(text, { root })`: `null`, empty, whitespace, invalid JSON, a wrong `version`, a missing field and another root each give one finding; a valid snapshot gives `{ snapshot }`. Run it red, then implement. Verify: `npm test` passes. Accept: no input returns neither a snapshot nor a finding.
  - tdd: yes — fail-closed reading is new behaviour
  - red: the same run → `✖ a valid snapshot reads back`, `✖ a snapshot that is missing is one finding, never a snapshot`
- [x] 2.3 In the same test file, test `verifySnapshot({ snapshot, specs, files, changes, archive })` against each scenario of the three `--verify` requirements in the delta spec: faithful apply passes; change still active; no archive directory; ADDED doubled; MODIFIED lost a live scenario; the same loss under a drop marker passes; MODIFIED lost a delta scenario; REMOVED still there (header and bullet forms); rename not applied; rename plus MODIFIED keeps `from`'s scenarios; an unnamed requirement lost; an untouched spec changed, appeared, disappeared. Run it red, then implement. Verify: `npm test` passes. Accept: each finding names the capability and the requirement, scenario or file.
  - tdd: yes — the verify does not exist
  - red: the same run → `✖ a change still active was not archived`, `✖ an untouched spec that changed is named`

## 3. Bin

- [x] 3.1 In `scripts/check-specs/smoke-bin.sh`, add observation I: in a fresh consumer fixture, `--snapshot` exits 0 printing a path outside it, `openspec archive --yes` runs, `--verify` exits 0 and the snapshot is gone; then a second snapshot, an edit to an untouched spec, and `--verify` exits 1 naming that file; an empty `--file` exits 1 saying empty. Fix the header's observation count and list. Run it red, then write `scripts/archive-snapshot/index.mjs` (`--snapshot <change>`, `--verify`, `--root`, `--file`, `--help`; exit 0/1/2; the entry guard of `scripts/archive-head/index.mjs`) and add the bin to `package.json`. It reads deltas with `collectSpecs`, exported from `scripts/check-specs/index.mjs` rather than written a second time. Verify: `npm run test:bin` passes. Accept: a `--file` inside the root exits 2.
  - tdd: yes — the bin does not exist, so the smoke observation fails first
  - red: `npm run test:bin` → `2 smoke observation(s) failed`, first `FAIL snapshot should exit 0 writing outside the consumer (got 127 ... openspec-archive-snapshot: not found)`

## 4. Docs

- [x] 4.1 In `commands/archive-on-green.md` steps 3 and 5, `skills/openspec-change-flow/SKILL.md` "After archiving" and `docs/change-flow.md` "Archive on green", name `--snapshot <name>` before the archive and `--verify` after it, and say a missing or empty snapshot fails. Verify: `grep -n 'archive-snapshot' commands/archive-on-green.md skills/openspec-change-flow/SKILL.md docs/change-flow.md` hits each file. Accept: the prose checklists the bin now runs are replaced, not repeated.
  - tdd: no — prose
- [x] 4.2 In `README.md` add the bin beside the archive-head gate and fix the smoke-test observation list; in `AGENTS.md` add `scripts/archive-snapshot/` to the map; in `CHANGELOG.md` add a line under `## Unreleased` / `### Added`. Verify: `grep -n 'openspec-archive-snapshot' README.md AGENTS.md CHANGELOG.md` hits each. Accept: no consumer action is listed, since none is needed.
  - tdd: no — prose

## 5. Gates

- [x] 5.1 Run every gate in `AGENTS.md`. Verify: `npm test`, `npm run test:bin`, `npm run test:gates`, `npm run test:plugin` and `node scripts/check-specs/index.mjs --root .` all exit 0.
  - tdd: no — runs existing gates

## Workflow follow-up

- At the archive, run `node scripts/archive-snapshot/index.mjs --snapshot add-archive-snapshot-script` before `openspec archive` and `--verify` after it.
- In a scratch copy outside the tree, edit an untouched spec after a snapshot and see `--verify` fail naming it; an empty snapshot must fail too.
