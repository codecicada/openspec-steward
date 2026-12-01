# archive-snapshot Specification

## Purpose

Records what an OpenSpec archive will change before it runs, and verifies the
applied specs against that record afterwards, so the apply is checked rather
than trusted.

## Requirements

### Requirement: A snapshot records the change before the archive
`openspec-archive-snapshot --snapshot <change>` SHALL write a snapshot to a file
outside the repository and print its path. The snapshot SHALL record, for each
requirement the change's deltas name, its operation, the scenario names of the
delta and of the live requirement, each rename pair and each drop marker; and a
hash of every file under `openspec/specs/`.

#### Scenario: Snapshot of an active change
- **WHEN** `--snapshot <change>` runs on an active change
- **THEN** it exits 0 and prints a snapshot path outside the repository

#### Scenario: Snapshot file inside the repository
- **WHEN** `--file` names a path inside the repository
- **THEN** it exits 2 and writes nothing

#### Scenario: Unknown change
- **WHEN** `<change>` is not an active change
- **THEN** it exits 1 naming the change and writes nothing

### Requirement: The verify requires the archive to have run
`openspec-archive-snapshot --verify` SHALL exit 1 when the snapshot's change is
still active, or when no `archive/<date>-<change>` directory exists that was
not there at the snapshot (or `archive/<change>`, for a name that already
starts with a date). It SHALL exit 0
only when no finding of any requirement here holds, and then delete the
snapshot.

#### Scenario: Faithful apply
- **WHEN** the archive applied every delta and changed nothing else
- **THEN** it exits 0 and the snapshot file is gone

#### Scenario: Archive not run
- **WHEN** `--verify` runs while the change is still active
- **THEN** it exits 1 saying the change was not archived

### Requirement: The verify checks each requirement the delta names
`--verify` SHALL exit 1 naming the requirement when an `ADDED` or `MODIFIED`
requirement, or a rename's new name, is not declared exactly once; when one of
them lacks a scenario name its live version or the delta gave it, unless a drop
marker names that scenario; or when a `REMOVED` requirement or a rename's old
name is still declared.

#### Scenario: Requirement doubled
- **WHEN** an `ADDED` requirement is declared twice after the archive
- **THEN** it exits 1 naming the requirement and the count

#### Scenario: Scenario lost
- **WHEN** a `MODIFIED` requirement lacks a scenario its live version carried
- **THEN** it exits 1 naming the scenario

#### Scenario: Scenario dropped on purpose
- **WHEN** the missing scenario is named by a `drops-scenario` marker
- **THEN** that scenario is not a finding

#### Scenario: Removed requirement still there
- **WHEN** a `REMOVED` requirement is still declared
- **THEN** it exits 1 naming it

#### Scenario: Rename not applied
- **WHEN** a rename's old name is still declared, or its new name is not declared once
- **THEN** it exits 1 naming the rename

### Requirement: The verify checks what the delta does not name
`--verify` SHALL exit 1 naming it when a requirement of a touched spec that the
delta does not name lost a scenario or is not declared as many times as before
the archive, or when any file
under `openspec/specs/` other than a touched capability's `spec.md` changed,
appeared or disappeared.

#### Scenario: Neighbour requirement lost
- **WHEN** the archive drops a requirement the delta does not name
- **THEN** it exits 1 naming that requirement

#### Scenario: Untouched spec changed
- **WHEN** a spec the deltas do not touch differs from its snapshot hash
- **THEN** it exits 1 naming the file

### Requirement: The verify fails closed
`--verify` SHALL treat a snapshot that is missing, empty, unreadable, not
valid JSON, malformed, or taken in another repository as a finding, and exit 1.

#### Scenario: No snapshot
- **WHEN** no snapshot file exists
- **THEN** it exits 1 saying the snapshot is missing

#### Scenario: Empty snapshot
- **WHEN** the snapshot file is empty
- **THEN** it exits 1 saying the snapshot is empty
