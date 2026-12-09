# ci-wait-start Specification

## Purpose

Fixes when the wait for green starts and who triggers it, so the archive
follows green with no human saying "green" and no wake the agent does not
control.

## Requirements

### Requirement: A push to the pull request starts the wait
When the agent opens the pull request, or pushes to it afterwards, it SHALL
start `openspec-wait-ci` on the pinned head in the same turn, in the background
where a foreground wait is not allowed.

#### Scenario: Pull request opened
- **WHEN** the agent opens the change's pull request
- **THEN** `openspec-wait-ci` starts on its head SHA before the turn ends

#### Scenario: Fix pushed after red
- **WHEN** the agent pushes a fix after a wait that was not green
- **THEN** `openspec-wait-ci` starts again on the new head SHA in the same turn

#### Scenario: Archive commit pushed
- **WHEN** the agent pushes the archive commit
- **THEN** `openspec-wait-ci` starts on the archive head SHA in the same turn

### Requirement: The human is not the green trigger
The agent SHALL NOT end a turn asking the human to report or confirm that CI is
green. A turn that ends while the wait runs SHALL say that the wait is running.

#### Scenario: Turn ends during the wait
- **WHEN** the agent ends its turn while `openspec-wait-ci` runs
- **THEN** its reply says the wait is running and that a green verdict leads to the archive
- **AND** it does not ask the human to say "green"

#### Scenario: Harness CI notification
- **WHEN** the harness notifies the agent that the pull request's checks finished
- **THEN** the agent judges green by `openspec-wait-ci` on the pinned head before archiving
