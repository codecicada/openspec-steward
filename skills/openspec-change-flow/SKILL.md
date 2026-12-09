---
name: openspec-change-flow
description: The change flow for an OpenSpec repository — one human gate inside it, at merge, bracketed by an explicit start and stop. Use when running an OpenSpec change end to end — opening or resuming the flow, proposing, applying, opening a PR, watching CI, archiving, merging, stopping, suspending or abandoning, or deferring a change for later — and whenever deciding whether a step needs the user's approval or whether CI green is the trigger.
version: 0.3.0
---

# The change flow

```
/start-change <description>     <- names the change, opens the flow,
                                   or resumes a suspended one
  explore -> propose -> apply -> open PR -> wait for CI (same turn)
    on green: archive, then merge on explicit request
    on red:   fix, push, wait again
/stop-change <name>             <- stops the flow: closed if it reached its end,
                                   suspended (with a resume point) if it did not
/stop-change <name> --abandon   <- destroys the change and its code

todo/<slug>.md                  <- a change proposed for later; /start-change
                                   picks it up, the archive deletes it
```

**Merge is the only human gate *inside* the flow.** Between `/start-change` and
`/stop-change`, nothing stops to ask except merge.

Start and stop are not gates in that sense. They are **brackets**: they say
whether a change is in flight at all. A gate interrupts work that is under way; a
bracket marks where "under way" begins and ends. The distinction matters because
the argument for one gate was never about a count — see below.

## Why one gate

This is not laxity. A repository that stopped twice per change — once before
committing, once before archiving — shipped a day of changes and *neither
stop ever changed anything*. Reading back what each decision actually caught:

| decision | was it gated? | caught anything |
|---|---|---|
| does this deserve a change? | no | most of the time |
| is the implementation right? | yes | never |
| should this be archived? | yes | never |
| did I prove it or assume it? | no | every time |

Both gates sat on decisions nobody was making. The archive gate could not do
better: its commit applies a delta and moves a folder, so there is nothing in it
for a reader to judge. What it did instead was split one piece of work into two
states — after a change was committed and pushed, *"did you archive?"* had to be
asked, because neither party knew which state the work was in.

So: **gate where a decision lives.** The metric was never how many stops there
are; it was whether a decision lives at each one. Two of the four rows above are
decisions, and only one of them was gated.

## Why start and stop are not a third and fourth gate

Read the table again. The row that caught something most of the time — *does this
deserve a change?* — was never gated, and the row that caught something every
time — *did I prove it or assume it?* — is what `openspec-evidence` exists for.
`/start-change` puts the first of those where it belongs. It is the missing gate
the table already named, not a new one.

`/stop-change` is the opposite kind of thing. It adds no decision; it ends the
ambiguity the archive gate created. The archive gate's real defect was leaving
work in a state nobody could name, so *"did you archive?"* had to be asked. A
stop that refuses to close an unarchived change answers that question by
construction rather than by asking it.

Both are cheap in the currency that matters. The two removed gates cost a stop
**per change in flight**, twice each. Start and stop cost one call each at the
edges, and the steps between them never pause.

And the gap they close is real. With nothing marking the open, a change began
because an agent started behaving as though one had begun, and ended the same
way. In one session that produced a concrete error: the change was **merged
first and archived afterwards**, in a second pull request needing a second merge
— inverting step 7 of `/archive-on-green` ("stop before merging") and costing
exactly the extra gate the one-gate design exists to remove. The order was never
established as binding, because the flow was never explicitly opened.

## Opening or resuming the flow

`/start-change <description>` — see the command for the full procedure. The
user describes the work; the command proposes a session title and a kebab-case
change slug from it, or matches the description to a change already open or to
a deferred plan in `todo/`. A matched plan gives its slug and seeds `propose`;
it does not answer "does this deserve a change?". Then
two ways in, decided by what is on disk rather than by a flag:

- **Fresh** — nothing under `openspec/changes/<name>/`. "Does this deserve a
  change?" is answered out loud first.
- **Resume** — the change directory is there, with or without a `STOPPED.md`
  marker. The deserve-a-change question is **not** re-asked: it was answered when
  the change was opened, and asking again on every interruption is the
  twice-per-change flow this design rejected. Instead the recorded resume point
  is read, its head SHA is verified to still resolve, and the recorded next step
  is restated. A resume point naming a commit no ref reaches is a refusal.

Either way it refuses a dirty tree, a base that has moved, or a *different*
second active change, and it never uses a slug already in `changes/archive/`. Each refusal exists
because a later step would otherwise measure the wrong thing; the command says
which step, for each. A resume consumes its marker in the commit that resumes.

From the open until the stop, the order below binds. It is not advice, and the
archive is not optional afterwards.

