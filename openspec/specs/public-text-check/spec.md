# public-text-check Specification

## Purpose

Keeps private details out of the text the change flow publishes in a public
repository: pull request bodies, commit messages and change folders.

## Requirements

### Requirement: A repository declares itself public
`openspec-check-public` SHALL check text only when the configuration file the
checker reads (`openspec-steward.json`, or the legacy `openspec-flow.json`)
declares `"public": true`. Without that declaration it SHALL exit 0 and say on
stderr that nothing was checked. A `public` value that is not a boolean SHALL
exit 2.

#### Scenario: Declared repository
- **WHEN** `openspec-steward.json` holds `"public": true` and a deny-list is found
- **THEN** the check scans the sources it was given

#### Scenario: Not declared
- **WHEN** no configuration file declares `public`
- **THEN** the check exits 0 without reading a deny-list
- **AND** stderr says the repository is not declared public and nothing was checked

#### Scenario: Invalid declaration
- **WHEN** `openspec-steward.json` holds `"public": "yes"` or `"public": null`
- **THEN** the check exits 2 naming the file and the key

#### Scenario: Run from a subdirectory
- **WHEN** the check runs without `--root` from a subdirectory of a repository declared public
- **THEN** it reads the declaration at the repository's top level, not in the subdirectory

#### Scenario: No repository root
- **WHEN** the check runs without `--root` outside a git repository, or with a `--root` that does not exist
- **THEN** it exits 2

### Requirement: The deny-list lives outside the tree
The deny-list SHALL be read from `--deny <file>`, else the file named by
`OPENSPEC_STEWARD_DENY`, else `$XDG_CONFIG_HOME/openspec-steward/deny`, else
`~/.config/openspec-steward/deny`. It holds one case-insensitive regular
expression per line; blank lines and lines starting with `#` are ignored.

#### Scenario: List inside the repository
- **WHEN** the deny-list resolves to a path inside the repository root
- **THEN** the check exits 2 without scanning
- **AND** says the list must live outside the tree

#### Scenario: No list found
- **WHEN** the repository is declared public and no deny-list exists at any location
- **THEN** the check exits 2 naming the path it looked for and where that path came from

#### Scenario: List with no patterns
- **WHEN** the deny-list holds only comments and blank lines
- **THEN** the check exits 2

#### Scenario: Invalid pattern
- **WHEN** a deny-list line is not a valid regular expression
- **THEN** the check exits 2 naming that line number

### Requirement: Each hit is named and refuses
The check SHALL compare every line of every source with every pattern, print
each hit as its source, line number and pattern, and exit 1 when there is at
least one hit. With no hit it SHALL exit 0.

#### Scenario: Hit on stdin
- **WHEN** text piped with `--stdin` holds a line matching a pattern on line 3
- **THEN** the check exits 1
- **AND** prints `stdin:3` with that pattern

#### Scenario: Clean text
- **WHEN** no line of any source matches any pattern
- **THEN** the check exits 0

#### Scenario: Pattern covers a shape
- **WHEN** the deny-list holds `[a-z0-9-]+\.corp\.example` and a line names `db-1.corp.example`
- **THEN** that line is a hit

### Requirement: Three kinds of source
The check SHALL scan text on stdin (`--stdin`), the files under a path
(`--path <file-or-dir>`, repeatable, directories walked recursively), and the
messages of the commits in `<base>..HEAD` (`--log <base>`). Given no source it
SHALL exit 2.

#### Scenario: Change folder
- **WHEN** `--path openspec/changes/<name>` is given and `design.md` matches on line 12
- **THEN** the hit names `openspec/changes/<name>/design.md:12`

#### Scenario: Commit messages
- **WHEN** `--log origin/master` is given and a commit message on the branch matches on its second line
- **THEN** the hit names the commit by its short SHA and line 2

#### Scenario: No source
- **WHEN** none of `--stdin`, `--path` or `--log` is given
- **THEN** the check exits 2 with its usage

#### Scenario: Unreadable file
- **WHEN** a file under `--path` cannot be read, such as a dangling symlink
- **THEN** the check exits 2 naming it, never 1 with no hit

#### Scenario: Binary file
- **WHEN** a file under `--path` holds a NUL byte
- **THEN** it is skipped and named on stderr

### Requirement: The flow runs the check before publishing
In a repository declared public, the `openspec-change-flow` skill and
`/archive-on-green` SHALL run `openspec-check-public` before `gh pr create` or
`gh pr edit` on the title and body, before each push on the branch's commit messages and
the change folder, before the archive commit on the archived folder, and on the
message a squash merge composes. A hit SHALL stop that step until the text is
reworded.

#### Scenario: Archive commit
- **WHEN** `/archive-on-green` has archived a change in a repository declared public
- **THEN** it runs the check over the archived change folder before committing
- **AND** a hit stops the commit

#### Scenario: Pull request body
- **WHEN** the agent is about to run `gh pr create` in a repository declared public
- **THEN** it pipes the title and the body through the check first
- **AND** publishes it only on exit 0

### Requirement: The agent reads for what a deny-list cannot know
The skill SHALL list what no pattern can catch and the agent must read for
before publishing: other agent sessions, local paths, time zones and personal
names.

#### Scenario: Skill lists the blind spots
- **WHEN** the `openspec-change-flow` skill is read
- **THEN** it names other sessions, local paths, time zones and personal names as things to read for
