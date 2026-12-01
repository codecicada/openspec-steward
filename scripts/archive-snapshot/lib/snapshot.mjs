/**
 * The snapshot taken before `openspec archive`, and the verify of the apply
 * against it afterwards.
 *
 * `openspec archive` rewrites the live specs from a change's deltas. The
 * archive is the step the flow does not trust, so what it wrote is compared
 * with what the specs carried before it and what the delta asked for. The
 * `scenarios` check in `openspec-check-specs` compares the delta with the live
 * spec before the archive; this compares the result after it.
 *
 * Comparison is by requirement and scenario NAME, parsed by the checker's own
 * `parseSpec`, so a spec is never read two ways. A drop marker the `scenarios`
 * check honours is honoured here too.
 *
 * Pure: the caller supplies texts, hashes and directory listings; `index.mjs`
 * owns every read and write.
 */

import { parseDropMarkers, parseSpec } from '../../check-specs/lib/parse.mjs';
import { createFailure } from '../../check-specs/lib/report.mjs';

export const SNAPSHOT_VERSION = 1;

const SPECS_DIR = 'openspec/specs';

/** The path of a capability's live spec, relative to the repository root. */
export function specPath(capability) {
  return `${SPECS_DIR}/${capability}/spec.md`;
}

/**
 * The snapshot of one change, before its archive.
 *
 * `deltas` is `[{ capability, text }]`, the change's delta specs. `live` maps a
 * capability to its live spec text, absent or `null` for a new capability.
 * `files` maps every file under `openspec/specs/` to its hash. `archived` lists
 * the directories already under `openspec/changes/archive/`, so the verify can
 * tell this archive from an older one under a reused name.
 */
export function buildSnapshot({
  change,
  root,
  deltas = [],
  live = {},
  files = {},
  archived = [],
}) {
  const capabilities = deltas.map(({ capability, text }) => {
    const delta = parseSpec(text);
    const liveText = live[capability];
    return {
      capability,
      live:
        liveText == null
          ? null
          : parseSpec(liveText).requirements.map(({ name, scenarios }) => ({
              name,
              scenarios,
            })),
      requirements: delta.requirements.map(({ name, operation, scenarios }) => ({
        name,
        operation,
        scenarios,
      })),
      renames: delta.renames,
      drops: parseDropMarkers(text),
    };
  });

  return {
    version: SNAPSHOT_VERSION,
    change,
    root,
    capabilities,
    files: { ...files },
    archived: [...archived],
  };
}

const FIX_RETAKE =
  'take a new one with `--snapshot <change>` before `openspec archive`; if the archive already ran, restore the change from git first';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStringList = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isNamed = (r) => isObject(r) && typeof r.name === 'string' && isStringList(r.scenarios);

function isCapability(c) {
  return (
    isObject(c) &&
    typeof c.capability === 'string' &&
    c.capability.length > 0 &&
    (c.live === null || (Array.isArray(c.live) && c.live.every(isNamed))) &&
    Array.isArray(c.requirements) &&
    c.requirements.every((r) => isNamed(r) && typeof r.operation === 'string') &&
    Array.isArray(c.renames) &&
    c.renames.every((r) => isObject(r) && typeof r.from === 'string' && typeof r.to === 'string') &&
    Array.isArray(c.drops) &&
    c.drops.every(
      (d) => isObject(d) && typeof d.requirement === 'string' && typeof d.scenario === 'string',
    )
  );
}

/**
 * Read a snapshot file's text, failing closed.
 *
 * `text` is `null` when the file is missing. Returns `{ snapshot }` or
 * `{ failure }`, never both and never neither: a snapshot that cannot be read
 * is a finding, because a verify against nothing passes everything.
 */
