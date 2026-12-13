# Changelog

All notable changes to openspec-steward. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[semantic versioning](https://semver.org). Until 1.0, a minor release is one a
consumer may have to act on; see [Releasing](docs/releasing.md#choosing-the-version).

Each release is also a signed tag and a GitHub release with fuller notes.

## Unreleased

## 0.12.1 - 2026-12-13

### Fixed

- The `AGENTS.md` section init writes has a blank line after its begin marker
  and before its end marker. Prettier no longer reformats it, so a repository
  that checks formatting stays green after init.

### Upgrading

- Run `/openspec-steward:init` again to add the two blank lines to the
  `AGENTS.md` section. A 0.12.0 section that Prettier already
  formatted is left as it is.

## 0.12.0 - 2026-12-13

### Changed

- `/start-change` loads the `openspec-change-flow` skill before its first step,
  and its gates take precedence over the confirmation prompts of the generic
  OpenSpec skills. `/archive-on-green` and `/stop-change` load it too. The
  agent no longer stops for a yes at propose, apply, commit or archive.
- `/init` lists entries in `openspec/config.yaml` that add approval gates the
  flow removes (before commit, pull request or archive, or after each task
  group) and offers a rewrite for each, applied only on your yes.
- The `AGENTS.md` section init writes says the generic OpenSpec skills'
  confirmations do not bind.

### Upgrading

- Run `/openspec-steward:init` again to refresh the `AGENTS.md` section and
  review any conflicting gates in `openspec/config.yaml`.

## 0.11.2 - 2026-12-10

### Changed

- The change flow starts the CI wait in the same turn the pull request opens,
  and again after every push to it. The agent no longer asks you to say
  "green" before it archives.

## 0.11.1 - 2026-12-02

### Changed

- The README gives the deny-list's default path on Linux, macOS and Windows,
  and how to keep it under `%APPDATA%` on Windows.

## 0.11.0 - 2026-12-02

### Added

- `openspec-check-specs` check `seam`, its sixth. Each unarchived change with a
  `design.md` must carry one line `Seam: <module, file or interface>`, or
  `Seam: none — <reason>` when it extends no existing code. It fails no line,
  two lines, an empty value, or `none` with no reason. It checks that the seam
  is declared, not that it is right.
- Init's `design` rule names the `Seam:` line and its two forms.
- `openspec-wait-ci <pr>`: waits for a pull request's checks on a pinned head
  SHA, stops if the head moves (exit 3), times out with exit 4, then lists each
  check as `conclusion<TAB>name` with the required ones apart and a verdict.
  `/verify-green`, `/archive-on-green` and the flow skill wait with it.
- `openspec-archive-snapshot`, run by `/archive-on-green` around the archive.
  `--snapshot <change>` records what the archive will change, outside the
  repository; `--verify` fails when the apply doubled, lost, kept or renamed a
  requirement wrongly, or touched a spec no delta names. A missing or empty
  snapshot fails rather than passing.
- `openspec-check-public`, and `"public": true` in `openspec-steward.json`. In a
  repository that declares itself public, the flow skill and `/archive-on-green`
  check pull request bodies, commit messages and change folders against a
  deny-list kept outside the tree, before each is published. A hit stops the
  step. The check is local; CI cannot read the list.

### Changed

- The checker's `strict` check runs `openspec validate --specs --changes
  --strict`: it validates every open change, not only the main specs. A delta
  the CLI rejects, such as a requirement over the 500-character limit of
  OpenSpec 2.x, now fails before archive instead of after it. A finding's fix
  names the `--strict` rerun. The `openspec-change-flow` skill runs
  `openspec validate <name> --type change --strict` after propose, before the
  first commit.
- Green is judged against the base branch's required checks, read from its
  rulesets and, when readable, its classic branch protection. A required name
  absent from the head is outstanding. A check that is not required no longer
  blocks when it reads `skipped` or `neutral`; a failure there still does. With
  no required checks readable, every check must still pass, and the output says
  which rule applied.

### Fixed

- The `tdd` check reads a `tasks.md` with CRLF line endings as it reads LF.
  Before, every task in a CRLF file was reported as having no declaration.
- The `scenarios` check follows a RENAMED requirement. A requirement renamed
  and then modified under its new name was reported as having no current
  version, and its scenarios were never compared. A drop marker may now name
  either the old or the new name.

### Upgrading

- An unarchived change whose `design.md` has no `Seam:` line now fails `seam`.
  Add the line, in Decision. A change with no `design.md` is not checked.
- A repository that already ran init has init refuse, exit 1 and write nothing,
  printing the reworded `design:` item. Add it, delete the old item that began
  "Name the existing seam", and run init again.
- An open change that fails strict validation now fails the checker. Run
  `openspec validate <name> --type change --strict` on each open change and
  fix what it reports. A change with no delta must set `skip_specs: true` in its
  `.openspec.yaml`.

## 0.10.0 - 2026-11-30

### Added

- Two steward artifact rules, written by init (#47). `design`: name the existing
  seam the change extends, and the spec scenario each new module, dependency,
  config key or migration needs. `tasks`: a task that would duplicate existing
  behaviour refactors its owner instead, and says so.
- `CHANGELOG.md`.

### Changed

- The OpenSpec pins move from 1.17.0 to 2.2.0 (#46). The flow skill and docs
  drop the `opsx` command names, and CI compares the generated skills with what
  the pinned CLI would write. The smoke-test floor stays at 1.13.2.

### Upgrading

- A repository that already ran init now has init refuse, exit 1 and write
  nothing, printing the two new items under `design:` and `tasks:`. Add them
  next to your own rules and run init again. No check fails in the meantime:
  only init reads `rules:`.

## 0.9.0 - 2026-11-13

### Added

- `AGENTS.md` and `.claude/CLAUDE.md`: the rules this repository is worked by,
  and a test that fails when init would still change it (#41).
- A pin test holding the OpenSpec floor (1.13.2) at or below one current
  version, 1.17.0, named by every other pin; `docs/maintaining.md` (#42).
- `docs/releasing.md` and a repo-local `/release X.Y.Z` that refuses a dirty
  tree, an unarchived change on `master`, a version that does not move forward
  and a tag already on the remote; a test holding `package.json`, `plugin.json`
  and the README `ref` to one version (#38, #43).

Nothing changes for a consumer.

## 0.8.0 - 2026-11-12

### Added

- Each task in `tasks.md` declares `tdd: yes` or `tdd: no` with a reason, and a
  done `tdd: yes` task records its failing run as a `red:` line (#36).
- `openspec-check-specs` check `tdd`, its fifth. It fails a task with no
  declaration or two, a value other than `yes` or `no`, no reason, or a done
  `tdd: yes` with no `red:` line.
- Init's `tasks` rules gain the declaration item.

### Upgrading

- An unarchived change whose tasks carry no declaration now fails `tdd`.
- A repository that already ran init has init refuse and print the missing
  item until it is added.

## 0.7.0 - 2026-11-07

### Added

- Bin `openspec-archive-head`: prints `skip=true` only when the event is a
  `synchronize`, the previous head is an ancestor, the push touched only
  `openspec/` and `todo/`, the base is an ancestor of the previous head, and
  every check on the previous head reads `success` (#33).
- `docs/archive-head.md`: the workflow to copy, and which jobs may be gated.
- A `specification checks` CI job on every head.

### Changed

- `/verify-green` counts a `skipped` check as green only after re-deriving the
  archive-head rule, and requires `mergeStateStatus` `CLEAN`.
- Unit tests run as three named jobs instead of a matrix.
- Instruction files regenerated for OpenSpec 1.15.0 and 1.16.0.

## 0.6.1 - 2026-10-24

### Changed

- Init accepts a `rules:` block holding every steward rule beside the
  repository's own, and leaves it alone (#30).
- A block missing steward rules still refuses, but prints only the missing
  items. A flow-style block refuses too.
- The `AGENTS.md` section shrinks to seven lines and says the repository's own
  approval rules also bind. Running init again replaces a 0.6.0 section.

### Added

- An MIT `LICENSE` (#28).
- CI runs `claude plugin validate --strict` (#29).

## 0.6.0 - 2026-10-23

### Added

- Bin `openspec-steward-init` and `/openspec-steward:init`: write steward's
  artifact rules into `openspec/config.yaml` and a marked flow summary into the
  root `AGENTS.md`. Idempotent and all-or-nothing; refuses outside an OpenSpec
  project, on differing `rules:`, and on an unclosed `AGENTS.md` section.

## 0.5.0 - 2026-10-21

### Changed

- Renamed from openspec-flow to openspec-steward: the plugin, its marketplace
  and the npm package (#25). Skill names, commands and the
  `openspec-check-specs` bin are unchanged.
- `check-specs` reads `openspec-steward.json` first.

### Deprecated

- `openspec-flow.json`: read until 1.0 when it is the only config file, with a
  note on stderr.

### Upgrading

- In `.claude/settings.json`, replace the `openspec-flow` marketplace and
  `openspec-flow@openspec-flow` with `openspec-steward` and
  `openspec-steward@openspec-steward`. See the README's "Migrating from
  openspec-flow".

## 0.4.1 - 2026-10-15

### Changed

- `inventories` reads what each unarchived change will make live, so a change
  adding to a declared inventory passes before it is archived (#23).
- Two unarchived changes replacing the same declaring requirement fail.
- A MODIFIED requirement that drops an `enumerates` marker fails unless the
  delta says `<!-- drops-inventory: <Requirement> :: <inventory> -->` (#24).

## 0.4.0 - 2026-10-04

### Added

- Deferred plans: a change recommended for later is written to
  `todo/<slug>.md`; `/start-change` matches and seeds from it, and
  `/archive-on-green` removes it.

### Changed

- `/start-change` states the order explore-first and enters the next step in
  the same turn. `/stop-change` before `propose` offers a `todo/` plan.
- The repository moved to `codecicada/openspec-flow` (#18).

### Fixed

- `/stop-change` decides "merged" from the base tree, not branch ancestry,
  which a rebase or squash merge never satisfies.

## 0.3.0 - 2026-10-03

### Changed

- `/start-change` takes a description, proposes a session title and a change
  slug, or matches an open change and resumes it (#12). An archived slug means
  proposing another, not refusing.

### Added

- OpenSpec in this repository, with artifact rules in `openspec/config.yaml`.

## 0.2.2 - 2026-10-03

### Fixed

- `check-specs` counts only top-level items of `openspec validate --specs
  --strict`, so a failure is no longer reported twice (#8).
- `npm run test:bin` passes when `~/.npmrc` sets `allow-scripts` (#9).

## 0.2.1 - 2026-10-03

### Added

- `.claude-plugin/marketplace.json`: the repository is its own marketplace,
  enabled from `.claude/settings.json` with `ref` pinned to a tag.

## 0.2.0 - 2026-09-29

### Added

- `/start-change` and `/stop-change`, with `--abandon` pinning the commits to
  a verified remote tag before destroying the change.
- `npm run test:gates`: each gate's refusal held to an observable condition.

### Changed

- The flow skill: start and stop bracket the flow; merge stays its only gate.

## 0.1.2 - 2026-09-24

### Fixed

- The CI workflow's header comment no longer names another repository.

## 0.1.1 - 2026-09-24

### Added

- `docs/`: the change flow, spec drift and markers, the checker's design.

### Changed

- CI push builds run on `master` only.

## 0.1.0 - 2026-09-24

### Added

- Skills `openspec-change-flow`, `openspec-spec-drift`, `openspec-evidence`.
- Commands `/archive-on-green`, `/verify-green`.
- `openspec-check-specs` with checks `scenarios`, `duplicates`, `inventories`
  and `strict`.
