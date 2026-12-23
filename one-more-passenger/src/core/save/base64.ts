// The core has no browser, so it cannot use btoa. Letters that survive everywhere: no +, / or =.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function encode(json: string): string {
  const text = json.replace(/[^\x00-\x7f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  let out = '';
  for (let i = 0; i < text.length; i += 3) {
    const left = text.length - i;
    const bits = (text.charCodeAt(i) << 16) | ((left > 1 ? text.charCodeAt(i + 1) : 0) << 8) | (left > 2 ? text.charCodeAt(i + 2) : 0);
    for (let k = 0; k < Math.min(4, left + 1); k++) out += LETTERS[(bits >> (18 - 6 * k)) & 63];
  }
  return out;
}

export function decode(code: string): string {
  let out = '';
  let bits = 0;
  let n = 0;
  for (const c of code) {
    const x = LETTERS.indexOf(c);
    if (x < 0) throw new Error('strange letter');
    bits = (bits << 6) | x;
    n += 6;
    if (n < 8) continue;
    n -= 8;
    out += String.fromCharCode((bits >> n) & 255);
    bits &= (1 << n) - 1;
  }
  return out;
}
