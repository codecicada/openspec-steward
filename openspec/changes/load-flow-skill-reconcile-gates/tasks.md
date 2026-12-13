# Tasks

## 1. Commands

- [x] 1.1 In `commands/start-change.md` step 6, before entering the first step, require loading `openspec-change-flow` with the Skill tool and state that its gates override the confirmation prompts of `openspec-explore`, `openspec-propose` and `openspec-apply-change` while the flow is open. Verify: `grep -n "Skill tool" commands/start-change.md`.
  - tdd: no — command text, held by review
- [x] 1.2 In `commands/archive-on-green.md` and `commands/stop-change.md`, load `openspec-change-flow` with the Skill tool where each relies on it. Verify: `grep -n "Skill tool" commands/archive-on-green.md commands/stop-change.md`.
  - tdd: no — command text
- [x] 1.3 In `commands/init.md`, add the gate reconciliation step: scan `rules` and `context`, show each conflicting entry with a proposed rewrite or removal, apply only on a yes, leave other rules alone. Verify: `grep -n "reconcile" commands/init.md`.
  - tdd: no — command text

## 2. Init section

- [x] 2.1 In `scripts/init/lib/agents.test.mjs`, assert the section says generic OpenSpec skills' confirmations do not bind; in `scripts/init/lib/agents.mjs`, add it within seven lines; mirror it in this repository's `AGENTS.md`. Acceptance: `npm test` passes.
  - tdd: yes — the section text is asserted by a unit test
  - red: npm test → ✖ the section defers to the repository's own approval rules

## 3. Changelog

- [x] 3.1 Under `## Unreleased` in `CHANGELOG.md`, add `### Changed` lines for the skill load and the init reconciliation, and `### Upgrading`: rerun `/init`. Verify: `sed -n 10,25p CHANGELOG.md`.
  - tdd: no — changelog

## 4. Checks

- [x] 4.1 Run `npm test`, `npm run test:gates`, `npm run test:plugin`, `node scripts/check-specs/index.mjs --root .` and `openspec validate load-flow-skill-reconcile-gates --type change --strict`. Acceptance: all exit 0.
  - tdd: no — gate run
