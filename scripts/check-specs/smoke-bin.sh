#!/bin/sh
# Smoke-tests the published bins, `openspec-check-specs` above all, the way a
# consumer gets them: packed, installed into a fresh project, and invoked
# through the symlink npm puts in `node_modules/.bin`.
#
# Why this exists, and why the unit tests do not cover it: until commit
# e1567a4 the bin's entry guard compared `process.argv[1]` with
# `import.meta.url` directly. Through the npm symlink those two are different
# paths, so `main` never ran — the module loaded, printed nothing, and exited
# 0. Every unit test stayed green, because each one imports a `lib/` module
# directly and never goes near the entry point. A CI job that only called the
# bin and checked its exit code would have been green forever while checking
# nothing at all.
#
# Watched failing before being trusted: reintroducing the pre-e1567a4 guard in
# an installed copy makes observations A and C below both report exit 0 with no
# output, which is what this script now refuses to accept.
#
# The thirteen observations, in the order they run (L makes two):
#
#   A  --help exits 0 AND prints its usage      the bin's main() ran at all
#   B  no openspec CLI  -> exit 1 naming strict  a tool that never ran is not a pass
#   C  seeded fault     -> exit 1 naming it      the checker has teeth
#   D  fault repaired   -> exit 0                and does not fire on everything
#   E  legacy config    -> exit 0, note on stderr  a deprecation is not a finding
#   F  init on fresh config -> exit 0, rules: written  the init bin runs through its symlink too
#   G  archive-head push -> skip=false, exit 0  the archive-head bin runs through its symlink too
#   H  undeclared task  -> exit 1 naming tdd    and an archived one is ignored
#   I  undeclared seam  -> exit 1 naming seam   and an archived design is ignored
#   J  open change failing strict -> exit 1 naming strict and the change
#   K  wait-ci on a stub gh -> both sections, green; stale --sha -> exit 3  so does the wait-ci bin
#   L  snapshot, archive, verify -> exit 0       the archive-snapshot bin runs through its symlink,
#      edited untouched spec, empty snapshot -> exit 1   and its verify has teeth
#   M  public text hit  -> exit 1 naming stdin:1; clean -> exit 0  so does the public text check
#
# C and D are the same fixture, one scenario apart. A guard that fires on
# everything is as useless as one that fires on nothing, so both directions of
# the boundary are probed.
#
# Run it from anywhere: sh scripts/check-specs/smoke-bin.sh
set -eu

# `npm run test:bin` exports the caller's npm config into this shell as
# npm_config_* variables, and the nested `npm install` calls below read them
# back as command-line flags. npm 11 refuses `--allow-scripts` on a
# project-scoped install with EALLOWSCRIPTS, so an `allow-scripts` entry in the
# caller's ~/.npmrc failed the install here although running this script with
# plain `sh` passed. Dropping the inherited variable lets those installs read
# the same setting from ~/.npmrc, where npm accepts it.
unset npm_config_allow_scripts NPM_CONFIG_ALLOW_SCRIPTS

# Pinned, not floating. This is the only network dependency in the whole
# repository and an upstream release must not be able to redden a build that
# changed nothing here. Note the scope: the unscoped `openspec` on npm is an
# unrelated package whose only published version is 0.0.0.
#
# This is the OpenSpec *floor*: the oldest CLI steward supports, held below the
# current version on purpose. Moving it is in docs/maintaining.md.
OPENSPEC_VERSION='@fission-ai/openspec@1.13.2'

REPO=$(cd "$(dirname "$0")/../.." && pwd)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT INT TERM

BIN="$WORK/consumer/node_modules/.bin/openspec-check-specs"
FAILURES=0

# Reports an observation and remembers a miss rather than exiting, so one run
# tells you everything that is wrong instead of only the first thing.
observe() {
  if [ "$1" = 'ok' ]; then
    printf 'ok   %s\n' "$2"
  else
    printf 'FAIL %s\n' "$2" >&2
    FAILURES=$((FAILURES + 1))
  fi
}

