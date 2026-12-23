'use strict';
/* Kombin Ustası: kayıt, Claude çağrıları ve ekranlar.
   cizim.js kıyafetleri çizer; bilgi.js moda bilgisini ve Claude'a giden metinleri tutar. */
{
const B = Bilgi, C = Cizim;
const $ = (s, k = document) => k.querySelector(s), $$ = (s, k = document) => [...k.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const bas = s => s ? s[0].toLocaleUpperCase('tr') + s.slice(1) : '';
const kucukBas = s => s && !/^[A-ZÇĞİÖŞÜ][\p{L}]*\s+[A-Z0-9ÇĞİÖŞÜ]/u.test(s) ? s[0].toLocaleLowerCase('tr') + s.slice(1) : s;
const bekle = ms => new Promise(r => setTimeout(r, ms));
const yeniId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const sakin = matchMedia('(prefers-reduced-motion: reduce)');
const tarihYaz = s => B.gunOku(s).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
const ikon = ad => `<svg class="ikon" aria-hidden="true"><use href="#i-${ad}"/></svg>`;

const D = { parcalar: [], gecmis: [], profil: {}, sayac: {}, plan: null, valiz: null, acildi: false, ai: 'bekliyor', limit: null,
  gorunum: 'kombin', sonuc: null, cagri: null, deneme: null, ilk: false, stiller: [], merkez: '', acele: false, hava: null, hata: '' };

/* ================= bildirimler ================= */
let bildirimSaat = 0, bildirimSonra = null;
function bildirimKapat() { clearTimeout(bildirimSaat); $('#bildirim').hidden = true; const s = bildirimSonra; bildirimSonra = null; s?.(); }
function bildir(metin, { dugme, is, sure = 7000, sonra } = {}) {
  bildirimKapat();
  const k = $('#bildirim');
  k.innerHTML = `<span>${esc(metin)}</span>${dugme ? `<button type="button">${esc(dugme)}</button>` : ''}`;
  if (dugme) $('button', k).onclick = () => { bildirimSonra = null; bildirimKapat(); is(); };
  bildirimSonra = sonra || null; k.hidden = false; bildirimSaat = setTimeout(bildirimKapat, sure);
}
function serit(metin, dugme, is) {
  const k = $('#serit'); k.hidden = !metin; delete k.dataset.kayit; k.innerHTML = esc(metin || '') + (dugme ? ` <button type="button">${esc(dugme)}</button>` : '');
  if (dugme) $('button', k).onclick = is;
}
const sesli = m => { $('#sesli').textContent = m; };

/* ================= kayıt ================= */
const al = ad => window.claude?.use ? Promise.resolve(claude.use(ad)).catch(() => null) : Promise.resolve(null);
const sorHazir = al('sample'), varlikHazir = al('assets');
let depo = null, varlik = null;
/* Yazmalar verildiği sırayla, teker teker gider. Bağlantı koparsa sıra olduğu yerde bekler: eski bir yazma yenisinin üstüne binemez.
   Kalıcı hatada (alan dolu gibi) yalnızca o yazma kenara alınır, gerisi sürer. */
const sira = [], askida = [], GECICI = ['unavailable', 'resource_exhausted'];
let calisan = null, tekrar = 0, tekrarSaat = 0;
const dene = is => Promise.resolve().then(is).then(() => null, e => e || {});
const yaz = (yol, is) => new Promise(ok => { sira.push({ yol, is, ok }); bosalt(); });
/* Sırayı boşaltır; dönen söz sıra bitince ya da takılınca çözülür */
async function bosalt() {
  if (calisan) return calisan;
  let bitti, hata = null; calisan = new Promise(r => { bitti = r; }); clearTimeout(tekrarSaat);
  while (sira.length) {
    const y = sira[0]; let e = await dene(y.is);
    if (e && GECICI.includes(e.code)) { await bekle(1200 + Math.random() * 1200); e = await dene(y.is); }
    y.ok(!e); if (e) hata = e;
    if (e && GECICI.includes(e.code)) break;
    sira.splice(sira.indexOf(y), 1);
    if (e) askida.push(y); else { tekrar = 0; for (let i = askida.length; i--;) if (askida[i].yol === y.yol) askida.splice(i, 1); }
  }
  calisan = null;
  const n = sira.length + askida.length;
  if (sira.length && tekrar < 4) tekrarSaat = setTimeout(bosalt, 15000 * ++tekrar);
  if (n) { serit(hata?.code === 'quota_exceeded' ? 'Kayıt alanı doldu. Eski kombinleri ya da kullanmadığın parçaları sil.' : `${n} değişiklik kaydedilemedi.`, 'Tekrar dene', yenidenYaz); $('#serit').dataset.kayit = '1'; }
  else if ($('#serit').dataset.kayit) serit('');
  bitti();
}
function yenidenYaz() { serit(''); sira.unshift(...askida.splice(0)); bosalt(); }
addEventListener('online', () => { if (sira.length) yenidenYaz(); });

const temizBelge = new WeakMap(), no = p => +p.kod.replace(/\D/g, '');
function parcalarGeldi(belgeler) {
  D.parcalar = belgeler.map(d => {
    let p = temizBelge.get(d);
    if (!p) { p = B.temizle(d.data()); if (p) p.id = d.id; temizBelge.set(d, p || 0); }
    return p;
  }).filter(p => p && p.kod).sort((a, b) => B.KATLAR.indexOf(a.kat) - B.KATLAR.indexOf(b.kat) || no(a) - no(b));
  ciz();
}
const liste = l => Array.isArray(l) ? l : [];
function gecmisGeldi(belgeler) { D.gecmis = belgeler.map(d => ({ ...d.data(), id: d.id })).filter(k => /^\d{4}-\d\d-\d\d$/.test(k.tarih) && Array.isArray(k.kodlar)); ciz(); }
function belgelerGeldi(belgeler) {
  for (const d of belgeler) {
    const v = d.data();
    if (d.id === 'profil') { D.profil = v; profilDoldur(); }
    else if (d.id === 'sayac') for (const k of B.KATLAR) D.sayac[k] = Math.max(D.sayac[k] || 0, +v[k] || 0);
    else if (d.id === 'son') { if (!D.sonuc && !D.cagri) D.sonuc = { ...v, istek: v.istek || {}, parcalar: liste(v.parcalar).map(x => ({ ...x })) }; }
    else if (d.id === 'plan' || d.id === 'valiz') D[d.id] = v;
  }
  ciz();
}
const acildi = () => { D.acildi = true; serit(''); ciz(); };

function dbDepo(db, id) {
  const kok = 'data/users/' + id, ref = y => db.doc(kok + (y.includes('/') ? '/lists/' : '/') + y), gelen = new Set();
  const hata = () => serit('Dolabına şu an ulaşılamıyor. Bağlantını kontrol edip sayfayı yenile.');
  const dinle = (sorgu, ad, al) => sorgu.onSnapshot(s => { al(s.docs); if (!s.metadata.fromCache && gelen.add(ad).size === 3 && !D.acildi) acildi(); }, hata);
  dinle(db.collection(kok), 'belge', belgelerGeldi);
  dinle(db.collection(kok + '/lists/parcalar'), 'parca', parcalarGeldi);
  dinle(db.collection(kok + '/lists/kombinler').orderBy('zaman', 'desc').limit(60), 'kombin', gecmisGeldi);
  return { koy: (y, v) => ref(y).set(v), degis: (y, v) => ref(y).update(v), sil: y => ref(y).delete() };
}
/* Kayıt olmayan görünüm: aynı arayüz, yalnızca bellekte */
function bellekDepo() {
  const m = new Map(), belge = (id, v) => ({ id, data: () => v }), alt = on => [...m].filter(([k]) => k.startsWith(on)).map(([k, v]) => belge(k.slice(on.length), v));
  const yay = y => y.startsWith('parcalar/') ? parcalarGeldi(alt('parcalar/')) : y.startsWith('kombinler/') ? gecmisGeldi(alt('kombinler/').sort((a, b) => b.data().zaman - a.data().zaman)) : belgelerGeldi([...m].filter(([k]) => !k.includes('/')).map(([k, v]) => belge(k, v)));
  return { koy: async (y, v) => { m.set(y, structuredClone(v)); yay(y); }, degis: async (y, v) => { if (!m.has(y)) throw { code: 'invalid_argument' }; m.set(y, { ...m.get(y), ...structuredClone(v) }); yay(y); }, sil: async y => { m.delete(y); yay(y); } };
}
async function depoAc() {
  if (window.claude?.use) {
    setTimeout(() => { if (!D.acildi) serit('Dolabına hâlâ ulaşamıyorum. Bağlantın gelince kendiliğinden açılır.'); }, 10000);
    const [db, user] = await Promise.all([al('db'), al('user')]), id = user ? await Promise.resolve(user.id()).catch(() => null) : null;
    if (db && id) { depo = dbDepo(db, id); return; }
  }
  depo = bellekDepo(); acildi();
  serit(window.claude ? 'Bu görünümde kayıt tutulamıyor; yazdıkların sayfa kapanınca silinir. Kalıcı olması için sayfayı claude.ai hesabınla aç.' : 'Önizleme: yazdıkların sayfa kapanınca silinir.');
}

/* ================= parça işlemleri ================= */
const bak = k => D.parcalar.find(p => p.kod === k), hazir = () => D.parcalar.filter(p => p.durum === 'hazır');
const kayda = ({ id, ...v }) => v;
const belgeYaz = (yol, v) => yaz(yol, () => depo.koy(yol, v)), belgeSil = yol => yaz(yol, () => depo.sil(yol));
/* Var olan parçada yalnızca değişen alanlar yazılır; başka cihazdaki değişikliği ezmez. Parça bu arada silindiyse yapacak iş kalmamıştır. */
const alanYaz = (id, v, sonra) => yaz('parcalar/' + id, async () => {
  if (typeof v === 'function') v = v(); /* bir kez hesaplanır: yeniden denenen yazma sayacı iki kez artırmasın */
  try { await depo.degis('parcalar/' + id, v); } catch (e) { if (e?.code !== 'invalid_argument' || D.parcalar.some(p => p.id === id)) throw e; return sonra?.(false); }
  sonra?.(true);
});
const sayacYaz = () => belgeYaz('sayac', { ...D.sayac });
function yeniKod(kat) { D.sayac[kat] = Math.max(D.sayac[kat] || 0, ...D.parcalar.filter(p => p.kat === kat).map(no)) + 1; return kat + D.sayac[kat]; }
function parcaEkle(p) {
  const y = { ...p, kod: yeniKod(p.kat), id: yeniId() };
  belgeYaz('parcalar/' + y.id, kayda(y));
  return y;
}
function parcaDegis(p, alanlar) {
  const eski = D.parcalar.find(x => x.id === p.id) || p, y = B.temizle({ ...eski, ...alanlar, kod: eski.kod });
  if (!y) return eski;
  if (y.kat !== eski.kat) { y.kod = yeniKod(y.kat); sayacYaz(); }
  y.tahmin = y.tahmin.filter(t => !(t in alanlar)); y.id = eski.id;
  const fark = Object.fromEntries(Object.entries(kayda(y)).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(eski[k])));
  if (Object.keys(fark).length) alanYaz(y.id, fark);
  return y;
}
const durumDegis = (l, durum) => l.forEach(p => alanYaz(p.id, { durum }));
function parcaSil(p) { D.sayac[p.kat] = Math.max(D.sayac[p.kat] || 0, no(p)); belgeSil('parcalar/' + p.id); sayacYaz(); }
const parcaGeri = p => belgeYaz('parcalar/' + p.id, kayda(p));
const varlikSil = id => id && varlik && varlik.delete(id).catch(() => {});
const say = l => { const s = l.filter(p => p.kat === 'SAAT').length, g = l.filter(p => p.kat !== 'SAAT').reduce((a, p) => a + p.adet, 0); return [g && `${g} parça`, s && `${s} saat`].filter(Boolean).join(', ') || 'boş'; };

/* ================= Claude ================= */
const KALICI = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];
const HATA = {
  not_granted: 'Claude izni verilmedi. Kombin için sayfayı yenileyip izin ver ya da parçaları kendin seç.',
  sampling_disabled: 'Claude bu hesapta kapalı.', not_declared: 'Claude bu sayfada kapalı.', capability_disabled: 'Claude bu görünümde çalışmıyor.', capability_removed: 'Claude bu görünümde çalışmıyor.',
  rate_limited: 'Üst üste çok istek gitti. Biraz bekleyip yeniden dene.', session_expired: 'Oturumun kapanmış. claude.ai\'de yeniden giriş yapıp sayfayı yenile.',
  image_rejected: 'Bu fotoğraf okunamadı. JPEG ya da PNG olarak dene.', images_unavailable: 'Bu görünümde fotoğraf gönderilemiyor. Yazarak anlatabilirsin.',
  refused: 'Claude bu isteği yanıtlamadı. Başka sözcüklerle dene.', empty_completion: 'Cevap boş geldi. Bir daha dene.', prompt_too_large: 'Metin çok uzun. İkiye bölüp gönder.', foto: 'Bu fotoğraf açılamadı. JPEG ya da PNG olarak dene.'
};
const hataMetni = e => e?.reason === 'usage_limit' ? 'Claude kullanım sınırına ulaştın. Sınırın yenilenince dene; bu arada parçaları kendin seçebilirsin.' : HATA[e?.code] || 'Bağlantı koptu. Bir daha dene.';
async function claudeAl() {
  const s = await sorHazir;
  if (!s) throw { code: 'capability_disabled' };
  return s;
}
/* Tek çağrı: gelen satırları okuyucuya verir. c.dur() her an çalışır. */
async function akit(c, istem, satir, ek = {}) {
  const k = new AbortController(); c.dur = () => { c.durdu = true; k.abort(); };
  try {
    const sor = await claudeAl();
    if (c.durdu) throw { code: 'cancelled' };
    const oku = B.okuyucu(satir), r = await sor(istem, { signal: k.signal, cache: false, onText: ({ text }) => oku(text), ...ek });
    oku(r.text); D.ai = 'var';
    return r;
  } catch (e) { if (KALICI.includes(e?.code)) { D.ai = 'kapali'; ciz(); } throw e; }
}
const baglam = (parcalar, hava = '') => ({ parcalar, profil: D.profil, gecmis: D.gecmis, hava });

