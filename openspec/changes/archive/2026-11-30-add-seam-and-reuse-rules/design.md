# Design

## Context

Steward's rules already ask for non-goals, acceptance criteria per task, a TDD
declaration and a red run. Nothing asks a design what existing code it extends,
or why it adds a module, dependency, config key or migration. Nothing stops a
task from copying behaviour that already has an owner. The generated apply
instructions say "Keep changes minimal and focused", which an agent can read as
"smallest local patch": a copy beside the owner is smaller than a refactor of
it. Scope is fixed at propose, so the counterweight belongs in the artifact
rules, not in apply.

The rules come from a skill in another plugin. Steward must not depend on that
plugin, so the logic is copied as rule text, not referenced.

## Decision

1. **Seam.** `STEWARD_RULES` in `scripts/init/lib/rules.mjs`, mirrored by the
   `rules:` block of `openspec/config.yaml`; `rules.test.mjs` holds the two
   equal. No new module, dependency, config key or migration.
2. **Design item.** `Name the existing seam the change extends; each new
   module, dependency, config key or migration names the spec scenario that
   needs it`. "Spec scenario" in place of "acceptance criterion": a design is
   written before tasks, so the criteria it can name are the scenarios.
3. **Tasks item.** `A task that would duplicate existing behaviour refactors
   its owner instead, and says so`.
4. **Both plain scalars.** Neither contains `: ` or starts with a quote, so
   neither needs YAML quoting, and `formatRules` prints them as written.
5. **Spec.** `project-init` gains a requirement that the rules init writes
   carry both items, as `task-tdd-declaration` does for its item. The
   missing-rules scenario said "the `design:` one"; it now says the `design:`
   items.
6. **Generated skills untouched.** `.agents/skills/openspec-apply-change/`
   carries `metadata.author: openspec` and is rewritten by `openspec update`;
   `scripts/pins` holds it to the pinned CLI.

## Consequences

- A consumer set up before this change is not failed by any check: only init
  reads `rules:`. On its next init run, init refuses, exits 1, writes nothing
  and prints the two items under `design:` and `tasks:` (`planInit`,
  `scripts/init/lib/init.mjs`). Adding them lets the rerun pass.
- Until then, that consumer's OpenSpec instructions carry neither rule.
- The next release is a minor, with an upgrading paragraph.

## Alternatives

- **Init appends missing items.** Rejected: init never writes into an existing
  block, so a repository's own rules are never reshaped behind its back.
- **Reference the other plugin's skill.** Rejected: a dependency steward must
  not have.
- **Edit the apply skill's wording.** Rejected: generated, and overwritten by
  `openspec update`.
