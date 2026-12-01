# Design

## Context

`/archive-on-green` step 3 asks for a snapshot and step 5 for a verify of the
apply. Both are prose. `openspec-check-specs` already runs `scenarios` (each
`MODIFIED` delta against its live requirement, before the archive) and
`duplicates` (after it), but nothing compares what `openspec archive` wrote with
what the specs carried before it, and nothing checks a `skip_specs` change left
the specs tree alone. See proposal.md for why.

`openspec archive` applies a delta in the order RENAMED, REMOVED, MODIFIED,
ADDED. A `MODIFIED` requirement that is also renamed names its new header.
`REMOVED` accepts a `### Requirement:` header or a bullet carrying one; RENAMED
uses `FROM:`/`TO:` lines. `parseSpec` reads neither the bullet nor the pairs.

## Decision

1. **Seam.** `scripts/check-specs/lib/parse.mjs` and `report.mjs`. `parseSpec`
   gains `renames: [{ from, to }]`, read from `FROM:`/`TO:` lines under
   `## RENAMED Requirements`, and records a bullet-form `REMOVED` name as a
   requirement with operation `REMOVED` and no scenarios. Both are additive:
   `scenarios` reads only `MODIFIED`, and `duplicates` reads only main specs,
   which carry no operation section. Drop markers come from `parseDropMarkers`,
   unchanged. Failures are `createFailure` objects printed with
   `formatFailureLine`.
2. **A bin of its own** (open question 1): `openspec-archive-snapshot` in
   `scripts/archive-snapshot/`, an I/O shell `index.mjs` around a pure
   `lib/snapshot.mjs`. It reads a change's deltas with the checker's
   `collectSpecs`, now exported, rather than walking them a second way. The checker is stateless over the whole repository; this
   holds state for one change across one command. A mode of the checker would
   give it a second calling convention and a state file. Scenario: "Snapshot of
   an active change".
3. **The archive stays outside the bin** (open question 2). The flow keeps the
   archive a visible step, so the state lives in a file: by default
   `<os tmpdir>/openspec-archive-snapshot-<uid>/<first 16 hex of sha256(repo root)>.json`,
   in a directory of mode 0700 that the bin refuses when another user owns it
   or others can write to it, or `--file <path>`. The file is written with
   `wx` and renamed into place. A path inside the repository is a usage
   error, so a commit cannot sweep it in. Scenario: "Snapshot file inside the
   repository".
4. **Names, not counts** (open question 3). Names catch a swap that keeps the
   count. A scenario renamed on purpose is a dropped name plus a new one, the
   same as the `scenarios` check: a `drops-scenario` marker names the old one.
   Scenario: "Scenario dropped on purpose".
5. **Renames are matched by their pairs** (open question 4). The snapshot keeps
   each `{ from, to }` and the live scenarios of `from`. The verify requires
   `from` gone, `to` declared once, and `to` carrying `from`'s scenarios. When
   `to` is also `MODIFIED`, the `MODIFIED` rule runs against `from`'s live
   scenarios, and a drop marker may name either side. Scenario: "Rename not
   applied".
6. **What the verify checks.** Per touched capability: the rules in the
   `archive-snapshot` spec, plus every live requirement the delta does not name
   still declared as many times as before, with its scenarios, since the
   archive rewrote that file too. A name already doubled before is the
   `duplicates` check's finding, not the archive's. Over `openspec/specs/`:
   every file except each touched capability's `spec.md` hashes as before; a
   new or missing file is a finding; a symbolic link is hashed by its target,
   not followed. Over `openspec/changes/`: the change is no longer active and
   an `archive/<date>-<change>` directory exists that the snapshot did not
   already list (or `archive/<change>` when the name already starts with a
   date, which OpenSpec 2 keeps as is), so neither a verify run before the
   archive nor an older archive under a reused name passes a `skip_specs`
   change on an unchanged tree.
7. **Fail closed.** `readSnapshot` turns a missing, empty, unparsable or
   malformed file, or one whose recorded root is another repository, into a
   finding. A pass deletes the snapshot, so a second verify cannot pass
   against a stale one.
8. **Exit codes** follow `openspec-archive-head`: 0 pass, 1 findings, 2 usage.
   A crash prints one finding line and exits 1, never a bare stack trace.
9. **Wiring.** `package.json` `bin`; `smoke-bin.sh` gains observation I, which
   snapshots, archives with the installed CLI, verifies, then seeds a change to
   an untouched spec and an empty snapshot. Commands call it as
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/archive-snapshot/index.mjs"`, as
   `/init` calls init.

## Consequences

- One snapshot per repository at a time by default; a second `--snapshot`
  replaces the first. One archive runs at a time in the flow.
- A consumer gets the bin and the new step text with the plugin; nothing to do.
- `scenarios` still reads a renamed-and-modified requirement as having no live
  counterpart. That is unchanged here; `parseSpec` now returns the renames it
  would need, so a later change can map them.

## Alternatives

- **A `--snapshot` mode of `openspec-check-specs`.** Rejected: see 2.
- **Run `openspec archive` between the halves.** Rejected: hides the archive
  step and the CLI's own output inside a script.
- **Scenario counts.** Rejected: blind to a swap.
- **Match a rename by scenario overlap.** Rejected: a guess, where the delta
  states the pair.
- **Hash only untouched specs, not every file.** Rejected: a stray file beside a
  spec would pass unseen.
- **Keep the snapshot after a pass.** Rejected: a stale snapshot is what a
  later verify could pass against.
