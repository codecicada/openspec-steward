# scenario-drop-check Specification

## Purpose

Defines the `scenarios` check: a MODIFIED requirement in an open change must
keep every scenario its live counterpart carries, unless a drop marker names
the omission, and a renamed requirement is compared under its old name.

## Requirements

### Requirement: A modified requirement keeps its live scenarios
The `scenarios` check SHALL report a finding for each MODIFIED requirement in an unarchived change's delta that omits a scenario name its live counterpart carries, unless a `drops-scenario` marker names that requirement and scenario.

#### Scenario: Scenario omitted
- **GIVEN** a MODIFIED requirement that leaves out a live scenario, with no marker
- **WHEN** check-specs runs
- **THEN** `scenarios` reports a finding naming the requirement and the scenario

#### Scenario: Omission marked
- **GIVEN** the same delta with a `drops-scenario` marker naming that scenario
- **WHEN** check-specs runs
- **THEN** `scenarios` reports no finding for it

#### Scenario: No live counterpart
- **GIVEN** a MODIFIED requirement whose name is not in the live spec and is not the target of a rename
- **WHEN** check-specs runs
- **THEN** `scenarios` reports a finding saying it has no current version

### Requirement: A renamed requirement is compared under its old name
When the delta renames a requirement and modifies it under the new name, the `scenarios` check SHALL compare it with the live requirement under the old name, and a drop marker SHALL count when it names either name.

#### Scenario: Renamed and modified, scenarios kept
- **GIVEN** a delta renaming `A` to `B` and modifying `B` with every scenario `A` carries
- **WHEN** check-specs runs
- **THEN** `scenarios` reports no finding

#### Scenario: Renamed and modified, scenario dropped
- **GIVEN** the same delta leaving out one of `A`'s scenarios
- **WHEN** check-specs runs
- **THEN** `scenarios` reports a finding naming `B` and the scenario

#### Scenario: Marker under either name
- **GIVEN** that delta with a marker naming the dropped scenario under `A` or under `B`
- **WHEN** check-specs runs
- **THEN** `scenarios` reports no finding
