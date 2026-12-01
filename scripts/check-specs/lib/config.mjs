/**
 * Which configuration file the checker reads, and what it says about the other.
 *
 * The plugin was renamed from openspec-flow to openspec-steward, and the config
 * file with it. A consumer that declared an inventory in `openspec-flow.json`
 * and upgraded without renaming the file must not lose its inventory check:
 * a deriver that silently stops running reads as "nothing drifted". So the
 * legacy file is still read when it is the only one, with a note asking for the
 * rename. With both present the current file wins and the legacy one is not
 * parsed — a half-edited leftover must not fail a run that never uses it.
 *
 * Notes are not findings. They are returned for the entry point to print on
 * stderr and never reach the exit code, so a consumer mid-migration stays
 * green. The fallback is removed at 1.0.
 *
 * Pure over file contents (`null` when a file is absent); `index.mjs` owns the
 * reads.
 */

export const CONFIG_FILE = 'openspec-steward.json';
export const LEGACY_CONFIG_FILE = 'openspec-flow.json';

/**
 * `derivers` for `inventories`, and `public` for `openspec-check-public`.
 * `public` is passed through raw (`false` when absent): that bin decides what a
 * non-boolean means, and these checks never read it.
 */
function parseConfig(text) {
  const parsed = JSON.parse(text);
  return {
    derivers: parsed.derivers ?? {},
    // Present-but-null is passed through, not defaulted: `"public": null` is
    // a malformed declaration, and reading it as "not public" fails open.
    public: Object.hasOwn(parsed, 'public') ? parsed.public : false,
  };
}

/**
 * `{ derivers, public, file, notes }` from the two candidate files' contents.
 * `file` is the name that was read, or `null`, so a finding can point at the
 * right one.
 */
export function selectConfig({ current, legacy }) {
  if (current !== null) {
    const notes =
      legacy === null
        ? []
        : [
            `${LEGACY_CONFIG_FILE} ignored: ${CONFIG_FILE} is present and takes precedence; delete ${LEGACY_CONFIG_FILE}`,
          ];
    return { ...parseConfig(current), file: CONFIG_FILE, notes };
  }

  if (legacy !== null) {
    return {
      ...parseConfig(legacy),
      file: LEGACY_CONFIG_FILE,
      notes: [
        `${LEGACY_CONFIG_FILE} is deprecated: rename it to ${CONFIG_FILE}; the old name stops being read at 1.0`,
      ],
    };
  }

  return { derivers: {}, public: false, file: null, notes: [] };
}
