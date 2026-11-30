# release-versions Specification

## Purpose
Holds this repository's release version equal across the four files that
carry it, so a half-done bump fails CI.

## Requirements

### Requirement: The release version agrees across its files
The version test SHALL read the version from `package.json` `version`,
`.claude-plugin/plugin.json` `version`, the marketplace example's `"ref":
"vX.Y.Z"` in `README.md`, and the first `## X.Y.Z - YYYY-MM-DD` heading in
`CHANGELOG.md`. It SHALL fail unless all four name one version, and SHALL fail
when `## Unreleased` is not the first `## ` heading of `CHANGELOG.md`.

#### Scenario: Versions agree
- **GIVEN** all four files at 0.8.0
- **WHEN** the unit tests run
- **THEN** the version test passes

#### Scenario: One file bumped alone
- **GIVEN** `package.json` at 0.9.0 and the other three at 0.8.0
- **WHEN** the unit tests run
- **THEN** the version test fails naming `package.json` and both versions

#### Scenario: A version cannot be found
- **GIVEN** a `README.md` with no `"ref": "vX.Y.Z"` line
- **WHEN** the unit tests run
- **THEN** the version test fails naming `README.md`

#### Scenario: Changelog behind the bump
- **GIVEN** the three other files at 0.9.0 and a newest changelog heading of 0.8.0
- **WHEN** the unit tests run
- **THEN** the version test fails naming `CHANGELOG.md` and both versions

#### Scenario: No released version in the changelog
- **GIVEN** a `CHANGELOG.md` with `## Unreleased` and no `## X.Y.Z - YYYY-MM-DD` heading
- **WHEN** the unit tests run
- **THEN** the version test fails naming `CHANGELOG.md`

#### Scenario: No Unreleased section
- **GIVEN** a `CHANGELOG.md` whose first `## ` heading is a version
- **WHEN** the unit tests run
- **THEN** the version test fails naming `CHANGELOG.md` and `Unreleased`