# --- pack and install exactly what a consumer would receive -----------------

printf '\n# packing %s\n' "$REPO"
(cd "$REPO" && npm pack --silent --pack-destination "$WORK" >/dev/null)

# Found on disk rather than read from npm's stdout, which has carried a notice
# block, a bare filename and (under --silent) nothing at all across versions.
TARBALL=$(ls "$WORK"/*.tgz 2>/dev/null | head -n 1)
if [ -z "$TARBALL" ]; then
  printf 'FAIL %s\n' 'npm pack produced no tarball' >&2
  exit 1
fi

mkdir -p "$WORK/consumer"
cat >"$WORK/consumer/package.json" <<'JSON'
{
  "name": "openspec-steward-smoke-consumer",
  "version": "1.0.0",
  "private": true,
  "type": "module"
}
JSON

# Both installs log at `error`, not `--silent`: `--silent` also drops npm's
# error output, so a failed install ended the run with exit 1 and nothing after
# the "# installing" line to say why. npm writes its errors to stderr, which
# stays visible; stdout only carries the "added N packages" summary, which is
# dropped to keep a passing run as quiet as before.
printf '# installing the tarball into a fresh consumer\n'
(cd "$WORK/consumer" && npm install --loglevel=error --no-audit --no-fund "$TARBALL" >/dev/null)

if [ ! -L "$BIN" ]; then
  # Not a symlink means npm changed how it installs a bin, and this script is
  # no longer testing the thing it was written to test. Say so rather than
  # passing.
  printf 'FAIL %s\n' "expected $BIN to be a symlink; npm's bin layout changed and this script no longer exercises the symlink path" >&2
  exit 1
fi
printf '# bin installed as a symlink -> %s\n\n' "$(readlink "$BIN")"

# --- the fixture ------------------------------------------------------------
#
# A live spec carrying two scenarios, and an unarchived MODIFIED delta. The
# delta starts out carrying only one of them, which is the seeded fault.
#
# The Purpose section is deliberately over 50 characters: openspec's own strict
# validation warns below that, and observation D needs a fixture that genuinely
# passes all six checks rather than one that passes five.

mkdir -p "$WORK/consumer/openspec/specs/web-dashboard"
mkdir -p "$WORK/consumer/openspec/changes/2026-01-01-smoke/specs/web-dashboard"

cat >"$WORK/consumer/openspec/specs/web-dashboard/spec.md" <<'MD'
# web-dashboard Specification

## Purpose

The dashboard surface a signed-in owner uses to inspect and revoke their own
active sessions.

## Requirements

### Requirement: Sessions are revocable

The detail page SHALL let the owner revoke a session.

#### Scenario: Editing a setting

- **WHEN** the owner edits a setting
- **THEN** the change is persisted

#### Scenario: Fixed bindings are not offered as inputs

- **WHEN** a binding is fixed
- **THEN** it is rendered read-only
MD

DELTA="$WORK/consumer/openspec/changes/2026-01-01-smoke/specs/web-dashboard/spec.md"

# The seeded fault: "Fixed bindings are not offered as inputs" is missing, and
# no drops-scenario marker excuses it.
cat >"$DELTA" <<'MD'
## MODIFIED Requirements

### Requirement: Sessions are revocable

Reworded prose: the owner SHALL be able to revoke a session.

#### Scenario: Editing a setting

- **WHEN** the owner edits a setting
- **THEN** the change is persisted
MD

# Runs the bin, capturing output and status without tripping `set -e`.
run_bin() {
  set +e
  OUT=$(cd "$WORK/consumer" && "$BIN" "$@" 2>&1)
  STATUS=$?
  set -e
}

# --- A: the bin runs at all through its symlink ------------------------------
#
# The exit code alone proves nothing here: the silent-symlink bug exited 0 too.
# What distinguishes a working bin from that one is that main() produced
# output.

run_bin --help
if [ "$STATUS" -eq 0 ] && printf '%s' "$OUT" | grep -q 'Usage: check-specs'; then
  observe ok '--help exits 0 and prints its usage through the bin symlink'
else
  observe fail "--help should exit 0 printing its usage; got status $STATUS and output: $OUT"
fi

# --- B: a CLI that never ran is not a passing check --------------------------
#
# `openspec` is not installed in the consumer yet, so the strict check's
# subprocess cannot launch. That must read as a failure naming `strict`, never
# as "validation passed".
#
# Skipped when the CLI turns out to be resolvable anyway, which on a developer
# machine it usually is. The skip test resolves it the same way the code under
# test does — `npx --no-install` — and not with `command -v`: npx also searches
# npm's global prefix, so a global install stays reachable with PATH stripped
# down to node alone. Using `command -v` here made this observation report a
# failure against a checker that was behaving correctly. CI runners have no
# global openspec, so the observation does run where it matters.

if (cd "$WORK/consumer" && npx --no-install openspec --version >/dev/null 2>&1); then
  printf 'skip B: openspec resolves here anyway (npx --no-install finds it), so the CLI is not absent\n'
else
  run_bin --root .
  if [ "$STATUS" -ne 0 ] && printf '%s' "$OUT" | grep -q '^strict:'; then
    observe ok 'a missing openspec CLI fails the strict check loudly'
  else
    observe fail "a missing openspec CLI should fail naming strict; got status $STATUS and output: $OUT"
  fi
fi

printf '# installing %s into the consumer\n' "$OPENSPEC_VERSION"
(cd "$WORK/consumer" && npm install --loglevel=error --no-audit --no-fund "$OPENSPEC_VERSION" >/dev/null)

# --- C: the seeded fault is caught, and named ---------------------------------
#
# A non-zero exit on its own would also be satisfied by a bin that is red for
# every input, so the report has to name the dropped scenario.

run_bin --root .
if [ "$STATUS" -ne 0 ] &&
  printf '%s' "$OUT" | grep -q '^scenarios:' &&
  printf '%s' "$OUT" | grep -q 'Fixed bindings are not offered as inputs'; then
  observe ok 'a dropped scenario fails the run and is named in the report'
else
  observe fail "a dropped scenario should fail naming it; got status $STATUS and output: $OUT"
fi

# --- D: and the repaired fixture passes --------------------------------------

cat >"$DELTA" <<'MD'
## MODIFIED Requirements

### Requirement: Sessions are revocable

Reworded prose: the owner SHALL be able to revoke a session.

#### Scenario: Editing a setting

- **WHEN** the owner edits a setting
- **THEN** the change is persisted

#### Scenario: Fixed bindings are not offered as inputs

- **WHEN** a binding is fixed
- **THEN** it is rendered read-only
MD

run_bin --root .
if [ "$STATUS" -eq 0 ] && printf '%s' "$OUT" | grep -q 'specification checks passed (6)'; then
  observe ok 'restoring the scenario makes all six checks pass'
else
  observe fail "the repaired fixture should exit 0 with all six checks passing; got status $STATUS and output: $OUT"
fi

# --- E: a legacy config file is read with a note, not a finding ---------------
#
# The plugin was renamed, and `openspec-flow.json` is still read when it is the
# only config file. No unit test reaches index.mjs, which is where the note is
# written and kept out of the results, so this is the only place that can see a
# note leak into stdout or redden the exit code. Stderr is captured apart from
# stdout for the same reason.

printf '{ "derivers": {} }\n' >"$WORK/consumer/openspec-flow.json"
set +e
OUT=$(cd "$WORK/consumer" && "$BIN" --root . 2>"$WORK/stderr")
STATUS=$?
set -e
ERR=$(cat "$WORK/stderr")
if [ "$STATUS" -eq 0 ] &&
  printf '%s' "$OUT" | grep -q 'specification checks passed (6)' &&
  ! printf '%s' "$OUT" | grep -q 'deprecated' &&
  printf '%s' "$ERR" | grep -q 'openspec-flow.json is deprecated'; then
  observe ok 'a legacy openspec-flow.json passes with its note on stderr only'
else
  observe fail "a legacy config should exit 0 with the note on stderr only; got status $STATUS, stdout: $OUT, stderr: $ERR"
fi
rm -f "$WORK/consumer/openspec-flow.json"

# --- F: the init bin writes the rules through its own symlink ----------------
#
# `openspec-steward-init` has the same entry guard as the checker, so it can
# fail the same way: load, never run main(), exit 0. The exit code is therefore
# not enough; the rules block has to be in the file afterwards. The fixture is
# what `openspec init` writes: `rules:` only inside a comment.

INIT_BIN="$WORK/consumer/node_modules/.bin/openspec-steward-init"
mkdir -p "$WORK/fresh/openspec"
cat >"$WORK/fresh/openspec/config.yaml" <<'YAML'
schema: spec-driven

# Per-artifact rules (optional)
# Example:
#   rules:
#     proposal:
#       - Keep proposals under 500 words
YAML

set +e
OUT=$("$INIT_BIN" --root "$WORK/fresh" 2>&1)
STATUS=$?
set -e
if [ -L "$INIT_BIN" ] && [ "$STATUS" -eq 0 ] &&
  grep -q '^rules:' "$WORK/fresh/openspec/config.yaml" &&
  grep -q 'openspec-steward:begin' "$WORK/fresh/AGENTS.md"; then
  observe ok 'the init bin writes the rules and the AGENTS.md section through its symlink'
else
  observe fail "init on a fresh config should exit 0 and write rules: and AGENTS.md; got status $STATUS and output: $OUT"
fi

# --- G: the archive-head bin decides through its own symlink -----------------
#
# Same entry guard, same silent failure: a bin that never runs main() prints
# nothing and exits 0. So the observation is the printed decision, not the exit
# code. A push event must decide skip=false and exit 0; a missing flag must exit
# 2. Run from the fresh, non-git directory with no token, so nothing it prints
# can come from the network or this repository's history.

AH_BIN="$WORK/consumer/node_modules/.bin/openspec-archive-head"
set +e
OUT=$(cd "$WORK/fresh" && env -u GH_TOKEN -u GITHUB_TOKEN "$AH_BIN" --event push --before '' --head '' --base origin/master 2>&1)
STATUS=$?
USAGE_OUT=$(cd "$WORK/fresh" && "$AH_BIN" --event push 2>&1)
USAGE_STATUS=$?
set -e
if [ -L "$AH_BIN" ] && [ "$STATUS" -eq 0 ] && printf '%s\n' "$OUT" | grep -qx 'skip=false' &&
  [ "$USAGE_STATUS" -eq 2 ]; then
  observe ok 'the archive-head bin decides skip=false on a push and exits 2 on a missing flag, through its symlink'
else
  observe fail "archive-head bin: push should print skip=false and exit 0 (got $STATUS: $OUT); a missing flag should exit 2 (got $USAGE_STATUS: $USAGE_OUT)"
fi

# --- H: an undeclared task fails tdd, and only in an unarchived change -------
#
# The smoke change has had no tasks.md until now, which is the "change without
# tasks" case D and E already passed. An undeclared task must fail naming
# `tdd` and the task. The same undeclared file under `archive/` must not: once
# the active task is declared, the run is green again with the archived copy
# still undeclared.

TASKS="$WORK/consumer/openspec/changes/2026-01-01-smoke/tasks.md"
ARCHIVED="$WORK/consumer/openspec/changes/archive/2025-12-01-old"
cat >"$TASKS" <<'MD'
# Tasks

- [ ] 1.1 Undeclared task
MD

run_bin --root .
UNDECLARED_STATUS=$STATUS
UNDECLARED_OUT=$OUT

mkdir -p "$ARCHIVED"
cp -f "$TASKS" "$ARCHIVED/tasks.md"
cat >"$TASKS" <<'MD'
# Tasks

- [ ] 1.1 Declared task
  - tdd: no — fixture
MD

run_bin --root .
if [ "$UNDECLARED_STATUS" -ne 0 ] &&
  printf '%s' "$UNDECLARED_OUT" | grep -q '^tdd: .*1\.1 Undeclared task.*no tdd declaration' &&
  [ "$STATUS" -eq 0 ] && printf '%s' "$OUT" | grep -q 'specification checks passed (6)'; then
  observe ok 'an undeclared task fails tdd by name, and an archived one is ignored'
else
  observe fail "undeclared task should fail naming tdd (got $UNDECLARED_STATUS: $UNDECLARED_OUT); declared active task with an undeclared archived one should pass all six (got $STATUS: $OUT)"
fi
rm -f "$TASKS"
rm -rf "$ARCHIVED"

# --- I: a design with no Seam: line fails seam, and only in an unarchived change
#
# Same shape as H. The smoke change has had no design.md until now, which is
# the "change without a design" case every run above already passed.

DESIGN="$WORK/consumer/openspec/changes/2026-01-01-smoke/design.md"
cat >"$DESIGN" <<'MD'
# Design

## Decision

Extend the session store.
MD

run_bin --root .
UNDECLARED_STATUS=$STATUS
UNDECLARED_OUT=$OUT

mkdir -p "$ARCHIVED"
cp -f "$DESIGN" "$ARCHIVED/design.md"
cat >"$DESIGN" <<'MD'
# Design

## Decision

Seam: the session store
MD

run_bin --root .
if [ "$UNDECLARED_STATUS" -ne 0 ] &&
  printf '%s' "$UNDECLARED_OUT" | grep -q '^seam: .*2026-01-01-smoke/design\.md: no seam declaration' &&
  [ "$STATUS" -eq 0 ] && printf '%s' "$OUT" | grep -q 'specification checks passed (6)'; then
  observe ok 'a design without a Seam: line fails seam by name, and an archived one is ignored'
else
  observe fail "undeclared design should fail naming seam (got $UNDECLARED_STATUS: $UNDECLARED_OUT); declared active design with an undeclared archived one should pass all six (got $STATUS: $OUT)"
fi
rm -f "$DESIGN"
rm -rf "$ARCHIVED"

# --- J: strict validates the open change, not only the main specs ------------
#
# Until `strict` passed `--changes`, nothing validated an open change, so a
# delta the CLI rejects passed every gate and failed only after archive. A
# MODIFIED requirement with no SHALL or MUST is the fault here because the
# floor CLI rejects it too; it has no 500-character limit. The live spec is
# valid, so a `strict` finding can only come from the change. An archived copy
# of the same fault is history, and must not be named.

cp -f "$DELTA" "$WORK/delta.good"
sed 's/^Reworded prose: .*$/Reworded prose, with no normative keyword./' \
  "$WORK/delta.good" >"$DELTA"
mkdir -p "$ARCHIVED/specs/web-dashboard"
cp -f "$DELTA" "$ARCHIVED/specs/web-dashboard/spec.md"

run_bin --root .
if [ "$STATUS" -ne 0 ] &&
  printf '%s' "$OUT" | grep -q '^strict: 2026-01-01-smoke: ' &&
  ! printf '%s' "$OUT" | grep -q '2025-12-01-old' &&
  ! printf '%s' "$OUT" | grep -q '^scenarios:'; then
  observe ok 'an open change failing strict validation fails strict, by name; an archived one is ignored'
else
  observe fail "a delta with no SHALL should fail strict naming 2026-01-01-smoke and not the archived 2025-12-01-old; got status $STATUS and output: $OUT"
fi
cp -f "$WORK/delta.good" "$DELTA"
rm -rf "$ARCHIVED"

# --- K: the wait-ci bin waits, lists and judges through its own symlink ------
#
# Same entry guard, same silent failure, so the observation is the printed
# list, not the exit code. A stub `gh` first on PATH answers for one pull
# request: a ruleset requiring `unit`, classic protection absent, and two
# completed check runs on the head. Nothing reaches the network. The required
# and not-required sections must both print, the optional `skipped` check must
# not block, and a stale --sha must stop with exit 3 naming both SHAs.

WAIT_BIN="$WORK/consumer/node_modules/.bin/openspec-wait-ci"
PIN_SHA=$(printf 'a%.0s' $(seq 40))
STALE_SHA=$(printf 'b%.0s' $(seq 40))
mkdir -p "$WORK/fakebin"
cat >"$WORK/fakebin/gh" <<SH
#!/bin/sh
case "\$*" in
  'pr view 7 --json headRefOid,baseRefName,url')
    echo '{"headRefOid":"$PIN_SHA","baseRefName":"master","url":"https://github.com/o/r/pull/7"}' ;;
  'pr view 7 --repo o/r --json headRefOid')
    echo '{"headRefOid":"$PIN_SHA"}' ;;
  'api repos/o/r/rules/branches/master?per_page=100&page=1')
    echo '[{"type":"required_status_checks","parameters":{"required_status_checks":[{"context":"unit","integration_id":1}]}}]' ;;
  'api repos/o/r/branches/master/protection/required_status_checks')
    echo 'gh: Branch not protected (HTTP 404)' >&2; exit 1 ;;
  'api repos/o/r/commits/$PIN_SHA/check-runs?filter=latest&per_page=100&page=1')
    echo '{"total_count":2,"check_runs":[{"name":"unit","status":"completed","conclusion":"success","app":{"id":1}},{"name":"lint","status":"completed","conclusion":"skipped","app":{"id":1}}]}' ;;
  'api repos/o/r/commits/$PIN_SHA/status?per_page=100&page=1')
    echo '{"total_count":0,"statuses":[]}' ;;
  *) echo "stub gh: unexpected call: \$*" >&2; exit 1 ;;
esac
SH
chmod +x "$WORK/fakebin/gh"

set +e
WAIT_OUT=$(cd "$WORK/fresh" && PATH="$WORK/fakebin:$PATH" "$WAIT_BIN" 7 --interval 0 --settle 0 --timeout 10 2>"$WORK/stderr")
WAIT_STATUS=$?
STALE_OUT=$(cd "$WORK/fresh" && PATH="$WORK/fakebin:$PATH" "$WAIT_BIN" 7 --sha "$STALE_SHA" --interval 0 --settle 0 --timeout 10 2>&1)
STALE_STATUS=$?
HELP_OUT=$("$WAIT_BIN" --help 2>&1)
HELP_STATUS=$?
set -e
TAB=$(printf '\t')
if [ -L "$WAIT_BIN" ] && [ "$WAIT_STATUS" -eq 0 ] &&
  printf '%s\n' "$WAIT_OUT" | grep -qx 'rule: required checks (rulesets: 1 name; classic protection: none)' &&
  printf '%s\n' "$WAIT_OUT" | grep -qx 'required:' &&
  printf '%s\n' "$WAIT_OUT" | grep -qx "success${TAB}unit" &&
  printf '%s\n' "$WAIT_OUT" | grep -qx 'not required:' &&
  printf '%s\n' "$WAIT_OUT" | grep -qx "skipped${TAB}lint" &&
  printf '%s\n' "$WAIT_OUT" | grep -qx 'verdict: green' &&
  [ "$STALE_STATUS" -eq 3 ] &&
  printf '%s' "$STALE_OUT" | grep -q "$STALE_SHA" && printf '%s' "$STALE_OUT" | grep -q "$PIN_SHA" &&
  [ "$HELP_STATUS" -eq 0 ] && printf '%s' "$HELP_OUT" | grep -q '^usage: openspec-wait-ci'; then
  observe ok 'the wait-ci bin lists required and optional checks apart, judges green, and stops on a stale SHA, through its symlink'
else
  observe fail "wait-ci bin: expected exit 0 with both sections and verdict: green (got $WAIT_STATUS: $WAIT_OUT; stderr: $(cat "$WORK/stderr")); stale --sha should exit 3 naming both SHAs (got $STALE_STATUS: $STALE_OUT); --help should exit 0 (got $HELP_STATUS)"
fi

# --- L: the archive-snapshot bin snapshots, and verifies an archive ----------
#
# Same entry guard, so the observation is what it printed and what it left on
# disk, never the exit code alone. The real `openspec archive` runs between the
# halves. Then the other direction: an untouched spec edited after a snapshot
# must fail the verify naming it, an empty snapshot must fail, and a snapshot
# path inside the repository must be refused.

SNAP_BIN="$WORK/consumer/node_modules/.bin/openspec-archive-snapshot"
mkdir -p "$WORK/consumer/openspec/specs/other"
cat >"$WORK/consumer/openspec/specs/other/spec.md" <<'MD'
# other Specification

## Purpose

A second capability no delta touches, so the verify has a spec to hold still.

## Requirements

### Requirement: Stays put

The other capability SHALL stay as it is.

#### Scenario: Untouched

- **WHEN** a change archives elsewhere
- **THEN** this file is unchanged
MD

run_snap() {
  set +e
  OUT=$(cd "$WORK/consumer" && "$SNAP_BIN" "$@" 2>&1)
  STATUS=$?
  set -e
}

run_snap --snapshot 2026-01-01-smoke
SNAP_STATUS=$STATUS
SNAP_OUT=$OUT
SNAP_PATH=$(printf '%s\n' "$OUT" | sed -n 's/^snapshot: //p')
SNAP_WRITTEN=no
if [ -n "$SNAP_PATH" ] && [ -s "$SNAP_PATH" ]; then SNAP_WRITTEN=yes; fi
# The bin prints a resolved path, so compare it with the resolved consumer path:
# where the temp directory sits behind a symlink (macOS /var), the raw one
# would never match and this check could not fail.
CONSUMER_REAL=$(cd "$WORK/consumer" && pwd -P)
case "$SNAP_PATH" in "$CONSUMER_REAL"/* | "$WORK/consumer"/*) SNAP_WRITTEN=inside ;; esac

(cd "$WORK/consumer" && npx --no-install openspec archive 2026-01-01-smoke --yes >/dev/null 2>&1) || :
run_snap --verify
if [ -L "$SNAP_BIN" ] && [ "$SNAP_STATUS" -eq 0 ] && [ "$SNAP_WRITTEN" = yes ] &&
  [ "$STATUS" -eq 0 ] && printf '%s' "$OUT" | grep -q '^archive verified: 2026-01-01-smoke' &&
  [ ! -e "$SNAP_PATH" ]; then
  observe ok 'the archive-snapshot bin snapshots outside the tree, verifies a real archive and removes the snapshot'
else
  observe fail "snapshot should exit 0 writing outside the consumer (got $SNAP_STATUS, written: $SNAP_WRITTEN: $SNAP_OUT); verify after the archive should pass and remove it (got $STATUS: $OUT)"
fi
if [ -n "$SNAP_PATH" ]; then rm -f "$SNAP_PATH"; fi

mkdir -p "$WORK/consumer/openspec/changes/smoke-two/specs/web-dashboard"
cat >"$WORK/consumer/openspec/changes/smoke-two/specs/web-dashboard/spec.md" <<'MD'
## ADDED Requirements

### Requirement: Sessions are listed

The dashboard SHALL list the owner's active sessions.

#### Scenario: Listing

- **WHEN** the owner opens the dashboard
- **THEN** each active session is listed
MD
run_snap --snapshot smoke-two --file "$WORK/snap-two.json"
SECOND_STATUS=$STATUS
printf '\nEdited after the snapshot.\n' >>"$WORK/consumer/openspec/specs/other/spec.md"
(cd "$WORK/consumer" && npx --no-install openspec archive smoke-two --yes >/dev/null 2>&1) || :
run_snap --verify --file "$WORK/snap-two.json"
EDITED_STATUS=$STATUS
EDITED_OUT=$OUT

: >"$WORK/empty.json"
run_snap --verify --file "$WORK/empty.json"
EMPTY_STATUS=$STATUS
EMPTY_OUT=$OUT

run_snap --snapshot smoke-two --file "$WORK/consumer/snap.json"
if [ "$SECOND_STATUS" -eq 0 ] &&
  [ "$EDITED_STATUS" -eq 1 ] && printf '%s' "$EDITED_OUT" | grep -q '^verify: openspec/specs/other/spec.md changed' &&
  [ "$EMPTY_STATUS" -eq 1 ] && printf '%s' "$EMPTY_OUT" | grep -q 'snapshot is empty' &&
  [ "$STATUS" -eq 2 ] && [ ! -e "$WORK/consumer/snap.json" ]; then
  observe ok 'the verify names an edited untouched spec, an empty snapshot fails, and a snapshot inside the tree is refused'
else
  observe fail "second snapshot should exit 0 (got $SECOND_STATUS); an edited untouched spec should fail naming it (got $EDITED_STATUS: $EDITED_OUT); an empty snapshot should fail (got $EMPTY_STATUS: $EMPTY_OUT); a snapshot inside the tree should exit 2 (got $STATUS: $OUT)"
fi

# --- M: the public text check names a hit through its own symlink ------------
#
# Same entry guard, same silent failure: a bin that never runs main() exits 0,
# which here reads as "nothing private". So a hit must exit 1 AND print its
# source and line, and clean text must exit 0 AND say it passed. The root is
# declared public, and the deny-list sits outside it, in its own directory.

CP_BIN="$WORK/consumer/node_modules/.bin/openspec-check-public"
mkdir -p "$WORK/public/root" "$WORK/public/lists"
printf '{ "public": true }\n' >"$WORK/public/root/openspec-steward.json"
printf '# generic test pattern\nsmoke-private-[0-9]+\n' >"$WORK/public/lists/deny"
set +e
HIT_OUT=$(cd "$WORK/public/root" &&
  printf 'mentions SMOKE-PRIVATE-42\n' | "$CP_BIN" --stdin --root . --deny "$WORK/public/lists/deny" 2>&1)
HIT_STATUS=$?
OUT=$(cd "$WORK/public/root" &&
  printf 'nothing to hide\n' | "$CP_BIN" --stdin --root . --deny "$WORK/public/lists/deny" 2>&1)
STATUS=$?
set -e
if [ -L "$CP_BIN" ] && [ "$HIT_STATUS" -eq 1 ] &&
  printf '%s\n' "$HIT_OUT" | grep -q '^stdin:1: matches /smoke-private-\[0-9\]+/i$' &&
  [ "$STATUS" -eq 0 ] && printf '%s' "$OUT" | grep -q 'public text check passed'; then
  observe ok 'the public text check names a stdin hit and passes clean text, through its symlink'
else
  observe fail "public text check: a hit should exit 1 naming stdin:1 (got $HIT_STATUS: $HIT_OUT); clean text should exit 0 and pass (got $STATUS: $OUT)"
fi

printf '\n'
if [ "$FAILURES" -ne 0 ]; then
  printf '%s smoke observation(s) failed\n' "$FAILURES" >&2
  exit 1
fi
printf 'bin smoke: every observation held\n'
