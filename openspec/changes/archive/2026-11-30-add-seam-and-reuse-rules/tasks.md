# Tasks

## 1. Rules

- [x] 1.1 In `scripts/init/lib/rules.test.mjs`, assert one `design` item of `STEWARD_RULES` names the existing seam and the spec scenario, and one `tasks` item says a duplicating task refactors its owner; add both items to the expected parse and to `SUPERSET`. Run it red, then add both items to `rules.design` and `rules.tasks` in `openspec/config.yaml` and to `STEWARD_RULES` in `scripts/init/lib/rules.mjs`. Verify: `node --test scripts/init/lib/rules.test.mjs` passes, the config equality test included. Accept: the two files' blocks are identical and neither new item is quoted.
  - tdd: yes — the equality test alone passes with both items missing from both files
  - red: `node --test scripts/init/lib/rules.test.mjs` → `ℹ fail 3`, first `✖ the steward block parses into its keys and items, quotes dropped`, then `✖ a steward design item names the seam and the scenario a new part needs`
- [x] 1.2 In `scripts/init/lib/rules.test.mjs` and `scripts/init/lib/init.test.mjs`, make the missing-`design:` cases remove and expect both `design` items, per the scenario "Some steward rules missing". Verify: `npm test` passes. Accept: the refusal printed for a block without `design:` ends with `design:` and both its items, and no other steward item.
  - tdd: no — 1.1 reddens these cases; this aligns them with the scenario
  - after 1.1: `✖ a block missing one steward rule refuses with only that rule` and `✖ only the absent steward items are reported, under their key`; both pass once they remove and expect both `design` items

## 2. Docs

- [x] 2.1 In `README.md`'s init section, add that a release adding a steward rule makes init refuse a repository set up before it, printing only the new items. Verify: `grep -n 'set up before' README.md` hits. Accept: it states refusal, not an append.
  - tdd: no — prose
- [x] 2.2 Run every gate in `AGENTS.md`. Verify: `npm test`, `npm run test:bin`, `npm run test:gates`, `npm run test:plugin` and `node scripts/check-specs/index.mjs --root .` all exit 0.
  - tdd: no — runs existing gates
