'use strict';
/* resim.js — gerçekçi çizimleri sayfaya koyar. HTML metinleri <canvas data-g="N"> taşır; N, çizilecek şeyin tarifidir.
   Tuval ekrana yaklaşınca boyanır, biten resim bellekte tutulur: liste yeniden yazılınca göz kırpmaz. */
const piksel = () => Math.min(2, devicePixelRatio || 1);
const tuvalYap = (w, h) => { const t = document.createElement('canvas'); t.width = Math.max(1, Math.round(w)); t.height = Math.max(1, Math.round(h)); return t; };

/* ---------- tarifler ---------- */
const tarifler = [], tarifNo = new Map();
function tarif(t) { const k = JSON.stringify(t); let n = tarifNo.get(k); if (n === undefined) { n = tarifler.push(t) - 1; tarifNo.set(k, n); } return n; }
/* Sahnedeki parça: kıyafette model ve boya, saatte kaydın kendisi */
function sahneOgesi(p, icinde = false, kod = p.kod) {
  const { kat, sekil } = p; if (kat === 'SAAT') return { kod, kat, sekil, p: B.ozet(p) };
  const q = K.secim(p); return q && { kod, kat, sekil, ...q, ...(icinde ? { icinde: true } : {}) };
}
const parcaTarifi = p => p.kat === 'SAAT' ? { saat: B.ozet(p) } : { giysi: K.secim(p) };
/* hiza: ust askıda, alt rafta, boş ortada; on: boyama sırası, küçük olan önce */
const cizim = (p, { hiza = '', ad = '', sinif = '', on = 1 } = {}) => `<canvas class="cizim${sinif ? ' ' + sinif : ''}" data-g="${tarif(parcaTarifi(p))}"${hiza ? ` data-h="${hiza}"` : ''}${on === 1 ? '' : ` data-on="${on}"`} ${ad ? `role="img" aria-label="${esc(ad)}"` : 'aria-hidden="true"'}></canvas>`;
const gorsel = (p, ek = {}) => p.foto ? `<img class="cizim" src="/_blob/${esc(p.foto)}" alt="" loading="lazy" data-yedek="${esc(p.kod)}">` : cizim(p, ek);
/* Küçük bütün kombin: l parçalar, ic içine sokulan kodlar */
const kombinResmi = (l, ic = []) => `<canvas class="cizim" data-g="${tarif({ kombin: l.map(p => sahneOgesi(p, ic.includes(p.kod))).filter(Boolean) })}" aria-hidden="true"></canvas>`;
const desenResmi = (stil, renkler, cm) => `<canvas class="cizim" data-g="${tarif({ desen: stil, renkler, cm })}" aria-hidden="true"></canvas>`;
/* Fotoğraf yüklenemezse çizime dön */
document.addEventListener('error', e => { const k = e.target.dataset?.yedek, p = k && bak(k); if (p) e.target.outerHTML = cizim(p); }, true);