The open does not stop at stating the order: it enters the next step in the same
turn. A fresh open enters explore with the description; explore writes no code
and opens no change, and what it finds is the evidence `propose` starts from. A
resume enters the next step `STOPPED.md` recorded, not explore, unless that step
is explore. An order that only has to be read can be skipped by omission, which
is how explore once went missing from the order `/start-change` stated.

## Declaring TDD per task

At **propose**, after explore, every task in `tasks.md` declares whether its
test comes first, as an un-boxed sub-bullet with a reason:

```
- [ ] 1.1 Write the parser in `lib/parse.mjs`. Verify: `npm test` passes.
  - tdd: yes — parser edge cases are where a silent pass hides
- [ ] 1.2 Update the README.
  - tdd: no — docs only
```

At **apply**, a `tdd: yes` task writes the test first, runs it, and records the
red run before the fix, as `- red: <command> → <failing line>`. Then the fix,
then the box. A red that only comes from a missing module is not the red that
counts: stub the export so the assertions fail.

The choice is made per task, after explore, not as an effort level picked before
anyone knows where the risk is. It adds no gate: the declarations are read in
the PR, at merge. The `tdd` check in `openspec-check-specs` fails a task with no
declaration, and a done `tdd: yes` task with no `red:` line. Keep both
sub-bullets un-boxed: a boxed one is a task to OpenSpec.

## Validating at propose

After **propose**, before the change's first commit, run
`openspec validate <name> --type change --strict` and fix what it reports.
`--type change` keeps a change named like a capability from being refused as
ambiguous. Strict validation
holds limits the artifacts do not show while they are written, such as the
CLI's limit on a requirement's length. The `strict` check in
`openspec-check-specs` repeats this in CI over every open change, but a finding
there costs a push and a CI cycle that the run at propose does not.

## Archiving on green

Archive when CI is green, without asking again. **Green means every required
check reported success against the _current head SHA_, confirmed by name.**
The required names are the base branch's: its rulesets, and its classic branch
protection when readable. When none can be read, every check must pass.

**The push starts the wait, not a human.** Opening the pull request, and every
push to it afterwards (a fix after red, the archive commit), starts the wait
below on the new head in the same turn. Where a foreground wait is not allowed,
run it in the background: its exit is what resumes you. Never end a turn asking
the user to say "green" or to tell you when CI passes. A turn that ends while
the wait runs says so, and says that green leads to the archive. A CI
notification from the harness is a cue, not a verdict: judge by the bin on the
pinned head.

```bash
SHA=$(gh pr view <n> --json headRefOid -q .headRefOid)
[ "$SHA" = "$(git rev-parse HEAD)" ] || exit 1   # head moved under you
node "${CLAUDE_PLUGIN_ROOT}/scripts/ci-wait/index.mjs" <n> --sha "$SHA"
```

`openspec-wait-ci` waits on that SHA until its checks settle, stops with exit 3
if the head moves, and times out with exit 4. It prints each check as
`conclusion<TAB>name`, required and not required apart, then a `verdict:` line;
exit 0 is green and nothing else is. Judge the printed list by name. Exit 6 is
`skipped` standing between the head and green: the bin never waives it, you
re-derive the archive-head rule (`/verify-green`).

`gh pr checks --watch` **exits 0 when its head is replaced mid-watch**. Under a
manual archive that was a nuisance; with archiving triggered by green it is a
correctness bug — a stale pass would apply a delta against code CI never
accepted. An exit code is not evidence. Resolve the SHA, then check each result
against it.

The same hazard appears one layer up when polling: a poll that catches the API
before it registers runs for a new head sees the *old* head's passes. That is
why the wait is a bin and not a loop written per change: it reads only the
pinned SHA's checks, and waits out a settle window for jobs behind `needs:`.

## After archiving

Verify the apply rather than trusting it. `openspec-archive-snapshot` does the
comparison: `--snapshot <name>` before `openspec archive`, `--verify` after it
(`/archive-on-green` steps 3 and 5 give the commands). The verify fails when:

- a requirement the delta adds or modifies is not declared **once** (a doubled
  requirement is what hand-editing a main spec produces)
- a `MODIFIED` requirement lost a scenario name it had, unless a drop marker
  names it
- a `REMOVED` requirement or a rename's old name is still there
- any spec the delta does not touch changed: for a `skip_specs` change, the
  whole tree is held **byte-identical**
- the snapshot is missing or empty. A hand-written snapshot that wrote nothing
  made the verify compare nothing; the bin fails closed instead

Then `openspec validate --specs --strict` passes, and the capability count is
what you expected.

In the same archive commit, remove the plan the change started from:
`git rm -q --ignore-unmatch -- todo/<name>.md`. It exits 0 when there is no plan,
so a change that never had one needs no special case.

