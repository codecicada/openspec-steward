# Design

Seam: `commands/start-change.md` step 6, `commands/init.md`, and `AGENTS_SECTION` in `scripts/init/lib/agents.mjs`

## Context

A command that only names a skill ("see `openspec-change-flow`") does not load it. Without it, the closest instructions in context win: the generic OpenSpec skills ask before writing or applying, and a repository's `rules.tasks` may forbid commit or archive without approval. The section init writes says "this repository's own approval rules also bind", which those rules then satisfy.

## Decision

1. Step 6 of `/start-change` loads `openspec-change-flow` with the Skill tool before entering explore or the recorded next step, with the same "an order that only has to be read can be skipped" reasoning. Its gates take precedence over the generic skills' confirmation prompts while the flow is open. `/archive-on-green` loads it first; `/stop-change` loads it before writing a deferred plan.
2. `/init` reads `rules` and `context` after the bin passes, lists each entry that gates commit, PR, archive, or pauses after a task group, and proposes a rewrite or removal. It applies one only on the user's yes. A rerun finds nothing once the entries are gone.
3. The section keeps "this repository's own approval rules also bind" and adds that generic OpenSpec skills' confirmations do not. Seven lines still hold.

## Consequences

A repository that declines a rewrite keeps its gate, as `fit-init-to-existing-repos` decided. The reconciliation is agent judgement, not a bin check: matching prose rules in code would be brittle.

## Alternatives

- Parse rules in the init bin: rejected, free-text rules do not match reliably.
- Call merge the only gate in the section: rejected, it contradicts gates a repository keeps on purpose.
