// Renders an HTML proof with the built fonts. node shot.cjs <proof> [out.png]; proofs live in proofs() below.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const dir = process.env.FONT_DIR || path.join(__dirname, '../../assets/font');
const f = n => fs.readFileSync(path.join(dir, n + '.woff2')).toString('base64');
const css = `@font-face{font-family:TD;src:url(data:font/woff2;base64,${f('TabelaDisplay')})}@font-face{font-family:TT;src:url(data:font/woff2;base64,${f('TabelaText')})}
*{margin:0;padding:0;box-sizing:border-box}body{background:#FFF3DC;color:#2B1638;width:1500px}.d{font-family:TD}.t{font-family:TT}.p{padding:24px 30px}
.y{background:#FFC42E}.r{background:#E8432E;color:#FFF3DC}.g{display:flex;flex-wrap:wrap}.g span{border:1px solid #2b163822;text-align:center;line-height:1.2}`;
const grid = (cls, chars, size, w) => `<div class="${cls} g p" style="font-size:${size}px">${[...chars].map(c => `<span style="width:${w}px">${c.replace('<', '&lt;').replace('&', c === '&' ? '&amp;' : '&')}</span>`).join('')}</div>`;
const UP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', LO = 'abcdefghijklmnopqrstuvwxyz', DG = '0123456789', TR = 'ÇĞİÖŞÜçğıöşü';
const SY = `.,;:!?'"‘’“”()/\\+−-–—×%&#@*=<>…·•°→←\u20af÷`;
const line = (cls, px, t) => `<div class="${cls}" style="font-size:${px}px;line-height:1.15;white-space:nowrap">${t}</div>`;
const words = ['ONE MORE PASSENGER', 'Pull away!', '1,000,000', '999,999', 'There is always room for one more', 'İNECEK VAR!', 'Greased Sill', '\u20af 1,250  \u20af 40'];
const P = {
  dcaps: () => grid('d', UP, 200, 240), dlow: () => grid('d', LO, 200, 240), ddig: () => grid('d', DG + TR, 200, 240), dsym: () => grid('d', SY, 160, 180),
  tcaps: () => grid('t', UP, 200, 240), tlow: () => grid('t', LO, 200, 240), tdig: () => grid('t', DG + TR, 200, 240), tsym: () => grid('t', SY, 160, 180),
  dwords: () => ['p', 'p y', 'p r'].map((c, i) => `<div class="${c}">` + (i === 0 ? line('d', 130, words[0]) + line('d', 160, words[2] + ' ' + words[1].slice(0, 0)) + line('d', 160, words[3]) + line('d', 130, words[1] + ' ' + words[6]) : i === 1 ? line('d', 130, words[5]) + line('d', 84, words[4]) : line('d', 100, words[7]) + line('d', 90, 'WE ARE FULL · ŞİŞLİ → KÖY')) + '</div>').join(''),
  twords: () => ['p', 'p y', 'p r'].map((c, i) => `<div class="${c}">` + (i === 0 ? line('t', 110, words[0]) + line('t', 110, words[2] + ' ' + words[3]) + line('t', 110, words[1] + ' ' + words[6]) : i === 1 ? line('t', 110, words[5]) + line('t', 84, words[4]) : line('t', 90, words[7]) + line('t', 80, 'We are full · Şişli → Köy')) + '</div>').join(''),
  sizes: () => ['p', 'p y', 'p r'].map(c => `<div class="${c}" style="display:flex;gap:40px">` + ['d', 't'].map(k => `<div style="width:700px">` + [64, 32, 20, 16].map(z => words.filter((w, i) => z < 64 || [0, 1, 2].includes(i)).reduce((a, w) => (z < 32 ? (a[a.length - 1] += (a[a.length - 1] ? ' &nbsp; ' : '') + w) : a.push(w), a), ['']).map(w => `<div class="${k}" style="font-size:${z}px;line-height:1.3">${w}</div>`).join('')).join('') + '</div>').join('') + '</div>').join(''),
  para: () => `<div class="p t" style="font-size:16px;line-height:1.35;width:760px">Pack my box with five dozen liquor jugs. The quick brown fox jumps over the lazy dog. Sphinx of black quartz, judge my vow. 0123456789 · 1,250 fares, +3% room (up to 5). Pijamalı hasta yağız şoföre çabucak güvendi. Öküz ajan hapse düştü yavrum, ocağı felç gibi. “Move along!” the auntie’s bags said—twice. Greased Sill: the next three shoves slide in. Illicit Iıİi lil 1Il O0 rn m cl d.</div><div class="p t" style="font-size:20px;line-height:1.35;width:900px">Pack my box with five dozen liquor jugs. The quick brown fox jumps over the lazy dog. Sphinx of black quartz, judge my vow. 0123456789 · 1,250 fares, +3% room (up to 5). Pijamalı hasta yağız şoföre çabucak güvendi.</div><div class="p d" style="font-size:44px;line-height:1.2">Pack my box with five dozen liquor jugs. The quick brown fox jumps over the lazy dog. Sphinx of black quartz, judge my vow. PIJAMALI HASTA YAĞIZ ŞOFÖRE ÇABUCAK GÜVENDİ</div>`,
  kern: () => ['d', 't'].map(k => `<div class="p ${k}" style="font-size:52px;line-height:1.2">AVATAR TAVLA LTD. WATT YAYA PATIKA AWAY FAR, TOP. VAY! To Te Ty Ta Yo Ya We Va Vo Wa P. T, F. L’A r, r. y. v, w. ry fa ff ft tt rt ry av ay ow oy ve ke xo kz LY LT KO RT RY DA OA AO TOTO 47 71 17 “A” ‘T’ (J) (O) f” f’ l’a d’A</div>`).join(''),
  text: () => `<div class="p ${process.argv[4] || 'd'}" style="font-size:${process.argv[5] || 160}px;line-height:1.1">${process.argv[6] || ''}</div>`,
};
(async () => {
  const b = await chromium.launch(); const which = process.argv[2].split(','); const page = await b.newPage({ viewport: { width: 1500, height: 400 }, deviceScaleFactor: +(process.env.DPR || 1) });
  for (const w of which) {
    await page.setContent(`<meta charset=utf8><style>${css}</style><body>${P[w]()}`); await page.evaluate(() => document.fonts.ready);
    const out = process.argv[3] && which.length === 1 ? process.argv[3] : path.join(__dirname, 'work', w + '.png'); await page.screenshot({ path: out, fullPage: true });
  }
  await b.close();
})();
