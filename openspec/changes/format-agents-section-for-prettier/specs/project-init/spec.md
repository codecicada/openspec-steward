## MODIFIED Requirements

### Requirement: Init writes the flow section to AGENTS.md

Init SHALL keep one marked steward section in the root `AGENTS.md` of at most
nine lines, markers included, giving the binding order, `/start-change` and
`/stop-change`, that this repository's own approval rules also bind, that the
confirmations of generic OpenSpec skills do not, and a link to the flow. The section SHALL NOT repeat the rules. A begin marker with no end
marker after it SHALL refuse, exit 1 and write nothing.

#### Scenario: No AGENTS.md

- **GIVEN** no root `AGENTS.md`
- **WHEN** init runs
- **THEN** `AGENTS.md` is created holding only the marked section

#### Scenario: AGENTS.md without the section

- **GIVEN** an `AGENTS.md` with other content and no steward markers
- **WHEN** init runs
- **THEN** the marked section is appended
- **AND** the existing content is unchanged

#### Scenario: AGENTS.md with an outdated section

- **GIVEN** an `AGENTS.md` whose marked section differs from the current one
- **WHEN** init runs
- **THEN** only the text between the markers is replaced

#### Scenario: AGENTS.md with an unclosed section

- **GIVEN** an `AGENTS.md` with the steward begin marker and no end marker
- **WHEN** init runs
- **THEN** it exits 1 and its message names `AGENTS.md`
- **AND** neither `config.yaml` nor `AGENTS.md` changes

#### Scenario: Section fits a router AGENTS.md

- **GIVEN** the section init writes
- **WHEN** its lines are counted
- **THEN** there are at most nine
- **AND** it does not call merge the only gate
- **AND** it says generic OpenSpec skills' confirmations do not bind

## ADDED Requirements

### Requirement: The flow section is already formatted

A blank line SHALL follow the section's begin marker and precede its end
marker, so that a Markdown formatter leaves the section as init writes it.

#### Scenario: Section survives a Markdown formatter

- **GIVEN** the section init writes
- **WHEN** Prettier formats it with its default options
- **THEN** the section is unchanged

#### Scenario: Init after a formatter

- **GIVEN** an `AGENTS.md` that init wrote and Prettier then formatted
- **WHEN** init runs
- **THEN** `AGENTS.md` does not change
