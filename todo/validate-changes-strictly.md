---
slug: validate-changes-strictly
title: Validate open changes strictly, not only the main specs
created: 2026-12-01
source: findings from a long run of the flow (0.10.0) in a consumer repository
---

## Why

Strict validation in the pinned OpenSpec CLI (2.2.0) limits requirement text to
500 characters and a proposal's Why section to 1000 characters
(`MAX_REQUIREMENT_TEXT_LENGTH`, `MAX_WHY_SECTION_LENGTH`). In one run both
limits showed up only after the artifacts were written, when
`openspec validate --strict` was run by hand.

The checker's `strict` check runs `openspec validate --specs --strict`: the main
specs only. No check validates an open change, so the gates and CI pass an
over-long requirement in a delta. It fails only once the archive has applied it
to `openspec/specs/`, which is after green and costs another CI cycle.

The finding proposed a lint at `propose` that restates the limits. The CLI
already holds them, and a copy would drift when the pin moves. Running the CLI
over the open changes catches the same thing.

The finding also named the 150-word proposal rule. That rule is not an OpenSpec
limit. It is a steward `proposal:` rule in `openspec/config.yaml`, advice for
whoever writes the proposal, and strict validation does not count words. This
plan leaves it unchecked.

## What

- The `strict` check also runs `openspec validate --changes --strict`, over the
  open changes. `lib/validate.mjs` parses both runs. Its tests stay on the
  injected `run()`.
- `openspec-change-flow`: after `propose`, before the first commit, run
  `openspec validate <name> --strict`. The rule goes in the skill, because the
  generated `openspec-propose` skill is not hand-edited.
- `docs/checker.md` and the README checker table say that `strict` covers open
  changes.
- `CHANGELOG.md`: a line under Changed, and an Upgrading note. An open change
  that fails strict validation now fails the checker.

## Open questions

- Does `--changes --strict` pass a `skip_specs` change with no delta under
  2.2.0? If it does not, the check must skip such a change, as `tdd` skips a
  change with no `tasks.md`.
- Should the 150-word rule become a check? A word count is text only, like
  `tdd`. But failing CI at 151 words is noise, and the rule is advice.
- `MAX_DELTAS_PER_CHANGE` (10) is in the same file. Does the flow need to say
  anything about it, or is the CLI's message enough?