Then commit the archive and let CI run again. That second cycle verifies the only
thing the archive commit changed, and only the spec checks can judge it. The
tests already passed on the previous head, against the same code. A repository
wired with `openspec-archive-head` therefore skips its test jobs on this head:
the push touched only `openspec/` and `todo/`, the previous head was green, and
the base has not moved. It runs `archive head` and the spec checks instead.
Every other head runs the full suite. See `docs/archive-head.md`.

## Publishing in a public repository

The flow publishes more than artifacts: pull request bodies, commit messages,
and the change folder the archive moves into `openspec/changes/archive/`. In a
public repository that text can carry private context out, and pushed text is
expensive to take back: a commit on the base needs a history rewrite, and a pull
request body has already gone out in notifications.

A repository opts in with `"public": true` in `openspec-steward.json`. The
deny-list stays **outside the tree**, because committing it would publish what
it protects. Its location is the first of these that is set: `--deny <file>`,
`$OPENSPEC_STEWARD_DENY`, `$XDG_CONFIG_HOME/openspec-steward/deny`, else
`~/.config/openspec-steward/deny`. One location, not a search: a list missing
there is exit 2 even if another location holds one. One case-insensitive
regular expression per line.

Run the bin that ships with this plugin, `openspec-check-public`, at each point
where the flow's own text leaves the machine. In a repository that is not
declared public it exits 0 and says nothing was checked, so run it
unconditionally. Its root is the repository's top level, wherever it is run
from.

```bash
CHECK="${CLAUDE_PLUGIN_ROOT}/scripts/check-public/index.mjs"
# before gh pr create or gh pr edit: the title and the body
{ printf '%s\n\n' "$TITLE"; cat body.md; } | node "$CHECK" --stdin
# before each push: the branch's messages and the change folder
node "$CHECK" --log origin/<base> --path openspec/changes/<name>
# before the archive commit: the archived folder
node "$CHECK" --path openspec/changes/archive/<date>-<name>
# a squash merge composes a new message: check it before merging
node "$CHECK" --stdin < squash-message.txt
```

If `${CLAUDE_PLUGIN_ROOT}` is not substituted, say so and stop rather than
guessing the plugin's path. `/archive-on-green` runs the archive-commit line
itself, in its step 6.

- **Exit 1 stops the step.** Each hit names its source, line and pattern.
  Reword the text and run it again. A pattern that is too broad is narrowed in
  the list, which is the user's file, not yours.
- **Any other non-zero exit is not a pass.** Exit 2 means the check did not run:
  no list, a list inside the tree, an empty list, an invalid pattern, a file it
  could not read. A missing `node` or bin is the same. Say so and stop before
  publishing.
- **It covers the flow's own text, not the diff.** Docs, changelog lines and
  code comments on the branch are not scanned unless you pass them with
  `--path`; pass the ones you wrote.
- **It is local.** CI cannot read a list kept off the repository, so nothing
  checks a push made outside the flow.

A deny-list only knows the names someone wrote into it. Before publishing, read
the text for what no pattern can know:

- **other sessions**: other agents, other chats, other worktrees, or work done
  "in parallel" elsewhere
- **local paths**: home directories, user names, machine names
- **time zones**: an operator's local time, offset or working hours
- **personal names**: people who are not already public contributors

## Merging

Merge on explicit request, and verify green by name against the head SHA first —
including after the archive commit, which is a new head. If its test jobs read
`skipped`, that is green only when you re-derive the rule `/verify-green` gives:
`archive head` passed, the previous head was green by name, and the diff touches
only `openspec/` and `todo/`. If asked to merge while
checks are still running, say so and hold rather than merging an unverified head;
the instruction is about intent, not timing.

## Stopping the flow

`/stop-change <name>` **just stops**. It does not judge whether the change is
finished and never archives, merges or implements anything to make it look
finished. Three outcomes, decided by the state it finds:

- **Closed** — archived and merged. Nothing to resume, no marker written.
- **Suspended** — anything else. The resume point is written to
  `openspec/changes/<name>/STOPPED.md` (reason, head SHA, branch, PR, next step),
  committed and pushed, and `/start-change <name>` picks it up later.
- **Deferred** — stopped before `propose`, so there is no
  `openspec/changes/<name>/` for a marker to live in. No `STOPPED.md` is
  written; the stop offers to record the exploration as `todo/<name>.md` (see
  "Deferring a change") and writes it only on a yes. On a no, nothing on disk
  records the work. A change directory explore created on the user's
  confirmation is not this case: it is suspended like any other.

A marker rather than an inference, for the reason the checker uses markers at
all: intent is declared, never guessed. "A change directory with no session open"
reads identically for a change stopped deliberately, one being worked on another
branch, and one nobody has touched in a month.