export function readSnapshot(text, { root } = {}) {
  if (text == null) {
    return { failure: createFailure('the snapshot is missing', FIX_RETAKE) };
  }
  if (String(text).trim() === '') {
    return { failure: createFailure('the snapshot is empty', FIX_RETAKE) };
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return {
      failure: createFailure(`the snapshot is not valid JSON (${error.message})`, FIX_RETAKE),
    };
  }

  const wellFormed =
    isObject(data) &&
    data.version === SNAPSHOT_VERSION &&
    typeof data.change === 'string' &&
    data.change.length > 0 &&
    typeof data.root === 'string' &&
    Array.isArray(data.capabilities) &&
    data.capabilities.every(isCapability) &&
    isObject(data.files) &&
    Object.values(data.files).every((h) => typeof h === 'string') &&
    isStringList(data.archived);
  if (!wellFormed) {
    return {
      failure: createFailure(
        `the snapshot is malformed (expected version ${SNAPSHOT_VERSION} with change, root, capabilities, files and archived)`,
        FIX_RETAKE,
      ),
    };
  }

  if (root !== undefined && data.root !== root) {
    return {
      failure: createFailure(
        `the snapshot was taken in another repository (${data.root}, not ${root})`,
        'run --verify from the repository the snapshot was taken in, or pass its --root',
      ),
    };
  }

  return { snapshot: data };
}

/** `"a", "b"` */
const quoteList = (names) => names.map((n) => `"${n}"`).join(', ');

/** How many times each requirement name is declared in a parsed spec. */
function countByName(parsed) {
  const counts = new Map();
  for (const { name } of parsed?.requirements ?? []) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}

/**
 * Each requirement name mapped to the scenario names of all its declarations.
 *
 * All, not the first or the last: a name declared twice is the `duplicates`
 * check's finding, and reading one side by the first declaration and the other
 * by the last would report a loss that did not happen.
 */
function scenariosByName(requirements) {
  const byName = new Map();
  for (const { name, scenarios } of requirements ?? []) {
    byName.set(name, [...(byName.get(name) ?? []), ...scenarios]);
  }
  return byName;
}

/**
 * Check one capability's applied spec against its snapshot entry.
 *
 * `text` is the live spec after the archive, or `null` when it is gone.
 */
function verifyCapability(entry, text) {
  const failures = [];
  const { capability } = entry;
  const after = text == null ? null : parseSpec(text);
  const counts = countByName(after);
  const count = (name) => counts.get(name) ?? 0;
  const present = scenariosByName(after?.requirements);
  const live = scenariosByName(entry.live);
  const liveCounts = countByName({ requirements: entry.live ?? [] });
  const fromOf = new Map(entry.renames.map((r) => [r.to, r.from]));

  // A drop marker may name a renamed requirement by either name.
  const dropped = (names) =>
    new Set(
      entry.drops.filter((d) => names.includes(d.requirement)).map((d) => d.scenario),
    );

  const once = (label, name) => {
    const n = count(name);
    if (n !== 1) {
      failures.push(
        createFailure(
          `${capability}: ${label} is declared ${n} times in ${specPath(capability)}, not once`,
          n === 0
            ? 'the archive did not write it; restore the change and archive again'
            : 'delete the extra declaration so the requirement is declared once',
        ),
      );
      return false;
    }
    return true;
  };

  const keeps = (label, name, expected) => {
    const have = new Set(present.get(name) ?? []);
    const missing = [...new Set(expected)].filter((s) => !have.has(s));
    if (missing.length > 0) {
      failures.push(
        createFailure(
          `${capability}: ${label} lacks scenario(s) ${quoteList(missing)} after the archive`,
          'restore each scenario from the delta or the previous spec, or name a deliberate removal with `<!-- drops-scenario: <Requirement> :: <Scenario> -->` above the delta\'s first `##` header',
        ),
      );
    }
  };

  const named = new Set();
  const modified = new Set();

  for (const req of entry.requirements) {
    named.add(req.name);
    if (req.operation === 'ADDED') {
      const label = `ADDED requirement "${req.name}"`;
      if (once(label, req.name)) keeps(label, req.name, req.scenarios);
    } else if (req.operation === 'MODIFIED') {
      modified.add(req.name);
      const from = fromOf.get(req.name);
      const before = live.get(req.name) ?? (from === undefined ? [] : live.get(from) ?? []);
      const drops = dropped(from === undefined ? [req.name] : [req.name, from]);
      const label = `MODIFIED requirement "${req.name}"`;
      if (once(label, req.name)) {
        keeps(label, req.name, [...req.scenarios, ...before.filter((s) => !drops.has(s))]);
      }
    } else if (req.operation === 'REMOVED') {
      if (count(req.name) > 0) {
        failures.push(
          createFailure(
            `${capability}: REMOVED requirement "${req.name}" is still declared in ${specPath(capability)}`,
            'the archive did not remove it; delete it from the spec or archive again',
          ),
        );
      }
    }
  }

  for (const { from, to } of entry.renames) {
    named.add(from);
    named.add(to);
    const label = `RENAMED "${from}" -> "${to}"`;
    if (count(from) > 0) {
      failures.push(
        createFailure(
          `${capability}: ${label}: "${from}" is still declared in ${specPath(capability)}`,
          'the archive did not rename it; restore the change and archive again',
        ),
      );
    }
    const n = count(to);
    if (n !== 1) {
      failures.push(
        createFailure(
          `${capability}: ${label}: "${to}" is declared ${n} times in ${specPath(capability)}, not once`,
          'the archive did not rename it once; restore the change and archive again',
        ),
      );
    } else if (!modified.has(to)) {
      keeps(label, to, live.get(from) ?? []);
    }
  }

  // The archive rewrote this whole file, so the requirements the delta does
  // not name are checked as well: each declared as many times as before (once,
  // unless it was already doubled, which is the `duplicates` check's finding),
  // with its scenarios.
  for (const [name, scenarios] of live) {
    if (named.has(name)) continue;
    const label = `requirement "${name}", which the delta does not name,`;
    const before = liveCounts.get(name);
    const n = count(name);
    if (n !== before) {
      failures.push(
        createFailure(
          `${capability}: ${label} is declared ${n} times in ${specPath(capability)}, ${before} before the archive`,
          'the archive changed a requirement its delta does not name; restore it from git',
        ),
      );
    } else {
      keeps(label, name, scenarios);
    }
  }

  return failures;
}

