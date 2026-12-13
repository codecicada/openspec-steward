---
name: archive-on-green
description: Verify CI green against the current head SHA by name, then archive the change and verify the applied delta.
---

Archive the named OpenSpec change, but only on verified green. Take the change
name from the argument, or infer it from `openspec list` if exactly one is
active.

First, invoke `openspec-change-flow` with the Skill tool, unless it is already
loaded in this session. This command leans on it for when archive runs without
asking (verified green is the trigger, not a yes) and for publishing in a public
repository; naming the skill does not load it. Archive runs the CLI
below, not the generic `openspec-archive-change` skill, whose confirmation
prompts do not apply here.

**1. Resolve and pin the head.**

```bash
gh pr view <n> --json headRefOid -q .headRefOid
git rev-parse HEAD
```

They must match. If they differ the head moved — stop and say so rather than
archiving against a commit that is not what CI tested.

**2. Wait, then confirm every required check by name against that SHA.**

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/ci-wait/index.mjs" <n> --sha <SHA>
```

It waits on the pinned SHA until the checks settle, then lists each as
`conclusion<TAB>name`, required and not required apart, with a `verdict:` line.
Do not use `gh pr checks --watch`'s exit code as evidence — it exits 0 when its
head is replaced mid-watch — and do not wait with a loop of your own.

Proceed only on exit 0 (`verdict: green`), read the list by name to confirm it,
and confirm `gh pr view <n> --json mergeStateStatus` reads `CLEAN`: GitHub's own
view of every rule, those the bin could not read included. Exit 1 is not green:
name the failing or `missing` checks. Exit 3 means the head moved: stop and say
so. Exit 4 means it timed out: hold, not proceed.
Exit 6 is an archive head whose tests were skipped: green only if you re-derive
the archive-head rule as `/verify-green` says. The green rule itself, required
checks and the every-check fallback, is `/verify-green`'s.

**3. Snapshot what the archive will change**, so the apply can be verified
rather than trusted:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/archive-snapshot/index.mjs" --snapshot <name> --root "$(git rev-parse --show-toplevel)"
```

It records each requirement the deltas name, with its operation and the
scenario names of the delta and the live spec, and a hash of every file under
`openspec/specs/`. It writes to a temporary file outside the repository and
prints the path. A consumer with the npm package installed can run
`npx openspec-archive-snapshot` instead. If the command still reads
`${CLAUDE_PLUGIN_ROOT}` literally and the package is not installed, say so and
stop. Do not write a snapshot by hand: one that wrote nothing makes the verify
compare nothing.

**4. Archive.**

```bash
openspec archive <name> --yes
```

Then remove the plan the change started from, if there was one:

```bash
git rm -q --ignore-unmatch -- todo/<name>.md
```

It exits 0 whether or not `todo/<name>.md` exists, so a change that never had a
plan needs no special case. Report which it was: plan removed, or no plan.

**5. Verify the apply.**

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/archive-snapshot/index.mjs" --verify --root "$(git rev-parse --show-toplevel)"
```

It exits 1 naming each finding: the change was not archived; an `ADDED` or
`MODIFIED` requirement is not declared exactly once, or lost a scenario name a
drop marker does not excuse; a `REMOVED` requirement or a rename's old name is
still there; or any file the deltas do not touch changed, which covers a
`skip_specs` change. A missing, empty or unreadable snapshot is a finding too,
never a pass. On a pass it deletes the snapshot. Then:

- `openspec validate --specs --strict` passes
- the project's own spec checks pass

**6. Commit with explicit paths.** First, check the text the commit will
publish:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/check-public/index.mjs" \
  --path openspec/changes/archive/<date>-<name> --log origin/<base>
```

If the command still reads `${CLAUDE_PLUGIN_ROOT}` literally, say so and stop.
It exits 0 and checks nothing unless `openspec-steward.json` declares
`"public": true`. Exit 1 names each hit by source, line and pattern: reword
the archived artifacts and run it again, and do not commit until it exits 0.
Any other non-zero exit means it could not run (no deny-list, a list inside the
tree, an invalid pattern, an unreadable file), which is not a pass: report it
and stop. The commit message gets the same check before the push (`--log`
again, or `--stdin` before committing). See "Publishing in a public repository"
in `openspec-change-flow`.

Never `git add` a directory — it sweeps in
unrelated in-flight change folders. The list includes `todo/<name>.md` when step
4 removed it: the plan leaves the base in the same commit as the change it
became.

**7. Stop before merging.** Merge is the human gate; report and wait.
