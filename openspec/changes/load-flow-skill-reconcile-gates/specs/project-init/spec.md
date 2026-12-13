## MODIFIED Requirements

### Requirement: Init writes the flow section to AGENTS.md

Init SHALL keep one marked steward section in the root `AGENTS.md` of at most
seven lines, markers included, giving the binding order, `/start-change` and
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
- **THEN** there are at most seven
- **AND** it does not call merge the only gate
- **AND** it says generic OpenSpec skills' confirmations do not bind


## ADDED Requirements

### Requirement: Slash command reconciles conflicting gates

After init passes, `/openspec-steward:init` SHALL list each `rules` or `context`
entry in `openspec/config.yaml` or `config.yml` that requires approval before
commit, pull request or archive, or a stop after each task group, with a
proposed rewrite or removal that keeps merge as the only gate and archive on
verified green. It SHALL change an entry only on the user's yes and SHALL leave
other entries unchanged.

#### Scenario: Conflicting rule accepted

- **GIVEN** `rules.tasks` holds "No archiving without explicit user approval"
- **WHEN** the user runs `/openspec-steward:init` and accepts the proposal
- **THEN** that entry is rewritten or removed
- **AND** no other entry changes

#### Scenario: Conflicting rule declined

- **GIVEN** the same entry
- **WHEN** the user declines the proposal
- **THEN** `openspec/config.yaml` is unchanged

#### Scenario: Nothing to reconcile

- **GIVEN** no entry adds a gate the flow removes
- **WHEN** the user runs `/openspec-steward:init` again
- **THEN** no proposal is shown and nothing changes