/* ================= fotoğraf ================= */
const tuval = (g, x, y, w, h, en) => {
  const o = Math.min(1, en / Math.max(w, h)), t = document.createElement('canvas');
  t.width = Math.max(1, Math.round(w * o)); t.height = Math.max(1, Math.round(h * o));
  const c = t.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, t.width, t.height); c.drawImage(g, x, y, w, h, 0, 0, t.width, t.height);
  return t;
};
const jpeg = t => new Promise((ok, no) => t.toBlob(b => b ? ok(b) : no({ code: 'foto' }), 'image/jpeg', .86));
/* Telefon fotoğrafı 12 MP olabilir: belleği doldurmasın diye hemen küçük bir kopyaya geçilir */
async function fotoAc(d) {
  let g = await createImageBitmap(d).catch(() => null), url = '';
  if (!g) { g = new Image(); url = g.src = URL.createObjectURL(d); await g.decode().catch(() => { URL.revokeObjectURL(url); throw { code: 'foto' }; }); }
  const t = tuval(g, 0, 0, g.width, g.height, 2000); g.close?.(); if (url) URL.revokeObjectURL(url);
  return t;
}
const fotoKucult = (g, en = 1568) => jpeg(tuval(g, 0, 0, g.width, g.height, en));
function fotoKirp(g, kutu) {
  const k = liste(kutu).map(Number), [a, b, c, d] = k, W = g.width, H = g.height;
  if (k.length !== 4 || k.some(v => !(v >= 0 && v <= 1000)) || c - a < 25 || d - b < 25) return null;
  /* Çevrede biraz pay kalır. Uzun parça kartta bütün görünsün diye dar kenar, fotoğrafın içinde kalarak açılır. */
  const en = (c - a) / 1000 * W * 1.1, boy = (d - b) / 1000 * H * 1.1, w = Math.min(W, Math.max(en, boy * .85)), h = Math.min(H, Math.max(boy, en * .8));
  const x = Math.min(W - w, Math.max(0, (a + c) / 2000 * W - w / 2)), y = Math.min(H - h, Math.max(0, (b + d) / 2000 * H - h / 2));
  return jpeg(tuval(g, x, y, w, h, 640));
}
/* Fotoğraflar ayrı sırada yüklenir, parçaların kaydını bekletmez. Eski fotoğraf ancak yenisi parçaya bağlanınca silinir. */
let yukleme = Promise.resolve();
const fotoBagla = (p, blob, eski = '', haber = false) => {
  const resim = Promise.resolve(blob); resim.catch(() => {});
  yukleme = yukleme.then(async () => {
    try {
      const b = await resim, { id } = await varlik.upload(b).catch(async e => { if (e?.code !== 'store_unavailable') throw e; await bekle(1500); return varlik.upload(b); });
      alanYaz(p.id, { foto: id }, oldu => { varlikSil(oldu ? eski : id); if (oldu && haber) bildir('Fotoğraf eklendi.', { sure: 3000 }); });
    } catch (e) { bildir(e?.code === 'quota_or_state' ? 'Fotoğraf deposu dolu. Parça kaydedildi, fotoğrafı eklenmedi.' : e?.code === 'unsupported_type' && e.message ? e.message : 'Fotoğraf yüklenemedi. Parça eski hâliyle duruyor.'); }
  });
};

/* ================= çizim yardımcıları ================= */
const cizimler = new Map();
function cizim(p, yer) {
  const k = yer + JSON.stringify([p.kod, p.kat, p.sekil, p.ad, p.hex, p.hex2, p.desen, p.kumas, p.kalip, p.metal, p.mevsim, p.kasaHex, p.kadranHex, p.kayisHex, p.kayis, p.kasa]);
  if (!cizimler.has(k)) { if (cizimler.size > 1500) cizimler.clear(); cizimler.set(k, C.karo(p, 'cizim')); }
  return cizimler.get(k);
}
const gorsel = (p, yer) => p.foto ? `<img class="cizim" src="/_blob/${esc(p.foto)}" alt="" loading="lazy" data-yedek="${esc(p.kod)}">` : cizim(p, yer);
/* Fotoğraf yüklenemezse çizime dön */
document.addEventListener('error', e => { const k = e.target.dataset?.yedek, p = k && bak(k); if (p) e.target.outerHTML = C.karo(p, 'cizim'); }, true);
/* Listeyi yerinde günceller: değişmeyen satıra dokunmaz */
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
const kart = (p, yer) => `<li><button type="button" class="kart${p.durum === 'hazır' ? '' : ' yok'}" data-is="parca" data-id="${esc(p.id)}"><span class="cerceve">${gorsel(p, yer)}</span><span class="ad">${esc(p.ad)}${p.adet > 1 ? ` ×${p.adet}` : ''}</span>${yer === 'saat' ? `<span class="ayrinti">${esc([p.mm && p.mm + ' mm', p.kadran && p.kadran + (/ekran|kadran/i.test(p.kadran) ? '' : ' kadran')].filter(Boolean).join(', '))}</span>` : ''}${p.durum === 'hazır' ? '' : `<span class="rozet">${esc(bas(p.durum))}</span>`}</button></li>`;

/* ================= sahne ================= */
const kagit = r => document.documentElement.style.setProperty('--kagit', r);
const TASLAK = ['gomlek', 'pantolon', 'trenckot', 'loafer', 'klasik'].map(s => B.temizle({ sekil: s, ad: s, kat: B.KATLAR.find(k => B.SEKIL[k][s]) }));
const sonucParcalari = s => s.parcalar.map(x => bak(x.kod)).filter(Boolean);
function vitrin() {
  const h = hazir(), ilk = k => h.find(p => p.kat === k), ust = ilk('ÜST'), alt = ilk('ALT'), tek = ust && alt ? null : ilk('TEK');
  return [tek || ust, tek ? null : alt, ilk('KAT'), ilk('AYK'), ilk('SAAT')].filter(Boolean);
}
function denemeSec() {
  const h = hazir(), rast = k => { const l = h.filter(p => p.kat === k); return l[Math.floor(Math.random() * l.length)]; }, tek = Math.random() < .3 && rast('TEK');
  return [...(tek ? [tek] : [rast('ÜST'), rast('ALT')]), Math.random() < .6 && rast('KAT'), Math.random() < .4 && rast('DIŞ'), rast('AYK'), rast('SAAT')].filter(Boolean);
}
function sahneCiz(yeni = '') {
  const s = D.sonuc; let ad = '', alt = '', svg;
  if (D.deneme) { ad = D.deneme.ad; alt = D.deneme.alt; svg = C.sahne(D.deneme.liste, { sinif: 'deneme', etiket: 'Kombin hazırlanıyor' }); }
  else if (s) {
    const l = sonucParcalari(s); ad = s.ad || 'Kombin'; alt = [s.stil, s.varsayim, s.tarih !== B.gunISO() && tarihYaz(s.tarih)].filter(Boolean).map(x => bas(x).replace(/\.$/, '') + '.').join(' ');
    svg = l.length ? C.sahne(l, { yeni, icinde: s.parcalar.filter(x => x.icinde).map(x => x.kod), etiket: esc(l.map(p => p.ad).join(', ')) }) : C.sahne(TASLAK, { sinif: 'taslak' });
    if (l.length && !D.cagri) kagit(C.fon(l, s.id));
  } else if (D.parcalar.length) { const l = vitrin(); ad = D.ilk ? say(D.parcalar) : 'Dolabın hazır'; alt = D.ilk ? 'dolaba asıldı' : 'Stilini seç, giydireyim.'; svg = l.length ? C.sahne(l, { etiket: esc(l.map(p => p.ad).join(', ')) }) : C.sahne(TASLAK, { sinif: 'taslak' }); if (l.length > 2 && !D.ilk) kagit(C.fon(l, 'vitrin')); }
  else { ad = D.acildi ? 'Dolabın boş' : ''; svg = C.sahne(TASLAK, { sinif: 'taslak', etiket: 'Boş kombin kalıbı' }); }
  $('#s-ad').textContent = ad; $('#s-alt').textContent = alt; $('#resim').innerHTML = svg; $('#dur').hidden = !D.cagri;
}
const sahneyeGit = () => { if (matchMedia('(max-width:679px)').matches) $('#sahne').scrollIntoView({ behavior: sakin.matches ? 'auto' : 'smooth', block: 'start' }); };

/* ================= kombin sonucu ================= */
const RAFINE = [['Daha sade', 'Daha sade olsun.'], ['Daha gösterişli', 'Daha gösterişli olsun.'], ['Daha rahat', 'Daha rahat olsun.'], ['Daha resmî', 'Daha resmî olsun.'], ['Akşama çevir', 'Bu gündüz kombinini en az değişiklikle akşama taşı.'],
  ['Başka ayakkabı', 'Ayakkabı değişsin; gerekiyorsa kemer ve saat ona uysun.'], ['Başka saat', 'Saat değişsin; başka uygun saat yoksa neden bunun kaldığını söyle.'], ['Bambaşka bir şey', 'Aynı istek için ekrandakinden tamamen farklı bir kombin kur; hiçbir ana parça ortak olmasın.']];
