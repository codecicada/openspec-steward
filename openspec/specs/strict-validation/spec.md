# strict-validation Specification

## Purpose

Defines the `strict` check: what OpenSpec's own strict validation covers in
check-specs, the main specs and every unarchived change, how its result becomes
findings, and where the change flow runs it before CI does.

## Requirements

### Requirement: Strict validation covers open changes
The `strict` check SHALL run `openspec validate --specs --changes --strict`
once, over the main specs and every unarchived change, and SHALL report one
finding for each spec or change the CLI names as failing.

#### Scenario: Over-long requirement in an open change
- **GIVEN** an unarchived change whose delta has a requirement over the CLI's 500-character limit
- **WHEN** check-specs runs
- **THEN** `strict` reports a finding naming that change

#### Scenario: Change with skip_specs and no delta
- **GIVEN** an unarchived change whose `.openspec.yaml` sets `skip_specs: true` and that has no delta
- **WHEN** check-specs runs
- **THEN** `strict` reports no finding for it

#### Scenario: Change with no delta and no skip_specs
- **GIVEN** an unarchived change with no delta and no `skip_specs: true`
- **WHEN** check-specs runs
- **THEN** `strict` reports a finding naming that change

#### Scenario: No open change
- **GIVEN** no unarchived change and valid main specs
- **WHEN** check-specs runs
- **THEN** `strict` reports no finding

#### Scenario: Archived change
- **GIVEN** a change under `openspec/changes/archive/` that would fail strict validation
- **WHEN** check-specs runs
- **THEN** `strict` reports no finding for it

### Requirement: Strict findings come from the CLI's exit status
A zero exit SHALL pass, whatever the output says. A non-zero exit that names no
failing item SHALL still fail, quoting the output's last lines. A CLI that
cannot start SHALL fail.

#### Scenario: INFO notices on a zero exit
- **WHEN** the CLI exits 0 after printing an `[INFO]` notice
- **THEN** `strict` reports no finding

#### Scenario: Unrecognised output
- **WHEN** the CLI exits non-zero and names no failing item
- **THEN** `strict` reports one finding quoting the last lines of the output

#### Scenario: CLI absent
- **WHEN** `npx --no-install openspec` cannot run
- **THEN** `strict` reports a finding

### Requirement: A strict finding names its rerun
Each finding for a named item SHALL give, as its fix, the command
`openspec validate <name> --type <spec|change> --strict`.

#### Scenario: Failing change
- **WHEN** the CLI names `change/add-widget-cache` as failing
- **THEN** the fix reads `openspec validate add-widget-cache --type change --strict`

### Requirement: The flow validates a change at propose
`openspec-change-flow` SHALL tell the agent to run
`openspec validate <name> --type change --strict` after propose and before
the change's first commit, and to fix what it reports.

#### Scenario: Step present
- **GIVEN** `skills/openspec-change-flow/SKILL.md`
- **WHEN** its propose guidance is read
- **THEN** it names `openspec validate <name> --type change --strict` before the first commit
