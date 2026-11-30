---
slug: add-seam-declaration-check
title: Check that a design declares its seam
created: 2026-11-30
source: PR #50 (README "What it insists on"), after add-seam-and-reuse-rules
---

## Why

`add-seam-and-reuse-rules` gave `design.md` a rule: name the existing seam
the change extends. It listed "a check enforcing either rule" as a non-goal
without saying why. The README now says that no check enforces the rule and
that the reader of the proposal does. A design that never names its seam is
detectable from text alone, so the seam rule can be checked in part.

The `tdd` check is the model. It checks that a declaration is there, not that
it is true (design principle 4: declare intent, never infer it). A missing
declaration is a finding. A wrong one is for the reader.

The reuse rule stays unchecked. "Would duplicate existing behaviour" depends on
reading the code. A task whose author missed the duplication looks the same as
an honest one.

## What

- A sixth check in `scripts/check-specs`, beside `lib/tdd.mjs`. Each
  unarchived change with a `design.md` must carry one declaration line, for
  example `Seam: <existing module, file or interface>`, with something after
  the colon. A change with no `design.md` is skipped, as `tdd` skips one with
  no `tasks.md`.
- The steward `design:` rule in `scripts/init/lib/rules.mjs` and this
  repository's `openspec/config.yaml` changes to name the line's format.
  `rules.test.mjs` holds the two equal.
- The README checker table, `docs/checker.md` and the README's lean-build
  bullet change to say the seam is declared and checked, while scenario naming
  and reuse are still left to the reader.
- `CHANGELOG.md` gets a line under Added, plus an Upgrading note. Init refuses
  until the reworded item is added. The new check fails open changes whose
  `design.md` lacks the line.

## Open questions

- Should the declaration be a `Seam:` line, or an ADR section heading such as
  `## Seam`? The `design:` rule allows ADR sections only (Context, Decision,
  Consequences, Alternatives), so a line inside Decision may fit better than a
  fifth heading.
- Does a change that extends nothing, such as a brand-new capability, declare
  `Seam: none — <reason>`, mirroring `tdd: no — <reason>`?
- Is this a minor release? It reddens open changes in a consumer repository on
  upgrade, so it probably is, with an Upgrading paragraph.
- Should the scenario half ("each new module … names the spec scenario that
  needs it") also become a declaration, or stay prose?
