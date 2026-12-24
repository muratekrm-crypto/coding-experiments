'use strict';
/* ekle.js — Ekle sayfası. Katalog: tür → model → renk → desen → desen stili → kumaş → dolap.
   Aynı ekran saatleri de kurar ve dolaptaki parçayı düzenler. En altta yazarak ya da fotoğrafla ekleme kutusu durur. */

/* ================= katalog ================= */
/* Kapak resimlerindeki sıra: TURLER[i].i, SAATLER_BILINEN dizini, Saat.BAS sırası */
const TURLER = Object.entries(K.TUR).flatMap(([kat, S]) => Object.keys(S).map(sekil => ({ kat, sekil }))).map((t, i) => ({ ...t, i }));
const kapak = (tur, i) => `<span class="kapak ${tur}" style="--x:${i % 10};--y:${Math.floor(i / 10)}" aria-hidden="true"></span>`;
const turAdi = p => B.SEKIL[p.kat]?.[p.sekil] || p.sekil;
/* Seçilen giyim tarzında az rastlanan türler bölümün sonuna geçer, silinmez */
const SONA = { 'erkek giyim': /^(bluz|askili|crop|tunik|ferace|etek|elbise|mayo|topuklu|babet|cizme|sal$|fular)/, 'kadın giyim': /^(kravat|papyon|takim)/ };
const BOLUM_SIRA = ['ÜST', 'KAT', 'DIŞ', 'ALT', 'TEK', 'AYK', 'AKS', 'SAAT'], BOLUM_AD = { ÜST: 'Üst', KAT: 'Kazak, ceket', DIŞ: 'Dış giyim', ALT: 'Alt', TEK: 'Elbise, takım', AYK: 'Ayakkabı', AKS: 'Aksesuar', SAAT: 'Saat' };
const ONE_CIKAN_SAAT = [0, 2, 3, 5, 8, 12, 25, 30, 34, 37, 39, 43, 53, 55];
function katalogCiz() {
  const say = {}; for (const p of D.parcalar) if (p.kat !== 'SAAT') say[p.sekil] = (say[p.sekil] || 0) + p.adet;
  icerik($('#e-bolumler'), BOLUM_SIRA.map(k => `<button type="button" data-is="bolumeGit" data-d="${k}">${BOLUM_AD[k]}</button>`).join(''));
  const son = SONA[D.profil.tarz], tur = t => `<li><button type="button" class="tur" data-is="turAc" data-d="${t.sekil}">${kapak('tur-kapak', t.i)}<span class="ad">${esc(turAdi(t))}</span>${say[t.sekil] ? `<span class="adet">Dolabında ${say[t.sekil]}</span>` : ''}</button></li>`;
  const saat = i => { const m = SAATLER_BILINEN[i]; return `<li><button type="button" class="tur" data-is="saatAc" data-d="${i}">${kapak('saat-kapak', i)}<span class="ad">${esc(m.m)}</span><span class="adet">${esc(m.ad)}</span></button></li>`; };
  yama($('#e-turler'), BOLUM_SIRA.map(k => {
    const l = TURLER.filter(t => t.kat === k); if (son) l.sort((a, b) => son.test(a.sekil) - son.test(b.sekil));
    return [k, k === 'SAAT' ? `<section><h2 id="bolum-SAAT">Saatler</h2><ul class="turler">${ONE_CIKAN_SAAT.slice(0, 8).map(saat).join('')}</ul><div class="dugmeler"><a class="dugme" href="#ekle-saat">${SAATLER_BILINEN.length} saatin hepsi</a><button type="button" class="metin-dugme" data-is="saatKur">Listede yoksa kendin kur</button></div></section>` : `<section><h2 id="bolum-${TURLER.findIndex(t => t.kat === k)}" data-bolum="${k}">${B.KAT[k].cok}</h2><ul class="turler">${l.map(tur).join('')}</ul></section>`];
  }));
}
/* Arama: "siyah beyaz çizgili kazak", "tissot", "süet bot" */
const saatAra = m => { const s = K.yalin(m).split(' ').filter(Boolean); return s.length ? SAATLER_BILINEN.map((x, i) => [x, i]).filter(([x]) => { const t = ' ' + K.yalin(`${x.m} ${x.ad} saat ${Saat.BAS[x.bas].ad}`); return s.every(q => t.includes(' ' + q)); }).map(x => x[1]) : []; };
let bulunan = [], aramaSaat = 0;
function katalogAra() {
  const m = $('#e-ara').value.trim(), kap = $('#e-bulunan'); $('#e-turler').hidden = $('#e-bolumler').hidden = m.length > 1; kap.hidden = m.length < 2; if (m.length < 2) { bulunan = []; return icerik(kap, ''); }
  bulunan = K.bul(m, turAdi).slice(0, 40); const s = saatAra(m).slice(0, 12);
  icerik(kap, bulunan.length || s.length ? `<p class="soluk" role="status">${bulunan.length + s.length} sonuç</p><ul class="turler">${bulunan.map((p, i) => `<li><button type="button" class="tur" data-is="bulunanAc" data-i="${i}"><span class="canli">${cizim(p, { on: 2 })}</span><span class="ad">${esc(p.ad)}</span></button></li>`).join('')}${s.map(i => `<li><button type="button" class="tur" data-is="saatAc" data-d="${i}">${kapak('saat-kapak', i)}<span class="ad">${esc(SAATLER_BILINEN[i].m)}</span><span class="adet">${esc(SAATLER_BILINEN[i].ad)}</span></button></li>`).join('')}</ul>`
    : `<p role="status">“${esc(m)}” için hazır model yok.</p><div class="dugmeler"><button type="button" class="dugme" data-is="aramaTemizle">Türlerden seç</button><button type="button" class="metin-dugme" data-is="yazarakEkle">Yazarak ekle</button></div>`);
}

/* ================= kurucu: seçilen parçanın durumu ================= */
/* E: p parça · yol adresteki bölüm · dokunulan: kişinin elle değiştirdiği alanlar · duzen: düzenlenen parçanın kimliği · yerine: kombindeki fikrin kodu
   grup: açık desen grubu · hedef: boyanan desen rengi · bilinen: hazır saat dizini · eklenen: bu ekranda eklenen sayısı */