/* ---------- boyama ---------- */
const resimler = new Map(), RESIM_SINIR = 14e6; /* bellekte tutulan toplam piksel */
let resimAlani = 0;
function sakla(k, t) {
  resimler.set(k, t); resimAlani += t.width * t.height;
  for (const [e, r] of resimler) { if (resimAlani < RESIM_SINIR || e === k) break; resimler.delete(e); resimAlani -= r.width * r.height; }
  return t;
}
/* W×H kutuya sığdırır; oran korunur */
function sigdir(kaynak, W, H, hiza) {
  const t = tuvalYap(W, H), o = Math.min(W / kaynak.width, H / kaynak.height), w = kaynak.width * o, h = kaynak.height * o, x = t.getContext('2d'); x.imageSmoothingQuality = 'high';
  x.drawImage(kaynak, (W - w) / 2, hiza === 'ust' ? 0 : hiza === 'alt' ? H - h : (H - h) / 2, w, h); return t;
}
const giysiBoyu = (ad, W, H) => { const M = MODEL[ad]; return Math.max(M.w, M.h) * Math.min(W / M.w, H / M.h); };
async function resmet(t, W, H, hiza, on) {
  if (t.giysi) return sigdir(await Giysi.al(t.giysi.ad, t.giysi.s, giysiBoyu(t.giysi.ad, W, H), on), W, H, hiza);
  if (t.saat) { const yakin = W / H > .72, oran = yakin ? 58 / 62 : 56 / 92; return sigdir(await Saat.al(t.saat, Math.round(Math.min(H, W / oran)), { kadraj: yakin ? 'bas' : 'tam' }), W, H, hiza); }
  if (t.kombin) return (await Sahne.ciz(t.kombin, { en: W, boy: H, bosluk: 3, oncelik: on })).tuval;
  return sigdir(await Desen.ornek(t.desen, t.renkler, Math.max(W, H), t.cm), W, H);
}
const resimAnahtari = el => { const o = piksel(); return [el.dataset.g, Math.round(el.clientWidth * o), Math.round(el.clientHeight * o), el.dataset.h || ''].join('|'); };
function boya(el) {
  const k = resimAnahtari(el), [g, W, H] = k.split('|').map(Number), t = tarifler[g]; if (!t || W < 2 || H < 2) return false;
  if (el._k === k) return true; el._k = k;
  const koy = r => { if (el._k !== k) return; el.width = r.width; el.height = r.height; el.getContext('2d').drawImage(r, 0, 0); };
  const eski = resimler.get(k); if (eski) { resimler.delete(k); resimler.set(k, eski); koy(eski); return true; }
  resmet(t, W, H, el.dataset.h || '', +(el.dataset.on || 1)).then(r => { koy(sakla(k, r)); el.classList.add('belir'); }, () => { if (el._k === k) el._k = ''; });
  return true;
}
/* Yerinde duran tuvale yeni tarif: yenisi hazır olana dek eskisi görünür */
function yenile(el, t, on = 1) { const g = String(tarif(t)); if (el.dataset.g === g) return; el.dataset.g = g; el.dataset.on = on; gozle(el); }
const goz = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting && boya(e.target)) goz.unobserve(e.target); }), { rootMargin: '280px', scrollMargin: '280px' });
/* Hazır resmi olan tuval hemen boyanır (ekrana boş çıkmaz), ötekiler görünmeye yaklaşınca */
const gozle = el => { if (resimler.has(resimAnahtari(el))) boya(el); else goz.observe(el); };
new MutationObserver(l => {
  for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches('canvas[data-g]')) gozle(n); n.querySelectorAll('canvas[data-g]').forEach(gozle); }
}).observe(document.documentElement, { childList: true, subtree: true });
let boyutSaat = 0;
addEventListener('resize', () => { clearTimeout(boyutSaat); boyutSaat = setTimeout(() => { $$('canvas[data-g]').forEach(e => { if (e.clientWidth) goz.observe(e); }); ciz(); }, 180); });

/* ---------- kâğıt rengi: kombine en uzak, en yakışan stüdyo fonu ---------- */
const FONLAR = ['#f6cf5b', '#f4a9b8', '#8fc1f2', '#ff8d6b', '#c3adf0', '#d8bf9a', '#c8c9cd'];
function fon(liste, tohum = '') {
  const h = liste.filter(p => p.kat !== 'SAAT').map(p => p.hex).filter(B.hexMi); if (!h.length) return FONLAR[0];
  const s = FONLAR.map(f => [f, Math.min(...h.map(x => K.uzak(f, x)))]).sort((a, b) => b[1] - a[1]), l = s.slice(0, 3).filter(x => x[1] > s[0][1] * .72);
  return l[[...String(tohum)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % l.length][0];
}
const kagit = r => document.documentElement.style.setProperty('--kagit', r);

/* ---------- listeleri yerinde güncelleme ---------- */
/* Değişmeyen satıra dokunmaz */
function yama(kap, satirlar) {
  const eski = new Map([...kap.children].map(e => [e.dataset.k, e]));
  satirlar.forEach(([k, html], i) => {
    let e = eski.get(k);
    if (!e || e._html !== html) { const t = document.createElement('template'); t.innerHTML = html; const y = t.content.firstElementChild; y.dataset.k = k; y._html = html; e?.replaceWith(y); e = y; }
    if (kap.children[i] !== e) kap.insertBefore(e, kap.children[i] || null);
    eski.delete(k);
  });
  eski.forEach(e => e.remove());
}
/* Bölümü yeniden yazar, klavye odağını aynı düğmede tutar */
const imza = e => ['is', 'kod', 'id', 'i', 'd'].map(a => e.dataset[a]).join('|');
function icerik(kap, html) {
  if (kap._html === html) return;
  const a = kap.contains(document.activeElement) && document.activeElement.dataset.is ? imza(document.activeElement) : '';
  kap.innerHTML = html; kap._html = html;
  if (a) $$('[data-is]', kap).find(e => imza(e) === a)?.focus({ preventScroll: true });
}
let cizimSirasi = 0;
const ciz = () => { cizimSirasi ||= requestAnimationFrame(() => { cizimSirasi = 0; EKRAN[D.gorunum](); }); };