const DATE_PREFIX = /^\d{4}-\d{2}-\d{2}-/;

/**
 * Whether archive directory `dir` is the archive of `change`: `<date>-<change>`,
 * or the name itself when it already starts with a date, which `openspec
 * archive` keeps rather than prefixing twice.
 */
function archivedAs(dir, change) {
  if (DATE_PREFIX.test(change) && dir === change) return true;
  return DATE_PREFIX.test(dir) && dir.replace(DATE_PREFIX, '') === change;
}

/**
 * Verify the apply against a snapshot.
 *
 * `specs` maps each snapshot capability to its live spec text after the
 * archive (`null` when gone). `files` maps every file under `openspec/specs/`
 * to its hash after the archive. `changes` and `archive` list the directory
 * names under `openspec/changes/` and `openspec/changes/archive/`.
 *
 * Returns `{ what, fix }` failures; empty means the apply holds.
 */
export function verifySnapshot({ snapshot, specs = {}, files = {}, changes = [], archive = [] }) {
  const failures = [];
  const { change } = snapshot;

  if (changes.includes(change)) {
    failures.push(
      createFailure(
        `change "${change}" is still active in openspec/changes/; the archive has not run`,
        `run \`openspec archive ${change} --yes\`, then --verify`,
      ),
    );
  } else if (
    !archive.some((dir) => archivedAs(dir, change) && !snapshot.archived.includes(dir))
  ) {
    failures.push(
      createFailure(
        `no openspec/changes/archive/<date>-${change} directory that was not there at the snapshot; the archive of "${change}" is not on disk`,
        'run --verify in the tree the archive was run in',
      ),
    );
  }

  for (const entry of snapshot.capabilities) {
    failures.push(...verifyCapability(entry, specs[entry.capability] ?? null));
  }

  const touched = new Set(snapshot.capabilities.map((c) => specPath(c.capability)));
  const paths = [...new Set([...Object.keys(snapshot.files), ...Object.keys(files)])].sort();
  for (const path of paths) {
    if (touched.has(path)) continue;
    const before = snapshot.files[path];
    const after = files[path];
    if (before === after) continue;
    const what =
      before === undefined ? 'appeared' : after === undefined ? 'disappeared' : 'changed';
    failures.push(
      createFailure(
        `${path} ${what}, but no delta of "${change}" touches it`,
        'an archive changes only the specs its deltas name; restore the file from git and find what wrote it',
      ),
    );
  }

  return failures;
}