let E = null;
const YENI_E = { dokunulan: [], duzen: '', yerine: '', grup: '', hedef: 'hex2', ana: 'hex', bilinen: -1, eklenen: 0, sonEk: '', renkAcik: false, once: null };
const ADRES = p => p.kat === 'SAAT' ? 'ekle-saat-kur' : 'ekle-' + p.sekil;
function kurucuAc(p, ek = {}) {
  let y = { ...p }; const eskiAd = p.ad;
  if (p.kat !== 'SAAT') { const m = K.modelBul(p), d = K.desenBul(p); y = { ...K.yeni(p.sekil, m), ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== '' && v !== undefined)), model: m, dstil: d || 'duz', doku: K.kumasBul(p, m) || 'duz' }; if (d && !y.hex2) y = { ...K.desenKoy(y, d), renk: p.renk, hex: p.hex, desen: p.desen };
    if (K.metalMi(p.sekil) && !p.model && K.METAL_HEX[p.metal]) y.hex = K.METAL_HEX[p.metal]; if (ek.duzen) for (const a of ['kumas', 'kalip', 'metal']) y[a] = p[a] || ''; } /* boş bırakılmış alan düzenlerken kendiliğinden dolmasın */
  else { const c = Saat.cozum(p); y = { ...y, model: c.bas, kordon: c.kayis, kadranHex: p.kadranHex || c.kadran, kasaHex: p.kasaHex || c.kasa, kayisHex: p.kayisHex || c.kayisR, bezelHex: p.bezelHex || (BEZELLI.includes(c.bas) ? c.b1 : ''), bezelHex2: p.bezelHex2 || (Saat.BAS[c.bas].gmt ? c.b2 : '') }; }
  E = { ...YENI_E, dokunulan: ['renk'], ...ek, p: y }; if (eskiAd && eskiAd !== otoAd(y)) E.dokunulan.push('ad');
  E.yol = ek.duzen ? 'ekle-duzen' : ek.yol || ADRES(y); $$('dialog[open]').forEach(d => d.close());
  if (location.hash === '#' + E.yol) gorunumAc(); else location.hash = E.yol;
}
/* Adresten açılış: #ekle-kazak, #ekle-saat-12, #ekle-saat-kur. Bilinmeyen adreste false */
function kurucuYoldan(yol) {
  if (E?.yol === yol) return true; const a = yol.slice(5), s = a.match(/^saat-(\d+)$/);
  if (s && SAATLER_BILINEN[+s[1]]) E = { ...YENI_E, dokunulan: [], bilinen: +s[1], p: { ...Saat.modelden(SAATLER_BILINEN[+s[1]]), adet: 1, not: '', yedek: '' } };
  else if (a === 'saat-kur') { const p = { kat: 'SAAT', sekil: 'klasik', model: 'celik', kordon: 'oyster', kasa: 'çelik', kasaHex: Saat.METAL.çelik, kadran: 'siyah', kadranHex: '#141416', kayis: 'metal bilezik', kayisHex: Saat.METAL.çelik, mm: 40, su: '', r: 3, metal: 'gümüş', yedek: '', not: '' }; E = { ...YENI_E, dokunulan: [], p: { ...p, ad: otoAd(p) } }; }
  else if (TURLER.some(t => t.sekil === a)) E = { ...YENI_E, dokunulan: [], p: K.yeni(a) }; else return false;
  E.yol = yol; return true;
}
const BEZELLI = ['dalgic', 'gmt', 'gmt-sol', 'krono-spor'], EKRANLI = p => !!Saat.BAS[p.model]?.e;
const otoAd = p => p.kat !== 'SAAT' ? K.adUret(p) : E?.bilinen >= 0 ? `${SAATLER_BILINEN[E.bilinen].m} ${SAATLER_BILINEN[E.bilinen].ad}` : bas([EKRANLI(p) ? p.kasa : p.kadran + ' kadranlı', kucukBas(turAdi(p)).split(',')[0] + (p.sekil === 'akilli' ? '' : ' saat')].join(' '));
const dokun = (...a) => { E.dokunulan = [...new Set([...E.dokunulan, ...a])]; }, dokunuldu = a => E.dokunulan.includes(a);
function degis(a) { E.p = { ...E.p, ...a }; if (!dokunuldu('ad')) E.p.ad = otoAd(E.p); E.sonEk = ''; kurucuCiz(); }

/* ---------- renkler ---------- */
const SIK = ['siyah', 'beyaz', 'gri', 'lacivert', 'bej', 'kahverengi', 'mavi', 'antrasit', 'krem', 'taba', 'haki', 'bordo', 'yeşil', 'kırmızı'], PALET = [...SIK, ...K.RENKLER.filter(r => !SIK.includes(r))];
const KADRAN = { siyah: '#141416', beyaz: '#f2f1ec', gümüş: '#dcdcd9', gri: '#4b4d52', lacivert: '#1b2a4e', mavi: '#24508f', 'buz mavisi': '#b9d3df', turkuaz: '#7fc4c6', yeşil: '#12503a', 'nane yeşili': '#a9c9b4', krem: '#efe6d2', şampanya: '#dcc391', kahve: '#4f3226', bordo: '#5e1a26', kırmızı: '#a3222b', pembe: '#e4a7bd', turuncu: '#d9692b', sarı: '#e3b93a' };
const KAYIS_RENK = { siyah: '#1b1b1d', 'koyu kahve': '#452b1c', kahverengi: '#6b4427', taba: '#a5662f', bal: '#c08a4e', bej: '#cdb48c', gri: '#77797d', lacivert: '#22304f', mavi: '#2f5fa0', yeşil: '#2f5a3c', haki: '#6d6a45', bordo: '#5e1a26', kırmızı: '#a8322e', turuncu: '#d9692b', beyaz: '#efeeea' };
/* tablo: {ad: hex}; hedef: yazılacak alan */
function palet(hedef, tablo, hex, { kendi = true, kisa = false } = {}) {
  const l = Object.entries(tablo), var_ = l.some(([, h]) => h === hex), acik = E.renkAcik || !kisa || l.findIndex(([, h]) => h === hex) >= 14;
  return `<div class="palet${acik ? ' acik' : ''}" role="group" aria-label="Renkler">${l.map(([ad, h]) => `<button type="button" class="boya" data-is="kRenk" data-d="${esc(ad)}" data-i="${hedef}" data-h="${h}" style="--r:${h}" aria-pressed="${h === hex}" aria-label="${esc(bas(ad))}" title="${esc(bas(ad))}"></button>`).join('')}${kendi ? `<label class="boya kendi" style="--r:${hex}" title="Kendi rengin"${var_ ? '' : ' data-secili'}><input type="color" value="${hex}" data-renk-hedef="${hedef}" aria-label="Kendi rengini seç"></label>` : ''}</div>${acik ? '' : '<button type="button" class="metin-dugme daha-renk" data-is="kRenkAc">Bütün renkler</button>'}`;
}
const renkTablosu = Object.fromEntries(PALET.map(r => [r, B.RENK[r]])), sekme = (l, secili, is) => `<div class="sekmeler" role="group">${l.map(([k, ad, hex]) => `<button type="button" data-is="${is}" data-d="${k}" aria-pressed="${k === secili}"><i style="--r:${hex}"></i>${ad}</button>`).join('')}</div>`;
function renkSec(hedef, hex, ad = '') {
  const p = E.p; dokun(hedef); if (p.kat === 'SAAT') {
    if (hedef === 'kadranHex') return degis({ kadranHex: hex, kadran: ad || K.renkAdi(hex) }); if (hedef === 'kayisHex') return degis({ kayisHex: hex, kayis: `${ad || K.renkAdi(hex)} ${Saat.KAYIS[p.kordon].soz}` }); return degis({ [hedef]: hex });
  }
  if (hedef === 'hex') { dokun('renk'); E.once = null; let y = { renk: ad || K.renkAdi(hex), hex }; if (p.dstil !== 'duz' && !dokunuldu('hex2') && !Desen.T[p.dstil].taban) y = K.desenKoy({ ...p, ...y }, p.dstil); return degis(y); }
  degis({ [hedef]: hex });
}

