/**
 * The entry point, run as a process: every exit code the flow reads.
 *
 * Each test builds a throwaway git repository and a deny-list in a separate
 * temporary directory, and runs the bin with HOME pointed at an empty
 * directory, so no list on the machine running the tests can leak in.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { match, strictEqual } from 'node:assert/strict';

const BIN = join(dirname(fileURLToPath(import.meta.url)), 'index.mjs');
const made = [];

after(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

function temp(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  made.push(dir);
  return dir;
}

function git(cwd, ...args) {
  const r = spawnSync(
    'git',
    ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...args],
    { cwd, encoding: 'utf8' },
  );
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

/** A repository, its declaration, and a deny-list outside it. */
function fixture({ config = { public: true }, list = 'acme-internal\n' } = {}) {
  const repo = temp('check-public-repo-');
  git(repo, 'init', '-q');
  if (config !== null) {
    writeFileSync(join(repo, 'openspec-steward.json'), JSON.stringify(config));
  }
  writeFileSync(join(repo, 'README.md'), 'hello\n');
  git(repo, 'add', '--', 'README.md');
  git(repo, 'commit', '-q', '-m', 'base');
  const lists = temp('check-public-list-');
  const deny = join(lists, 'deny');
  if (list !== null) writeFileSync(deny, list);
  return { repo, deny, home: temp('check-public-home-') };
}

