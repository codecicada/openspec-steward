import { deepStrictEqual, match, ok, strictEqual } from 'node:assert/strict';
import { test } from 'node:test';

import { buildSnapshot, readSnapshot, verifySnapshot } from './snapshot.mjs';

const ROOT = '/repo';
const CHANGE = 'add-thing';

const LIVE = `# dash Specification

## Purpose
The dashboard a signed-in owner uses to inspect their sessions.

## Requirements

### Requirement: Revocable
The page SHALL let the owner revoke a session.

#### Scenario: Revoke
- **WHEN** the owner revokes
- **THEN** it is gone

#### Scenario: Read-only binding
- **WHEN** a binding is fixed
- **THEN** it is read-only

### Requirement: Listed
The page SHALL list sessions.

#### Scenario: List
- **WHEN** the owner opens it
- **THEN** sessions are listed

### Requirement: Old name
The page SHALL export.

#### Scenario: Export
- **WHEN** the owner exports
- **THEN** a file is written

### Requirement: Obsolete
The page SHALL blink.

#### Scenario: Blink
- **WHEN** idle
- **THEN** it blinks
`;

const DELTA = `<!-- drops-scenario: Revocable :: Read-only binding -->

## RENAMED Requirements

- FROM: \`### Requirement: Old name\`
- TO: \`### Requirement: New name\`

## REMOVED Requirements

### Requirement: Obsolete

**Reason**: nobody wants it

## MODIFIED Requirements

### Requirement: Revocable
The page SHALL let the owner revoke a session, twice.

#### Scenario: Revoke
- **WHEN** the owner revokes
- **THEN** it is gone

#### Scenario: Revoke again
- **WHEN** the owner revokes twice
- **THEN** nothing breaks

## ADDED Requirements

### Requirement: Fresh
The page SHALL greet.

#### Scenario: Greet
- **WHEN** opened
- **THEN** it greets
`;

/** What a faithful `openspec archive` of DELTA onto LIVE writes. */
const APPLIED = `# dash Specification

## Purpose
The dashboard a signed-in owner uses to inspect their sessions.

## Requirements

### Requirement: Revocable
The page SHALL let the owner revoke a session, twice.

#### Scenario: Revoke
- **WHEN** the owner revokes
- **THEN** it is gone

#### Scenario: Revoke again
- **WHEN** the owner revokes twice
- **THEN** nothing breaks

### Requirement: Listed
The page SHALL list sessions.

#### Scenario: List
- **WHEN** the owner opens it
- **THEN** sessions are listed

### Requirement: New name
The page SHALL export.

#### Scenario: Export
- **WHEN** the owner exports
- **THEN** a file is written

### Requirement: Fresh
The page SHALL greet.

#### Scenario: Greet
- **WHEN** opened
- **THEN** it greets
`;

const FILES = {
  'openspec/specs/dash/spec.md': 'aaa',
  'openspec/specs/other/spec.md': 'bbb',
};

const ARCHIVED = { changes: ['archive'], archive: [`2026-12-01-${CHANGE}`] };

function snapshot(overrides = {}) {
  return buildSnapshot({
    change: CHANGE,
    root: ROOT,
    deltas: [{ capability: 'dash', text: DELTA }],
    live: { dash: LIVE },
    files: FILES,
    ...overrides,
  });
}

function verify({ specs = { dash: APPLIED }, files, dirs = ARCHIVED, snap } = {}) {
  return verifySnapshot({
    snapshot: snap ?? snapshot(),
    specs,
    files: files ?? { ...FILES, 'openspec/specs/dash/spec.md': 'ccc' },
    changes: dirs.changes,
    archive: dirs.archive,
  });
}

/** The single finding's `what`, asserting there is exactly one. */
function only(failures) {
  strictEqual(failures.length, 1, JSON.stringify(failures, null, 2));
  return failures[0].what;
}

// --- buildSnapshot -----------------------------------------------------------