/* ---------- desen ---------- */
const desenGrubu = d => K.DESEN_GRUP.find(g => g[2].includes(d))?.[0] || '';
const ornekCm = d => { const t = Desen.T[d]; return t.yer ? 9 : Math.min(30, Math.max(4, Math.max(t.w, t.h || t.w) * 1.3)); };
function desenSec(d) {
  const p = E.p; if (d === 'duz') { E.grup = ''; const o = E.once; E.once = null; E.dokunulan = E.dokunulan.filter(x => !/^hex[234]$/.test(x)); return degis({ ...K.desenKoy(p, 'duz'), ...(o || {}) }); }
  const T = Desen.T[d]; if (T.taban && !E.once) E.once = { renk: p.renk, hex: p.hex }; const zemin = !T.taban && E.once ? { ...p, ...E.once } : p; if (!T.taban) E.once = null;
  E.grup = desenGrubu(d); E.hedef = 'hex2'; E.dokunulan = E.dokunulan.filter(x => !/^hex[234]$/.test(x)); degis({ ...K.desenKoy(zemin, d, '', !dokunuldu('renk')), yazi: d === 'yazi' ? p.yazi : '' });
}
/* Model değişince kişinin seçtikleri kalır, seçmedikleri modelin kendi değerini alır */
function modelSec(m) {
  const p = E.p, y = K.yeni(p.sekil, m), z = K.cizimOzelligi(m), eski = K.cizimOzelligi(p.model), k = { ...y, ad: p.ad, adet: p.adet, not: p.not, yazi: p.yazi };
  if (z.sab) { if (!eski.sab) E.sabOnce = { renk: p.renk, hex: p.hex }; Object.assign(k, { desen: 'düz', dstil: 'duz' }); }
  else if (z.met || K.metalMi(p.sekil)) Object.assign(k, z.met === eski.met || dokunuldu('renk') ? { renk: p.renk, hex: p.hex, metal: p.metal } : {});
  else { const r = eski.sab ? E.sabOnce || {} : { renk: p.renk, hex: p.hex }; Object.assign(k, dokunuldu('renk') || p.dstil !== 'duz' ? r : {}, { desen: p.desen, dstil: p.dstil, hex2: p.hex2, hex3: p.hex3, hex4: p.hex4 }); if (p.dstil !== 'duz') Object.assign(k, { renk: p.renk, hex: p.hex }); if (z.t?.b) k.hexb = p.hexb; }
  if (dokunuldu('doku') && K.kumaslar(p.sekil, m).some(x => x[0] === p.doku)) Object.assign(k, { doku: p.doku, kumas: p.kumas }); for (const a of ['kalip', 'mevsim', 'r', 'kumas', 'metal']) if (dokunuldu(a)) k[a] = p[a];
  if (E.duzen) for (const a of ['id', 'kod', 'foto', 'durum', 'giyim', 'sonGiyim', 'tahmin']) k[a] = p[a];
  degis(k);
}

