## MODIFIED Requirements

### Requirement: The steward rules guard against duplication

The rules init writes SHALL include a `design` item requiring the design to
declare the existing seam it extends on one line, `Seam: <module, file or
interface>` or `Seam: none — <reason>`, and to name the spec scenario each new
module, dependency, config key or migration serves, and a `tasks` item
requiring a task that would duplicate existing behaviour to refactor its owner
instead and say so.

#### Scenario: Design names its seam

- **GIVEN** the `rules:` block init writes
- **WHEN** its `design` items are read
- **THEN** one names the existing seam, the `Seam:` line and the spec scenario a new part needs

#### Scenario: Tasks refactor the owner

- **GIVEN** the `rules:` block init writes
- **WHEN** its `tasks` items are read
- **THEN** one says a task that would duplicate existing behaviour refactors its owner instead
