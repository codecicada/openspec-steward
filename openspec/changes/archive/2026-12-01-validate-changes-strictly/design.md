# Design

## Context

The `strict` check runs `openspec validate --specs --strict`: the main specs
only. An open change is validated by nothing until `openspec archive`, after
green. A requirement over the CLI's 500-character limit
(`MAX_REQUIREMENT_TEXT_LENGTH`) in a delta therefore passes every gate, then
fails the `specification checks` job on the archive head.

Measured with the pinned CLI (2.2.0) and the smoke floor (1.13.2), in scratch
copies of this repository:

| open change | `validate --changes --strict` |
|---|---|
| none | exit 0, `No items found to validate.` |
| `skip_specs: true`, no delta | exit 0, an `[INFO]` notice |
| no delta, no `skip_specs` | exit 1, `Change must have at least one delta` |
| delta requirement of 700 characters | 2.2.0: exit 1, `[WARNING] ... very long (>500 characters)`; 1.13.2: exit 0 |
| proposal Why of 1280 characters | exit 0 on both |
| MODIFIED requirement with no SHALL or MUST | exit 1 on both |

The Why limit (`MAX_WHY_SECTION_LENGTH`, 1000) and the delta-count limit
(`MAX_DELTAS_PER_CHANGE`, 10) sit in the CLI's `ChangeSchema`. In 2.2.0 only
`openspec archive` applies that schema, and it prints the result as
"non-blocking" proposal warnings. `openspec validate` never applies it.

## Decision

1. **Seam.** `runOpenspecValidate` in `scripts/check-specs/index.mjs` and
   `checkStrictValidation` in `lib/validate.mjs`. No new module, dependency,
   config key or migration. Scenario "Over-long requirement in an open change".
2. **One run, both scopes.** The subprocess becomes
   `openspec validate --specs --changes --strict`. The CLI treats the pair as
   its `all` scope, prints one item list and one totals line, and the parser
   already reads the `change/` prefix.
3. **No `skip_specs` exemption.** Brief question 1: the CLI passes a
   `skip_specs` change with no delta, on 2.2.0 and on 1.13.2, so the check does
   not need the exemption `tdd` makes for a change with no `tasks.md`. A change
   with no delta and no marker fails, and the CLI's message names the fix:
   set `skip_specs: true`. `openspec archive` only warns on it, so before this
   change nothing said that such a change forgot either its delta or its
   marker.
4. **No word-count check.** Brief question 2: the 150-word rule is advice in
   `openspec/config.yaml`, not a CLI limit. Failing CI at 151 words is noise.
5. **Nothing on `MAX_DELTAS_PER_CHANGE`, nor on the Why limit.** Brief question
   3: `openspec validate` does not apply either in 2.2.0, and archive only
   warns, so neither can cost a CI cycle. The CLI's warning is enough; a copy
   of the limits would drift when the pin moves. The brief's claim that the Why
   limit showed up under `openspec validate --strict` does not hold on 2.2.0.
6. **The fix names `--strict`.** The old fix,
   `openspec validate <name> --type <type>`, reruns without `--strict`, so a
   warning-only failure passes the rerun it points to.
7. **Flow step in the skill.** `openspec-change-flow` says to run
   `openspec validate <name> --type change --strict` after propose, before the
   first commit. `--type change` because a change named like a capability is
   otherwise refused as ambiguous. The generated `openspec-propose` skill is not
   hand-edited. Scenario "Step present".
8. **Smoke fixture.** The bin smoke test's delta reads `Reworded prose.`, with
   no SHALL, which the change scope now fails. It gains a SHALL. A new
   observation writes a delta with no SHALL and expects a `strict` finding
   naming the smoke change, under the floor CLI, and no finding for an
   archived change carrying the same fault. A long requirement would not do:
   1.13.2 has no 500-character limit. The unit tests hold the 2.2.0 output
   for one.

## Consequences

- A consumer whose open change fails strict validation sees the checker fail
  where it passed before. The finding names the change and the rerun. This is
  an upgrading note.
- An open change with no delta and no `skip_specs: true` now fails `strict`.
  Also an upgrading note.
- A consumer validating changes by hand at archive now learns at push.
- Over-long Why sections and more than ten deltas stay unchecked by any gate.

## Alternatives

- **Two runs, `--specs` then `--changes`.** Rejected: two subprocesses and two
  totals lines for what the CLI does in one.
- **`--all --strict`.** Equivalent today. Rejected: naming both scopes says what
  is covered, and `--all` may grow.
- **A local lint restating the limits.** Rejected: a copy drifts when the pin
  moves; delegating is principle 9 of `docs/design.md`.
- **Run `openspec validate <name> --strict` per active change.** Rejected: one
  subprocess per change, and the checker would have to list changes the way the
  CLI does.
