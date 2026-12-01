---
slug: derive-required-checks
title: Judge green against the base branch's required checks
created: 2026-12-01
source: findings from a long run of the flow (0.10.0) in a consumer repository
---

## Why

`/verify-green` says green means every **required** check reads `success`. Its
command lists every check run on the SHA and never says which ones are
required. When a workflow adds a check, or a check reads `skipped` for a reason
unrelated to the change, the reader decides by hand. In one run a sign-off
check read `skipped` on some events, and each time the result was ambiguous.

The archive-head exception in `/verify-green` is one hand-written answer to the
same question. `mergeStateStatus: CLEAN`, which `/verify-green` also asks for,
reflects GitHub's own view of the required checks. But it names no check, and
`BLOCKED` can also mean a missing review, so it does not say which check is
outstanding.

## What

- Read the base branch's required checks: rulesets through
  `gh api repos/<owner>/<repo>/rules/branches/<base>` (rules of type
  `required_status_checks`), and classic branch protection through
  `repos/<owner>/<repo>/branches/<base>/protection/required_status_checks`
  when it is readable.
- Green: every required name is present on the SHA and reads `success`, or
  `skipped` under the archive-head rule. A required name absent from the SHA is
  outstanding. That is the unexpanded matrix name `docs/archive-head.md`
  describes.
- Checks that are not required are listed apart. A failure among them is
  reported, never hidden.
- When no required checks can be read, keep today's rule (every check must
  pass) and say which rule was applied.
- It goes into the script from `add-ci-wait-script` if that lands first.
  Otherwise it goes into the `/verify-green` and `/archive-on-green` prose and
  `docs/archive-head.md`.
- `CHANGELOG.md`: a line under Changed.

## Open questions

- The classic protection endpoint needs admin rights. The rulesets endpoint
  needs read access. Is a partial read worse than none, when it silently misses
  a classic-only rule?
- Should a failing check that is not required still block the archive? Today it
  does. Loosening that lets a flaky optional job stop blocking, which is a
  behaviour change for consumers.
- A repository with no required checks keeps the every-check rule, so the
  ambiguity stays there. Is that acceptable?
- A required check can be bound to one app (`integration_id`). Should the
  comparison match the app as well as the name?
