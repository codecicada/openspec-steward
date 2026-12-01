---
slug: add-archive-snapshot-script
title: Script the snapshot and the apply check around the archive
created: 2026-12-01
source: findings from a long run of the flow (0.10.0) in a consumer repository
---

## Why

`/archive-on-green` step 3 asks for a snapshot before the archive, and step 5
verifies the apply against it. Both are prose. No script ships for either. In
one long run the agent wrote its own `awk` scenario counts and `sha256sum`
snapshots for every archive. One of them had a broken redirect. It failed
harmlessly that time, but a snapshot that writes nothing makes the verify
compare nothing: an empty green.

Part of step 5 is already scripted. `openspec-check-specs` runs `scenarios`
(each `MODIFIED` delta against its live requirement, before the archive),
`duplicates` (a requirement declared twice, after it) and `strict`. Two parts
are not:

- the scenarios each requirement carries **after** the apply, against what it
  carried before. `scenarios` checks the delta, not what `openspec archive`
  wrote, and the step exists so that the archive is not trusted.
- the specs tree being byte-identical for a `skip_specs` change.

## What

- A bin with two modes: `--snapshot <change>` before the archive, `--verify`
  after it. The snapshot goes to a temporary file outside the tree, so a commit
  cannot sweep it in.
- The snapshot records, for each requirement the delta names, its operation and
  the scenario names of the live requirement and of the delta. It also records a
  hash of every file under `openspec/specs/`.
- The verify fails when an `ADDED` or `MODIFIED` requirement is not declared
  exactly once, a `MODIFIED` requirement lost a scenario name, a `REMOVED` one
  is still there, or any spec the delta does not touch changed. That last rule
  covers `skip_specs` and is stricter for every other change.
- It fails closed: a missing, empty or unreadable snapshot is a finding, not a
  pass.
- It extends `lib/parse.mjs` (`parseSpec`, `parseDropMarkers`) rather than
  parsing specs a second way. A drop marker the `scenarios` check honours is
  honoured here too.
- `/archive-on-green` steps 3 and 5, `openspec-change-flow` and
  `docs/change-flow.md` name the bin. `npm run test:bin` installs and runs it.
- `CHANGELOG.md`: a line under Added.

## Open questions

- A bin of its own, or a mode of `openspec-check-specs`? The checker is
  stateless over the whole repository. This one holds state across one command.
- Should it run `openspec archive` itself between the two halves, so that no
  state file is needed? That hides the archive inside a script, where the flow
  keeps it as a visible step.
- Compare scenario names or only counts? Names catch a swap that keeps the
  count. They also report a scenario renamed on purpose, unless a drop marker
  declares it.
- How are `RENAMED` requirements matched across the two halves?