/* ================= kurucunun çizimi ================= */
const secimAlani = (id, ad, l, v) => `<label class="alan" for="${id}">${ad}<select id="${id}" data-f="${id.slice(2)}">${l.map(x => { const [d, m] = Array.isArray(x) ? x : [x, x || 'Belirtme']; return `<option value="${esc(d)}"${String(d) === String(v ?? '') ? ' selected' : ''}>${esc(bas(m))}</option>`; }).join('')}</select></label>`;
const yaziAlani = (id, ad, v, ip = '', ek = '') => `<label class="alan" for="${id}">${ad}<input id="${id}" data-f="${id.slice(2)}" value="${esc(v)}" placeholder="${esc(ip)}" maxlength="${id === 'f-not' ? 200 : 80}" ${ek}></label>`;
const cip = (is, d, ad, secili, ek = '') => `<button type="button" class="cip" data-is="${is}" data-d="${esc(d)}" aria-pressed="${secili}"${ek}>${esc(ad)}</button>`;
const bolumu = (baslik, deger, html) => `<h2>${baslik}${deger ? `<span>${esc(bas(deger))}</span>` : ''}</h2>${html}`;
/* Canlı küçük resim listesi: düğmeler bir kez yazılır, resimler yerinde yenilenir */
function canliListe(kap, anahtar, baslik, deger, l) {
  icerik(kap, `<h2>${baslik}<span></span></h2><ul class="modeller" data-l="${anahtar}">${l.map(([d, ad, is]) => `<li><button type="button" data-is="${is}" data-d="${esc(d)}"><span class="canli"><canvas class="cizim" aria-hidden="true"></canvas></span>${esc(ad)}</button></li>`).join('')}</ul>`);
  $('h2 span', kap).textContent = deger; const e = [...kap.querySelectorAll('button')]; l.forEach(([, , , secili, t], i) => { if (e[i].getAttribute('aria-pressed') !== String(secili)) e[i].setAttribute('aria-pressed', secili); yenile($('canvas', e[i]), t, 3); });
}
function kurucuCiz() {
  if (!E || D.gorunum !== 'ekle') return; const p = E.p, saat = p.kat === 'SAAT', yer = saat ? 'Kutuma' : 'Dolabıma';
  yenile($('#k-buyuk'), parcaTarifi(p), 0); $('#k-ad').textContent = p.ad; $('#k-buyuk').setAttribute('aria-label', p.ad); $('#k-sahne').classList.toggle('saatli', saat);
  kagit(fon(saat ? [{ kat: 'x', hex: p.kasaHex }, { kat: 'x', hex: p.kadranHex }] : [p], saat ? p.ad : p.sekil));
  $('#k-kaydet').textContent = E.duzen ? 'Kaydet' : E.sonEk ? 'Bir tane daha ekle' : `${yer} ekle`; $('#k-don').hidden = !E.eklenen; $('#k-sonuc').textContent = E.sonEk; document.body.style.setProperty('--kalt', $('.k-alt').offsetHeight + 'px');
  (saat ? saatKurucu : giysiKurucu)(p); ayrintiCiz(p);
  const es = D.parcalar.filter(x => (saat ? x.kat === 'SAAT' : x.sekil === p.sekil) && x.id !== E.duzen), kap = $('#k-eldekiler'); kap.hidden = !es.length;
  icerik(kap, es.length ? `<h2>${saat ? 'Kutunda' : 'Dolabında'}<span>${es.length} ${saat ? 'saat' : esc(kucukBas(turAdi(p)).split(',')[0])}</span></h2><ul class="eldekiler">${es.slice(0, 24).map(x => `<li><button type="button" class="karo" data-is="parca" data-id="${esc(x.id)}" aria-label="${esc(x.ad)}">${gorsel(x, { on: 4 })}</button></li>`).join('')}</ul>` : '');
}
function giysiKurucu(p) {
  const l = K.modeller(p.kat, p.sekil), z = K.cizimOzelligi(p.model), mk = $('#k-model'), rk = $('#k-renk'), dk = $('#k-desen'), kk = $('#k-kumas');
  mk.hidden = l.length < 2; if (l.length > 1) canliListe(mk, p.sekil, 'Model', K.model(p.sekil, p.model)?.ad || '', l.map(m => [m, K.model(p.sekil, m).ad, 'kModel', m === p.model, parcaTarifi({ ...p, model: m, ...(K.cizimOzelligi(m).sab ? { dstil: 'duz', desen: 'düz' } : {}) })]));
  // renk
  rk.hidden = false; const iki = z.t?.b, ana = iki ? E.ana : 'hex';
  if (z.sab) icerik(rk, bolumu('Renk', p.renk, '<p class="soluk">Bu model tek renkte geliyor.</p>'));
  else if (z.met) icerik(rk, bolumu('Metal', p.metal, palet('metal', K.METAL_HEX, K.METAL_HEX[p.metal], { kendi: false })));
  else icerik(rk, bolumu('Renk', ana === 'hexb' ? (p.hexb ? K.renkAdi(p.hexb) : 'kendi rengi') : p.renk, (iki ? sekme([['hex', 'Gövde', p.hex], ['hexb', 'Yaka ve biye', p.hexb || p.hex]], ana, 'kAna') : '') + palet(ana, renkTablosu, ana === 'hexb' ? p.hexb || p.hex : p.hex, { kisa: true }) + (ana === 'hexb' && p.hexb ? '<button type="button" class="metin-dugme" data-is="kYakaAyni">Gövdeyle aynı olsun</button>' : '')));
  // desen
  const gr = z.sab ? [] : K.desenler(p.sekil), d = p.dstil || 'duz', acik = E.grup || (d !== 'duz' ? desenGrubu(d) : ''); dk.hidden = !gr.length;
  if (gr.length) {
    const g = gr.find(x => x[0] === acik), T = d !== 'duz' && Desen.T[d], n = T ? T.r.length : 0, hedef = 'hex' + Math.min(+E.hedef.slice(3) || 2, n + 1);
    icerik(dk, bolumu('Desen', d === 'duz' ? 'düz' : Desen.T[d].ad, `<div class="cipler">${cip('kDesen', 'duz', 'Düz', d === 'duz' && !acik)}${gr.map(x => cip('kGrup', x[0], x[1], x[0] === acik)).join('')}</div>${g ? `<h3>${esc(g[1])} desen stilleri</h3><ul class="ornekler">${g[2].map(s => { const y = s === d ? p : K.desenKoy(Desen.T[s].taban || !E.once ? p : { ...p, ...E.once }, s, '', !dokunuldu('renk') && d === 'duz'); return `<li><button type="button" data-is="kDesen" data-d="${s}" aria-pressed="${s === d}"><span class="ornek">${desenResmi(s, [y.hex, y.hex2, y.hex3, y.hex4].filter(Boolean), ornekCm(s))}</span>${esc(Desen.T[s].ad)}</button></li>`; }).join('')}</ul>` : ''}${T && acik === desenGrubu(d) ? `${d === 'yazi' ? yaziAlani('f-yazi', 'Üstünde ne yazıyor?', p.yazi, 'İSTANBUL', 'data-hemen').replace('maxlength="80"', 'maxlength="24"') : ''}<h3>Desen rengi</h3>${n > 1 ? sekme(Array.from({ length: n }, (_, i) => ['hex' + (i + 2), `${i + 1}. renk`, p['hex' + (i + 2)] || T.r[i]]), hedef, 'kHedef') : ''}${palet(hedef, renkTablosu, p[hedef] || T.r[+hedef.slice(3) - 2], { kisa: true })}` : ''}`));
  }
  // kumaş
  const km = z.sab ? [] : K.kumaslar(p.sekil, p.model); kk.hidden = km.length < 2; if (km.length > 1) icerik(kk, bolumu('Kumaş', '', `<div class="cipler">${km.map(([k, ad]) => cip('kKumas', k, ad, k === p.doku)).join('')}</div>`));
}
function saatKurucu(p) {
  const T = Saat.BAS[p.model], b = SAATLER_BILINEN[E.bilinen], mk = $('#k-model'), rk = $('#k-renk'), dk = $('#k-desen'), kk = $('#k-kumas'), elle = !b || E.elle; mk.hidden = false;
  if (b) canliListe(mk, 'saat' + E.bilinen, 'Hangisi?', bas(b.v[E.secenek || 0][0]), b.v.map((v, i) => { const q = Saat.modelden(b, v); return [i, bas(v[0]), 'kSecenek', (E.secenek || 0) === i, { saat: B.ozet({ ...q, ...(dokunuldu('kordon') ? { kordon: p.kordon, kayisHex: p.kayisHex } : {}) }) }]; }));
  else icerik(mk, bolumu('Kasa biçimi', T.ad, `<ul class="modeller basliklar">${Object.entries(Saat.BAS).map(([k, t], i) => `<li><button type="button" data-is="kBas" data-d="${k}" aria-pressed="${k === p.model}">${kapak('bas-kapak', i)}${esc(t.ad)}</button></li>`).join('')}</ul>`));
  rk.hidden = !elle; if (elle) icerik(rk, bolumu('Kasa rengi', p.kasa, `<div class="cipler">${Object.entries(Saat.METAL).filter(([k]) => k !== 'gümüş').map(([k, h]) => cip('kKasa', k, bas(k), k === p.kasa || (k === 'siyah' && p.kasa === 'siyah kasa'), ` style="--r:${h}"`)).join('')}</div>`) + (T.e ? '' : bolumu('Kadran rengi', p.kadran, palet('kadranHex', KADRAN, p.kadranHex))) + (BEZELLI.includes(p.model) ? bolumu('Çerçeve rengi', K.renkAdi(p[E.ana === 'bezelHex2' && T.gmt ? 'bezelHex2' : 'bezelHex'] || '#141416'), (T.gmt ? sekme([['bezelHex', 'Üst yarı', p.bezelHex], ['bezelHex2', 'Alt yarı', p.bezelHex2]], E.ana === 'bezelHex2' ? 'bezelHex2' : 'bezelHex', 'kAna') : '') + palet(E.ana === 'bezelHex2' && T.gmt ? 'bezelHex2' : 'bezelHex', KADRAN, p[E.ana === 'bezelHex2' && T.gmt ? 'bezelHex2' : 'bezelHex'])) : ''));
  const kayislar = Object.entries(Saat.KAYIS).filter(([k]) => (k !== 'royal' || T.entegre) && (k !== 'dijital' || T.kat === 'dijital')); if (T.entegre) kayislar.sort((a, c) => (c[0] === 'royal') - (a[0] === 'royal'));
  dk.hidden = false; icerik(dk, bolumu('Kayış', p.kayis || Saat.KAYIS[p.kordon].soz, `<div class="cipler">${kayislar.map(([k, x]) => cip('kKordon', k, x.ad, k === p.kordon)).join('')}</div>${Saat.KAYIS[p.kordon].m ? '' : `<h3>Kayış rengi</h3>${palet('kayisHex', KAYIS_RENK, p.kayisHex)}`}`));
  kk.hidden = !b || !!E.elle; if (!kk.hidden) icerik(kk, '<button type="button" class="metin-dugme" data-is="kElle">Seninki farklı mı? Kasayı ve kadranı elle ayarla</button>');
}
function ayrintiCiz(p) {
  const saat = p.kat === 'SAAT', kap = $('#k-alanlar'), k = [p.kat, p.sekil, E.duzen, E.bilinen, E.yol].join('|');
  const yap = () => (saat ? [yaziAlani('f-ad', 'Marka ve model', p.ad, 'Tissot PRX'), yaziAlani('f-mm', 'Çap, mm', p.mm || '', '40', 'inputmode="decimal"'), yaziAlani('f-su', 'Su dayanımı', p.su, '100 m'), yaziAlani('f-yedek', 'Yedek kayışlar', p.yedek, 'siyah NATO')]
    : [yaziAlani('f-ad', 'Adı', p.ad, 'Lacivert kazak'), ...(E.duzen ? [secimAlani('f-tur', 'Tür', TURLER.map(t => [t.sekil, turAdi(t)]), p.sekil)] : []), secimAlani('f-mevsim', 'Mevsim', B.MEVSIM, p.mevsim), yaziAlani('f-adet', 'Kaç tane var?', p.adet, '1', 'inputmode="numeric"'), yaziAlani('f-kalip', 'Kalıp ve boy', p.kalip, 'bol, kısa kollu')])
    .concat(['kemer', 'canta', 'capraz', 'sirtcantasi', 'gozluk'].includes(p.sekil) || saat ? [secimAlani('f-metal', saat ? 'Metal rengi' : 'Metal, toka rengi', B.METAL, p.metal)] : [], secimAlani('f-r', 'Resmiyet', B.RESMI.map((x, i) => [i, x]).slice(1), p.r), yaziAlani('f-not', 'Not', p.not, 'düğünde giyildi, dar geliyor')).join('');
  if (kap._k !== k) { kap._k = k; kap.innerHTML = yap(); if (saat && E.bilinen < 0) $('#k-ayrinti').open = true; }
  for (const e of $$('[data-f]', kap)) { const a = e.dataset.f; if (e !== document.activeElement) e.value = a === 'tur' ? p.sekil : a === 'mm' ? p.mm || '' : p[a] ?? ''; }
  $('#k-otoad').hidden = !dokunuldu('ad') || p.ad === otoAd(p); $('#k-foto').hidden = !E.duzen || !p.foto;
}
/* Elle yazılan alanlar */
function alanDegis(e) {
  const a = e.target.dataset.f, v = e.target.value; if (!a || !E) return;
  if (a === 'tur') { const o = E.p, y = K.yeni(v); E.p = { ...o, ...y, ad: o.ad, renk: o.renk, hex: o.hex, not: o.not, adet: o.adet, metal: K.metalMi(v) ? y.metal : '' }; E.grup = ''; E.dokunulan = E.dokunulan.filter(x => ['ad', 'renk', 'not', 'adet'].includes(x)); return degis({}); }
  if (a === 'yazi') return degis({ yazi: v.slice(0, 24) });
  dokun(a); degis({ [a]: a === 'adet' ? Math.max(1, Math.min(99, parseInt(v, 10) || 1)) : a === 'r' ? +v : a === 'mm' ? parseFloat(v.replace(',', '.')) || '' : v });
  if (a === 'ad' && !v.trim()) E.dokunulan = E.dokunulan.filter(x => x !== 'ad');
}

