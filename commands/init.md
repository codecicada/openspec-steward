---
name: init
description: Set up this repository for the openspec-steward flow — add the steward artifact rules to openspec/config.yaml and a flow summary to the root AGENTS.md, then offer to reconcile config rules that add gates the flow removes.
---

Run the init bin against the repository root, and report what it printed and
its exit status:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/init/index.mjs" --root "$(git rev-parse --show-toplevel)"
```

If the command still reads `${CLAUDE_PLUGIN_ROOT}` literally, the variable was
not substituted: say so and stop, rather than guessing the plugin's path.

- **Exit 0** — each file is either `updated` or `already set up`. Name which.
  Nothing is committed: the user decides that.
- **Exit 1** — init refused and wrote nothing. Show its message as printed.
  When it prints a `rules:` block, the repository has rules of its own that
  lack those steward items; adding them under their keys, next to its own
  rules, lets a rerun pass. Do not add them yourself: which
  rules the repository keeps is the user's call.

The rules themselves live in `openspec/config.yaml`; the `AGENTS.md` section
only points at them.

## Reconcile gates the flow removes

After an exit 0, read `rules` and `context` in `openspec/config.yaml` (and in
`openspec/config.yml`, if that is the file the repository uses). List every
entry that adds a user gate the steward flow removes:

- approval before a commit, or "stop and ask the user to review before
  committing";
- approval before opening or pushing a pull request;
- approval before archiving, or "do not run `openspec archive` until the user
  confirms";
- a stop to ask the user after each task group.

For each entry, show the user the exact text, where it sits (file and key), and
a proposed rewrite or removal consistent with the flow: merge on an explicit
request stays the only human gate, and archive runs on verified green
(`/archive-on-green`). Keep whatever else the entry says; when the gate is the
whole entry, propose removing it.

Apply each change only on the user's yes to that entry, editing that entry and
nothing else: leave unrelated rules, comments and ordering as they are. A
declined entry stays, and still binds: the repository's own approval rules
bind, as the `AGENTS.md` section says. Report what changed and what was kept.
Nothing is committed.

This step is idempotent: once no entry adds such a gate, a rerun shows no
proposal and changes nothing. When there is none, say so in one line.