test('a snapshot records each capability: live, delta, renames, drops, hashes', () => {
  const s = snapshot();

  strictEqual(s.version, 1);
  strictEqual(s.change, CHANGE);
  strictEqual(s.root, ROOT);
  deepStrictEqual(s.files, FILES);
  strictEqual(s.capabilities.length, 1);

  const [cap] = s.capabilities;
  strictEqual(cap.capability, 'dash');
  deepStrictEqual(cap.live.map((r) => r.name), [
    'Revocable',
    'Listed',
    'Old name',
    'Obsolete',
  ]);
  deepStrictEqual(cap.live[0].scenarios, ['Revoke', 'Read-only binding']);
  deepStrictEqual(cap.requirements, [
    { name: 'Obsolete', operation: 'REMOVED', scenarios: [] },
    { name: 'Revocable', operation: 'MODIFIED', scenarios: ['Revoke', 'Revoke again'] },
    { name: 'Fresh', operation: 'ADDED', scenarios: ['Greet'] },
  ]);
  deepStrictEqual(cap.renames, [{ from: 'Old name', to: 'New name' }]);
  deepStrictEqual(cap.drops, [
    { requirement: 'Revocable', scenario: 'Read-only binding' },
  ]);
});

test('a new capability has live null', () => {
  const s = snapshot({ live: {} });
  strictEqual(s.capabilities[0].live, null);
});

test('a skip_specs change yields no capabilities and every file hash', () => {
  const s = snapshot({ deltas: [] });
  deepStrictEqual(s.capabilities, []);
  deepStrictEqual(s.files, FILES);
});

// --- readSnapshot ------------------------------------------------------------

test('a valid snapshot reads back', () => {
  const s = snapshot();
  deepStrictEqual(readSnapshot(JSON.stringify(s), { root: ROOT }), { snapshot: s });
});

for (const [label, text, pattern] of [
  ['missing', null, /missing/],
  ['empty', '', /empty/],
  ['whitespace', '  \n', /empty/],
  ['not JSON', '{nope', /not valid JSON/],
  ['an array', '[]', /malformed/],
  ['a wrong version', JSON.stringify({ ...snapshot(), version: 2 }), /malformed/],
  ['no change', JSON.stringify({ ...snapshot(), change: '' }), /malformed/],
  ['no capabilities', JSON.stringify({ ...snapshot(), capabilities: undefined }), /malformed/],
  ['no files', JSON.stringify({ ...snapshot(), files: null }), /malformed/],
  ['no archived list', JSON.stringify({ ...snapshot(), archived: undefined }), /malformed/],
  ['a bad capability', JSON.stringify({ ...snapshot(), capabilities: [{}] }), /malformed/],
  ['another root', JSON.stringify({ ...snapshot(), root: '/elsewhere' }), /another repository/],
]) {
  test(`a snapshot that is ${label} is one finding, never a snapshot`, () => {
    const result = readSnapshot(text, { root: ROOT });
    strictEqual(result.snapshot, undefined);
    ok(result.failure, 'expected a finding');
    match(result.failure.what, pattern);
  });
}

// --- verifySnapshot: the archive ran ----------------------------------------

test('a faithful apply passes', () => {
  deepStrictEqual(verify(), []);
});

test('a change still active was not archived', () => {
  match(
    only(verify({ dirs: { changes: [CHANGE, 'archive'], archive: [] } })),
    /add-thing.*still active/,
  );
});

test('no archive directory for the change is a finding', () => {
  match(
    only(verify({ dirs: { changes: ['archive'], archive: ['2026-12-01-other', '2026-12-01-not-add-thing'] } })),
    /no openspec\/changes\/archive\/<date>-add-thing/,
  );
});

test('a change whose name carries a date is archived under that name', () => {
  const s = snapshot({ change: '2026-01-01-dated' });
  deepStrictEqual(verify({ snap: s, dirs: { changes: ['archive'], archive: ['2026-01-01-dated'] } }), []);
  deepStrictEqual(
    verify({ snap: s, dirs: { changes: ['archive'], archive: ['2026-12-01-2026-01-01-dated'] } }),
    [],
  );
  match(
    only(verify({ dirs: { changes: ['archive'], archive: ['add-thing'] } })),
    /no openspec\/changes\/archive\/<date>-add-thing/,
  );
});

