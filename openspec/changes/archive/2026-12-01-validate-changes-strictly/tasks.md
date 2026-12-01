# Tasks

## 1. Checker

- [x] 1.1 In `scripts/check-specs/lib/validate.test.mjs`, add a case where the CLI names `change/add-widget-cache`: one finding, `what` reads `add-widget-cache: fails openspec validate --specs --changes --strict`, `fix` names `openspec validate add-widget-cache --type change --strict`. Make the unnamed-output case expect `--specs --changes --strict` in `what`. Run it red, then update the three messages and the doc comment in `lib/validate.mjs`. Verify: `npm test` passes. Accept: scenario "Failing change"; no message still says `--specs --strict` alone.
  - tdd: yes — the fix text is what a reader reruns, and nothing asserts it today
  - red: `npm test` → `ℹ fail 3`: `✖ a failing item is named as openspec named it`, `✖ a failing open change is named, with its strict rerun`, `✖ a non-zero exit whose output names nothing still fails loudly`
- [x] 1.2 In `scripts/check-specs/smoke-bin.sh`, give both smoke deltas a SHALL, and add observation I: a delta whose requirement has no SHALL or MUST must exit 1 with a line `^strict: 2026-01-01-smoke:`; restore the delta after. List I in the header. Run `npm run test:bin` red, then make `runOpenspecValidate` in `scripts/check-specs/index.mjs` pass `--specs --changes --strict`, and update the header comment and `USAGE`. Verify: `npm run test:bin` passes. Accept: an open change the CLI rejects fails `strict` by name, through the bin on the floor CLI, which has no 500-character limit; 3.2 covers the long requirement on 2.2.0.
  - tdd: yes — only the bin smoke test reaches the subprocess call; the unit tests inject `run()`
  - red: `npm run test:bin` → `FAIL a delta with no SHALL should fail strict naming 2026-01-01-smoke; got status 0 and output: specification checks passed (5)`

## 2. Flow and docs

- [x] 2.1 In `skills/openspec-change-flow/SKILL.md`, add a section saying to run `openspec validate <name> --type change --strict` after propose, before the first commit, and to fix what it reports; the checker's `strict` repeats it in CI. Verify: `grep -n 'openspec validate <name> --type change --strict' skills/openspec-change-flow/SKILL.md` hits; `npm run test:plugin` passes. Accept: scenario "Step present".
  - tdd: no — prose
- [x] 2.2 In `docs/checker.md` (table, sequence diagram, `strict` section), `README.md` (checker table) and `scripts/check-specs/lib/README.md` (`strict` section), say `strict` runs `openspec validate --specs --changes --strict`, and that a `skip_specs` change with no delta passes. Verify: `git grep -n -e '--specs --strict' -- docs/checker.md README.md scripts/check-specs/lib/README.md` prints nothing. Accept: the post-archive `--specs --strict` lines in the flow docs are left alone.
  - tdd: no — prose
- [x] 2.3 In `CHANGELOG.md` under `## Unreleased`, add a `### Changed` line and an `### Upgrading` note: an open change that fails strict validation, including one with no delta and no `skip_specs: true`, now fails the checker. Verify: `sed -n '/## Unreleased/,/## 0.10.0/p' CHANGELOG.md` shows both. Accept: the upgrading note says what to do.
  - tdd: no — prose

## 3. Verification

- [x] 3.1 Run every gate in `AGENTS.md`. Verify: `npm test`, `npm run test:bin`, `npm run test:gates`, `npm run test:plugin` and `node scripts/check-specs/index.mjs --root .` all exit 0, this change open.
  - tdd: no — runs existing gates
- [x] 3.2 In scratch copies of the repository under a temp dir, run the checker over: a change with a 700-character delta requirement (fails `strict` naming it), a change with a 1280-character Why (record the result), a `skip_specs` change with no delta (passes), and no open change (passes). Verify: the outcomes match the design's table. Accept: scenarios "Over-long requirement in an open change", "Change with skip_specs and no delta" and "No open change".
  - tdd: no — end-to-end over the finished check
  - result on 2.2.0: no open change and a valid change pass; the 700-character requirement gives `strict: add-widget-cache: fails openspec validate --specs --changes --strict`; the 1280-character Why passes (the CLI's `validate` does not apply that limit); `skip_specs` with no delta passes; no delta and no marker gives `strict: add-thing: ...`
