# Tasks

## 1. Declaration

- [ ] 1.1 In `scripts/check-specs/lib/config.test.mjs`, assert `selectConfig` returns `public: true` from the current file, the raw value (`"yes"`) when it is not a boolean, `public: true` from a legacy-only file, and `public: false` when absent. Run it red, then return `public` from `selectConfig` in `scripts/check-specs/lib/config.mjs`. Verify: `node --test scripts/check-specs/lib/config.test.mjs` passes. Accept: `derivers`, `file` and `notes` are unchanged for every existing case.
  - tdd: yes — the legacy fallback must carry the new key, and only a test shows it does

## 2. Matcher and deny-list

- [ ] 2.1 In `scripts/check-public/lib/deny.test.mjs`, cover `parseDenyList` (comments, blanks, case-insensitive, invalid pattern names its line, empty list), `denyCandidates` (flag, env, XDG, home, in that order) and `insideRoot`. Run red against stubbed exports, then implement `scripts/check-public/lib/deny.mjs`. Verify: `node --test scripts/check-public/lib/deny.test.mjs` passes. Accept: scenarios "No list found", "List with no patterns", "Invalid pattern", "List inside the repository" each have a case.
  - tdd: yes — lookup order and the in-tree refusal are where a silent pass hides
- [ ] 2.2 In `scripts/check-public/lib/match.test.mjs`, cover `findHits` (source, line, pattern; one hit per pattern per line; clean text; a shape pattern) and `parseLog` (NUL-separated `git log -z --format=%H%n%B`, short SHA as source, message line numbers). Run red against stubs, then implement `scripts/check-public/lib/match.mjs`. Verify: `node --test scripts/check-public/lib/match.test.mjs` passes. Accept: "Hit on stdin", "Clean text", "Pattern covers a shape", "Commit messages" each have a case.
  - tdd: yes — line numbering and log splitting are off-by-one territory

## 3. The bin

- [ ] 3.1 In `scripts/check-public/index.test.mjs`, spawn the bin in a temporary git repository: not declared (exit 0, stderr note), invalid declaration (2), no list (2), list inside the root (2), no source (2), stdin hit (1, `stdin:3`), clean (0), `--path` change folder hit (relative path and line), `--log` hit (short SHA). Run red against a stub `index.mjs`, then implement `scripts/check-public/index.mjs` and add `openspec-check-public` to `package.json` `bin`. Verify: `npm test` passes. Accept: every exit code in design D8 is observed once.
  - tdd: yes — the exit codes are the contract the flow reads
- [ ] 3.2 In `scripts/check-specs/smoke-bin.sh`, add observation I: through the installed symlink, a declared root and a temporary deny-list, a stdin hit exits 1 naming `stdin:1` and clean text exits 0. Fix the header's observation list (it says six, lists A-F, runs A-H). Verify: `npm run test:bin` prints the new `ok` line. Accept: breaking the bin's entry guard in an installed copy would fail I.
  - tdd: no — the smoke test is itself the test; its red is the entry-guard failure it exists to catch
- [ ] 3.3 Add `openspec-steward.json` with `{ "public": true }` at the repository root (design D4). Verify: `node scripts/check-specs/index.mjs --root .` still passes all five checks, and `node scripts/check-public/index.mjs --stdin < /dev/null` exits 2 with no list. Accept: no deny-list is committed.
  - tdd: no — configuration; 3.1 covers the declared path

## 4. Flow and docs

- [ ] 4.1 In `skills/openspec-change-flow/SKILL.md`, add a "Publishing in a public repository" section: the four points the check runs (PR body, each push, archive commit, squash message), that a hit stops the step, that exit 2 is not a pass, and the blind spots to read for (other sessions, local paths, time zones, personal names). Verify: `grep -n 'openspec-check-public' skills/openspec-change-flow/SKILL.md` hits; `npm run test:gates` passes. Accept: no slash command in a shell fence.
  - tdd: no — prose
- [ ] 4.2 In `commands/archive-on-green.md`, run the check on the archived folder and the branch's messages between verifying the apply and committing, and say a hit stops the commit. Verify: `grep -n 'openspec-check-public' commands/archive-on-green.md` hits. Accept: the step order still ends with "stop before merging".
  - tdd: no — prose
- [ ] 4.3 In `docs/change-flow.md`, add the check to the archive diagram and a short section; in `README.md`, add the bin, the declaration and the deny-list location, and state it is local only (design D2). Verify: `npm run test:gates` passes. Accept: no consumer repository is named.
  - tdd: no — docs
- [ ] 4.4 In `CHANGELOG.md`, add a line under `## Unreleased` → `### Added`. Verify: `npm test` (the release test reads the changelog) passes. Accept: nothing under `### Upgrading`: the check is opt-in.
  - tdd: no — docs

## 5. Gates and end to end

- [ ] 5.1 Run every gate in `AGENTS.md`. Verify: `npm test`, `npm run test:bin`, `npm run test:gates`, `npm run test:plugin` and `node scripts/check-specs/index.mjs --root .` all exit 0.
  - tdd: no — runs existing gates
- [ ] 5.2 With a deny-list of generic test patterns in a temporary directory outside the worktree, pipe a text with a hit (exit 1, source, line, pattern) and a clean text (exit 0), scan this change folder, then scan this branch's PR body and `git log --format=%B master..HEAD`. Verify: each exit code as stated. Accept: no real private name in any file.
  - tdd: no — end-to-end run of what 3.1 tests