/* ================= kaydet ================= */
const ayniMi = (a, b) => a.kat === b.kat && a.sekil === b.sekil && B.kck(a.ad) === B.kck(b.ad) && B.kck(a.renk) === B.kck(b.renk) && a.mm === b.mm && (!a.model || !b.model || a.model === b.model) && (!a.dstil || !b.dstil || a.dstil === b.dstil);
function kurucuKaydet() {
  if (!E) return; if (!D.acildi) return bildir('Dolabın henüz açılmadı. Birkaç saniye sonra yeniden dene.');
  const saat = E.p.kat === 'SAAT', y = B.temizle({ ...E.p, ad: E.p.ad.trim() || otoAd(E.p), kod: E.duzen ? E.p.kod : '', foto: E.duzen ? E.p.foto || '' : '' }); if (!y) return;
  if (E.duzen) {
    const p = D.parcalar.find(x => x.id === E.duzen); if (!p) return bildir('Bu parça artık dolabında değil.');
    const a = Object.fromEntries(Object.entries(kayda(y)).filter(([k, v]) => !['tahmin', 'kod', 'foto', 'durum', 'giyim', 'sonGiyim'].includes(k) && JSON.stringify(v) !== JSON.stringify(p[k]))); if (Object.keys(a).length) parcaDegis(p, a, true);
    bildir('Kaydedildi.', { sure: 3000 }); const g = E.geri || (saat ? 'saatler' : 'dolap'); E = null; location.hash = g; return;
  }
  const { yerine } = E, es = !yerine && D.parcalar.find(x => ayniMi(x, y)); let son;
  if (es && !saat) { const adet = es.adet + y.adet, once = es.adet; son = parcaDegis(es, { adet }, true); bildir(`${es.ad}: artık ${adet} tane.`, { dugme: 'Geri al', is: () => parcaDegis(es, { adet: once }, true) }); }
  else if (es) return bildir(`${es.ad} zaten kutunda.`);
  else { son = parcaEkle({ ...y, tahmin: liste(y.tahmin).filter(t => !dokunuldu(t)) }); sayacYaz(); if (!['SAAT', 'AKS'].includes(son.kat)) D.sonEklenen = son.kod; bildir(`${son.ad} ${saat ? 'kutunda' : 'dolabında'}.`, { dugme: 'Geri al', gecici: true, is: () => { parcaSil(D.parcalar.find(x => x.id === son.id) || son); if (E) E.sonEk = ''; kurucuCiz(); } }); }
  if (yerine) { fikirYerine(yerine, son); E = null; location.hash = 'kombin'; return; }
  E.eklenen++; E.sonEk = 'Eklendi. Rengini ya da modelini değiştirip bir tane daha ekleyebilirsin.'; sesli(`${son.ad} eklendi.`); kurucuCiz();
}
const KURUCU = {
  turAc(b) { E = null; location.hash = 'ekle-' + b.dataset.d; }, saatAc(b) { E = null; location.hash = 'ekle-saat-' + b.dataset.d; }, saatKur() { E = null; location.hash = 'ekle-saat-kur'; },
  bulunanAc(b) { const p = bulunan[b.dataset.i]; if (p) kurucuAc(p); }, bolumeGit(b) { (b.dataset.d === 'SAAT' ? $('#bolum-SAAT') : $(`[data-bolum="${b.dataset.d}"]`))?.scrollIntoView({ behavior: sakin.matches ? 'auto' : 'smooth', block: 'start' }); },
  aramaTemizle() { $('#e-ara').value = ''; katalogAra(); $('#e-ara').focus(); }, yazarakEkle() { const m = $('#e-ara').value.trim(); $('#e-ara').value = ''; katalogAra(); const k = $('#yaz-kutusu'); k.open = true; if (m) $('#ekle-metin').value = m; k.scrollIntoView({ block: 'start' }); $('#ekle-metin').focus(); },
  kModel(b) { modelSec(b.dataset.d); }, kRenk(b) { const h = b.dataset.i; if (h === 'metal') { dokun('renk', 'metal'); return degis({ metal: b.dataset.d, renk: b.dataset.d, hex: b.dataset.h }); } renkSec(h, b.dataset.h, b.dataset.d); }, kRenkAc() { E.renkAcik = true; kurucuCiz(); },
  kAna(b) { E.ana = b.dataset.d; kurucuCiz(); }, kYakaAyni() { degis({ hexb: '' }); }, kDesen(b) { desenSec(b.dataset.d); }, kGrup(b) { const g = b.dataset.d; if (desenGrubu(E.p.dstil) === g) return; const l = K.desenler(E.p.sekil).find(x => x[0] === g); desenSec(l[2][0]); }, kHedef(b) { E.hedef = b.dataset.d; kurucuCiz(); },
  kKumas(b) { const k = K.kumaslar(E.p.sekil, E.p.model).find(x => x[0] === b.dataset.d); dokun('doku', 'kumas'); degis({ doku: k[0], kumas: k[2] }); }, kOtoAd() { E.dokunulan = E.dokunulan.filter(x => x !== 'ad'); degis({}); },
  kSecenek(b) { const i = +b.dataset.d, m = SAATLER_BILINEN[E.bilinen], p = E.p, q = Saat.modelden(m, m.v[i]); E.secenek = i; E.elle = false; degis({ ...q, ad: p.ad, ...(dokunuldu('kordon') ? { kordon: p.kordon, kayis: p.kayis, kayisHex: p.kayisHex } : {}), ...Object.fromEntries(['mm', 'su', 'r', 'metal', 'not', 'yedek'].filter(dokunuldu).map(a => [a, p[a]])) }); },
  kElle() { E.elle = true; kurucuCiz(); }, kBas(b) { const k = b.dataset.d, T = Saat.BAS[k], p = E.p, a = { model: k, sekil: T.kat }; if (BEZELLI.includes(k)) { a.bezelHex = p.bezelHex || '#141416'; a.bezelHex2 = T.gmt ? p.bezelHex2 || '#24508f' : ''; } else a.bezelHex = a.bezelHex2 = ''; if (T.e) a.kadran = 'ekran', a.kadranHex = '#0d0d10'; else if (p.kadran === 'ekran') a.kadran = 'siyah', a.kadranHex = '#141416'; if (!dokunuldu('kordon')) Object.assign(a, kordonla(T.entegre ? 'royal' : k === 'dijital-metal' ? 'uclu' : T.kat === 'dijital' ? 'dijital' : T.kat === 'akilli' ? 'kaucuk' : ['ince', 'romen', 'saniye', 'ayli', 'sonsuz-takvim', 'saha', 'pilot', 'krono-klasik', 'tank'].includes(k) ? 'deri' : 'oyster', { ...p, kayisHex: Saat.KAYIS[p.kordon].m ? '' : p.kayisHex })); degis(a); },
  kKasa(b) { const k = b.dataset.d, h = Saat.METAL[k]; dokun('kasa'); degis({ kasa: k === 'siyah' ? 'siyah kasa' : k, kasaHex: h, metal: { çelik: 'gümüş', 'beyaz altın': 'gümüş', platin: 'gümüş', titanyum: 'gümüş' }[k] || k, ...(Saat.KAYIS[E.p.kordon].m ? { kayisHex: h } : {}) }); },
  kKordon(b) { dokun('kordon'); degis(kordonla(b.dataset.d, E.p)); }, kKaydet: kurucuKaydet,
  kGeri() { const g = E?.duzen ? E.geri || 'dolap' : E?.yerine ? 'kombin' : 'ekle'; if (E?.duzen || E?.yerine) E = null; location.hash = g; }, kDon() { location.hash = E?.yerine ? 'kombin' : 'ekle'; }
};
/* Kayış değişince renk de uyar: bilezik kasanın metalini, deri kahverengiyi alır */
function kordonla(k, p) { const Y = Saat.KAYIS[k], metaldi = Saat.KAYIS[p.kordon]?.m; const hex = Y.m ? p.kasaHex : metaldi || !p.kayisHex ? (/^deri|timsah/.test(k) ? '#6b4427' : '#1b1b1d') : p.kayisHex; return { kordon: k, kayisHex: hex, kayis: Y.m ? Y.soz : `${Object.entries(KAYIS_RENK).find(x => x[1] === hex)?.[0] || K.renkAdi(hex)} ${Y.soz}` }; }

