## ADDED Requirements

### Requirement: The steward rules guard against duplication

The rules init writes SHALL include a `design` item requiring the design to name
the existing seam it extends and the spec scenario each new module, dependency,
config key or migration serves, and a `tasks` item requiring a task that would
duplicate existing behaviour to refactor its owner instead and say so.

#### Scenario: Design names its seam

- **GIVEN** the `rules:` block init writes
- **WHEN** its `design` items are read
- **THEN** one names the existing seam and the spec scenario a new part needs

#### Scenario: Tasks refactor the owner

- **GIVEN** the `rules:` block init writes
- **WHEN** its `tasks` items are read
- **THEN** one says a task that would duplicate existing behaviour refactors its owner instead

## MODIFIED Requirements

### Requirement: Missing steward rules refuse

Init SHALL refuse, exit 1 and write nothing when a readable top-level `rules:`
block lacks any steward item, and SHALL print only the missing items under
their keys.

#### Scenario: Consumer has its own rules

- **GIVEN** a `rules:` block with a `tasks:` item of its own and no steward items
- **WHEN** init runs
- **THEN** it exits 1 and prints every steward item under its key
- **AND** neither `config.yaml` nor `AGENTS.md` changes

#### Scenario: Some steward rules missing

- **GIVEN** a `rules:` block with every steward item except the `design:` items
- **WHEN** init runs
- **THEN** it prints `design:` and its items, and no other steward item

#### Scenario: Adding the missing items passes

- **GIVEN** a refused block with the printed items added alongside its own
- **WHEN** init runs again
- **THEN** it exits 0
