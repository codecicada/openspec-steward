#!/usr/bin/env node
/**
 * openspec-archive-snapshot: snapshot a change before `openspec archive`, and
 * verify the apply against that snapshot after it.
 *
 *   --snapshot <change>   before the archive: record what it will change
 *   --verify              after it: check what it wrote
 *
 * The snapshot is a JSON file outside the repository, so a commit cannot sweep
 * it in. The verify fails closed: a missing, empty or unreadable snapshot is a
 * finding. A passing verify deletes the snapshot, so a second verify cannot pass
 * against a stale one.
 *
 * Exit 0 on a written snapshot or a passing verify, 1 on a finding, 2 on a usage
 * error. This file owns every read and write; `lib/snapshot.mjs` is pure.
 */
import { createHash } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { collectSpecs } from '../check-specs/index.mjs';
import { createFailure, formatFailureLine } from '../check-specs/lib/report.mjs';
import { buildSnapshot, readSnapshot, specPath, verifySnapshot } from './lib/snapshot.mjs';

const USAGE = `usage: openspec-archive-snapshot --snapshot <change> [--root <dir>] [--file <path>]
       openspec-archive-snapshot --verify [--root <dir>] [--file <path>]

  --snapshot <change>  before \`openspec archive\`: record, for each requirement
                       the change's deltas name, its operation and the scenario
                       names of the delta and the live spec, and a hash of every
                       file under openspec/specs/
  --verify             after it: fail when the change is not archived, an ADDED
                       or MODIFIED requirement is not declared once or lost a
                       scenario, a REMOVED one is still there, a rename did not
                       apply, or anything the deltas do not touch changed
  --root <dir>         the repository (default: the working directory)
  --file <path>        the snapshot file, outside the repository
                       (default: one per repository under the OS temp directory)

Exit 0 on success, 1 on a finding, 2 on a usage error.`;

const CHANGES_DIR = 'openspec/changes';
const ARCHIVE_DIR = 'archive';
const SPECS_DIR = 'openspec/specs';

/** @returns {{mode: 'snapshot'|'verify', change?: string, root?: string, file?: string} | string} */
export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--verify') {
      if (out.mode) return 'give --snapshot or --verify, not both';
      out.mode = 'verify';
      continue;
    }
    if (!['--snapshot', '--root', '--file'].includes(flag)) return `unknown argument: ${flag}`;
    const value = argv[i + 1];
    if (value === undefined || value === '') return `${flag} needs a value`;
    i++;
    if (flag === '--snapshot') {
      if (out.mode) return 'give --snapshot or --verify, not both';
      if (value.includes('/') || value.includes('\\') || value === '.' || value === '..' || value === ARCHIVE_DIR) {
        return `--snapshot takes a change name, not a path: ${value}`;
      }
      out.mode = 'snapshot';
      out.change = value;
    } else {
      out[flag.slice(2)] = value;
    }
  }
  if (!out.mode) return 'give --snapshot <change> or --verify';
  return out;
}

/** The real path of `p`, or of its nearest existing ancestor joined with the rest. */
function realish(p) {
  const abs = resolve(p);
  let head = abs;
  const tail = [];
  while (!existsSync(head)) {
    const parent = dirname(head);
    if (parent === head) return abs;
    tail.unshift(relative(parent, head));
    head = parent;
  }
  return join(realpathSync(head), ...tail);
}

/** Whether `p` is `root` or lies under it. */
function isInside(root, p) {
  const rel = relative(root, p);
  if (rel === '') return true;
  return !(rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel));
}

/**
 * The default snapshot path: one per repository, in a directory of this user's
 * own under the OS temp directory, so another user on the host cannot plant or
 * redirect it.
 */
export function defaultSnapshotPath(root) {
  const id = createHash('sha256').update(root).digest('hex').slice(0, 16);
  const user = typeof process.getuid === 'function' ? process.getuid() : userInfo().username;
  return join(tmpdir(), `openspec-archive-snapshot-${user}`, `${id}.json`);
}

/**
 * Make the default snapshot directory, mode 0700, and refuse one that another
 * user owns or that others can write to.
 */
function ensurePrivateDir(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const st = lstatSync(dir);
  const mine = typeof process.getuid !== 'function' || st.uid === process.getuid();
  if (!st.isDirectory() || !mine || (st.mode & 0o022) !== 0) {
    throw new Error(
      `${dir} is not a private directory of this user; remove it, or pass --file`,
    );
  }
}

/**
 * sha256 of every file under openspec/specs/, keyed by its root-relative path.
 * A symbolic link is hashed by its target path, never followed, so a dangling
 * one is a file like any other rather than a crash.
 */
function hashSpecs(root) {
  const files = {};
  const walk = (abs, rel) => {
    if (!existsSync(abs)) return;
    for (const entry of readdirSync(abs).sort()) {
      const absEntry = join(abs, entry);
      const relEntry = `${rel}/${entry}`;
      const st = lstatSync(absEntry);
      if (st.isDirectory()) {
        walk(absEntry, relEntry);
      } else {
        const bytes = st.isSymbolicLink()
          ? `symlink:${readlinkSync(absEntry)}`
          : readFileSync(absEntry);
        files[relEntry] = createHash('sha256').update(bytes).digest('hex');
      }
    }
  };
  walk(join(root, SPECS_DIR), SPECS_DIR);
  return files;
}

