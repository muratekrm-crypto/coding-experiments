/**
 * Everything that has to be known where plates are drawn: page and workers both import this file.
 * Add a line for each case, room or person. Such modules only register (definePlates, defineThings, definePeople):
 * no page, no sound, no case logic at the top level.
 */
import { makeStrings, useStrings, type Tree } from '../core/strings.ts';
import { FONT_FILES, loadFonts } from '../paper/fonts.ts';
import { prepare } from './registry.ts';
// import '../cases/c01/plates.ts';

const fontFile = (name: string) => `assets/fonts/${name}`;
/** For the option `files` of the stage: the fonts of the papers. */
export const FONTS = FONT_FILES.map(f => fontFile(`${f.id}.woff2`));

// Fonts whose bytes the page has handed over, and the strings of the language, before the first drawing.
prepare(async env => {
  const ids = FONT_FILES.map(f => f.id).filter(id => env.files[fontFile(`${id}.woff2`)]);
  if (ids.length) await loadFonts({ ids, from: name => env.files[fontFile(name)]!.slice(0) });
  if (env.strings) useStrings(makeStrings(...(env.strings as Tree[])));
});
