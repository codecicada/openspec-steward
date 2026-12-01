# design-seam-declaration Specification

## Purpose

Requires the design of every unarchived OpenSpec change to declare the
existing seam it extends, or that it extends none and why, and defines the
`seam` check that holds it.

## Requirements

### Requirement: Every design declares its seam
The `seam` check SHALL report a finding for each unarchived change whose
`design.md` does not carry exactly one line `Seam:` with a non-empty value.
The line may follow a list marker; the key is case-insensitive; lines inside
fenced code blocks do not count. A value `none` SHALL be followed by a
separator (`—`, `–`, `-` or `:`) and a non-empty reason.

#### Scenario: Declared seam
- **GIVEN** a `design.md` with the line `Seam: scripts/check-specs/index.mjs`
- **WHEN** check-specs runs
- **THEN** `seam` reports no finding for it

#### Scenario: No seam declared
- **GIVEN** a `design.md` with no `Seam:` line
- **WHEN** check-specs runs
- **THEN** `seam` reports a finding naming the file

#### Scenario: Empty value
- **WHEN** a `design.md` carries the line `Seam:` and nothing after the colon
- **THEN** `seam` reports a finding naming the file and the line

#### Scenario: Declared twice
- **WHEN** a `design.md` carries two `Seam:` lines
- **THEN** `seam` reports one finding for it

#### Scenario: No seam, with a reason
- **WHEN** a `design.md` carries `Seam: none — a new capability with no code to extend`
- **THEN** `seam` reports no finding for it

#### Scenario: No seam, without a reason
- **WHEN** a `design.md` carries `Seam: none`
- **THEN** `seam` reports a finding for it

#### Scenario: Example in a code fence
- **GIVEN** a `design.md` whose only `Seam:` line is inside a fenced code block
- **WHEN** check-specs runs
- **THEN** `seam` reports a finding naming the file

#### Scenario: Archived change
- **GIVEN** a `design.md` with no `Seam:` line under `openspec/changes/archive/`
- **WHEN** check-specs runs
- **THEN** `seam` reports no finding for it

#### Scenario: Change without a design
- **GIVEN** an unarchived change with no `design.md`
- **WHEN** check-specs runs
- **THEN** `seam` reports no finding for it
