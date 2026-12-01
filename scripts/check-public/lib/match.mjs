/**
 * Which lines of which sources match the deny-list.
 *
 * A source is `{ name, text }`: `stdin`, a file path relative to the
 * repository root, or `commit <short SHA>`. Matching is per line, so a hit
 * names a line a person can go to, and a pattern cannot span two lines.
 *
 * Pure over text; `index.mjs` reads the files, stdin and `git log`.
 */

const SHORT_SHA = 12;

/**
 * Every hit, in source order, then line order, then deny-list order. A line
 * that matches one pattern several times is one hit: the fix is the same.
 *
 * @param {{ name: string, text: string }[]} sources
 * @param {{ source: string, regex: RegExp }[]} patterns
 * @returns {{ source: string, line: number, pattern: string }[]}
 */
export function findHits(sources, patterns) {
  const hits = [];
  for (const { name, text } of sources) {
    text.split(/\r?\n/).forEach((content, index) => {
      for (const pattern of patterns) {
        if (pattern.regex.test(content)) {
          hits.push({ source: name, line: index + 1, pattern: pattern.source });
        }
      }
    });
  }
  return hits;
}

/** One hit as one line of output: `<source>:<line>: matches /<pattern>/i`. */
export function formatHit({ source, line, pattern }) {
  return `${source}:${line}: matches /${pattern}/i`;
}

/**
 * Sources from `git log -z --format=%H%n%B <range>`: one per commit, named by
 * its short SHA, with the message as text. Line 1 is the subject.
 */
export function parseLog(stdout) {
  return stdout
    .split('\0')
    .filter((record) => record.trim() !== '')
    .map((record) => {
      const newline = record.indexOf('\n');
      const sha = (newline === -1 ? record : record.slice(0, newline)).trim();
      const text = newline === -1 ? '' : record.slice(newline + 1);
      return { name: `commit ${sha.slice(0, SHORT_SHA)}`, text };
    });
}