const SEBEP = ['Renkler uymadı', 'Fazla resmî', 'Fazla rahat', 'Çok katlı', 'Bana göre değil'];
function sonucCiz() {
  const s = D.sonuc, k = $('#sonuc');
  if (D.deneme || !s) return icerik(k, D.hata ? `<p class="sorun" role="alert">${esc(D.hata)}</p>` : '');
  const l = B.sirala(s.parcalar.map(x => ({ ...x, p: bak(x.kod) })).filter(x => x.p).map(x => ({ ...x, kat: x.p.kat }))), bitti = !D.cagri, alt = s.alternatif, altParca = liste(alt?.kodlar).map(bak).filter(Boolean);
  const par = (b, m) => m ? `<div><h3>${b}</h3><p>${esc(m)}</p></div>` : '';
  icerik(k, `${D.hata ? `<p class="sorun" role="alert">${esc(D.hata)}</p>` : ''}
  <ul class="parcalar">${l.map(x => `<li class="parca"><button type="button" class="karo" data-is="parca" data-id="${esc(x.p.id)}" aria-label="${esc(x.p.ad)}, ayrıntı">${gorsel(x.p, 'liste')}</button><div><span class="bolum">${B.KAT[x.kat].ad}${x.p.durum === 'hazır' ? '' : `, <span class="sorun">${esc(x.p.durum)}</span>`}</span><b>${esc(x.p.ad)}</b>${x.nasil ? `<small>${esc(bas(x.nasil))}</small>` : ''}</div>${bitti ? `<button type="button" class="metin-dugme" data-is="degistir" data-kod="${esc(x.kod)}" aria-label="${esc(x.p.ad)} yerine başka parça">Değiştir</button>` : ''}</li>`).join('')}</ul>
  ${bitti ? `<div class="hukum"><button type="button" class="dugme" data-is="giydim" aria-pressed="${!!s.giydi}">Bunu giydim</button><button type="button" class="dugme" data-is="begeni" data-d="1" aria-pressed="${s.begeni > 0}">Beğendim</button><button type="button" class="dugme" data-is="begeni" data-d="-1" aria-pressed="${s.begeni < 0}">Beğenmedim</button><button type="button" class="metin-dugme" data-is="degistir" data-kod="">Parça ekle</button></div>` : ''}
  ${bitti && s.begeni < 0 ? `<div><h3 class="soluk">Neyi beğenmedin?</h3><div class="etiketler">${SEBEP.map(m => `<button type="button" class="kart-etiket" data-is="sebep" data-d="${m}" aria-pressed="${s.sebep === m}">${m}</button>`).join('')}</div></div>` : ''}
  <div class="aciklama">${s.saatsiz && !l.some(x => x.kat === 'SAAT') ? par('Saat', s.saatsiz) : ''}${par(s.elle ? 'Neden oldu (sen değiştirmeden önce)' : 'Neden oldu', s.neden)}${par('Son dokunuş', s.dokunus)}${par('Dikkat', s.uyari)}${par('Dolabında yok', s.eksik)}</div>
  ${altParca.length > 1 ? `<div class="alternatif"><button type="button" class="gun" data-is="alternatif" aria-label="Alternatifi göster"><span class="mini" style="--mini:${C.fon(altParca, s.id + 'b')}">${C.manken(altParca)}</span></button><div><h3>Alternatif${alt.ad ? ': ' + esc(alt.ad) : ''}</h3><p>${esc(alt.metin)}</p><button type="button" class="metin-dugme" data-is="alternatif">Bunu göster</button></div></div>` : par('Alternatif', alt?.metin)}
  ${bitti && D.ai !== 'kapali' && l.length > 1 ? `<div><h3>Şöyle değişsin</h3><div class="etiketler" style="margin-top:8px">${RAFINE.map(([a], i) => `<button type="button" class="kart-etiket" data-is="rafine" data-i="${i}">${a}</button>`).join('')}</div></div>` : ''}`);
}
const sonYaz = () => { return belgeYaz('son', JSON.parse(JSON.stringify(D.sonuc))); };

/* ================= kombin iste ================= */
const istekOku = () => ({ stiller: [...D.stiller], metin: $('#istek-metin').value.trim().slice(0, 400), ortam: $('#ortam').value, hava: $('#hava').value, acele: D.acele, merkezKod: D.merkez, merkez: bak(D.merkez) ? `${bak(D.merkez).ad} (${D.merkez})` : '' });
async function havayaBak(c) {
  const yer = D.profil.sehir, bugun = B.gunISO();
  if (D.hava?.gun === bugun && D.hava.yer === yer) return D.hava.metin;
  let v = null;
  await akit(c, B.havaIstegi(yer), () => {}, { webSearch: true }).then(r => { try { v = JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)); } catch { /* hava bulunamadı */ } }).catch(e => { if (c.durdu || KALICI.includes(e?.code)) throw e; }); /* hava alınamazsa kombin yine yapılır */
  const metin = [B.kis(v?.derece, 30) && B.kis(v.derece, 30).replace(/°.*$/, '') + '°', B.kis(v?.ozet, 120)].filter(Boolean).join(', '), not = $('#hava-notu');
  not.hidden = false;
  if (!metin) { not.textContent = `${yer} için hava bilgisi bulunamadı; mevsime göre tahmin ediliyor.`; return ''; }
  D.hava = { gun: bugun, yer, metin: `${metin} (${yer}, bugün)` };
  not.textContent = `${yer}: ${metin}. `;
  if (/^https:\/\//.test(v.kaynak)) { const a = document.createElement('a'); a.href = v.kaynak; a.textContent = 'Kaynak'; not.append(a); }
  return D.hava.metin;
}
let denemeSaat = 0;
function denemeBaslat(ad, alt) {
  D.deneme = { ad, alt, liste: denemeSec() }; clearInterval(denemeSaat);
  if (!sakin.matches) denemeSaat = setInterval(() => { if (D.deneme && !document.hidden) { D.deneme.liste = denemeSec(); sahneCiz(); } }, 950);
}
const denemeBitir = () => { clearInterval(denemeSaat); D.deneme = null; };

async function kombinYap(degisiklik = '') {
  if (D.cagri || !depo) return;
  const h = hazir(), onceki = D.sonuc, giysi = h.filter(p => !['SAAT', 'AKS', 'AYK'].includes(p.kat));
  if (!giysi.length) { bildir('Giyilebilir parça yok. Önce dolabına bir üst ve bir alt ekle ya da kirlileri geri as.'); return; }
  const taban = degisiklik && onceki ? { parcalar: sonucParcalari(onceki), degisiklik } : null, istek = taban ? { ...onceki.istek, stiller: liste(onceki.istek.stiller) } : istekOku();
  const s = { id: yeniId(), tarih: B.gunISO(), istek, parcalar: [] }, c = D.cagri = { dur() { c.durdu = true; } }, bakHazir = k => h.find(p => p.kod === k);
  let yeni = '', dolaba = false, hata = null, kesik = false;
  D.hata = ''; denemeBaslat('Dolabına bakıyorum', 'İlk cevap bir dakikayı bulabilir. İlk seferde Claude izin ister.'); ciz(); sahneyeGit(); sesli('Kombin hazırlanıyor.');
  try {
    let hava = istek.hava;
    if (hava === 'bak') { D.deneme.ad = `${D.profil.sehir} bugün nasıl?`; hava = await havayaBak(c); if (D.deneme) D.deneme.ad = 'Dolabına bakıyorum'; }
    if (c.durdu) throw { code: 'cancelled' };
    kesik = (await akit(c, B.kombinIstegi(baglam(h, hava), istek, taban), o => {
      if (o.tip === 'dolap') { dolaba = true; return; }
      const n = s.parcalar.length; B.kombinEkle(s, o, bakHazir);
      if (s.parcalar.length > n) { if (D.deneme) denemeBitir(); D.sonuc = s; yeni = s.parcalar[n].kod; } else yeni = '';
      if (D.sonuc === s) { sahneCiz(yeni); sonucCiz(); }
    })).truncated;
  } catch (e) { hata = e; }
  denemeBitir(); D.cagri = null;
  if (hata?.code === 'refused') s.parcalar = [];
  if (dolaba && !s.parcalar.length) { D.sonuc = onceki; ciz(); location.hash = 'dolap'; const k = $('#ekle-dolap'); k.value = [k.value.trim(), istek.metin].filter(Boolean).join('\n'); $('#istek-metin').value = ''; ekle('dolap'); return; }
  if (istek.merkezKod && s.parcalar.length && bakHazir(istek.merkezKod) && !s.parcalar.some(x => x.kod === istek.merkezKod)) { D.sonuc = s; parcaKoy('', istek.merkezKod, false); }
  if (s.parcalar.length > 1) {
    D.sonuc = s; if (hata && hata.code !== 'cancelled' || kesik) D.hata = 'Cevap yarıda kaldı; gelen parçalar bunlar.';
    s.ad ||= 'Kombin'; sonYaz(); sesli(`Kombin hazır: ${s.ad}. ${sonucParcalari(s).map(p => p.ad).join(', ')}`);
  } else { D.sonuc = onceki; D.hata = hata?.code === 'cancelled' ? '' : hata ? hataMetni(hata) : 'Bu kez kombin çıkmadı. Bir daha dene.'; }
  ciz();
}

/* Ekrandaki kombinde parça değiştir, ekle, çıkar */
function ayrildi(s) { if (s.giydi || s.begeni) { s.id = yeniId(); s.giydi = false; s.begeni = 0; s.sebep = ''; s.tarih = B.gunISO(); } s.elle = !!s.neden; }
function parcaKoy(eski, kod, kaydet = true) {
  const s = D.sonuc, p = bak(kod); if (!p) return;
  let i = s.parcalar.findIndex(x => x.kod === eski);
  if (i < 0 && ['ALT', 'TEK', 'AYK', 'SAAT'].includes(p.kat)) i = s.parcalar.findIndex(x => bak(x.kod)?.kat === p.kat);
  const y = { kod, nasil: '', icinde: i >= 0 ? !!s.parcalar[i].icinde : false };
  if (i < 0) s.parcalar.push(y); else s.parcalar[i] = y;
  if (p.kat === 'SAAT') s.saatsiz = '';
  if (kaydet) { ayrildi(s); sonYaz(); sahneCiz(kod); sonucCiz(); }
}
function parcaCikar(kod) { const s = D.sonuc; s.parcalar = s.parcalar.filter(x => x.kod !== kod); ayrildi(s); sonYaz(); ciz(); }
function sahneyeKoy({ ad, stil, kodlar, icinde, not, varsayim }) {
  D.sonuc = { id: yeniId(), tarih: B.gunISO(), ad, stil: stil || '', varsayim: varsayim || '', neden: not || '', istek: { stiller: stil ? [stil] : [] }, parcalar: liste(kodlar).filter(bak).map(kod => ({ kod, nasil: '', icinde: liste(icinde).includes(kod) })) };
  D.hata = ''; sonYaz(); $$('dialog[open]').forEach(d => d.close()); location.hash = 'kombin'; ciz(); setTimeout(sahneyeGit, 60);
}
/* Giydim, beğendim: geçmişe yazılır, sonraki kombinlerde Claude bunu görür */
function gecmisYaz() {
  const s = D.sonuc, eski = D.gecmis.find(k => k.id === s.id);
  if (!s.giydi && !s.begeni) { if (eski) belgeSil('kombinler/' + s.id); }
  else {
    const l = sonucParcalari(s), v = { zaman: eski?.zaman || Date.now(), tarih: B.gunISO(), ad: s.ad || 'Kombin', stil: s.stil || '', kodlar: l.map(p => p.kod), icinde: s.parcalar.filter(x => x.icinde).map(x => x.kod), giydi: !!s.giydi, begeni: s.begeni || 0, neden: s.sebep || '',
      cizim: l.map(({ kod, kat, sekil, ad, hex, hex2, desen, kumas, kalip, mevsim, metal, kasaHex, kadranHex, kayisHex, kayis }) => JSON.parse(JSON.stringify({ kod, kat, sekil, ad, hex, hex2, desen, kumas, kalip, mevsim, metal, kasaHex, kadranHex, kayisHex, kayis }))) };
    belgeYaz('kombinler/' + s.id, v);
  }
  sonYaz(); ciz();
}
function giydim() {
  const s = D.sonuc, l = sonucParcalari(s), bugun = B.gunISO(); s.giydi = !s.giydi;
  if (s.giydi) s.geri = Object.fromEntries(l.map(p => [p.id, [p.giyim, p.sonGiyim]]));
  const geri = s.geri || {}, giydi = s.giydi;
  gecmisYaz();
  for (const q of l) alanYaz(q.id, () => {
    const p = D.parcalar.find(x => x.id === q.id) || q, [n, son] = liste(geri[q.id]);
    if (giydi) return { giyim: p.giyim + 1, sonGiyim: bugun };
    return { giyim: Math.max(0, p.giyim - 1), sonGiyim: p.giyim > n + 1 ? p.sonGiyim : son || '' }; /* arada başka kombinle giyildiyse o tarih kalır */
  });
  if (!giydi) return bildir('Giyildi işareti kalktı.');
  const ust = l.some(p => p.kat === 'ÜST'), kirli = l.filter(p => p.adet === 1 && (p.kat === 'ÜST' || (!ust && /^(kazak|balikci|sweatshirt|hoodie)$/.test(p.sekil)) || p.sekil === 'corap' || /^elbise/.test(p.sekil)));
  bildir('Giydiğin kombin kaydedildi.', kirli.length ? { dugme: 'Üstü kirliye at', sure: 12000, is: () => { durumDegis(kirli, 'kirli'); bildir(`${kirli.map(p => p.ad).join(', ')} kirliye ayrıldı.`, { dugme: 'Geri al', is: () => durumDegis(kirli, 'hazır') }); } } : {});
}

