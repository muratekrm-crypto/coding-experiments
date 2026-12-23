// Draws assets/font/specimen.png from the built fonts. node specimen.cjs
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '../../assets/font');
const f = n => fs.readFileSync(path.join(dir, n + '.woff2')).toString('base64');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const SET = ['ABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZ', 'abcçdefgğhıijklmnoöpqrsştuüvwxyz', `0123456789 .,;:!?'"‘’“”()/\\`, '+−-–—×÷%&#@*=<>…·•° →← \u20af'];
const words = ['ONE MORE PASSENGER', 'Pull away!', '1,000,000', '999,999', 'There is always room for one more', 'İNECEK VAR!', 'Greased Sill', '\u20af 1,250'];
const tag = (name, note, price, r, bg) => `<div class="tag" style="transform:rotate(${r}deg);background:${bg}"><i></i><div class="d" style="font-size:42px;line-height:1;white-space:nowrap">${name}</div><div style="font-size:20px;line-height:1.3;margin:10px 0 14px">${note}</div><div class="d" style="font-size:52px;line-height:1;white-space:nowrap">${price}</div></div>`;
const fall = (c, z) => `<div class="${c}" style="font-size:${z}px;line-height:1.34">${(z > 40 ? words.slice(0, 3) : z > 24 ? words.slice(0, 7) : words).map(esc).join(z > 40 ? '<br>' : ' &nbsp; ')}</div>`;
const html = `<meta charset=utf8><style>
@font-face{font-family:"Tabela Display";src:url(data:font/woff2;base64,${f('TabelaDisplay')})}@font-face{font-family:"Tabela Text";src:url(data:font/woff2;base64,${f('TabelaText')})}
*{margin:0;box-sizing:border-box}body{width:1600px;background:#FFF3DC;color:#2B1638;font-family:"Tabela Text"}.d{font-family:"Tabela Display"}
section{padding:56px 80px}.tag{position:relative;width:330px;padding:54px 24px 26px;border-radius:14px;border:7px solid #2B1638;color:#2B1638}
.tag i{position:absolute;left:50%;top:14px;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:#12A6A0;border:6px solid #2B1638}
h2{font:400 20px "Tabela Text";margin-bottom:14px;color:#E8432E}</style>
<section style="background:#FFC42E;padding-bottom:40px"><div class="d" style="font-size:372px;line-height:.86;color:#E8432E;text-shadow:9px 8px 0 #2B1638;letter-spacing:4px;white-space:nowrap">TABELA</div>
<div style="font-size:34px;margin-top:26px">A sign painter’s alphabet, drawn in code for One More Passenger</div></section>
<section><div class="d" style="font-size:296px;line-height:1;white-space:nowrap">1,000,000</div><div class="d" style="font-size:228px;line-height:1.08;white-space:nowrap;color:#E8432E">0123456789</div></section>
<section style="background:#E8432E;color:#FFF3DC"><div class="d" style="font-size:214px;line-height:1.08;white-space:nowrap">İNECEK VAR!</div><div class="d" style="font-size:78px;line-height:1.3;white-space:nowrap;color:#FFC42E">There is always room for one more</div></section>
<section style="background:#12A6A0;display:flex;justify-content:space-between;padding:64px 80px">${tag('Greased Sill', 'The next three shoves slide in.', '\u20af 250', -2.5, '#FFF3DC')}${tag('Şoför’s Horn', 'Everybody breathe out!', '\u20af 1,250', 1.6, '#FFC42E')}${tag('Second Belly', '+40% room, no questions asked.', '\u20af 98,700', -1, '#FF8FA3')}${tag('Evil Eye', 'Saves one burst each trip.', '\u20af 777', 2.2, '#FFF3DC')}</section>
<section><h2>Tabela Display</h2><div class="d" style="font-size:66px;line-height:1.18">${SET.map(esc).join('<br>')}</div></section>
<section style="background:#FFC42E"><h2 style="color:#2B1638">Tabela Text</h2><div style="font-size:62px;line-height:1.22">${SET.map(esc).join('<br>')}</div></section>
<section style="display:grid;grid-template-columns:1fr 1fr;gap:56px">${['d', 't'].map(c => `<div><h2>${c === 'd' ? 'Display' : 'Text'} at 64, 32, 20 and 16 px</h2>${[64, 32, 20, 16].map(z => fall(c, z)).join('<div style="height:16px"></div>')}</div>`).join('')}</section>
<section style="padding-top:0;display:grid;grid-template-columns:1fr 1fr;gap:56px;font-size:16px;line-height:1.45"><p>Pack my box with five dozen liquor jugs. The quick brown fox jumps over the lazy dog. Sphinx of black quartz, judge my vow. “Move along!” said the auntie’s bags—twice. 1,250 fares × 3 = 3,750 (about 100% more than yesterday).</p><p>Pijamalı hasta yağız şoföre çabucak güvendi. Öküz ajan hapse düştü yavrum, ocağı felç gibi. Fahiş bluz güvencesi yıkımla çöktü. Iı İi Il1 O0 rn m: ışık, ilik, ılık.</p></section>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(dir, 'specimen.png'), fullPage: true }); await b.close(); })();
