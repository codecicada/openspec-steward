import { deepStrictEqual, match, ok, strictEqual } from 'node:assert/strict';
import { test } from 'node:test';
import { DENY_ENV, denyLocation, insideRoot, parseDenyList } from './deny.mjs';

test('one pattern per line; comments and blank lines are ignored', () => {
  const { patterns, errors } = parseDenyList(
    '# hosts\n\n[a-z]+\\.corp\\.example\n   \nTICKET-[0-9]+\n',
  );

  deepStrictEqual(
    patterns.map((p) => [p.source, p.line]),
    [
      ['[a-z]+\\.corp\\.example', 3],
      ['TICKET-[0-9]+', 5],
    ],
  );
  deepStrictEqual(errors, []);
});

test('patterns match case-insensitively', () => {
  const { patterns } = parseDenyList('acme-internal\n');

  ok(patterns[0].regex.test('see ACME-Internal docs'));
});

test('a pattern is trimmed, so a trailing space cannot make it miss', () => {
  const { patterns } = parseDenyList('acme \r\n');

  strictEqual(patterns[0].source, 'acme');
});

test('an invalid pattern is an error naming its line, not a skipped line', () => {
  const { patterns, errors } = parseDenyList('fine\n# note\n(unclosed\n');

  deepStrictEqual(
    patterns.map((p) => p.source),
    ['fine'],
  );
  strictEqual(errors.length, 1);
  strictEqual(errors[0].line, 3);
  match(errors[0].message, /\(unclosed/);
});

test('a list of only comments and blanks yields no patterns', () => {
  const { patterns, errors } = parseDenyList('# nothing yet\n\n');

  deepStrictEqual(patterns, []);
  deepStrictEqual(errors, []);
});

test('the --deny flag wins over everything, resolved against cwd', () => {
  deepStrictEqual(
    denyLocation({
      flag: 'lists/deny',
      env: { [DENY_ENV]: '/env/deny', XDG_CONFIG_HOME: '/xdg' },
      home: '/home/u',
      cwd: '/work',
    }),
    { path: '/work/lists/deny', from: '--deny' },
  );
});

test('the environment variable comes next', () => {
  deepStrictEqual(
    denyLocation({
      env: { [DENY_ENV]: '/env/deny', XDG_CONFIG_HOME: '/xdg' },
      home: '/home/u',
      cwd: '/work',
    }),
    { path: '/env/deny', from: DENY_ENV },
  );
});

test('then XDG_CONFIG_HOME', () => {
  deepStrictEqual(
    denyLocation({ env: { XDG_CONFIG_HOME: '/xdg' }, home: '/home/u', cwd: '/work' }),
    { path: '/xdg/openspec-steward/deny', from: 'XDG_CONFIG_HOME' },
  );
});

test('then ~/.config', () => {
  deepStrictEqual(denyLocation({ env: {}, home: '/home/u', cwd: '/work' }), {
    path: '/home/u/.config/openspec-steward/deny',
    from: '~/.config',
  });
});

test('an empty environment variable is unset, not the current directory', () => {
  deepStrictEqual(
    denyLocation({ env: { [DENY_ENV]: '', XDG_CONFIG_HOME: '' }, home: '/home/u', cwd: '/work' }),
    { path: '/home/u/.config/openspec-steward/deny', from: '~/.config' },
  );
});

test('a path inside the root, or the root itself, is inside', () => {
  strictEqual(insideRoot('/repo', '/repo/deny'), true);
  strictEqual(insideRoot('/repo', '/repo/.git/deny'), true);
  strictEqual(insideRoot('/repo', '/repo'), true);
  strictEqual(insideRoot('/repo', '/repo/..lists/deny'), true);
});

test('a sibling sharing the root as a name prefix is outside', () => {
  strictEqual(insideRoot('/repo', '/repo-lists/deny'), false);
  strictEqual(insideRoot('/repo', '/home/u/.config/openspec-steward/deny'), false);
});
