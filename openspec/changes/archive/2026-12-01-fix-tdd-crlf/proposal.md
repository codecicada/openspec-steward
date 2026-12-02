# Proposal

- The `tdd` check reads a `tasks.md` with CRLF line endings as it reads LF.
- Today every task in a CRLF file fails with "no tdd declaration".
- One line in `lib/tdd.mjs`; the other parsers already split on `\r?\n`.

## Why

`lib/tdd.mjs` splits `tasks.md` on `\n` only. Each line then keeps a trailing
`\r`, and the `tdd:` and `red:` patterns end in `$`, which `.` cannot reach
past `\r`. A correctly declared task in a CRLF file is reported undeclared, so a
consumer repository checked out with CRLF endings goes red on every open change.

## What Changes

- `scripts/check-specs/lib/tdd.mjs` splits on `/\r?\n/`, as `parse.mjs` and
  `seam.mjs` do.
- A unit test with a CRLF `tasks.md`, and a changelog line.

## Non-goals

- Normalising line endings anywhere else: no other parser is affected.

## Capabilities

### New Capabilities

### Modified Capabilities
- `task-tdd-declaration`: declarations read the same under either line ending.
