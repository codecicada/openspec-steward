# Design

## Context

See proposal.md for why. The seam this extends is `selectConfig` in
`scripts/check-specs/lib/config.mjs`, which already chooses between
`openspec-steward.json` and the legacy `openspec-flow.json` and returns the
derivers. It now also returns the raw `public` value, so the legacy fallback
covers the new key for free. The new bin copies the shape of
`openspec-check-specs` and `openspec-archive-head`: an I/O shell in `index.mjs`,
pure functions in `lib/`.

New parts and the scenario each serves:

- `public` key: "Declared repository", "Not declared", "Invalid declaration".
- `scripts/check-public/lib/deny.mjs` (where the list is, what it holds):
  "List inside the repository", "No list found", "List with no patterns",
  "Invalid pattern".
- `scripts/check-public/lib/match.mjs` (hits, commit-log parsing): "Hit on
  stdin", "Clean text", "Pattern covers a shape", "Commit messages".
- `scripts/check-public/index.mjs` (reads, git, exit codes): "Change folder",
  "No source", and the exit code of every scenario above.
- `openspec-check-public` in `package.json` `bin`: the smoke test runs it
  through its symlink, as it does every bin.
- `openspec-steward.json` at this repository's root: "Declared repository",
  here.

The entry guard (`invokedDirectly`) is copied, as `archive-head` copied it from
`check-specs`. Extracting the ten lines would edit two other bins' entry points
that sibling pull requests also touch; it is left for a change of its own.

## Decisions

### D1. The deny-list is outside the tree, found in a fixed order

Decision: `--deny <file>`, else `$OPENSPEC_STEWARD_DENY`, else
`$XDG_CONFIG_HOME/openspec-steward/deny`, else `~/.config/openspec-steward/deny`.
A list that resolves inside the repository root is refused with exit 2.

Consequences: one user-level list serves every repository on the machine; a
repository that needs its own sets the environment variable or the flag. A list
can never be one `git add -f` away from being published.

Alternatives: a gitignored file at the root (lost on a fresh clone, and inside
the tree it protects); the user-level file only (no per-repository override);
a path named in `openspec-steward.json` (the committed path itself can carry a
user name).

### D2. CI does not run the check

Decision: the check is local. Neither this repository's CI nor the docs' default
wiring runs it; the docs say so, and say how a consumer with a secret could
(write the secret to a temporary file outside the checkout, pass `--deny`).

Consequences: the check guards what the agent publishes from its own machine,
which is where the text is written. A push made without the flow is not checked.

Alternatives: a CI job reading the list from a secret. This repository has no
secrets, adding one is a repository-settings decision for the maintainer, and a
job that runs without the secret would have to pass with nothing checked: an
empty green.

### D3. An explicit declaration, not inference

Decision: `"public": true` in `openspec-steward.json` turns the check on. Absent
or `false`, the bin exits 0 and says nothing was checked. Any other value exits 2.

Consequences: the skill runs one command at every publishing point in every
repository and the bin decides; a private repository pays one line on stderr.

Alternatives: run whenever a deny-list is found (a user-level list is a property
of the machine, so it would fire in private repositories too);
`gh repo view --json visibility` (needs the network and a token, and a private
repository about to be made public passes it).

### D4. This repository declares itself public

Decision: add `openspec-steward.json` with `{ "public": true }` at the root.

Consequences: the next flow run here needs a deny-list on the maintainer's
machine; without one the check exits 2 and the flow stops before publishing,
which is the intent. CI is unaffected (D2). `openspec-check-specs` reads the same
file and finds no derivers, as before.

Alternatives: leave it undeclared and keep the rule as prose in `AGENTS.md`,
which is the gap the plan names.

### D5. The flow's own text, not the diff

Decision: the sources are stdin, `--path` and `--log`. The flow scans the PR
body, the commit messages and the change folder. `--path` takes any file, so a
doc the agent wrote can be scanned too, but nothing scans the code diff by
default.

Consequences: code comments and docs rely on the agent's reading, guided by the skill's list of blind spots, unless it
passes them with `--path`.

Alternatives: scan `git diff <base>..HEAD`. Test fixtures and identifiers would
hit patterns written for prose, and a check that fires on code it cannot judge
gets switched off.

### D6. A hit refuses

Decision: any hit exits 1 and the flow step stops until the text is reworded or
the pattern is narrowed in the list. There is no inline override.

Consequences: a false positive costs one rewording, locally. Pushed text costs a
history rewrite or a notification nobody can recall.

Alternatives: warn and continue. The flow never stops to ask, so a warning is
read by nobody. An override marker in the text would itself be published.

### D7. Pattern syntax

Decision: one JavaScript regular expression per line, matched case-insensitively
against each line of a source; `#` comments and blank lines are ignored.

Consequences: one line covers a host suffix or a tracker id shape. A pattern
cannot span two lines.

Alternatives: plain substrings (cannot express a shape); globs (no standard for
text, and no gain over a regular expression).

### D8. Exit codes

Decision: 0 clean or not declared, 1 at least one hit, 2 anything that kept the
check from running (usage, no list, a list in the tree, an empty list, an
invalid pattern or declaration, no repository root, a path that is missing or
unreadable, `git log` failing). Any unexpected error is 2 as well: a crash
would exit 1, which reads as "hits found" with none named. The root defaults to
`git rev-parse --show-toplevel`, not the working directory, so a run from a
subdirectory cannot pass as "not declared".

Consequences: 2 is never a pass. A check that could not run is reported as such,
not as clean.

Alternatives: fold configuration errors into 1, which reads as "private text
found" and sends the agent rewording text that was never the problem.
