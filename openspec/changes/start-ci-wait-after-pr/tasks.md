# Tasks

## 1. Skill

- [ ] 1.1 In `skills/openspec-change-flow/SKILL.md` "Archiving on green", add a paragraph before the code block: opening the PR, and every later push to it, starts `openspec-wait-ci` on the pinned head in the same turn, in the background where a foreground wait is not allowed; never end a turn asking the human to say "green"; a turn that ends mid-wait says the wait is running; a harness CI notification is a cue, judged by the bin. Acceptance: covers both requirements in `specs/ci-wait-start/spec.md`. Verify: `grep -n -i 'same turn' skills/openspec-change-flow/SKILL.md` hits "Archiving on green".
  - tdd: no — skill text, held by review
- [ ] 1.2 In the same file's diagram (line 12), change `open PR -> watch CI` to show the wait starting with the PR, e.g. `open PR -> wait for CI (same turn)`. Verify: `sed -n 9,21p skills/openspec-change-flow/SKILL.md`.
  - tdd: no — skill text

## 2. Docs

- [ ] 2.1 In `docs/change-flow.md`, relabel the `ci1` and `ci2` diagram nodes to say the wait starts in the same turn as the push, and add a short paragraph to "What green means" stating that the push starts the wait and that the human is not the trigger. Acceptance: mermaid still parses. Verify: `grep -n -i 'same turn' docs/change-flow.md` hits both places.
  - tdd: no — docs only

## 3. Changelog

- [ ] 3.1 Under `## Unreleased` in `CHANGELOG.md`, add a `### Changed` line: the flow starts the CI wait when the PR opens or a push lands, and no longer asks the human to say "green". Verify: `sed -n 10,25p CHANGELOG.md`.
  - tdd: no — changelog

## 4. Checks

- [ ] 4.1 Run `npm test`, `npm run test:gates`, `npm run test:plugin`, `node scripts/check-specs/index.mjs --root .` and `openspec validate start-ci-wait-after-pr --type change --strict`. Acceptance: all exit 0. Verify: exit codes.
  - tdd: no — gate run