function run({ repo, home }, args, input = '') {
  const env = { ...process.env, HOME: home };
  delete env.OPENSPEC_STEWARD_DENY;
  delete env.XDG_CONFIG_HOME;
  const r = spawnSync(process.execPath, [BIN, ...args], {
    cwd: repo,
    env,
    input,
    encoding: 'utf8',
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

test('an undeclared repository is not checked, and says so', () => {
  const f = fixture({ config: null, list: null });
  const r = run(f, ['--stdin'], 'acme-internal\n');

  strictEqual(r.status, 0);
  match(r.stderr, /not declared public/);
  match(r.stderr, /nothing checked/);
});

test('public: false is not declared', () => {
  const f = fixture({ config: { public: false }, list: null });

  strictEqual(run(f, ['--stdin'], 'acme-internal\n').status, 0);
});

test('a non-boolean declaration exits 2 naming the file and the key', () => {
  const f = fixture({ config: { public: 'yes' } });
  const r = run(f, ['--stdin', '--deny', f.deny], 'clean\n');

  strictEqual(r.status, 2);
  match(r.stderr, /openspec-steward\.json/);
  match(r.stderr, /"public"/);
});

test('no deny-list exits 2 naming the path and where it came from', () => {
  const f = fixture({ list: null });
  const r = run(f, ['--stdin'], 'clean\n');

  strictEqual(r.status, 2);
  match(r.stderr, /\.config\/openspec-steward\/deny/);
  match(r.stderr, /~\/\.config/);
});

test('a deny-list inside the repository exits 2 without scanning', () => {
  const f = fixture();
  writeFileSync(join(f.repo, 'deny'), 'acme-internal\n');
  const r = run(f, ['--stdin', '--deny', 'deny'], 'acme-internal\n');

  strictEqual(r.status, 2);
  match(r.stderr, /outside/);
  strictEqual(r.stdout, '');
});

test('a deny-list with no patterns exits 2', () => {
  const f = fixture({ list: '# nothing yet\n\n' });

  strictEqual(run(f, ['--stdin', '--deny', f.deny], 'clean\n').status, 2);
});

test('an invalid pattern exits 2 naming its line', () => {
  const f = fixture({ list: 'fine\n(unclosed\n' });
  const r = run(f, ['--stdin', '--deny', f.deny], 'clean\n');

  strictEqual(r.status, 2);
  match(r.stderr, /line 2/);
});

test('no source exits 2 with the usage', () => {
  const f = fixture();
  const r = run(f, ['--deny', f.deny]);

  strictEqual(r.status, 2);
  match(r.stderr, /usage: openspec-check-public/);
});

test('an unknown argument exits 2', () => {
  const f = fixture();

  strictEqual(run(f, ['--stdin', '--bogus', '--deny', f.deny], '').status, 2);
});

test('a stdin hit exits 1 naming stdin, the line and the pattern', () => {
  const f = fixture();
  const r = run(f, ['--stdin', '--deny', f.deny], 'Summary\n\nUses ACME-internal.\n');

  strictEqual(r.status, 1);
  match(r.stdout, /^stdin:3: matches \/acme-internal\/i$/m);
});

test('clean text exits 0', () => {
  const f = fixture();
  const r = run(f, ['--stdin', '--deny', f.deny], 'Adds a check.\n');

  strictEqual(r.status, 0);
  match(r.stdout, /passed/);
});

test('the deny-list is found through OPENSPEC_STEWARD_DENY', () => {
  const f = fixture();
  const env = { ...process.env, HOME: f.home, OPENSPEC_STEWARD_DENY: f.deny };
  delete env.XDG_CONFIG_HOME;
  const r = spawnSync(process.execPath, [BIN, '--stdin'], {
    cwd: f.repo,
    env,
    input: 'acme-internal\n',
    encoding: 'utf8',
  });

  strictEqual(r.status, 1);
});

test('a change folder hit names the file relative to the root, and its line', () => {
  const f = fixture();
  const change = join(f.repo, 'openspec', 'changes', 'add-thing');
  mkdirSync(join(change, 'specs', 'thing'), { recursive: true });
  writeFileSync(join(change, 'proposal.md'), '# Proposal\n');
  writeFileSync(join(change, 'specs', 'thing', 'spec.md'), 'a\nb\nsee acme-internal\n');
  const r = run(f, ['--path', 'openspec/changes/add-thing', '--deny', f.deny]);

  strictEqual(r.status, 1);
  match(r.stdout, /^openspec\/changes\/add-thing\/specs\/thing\/spec\.md:3: /m);
  strictEqual(r.stdout.includes('proposal.md'), false);
});

test('a path that does not exist exits 2', () => {
  const f = fixture();

  strictEqual(run(f, ['--path', 'missing', '--deny', f.deny]).status, 2);
});

test('a commit message hit names the short SHA and the message line', () => {
  const f = fixture();
  const base = git(f.repo, 'rev-parse', 'HEAD');
  writeFileSync(join(f.repo, 'b.txt'), 'b\n');
  git(f.repo, 'add', '--', 'b.txt');
  git(f.repo, 'commit', '-q', '-m', 'feat: b\n\nFrom acme-internal notes.');
  writeFileSync(join(f.repo, 'c.txt'), 'c\n');
  git(f.repo, 'add', '--', 'c.txt');
  git(f.repo, 'commit', '-q', '-m', 'fix: c');
  const sha = git(f.repo, 'rev-parse', 'HEAD~1').slice(0, 12);
  const r = run(f, ['--log', base, '--deny', f.deny]);

  strictEqual(r.status, 1);
  match(r.stdout, new RegExp(`^commit ${sha}:3: matches /acme-internal/i$`, 'm'));
  strictEqual((r.stdout.match(/^commit /gm) ?? []).length, 1);
});

test('run from a subdirectory, the root is the repository, not the working directory', () => {
  const f = fixture();
  const sub = join(f.repo, 'openspec', 'changes', 'x');
  mkdirSync(sub, { recursive: true });
  const r = run({ ...f, repo: sub }, ['--stdin', '--deny', f.deny], 'acme-internal\n');

  strictEqual(r.status, 1);
});

test('outside a git repository, without --root, exits 2', () => {
  const f = fixture();
  const r = run({ ...f, repo: f.home }, ['--stdin', '--deny', f.deny], 'acme-internal\n');

  strictEqual(r.status, 2);
  match(r.stderr, /--root/);
});

test('a --root that does not exist exits 2, not "not declared"', () => {
  const f = fixture();
  const r = run(f, ['--stdin', '--root', 'no-such-dir', '--deny', f.deny], 'acme-internal\n');

  strictEqual(r.status, 2);
});

test('a null declaration exits 2', () => {
  const f = fixture({ config: { public: null } });

  strictEqual(run(f, ['--stdin', '--deny', f.deny], 'clean\n').status, 2);
});

test('an unreadable path exits 2, not 1 with no hit', () => {
  const f = fixture();
  const dir = join(f.repo, 'notes');
  mkdirSync(dir);
  symlinkSync(join(f.repo, 'gone'), join(dir, 'dangling.md'));
  const r = run(f, ['--path', 'notes', '--deny', f.deny]);

  strictEqual(r.status, 2);
  match(r.stderr, /dangling\.md/);
});

test('a symlinked directory is not walked, so a loop cannot recurse', () => {
  const f = fixture();
  const dir = join(f.repo, 'notes');
  mkdirSync(dir);
  writeFileSync(join(dir, 'a.md'), 'acme-internal\n');
  symlinkSync(dir, join(dir, 'loop'));
  const r = run(f, ['--path', 'notes', '--deny', f.deny]);

  strictEqual(r.status, 1);
  strictEqual((r.stdout.match(/^notes\//gm) ?? []).length, 1);
});

test('a skipped binary file is named on stderr', () => {
  const f = fixture();
  const dir = join(f.repo, 'notes');
  mkdirSync(dir);
  writeFileSync(join(dir, 'blob.bin'), Buffer.from([0x61, 0x00, 0x62]));
  const r = run(f, ['--path', 'notes', '--deny', f.deny]);

  strictEqual(r.status, 0);
  match(r.stderr, /skipped notes\/blob\.bin/);
});

test('a --log value starting with a dash exits 2 rather than reaching git as an option', () => {
  const f = fixture();

  strictEqual(run(f, ['--log', '--output=x', '--deny', f.deny]).status, 2);
});

test('a base git cannot resolve exits 2, not 0', () => {
  const f = fixture();

  strictEqual(run(f, ['--log', 'no-such-ref', '--deny', f.deny]).status, 2);
});
