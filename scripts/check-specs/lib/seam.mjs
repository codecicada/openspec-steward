/**
 * The seam check: the design of an unarchived change declares the existing
 * seam it extends, on one line, or declares that it extends none and why:
 *
 *     Seam: scripts/check-specs/index.mjs `runAllChecks`
 *     Seam: none — a new capability with no code to extend
 *
 * The declaration is intent, stated rather than inferred, as `tdd:` is. The
 * check asks only that it is there and says something. Whether the named seam
 * is the right one, or exists at all, is for the reader of the design.
 *
 * The line may follow a list marker and the key is case-insensitive, as for
 * `tdd:`. A line inside a fenced code block is an example, not a declaration.
 *
 * Pure: the caller supplies the file text; `index.mjs` owns the reads.
 */

import { createFailure } from './report.mjs';

const DECLARATION = /^\s*(?:(?:[-*+]|\d{1,9}[.)])\s+)?seam:(.*)$/i;

/**
 * A fence opens a code block: three or more backticks or tildes, then an
 * optional info string. Only a bare fence of the same character, at least as
 * long, closes it.
 */
const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;

/** A value with no text but separators says nothing. */
const SEPARATORS_ONLY = /^[\s—–:-]*$/;

/**
 * `none` as a whole word, then what follows it. `none-legacy.mjs` names a
 * seam; `none - reason` and `none— reason` are none.
 */
const NONE = /^none(?=\s|$|[—–:])(.*)$/i;

/** A reason is the text after a separator, and must not be empty. */
const REASON = /^\s*[—–:-]+\s*\S/;

const FORM = '"Seam: <module, file or interface>" or "Seam: none — <reason>"';

/** Each declaration outside fenced code, with its line number and value. */
function collectDeclarations(text) {
  const found = [];
  let fence = null;

  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const opener = line.match(FENCE);
    if (fence) {
      if (
        opener &&
        opener[2].trim() === '' &&
        opener[1][0] === fence[0] &&
        opener[1].length >= fence.length
      ) {
        fence = null;
      }
      continue;
    }
    if (opener) {
      fence = opener[1];
      continue;
    }

    const match = line.match(DECLARATION);
    if (match) {
      found.push({ line: index + 1, value: match[1].trim() });
    }
  }

  return found;
}

/** The one finding for a design, as `[where, what, fix]`, or `null`. */
function checkDesign(path, text) {
  const declarations = collectDeclarations(text);

  if (declarations.length === 0) {
    return [
      path,
      'no seam declaration',
      `add ${FORM} on its own line, in Decision, with the key as plain text at the start of a line`,
    ];
  }
  if (declarations.length > 1) {
    return [
      `${path}:${declarations.map((d) => d.line).join(',')}`,
      `${declarations.length} seam declarations`,
      'keep one; name several seams on that one line',
    ];
  }

  const [{ line, value }] = declarations;
  if (SEPARATORS_ONLY.test(value)) {
    return [`${path}:${line}`, 'seam declaration is empty', `write ${FORM}`];
  }

  const none = value.match(NONE);
  if (none && !REASON.test(none[1])) {
    return [
      `${path}:${line}`,
      'seam: none gives no reason',
      `add the reason after a separator: ${FORM}`,
    ];
  }

  return null;
}

/**
 * Report a `design.md` that breaks the declaration rule.
 *
 * `path` names the file in the finding; `text` is its contents. One finding at
 * most: the first rule it breaks.
 */
export function checkSeamDeclaration({ path, text = '' }) {
  const finding = checkDesign(path, text);
  if (!finding) {
    return [];
  }
  const [where, what, fix] = finding;
  return [createFailure(`${where}: ${what}`, fix)];
}
