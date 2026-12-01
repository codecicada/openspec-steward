# Design

## Context

`/verify-green`, `/archive-on-green` and `openspec-change-flow` each print one
`gh api .../commits/<SHA>/check-runs` listing and ask the reader to judge it.
Waiting is left to the reader, and "required" is never resolved to names. This
change folds two deferred plans into one: `todo/add-ci-wait-script.md` (the
wait) and `todo/derive-required-checks.md` (the rule the wait judges by). The
second plan said it goes into the script if the script lands first; here they
land together.

## Decision

1. **Seam.** A fourth bin beside `openspec-archive-head`, shaped the same way:
   `scripts/ci-wait/index.mjs` owns the `gh` subprocess, the clock and the
   exit code; `scripts/ci-wait/lib/` is pure. `lib/required.mjs` turns the two
   protection responses into required names (scenarios "Required checks all
   pass", "Classic protection unreadable"); `lib/poll.mjs` normalises one
   poll's check runs and statuses and decides wait, finish or stop from it
   (the "waits", "stops" and "times out" requirements); `lib/judge.mjs` gives
   the verdict and the printed lines (the "required checks" and "listed apart"
   requirements). No dependency, no config key, no migration. The commands
   call it as `node "${CLAUDE_PLUGIN_ROOT}/scripts/ci-wait/index.mjs" <n>`, as
   `/init` calls its bin.
2. **`gh` only.** The shell runs `gh pr view` and `gh api`, so auth, host and
   enterprise URLs are `gh`'s. `openspec-archive-head` uses `fetch` because it
   runs in CI with `GITHUB_TOKEN`; this bin runs where an agent runs, which is
   where `gh` is logged in.
3. **Exit codes.** 0 green, 1 not green, 2 usage, 3 head moved, 4 timeout,
   5 could not read, 6 green but for `skipped` checks. Each outcome a caller
   acts on differently gets its own code; 0 never means anything but green.
4. **Output.** Progress goes to stderr, the result to stdout: a `pinned:` line,
   a `rule:` line naming the rule and each source read, a `required:` section
   and a `not required:` section of `conclusion<TAB>name` lines sorted, then
   `missing<TAB>name` for outstanding required names, then a `verdict:` line.
   Under the every-check rule there is one `checks:` section.
5. **Duplicates.** Two checks of one name on one SHA (a re-run, a second
   workflow) are judged by the worst conclusion among them. That fails closed.

Open questions from the two plans, answered:

6. **Wait and print, or a verdict too?** A verdict on the required rule, but
   never on the archive-head rule: a `skipped` required check exits 6 and is
   re-derived by the reader, by hand, as `/verify-green` says. A script that
   re-derived it would be a script trusted to waive a test job, which is the
   trust the rule exists to withhold.
7. **Check runs only, or commit statuses too?** Both. A ruleset's required
   context matches either kind, so a required check reported as a status would
   otherwise read as outstanding forever. Status `pending` waits; `error` and
   `failure` are failures.
8. **How does it know every check registered?** Required names first: it keeps
   waiting while one is absent. Then a settle window (default 30 s): it
   finishes only after the set of check names and their states has held still
   that long with nothing pending, which covers a job behind `needs:`. A
   required name still absent after the window is outstanding, not waited for
   forever: the unexpanded matrix name in `docs/archive-head.md` never
   arrives.
9. **Interval, timeout, rate limit.** Poll every 15 s; time out after 30 min;
   both and the settle window are flags. On a rate-limit refusal the interval
   doubles, capped at 5 min, and returns to the base after a good poll. Three
   other read failures in a row end the wait with exit 5.
10. **A partial read of the required checks?** Rulesets need read access;
    classic protection needs admin and otherwise answers 403 or 404. Use what
    is readable, and print each source as read, `none` (404 "Branch not
    protected") or `unreadable (<error>)`, so a partial read is never silent.
    After a partial read, the checks that are not required are held to
    `success` too: one of them may be a check the unread source requires. Both
    commands keep `mergeStateStatus: CLEAN` as the backstop, since it is
    GitHub's whole view, and it is the only one that sees a classic-only name
    that never registered.
11. **Does a failing optional check still block?** Yes. A failure anywhere
    stays not green, as today. Only `skipped` and `neutral` on a check that is
    not required stop blocking, which was the ambiguous case the plan came
    from.
12. **No required checks: keep the every-check rule?** Yes, and print that it
    applied. The ambiguity stays in such a repository, but no worse than today,
    and the `rule:` line makes it visible.
13. **Match the app as well as the name?** Yes, for check runs: a rule's
    `integration_id` (or classic `app_id`) must equal the run's `app.id`, as
    GitHub itself requires. A name bound to two apps needs both. A status
    carries no app (`appId: null`), so it cannot satisfy a bound rule.

## Consequences

- The commands stop carrying a raw `gh api` listing; a consumer gets the wait
  through the plugin, or as `openspec-wait-ci` from the npm package.
- An optional check reading `skipped` or `neutral` no longer needs a hand
  judgement. That is the one loosening, and it goes in the changelog under
  Changed.
- The tests need no network: the core is fed canned poll results and a clock.
  The smoke test runs the installed bin against a stub `gh` on `PATH`.

## Risks

- **Every-check rule, slow queue.** With no required name readable, the settle
  window is the only guard against finishing before a slow job registers. A
  check that appears more than `--settle` seconds after the set stilled is
  missed. Mitigation: the `rule:` line says the fallback applied, `--settle`
  lengthens the window, and `/verify-green` still compares names with the
  previous head on an archive head.
- **Rules pagination.** The rules endpoint pages at 30 by default and counts
  rules of every type; the shell reads every page, 100 at a time.

## Alternatives

- **Re-derive the archive-head rule in the bin (`--previous <sha>`).**
  Rejected per decision 6.
- **Wait for the required names only, never settle.** Rejected: a repository
  with no readable required checks would finish between two `needs:` jobs.
- **`gh pr checks --json`.** Rejected: it answers for the pull request, not a
  pinned SHA, which is the race this bin exists to close.
- **`fetch` with a token, as `openspec-archive-head` does.** Rejected per
  decision 2.
- **Fold the plan into the command prose only.** Rejected: the second plan
  preferred the script when it exists, and prose is where the hand loops came
  from.
