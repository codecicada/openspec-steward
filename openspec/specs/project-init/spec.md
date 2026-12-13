# project-init Specification

## Purpose
Defines what the init command writes into a consumer repository's
`openspec/config.yaml` and root `AGENTS.md`, and when it refuses and writes
nothing.

## Requirements

### Requirement: Init requires an OpenSpec project

Init SHALL refuse, exit 1 and write nothing when `openspec/config.yaml` is
absent at the target root.

#### Scenario: No OpenSpec config

- **GIVEN** a repository with no `openspec/config.yaml`
- **WHEN** init runs
- **THEN** it exits 1 and its message names `openspec init`
- **AND** no file is created or changed, `AGENTS.md` included

### Requirement: Init adds the steward rules

Init SHALL append the steward `rules:` block to `openspec/config.yaml` when the
file has no top-level `rules:` key. The block SHALL equal the `rules:` block of
this repository's own `openspec/config.yaml`.

#### Scenario: Fresh config from openspec init

- **GIVEN** a `config.yaml` whose only `rules:` is inside a comment
- **WHEN** init runs
- **THEN** the file ends with the steward `rules:` block
- **AND** every byte before it is unchanged

#### Scenario: Rule text matches this repository

- **GIVEN** the rule text init writes
- **WHEN** it is compared with the `rules:` block of this repository's `openspec/config.yaml`
- **THEN** the two are identical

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

### Requirement: Init is idempotent

A second init run on its own output SHALL exit 0 and change no file.

#### Scenario: Run twice

- **GIVEN** a repository init has just set up
- **WHEN** init runs again
- **THEN** it exits 0
- **AND** `config.yaml` and `AGENTS.md` are byte-identical to before

### Requirement: Slash command runs init

`/openspec-steward:init` SHALL run init against the repository root and report
its output and exit status.

#### Scenario: Run from Claude Code

- **GIVEN** a repository with the plugin enabled
- **WHEN** the user runs `/openspec-steward:init`
- **THEN** init runs against the repository root
- **AND** its output and exit status are reported to the user

### Requirement: Rules holding the steward rules are left alone

Init SHALL leave `openspec/config.yaml` unchanged when its top-level `rules:`
block contains every steward item under its steward key, whatever other keys,
items or order it has. Items compare after trimming and dropping matching outer
quotes.

#### Scenario: Rules already present

- **GIVEN** a `config.yaml` carrying the steward `rules:` block
- **WHEN** init runs
- **THEN** `config.yaml` is byte-identical afterwards

#### Scenario: Steward rules plus the repository's own

- **GIVEN** a `rules:` block with every steward item, an extra `general:` key and an extra `tasks:` item
- **WHEN** init runs
- **THEN** it exits 0 and `config.yaml` is byte-identical afterwards
- **AND** `AGENTS.md` gains the marked section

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

### Requirement: Unreadable rules refuse

Init SHALL refuse, exit 1 and write nothing when a top-level `rules:` block is
not block style, each key once with a `- item` list, and SHALL say so and
print the steward block.

#### Scenario: Flow-style rules

- **GIVEN** a `config.yaml` with `rules: { tasks: [Mine] }`
- **WHEN** init runs
- **THEN** it exits 1, its message says init reads block style only, and it prints the steward `rules:` block
- **AND** neither `config.yaml` nor `AGENTS.md` changes

### Requirement: This repository passes its own init

Init run on this repository SHALL refuse nothing and plan no write, so the
repository carries the same rules and the same `AGENTS.md` section it asks a
consumer to carry.

#### Scenario: Init plans nothing here

- **GIVEN** this repository's `openspec/config.yaml` and root `AGENTS.md`
- **WHEN** init plans its writes against them
- **THEN** it plans no refusal and no write

#### Scenario: The section changes and this repository does not

- **GIVEN** a change to the section init writes
- **WHEN** this repository's `AGENTS.md` still holds the previous section
- **THEN** init plans a write to `AGENTS.md`, and the test fails

#### Scenario: Hand-written text outside the markers

- **GIVEN** an `AGENTS.md` with the repository's own text above the steward section
- **WHEN** init plans its writes
- **THEN** the text outside the markers does not cause a write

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
