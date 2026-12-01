# Design

## Context

`add-seam-and-reuse-rules` gave `design.md` a rule: name the existing seam the
change extends. Nothing checks it; the README says the reader of the proposal
does. A design that never names a seam is visible from its text, so half of
the rule can be checked. The `tdd` check (`scripts/check-specs/lib/tdd.mjs`)
is the model: it checks that a declaration is present, not that it is true
(`docs/design.md`, principle 4: declare intent, never infer it).

## Decision

Seam: `scripts/check-specs/index.mjs` `runAllChecks`, which registers each check as a `createResult` entry; and `STEWARD_RULES` in `scripts/init/lib/rules.mjs`.

1. **A `Seam:` line, not a `## Seam` heading.** The `design:` rule allows the
   four ADR sections only, so a fifth heading would break it. A line fits in
   Decision, reads like `tdd:` and is found by one pattern. The key is
   case-insensitive and may follow a list marker (`-`, `*`, `+`, `1.`), as the
   `tdd:` sub-bullet may. Lines inside fenced code blocks do not count, so a
   format example in a fence is not mistaken for the declaration.
2. **Exactly one, with a value.** No line, two lines, or a value that is empty
   or only separators is a finding. One finding per change at most: the first
   rule it breaks, as `tdd` reports one per task. Two seams go on one line.
3. **`Seam: none — <reason>`.** A change that extends no existing code, such as
   a brand-new capability or a docs-only change, says so with a reason after a
   separator (`—`, `–`, `-` or `:`), mirroring `tdd: no — <reason>`. A bare
   `none` is a finding: the reason is what a reader weighs.
4. **The scenario half stays prose.** "Each new module, dependency, config key
   or migration names the spec scenario that needs it" depends on how many new
   parts there are, which only the diff shows. A per-part declaration could not
   be counted against anything, so it would check presence of boilerplate. The
   reader keeps it, as the reuse rule.
5. **New module `lib/seam.mjs`.** Pure, beside `lib/tdd.mjs`, exporting
   `checkSeamDeclaration({ path, text })`; scenario "No seam declared".
   `collectActiveChanges` callers in `runAllChecks` read `design.md` with
   `readOptional`, as they read `tasks.md`; scenario "Change without a design".
   No new dependency, config key or migration.
6. **Rule text.** The `design:` item names the line's two forms and keeps the
   scenario half as it was:

   > Declare the existing seam the change extends on one line, `Seam: <module,
   > file or interface>` or `Seam: none — <reason>`; each new module,
   > dependency, config key or migration names the spec scenario that needs it

   It contains `: `, so it is quoted in YAML, as the ADR item is.
7. **Minor release, not done here.** The check reddens a consumer's open
   changes on upgrade and init refuses the old item, so the next release is a
   minor with an Upgrading paragraph. Releasing stays with `/release`.

## Consequences

- A consumer's open change whose `design.md` lacks the line fails `seam` on
  upgrade; archived changes and changes with no `design.md` are untouched.
- Init refuses a repository set up before this change until the reworded
  `design:` item is added; the old item can then be deleted.
- `specification checks passed (6)` replaces `(5)` in the passing summary.
- A wrong seam still passes. The reader judges it.

## Alternatives

- **A `## Seam` section.** Rejected: breaks the ADR-only rule.
- **Accept any mention of "seam" in prose.** Rejected: infers intent from
  wording, which principle 4 rules out, and passes a design that says "no seam
  was considered".
- **Forbid `none`.** Rejected: a new capability has nothing to extend, and a
  forced fake seam is worse than a stated reason.
- **Check that the named path exists.** Rejected: a seam can be an interface
  or a concept, and the checker reads no application code.
- **Declare the scenario half too.** Rejected for now, see decision 4.