/* ================= ekleme kutusu ================= */
const EKLE = {
  ilk: { baslik: 'Neler var?', satir: 6, dugme: 'Dolaba ekle', ipucu: 'beyaz oxford gömlek, 3 siyah tişört, koyu mavi kot, lacivert blazer, beyaz deri sneaker, kahverengi kemer. saatler: Tissot PRX mavi kadran çelik, Casio F-91W' },
  dolap: { baslik: 'Yeni ya da değişen ne var?', satir: 5, dugme: 'Dolaba ekle', ipucu: 'kahverengi süet bot, gri hırka aldım. beyaz gömlek kirli. siyah kotu verdim.' },
  saat: { baslik: 'Hangi saatler?', satir: 4, dugme: 'Kutuya ekle', ipucu: 'Seiko 5, siyah kadran, 42 mm, kahverengi deri kayış; yedek NATO kayışı var' }
};
const kutular = {};
for (const [yer, k] of Object.entries(EKLE)) {
  const el = $(`[data-ekle=${yer}]`);
  el.innerHTML = `<form class="ekle" data-yer="${yer}" autocomplete="off"><label class="alan" for="ekle-${yer}">${k.baslik}<span class="yazi"><textarea id="ekle-${yer}" rows="${k.satir}" maxlength="40000" placeholder="${esc(k.ipucu)}"></textarea><button type="button" class="mik" data-is="mik" data-alan="ekle-${yer}" aria-label="Konuşarak yaz" hidden>${ikon('mik')}</button></span></label>
  <ul class="fotolar" hidden></ul><div class="dugmeler"><label class="dugme foto-dugme" hidden>${ikon('foto')}Fotoğraf<input class="gizli" type="file" accept="image/*" multiple aria-label="Fotoğraf seç"></label><button type="button" class="metin-dugme" data-is="elle" data-yer="${yer}">Elle ekle</button></div>
  <button class="etiket">${k.dugme}</button><div class="ekle-sonuc" aria-live="polite"></div></form>`;
  const f = el.firstElementChild, kutu = kutular[yer] = { yer, f, metin: $('textarea', f), fotolar: [], c: null, o: null };
  f.onsubmit = e => { e.preventDefault(); ekle(yer); };
  $('input[type=file]', f).onchange = e => { fotoSec(kutu, e.target.files); e.target.value = ''; };
  kutu.metin.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ekle(yer); } });
  kutu.metin.addEventListener('paste', e => { if (e.clipboardData?.files.length) fotoSec(kutu, e.clipboardData.files); });
  f.addEventListener('dragover', e => e.preventDefault());
  f.addEventListener('drop', e => { if (e.dataTransfer?.files.length) { e.preventDefault(); fotoSec(kutu, e.dataTransfer.files); } });
}
function fotoSec(kutu, dosyalar) {
  const ust = D.limit?.images?.maxCount;
  if (!ust) return bildir('Bu görünümde fotoğraf gönderilemiyor. Yazarak anlatabilirsin.');
  const l = [...dosyalar].filter(d => /^image\//.test(d.type)), yer = ust - kutu.fotolar.length;
  if (!l.length) return bildir(HATA.foto);
  if (l.length > yer) bildir(`Bir seferde en çok ${ust} fotoğraf gider. İlk ${ust} tanesi alındı; kalanları sonra ekle.`);
  kutu.fotolar.push(...l.slice(0, yer).map(dosya => ({ dosya, url: URL.createObjectURL(dosya) }))); fotolarCiz(kutu);
}
function fotolarCiz(k) { const u = $('.fotolar', k.f); u.hidden = !k.fotolar.length; u.innerHTML = k.fotolar.map((f, i) => `<li><img src="${f.url}" alt="Seçilen fotoğraf ${i + 1}"><button type="button" data-is="fotoCikar" data-yer="${k.yer}" data-i="${i}" aria-label="${i + 1}. fotoğrafı çıkar">${ikon('kapat')}</button></li>`).join(''); }
const ayniMi = (a, b) => a.kat === b.kat && a.sekil === b.sekil && B.kck(a.ad) === B.kck(b.ad) && B.kck(a.renk) === B.kck(b.renk) && a.mm === b.mm;

async function ekle(yer) {
  const k = kutular[yer], metin = k.metin.value.trim();
  if (k.c) return;
  if (!metin && !k.fotolar.length) { k.metin.focus(); k.o = { hata: 'Önce birkaç parça yaz ya da fotoğraf ekle.' }; return ekleCiz(k); }
  if (!D.acildi) { k.o = { hata: 'Dolabın henüz açılmadı. Birkaç saniye sonra yeniden dene.' }; return ekleCiz(k); }
  const o = k.o = { tur: 0, eklenen: [], degisen: 0, tekrar: 0, durum: [], silinen: [], profil: false, sorular: [], not: '', okunuyor: true }, satirlar = [], c = k.c = { dur() { c.durdu = true; } };
  if (yer === 'ilk') D.ilk = true;
  ekleCiz(k);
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
      ekleCiz(k);
    };
    /* Uzun listede cevap sınıra takılıp kesilebilir: yeni parça geldikçe kaldığı yerden sürer */
    let r, once;
    do {
      once = o.eklenen.length; satirlar.length = 0;
      const kayitli = [...D.parcalar, ...o.eklenen.filter(x => !D.parcalar.some(p => p.id === x.id))];
      r = await akit(c, B.ekleIstegi({ metin: metin.slice(0, 40000), fotoSayisi: images.length, parcalar: kayitli, son: once ? o.eklenen[once - 1].ad : '' }), satir, images.length ? { images } : {});
      o.uzun = r.truncated; ekleCiz(k);
    } while (r.truncated && o.eklenen.length > once && ++o.tur < 8);
    if (r.truncated) o.hata = `Liste uzundu, hepsi sığmadı. “${EKLE[yer].dugme}” düğmesine bir daha bas; yalnızca kalanlar eklenir.`;
    else if (!(o.eklenen.length || o.degisen || o.tekrar || o.durum.length || o.silinen.length || o.profil || o.sorular.length)) o.hata = 'Değişen bir şey bulamadım. Yazdığın kutuda duruyor; istersen daha açık yazıp bir daha dene.';
    else { k.metin.value = ''; k.fotolar.forEach(f => URL.revokeObjectURL(f.url)); k.fotolar = []; fotolarCiz(k); }
  } catch (e) { if (e?.code !== 'cancelled') o.hata = hataMetni(e) + (o.eklenen.length ? ' Eklenenler duruyor; kalanları yeniden yaz.' : ''); else if (o.eklenen.length) o.hata = 'Durdurdun. Eklenenler duruyor.'; }
  if (o.eklenen.length) sayacYaz();
  if (sira.length) { o.kayit = true; ekleCiz(k); await bosalt(); }
  o.okunuyor = false; k.c = null; ekleCiz(k); ciz();
  if (yer === 'ilk' && !D.parcalar.length && !o.eklenen.length) D.ilk = false;
}
function profilEkle(s, o) {
  const y = { ...D.profil }; let n = 0;
  for (const [a] of B.PROFIL) { const v = B.kis(s[a], 60); if (v && v !== y[a]) { y[a] = v; n++; } }
  for (const [a] of B.TERCIH) { const v = B.kis(s[a], 200); if (v && !B.kck(y[a]).includes(B.kck(v))) { y[a] = [y[a], v].filter(Boolean).join(', ').slice(0, 300); n++; } }
  if (n) { D.profil = y; o.profil = true; belgeYaz('profil', y); profilDoldur(); }
}
function ekleCiz(k) {
  const o = k.o || {}, d = $('.etiket', k.f); d.disabled = !!o.okunuyor;
  const m = [];
  if (o.kayit && o.okunuyor) m.push('<p>Okudum, dolabına kaydediyorum.</p>');
  else if (o.okunuyor) m.push(`<div class="dugmeler"><p>${o.eklenen.length ? esc(say(o.eklenen)) + (o.uzun ? ' okundu. Listen uzun, kalanına geçiyorum.' : ' okundu') : 'Okuyorum. İlk satır bir dakikayı bulabilir; ilk seferde Claude izin ister.'}</p><button type="button" class="metin-dugme" data-is="ekleDur" data-yer="${k.yer}">Durdur</button></div>`);
  else if (o.eklenen) {
    const s = [o.eklenen.length > 0 && `${say(o.eklenen)} eklendi.`, o.degisen && `${o.degisen} parça güncellendi.`, o.tekrar && `${o.tekrar} parça zaten kayıtlıydı.`, o.durum.length && o.durum.join(', ') + '.', o.profil && 'Profiline de not aldım.', o.not].filter(Boolean).join(' ');
    if (s) m.push(`<p>${esc(s)}</p>`);
    o.silinen.forEach((p, i) => m.push(`<div class="dugmeler"><p>${esc(p.ad)} dolaptan çıktı.</p><button type="button" class="metin-dugme" data-is="silGeri" data-yer="${k.yer}" data-i="${i}">Geri al</button></div>`));
    o.sorular.forEach((q, i) => m.push(`<div class="soru"><p>${esc(q.soru)}</p><div class="dugmeler">${q.se.map((x, j) => `<button type="button" class="dugme" data-is="cevap" data-yer="${k.yer}" data-i="${i}" data-d="${j}" aria-pressed="${q.secim === j}">${esc(B.kis(x.ad, 40))}</button>`).join('')}</div></div>`));
  }
  if (o.hata) m.push(`<p class="sorun" role="alert">${esc(o.hata)}</p>`);
  icerik($('.ekle-sonuc', k.f), m.join(''));
}

