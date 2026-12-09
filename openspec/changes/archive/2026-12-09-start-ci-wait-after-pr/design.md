# Design

## Context

`skills/openspec-change-flow/SKILL.md` "Archiving on green" says to archive on
green without asking, and how to wait (`openspec-wait-ci` on the pinned SHA).
`commands/verify-green.md` says to run the wait in the background when a
foreground wait is not allowed. Nothing says the wait starts when the PR opens.
An agent that ends its turn after opening the PR then needs a wake it does not
control: a harness CI notification when the PR is linked to the session, or a
human saying "green" when it is not. See proposal.md for why.

Seam: skills/openspec-change-flow/SKILL.md "Archiving on green"

## Decision

1. Opening the PR, and every push to it afterwards (a fix after red, the archive
   commit), starts `openspec-wait-ci` on the pinned head in the same turn. Where
   a foreground wait is not allowed, it runs in the background; its exit is what
   resumes the agent.
2. The agent does not end a turn asking the human to report or confirm green.
   A turn that ends while the wait runs says the wait is running and what
   follows on each verdict.
3. A harness CI notification is a cue, not a verdict: the agent still judges by
   the bin on the pinned head before archiving.
4. No gate checks the text. `change-flow-opening` sets the precedent: a
   behavioural spec held by review.

## Consequences

- The archive follows green with no human step, whether or not the harness
  links the PR.
- A wait that times out (exit 4) still ends the turn with a hold; that is a
  reported state, not a request for a trigger.

## Alternatives

- Tell agents to link the PR to the session's CI monitor. Rejected: it exists in
  one harness only, and its notification is not the verdict anyway.
- Add the rule to the `AGENTS.md` section `openspec-steward-init` writes.
  Rejected for now: it would ask every consumer to rerun init, and the agent
  that skipped the wait was already following the skill.
