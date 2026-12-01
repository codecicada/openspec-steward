# ci-wait Specification

## Purpose

Waits for a pull request's CI on one pinned head SHA, then lists its checks by
name and judges them against the base branch's required checks.

## Requirements

### Requirement: It waits on one pinned head until the checks settle
`openspec-wait-ci <pr>` SHALL resolve the pull request's head SHA once, or take
it from `--sha`, and read only check runs and commit statuses on that SHA. It
SHALL keep waiting while no check exists, while any check is `queued`,
`in_progress` or `pending`, while a required name is absent and the settle
window has not passed, or while the set of checks changed within the settle
window. It SHALL then print each check as `conclusion<TAB>name`, sorted.

#### Scenario: Nothing registered yet
- **WHEN** a poll finds no check on the SHA
- **THEN** it waits

#### Scenario: A check still running
- **WHEN** one check reads `in_progress`
- **THEN** it waits

#### Scenario: A late job behind needs
- **GIVEN** every check is completed
- **WHEN** a new check appeared less than the settle window ago
- **THEN** it waits

#### Scenario: Settled
- **GIVEN** every required name is present and every check is completed
- **WHEN** the set has not changed for the settle window
- **THEN** it prints the list and finishes

### Requirement: It stops when the head moves
If the pull request's head differs from the pinned SHA on any poll, it SHALL
stop, name both SHAs, and exit 3.

#### Scenario: Pushed during the wait
- **WHEN** a poll reads a head other than the pinned SHA
- **THEN** it exits 3 naming the pinned SHA and the new head

#### Scenario: Stale SHA passed in
- **WHEN** `--sha` names a commit that is not the pull request's head
- **THEN** it exits 3 before judging anything

### Requirement: It times out with its own exit code
When the timeout passes before the checks settle, it SHALL print what it has,
name the checks it was waiting for, and exit 4. Exit 0 SHALL mean green and
only green.

#### Scenario: Timed out
- **WHEN** a check is still `in_progress` at the timeout
- **THEN** it exits 4 naming that check

### Requirement: Required checks are read from the base branch
It SHALL read the base branch's required check names from its rulesets
(`required_status_checks` rules) and from classic branch protection when that
is readable, and SHALL print which sources it read and which it could not.

#### Scenario: Classic protection unreadable
- **WHEN** the classic protection call is refused
- **THEN** it says classic protection was not read, and judges by the ruleset names it has

### Requirement: Green is judged against the required checks
With a required name, green SHALL mean every required name is present on the
SHA, from the rule's app when it names one, and reads `success`. An absent
required name SHALL be reported outstanding. With none, green SHALL mean every
check reads `success`. It SHALL print which rule applied, and exit 0 on green
and 1 otherwise.

#### Scenario: Required checks all pass
- **GIVEN** the rules require `unit tests` and `smoke`
- **WHEN** both read `success`
- **THEN** it prints `verdict: green` under the required-checks rule and exits 0

#### Scenario: Required name missing
- **GIVEN** the rules require `unit tests (node 20)`
- **WHEN** the SHA has no check of that name after the settle window
- **THEN** it reports that name as outstanding and exits 1

#### Scenario: Same name from another app
- **GIVEN** a required check is bound to app 15368
- **WHEN** the only check of that name comes from another app
- **THEN** the required name is outstanding

#### Scenario: No required checks readable
- **WHEN** neither source yields a required name
- **THEN** it says the every-check rule applied, and any check not reading `success` is not green

### Requirement: Checks that are not required are listed apart
Under the required-checks rule, checks that are not required SHALL be listed in
their own section. One that reads `failure`, `cancelled`, `timed_out`,
`action_required`, `startup_failure` or `error` SHALL make the verdict not
green, naming it. One that reads `skipped` or `neutral` SHALL NOT, unless a
source of required names was unreadable: then each SHALL be held to `success`.

#### Scenario: Optional check fails
- **WHEN** every required check reads `success` and a check that is not required reads `failure`
- **THEN** it exits 1 naming that check

#### Scenario: Optional check skipped
- **WHEN** every required check reads `success` and a check that is not required reads `skipped`
- **THEN** it exits 0

#### Scenario: Optional check neutral after a partial read
- **GIVEN** classic protection was unreadable
- **WHEN** every required check reads `success` and a check that is not required reads `neutral`
- **THEN** it exits 1 naming that check

### Requirement: It fails closed on what it cannot read
A pull request it cannot read, or check reads that keep failing, SHALL end the
wait with exit 5, never with a verdict. A rate limit SHALL lengthen the poll
interval rather than end the wait.

#### Scenario: Unknown pull request
- **WHEN** the pull request cannot be read
- **THEN** it exits 5 naming the error

#### Scenario: Rate limited
- **WHEN** a poll is refused for a rate limit
- **THEN** it waits longer before the next poll and does not exit