/* ================= pencereler ================= */
const ust = (id, baslik) => `<div class="d-ust"><h2 id="${id}">${esc(baslik)}</h2><button type="button" class="yuvarlak" data-is="kapat" aria-label="Kapat">${ikon('kapat')}</button></div>`;
const ac = (d, html) => { if (!d.open) d._acan = imza(document.activeElement); d.innerHTML = html; d._html = null; if (!d.open) d.showModal(); };
/* Pencereyi açan düğme bu arada yeniden çizildiyse odak onun yenisine döner */
$$('dialog').forEach(d => d.addEventListener('close', () => { const a = document.activeElement; if (a === document.body || d.contains(a)) $$('[data-is]').find(e => e.offsetParent && imza(e) === d._acan)?.focus({ preventScroll: true }); }));
const sec = (id, ad, l, v, alan = id.slice(2)) => `<label class="alan" for="${id}">${ad}<select id="${id}" data-f="${alan}">${l.map(x => { const [d, m] = Array.isArray(x) ? x : [x, x || 'Belirtme']; return `<option value="${esc(d)}"${String(d) === String(v ?? '') ? ' selected' : ''}>${esc(bas(m))}</option>`; }).join('')}</select></label>`;
const yazi = (id, ad, v, ip = '', ek = '') => `<label class="alan${/^f-(ad|not)$/.test(id) ? ' tam' : ''}" for="${id}">${ad}<input id="${id}" data-f="${id.slice(2)}" value="${esc(v)}" placeholder="${esc(ip)}" maxlength="${id === 'f-not' ? 200 : 80}" ${ek}></label>`;
const renkli = (id, ad, v, hex, hexAlan, ip) => `<div class="alan"><label for="${id}">${ad}</label><span class="renk"><input id="${id}" data-f="${id.slice(2)}" value="${esc(v)}" placeholder="${esc(ip)}" maxlength="40" data-renk="${hexAlan}"><input type="color" id="f-${hexAlan}" data-f="${hexAlan}" value="${C.hexMi(hex) ? hex : '#b9b2a8'}" aria-label="${ad} tonu"></span></div>`;
const bilekNotu = p => {
  const b = parseFloat(String(D.profil.bilek || '').replace(',', '.')); if (!b || b < 10 || b > 25 || !p.mm) return '';
  const [a, u] = b < 15 ? [28, 36] : b <= 18 ? [36, 42] : [40, 44];
  return p.mm < a ? `Bileğin için küçük kalabilir; ${a}–${u} mm sana daha yakın.` : p.mm > u ? `Bileğin için büyük durabilir; ${a}–${u} mm sana daha yakın.` : `Bileğine uygun ölçü (${a}–${u} mm).`;
};
let F = null; /* açık parça formu: {p, yeni} */
function parcaAc(p, yeni = false) {
  F = { p, yeni }; const saat = p.kat === 'SAAT', t = a => p.tahmin?.includes(a) ? ' ~' : '';
  const turler = k => Object.entries(B.SEKIL[k]);
  const alanlar = saat ? [
    yazi('f-ad', 'Marka ve model', p.ad, 'Tissot PRX'), sec('f-sekil', 'Tür', turler('SAAT'), p.sekil),
    renkli('f-kasa', 'Kasa' + t('kasa'), p.kasa, p.kasaHex, 'kasaHex', 'çelik'), yazi('f-mm', 'Çap, mm' + t('mm'), p.mm || '', '40', 'inputmode="decimal"'),
    renkli('f-kadran', 'Kadran' + t('kadran'), p.kadran, p.kadranHex, 'kadranHex', 'mavi'), renkli('f-kayis', 'Kayış ya da bilezik' + t('kayis'), p.kayis, p.kayisHex, 'kayisHex', 'kahverengi deri'),
    yazi('f-yedek', 'Yedek kayışlar', p.yedek, 'siyah NATO'), yazi('f-su', 'Su dayanımı' + t('su'), p.su, '100 m')
  ] : [
    yazi('f-ad', 'Adı', p.ad, 'Açık mavi oxford gömlek'), sec('f-kat', 'Bölüm', B.KATLAR.filter(k => k !== 'SAAT').map(k => [k, B.KAT[k].ad]), p.kat), sec('f-sekil', 'Tür', turler(p.kat), p.sekil),
    renkli('f-renk', 'Renk' + t('renk'), p.renk, p.hex, 'hex', 'açık mavi'), sec('f-desen', 'Desen' + t('desen'), B.DESEN, p.desen), `<div class="alan" id="hex2-alan"><label for="f-hex2">Desen rengi</label><input type="color" id="f-hex2" data-f="hex2" value="${p.hex2 || '#1a1a1c'}"></div>`,
    yazi('f-kumas', 'Kumaş' + t('kumas'), p.kumas, 'pamuk'), yazi('f-kalip', 'Kalıp ve boy' + t('kalip'), p.kalip, 'bol, kısa kollu'), sec('f-mevsim', 'Mevsim' + t('mevsim'), B.MEVSIM, p.mevsim), yazi('f-adet', 'Adet', p.adet, '1', 'inputmode="numeric"')
  ];
  alanlar.push(sec('f-metal', 'Metal' + t('metal'), B.METAL, p.metal), sec('f-r', 'Resmiyet' + t('r'), B.RESMI.map((x, i) => [i, x]).slice(1), p.r), yazi('f-not', 'Not', p.not, 'düğünde giyildi, dar geliyor'));
  ac($('#d-parca'), `${ust('dp-baslik', yeni ? (saat ? 'Yeni saat' : 'Yeni parça') : p.ad)}<div class="d-ic"><div class="on-resim" id="on-resim">${gorsel(p, 'pencere')}</div>
  ${yeni ? '' : `<div class="durumlar" role="group" aria-label="Durum">${(saat ? B.SAAT_DURUM : B.DURUM).map(d => `<button type="button" class="dugme" data-is="durum" data-d="${d}" aria-pressed="${p.durum === d}">${bas(d)}</button>`).join('')}</div>
  <p class="not">${[`Kodu ${p.kod}`, p.giyim ? `${p.giyim} kez giydin, son ${tarihYaz(p.sonGiyim || B.gunISO())}` : 'Henüz giyilmedi', saat && bilekNotu(p)].filter(Boolean).map(esc).join('. ').replace(/\.?$/, '.')}${p.tahmin.length ? ' ~ işaretliler tahmin; yanlışsa düzelt.' : ''}</p>
  <div class="dugmeler"><button type="button" class="dugme" data-is="merkezAl">Bununla kombin yap</button>${varlik ? `<label class="dugme">${ikon('foto')}${p.foto ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}<input class="gizli" type="file" accept="image/*" id="f-foto"></label>${p.foto ? '<button type="button" class="metin-dugme" data-is="fotoKaldir">Fotoğrafı kaldır</button>' : ''}` : ''}</div>`}
  <form class="alanlar" id="f-form" autocomplete="off">${alanlar.join('')}</form></div>
  <div class="d-alt">${yeni ? '' : '<button type="button" class="metin-dugme sorun" data-is="sil">Sil</button>'}<button class="etiket" form="f-form">${yeni ? (saat ? 'Kutuya ekle' : 'Dolaba ekle') : 'Kaydet'}</button></div>`);
  const f = $('#f-form'), desenRengi = () => { const a = $('#hex2-alan'); if (a) a.hidden = $('#f-desen').value === 'düz'; }; desenRengi();
  f.oninput = e => {
    const h = e.target.dataset.renk, r = h && B.renkBul(e.target.value); if (r) $('#f-' + h).value = r;
    if (e.target.id === 'f-kat') $('#f-sekil').innerHTML = turler(e.target.value).map(([a, b]) => `<option value="${a}">${b}</option>`).join('');
    desenRengi(); const y = formOku(); if (y && !F.p.foto) $('#on-resim').innerHTML = C.karo(y, 'cizim');
  };
  f.onsubmit = e => { e.preventDefault(); parcaKaydet(); };
  const foto = $('#f-foto'); if (foto) foto.onchange = async () => { if (!foto.files[0]) return; try { const b = await fotoKucult(await fotoAc(foto.files[0]), 640), eski = p.foto; $('#d-parca').close(); bildir('Fotoğraf yükleniyor.'); fotoBagla(p, b, eski, true); } catch (e) { bildir(hataMetni(e)); } };
}
function formOku() {
  const o = { kat: F.p.kat }; $$('#f-form [data-f]').forEach(e => { o[e.dataset.f] = e.value; });
  if (o.desen === 'düz') o.hex2 = '';
  o.ad = o.ad.trim() || [o.renk, (B.SEKIL[o.kat][o.sekil] || '').split(',')[0].toLocaleLowerCase('tr')].filter(Boolean).join(' '); o.ad = bas(o.ad);
  return B.temizle({ ...F.p, ...o });
}
function parcaKaydet() {
  const y = formOku(), { p, yeni } = F; if (!y) return;
  if (yeni) { if (!D.acildi) return bildir('Dolabın henüz açılmadı.'); if (!D.parcalar.length) D.ilk = true; parcaEkle({ ...y, tahmin: [] }); sayacYaz(); bildir(`${y.ad} eklendi.`); }
  else { const a = Object.fromEntries(Object.entries(kayda(y)).filter(([k, v]) => !['tahmin', 'kod', 'foto', 'durum', 'giyim', 'sonGiyim'].includes(k) && JSON.stringify(v) !== JSON.stringify(p[k]))); if (Object.keys(a).length) parcaDegis(p, a); }
  $('#d-parca').close();
}

/* Parça seçici: değiştir ya da ekle */
function secAc(kod) {
  if (!D.sonuc) D.sonuc = { id: yeniId(), tarih: B.gunISO(), ad: 'Kendi kombinin', istek: { stiller: [] }, parcalar: [] };
  const eski = kod && bak(kod), secili = new Set(D.sonuc.parcalar.map(x => x.kod)), l = hazir().filter(p => (!eski || p.kat === eski.kat) && (p.kod === kod || !secili.has(p.kod)));
  if (eski) l.sort((a, b) => (b.kod === kod) - (a.kod === kod) || (b.sekil === eski.sekil) - (a.sekil === eski.sekil) || Math.abs(a.r - eski.r) - Math.abs(b.r - eski.r) || a.giyim - b.giyim);
  const dugme = p => `<button type="button" data-is="secildi" data-kod="${esc(p.kod)}" data-d="${esc(kod)}"${p.kod === kod ? ' aria-current="true"' : ''}><span class="karo">${gorsel(p, 'sec')}</span>${esc(p.ad)}</button>`;
  ac($('#d-sec'), `${ust('ds-baslik', eski ? 'Yerine ne gelsin?' : 'Parça ekle')}<div class="d-ic">${l.length > (eski ? 1 : 0) ? (eski ? [eski.kat] : B.KATLAR).map(k => { const g = l.filter(p => p.kat === k); return g.length ? `<div>${eski ? '' : `<h3 style="margin-bottom:10px">${B.KAT[k].cok}</h3>`}<div class="sec-liste">${g.map(dugme).join('')}</div></div>` : ''; }).join('') : `<p>${eski ? `Dolabında kullanılabilir başka ${esc(B.KAT[eski.kat].ad.toLocaleLowerCase('tr'))} yok.` : 'Eklenebilecek hazır parça kalmadı.'}</p>`}</div>
  ${eski ? `<div class="d-alt"><button type="button" class="metin-dugme" data-is="cikar" data-kod="${esc(kod)}">Bu parçayı çıkar</button>${D.ai !== 'kapali' && l.length > 1 ? `<button type="button" class="dugme" data-is="claudeSecsin" data-kod="${esc(kod)}">Claude seçsin</button>` : ''}</div>` : ''}`);
}
const stilAc = () => ac($('#d-stil'), `${ust('dt-baslik', 'Bütün stiller')}<div class="d-ic">${[['Temel', B.STIL.map(([a, b]) => [a, b.replace(/^[RG0-9–, ]+\.?\s*/, '')])], ...B.ATLAS].map(([g, l]) => `<div><h3 style="margin-bottom:4px">${g}</h3>${l.map(([a, b]) => `<button type="button" class="stil-satir" data-is="stil" data-d="${esc(a)}" aria-pressed="${D.stiller.includes(a)}"><b>${esc(bas(a))}</b><span>${esc(bas(b))}</span></button>`).join('')}</div>`).join('')}</div><div class="d-alt"><button type="button" class="etiket" data-is="kapat">Tamam</button></div>`);

