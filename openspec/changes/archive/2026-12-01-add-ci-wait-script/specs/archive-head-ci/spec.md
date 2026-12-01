# Spec Delta

## MODIFIED Requirements

### Requirement: A skipped check is green only when the rule is re-derived
`verify-green` SHALL count a check reading `skipped` as passing only when
`archive head` reads `success` on the head, every check on the previous verified
head reads `success` by name, and `git diff --name-only <previous> HEAD` lists
only `openspec/` and `todo/` paths. Otherwise it SHALL report not green.
`openspec-wait-ci` SHALL NOT count a judged check reading `skipped` as green;
it SHALL name it and exit 6.

#### Scenario: Re-derived
- **GIVEN** the previous head was verified green and the archive touched only `openspec/` and `todo/`
- **WHEN** the archive head shows the test jobs `skipped` and `archive head` `success`
- **THEN** it reports green

#### Scenario: Skipped without the decision
- **WHEN** a check reads `skipped` and `archive head` is absent or not `success`
- **THEN** it reports not green, naming that check

#### Scenario: The wait bin leaves the rule to the reader
- **WHEN** every required check reads `success` or `skipped`, and one reads `skipped`
- **THEN** `openspec-wait-ci` names it, prints that the archive-head rule must be re-derived, and exits 6
