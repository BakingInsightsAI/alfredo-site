/* The real logo, read off the file at the repository root at build time.

   There are two files, alfredo_logo_ember.svg for dark and
   alfredo_logo_ink.svg for light. They are the same drawing: seven
   paths and one dot, identical to the character, differing only in two
   colours. So rather than ship both and switch between them, the
   drawing is read once and the two colours are turned into values the
   page can set: the letters take currentColor and the dot takes
   --dot. One symbol, and it follows whatever theme it is used in.

   It is read from the file rather than copied into the source, so the
   logo on the page cannot drift from the logo in the repository. If
   someone replaces the file, the next build has the new drawing.

   checks/logo.js holds both halves of that: that the markup really does
   come from the file, and that what the two themes paint matches the
   two files' own colours. */
/* Imported, not read with a path. The module is bundled before it
   runs, so working out where it sits on disk gave the bundle's folder
   and not the source's: Vite resolves this one relative to this file,
   at build time, and inlines the bytes. */
import raw from '../../../alfredo_logo_ember.svg?raw';

/* The ember file's two colours. The ink file's are #241A1D and #D9A441,
   and the stylesheet sets those for light mode. */
const EMBER_LETTERS = '#F7F8FB';
const EMBER_DOT = '#F4A340';

const inner = raw.slice(raw.indexOf('<g '), raw.lastIndexOf('</svg>'));
if (!inner.includes('<path') || !inner.includes('<circle')) {
  throw new Error('alfredo_logo_ember.svg is not the drawing this expects');
}

export const LOGO_BODY = inner
  .split(`fill="${EMBER_LETTERS}"`).join('fill="currentColor"')
  .split(`fill="${EMBER_DOT}"`).join('fill="var(--dot, #F4A340)"');

/* The drawing sits in a 3909 by 1484 page with air around it. This is
   the box the letters actually occupy, so the logo can be sized by its
   height without carrying that air. */
export const LOGO_VIEWBOX = '40 330 3830 770';
export const LOGO_RATIO = '3830 / 770';