test('an archive directory that predates the snapshot is not this archive', () => {
  const s = snapshot({ archived: [`2026-03-01-${CHANGE}`] });
  match(
    only(verify({ snap: s, dirs: { changes: ['archive'], archive: [`2026-03-01-${CHANGE}`] } })),
    /not there at the snapshot/,
  );
  deepStrictEqual(
    verify({ snap: s, dirs: { changes: ['archive'], archive: [`2026-03-01-${CHANGE}`, `2026-12-01-${CHANGE}`] } }),
    [],
  );
});

test('a requirement already doubled before the archive is not blamed on it', () => {
  const twice = (text) => `${text}
### Requirement: Listed
The page SHALL list sessions again.

#### Scenario: List again
- **WHEN** the owner opens it twice
- **THEN** sessions are listed twice
`;
  const s = snapshot({ live: { dash: twice(LIVE) } });
  deepStrictEqual(verify({ snap: s, specs: { dash: twice(APPLIED) } }), []);
  match(
    only(verify({ snap: s, specs: { dash: APPLIED } })),
    /"Listed", which the delta does not name, is declared 1 times .*, 2 before the archive/,
  );
});

// --- verifySnapshot: each named requirement ---------------------------------

test('an ADDED requirement declared twice is named with its count', () => {
  const doubled = `${APPLIED}
### Requirement: Fresh
The page SHALL greet.

#### Scenario: Greet
- **WHEN** opened
- **THEN** it greets
`;
  match(only(verify({ specs: { dash: doubled } })), /dash: ADDED requirement "Fresh" is declared 2 times/);
});

