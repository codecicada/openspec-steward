---
name: verify-green
description: Confirm every required CI check passed against the pull request's current head SHA, by name, without trusting a watch command's exit code.
---

Report whether the named pull request is genuinely green.

Wait with `openspec-wait-ci`. It pins the head SHA once, polls only the checks
on that SHA, and stops if the head moves. Run it in the background or under a
monitor if a foreground wait is not allowed.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/ci-wait/index.mjs" <n> --sha "$(git rev-parse HEAD)"
gh pr view <n> --json mergeable,mergeStateStatus
```

Pinning local `HEAD` with `--sha` means a pull request whose head is not yet
that commit stops at once with exit 3, rather than being judged on its older
head. Right after a push, GitHub may not have the new head yet: run it again.
Where the npm package is installed instead, `npx openspec-wait-ci <n> --sha ...`
runs the same bin. It prints `pinned: <SHA>`, a `rule:` line, each check as
`conclusion<TAB>name` sorted, and a `verdict:` line. Read the list, by name,
rather than the exit code alone:

| exit | means | do |
|---|---|---|
| 0 | green | confirm `mergeStateStatus` reads `CLEAN` |
| 1 | not green | name the failing and `missing` checks |
| 3 | head moved | it names both SHAs; re-resolve and wait again |
| 4 | timed out | name the checks still awaited |
| 5 | could not read | report the error; nothing was judged |
| 6 | green but for `skipped` | re-derive the archive-head rule below |

Green means: **every** required check reads `success`, against that exact SHA,
and the SHA still matches local `HEAD`. The required names come from the base
branch's rulesets and, when readable, its classic branch protection; the `rule:`
line says which sources were read. A required name absent from the SHA is
outstanding (`missing`). Checks that are not required are listed apart: a
failure among them is still not green, a `skipped` or `neutral` one is, unless
a source could not be read: then every check is held to `success`. When no
required name can be read, every check must read `success`, and the `rule:`
line says so.

One exception, for an archive head in a repository wired with
`openspec-archive-head` (see `docs/archive-head.md`). There, a check reading
`skipped` counts as passing only if you re-derive the rule yourself rather than
trusting the job that decided it. The wait bin never does: it exits 6 and names
the skipped checks. All three of these must hold:

- `archive head` reads `success` on this SHA, and the spec checks job reads
  `success` too.
- The previous head reads `success` on **every** check, by name. That is the
  head you verified before archiving. List its checks against that SHA:

  ```bash
  gh api "repos/<owner>/<repo>/commits/<previous head>/check-runs" \
    -q '.check_runs[] | "\(.conclusion // .status)\t\(.name)"' | sort
  ```

- Every path the push changed is under `openspec/` or `todo/`:

  ```bash
  git diff --name-only <previous head> HEAD
  ```

If any of the three fails, a `skipped` check is not green: name it. Compare by
name against the previous head's names. A name the previous head had and this
head lacks is outstanding, not skipped. That is what a gated matrix job leaves:
one check with its name unexpanded, such as `unit tests (node ${{ matrix.node }})`.
Also confirm `mergeStateStatus` reads `CLEAN`. It is GitHub's own view of every
rule, the ones the bin could not read included, and `BLOCKED` is how a ruleset
says a name is still missing.

Report anything else as not green, naming which checks are outstanding. In
particular:

- `gh pr checks --watch` exits 0 when its head is replaced mid-watch. Its exit
  code is not evidence. Do not write a wait loop by hand either: a first poll
  after a push can answer about the old head. That race is what the bin's pin
  closes.
- `mergeStateStatus: UNSTABLE` means checks are pending. `CLEAN` is the one to
  wait for.
