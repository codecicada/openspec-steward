# Design

## Context

`checkScenarioDrops` finds a MODIFIED requirement's live counterpart by name.
OpenSpec's `specs-apply.js` applies RENAMED, then REMOVED, MODIFIED and ADDED,
and rejects a MODIFIED that names the FROM side of a rename. So a renamed and
modified requirement carries its new name in the delta and its old name in the
live spec, and the lookup misses.

## Decision

Seam: `checkScenarioDrops` in `scripts/check-specs/lib/scenarios.mjs`, fed by the `renames` that `parseSpec` in `lib/parse.mjs` returns

Build a TO-to-FROM map from `delta.renames`. Look the counterpart up by the
MODIFIED name, then by its FROM name. A drop marker matches when it names either.
Findings keep the MODIFIED (new) name, which is the name in the delta.

## Consequences

A rename plus modify now passes when every scenario is kept and fails, by name,
when one is dropped. Deltas without a rename are unchanged.

## Alternatives

- Ask authors to modify under the old name: OpenSpec refuses that delta.
- Accept only the new name in drop markers: the archive snapshot already
  accepts either, and the two checks should agree.