/* ---------- saat listesi ---------- */
function saatListesiCiz() {
  const m = $('#s-ara').value.trim(), i = m ? saatAra(m) : SAATLER_BILINEN.map((_, n) => n), g = {}; for (const n of i) (g[SAATLER_BILINEN[n].m] ||= []).push(n);
  const var_ = new Set(D.parcalar.filter(p => p.kat === 'SAAT').map(p => Saat.bilinen(p)).filter(Boolean));
  icerik($('#s-liste'), `<ul class="turler">${i.map(n => { const x = SAATLER_BILINEN[n]; return `<li><button type="button" class="tur" data-is="saatAc" data-d="${n}">${kapak('saat-kapak', n)}<span class="ad">${esc(x.m)}</span><span class="adet">${esc(x.ad)}${var_.has(x) ? '. Kutunda' : ''}</span></button></li>`; }).join('')}</ul>${i.length ? '' : `<p role="status">Listede yok.</p>`}<div class="dugmeler"><button type="button" class="dugme" data-is="saatKur">Kendi saatini kur</button></div>`);
}

/* ================= yazarak ya da fotoğrafla ekle ================= */
const kutu = { fotolar: [], c: null, o: null };
function fotoSec(dosyalar) {
  const ust = D.limit?.images?.maxCount;
  if (!ust) return bildir('Bu görünümde fotoğraf gönderilemiyor. Yazarak anlatabilirsin.');
  const l = [...dosyalar].filter(d => /^image\//.test(d.type)), yer = ust - kutu.fotolar.length;
  if (!l.length) return bildir(HATA.foto);
  if (l.length > yer) bildir(`Bir seferde en çok ${ust} fotoğraf gider. İlk ${ust} tanesi alındı; kalanları sonra ekle.`);
  kutu.fotolar.push(...l.slice(0, yer).map(dosya => ({ dosya, url: URL.createObjectURL(dosya) }))); fotolarCiz();
}
function fotolarCiz() { const u = $('#ekle-fotolar'); u.hidden = !kutu.fotolar.length; u.innerHTML = kutu.fotolar.map((f, i) => `<li><img src="${f.url}" alt="Seçilen fotoğraf ${i + 1}"><button type="button" data-is="fotoCikar" data-i="${i}" aria-label="${i + 1}. fotoğrafı çıkar">${ikon('kapat')}</button></li>`).join(''); }

async function ekle() {
  const k = kutu, alan = $('#ekle-metin'), metin = alan.value.trim();
  if (k.c) return;
  if (!metin && !k.fotolar.length) { alan.focus(); k.o = { hata: 'Önce birkaç parça yaz ya da fotoğraf ekle.' }; return ekleCiz(); }
  if (!D.acildi) { k.o = { hata: 'Dolabın henüz açılmadı. Birkaç saniye sonra yeniden dene.' }; return ekleCiz(); }
  const o = k.o = { tur: 0, eklenen: [], degisen: 0, tekrar: 0, durum: [], silinen: [], profil: false, sorular: [], not: '', okunuyor: true }, satirlar = [], c = k.c = { dur() { c.durdu = true; } };
  ekleCiz();
  try {
    const gorseller = []; for (const f of k.fotolar) gorseller.push(await fotoAc(f.dosya));
    const images = []; for (const g of gorseller) images.push(await fotoKucult(g));
    const satir = s => {
      if (s.tip === 'parca' || s.tip === 'saat') {
        const p = B.temizle({ ...s, kod: '', foto: '' }); if (!p) return;
        const es = o.eklenen.find(x => ayniMi(x, p));
        if (es) { const adet = es.adet + p.adet; satirlar.push(parcaDegis(es, { adet })); es.adet = adet; return; }
        const kayitli = D.parcalar.find(x => ayniMi(x, p)); if (kayitli) { o.tekrar++; satirlar.push(kayitli); return; }
        const y = parcaEkle(p); o.eklenen.push(y); satirlar.push(y);
        const g = gorseller[Math.round(+s.foto) - 1], kirpik = g && varlik && fotoKirp(g, s.kutu); if (kirpik) fotoBagla(y, kirpik);
      } else if (s.tip === 'durum') { const p = bak(B.kodBul(s.kod)), d = p && (p.kat === 'SAAT' ? B.SAAT_DURUM : B.DURUM).find(x => x === B.kck(s.durum)); if (d) { durumDegis([p], d); o.durum.push(`${p.ad}: ${d}`); } }
      else if (s.tip === 'degis') { const p = bak(B.kodBul(s.kod)); if (p) { const { tip, kod, ...a } = s; parcaDegis(p, a); o.degisen++; } }
      else if (s.tip === 'sil') { const p = bak(B.kodBul(s.kod)); if (p && !o.silinen.some(x => x.id === p.id)) { parcaSil(p); o.silinen.push(p); } }
      else if (s.tip === 'profil') profilEkle(s, o);
      else if (s.tip === 'soru' && o.sorular.length < 3) { const se = liste(s.secenekler).filter(x => x?.ad && x.degis && typeof x.degis === 'object').slice(0, 4), p = satirlar[Math.round(+s.sira) - 1] || bak(B.kodBul(s.kod)); if (se.length > 1 && p) o.sorular.push({ p, soru: B.kis(s.soru, 200), se }); }
      else if (s.tip === 'not') o.not = B.kis(s.metin, 300);
      ekleCiz();
    };
    /* Uzun listede cevap sınıra takılıp kesilebilir: yeni parça geldikçe kaldığı yerden sürer */
    let r, once;
    do {
      once = o.eklenen.length; satirlar.length = 0;
      const kayitli = [...D.parcalar, ...o.eklenen.filter(x => !D.parcalar.some(p => p.id === x.id))];
      r = await akit(c, B.ekleIstegi({ metin: metin.slice(0, 40000), fotoSayisi: images.length, parcalar: kayitli, son: once ? o.eklenen[once - 1].ad : '' }), satir, images.length ? { images } : {});
      o.uzun = r.truncated; ekleCiz();
    } while (r.truncated && o.eklenen.length > once && ++o.tur < 8);
    if (r.truncated) o.hata = 'Liste uzundu, hepsi sığmadı. “Oku ve ekle” düğmesine bir daha bas; yalnızca kalanlar eklenir.';
    else if (!(o.eklenen.length || o.degisen || o.tekrar || o.durum.length || o.silinen.length || o.profil || o.sorular.length)) o.hata = 'Değişen bir şey bulamadım. Yazdığın kutuda duruyor; istersen daha açık yazıp bir daha dene.';
    else { alan.value = ''; k.fotolar.forEach(f => URL.revokeObjectURL(f.url)); k.fotolar = []; fotolarCiz(); }
  } catch (e) { if (e?.code !== 'cancelled') o.hata = hataMetni(e) + (o.eklenen.length ? ' Eklenenler duruyor; kalanları yeniden yaz.' : ''); else if (o.eklenen.length) o.hata = 'Durdurdun. Eklenenler duruyor.'; }
  if (o.eklenen.length) sayacYaz();
  if (sira.length) { o.kayit = true; ekleCiz(); await bosalt(); }
  o.okunuyor = false; k.c = null; ekleCiz(); ciz();
}
function profilEkle(s, o) {
  const y = { ...D.profil }; let n = 0;
  for (const [a] of B.PROFIL) { const v = B.kis(s[a], 60); if (v && v !== y[a]) { y[a] = v; n++; } }
  for (const [a] of B.TERCIH) { const v = B.kis(s[a], 200); if (v && !B.kck(y[a]).includes(B.kck(v))) { y[a] = [y[a], v].filter(Boolean).join(', ').slice(0, 300); n++; } }
  if (n) { D.profil = y; o.profil = true; belgeYaz('profil', y); profilDoldur(); }
}
function ekleCiz() {
  const o = kutu.o || {}, m = []; $('#ekle-oku').disabled = !!o.okunuyor;
  if (o.kayit && o.okunuyor) m.push('<p>Okudum, dolabına kaydediyorum.</p>');
  else if (o.okunuyor) m.push(`<div class="dugmeler"><p>${o.eklenen.length ? esc(say(o.eklenen)) + (o.uzun ? ' okundu. Listen uzun, kalanına geçiyorum.' : ' okundu') : 'Okuyorum. İlk satır bir dakikayı bulabilir; ilk seferde Claude izin ister.'}</p><button type="button" class="metin-dugme" data-is="ekleDur">Durdur</button></div>`);
  else if (o.eklenen) {
    const s = [o.eklenen.length > 0 && `${say(o.eklenen)} eklendi.`, o.degisen && `${o.degisen} parça güncellendi.`, o.tekrar && `${o.tekrar} parça zaten kayıtlıydı.`, o.durum.length && o.durum.join(', ') + '.', o.profil && 'Profiline de not aldım.', o.not].filter(Boolean).join(' ');
    if (s) m.push(`<p>${esc(s)}</p>`);
    if (o.eklenen.length) m.push(`<ul class="eldekiler">${o.eklenen.slice(0, 40).map(p => bak(p.kod) || p).map(p => `<li><button type="button" class="karo" data-is="parca" data-id="${esc(p.id)}" aria-label="${esc(p.ad)}">${gorsel(p)}</button></li>`).join('')}</ul><p class="not">Rengi ya da modeli tutmayanın üstüne bas, “Düzenle” ile değiştir.</p>`);
    o.silinen.forEach((p, i) => m.push(`<div class="dugmeler"><p>${esc(p.ad)} dolaptan çıktı.</p><button type="button" class="metin-dugme" data-is="silGeri" data-i="${i}">Geri al</button></div>`));
    o.sorular.forEach((q, i) => m.push(`<div class="soru"><p>${esc(q.soru)}</p><div class="dugmeler">${q.se.map((x, j) => `<button type="button" class="dugme" data-is="cevap" data-i="${i}" data-d="${j}" aria-pressed="${q.secim === j}">${esc(B.kis(x.ad, 40))}</button>`).join('')}</div></div>`));
  }
  if (o.hata) m.push(`<p class="sorun" role="alert">${esc(o.hata)}</p>`);
  icerik($('#ekle-sonuc'), m.join(''));
}
function ekleBaslat() {
  const f = $('#ekle-formu'), t = $('#ekle-metin');
  f.addEventListener('submit', e => { e.preventDefault(); ekle(); });
  $('#ekle-foto').onchange = e => { fotoSec(e.target.files); e.target.value = ''; };
  t.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ekle(); } });
  t.addEventListener('paste', e => { if (e.clipboardData?.files.length) fotoSec(e.clipboardData.files); });
  f.addEventListener('dragover', e => e.preventDefault());
  f.addEventListener('drop', e => { if (e.dataTransfer?.files.length) { e.preventDefault(); fotoSec(e.dataTransfer.files); } });
  $('#e-ara').addEventListener('input', () => { clearTimeout(aramaSaat); aramaSaat = setTimeout(katalogAra, 160); }); $('#s-ara').addEventListener('input', saatListesiCiz);
  /* Kendi rengin: sürüklerken yalnız büyük resim, bırakınca hepsi yenilenir */
  let renkSaat = 0; const g = $('#e-kurucu');
  g.addEventListener('input', e => {
    const h = e.target.dataset.renkHedef; if (h) { const v = e.target.value; yenile($('#k-buyuk'), parcaTarifi({ ...E.p, [h]: v }), 0); e.target.parentElement.style.setProperty('--r', v); clearTimeout(renkSaat); renkSaat = setTimeout(() => renkSec(h, v), 500); return; }
    if (e.target.dataset.hemen !== undefined || e.target.dataset.f === 'ad') alanDegis(e);
  });
  g.addEventListener('change', e => { const h = e.target.dataset.renkHedef; if (h) { clearTimeout(renkSaat); renkSec(h, e.target.value); } else if (e.target.dataset.f && e.target.dataset.f !== 'ad' && e.target.dataset.hemen === undefined) alanDegis(e); });
  $('#k-form').addEventListener('submit', e => { e.preventDefault(); kurucuKaydet(); });
}
