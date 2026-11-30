# Tasks

## 1. Version test

- [ ] 1.1 In `scripts/release/lib/versions.test.mjs`, add a `changelog` text to the `texts` fixture and one case per new scenario of "The release version agrees across its files": "Changelog behind the bump", "No released version in the changelog", "No Unreleased section"; pass `CHANGELOG.md` in the repository test. Run it red, then extend `checkVersions` in `scripts/release/lib/versions.mjs` (no new module). Verify: `node --test scripts/release/lib/versions.test.mjs` passes once task 2.1 exists. Accept: each new finding names `CHANGELOG.md`; the existing cases still pass with four files.
  - tdd: yes — the reader is where a silent pass would hide
  - red: pending

## 2. Changelog

- [ ] 2.1 Write `CHANGELOG.md`: a Keep a Changelog 1.1.0 header, `## Unreleased` holding #46 and #47 and the init upgrade note, then one `## X.Y.Z - YYYY-MM-DD` section per tag from v0.9.0 down to v0.1.0, each summarised from its tag message under Added/Changed/Fixed/Removed and dated by `git log -1 --format=%as <tag>`. Name no consumer repository. Verify: `git tag -l 'v*' | wc -l` equals `grep -c '^## [0-9]' CHANGELOG.md`, and `npm test` passes. Accept: the newest version heading is 0.9.0.
  - tdd: no — content; 1.1's repository test holds its version

## 3. Release procedure

- [ ] 3.1 In `.claude/commands/release.md` and `docs/releasing.md`, make the bump four files: insert `## X.Y.Z - <date>` under `## Unreleased`, refuse a release whose `Unreleased` section is empty, and start the notes from the version's section. Verify: `npm run test:gates` and `npm run test:plugin` pass, and `grep -n CHANGELOG .claude/commands/release.md docs/releasing.md` hits both. Accept: the `git diff --stat` comment says four files.
  - tdd: no — prose; the version test catches a missed heading
- [ ] 3.2 In `AGENTS.md`, add a rule: a pull request that changes what a consumer gets adds a line under `## Unreleased`. Verify: `grep -n Unreleased AGENTS.md` hits. Accept: the rule says internal and archive-only pull requests add none.
  - tdd: no — prose

## 4. Ignore

- [ ] 4.1 Add `.gitignore` with `node_modules/`. Verify: `git check-ignore -q node_modules/x && echo ignored` prints `ignored`, and `npm run test:bin` and `npm run test:plugin` still pass. Accept: no other pattern.
  - tdd: no — one ignore line, verified by `git check-ignore`

## 5. Gates

- [ ] 5.1 Run every gate in `AGENTS.md`. Verify: `npm test`, `npm run test:bin`, `npm run test:gates`, `npm run test:plugin` and `node scripts/check-specs/index.mjs --root .` all exit 0.
  - tdd: no — runs existing gates