/* ================= araçlar ================= */
const alanMetin = (ad, ip, satir = 2) => `<label class="alan" for="a-metin">${ad}<textarea id="a-metin" rows="${satir}" maxlength="1500" placeholder="${esc(ip)}"></textarea></label>`;
const alanFoto = ad => D.limit?.images ? `<div class="dugmeler"><label class="dugme">${ikon('foto')}<span id="a-foto-ad">${ad}</span><input class="gizli" type="file" accept="image/*" id="a-foto"></label></div>` : '';
const gunKarti = (g, i, ek = '') => { const l = liste(g.kodlar).map(k => k === 'YENİ' ? A.v.yeni : bak(k)).filter(Boolean); return `<button type="button" class="gun" data-is="gunAc" data-i="${i}"${ek}><span class="mini" style="--mini:${C.fon(l, g.ad)}">${C.manken(l, { icinde: g.icinde })}</span><span>${g.gun ? `<b>${esc(g.gun)}</b>` : ''}${esc(g.ad)}</span></button>`; };
const gunSatiri = (v, o, b) => { const kodlar = B.kodlariSuz(o.kodlar, b); if (kodlar.length > 1) v.gunler.push({ gun: B.kis(o.gun, 20), ad: B.adAc(o.ad, b), stil: B.kis(o.stil, 40), kodlar, icinde: liste(o.icinde).map(B.kodBul).filter(Boolean), not: B.adAc(o.not || o.metin, b) }); };
const yarin = () => { const d = new Date(); d.setDate(d.getDate() + 1); return B.gunISO(d); };
const planGunu = () => D.plan?.bas ? Math.round((B.gunOku(B.gunISO()) - B.gunOku(D.plan.bas)) / 864e5) : -1;
const ARAC = {
  haftalik: { ad: 'Haftalık plan', alt: 'Yarından başlayarak yedi gün', ikon: 'gomlek', dugme: 'Planı yap', yeniden: 'Planı yeniden yap', kirli: true,
    form: () => alanMetin('Haftan nasıl geçecek?', 'Salı toplantı, cuma akşam yemeği, hafta sonu gezi'), kayitli: () => D.plan, bos: () => ({ bas: yarin(), gunler: [], not: '' }),
    istem: b => B.haftalikIstegi(b, $('#a-metin').value.trim()), satir: (v, o, b) => { if (o.tip === 'gun' && v.gunler.length < 7) gunSatiri(v, o, b); else if (o.tip === 'not') v.not = B.adAc(o.metin, b); }, dolu: v => v.gunler.length,
    html: v => `<div class="gunler">${v.gunler.map((g, i) => gunKarti(g, i, v === D.plan && planGunu() === i ? ' aria-current="date"' : '')).join('')}</div>${v.not ? `<p>${esc(v.not)}</p>` : ''}`, bitti: v => { D.plan = v; belgeYaz('plan', v); } },
  valiz: { ad: 'Valiz hazırla', alt: 'En az parçayla gün gün kombin', ikon: 'sirtcantasi', dugme: 'Valizi hazırla', yeniden: 'Yeni valiz', kirli: true,
    form: () => `<div class="alanlar"><label class="alan" for="a-yer">Nereye?<input id="a-yer" maxlength="60" placeholder="Antalya"></label><label class="alan" for="a-gun">Kaç gün?<input id="a-gun" inputmode="numeric" maxlength="2" value="3"></label></div>${alanMetin('Ne için?', 'deniz, bir akşam yemeği, uçakla gidiyorum')}`,
    kayitli: () => D.valiz, bos: () => ({ yer: B.kis($('#a-yer').value, 60), gunler: [], liste: [], unutma: [], isaret: [] }), hazirMi: () => $('#a-yer').value.trim() ? '' : 'Nereye gittiğini yaz.',
    istem: b => B.valizIstegi(b, { gun: Math.min(14, Math.max(1, parseInt($('#a-gun').value, 10) || 3)), yer: B.kis($('#a-yer').value, 60), amac: $('#a-metin').value.trim() }),
    satir: (v, o, b) => { if (o.tip === 'gun') gunSatiri(v, o, b); else if (o.tip === 'liste') v.liste = [...new Set(liste(o.kodlar).map(B.kodBul))].filter(b); else if (o.tip === 'unutma' && v.unutma.length < 6) v.unutma.push(B.adAc(o.metin, b)); }, dolu: v => v.gunler.length,
    html: v => { const l = [...new Set([...v.liste, ...v.gunler.flatMap(g => g.kodlar)])].map(bak).filter(Boolean); return `${v.yer ? `<h3>${esc(bas(v.yer))}</h3>` : ''}<div class="gunler">${v.gunler.map((g, i) => gunKarti(g, i)).join('')}</div>${l.length ? `<div class="liste-isaret"><h3>Valiz listesi</h3>${[...l.map(p => [p.kod, p.ad]), ...v.unutma.map(m => ['+' + m, m])].map(([k, m]) => `<label><input type="checkbox" data-is="isaret" data-d="${esc(k)}"${liste(v.isaret).includes(k) ? ' checked' : ''}><span>${esc(m)}</span></label>`).join('')}</div>` : ''}`; }, bitti: v => { D.valiz = v; belgeYaz('valiz', v); } },
  alayim: { ad: 'Alayım mı?', alt: 'Dolabına göre alışveriş kararı', ikon: 'diger', dugme: 'Karar ver', yeniden: 'Karar ver',
    form: () => alanMetin('Ne almayı düşünüyorsun?', 'koyu yeşil süet ceket, 4.500 TL') + alanFoto('Fotoğrafını ekle'), bos: () => ({ kombinler: [], benzer: [] }), hazirMi: () => $('#a-metin').value.trim() || A.foto ? '' : 'Parçayı yaz ya da fotoğrafını ekle.',
    istem: b => B.alayimIstegi(b, $('#a-metin').value.trim(), !!A.foto), dolu: v => v.karar,
    satir: (v, o, b) => { const by = k => k === 'YENİ' ? v.yeni : b(k); if (o.tip === 'yeni') { const p = B.temizle({ ...o, tip: B.katBul(o.kat) === 'SAAT' ? 'saat' : 'parca', kod: '' }); if (p) v.yeni = { ...p, kod: 'YENİ' }; } else if (o.tip === 'karar') { v.karar = ['al', 'alma', 'bekle'].find(x => x === B.kck(o.karar)) || 'bekle'; v.metin = B.adAc(o.metin, b); } else if (o.tip === 'benzer') { v.benzer = B.kodlariSuz(o.kodlar, b); v.fark = B.adAc(o.metin, b); } else if (o.tip === 'kombin' && v.kombinler.length < 3) { const kodlar = B.kodlariSuz(o.kodlar, by); if (kodlar.length > 1) v.kombinler.push({ ad: B.adAc(o.ad, b), kodlar, not: B.adAc(o.metin, b) }); } },
    html: v => `${v.karar ? `<div><p class="buyuk">${{ al: 'Al.', alma: 'Alma.', bekle: 'Bekle.' }[v.karar]}</p><p style="margin-top:10px">${esc(v.metin)}</p></div>` : ''}${v.benzer.length ? `<div><h3 style="margin-bottom:8px">Dolabındaki benzerleri</h3><div class="sec-liste">${v.benzer.map(bak).filter(Boolean).map(p => `<button type="button" data-is="parca" data-id="${esc(p.id)}"><span class="karo">${gorsel(p, 'arac')}</span>${esc(p.ad)}</button>`).join('')}</div><p style="margin-top:8px">${esc(v.fark)}</p></div>` : ''}${v.kombinler.length ? `<div><h3 style="margin-bottom:8px">Alırsan</h3><div class="gunler">${v.kombinler.map((g, i) => gunKarti(g, i)).join('')}</div></div>` : ''}${v.yeni && v.karar && !A.c ? '<div><button type="button" class="dugme" data-is="aldim">Aldım, dolaba ekle</button></div>' : ''}` },
  eksik: { ad: 'Eksiklerim', alt: 'En çok yeni kombin açacak üç parça', ikon: 'trenckot', dugme: 'Eksiklerimi bul', yeniden: 'Yeniden bak', form: () => '<p>Dolabına bakıp en çok işine yarayacak üç parçayı söyler. Marka değil tür, renk ve kalıp.</p>',
    bos: () => ({ eksikler: [] }), istem: b => B.eksikIstegi(b), dolu: v => v.eksikler.length, satir: (v, o, b) => { if (o.tip !== 'eksik' || v.eksikler.length > 2) return; const p = B.temizle({ ...o, tip: B.katBul(o.kat) === 'SAAT' ? 'saat' : 'parca', kod: '' }); if (p) { const y = { ...p, kod: 'YENİ' }; v.eksikler.push({ p: y, neden: B.adAc(o.neden, b), kodlar: B.kodlariSuz(o.kodlar, k => k === 'YENİ' ? y : b(k)) }); } },
    html: v => v.eksikler.map(e => { const l = e.kodlar.map(k => k === 'YENİ' ? e.p : bak(k)).filter(Boolean); return `<div class="eksik"><span class="mini" style="--mini:${C.fon(l.length ? l : [e.p], e.p.ad)}">${l.length > 1 ? C.manken(l) : C.karo(e.p, 'cizim')}</span><div><b>${esc(e.p.ad)}</b><p>${esc(e.neden)}</p>${l.length > 1 ? `<p class="not">${esc(l.filter(p => p.kod !== 'YENİ').map(p => p.ad).join(', '))} ile.</p>` : ''}</div></div>`; }).join('') },
  puan: { ad: 'Kombinimi puanla', alt: 'Üstündekini fotoğrafla ya da anlat', ikon: 'gozluk', dugme: 'Puanla', yeniden: 'Yeniden puanla',
    form: () => alanMetin('Üstünde ne var?', 'gri kazak, siyah kot, beyaz sneaker, Casio') + alanFoto('Fotoğrafını ekle'), bos: () => ({ iyi: [], duzelt: [] }), hazirMi: () => $('#a-metin').value.trim() || A.foto ? '' : 'Üstündekileri yaz ya da fotoğrafını ekle.',
    istem: b => B.puanIstegi(b, $('#a-metin').value.trim(), !!A.foto), dolu: v => v.puan, satir: (v, o, b) => { if (o.tip === 'puan') { const n = Math.min(10, Math.max(0, parseFloat(String(o.puan).replace(',', '.')) || 0)); v.puan = n.toLocaleString('tr-TR', { maximumFractionDigits: 1 }); v.metin = B.adAc(o.metin, b); } else if (o.tip === 'iyi') v.iyi.push(B.adAc(o.metin, b)); else if (o.tip === 'duzelt') v.duzelt.push({ metin: B.adAc(o.metin, b), kodlar: B.kodlariSuz(o.kodlar, b) }); },
    html: v => `${v.puan ? `<div><p class="buyuk">${esc(v.puan)}</p><p class="soluk">10 üzerinden</p><p style="margin-top:8px">${esc(v.metin)}</p></div>` : ''}${v.iyi.length ? `<div><h3>İşleyenler</h3>${v.iyi.slice(0, 3).map(m => `<p>${esc(m)}</p>`).join('')}</div>` : ''}${v.duzelt.slice(0, 3).map(d => `<div><h3>Düzelt</h3><p>${esc(d.metin)}</p>${d.kodlar.length ? `<div class="sec-liste" style="margin-top:10px">${d.kodlar.map(bak).map(p => `<button type="button" data-is="parca" data-id="${esc(p.id)}"><span class="karo">${gorsel(p, 'arac')}</span>${esc(p.ad)}</button>`).join('')}</div>` : ''}</div>`).join('')}` }
};
let A = { tur: '', v: null, c: null, foto: null, hata: '' };
function aracAc(tur) {
  const t = ARAC[tur]; if (A.c) A.c.dur();
  A = { tur, v: t.kayitli?.() || null, c: null, foto: null, hata: '' };
  ac($('#d-arac'), `${ust('da-baslik', t.ad)}<div class="d-ic"><form id="a-form" style="display:grid;gap:12px" autocomplete="off">${t.form()}</form><div id="a-sonuc" style="display:grid;gap:20px" aria-live="polite"></div></div><div class="d-alt" id="a-alt"></div>`);
  $('#a-form').onsubmit = e => { e.preventDefault(); aracCalis(); };
  const f = $('#a-foto'); if (f) f.onchange = () => { A.foto = f.files[0] || null; $('#a-foto-ad').textContent = A.foto ? 'Fotoğraf eklendi' : 'Fotoğrafını ekle'; };
  aracCiz();
}
function aracCiz() {
  const t = ARAC[A.tur], v = A.v, dolu = v && t.dolu(v);
  icerik($('#a-sonuc'), `${A.c && !dolu ? '<p>Dolabına bakıyorum. Bir dakikayı bulabilir.</p>' : ''}${v ? t.html(v) : ''}${A.hata ? `<p class="sorun" role="alert">${esc(A.hata)}</p>` : ''}`);
  icerik($('#a-alt'), A.c ? '<button type="button" class="dugme" data-is="aracDur">Durdur</button>' : D.ai === 'kapali' ? '<p class="not">Claude bu sayfada kapalı olduğu için bu araç çalışmıyor.</p>' : `<button class="etiket" form="a-form">${dolu ? t.yeniden : t.dugme}</button>`);
}
async function aracCalis() {
  const t = ARAC[A.tur], a = A; if (a.c) return;
  a.hata = t.hazirMi?.() || (hazir().length < 3 ? 'Bunun için dolabında en az üç hazır parça olmalı.' : ''); if (a.hata) return aracCiz();
  const l = D.parcalar.filter(p => p.durum === 'hazır' || (t.kirli && ['kirli', 'ütüsüz'].includes(p.durum))), b = k => l.find(p => p.kod === k), v = t.bos(), onceki = a.v, istem = t.istem(baglam(l)), c = a.c = { dur() { c.durdu = true; } };
  a.v = v; aracCiz();
  try {
    const ek = a.foto ? { images: [await fotoKucult(await fotoAc(a.foto))] } : {}, r = await akit(c, istem, o => { t.satir(v, o, b); if (A === a) aracCiz(); }, ek);
    if (!t.dolu(v)) a.hata = 'Bu kez sonuç çıkmadı. Bir daha dene.'; else if (r.truncated) a.hata = 'Cevap yarıda kaldı.';
  } catch (e) { if (e?.code !== 'cancelled') a.hata = hataMetni(e); if (e?.code === 'refused') a.v = null; }
  a.c = null; if (t.dolu(v)) t.bitti?.(JSON.parse(JSON.stringify(v))); else a.v = onceki;
  if (A === a && $('#d-arac').open) aracCiz(); ciz();
}

