/** Splits a script into code, comments and strings, without needing a full parser. Lines and columns stay where they are. */
const BEFORE_REGEX = /(^|[=(,;:!&|?{}[\]+\-*%~^<>]|=>|\b(return|typeof|case|in|of|do|else|void|delete))\s*$/;

/** @returns {{ code: string, strings: { text: string, line: number, start: number, end: number, head: number }[], noComments: string }}  code: comments and the insides of strings are blank */
export function scan(src) {
  const code = [...src], text = [...src], strings = [], depth = []; let i = 0, line = 1; code.length = text.length = src.length;
  for (let k = 0; k < src.length; k++) code[k] = text[k] = src[k];
  const blank = (list, a, b) => { for (let k = a; k < b; k++) if (list[k] !== '\n') list[k] = ' '; };
  const lineAt = p => { let n = 1; for (let k = src.indexOf('\n'); k >= 0 && k < p; k = src.indexOf('\n', k + 1)) n++; return n; };
  const template = (from, head) => { // from: first character after ` or }; head: start of the whole text
    let k = from; while (k < src.length && src[k] !== '`' && !(src[k] === '$' && src[k + 1] === '{')) k += src[k] === '\\' ? 2 : 1;
    strings.push({ text: src.slice(from, k), line: lineAt(from), start: from, end: k, head }); blank(code, from, k);
    if (src[k] === '$') { depth.push([0, head]); return k + 2; } return k + 1;
  };
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { let k = src.indexOf('\n', i); if (k < 0) k = src.length; blank(code, i, k); blank(text, i, k); i = k; }
    else if (c === '/' && d === '*') { let k = src.indexOf('*/', i + 2); k = k < 0 ? src.length : k + 2; blank(code, i, k); blank(text, i, k); i = k; }
    else if (c === '"' || c === "'") { let k = i + 1; while (k < src.length && src[k] !== c && src[k] !== '\n') k += src[k] === '\\' ? 2 : 1; strings.push({ text: src.slice(i + 1, k), line: lineAt(i), start: i + 1, end: k, head: i + 1 }); blank(code, i + 1, k); i = k + 1; }
    else if (c === '`') i = template(i + 1, i + 1);
    else if (c === '{' && depth.length) { depth.at(-1)[0]++; i++; }
    else if (c === '}' && depth.length) { if (depth.at(-1)[0] === 0) i = template(i + 1, depth.pop()[1]); else { depth.at(-1)[0]--; i++; } }
    else if (c === '/' && BEFORE_REGEX.test(code.slice(Math.max(0, i - 40), i).join(''))) { let k = i + 1, set = false; while (k < src.length && src[k] !== '\n' && (set || src[k] !== '/')) { if (src[k] === '[') set = true; else if (src[k] === ']') set = false; k += src[k] === '\\' ? 2 : 1; } blank(code, i + 1, k); i = k + 1; }
    else i++;
  }
  return { code: code.join(''), strings, noComments: text.join(''), line };
}
