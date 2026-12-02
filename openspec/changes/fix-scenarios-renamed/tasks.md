# Tasks

## 1. Follow renames in the scenarios check

- [x] 1.1 Add rename cases to `scripts/check-specs/lib/scenarios.test.mjs`: renamed and modified with all scenarios, with one dropped, and a marker under the old or the new name. Accept: all three fail before the fix.
  - tdd: yes — reproducible from parsed text alone
  - red: npm test → ✖ a renamed and modified requirement keeping every scenario passes; ✖ a renamed and modified requirement omitting a scenario fails, under its new name; ✖ a drop marker naming either the old or the new name excuses the omission (fail 3)
- [x] 1.2 Map TO to FROM from `delta.renames` in `checkScenarioDrops` in `scripts/check-specs/lib/scenarios.mjs`, for the lookup and the markers. Accept: `npm test` passes.
  - tdd: no — the fix for 1.1, proven by its red run
- [x] 1.3 Add a Fixed line under `## Unreleased` in `CHANGELOG.md`. Accept: it names the false "no current version" finding.
  - tdd: no — changelog prose