test('an ADDED requirement never written is declared 0 times', () => {
  const missing = APPLIED.replace(/### Requirement: Fresh[\s\S]*$/, '');
  match(only(verify({ specs: { dash: missing } })), /"Fresh" is declared 0 times/);
});

test('a MODIFIED requirement that lost a live scenario names it', () => {
  const s = snapshot({ deltas: [{ capability: 'dash', text: DELTA.replace(/^<!--.*-->$/m, '') }] });
  match(only(verify({ snap: s })), /dash: MODIFIED requirement "Revocable" lacks scenario\(s\) "Read-only binding"/);
});

test('the same loss under a drop marker passes', () => {
  deepStrictEqual(verify(), []);
});

test('a MODIFIED requirement that lost a delta scenario names it', () => {
  const lost = APPLIED.replace(/#### Scenario: Revoke again[\s\S]*?nothing breaks\n/, '');
  match(only(verify({ specs: { dash: lost } })), /"Revocable" lacks scenario\(s\) "Revoke again"/);
});

test('a REMOVED requirement still declared is named', () => {
  const kept = `${APPLIED}
### Requirement: Obsolete
The page SHALL blink.

#### Scenario: Blink
- **WHEN** idle
- **THEN** it blinks
`;
  match(only(verify({ specs: { dash: kept } })), /dash: REMOVED requirement "Obsolete" is still declared/);
});

test('a bullet-form REMOVED requirement still declared is named', () => {
  const s = snapshot({
    deltas: [{ capability: 'dash', text: '## REMOVED Requirements\n\n- `### Requirement: Listed`\n' }],
  });
  const failures = verify({ snap: s, specs: { dash: LIVE } });
  ok(failures.some((f) => /REMOVED requirement "Listed" is still declared/.test(f.what)));
});

test('a rename whose old name is still declared is named', () => {
  const unrenamed = APPLIED.replace('### Requirement: New name', '### Requirement: Old name');
  const failures = verify({ specs: { dash: unrenamed } });
  ok(failures.some((f) => /RENAMED "Old name" -> "New name": "Old name" is still declared/.test(f.what)), JSON.stringify(failures));
  ok(failures.some((f) => /RENAMED "Old name" -> "New name": "New name" is declared 0 times/.test(f.what)), JSON.stringify(failures));
});

test('a renamed requirement keeps the scenarios of its old name', () => {
  const lost = APPLIED.replace(/#### Scenario: Export[\s\S]*?file is written\n/, '');
  match(only(verify({ specs: { dash: lost } })), /RENAMED "Old name" -> "New name" lacks scenario\(s\) "Export"/);
});

test('a renamed and MODIFIED requirement is held to the old name\'s live scenarios', () => {
  const delta = `<!-- drops-scenario: Old name :: Export -->

## RENAMED Requirements

- FROM: \`### Requirement: Old name\`
- TO: \`### Requirement: New name\`

## MODIFIED Requirements

### Requirement: New name
The page SHALL export as CSV.

#### Scenario: CSV
- **WHEN** the owner exports
- **THEN** a CSV is written
`;
  const applied = LIVE.replace(
    /### Requirement: Old name[\s\S]*?file is written\n/,
    '### Requirement: New name\nThe page SHALL export as CSV.\n\n#### Scenario: CSV\n- **WHEN** the owner exports\n- **THEN** a CSV is written\n',
  );
  const marked = snapshot({ deltas: [{ capability: 'dash', text: delta }] });
  deepStrictEqual(verify({ snap: marked, specs: { dash: applied } }), []);

  const unmarked = snapshot({
    deltas: [{ capability: 'dash', text: delta.replace(/^<!--.*-->$/m, '') }],
  });
  match(
    only(verify({ snap: unmarked, specs: { dash: applied } })),
    /MODIFIED requirement "New name" lacks scenario\(s\) "Export"/,
  );
});

// --- verifySnapshot: what the delta does not name ---------------------------

test('a requirement the delta does not name, lost, is named', () => {
  const lost = APPLIED.replace(/### Requirement: Listed[\s\S]*?sessions are listed\n/, '');
  match(only(verify({ specs: { dash: lost } })), /dash: requirement "Listed", which the delta does not name, is declared 0 times/);
});

test('a requirement the delta does not name that lost a scenario is named', () => {
  const lost = APPLIED.replace(/#### Scenario: List\n[\s\S]*?sessions are listed\n/, '');
  match(only(verify({ specs: { dash: lost } })), /"Listed", which the delta does not name, lacks scenario\(s\) "List"/);
});

test('a touched capability whose spec.md is gone is a finding per requirement', () => {
  const failures = verify({ specs: { dash: null } });
  ok(failures.length > 0);
  ok(failures.some((f) => /dash: ADDED requirement "Fresh" is declared 0 times/.test(f.what)));
});

test('an untouched spec that changed is named', () => {
  match(
    only(verify({ files: { ...FILES, 'openspec/specs/dash/spec.md': 'ccc', 'openspec/specs/other/spec.md': 'zzz' } })),
    /openspec\/specs\/other\/spec\.md changed/,
  );
});

test('an untouched file that appeared is named', () => {
  match(
    only(verify({ files: { ...FILES, 'openspec/specs/dash/spec.md': 'ccc', 'openspec/specs/dash/notes.md': 'n' } })),
    /openspec\/specs\/dash\/notes\.md appeared/,
  );
});

test('an untouched file that disappeared is named', () => {
  match(
    only(verify({ files: { 'openspec/specs/dash/spec.md': 'ccc' } })),
    /openspec\/specs\/other\/spec\.md disappeared/,
  );
});

test('a skip_specs change passes on an identical tree and fails on any change', () => {
  const s = snapshot({ deltas: [] });
  deepStrictEqual(verify({ snap: s, specs: {}, files: FILES }), []);
  match(
    only(verify({ snap: s, specs: {}, files: { ...FILES, 'openspec/specs/dash/spec.md': 'x' } })),
    /openspec\/specs\/dash\/spec\.md changed/,
  );
});