The one thing a stop refuses is a **clean close over the inversion**: a merged
pull request whose delta is still unapplied is reported as the defect it is, with
"archive now" as the remedy, rather than recorded as tidy. Merged is read from
the base tree, not from ancestry: the change directory in `origin/<base>`, live
or archived, whatever the merge style. An unarchived change
whose PR is still open is not refused — that is ordinary unfinished work, and
stopping is allowed to leave work unfinished.

Anything that exists only on this machine is pushed before the stop is recorded.
A resume point on one laptop is the `rescue/full-spike-work` failure in slow
motion.

`/stop-change <name> --abandon` **destroys** a change: the proposal, the
implementation code, the branch and the pull request all leave the working
repository, which ends up as though the change had never been opened.

It is destructive by design and must never be *silently* destructive, so it is
ordered **pin, verify the pin, then destroy**. Every commit — including anything
loose, committed first rather than discarded — is pinned to `abandoned/<name>` on
the remote, and `git ls-remote` must print that tag's SHA **before** anything is
deleted. A push that cannot be verified turns the whole command into a no-op that
reports the SHA and deletes nothing.

That one command is what separates abandoning work from losing it. A spike in the
consumer repository survived as six commits on a local branch and nothing else —
no remote, no pull request, no tag — so recovering it needed the machine it was
written on. The tag is why `git branch -D` and `git push origin --delete` are
safe here; without it they produce exactly that state.

Abandon leaves `todo/<name>.md` alone: the plan existed before the change was
opened.

Never `openspec archive` an abandoned change: archive applies the delta to
`openspec/specs/`, publishing an accepted requirement for a change nobody
accepted.

Already-merged work cannot be abandoned — deleting a branch does not remove code
that is already in the base. Reverting shipped behaviour is a change of its own,
with its own delta and its own review.

## Deferring a change

When you recommend a specific change for later instead of doing it now, write
it down. A follow-up proposed only in the transcript dies with the session, and
nothing on disk can pick it up. The threshold is a recommendation: "this should
be its own change". A passing mention, a speculation or a list of ideas does not
count, and writing a plan for each of those fills `todo/` with noise.

The plan is `todo/<slug>.md` at the repository root. The slug follows the same
rule as `/start-change`'s: kebab-case, verb-led, no date. The file name and the
`slug` field are equal.

```markdown
---
slug: add-widget-caching
title: Cache widget lookups
created: 2026-10-03
source: <branch, change or session it came from>
---

## Why

## What

## Open questions
```

A plan is a **seed, not a proposal**. It creates nothing under
`openspec/changes/`. A second active change would break `/start-change` step 5
and the archive's single-change inference. "Does this deserve a change?" is
still answered when the plan is picked up.

Before writing, check the slug is free:

```bash
ls todo/<slug>.md 2>/dev/null
find openspec/changes -maxdepth 2 -type d -name '*<slug>*'
```

- A plan already there **for the same work**: update it, do not write a second.
- A plan already there for different work: choose another slug.
- A hit under `openspec/changes/` or `changes/archive/`: choose another slug.

Commit it by explicit path, then name the path to the user:

```bash
git add -- todo/<slug>.md
git commit -m 'chore(todo): defer <slug>' -- todo/<slug>.md
```

Mid-change, the plan goes in that change's branch and reaches the base with its
pull request. An uncommitted plan makes the tree dirty, and the next
`/start-change` refuses it. Tell the user it is picked up with
`/start-change <slug>`, as inline code (see the next section).

`/start-change` matches a description against `todo/*.md` and uses the plan's
slug, so `/archive-on-green` finds the plan by name and deletes it in the
archive commit. `/stop-change --abandon` leaves it alone: the plan existed before
the change was opened.

## Suggesting a slash command

When you tell the user to run a slash command, such as `/start-change <slug>`
after a refusal or after writing a plan, write it as **inline code or in an
untagged fence**. Never put it in a fence tagged `bash`, `sh`, `zsh`, `shell` or
`console`. Shell commands (`git`, `gh`, `npm`) keep their `bash` fence; only
slash commands are the problem.

The desktop app adds a Run button to shell-tagged blocks. In one session
`/start-change` refused, and the reply suggested the rerun in a `bash` fence.
The user pressed Run and got `zsh: no such file or directory:
/openspec-flow:start-change`. The agent then carried on as though the command
had run, opening the flow without it, which is the exact state `/start-change`
exists to end. So, second rule: a command the user tried that failed has not
run. Wait for a real invocation.

`scripts/gates/refusal-cases.sh` scans `commands/`, `skills/`, `docs/` and the
README for a slash command inside a shell fence.

## Staging

Stage **explicit paths**, never `git add <dir>`. A directory add sweeps in
unrelated in-flight change folders, which is easy to do and easy to miss — it
happened, and was caught only by reading the commit's own file list afterwards.