/* ================= ekranlar ================= */
const EKRAN = {
  kombin() {
    const dolu = D.parcalar.length > 0, acik = D.acildi || dolu, ilk = acik && (!dolu || D.ilk);
    $('#g-aciliyor').hidden = acik; $('#g-ilk').hidden = !ilk; $('#g-istek').hidden = !acik || ilk; $('#araclar').hidden = !acik || ilk || !dolu;
    const tamam = ilk && dolu && !kutular.ilk.c;
    $('#ilk-bitti').hidden = !tamam; $('#ilk-baslik').textContent = tamam ? 'Başka ne var?' : 'Önce dolabını doldur';
    $('#ilk-metin').textContent = tamam ? 'Aklına gelen olursa ekle. Yoksa stilini seç, ilk kombinini kurayım.' : 'Kıyafetlerini, ayakkabılarını ve saatlerini aklına geldiği gibi yaz ya da fotoğrafını ekle. Bir kez yeter; sonra yalnızca stil söylersin.';
    $('#ozet').textContent = `Dolabında ${say(D.parcalar)} var.`;
    const kirli = D.parcalar.length - hazir().length; if (kirli) $('#ozet').textContent += ` ${kirli} tanesi şu an kullanılamıyor.`;
    const m = bak(D.merkez), g = planGunu(), plan = !m && D.plan && g >= 0 && D.plan.gunler?.[g];
    $('#merkez').hidden = !m && !plan;
    icerik($('#merkez'), m ? `<button type="button" class="dugme" data-is="merkezBirak" aria-label="${esc(m.ad)} etrafına kurmaktan vazgeç">${esc(m.ad)} etrafına ${ikon('kapat')}</button>` : plan ? `<button type="button" class="metin-dugme" data-is="planBugun">Planında bugün: ${esc(plan.ad)}</button>` : '');
    const ek = D.stiller.filter(s => !B.STIL.some(x => x[0] === s)), stil = a => `<button type="button" class="kart-etiket" data-is="stil" data-d="${esc(a)}" aria-pressed="${D.stiller.includes(a)}">${esc(a)}</button>`;
    icerik($('#stiller'), [...ek, ...B.STIL.map(x => x[0])].map(stil).join('') + `<button type="button" class="kart-etiket" data-is="acele" aria-pressed="${D.acele}">5 dakikam var</button><button type="button" class="kart-etiket duz" data-is="stilAc">Bütün stiller</button>`);
    $('#yap').disabled = !!D.cagri || D.ai === 'kapali'; $('#yap').textContent = D.cagri ? 'Hazırlanıyor' : 'Kombin yap'; $('#kendim').disabled = !!D.cagri;
    $('#ai-yok').hidden = D.ai !== 'kapali'; icerik($('#ai-yok'), D.ai === 'kapali' ? 'Claude bu sayfada kapalı. Parçaları kendin seçebilir ya da isteğini dolabınla birlikte kopyalayıp bir Claude sohbetine yapıştırabilirsin. <button type="button" class="metin-dugme" data-is="istekKopyala">İsteği kopyala</button>' : '');
    sahneCiz(); sonucCiz();
    $('#gecmis').hidden = !D.gecmis.length || ilk;
    yama($('#gecmis-liste'), D.gecmis.slice(0, 40).map(k => { const l = liste(k.cizim).map(B.temizle).filter(Boolean); return [k.id, `<button type="button" class="gun" data-is="gecmisAc" data-id="${esc(k.id)}"><span class="mini" style="--mini:${C.fon(l, k.id)}">${C.manken(l, { icinde: liste(k.icinde) })}</span><span><b>${esc(k.ad)}</b><span class="soluk">${esc([tarihYaz(k.tarih), k.giydi ? 'giydin' : k.begeni > 0 ? 'beğendin' : 'beğenmedin'].join(', '))}</span></span></button>`]; }));
  },
  dolap() {
    const g = D.parcalar.filter(p => p.kat !== 'SAAT'), ara = B.kck($('#ara').value).trim().split(/\s+/).filter(Boolean), suz = $('#suz').value;
    const uyan = g.filter(p => { const m = B.kck([p.ad, p.renk, p.kumas, p.kalip, p.desen, p.mevsim, p.not, p.kod, B.SEKIL[p.kat][p.sekil]].join(' ')); return ara.every(a => m.includes(a)) && (!suz || (suz === 'yok' ? p.durum !== 'hazır' : !p.giyim)); });
    $('#dolap-ozet').textContent = !D.acildi && !g.length ? 'Açılıyor.' : g.length ? say(g) + '.' : '';
    const kirli = g.filter(p => p.durum === 'kirli'), kk = $('#kirliler'); kk.hidden = !kirli.length; icerik(kk, `<span>${kirli.length} parça kirli</span><button type="button" class="metin-dugme" data-is="yikandi">Yıkandı, geri as</button>`);
    const katlar = B.KATLAR.filter(k => k !== 'SAAT' && uyan.some(p => p.kat === k));
    yama($('#raylar'), katlar.map(k => [k, `<section class="bolum-kutu"><h2>${B.KAT[k].cok}<span></span></h2><ul class="liste ${k === 'AYK' ? 'raf' : k === 'AKS' ? 'cekmece' : 'ray'}"></ul></section>`]));
    katlar.forEach(k => {
      const e = $(`#raylar > [data-k="${k}"]`), l = uyan.filter(p => p.kat === k), acik = e._acik ? l : l.slice(0, 60); $('h2 span', e).textContent = l.reduce((a, p) => a + p.adet, 0);
      yama($('ul', e), [...acik.map(p => [p.id, kart(p, 'dolap')]), ...(l.length > acik.length ? [['daha', `<li><button type="button" class="dugme" data-is="daha">${l.length - acik.length} parça daha</button></li>`]] : [])]);
    });
    const b = $('#dolap-bos'); b.hidden = !!uyan.length || !D.acildi; b.textContent = g.length ? 'Bu aramaya uyan parça yok.' : 'Askılar boş. Kıyafetlerini kutuya yaz, buraya asılsın.';
  },
  saatler() {
    const s = D.parcalar.filter(p => p.kat === 'SAAT'); $('#saat-ozet').textContent = s.length ? `${s.length} saat. Her kombinde biri seçilir.` : 'Saatlerini ekle; her kombinde uygun olan seçilir.';
    yama($('#kutu'), [...s.map(p => [p.id, kart(p, 'saat')]), ...Array.from({ length: s.length ? (6 - s.length % 6) % 6 : 6 }, (_, i) => ['bos' + i, `<li class="bosluk"><button type="button" class="kart" data-is="elle" data-yer="saat"${i ? ' tabindex="-1" aria-hidden="true"' : ' aria-label="Elle saat ekle"'}><span class="cerceve">${i ? '' : 'Elle ekle'}</span></button></li>`])]);
  },
  profil() { $('#indir').hidden = !indirici; }
};
function gorunumAc() {
  const g = location.hash.slice(1), y = EKRAN[g] ? g : 'kombin', degisti = y !== D.gorunum; D.gorunum = y;
  for (const k of Object.keys(EKRAN)) $('#g-' + k).hidden = k !== y;
  $$('.menu a').forEach(a => a.hash === '#' + y ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (degisti) scrollTo(0, 0); ciz();
}

/* ================= profil ================= */
let profilSaat = 0, profilKirli = false;
function profilDoldur() { if (!profilKirli) $$('[data-p]').forEach(e => { if (e !== document.activeElement) e.value = D.profil[e.dataset.p] || ''; }); }
async function profilYaz() {
  clearTimeout(profilSaat); if (!profilKirli || !depo) return;
  if (!D.acildi) { $('#profil-durum').textContent = 'Kayıt henüz açılmadı; birazdan yeniden denenecek.'; profilSaat = setTimeout(profilYaz, 2000); return; }
  const v = { ...D.profil }; $$('[data-p]').forEach(e => { v[e.dataset.p] = e.value.trim(); }); profilKirli = false; D.profil = v;
  $('#profil-durum').textContent = await belgeYaz('profil', v) ? 'Kaydedildi.' : '';
}
$('#profil-formu').addEventListener('input', () => { profilKirli = true; $('#profil-durum').textContent = 'Kaydediliyor'; clearTimeout(profilSaat); profilSaat = setTimeout(profilYaz, 800); });
$('#profil-formu').addEventListener('change', profilYaz); $('#profil-formu').addEventListener('submit', e => { e.preventDefault(); profilYaz(); });
const kayitMetni = () => B.kayit({ parcalar: D.parcalar, profil: D.profil, gecmis: D.gecmis });
async function kopyala(metin, tamam) {
  try { await navigator.clipboard.writeText(metin); bildir(tamam); return; } catch { /* tarayıcı izin vermedi: metni göster */ }
  if (D.gorunum !== 'profil') location.hash = 'profil';
  const t = $('#kayit-metni'); t.hidden = false; t.value = metin; setTimeout(() => { t.focus(); t.select(); }, 80); bildir('Kopyalama engellendi. Metin aşağıda seçili; elle kopyala.');
}
let indirici = null, mik = null;

/* ================= düğmeler ================= */
const F2 = () => D.parcalar.find(p => p.id === F?.p.id) || F?.p;
const ISLER = {
  stil(b) { const s = b.dataset.d, i = D.stiller.indexOf(s); if (i < 0) D.stiller.push(s); else D.stiller.splice(i, 1); if (b.closest('dialog')) b.setAttribute('aria-pressed', i < 0); ciz(); },
  acele() { D.acele = !D.acele; ciz(); }, stilAc, dur() { D.cagri?.dur(); }, kendim() { D.sonuc = null; secAc(''); ciz(); },
  rafine(b) { kombinYap(RAFINE[b.dataset.i][1]); }, degistir(b) { secAc(b.dataset.kod); },
  secildi(b) { $('#d-sec').close(); if (b.dataset.kod !== b.dataset.d) { parcaKoy(b.dataset.d, b.dataset.kod); sahneyeGit(); } }, cikar(b) { $('#d-sec').close(); parcaCikar(b.dataset.kod); },
  claudeSecsin(b) { $('#d-sec').close(); const p = bak(b.dataset.kod); kombinYap(`${p.ad} (${p.kod}) yerine aynı bölümden başka bir parça seç; gerisi olabildiğince aynı kalsın.`); },
  alternatif() { const s = D.sonuc, a = s.alternatif; sahneyeKoy({ ad: a.ad || 'Alternatif', stil: s.stil, varsayim: s.varsayim, kodlar: a.kodlar, icinde: s.parcalar.filter(x => x.icinde).map(x => x.kod), not: a.metin }); },
  giydim, begeni(b) { const s = D.sonuc, d = +b.dataset.d; s.begeni = s.begeni === d ? 0 : d; if (s.begeni >= 0) s.sebep = ''; gecmisYaz(); }, sebep(b) { const s = D.sonuc; s.sebep = s.sebep === b.dataset.d ? '' : b.dataset.d; gecmisYaz(); },
  gecmisAc(b) { const k = D.gecmis.find(x => x.id === b.dataset.id), var_ = k.kodlar.filter(bak); if (var_.length < 2) return bildir('Bu kombinin parçaları artık dolabında değil.'); sahneyeKoy({ ...k, not: var_.length < k.kodlar.length ? 'Bu kombinin bazı parçaları artık dolabında değil.' : '' }); },
  arac(b) { aracAc(b.dataset.d); }, aracDur() { A.c?.dur(); }, gunAc(b) { const g = (A.v.gunler || A.v.kombinler)[b.dataset.i]; if (g.kodlar.includes('YENİ')) return bildir('Bu kombin henüz almadığın parçayla kuruldu.'); sahneyeKoy({ ...g, varsayim: g.gun }); },
  planBugun() { const g = D.plan.gunler[planGunu()]; sahneyeKoy({ ...g, varsayim: g.gun }); }, isaret(b) { const v = A.v, k = b.dataset.d, l = liste(v.isaret); v.isaret = b.checked ? [...l, k] : l.filter(x => x !== k); belgeYaz('valiz', JSON.parse(JSON.stringify(v))); },
  aldim() { const { kod, ...p } = A.v.yeni; parcaEkle({ ...p, durum: 'hazır' }); sayacYaz(); $('#d-arac').close(); bildir(`${p.ad} dolabına eklendi.`); },
  parca(b) { const p = D.parcalar.find(x => x.id === b.dataset.id); if (p) parcaAc(p); }, elle(b) { parcaAc(b.dataset.yer === 'saat' ? B.temizle({ kat: 'SAAT', sekil: 'klasik', ad: ' ' }) : B.temizle({ kat: 'ÜST', sekil: 'tisort', ad: ' ', renk: 'beyaz' }), true); ['#f-ad'].forEach(s => { $(s).value = ''; }); },
  durum(b) { const p = F2(), d = b.dataset.d, eski = p.durum; if (d === eski) return; durumDegis([p], d); $$('[data-is=durum]', $('#d-parca')).forEach(x => x.setAttribute('aria-pressed', x === b)); F.p = { ...F.p, durum: d }; },
  sil() { const p = F2(); $('#d-parca').close(); parcaSil(p); bildir(`${p.ad} silindi.`, { dugme: 'Geri al', is: () => parcaGeri(p), sonra: () => varlikSil(p.foto) }); },
  fotoKaldir() { const p = F2(); $('#d-parca').close(); alanYaz(p.id, { foto: '' }, () => varlikSil(p.foto)); },
  merkezAl() { const p = F2(); if (p.durum !== 'hazır') return bildir(`${p.ad} şu an ${p.durum}. Önce hazır yap.`); D.merkez = p.kod; $$('dialog[open]').forEach(d => d.close()); location.hash = 'kombin'; ciz(); scrollTo(0, 0); }, merkezBirak() { D.merkez = ''; ciz(); },
  ekleDur(b) { kutular[b.dataset.yer].c?.dur(); }, fotoCikar(b) { const k = kutular[b.dataset.yer]; k.fotolar.splice(b.dataset.i, 1).forEach(f => URL.revokeObjectURL(f.url)); fotolarCiz(k); },
  silGeri(b) { const k = kutular[b.dataset.yer]; parcaGeri(k.o.silinen.splice(b.dataset.i, 1)[0]); ekleCiz(k); }, cevap(b) { const k = kutular[b.dataset.yer], q = k.o.sorular[b.dataset.i]; q.secim = +b.dataset.d; q.p = parcaDegis(q.p, q.se[q.secim].degis); ekleCiz(k); },
  ilkBitti() { D.ilk = false; ciz(); scrollTo(0, 0); }, daha(b) { b.closest('section')._acik = true; ciz(); },
  yikandi() { const l = D.parcalar.filter(p => p.durum === 'kirli'); durumDegis(l, 'hazır'); bildir(`${l.length} parça geri asıldı.`, { dugme: 'Geri al', is: () => durumDegis(l, 'kirli') }); },
  kopyala() { kopyala(kayitMetni(), 'Dolap kaydı kopyalandı.'); }, istekKopyala() { kopyala(B.sohbetMetni(baglam(hazir()), istekOku()), 'İstek kopyalandı. Bir Claude sohbetine yapıştır.'); },
  async indir() { try { await indirici.save({ filename: `dolap-kaydi-${B.gunISO()}.txt`, data: kayitMetni() }); bildir('Dosya hazır.'); } catch (e) { if (e?.code !== 'declined') bildir('Dosya indirilemedi. Kaydı kopyalayabilirsin.'); } },
  mik(b) { mik?.(b); }, kapat(b) { b.closest('dialog').close(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-is]'); if (b) return ISLER[b.dataset.is]?.(b, e);
  const p = e.target.closest('#resim [data-kod]'); if (p && D.sonuc && !D.cagri && p.dataset.kod) return secAc(p.dataset.kod);
  if (e.target.matches?.('dialog')) e.target.close();
});
$('#d-arac').addEventListener('close', () => A.c?.dur());
$('#g-istek').addEventListener('submit', e => { e.preventDefault(); kombinYap(); });
$('#ara').addEventListener('input', ciz); $('#suz').addEventListener('change', ciz);
$('#hava').addEventListener('change', e => { const n = $('#hava-notu'); n.hidden = e.target.value !== 'bak' || !!D.profil.sehir; n.innerHTML = 'Önce <a href="#profil">profiline</a> şehrini yaz.'; if (!n.hidden) e.target.value = ''; });
addEventListener('hashchange', gorunumAc);

/* ================= mikrofon ================= */
async function mikAc() {
  const d = await al('dictation'); if (!d) return;
  let alan = null, dugme = null, taban = '';
  const kapat = () => { dugme?.classList.remove('dinliyor'); dugme?.setAttribute('aria-pressed', 'false'); };
  $$('.mik').forEach(b => { b.hidden = false; });
  d.onPartial(({ text }) => { if (alan) alan.value = taban + (text && taban && !/\s$/.test(taban) && !/^\s/.test(text) ? ' ' : '') + text; });
  d.onFinal(({ text }) => { if (alan) alan.value = taban = taban ? taban + text : text.trimStart(); });
  d.onState(({ state }) => { if (state === 'idle') kapat(); else { dugme?.classList.add('dinliyor'); dugme?.setAttribute('aria-pressed', 'true'); } });
  document.addEventListener('input', e => { if (e.target === alan) taban = alan.value; });
  mik = b => {
    if (d.active()) { d.stop(); return; }
    alan = $('#' + b.dataset.alan); taban = alan.value; dugme = b;
    d.start({ language: 'tr' }).catch(e => { kapat(); if (e?.code === 'unavailable') { $$('.mik').forEach(x => { x.hidden = true; }); bildir('Türkçe konuşma burada desteklenmiyor. Yazarak devam et.'); } else if (e?.code === 'not_granted') bildir('Mikrofon izni verilmedi. Yazarak devam edebilirsin.'); else if (!['stopped', 'dismissed'].includes(e?.code)) bildir('Mikrofon açılamadı. Biraz sonra yeniden dene.'); });
  };
}

/* ================= başlangıç ================= */
function baslat(eski = {}) {
  $('#tanim').innerHTML = C.TANIM;
  $('#ortam').innerHTML = `<option value="">Fark etmez</option>${B.ORTAM.map(x => `<option>${x}</option>`).join('')}`;
  $('#hava').innerHTML = `<option value="">Mevsime göre</option>${B.HAVA.map(x => `<option>${x}</option>`).join('')}`;
  $('#arac-liste').innerHTML = Object.entries(ARAC).map(([k, t]) => { const p = B.temizle({ sekil: t.ikon, kat: B.KATLAR.find(x => B.SEKIL[x][t.ikon]), ad: t.ad }); return `<button type="button" class="arac" data-is="arac" data-d="${k}">${C.karo(p, 'taslak-ikon')}<span><b>${t.ad}</b><small>${t.alt}</small></span></button>`; }).join('');
  /* Yeni sürüm gelince yazılanlar kaybolmasın */
  for (const [id, v] of Object.entries(eski.alan || {})) { const e = document.getElementById(id); if (e && v) e.value = v; }
  Object.assign(D, { stiller: liste(eski.stiller), merkez: eski.merkez || '', acele: !!eski.acele, ilk: !!eski.ilk });
  window.claude?.hot?.snapshot?.(() => ({ stiller: D.stiller, merkez: D.merkez, acele: D.acele, ilk: D.ilk, alan: Object.fromEntries(['istek-metin', 'ortam', 'hava', 'ekle-ilk', 'ekle-dolap', 'ekle-saat', 'ara', 'suz'].map(i => [i, document.getElementById(i).value])) }));
  gorunumAc(); depoAc(); mikAc();
  sorHazir.then(async s => {
    if (!s) { D.ai = 'kapali'; return ciz(); }
    D.ai = 'var'; D.limit = await Promise.resolve(s.limits?.()).catch(() => null);
    if (D.limit?.images) $$('.foto-dugme').forEach(e => { e.hidden = false; });
    if (D.limit?.webSearch) $('#hava').insertAdjacentHTML('beforeend', '<option value="bak">Şehrimin havasına bak</option>');
    ciz();
  });
  varlikHazir.then(v => { varlik = v; }); al('downloads').then(d => { indirici = d; ciz(); });
}
if (window.claude?.hot?.ready) claude.hot.ready(baslat); else baslat(window.claude?.hot?.data ?? {});
}
