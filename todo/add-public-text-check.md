---
slug: add-public-text-check
title: Check public text for private details before it is published
created: 2026-12-01
source: findings from a long run of the flow (0.10.0) in a consumer repository
---

## Why

The flow shapes the OpenSpec artifacts. It never looks at the other text it
publishes: pull request bodies, commit messages, and the change folder that the
archive moves into `openspec/changes/archive/`. In a public repository that text
carries private operational context out.

In one run, internal host names, the operator's time zone, ids from a private
tracker and mentions of other agent sessions reached a pull request body, a
squash commit and several archived changes. Each had to be scrubbed after it was
pushed. Pushed text is expensive to take back: a commit on the base needs a
history rewrite, and a pull request body has already been sent in notifications.

Nothing in `commands/` or `skills/` mentions private details. This repository
states the rule only as prose in its own `AGENTS.md` ("The repository is
public"), and nothing checks it here either.

## What

- A declaration that the repository is public, in `openspec-steward.json`
  beside the inventory derivers. Not in `openspec/config.yaml`: OpenSpec owns
  that file's schema.
- A deny-list that the consumer provides, kept **outside the tree**. The list
  names the private things, so committing it to a public repository publishes
  what it protects. Entries are patterns, so one line can cover a host suffix or
  a tracker id shape.
- A bin, `openspec-check-public`, shaped like `openspec-check-specs`: an I/O
  shell around a pure matcher in `lib/`. It scans text on stdin (a pull request
  body or a commit message), the files of a change folder, and
  `git log --format=%B <base>..HEAD`. Each hit names the source, the line and the
  pattern. Any hit exits `1`.
- `openspec-change-flow` and `/archive-on-green`: when the repository is
  declared public, run the check before `gh pr create` or `gh pr edit`, before
  each push, and before the archive commit. A squash merge composes a new
  message, so the merge step checks that message too.
- A short list in the skill of what a deny-list cannot know and the agent must
  read for: other sessions, local paths, time zones, personal names.
- `CHANGELOG.md`: a line under Added.

## Open questions

- Where does the deny-list live: a path in an environment variable, a
  user-level file such as `~/.config/openspec-steward/deny`, or a gitignored
  file at the root? A gitignored file is lost on a fresh clone. A user-level
  file is shared by every repository on the machine.
- Can CI run it? CI cannot read a list kept off the repository, except as a
  secret. Without one the check is local only, and the docs must say so.
- Is the declaration needed, or does the check run whenever a deny-list is
  found? `gh repo view --json visibility` cannot go stale, but a private
  repository about to be made public would pass it.
- Does it also scan the diff (code comments, docs), or only the text the flow
  itself writes?
- Does a hit refuse, as `/start-change` refuses a dirty tree, or warn?
