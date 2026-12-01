# Tasks

## 1. Core

- [x] 1.1 In `scripts/ci-wait/lib/required.test.mjs`, assert `requiredFromRules` keeps only `required_status_checks` contexts with their `integration_id`, de-duplicated; and `requiredFromClassic` reads `checks[].{context,app_id}`, falling back to `contexts[]`. Run it red against a stub, then write `scripts/ci-wait/lib/required.mjs`. Verify: `npm test` passes. Accept: the ruleset response read on this repository's `master` yields its six required names.
  - tdd: yes — a dropped rule type or app id silently widens what counts as green
  - red: `node --test scripts/ci-wait/lib/required.test.mjs` → `ℹ fail 6`, first `✖ rulesets: only required_status_checks rules, each with its app`
- [x] 1.2 In `scripts/ci-wait/lib/poll.test.mjs`, assert `normalise` maps check runs and statuses to one shape, and `step` returns `wait` on no checks, on a pending check, on a missing required name inside the settle window and on a set that changed inside it; `finish` once settled; `stop` when the head differs from the pin; `timeout` past the deadline, naming what was pending. Run it red against a stub, then write `scripts/ci-wait/lib/poll.mjs`. Verify: `npm test` passes. Accept: every scenario of "It waits on one pinned head", "It stops when the head moves" and "It times out" has a test.
  - tdd: yes — a finish condition that fires one poll early is the stale green this bin exists to prevent
  - red: `node --test scripts/ci-wait/lib/poll.test.mjs` → `ℹ fail 14`, first `✖ normalise: check runs and statuses share one shape`
- [x] 1.3 In `scripts/ci-wait/lib/judge.test.mjs`, assert `judge` gives green, not green (failure, missing required, other app, optional failure) and skipped (exit 6) under the required rule; the every-check rule when no names are given; worst-of for duplicate names; and `format` prints sorted `conclusion<TAB>name` sections, `missing` lines, the `rule:` line and the `verdict:` line. Run it red against a stub, then write `scripts/ci-wait/lib/judge.mjs`. Verify: `npm test` passes. Accept: every scenario of "Green is judged against the required checks", "listed apart" and "The wait bin leaves the rule to the reader" has a test.
  - tdd: yes — the verdict is what an archive acts on
  - red: `node --test scripts/ci-wait/lib/judge.test.mjs` → `ℹ fail 21`, first `✖ required checks all pass: green, exit 0`

## 2. Shell and bin

- [x] 2.1 Write `scripts/ci-wait/index.mjs`: flags (`--repo`, `--sha`, `--interval`, `--timeout`, `--settle`), `gh` calls, paged check runs, the poll loop with rate-limit back-off and three-strike read failure, the entry guard, and the exit codes of design decision 3. Add `"openspec-wait-ci"` to `package.json` `bin`. Verify: `node scripts/ci-wait/index.mjs --help` exits 0 with usage; no PR exits 2. Accept: `lib/` stays free of I/O.
  - tdd: no — covered end to end by 2.2 and the e2e run; the decisions it calls are tested in 1.x
- [x] 2.2 In `scripts/check-specs/smoke-bin.sh`, add observation I: the installed `openspec-wait-ci` against a stub `gh` on `PATH` prints the required and not-required sections and `verdict: green` with exit 0; with `--sha` stale it exits 3 naming both SHAs; `--help` exits 0. Fix the header's observation list and count. Verify: `npm run test:bin` passes. Accept: run once with the bin's `main()` call removed, observation I fails.
  - tdd: yes — a bin that never runs main exits 0 silently
  - red: `npm run test:bin` with the bin's `process.exit(await main(...))` removed → `FAIL wait-ci bin: expected exit 0 with both sections and verdict: green (got 0: ; stderr: )`
- [x] 2.3 Add the `ci-wait` row to the AGENTS.md map. Verify: `grep -n ci-wait AGENTS.md` hits.
  - tdd: no — prose

## 3. Commands, skill, docs

- [x] 3.1 Rewrite `commands/verify-green.md` and step 2 of `commands/archive-on-green.md` to wait with the bin and judge its printed list by name, keeping the archive-head re-derivation and `mergeStateStatus: CLEAN`. Verify: `grep -n ci-wait commands/*.md` hits both. Accept: neither carries a raw `check-runs` loop; both name exit 6.
  - tdd: no — prose
- [x] 3.2 Update `skills/openspec-change-flow/SKILL.md` "Archiving on green", `docs/change-flow.md` "What green means", `docs/archive-head.md` "Verifying the head it skipped" and the `README.md` commands and bins. Verify: `npm run test:plugin` passes. Accept: each states the required-checks rule and its every-check fallback.
  - tdd: no — prose
- [x] 3.3 Add `CHANGELOG.md` lines under `## Unreleased`: Added (the bin) and Changed (the green rule). Verify: `npm test` passes, the release test included.
  - tdd: no — prose

## 4. Review fixes

- [x] 4.1 From the code review: in `scripts/ci-wait/lib/required.test.mjs` and `judge.test.mjs`, assert a name bound to two apps keeps both bindings and needs both, and that after an unreadable source the checks that are not required are held to `success`; then fix `mergeRequired` and `judge`, page the rules endpoint in `index.mjs`, pin `--sha` in `/verify-green`, and require `CLEAN` in `/archive-on-green`. Verify: `npm test` and `npm run test:bin` pass. Accept: scenario "Optional check neutral after a partial read" has a test.
  - tdd: yes — each fix closes a path to a false green
  - red: `node --test scripts/ci-wait/lib/required.test.mjs scripts/ci-wait/lib/judge.test.mjs` → `ℹ fail 4`, first `✖ a source unreadable: optional checks are held to the every-check rule`

## 5. Gates

- [x] 5.1 Run every gate in `AGENTS.md`. Verify: `npm test`, `npm run test:bin`, `npm run test:gates`, `npm run test:plugin` and `node scripts/check-specs/index.mjs --root .` all exit 0.
  - tdd: no — runs existing gates

## Workflow follow-up

- Run the bin against this pull request: the wait, the split, a stale `--sha`, and `--timeout 1`.
- Archive also removes `todo/derive-required-checks.md`.
