## ADDED Requirements

### Requirement: Line endings do not change the reading
The `tdd` check SHALL report the same findings for a `tasks.md` written with
CRLF line endings as for the same file written with LF.

#### Scenario: Declared task with CRLF endings
- **GIVEN** a `tasks.md` with CRLF line endings whose task carries `  - tdd: no — docs only`
- **WHEN** check-specs runs
- **THEN** `tdd` reports no finding for it

#### Scenario: Done test-first task with CRLF endings
- **GIVEN** a `tasks.md` with CRLF line endings whose done task carries `tdd: yes` and a `red:` line
- **WHEN** check-specs runs
- **THEN** `tdd` reports no finding for it

#### Scenario: Undeclared task with CRLF endings
- **GIVEN** a `tasks.md` with CRLF line endings whose task has no `tdd:` sub-bullet
- **WHEN** check-specs runs
- **THEN** `tdd` reports one finding naming the same line number as the LF file
