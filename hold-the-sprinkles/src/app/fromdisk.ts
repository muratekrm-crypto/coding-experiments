// What the page says where the game's own code cannot run to say it (vite.config.ts puts both into index.html as it
// is built or served, with the words of the string tables, in both languages: nothing here can ask for a language).
//
// Opened straight from the disk (`file://`), the page stayed blank: browsers refuse a page's module script there, and
// its style sheet with it. A small classic script waits for that refusal, on a page from the disk only, and then says
// what to do instead. A desktop wrapper that does run the module from its files sees nothing of it, and on a served
// page it is one comparison.
//
// With scripts switched off, the page says that it needs them.

import { EN, type StrKey } from '../content/strings/en.ts';
import { TR } from '../content/strings/tr.ts';
import { FONT_STACK } from '../content/type.ts';

/** The command that serves the build (package.json, "preview"), as the README gives it. */
export const SERVE_COMMAND = 'npm run preview';

const LANGS = [
  ['en', EN],
  ['tr', TR],
] as const;

/** The refusal's words, per language: what happened, and what to do instead. */
export const FROM_DISK: { lang: string; title: string; lines: string[] }[] = LANGS.map(([lang, table]) => ({
  lang,
  title: table['app.title'],
  lines: (['app.fromDisk', 'app.fromDiskFix'] satisfies StrKey[]).map((k) => table[k].replace('{cmd}', SERVE_COMMAND)),
}));

/** The script. The browser's own language comes first; colours and sizes are written in, as the style sheet is refused too. */
export function fromDiskScript(): string {
  const words = JSON.stringify(FROM_DISK).replace(/</g, '\\u003c');
  return `
      if (location.protocol === 'file:') {
        var say = function () {
          if (document.getElementById('from-disk')) return;
          var words = ${words};
          if (/^tr/i.test(navigator.language)) words.reverse();
          var page = document.body.appendChild(document.createElement('main'));
          page.id = 'from-disk';
          page.style.cssText = 'position:fixed;inset:0;overflow:auto;padding:10vh 6vw;background:#ead4b2;color:#3b2218;font:18px/1.5 ${FONT_STACK.body}';
          words.forEach(function (w) {
            var part = page.appendChild(document.createElement('section'));
            part.lang = w.lang;
            part.style.cssText = 'max-width:40em;margin:0 0 2.5em';
            part.appendChild(document.createElement('h1')).textContent = w.title;
            w.lines.forEach(function (line) { part.appendChild(document.createElement('p')).textContent = line; });
          });
        };
        addEventListener('error', function (e) {
          if (!e.target || e.target.type !== 'module') return;
          if (document.body) say();
          else addEventListener('DOMContentLoaded', say);
        }, true);
      }
    `;
}

/** What stands in for the game with scripts switched off. */
export function noScriptHtml(): string {
  return LANGS.map(([lang, table]) => `<p lang="${lang}">${table['app.noScript']}</p>`).join('');
}