/** Directory names directly under `abs`, or `[]` when it is absent. */
function dirNames(abs) {
  if (!existsSync(abs)) return [];
  return readdirSync(abs).filter((entry) => lstatSync(join(abs, entry)).isDirectory());
}

function readOptional(abs) {
  return existsSync(abs) ? readFileSync(abs, 'utf8') : null;
}

function snapshot(root, file, change, isDefault) {
  const changeDir = join(root, CHANGES_DIR, change);
  if (!existsSync(changeDir) || !statSync(changeDir).isDirectory()) {
    console.log(
      formatFailureLine(
        'snapshot',
        createFailure(
          `"${change}" is not an active change in ${CHANGES_DIR}/`,
          'name the change exactly as `openspec list` prints it, and snapshot before `openspec archive`',
        ),
      ),
    );
    return 1;
  }

  const deltas = collectSpecs(join(changeDir, 'specs')).map((d) => ({
    capability: d.capability,
    text: readFileSync(d.abs, 'utf8'),
  }));
  const live = Object.fromEntries(
    deltas.map((d) => [d.capability, readOptional(join(root, specPath(d.capability)))]),
  );
  const files = hashSpecs(root);
  const archived = dirNames(join(root, CHANGES_DIR, ARCHIVE_DIR));
  const snap = buildSnapshot({ change, root, deltas, live, files, archived });

  // Written beside its final name, then renamed: a crash mid-write leaves no
  // half-written snapshot for a verify to misread. `wx` refuses to write
  // through anything already at the partial name.
  if (isDefault) {
    ensurePrivateDir(dirname(file));
  } else {
    mkdirSync(dirname(file), { recursive: true });
  }
  const partial = `${file}.${process.pid}.partial`;
  writeFileSync(partial, `${JSON.stringify(snap, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  renameSync(partial, file);

  const requirements = snap.capabilities.reduce(
    (n, c) => n + c.requirements.length + c.renames.length,
    0,
  );
  console.log(`snapshot: ${file}`);
  console.log(
    `${change}: ${requirements} requirement operation(s) in ${snap.capabilities.length} capability(ies); ${Object.keys(files).length} file(s) under ${SPECS_DIR}/ hashed`,
  );
  return 0;
}

function verify(root, file) {
  let text = null;
  let failure;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') {
      failure = createFailure(
        `the snapshot at ${file} is unreadable (${error.code ?? error.message})`,
        'take a new one with `--snapshot <change>` before `openspec archive`',
      );
    }
  }

  let failures;
  let snap;
  if (failure) {
    failures = [failure];
  } else {
    const read = readSnapshot(text, { root });
    snap = read.snapshot;
    failures = read.failure ? [read.failure] : [];
  }

  if (snap) {
    failures = verifySnapshot({
      snapshot: snap,
      specs: Object.fromEntries(
        snap.capabilities.map((c) => [c.capability, readOptional(join(root, specPath(c.capability)))]),
      ),
      files: hashSpecs(root),
      changes: dirNames(join(root, CHANGES_DIR)),
      archive: dirNames(join(root, CHANGES_DIR, ARCHIVE_DIR)),
    });
  }

  if (failures.length > 0) {
    for (const f of failures) console.log(formatFailureLine('verify', f));
    console.log(`${failures.length} finding(s); snapshot: ${file}`);
    return 1;
  }

  unlinkSync(file);
  console.log(
    `archive verified: ${snap.change}: ${snap.capabilities.length} capability(ies) applied, ${Object.keys(snap.files).length} file(s) under ${SPECS_DIR}/ checked`,
  );
  console.log(`snapshot removed: ${file}`);
  return 0;
}

export function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(USAGE);
    return 0;
  }
  const args = parseArgs(argv);
  if (typeof args === 'string') {
    console.error(`openspec-archive-snapshot: ${args}\n\n${USAGE}`);
    return 2;
  }

  const root = realish(args.root ?? process.cwd());
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    console.error(`openspec-archive-snapshot: --root is not a directory: ${root}`);
    return 2;
  }
  const file = realish(args.file ?? defaultSnapshotPath(root));
  if (isInside(root, file)) {
    console.error(
      `openspec-archive-snapshot: the snapshot must live outside the repository, so a commit cannot sweep it in: ${file}`,
    );
    return 2;
  }

  // A crash is reported as a finding line, never as a bare stack trace that a
  // caller could not tell from a verdict.
  try {
    if (args.file === undefined && existsSync(dirname(file))) {
      ensurePrivateDir(dirname(file));
    }
    return args.mode === 'snapshot'
      ? snapshot(root, file, args.change, args.file === undefined)
      : verify(root, file);
  } catch (error) {
    console.log(
      formatFailureLine(
        args.mode,
        createFailure(
          `openspec-archive-snapshot could not finish: ${error.message}`,
          'fix the cause and run it again; nothing it printed before this line is a verdict',
        ),
      ),
    );
    return 1;
  }
}

/** Same guard as scripts/check-specs/index.mjs: npm installs a bin as a symlink. */
function invokedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  process.exit(main(process.argv.slice(2)));
}
