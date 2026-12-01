---
slug: add-ci-wait-script
title: Wait for CI on a pinned head, then list the checks by name
created: 2026-12-01
source: findings from a long run of the flow (0.10.0) in a consumer repository
---

## Why

`/verify-green`, `/archive-on-green` and `openspec-change-flow` say not to trust
`gh pr checks --watch`'s exit code. They say to read the check runs by name
against a pinned head SHA. They offer nothing to wait with. In one long run the
agent built its own wait for every cycle: a watch, then a re-list, then `sleep`
loops. Each loop solves again the race the docs describe: a first poll that
answers about the old head. A loop written by hand is where a stale pass gets
through.

## What

- A bin that takes a pull request number, resolves its head SHA once and pins
  it. It polls `gh api repos/<owner>/<repo>/commits/<SHA>/check-runs` until at
  least one run exists for that SHA and none reads `queued` or `in_progress`.
  Then it prints `conclusion<TAB>name`, sorted, as `/verify-green` does today.
- If the pull request's head moves during the wait, it stops and names both
  SHAs. That is the case where `--watch` reports a false green.
- It times out with an exit code of its own, distinct from "done".
- It uses `gh` only, so the package keeps no dependencies. The shell does the
  calls. A pure core decides from one poll's runs whether to wait, finish or
  stop, so the tests need no network.
- `/verify-green`, `/archive-on-green` and the skill wait with it, then judge
  the printed list by name.
- `CHANGELOG.md`: a line under Added.

## Open questions

- Does it only wait and print, or also give the verdict? A verdict must carry
  the archive-head rule, which `/verify-green` asks the reader to re-derive
  rather than trust a job. A script that re-derives it is still a script being
  trusted.
- Check runs only, or commit statuses too
  (`repos/<owner>/<repo>/commits/<SHA>/status`)? Some integrations report as
  statuses, which the `check-runs` call omits. That gap is in `/verify-green`
  today as well.
- How does it know every expected check has registered? A job behind `needs:`
  registers late, so "nothing in progress" can be true for a moment between
  jobs. `derive-required-checks` would give a list of names to wait for.
- Default poll interval and timeout, and backing off on a rate limit.
