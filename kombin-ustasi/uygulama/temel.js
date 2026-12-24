'use strict';
/* temel.js — ortak yardımcılar, bildirimler, kayıt, parça işlemleri, Claude çağrıları ve fotoğraf.
   Sayfa betikleri aynı alanı paylaşır; sıra index.html'dedir: temel, resim, kombin, ekle, araclar, app. */
const B = Bilgi, K = Katalog;
const $ = (s, k = document) => k.querySelector(s), $$ = (s, k = document) => [...k.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const bas = s => s ? s[0].toLocaleUpperCase('tr') + s.slice(1) : '';
const kucukBas = s => s && !/^[A-ZÇĞİÖŞÜ][\p{L}]*\s+[A-Z0-9ÇĞİÖŞÜ]/u.test(s) ? s[0].toLocaleLowerCase('tr') + s.slice(1) : s;
const bekle = ms => new Promise(r => setTimeout(r, ms));
const yeniId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const sakin = matchMedia('(prefers-reduced-motion: reduce)');
const tarihYaz = s => B.gunOku(s).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
const ikon = ad => `<svg class="ikon" aria-hidden="true"><use href="#i-${ad}"/></svg>`;

const D = { parcalar: [], gecmis: [], profil: {}, sayac: {}, plan: null, valiz: null, takvim: null, acildi: false, ai: 'bekliyor', limit: null,
  gorunum: 'kombin', sonuc: null, cagri: null, deneme: null, stiller: [], merkez: '', sonEklenen: '', acele: false, fikir: false, ornek: 0, oneri: null, onceki: [], hava: null, hata: '' };

/* ================= bildirimler ================= */
let bildirimSaat = 0, bildirimSonra = null;
function bildirimKapat() { clearTimeout(bildirimSaat); $('#bildirim').hidden = true; const s = bildirimSonra; bildirimSonra = null; s?.(); }
/* Pencere açıkken bildirim onun içinde durur, yoksa karartmanın altında kalır ve düğmesine basılamaz */
function bildirimYeri(d = $$('dialog[open]').pop()) { const k = $('#bildirim'), y = d || document.body; if (k.parentNode !== y) y.append(k); }
/* gecici: başka ekrana geçince kapanır; silme gibi geri alınabilir işlerin bildirimi ekranla birlikte gitmez */
function bildir(metin, { dugme, is, sure = 7000, sonra, gecici = !dugme } = {}) {
  bildirimKapat();
  const k = $('#bildirim'); k.dataset.gecici = gecici ? '1' : ''; bildirimYeri();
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
    else if (['plan', 'valiz', 'takvim'].includes(d.id)) D[d.id] = v;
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
  dinle(db.collection(kok + '/lists/kombinler').orderBy('zaman', 'desc').limit(100), 'kombin', gecmisGeldi);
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
function parcaDegis(p, alanlar, tam = false) {
  /* Adı söylenen yeni renk ya da desen eski tonun ve çizimin yerini alır. tam: alanlar düzenleme ekranından geldi, hepsi bilerek seçildi */
  const yok = (a, b) => !tam && a in alanlar && !(b in alanlar); alanlar = { ...alanlar };
  for (const [a, l] of [['renk', ['hex']], ['desen', ['dstil', 'hex2', 'hex3', 'hex4']], ['kumas', ['doku']], ['sekil', ['model']], ['kalip', ['model']], ['kasa', ['kasaHex']], ['kadran', ['kadranHex']], ['kayis', ['kayisHex', 'kordon']]]) for (const b of l) if (yok(a, b)) alanlar[b] = '';
  if (p.kat === 'SAAT' && yok('ad', 'model')) alanlar.model = '';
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
  not_granted: 'Claude izni verilmedi. Sayfayı yenileyip izin ver; bu arada “Karıştır” Claude olmadan da kombin kurar.',
  sampling_disabled: 'Claude bu hesapta kapalı.', not_declared: 'Claude bu sayfada kapalı.', capability_disabled: 'Claude bu görünümde çalışmıyor.', capability_removed: 'Claude bu görünümde çalışmıyor.',
  rate_limited: 'Üst üste çok istek gitti. Biraz bekleyip yeniden dene.', session_expired: 'Oturumun kapanmış. claude.ai\'de yeniden giriş yapıp sayfayı yenile.',
  image_rejected: 'Bu fotoğraf okunamadı. JPEG ya da PNG olarak dene.', images_unavailable: 'Bu görünümde fotoğraf gönderilemiyor. Yazarak anlatabilirsin.',
  refused: 'Claude bu isteği yanıtlamadı. Başka sözcüklerle dene.', empty_completion: 'Cevap boş geldi. Bir daha dene.', prompt_too_large: 'Metin çok uzun. İkiye bölüp gönder.', foto: 'Bu fotoğraf açılamadı. JPEG ya da PNG olarak dene.'
};
const hataMetni = e => e?.reason === 'usage_limit' ? 'Claude kullanım sınırına ulaştın. Sınırın yenilenince dene; bu arada “Karıştır” Claude olmadan da kombin kurar.' : HATA[e?.code] || 'Bağlantı koptu. Bir daha dene.';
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
