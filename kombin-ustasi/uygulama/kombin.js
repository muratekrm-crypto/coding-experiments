'use strict';
/* kombin.js — Kombin sayfası: sahne, Claude'la ve Claude'suz kombin, sonuç satırları, geçmiş. */

/* ================= kombindeki parça ================= */
/* Sonuçtaki her satır ya dolaptaki bir kod ya da dolapta olmayan bir fikirdir ({kod: 'FİKİR1', fikir: {…}}) */
const fikirler = new WeakMap();
function kim(x) {
  if (!x?.fikir) return bak(x?.kod);
  if (!fikirler.has(x)) { const p = B.temizle({ ...x.fikir, kod: '', foto: '' }); if (p) { p.kod = x.kod; p.fikir = true; } fikirler.set(x, p); }
  return fikirler.get(x);
}
const sonucParcalari = s => liste(s?.parcalar).map(kim).filter(Boolean);
const icindekiler = s => liste(s?.parcalar).filter(x => x.icinde).map(x => x.kod);
const gercekler = s => sonucParcalari(s).filter(p => !p.fikir);
/* Dolap kombin kurmaya yetiyor mu: üst, alt ve ayakkabıdan eksik olan bölümler */
const eksikler = () => B.eksikBolum(hazir());
const mevsimSicak = () => Kur.sicaklik($('#hava')?.value === 'bak' ? D.hava?.metin || '' : $('#hava')?.value || '', new Date().getMonth());

/* Kayıtlı sonuç yoksa sahnede öneri durur: dolap yetiyorsa oradan, yetmiyorsa örneklerden */
let oneriAnahtar = '';
function oneri() {
  const h = hazir(), k = [h.map(p => p.kod).join(), D.profil.tarz, D.stiller.join(), $('#hava').value, $('#ortam').value, D.ornek, D.merkez, D.sonEklenen].join('|');
  if (D.oneri && oneriAnahtar === k) return D.oneri; oneriAnahtar = k;
  const u = !eksikler().length && anindaKombin(); if (u) return D.oneri = { ...u, oneri: true }; const q = karmaKombin(); if (q) return D.oneri = q;
  const l = Ornek.sec({ tarz: D.profil.tarz, stiller: D.stiller, sicak: mevsimSicak() }), s = Ornek.sonuc(l[D.ornek % l.length]), saatler = h.filter(p => p.kat === 'SAAT'), m = bak(D.merkez), par = sonucParcalari(s);
  const saat = m?.kat === 'SAAT' && m.durum === 'hazır' ? m : Kur.sirala(saatler, par)[0];
  return D.oneri = { ...s, id: 'ornek', tarih: B.gunISO(), istek: { stiller: [...D.stiller] }, parcalar: [...s.parcalar, ...(saat ? [{ kod: saat.kod, nasil: '', icinde: false }] : [])] };
}
/* Dolapta üst, alt ya da ayakkabı hiç yoksa: kişinin kendi parçası ortada durur, eksik bölümler örneklerden gelir */
function karmaKombin() {
  const h = hazir(), ben = h.filter(p => !['SAAT', 'AKS'].includes(p.kat)); if (!ben.length) return null;
  const istek = istekOku(), sicak = mevsimSicak(), t = D.profil.tarz, g = /kadın/.test(t) ? 'k' : /erkek/.test(t) ? 'e' : ben.some(p => SONA['erkek giyim'].test(p.sekil)) ? 'k' : ben.some(p => SONA['kadın giyim'].test(p.sekil)) ? 'e' : D.ornek % 2 ? 'k' : 'e';
  const orta = [bak(D.merkez), bak(D.sonEklenen)].find(p => ben.includes(p)) || ben[D.ornek % ben.length], var_ = x => ben.some(p => p.kat === x), ustluk = p => /^(kazak|balikci|sweatshirt|hoodie)$/.test(p.sekil), ust = var_('ÜST') || ben.some(ustluk);
  const havuz = Ornek.havuz(g).filter(p => p.kat === 'ALT' || p.kat === 'AYK' ? !var_(p.kat) : p.kat === 'ÜST' ? !ust : p.kat === 'KAT' ? !ust && ustluk(p) : p.kat === 'DIŞ' && sicak <= 1 && !var_('DIŞ')), k = Kur.kur([...h, ...havuz], { stiller: istek.stiller, ortam: istek.ortam, hava: istek.hava === 'bak' ? D.hava?.metin || '' : istek.hava, merkez: orta.kod, gecmis: D.gecmis, profil: D.profil }); if (!k) return null;
  const f = kod => havuz.find(p => p.kod === kod), par = k.kodlar.map(kod => ({ kod, ...(f(kod) ? { fikir: B.ozet(f(kod)) } : {}), nasil: k.icinde.includes(kod) ? 'içine sokulu' : '', icinde: k.icinde.includes(kod) }));
  return { ornek: true, id: 'ornek', tarih: B.gunISO(), istek, ad: kombinAdi(par.map(kim)), stil: istek.stiller.join(', '), neden: k.neden, parcalar: par };
}
const kayitliMi = () => sonucParcalari(D.sonuc).length > 0;
const aktif = () => kayitliMi() ? D.sonuc : D.acildi || D.parcalar.length ? oneri() : null;
/* Öneri üzerinde bir şey değişince kişinin kendi kombini olur ve saklanır */
function sahiplen() { if (!kayitliMi()) { const s = JSON.parse(JSON.stringify(aktif())); s.id = yeniId(); s.tarih = B.gunISO(); delete s.oneri; D.sonuc = s; } return D.sonuc; }

/* ================= sahne ================= */
let sahneSon = null, sahneSiradaki = null, sahneCalisan = null, sahneAnahtar = '';
/* Çizim biraz sürer; bu arada yenisi istenirse yalnız sonuncusu sıraya girer. Eski resim yenisi hazır olana dek durur. */
function sahneBoya(l, ic, hizli = false) {
  const k = $('#resim'), o = hizli ? Math.min(1.25, piksel()) : piksel(), W = Math.round(k.clientWidth * o), H = Math.round(k.clientHeight * o); if (W < 40 || H < 40) return Promise.resolve();
  const L = l.map(p => sahneOgesi(p, ic.includes(p.kod))).filter(Boolean), a = JSON.stringify([L, W, H]); if (a === sahneAnahtar) return sahneCalisan || Promise.resolve();
  sahneAnahtar = a; sahneSiradaki = { L, W, H, a, ad: l.map(p => p.ad).join(', ') };
  return sahneCalisan ||= (async () => {
    while (sahneSiradaki) {
      const i = sahneSiradaki; sahneSiradaki = null;
      try {
        const r = await Sahne.ciz(i.L, { en: i.W, boy: i.H, bosluk: 4, oncelik: 0 }), eski = [...k.children]; r.tuval.className = 'sahne-tuval'; k.append(r.tuval); k.setAttribute('aria-label', i.ad); sahneSon = r;
        requestAnimationFrame(() => requestAnimationFrame(() => r.tuval.classList.add('var'))); setTimeout(() => eski.forEach(e => e.remove()), sakin.matches ? 0 : 420);
      } catch { if (sahneAnahtar === i.a) sahneAnahtar = ''; }
    }
    sahneCalisan = null;
  })();
}
const sahnedeki = e => { const r = $('#resim').getBoundingClientRect(); return sahneSon ? sahneSon.bul((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) : ''; };
$('#resim').addEventListener('mousemove', e => { $('#resim').style.cursor = !D.deneme && sahnedeki(e) ? 'pointer' : ''; });
$('#resim').addEventListener('click', e => { if (D.cagri || D.deneme) return; const kod = sahnedeki(e), x = kod && liste(aktif()?.parcalar).find(y => y.kod === kod); if (x) x.fikir ? bendeVar(kod) : secAc(kod); });

const kombinAdi = l => { const kisa = p => [p.desen && p.desen !== 'düz' ? p.desen : p.renk, (B.SEKIL[p.kat][p.sekil] || p.ad).split(',')[0].toLocaleLowerCase('tr')].filter(Boolean).join(' '), a = l.find(p => p.kat === 'TEK') || [...l].reverse().find(p => ['KAT', 'ÜST'].includes(p.kat)), b = l.find(p => p.kat === 'ALT'); return bas([a, b].filter(Boolean).map(kisa).join(', ')) || 'Kombin'; };
/* Örnekle karışık kombinde hangi parçaların kişinin olduğunu söyler */
function fikirNotu(l) {
  const b = l.filter(p => !p.fikir), ad = [...new Set(b.map(p => p.kat === 'SAAT' ? 'saat' : (B.SEKIL[p.kat]?.[p.sekil] || p.ad).split(',')[0].toLocaleLowerCase('tr')))];
  if (b.length === l.length) return ''; if (!b.length) return 'Örnek kombin. Bu parçalar henüz dolabında değil.'; if (b.every(p => p.kat === 'SAAT')) return 'Örnek kombin. Saat senin, kıyafetler fikir.';
  return ad.length > 3 ? 'Eksik parçalar fikir, gerisi dolabından.' : `${bas(ve(ad))} senin, gerisi fikir.`;
}
function sahneCiz() {
  const s = aktif(); let ad = '', alt = '';
  if (D.deneme) { ad = D.deneme.ad; alt = D.deneme.alt; sahneBoya(D.deneme.liste, D.deneme.icinde || [], true); }
  else if (s) {
    const l = sonucParcalari(s); ad = s.ad || 'Kombin';
    alt = s.ornek ? fikirNotu(l) : [s.oneri ? 'Dolabından anında kuruldu' : '', s.stil, s.varsayim, s.tarih !== B.gunISO() && tarihYaz(s.tarih)].filter(Boolean).map(x => bas(x).replace(/\.$/, '') + '.').join(' ');
    if (!D.cagri) kagit(fon(l, s.id + s.ad)); sahneBoya(l, icindekiler(s));
  }
  $('#sahne').classList.toggle('deneniyor', !!D.deneme); $('#s-ad').textContent = ad; $('#s-alt').textContent = alt; $('#dur').hidden = !D.cagri; $('#karistir').hidden = !!D.cagri || !s; $('#onceki').hidden = !!D.cagri || !D.onceki.length;
}
const sahneyeGit = () => { if (matchMedia('(max-width:679px)').matches) $('#sahne').scrollIntoView({ behavior: sakin.matches ? 'auto' : 'smooth', block: 'start' }); };

/* ================= anında kombin ================= */
const gosterilen = new Set();
function anindaKombin(tut = []) {
  const istek = istekOku(), h = hazir(), k = Kur.kur(h, { stiller: istek.stiller, ortam: istek.ortam, hava: istek.hava === 'bak' ? D.hava?.metin || '' : istek.hava, merkez: istek.merkezKod, tut, gecmis: D.gecmis, profil: D.profil, disla: gosterilen });
  if (!k) return null; if (gosterilen.size > 60) gosterilen.clear(); gosterilen.add(k.im);
  return { id: yeniId(), tarih: B.gunISO(), istek, hizli: true, ad: kombinAdi(k.kodlar.map(bak)), stil: istek.stiller.join(', '), neden: k.neden, parcalar: k.kodlar.map(kod => ({ kod, nasil: k.icinde.includes(kod) ? 'içine sokulu' : '', icinde: k.icinde.includes(kod) })) };
}
/* Geri dönülebilsin diye eldeki kombin bir kenara konur */
function kenaraKoy() { const s = aktif(); if (!s) return; D.onceki.push(JSON.parse(JSON.stringify(s))); if (D.onceki.length > 15) D.onceki.shift(); }
function karistir(tut = []) {
  if (D.cagri || (!D.acildi && !D.parcalar.length)) return;
  D.hata = ''; kenaraKoy(); const s = eksikler().length ? null : anindaKombin(tut);
  if (s) { D.sonuc = s; sonYaz(); } else { D.ornek++; D.sonuc = null; D.sonEklenen = ''; }
  ciz(); sahneyeGit(); sesli('Yeni kombin: ' + sonucParcalari(aktif()).map(p => p.ad).join(', '));
}
function oncekiAc() { const s = D.onceki.pop(); if (!s) return; if (s.ornek && s.id === 'ornek') { D.sonuc = null; D.ornek = Math.max(0, D.ornek - 1); oneri(); D.oneri = s; } else { delete s.oneri; D.sonuc = s; sonYaz(); } ciz(); }

/* ================= kombin sonucu ================= */
const RAFINE = [['Daha sade', 'Daha sade olsun.'], ['Daha gösterişli', 'Daha gösterişli olsun.'], ['Daha rahat', 'Daha rahat olsun.'], ['Daha resmî', 'Daha resmî olsun.'], ['Akşama çevir', 'Bu gündüz kombinini en az değişiklikle akşama taşı.'],
  ['Başka ayakkabı', 'Ayakkabı değişsin; gerekiyorsa kemer ve saat ona uysun.'], ['Başka saat', 'Saat değişsin; başka uygun saat yoksa neden bunun kaldığını söyle.'], ['Bambaşka bir şey', 'Aynı istek için ekrandakinden tamamen farklı bir kombin kur; hiçbir ana parça ortak olmasın.']];
const SEBEP = ['Renkler uymadı', 'Fazla resmî', 'Fazla rahat', 'Çok katlı', 'Bana göre değil'];
function sonucCiz() {
  const s = aktif(), k = $('#sonuc'), hata = D.hata ? `<p class="sorun" role="alert">${esc(D.hata)}</p>` : '';
  if (D.deneme || !s) return icerik(k, hata);
  const l = B.sirala(s.parcalar.map(x => ({ ...x, p: kim(x) })).filter(x => x.p).map(x => ({ ...x, kat: x.p.kat }))), bitti = !D.cagri, alt = s.alternatif, altParca = liste(alt?.kodlar).map(bak).filter(Boolean), fikir = l.filter(x => x.p.fikir), gercek = l.length - fikir.length, kendi = !s.oneri && !s.ornek;
  const par = (b, m) => m ? `<div><h3>${b}</h3><p>${esc(m)}</p></div>` : '';
  const satir = x => { const f = x.p.fikir; return `<li class="parca${f ? ' fikir' : ''}"><button type="button" class="karo" ${f ? `data-is="bendeVar" data-kod="${esc(x.kod)}"` : `data-is="parca" data-id="${esc(x.p.id)}"`} aria-label="${esc(x.p.ad)}, ${f ? 'dolabına ekle' : 'ayrıntı'}">${gorsel(x.p)}</button><div><span class="bolum">${B.KAT[x.kat].ad}${f ? ', <span class="fikir-not">dolabında yok</span>' : x.p.durum === 'hazır' ? '' : `, <span class="sorun">${esc(x.p.durum)}</span>`}</span><b>${esc(x.p.ad)}</b>${x.nasil ? `<small>${esc(bas(x.nasil))}</small>` : ''}</div>${!bitti ? '' : f ? `<button type="button" class="dugme kucuk" data-is="bendeVar" data-kod="${esc(x.kod)}" aria-label="${esc(x.p.ad)} bende var, dolabıma ekle">Bende var</button>` : `<button type="button" class="metin-dugme" data-is="degistir" data-kod="${esc(x.kod)}" aria-label="${esc(x.p.ad)} yerine başka parça">Değiştir</button>`}</li>`; };
  icerik(k, `${hata}
  ${bitti && fikir.length ? `<p class="ipucu">“Bende var” dersen rengini ve desenini kendininkine göre ayarlayıp dolabına asarsın. Fotoğraf gerekmez.</p>` : ''}
  <ul class="parcalar">${l.map(satir).join('')}</ul>
  ${bitti ? `<div class="hukum">${!fikir.length ? `<button type="button" class="dugme" data-is="giydim" aria-pressed="${!!s.giydi}">Bunu giydim</button>` : ''}${gercek > 1 && kendi ? `<button type="button" class="dugme" data-is="begeni" data-d="1" aria-pressed="${s.begeni > 0}">Beğendim</button><button type="button" class="dugme" data-is="begeni" data-d="-1" aria-pressed="${s.begeni < 0}">Beğenmedim</button>` : ''}${gercek > 1 && !fikir.length ? '<button type="button" class="dugme" data-is="guneKoy">Bir güne koy</button>' : ''}<button type="button" class="metin-dugme" data-is="degistir" data-kod="">Parça ekle</button>${indirici ? '<button type="button" class="metin-dugme" data-is="resimKaydet">Resim olarak kaydet</button>' : ''}</div>` : ''}
  ${bitti && s.begeni < 0 ? `<div><h3 class="soluk">Neyi beğenmedin?</h3><div class="etiketler">${SEBEP.map(m => `<button type="button" class="kart-etiket" data-is="sebep" data-d="${m}" aria-pressed="${s.sebep === m}">${m}</button>`).join('')}</div></div>` : ''}
  <div class="aciklama">${s.saatsiz && !l.some(x => x.kat === 'SAAT') ? par('Saat', s.saatsiz) : ''}${par(s.elle ? 'Neden oldu (sen değiştirmeden önce)' : 'Neden oldu', s.neden)}${par('Son dokunuş', s.dokunus)}${par('Dikkat', s.uyari)}${par('Dolabında yok', s.eksik)}</div>
  ${altParca.length > 1 ? `<div class="alternatif"><button type="button" class="gun" data-is="alternatif" aria-label="Alternatifi göster"><span class="mini" style="--mini:${fon(altParca, s.id + 'b')}">${kombinResmi(altParca, icindekiler(s))}</span></button><div><h3>Alternatif${alt.ad ? ': ' + esc(alt.ad) : ''}</h3><p>${esc(alt.metin)}</p><button type="button" class="metin-dugme" data-is="alternatif">Bunu göster</button></div></div>` : par('Alternatif', alt?.metin)}
  ${bitti && D.ai !== 'kapali' && l.length > 1 ? `<div><h3>Şöyle değişsin</h3><div class="etiketler" style="margin-top:8px">${RAFINE.map(([a], i) => `<button type="button" class="kart-etiket" data-is="rafine" data-i="${i}">${a}</button>`).join('')}</div></div>` : ''}`);
}
const sonYaz = () => belgeYaz('son', JSON.parse(JSON.stringify(D.sonuc)));

/* Fikir parçayı katalogda açar; dolaba eklenince kombindeki yerine geçer */
function bendeVar(kod) { const x = liste(aktif()?.parcalar).find(y => y.kod === kod), p = x && kim(x); if (!p) return; const { kod: _, fikir, ...o } = p; kurucuAc(o, { yerine: kod }); }
function fikirYerine(fikirKod, p) {
  const s = sahiplen(), i = s.parcalar.findIndex(x => x.kod === fikirKod && x.fikir), y = { kod: p.kod, nasil: i < 0 ? '' : s.parcalar[i].nasil, icinde: i >= 0 && !!s.parcalar[i].icinde && B.icineGirer(p) };
  if (i < 0) s.parcalar.push(y); else s.parcalar[i] = y;
  if (s.ornek && s.parcalar.every(x => !x.fikir)) delete s.ornek; sonYaz();
}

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
/* Claude düşünürken sahne dolapta gezinir */
function denemeSec() {
  const h = hazir(), k = Kur.kur(h, { deneme: 14 }); if (k) return { liste: k.kodlar.map(bak), icinde: k.icinde };
  const l = Ornek.sec({ tarz: D.profil.tarz, sicak: mevsimSicak() }), s = Ornek.sonuc(l[Math.floor(Math.random() * l.length)]), saat = h.filter(p => p.kat === 'SAAT'); return { liste: [...sonucParcalari(s), ...(saat.length ? [saat[Math.floor(Math.random() * saat.length)]] : [])], icinde: icindekiler(s) };
}
function denemeBaslat(ad, alt) {
  const d = D.deneme = { ad, alt, ...denemeSec() }; if (sakin.matches) return;
  (async () => { while (D.deneme === d) { await Promise.all([sahneCalisan, bekle(1500)]); if (D.deneme === d && !document.hidden && D.gorunum === 'kombin') { Object.assign(d, denemeSec()); sahneCiz(); } } })();
}
const denemeBitir = () => { D.deneme = null; };

async function kombinYap(degisiklik = '') {
  if (D.cagri || !depo) return; if (D.ai === 'kapali') return karistir();
  const h = hazir(), onceki = aktif(), taban = degisiklik && onceki ? { parcalar: sonucParcalari(onceki), degisiklik } : null, istek = taban ? { ...onceki.istek, stiller: liste(onceki.istek?.stiller) } : istekOku();
  istek.fikir = D.fikir || eksikler().length > 0;
  const s = { id: yeniId(), tarih: B.gunISO(), istek, parcalar: [] }, c = D.cagri = { dur() { c.durdu = true; } }, bakHazir = k => h.find(p => p.kod === k), eldeki = kayitliMi() ? D.sonuc : null;
  let dolaba = false, hata = null, kesik = false; kenaraKoy();
  D.hata = ''; denemeBaslat(h.length > 3 ? 'Dolabına bakıyorum' : 'Kombinini düşünüyorum', 'İlk cevap bir dakikayı bulabilir. İlk seferde Claude izin ister.'); ciz(); sahneyeGit(); sesli('Kombin hazırlanıyor.');
  try {
    let hava = istek.hava;
    if (hava === 'bak') { const ad = D.deneme.ad; D.deneme.ad = `${D.profil.sehir} bugün nasıl?`; hava = await havayaBak(c); if (D.deneme) D.deneme.ad = ad; }
    if (c.durdu) throw { code: 'cancelled' };
    kesik = (await akit(c, B.kombinIstegi(baglam(h, hava), istek, taban), o => {
      if (o.tip === 'dolap') { dolaba = true; return; }
      const n = s.parcalar.length; B.kombinEkle(s, o, bakHazir);
      if (s.parcalar.length > n) { if (D.deneme) denemeBitir(); D.sonuc = s; }
      if (D.sonuc === s) { sahneCiz(); sonucCiz(); }
    })).truncated;
  } catch (e) { hata = e; }
  denemeBitir(); D.cagri = null;
  if (hata?.code === 'refused') s.parcalar = [];
  if (dolaba && !s.parcalar.length) { D.onceki.pop(); D.sonuc = eldeki; ciz(); const k = $('#ekle-metin'); k.value = [k.value.trim(), istek.metin].filter(Boolean).join('\n'); $('#istek-metin').value = ''; location.hash = 'ekle'; $('#yaz-kutusu').open = true; setTimeout(() => $('#yaz-kutusu').scrollIntoView({ block: 'start' }), 80); ekle(); return; }
  if (istek.merkezKod && s.parcalar.length && bakHazir(istek.merkezKod) && !s.parcalar.some(x => x.kod === istek.merkezKod)) { D.sonuc = s; parcaKoy('', istek.merkezKod, false); }
  if (s.parcalar.length > 1) {
    D.sonuc = s; if (hata && hata.code !== 'cancelled' || kesik) D.hata = 'Cevap yarıda kaldı; gelen parçalar bunlar.';
    s.ad ||= 'Kombin'; sonYaz(); sesli(`Kombin hazır: ${s.ad}. ${sonucParcalari(s).map(p => p.ad).join(', ')}`);
  } else { D.onceki.pop(); D.sonuc = eldeki; D.hata = hata?.code === 'cancelled' ? '' : hata ? hataMetni(hata) : 'Bu kez kombin çıkmadı. Bir daha dene.'; }
  ciz();
}

/* ================= ekrandaki kombinde parça değiştir, ekle, çıkar ================= */
function ayrildi(s) { if (s.giydi || s.begeni) { s.id = yeniId(); s.giydi = false; s.begeni = 0; s.sebep = ''; s.tarih = B.gunISO(); } s.elle = !!s.neden && !s.hizli && !s.ornek; if (s.hizli || s.ornek) s.neden = ''; }
function parcaKoy(eski, kod, kaydet = true) {
  const s = sahiplen(), p = bak(kod); if (!p) return;
  let i = s.parcalar.findIndex(x => x.kod === eski);
  if (i < 0 && ['ALT', 'TEK', 'AYK', 'SAAT'].includes(p.kat)) i = s.parcalar.findIndex(x => kim(x)?.kat === p.kat);
  const y = { kod, nasil: '', icinde: i >= 0 ? !!s.parcalar[i].icinde && B.icineGirer(p) : false };
  if (i < 0) s.parcalar.push(y); else s.parcalar[i] = y;
  if (p.kat === 'SAAT') s.saatsiz = '';
  if (s.ornek && s.parcalar.every(x => !x.fikir)) delete s.ornek;
  if (kaydet) { ayrildi(s); if (s.hizli) s.ad = kombinAdi(sonucParcalari(s)); sonYaz(); sahneCiz(); sonucCiz(); }
}
function parcaCikar(kod) { const s = sahiplen(); s.parcalar = s.parcalar.filter(x => x.kod !== kod); ayrildi(s); sonYaz(); ciz(); }
function sahneyeKoy({ ad, stil, kodlar, icinde, not, varsayim }) {
  kenaraKoy();
  D.sonuc = { id: yeniId(), tarih: B.gunISO(), ad, stil: stil || '', varsayim: varsayim || '', neden: not || '', istek: { stiller: stil ? [stil] : [] }, parcalar: liste(kodlar).filter(bak).map(kod => ({ kod, nasil: '', icinde: liste(icinde).includes(kod) })) };
  D.hata = ''; sonYaz(); $$('dialog[open]').forEach(d => d.close()); location.hash = 'kombin'; ciz(); setTimeout(sahneyeGit, 60);
}
/* Giydim, beğendim: geçmişe yazılır, sonraki kombinlerde Claude bunu görür */
function gecmisYaz() {
  const s = sahiplen(), eski = D.gecmis.find(k => k.id === s.id);
  if (!s.giydi && !s.begeni) { if (eski) belgeSil('kombinler/' + s.id); }
  else {
    const l = sonucParcalari(s);
    belgeYaz('kombinler/' + s.id, { zaman: eski?.zaman || Date.now(), tarih: B.gunISO(), ad: s.ad || 'Kombin', stil: s.stil || '', kodlar: l.filter(p => !p.fikir).map(p => p.kod), icinde: icindekiler(s), giydi: !!s.giydi, begeni: s.begeni || 0, neden: s.sebep || '', cizim: l.map(p => ({ kod: p.kod, ...B.ozet(p) })) });
  }
  sonYaz(); ciz();
}
function giydim() {
  const s = sahiplen(), l = gercekler(s), bugun = B.gunISO(); s.giydi = !s.giydi;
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

/* ================= resim olarak kaydet ================= */
/* Kâğıt renginde, dikey bir kart: başlık, kombin, parça adları */
async function resimKaydet() {
  const s = aktif(), l = sonucParcalari(s), W = 1080, H = 1440, t = tuvalYap(W, H), x = t.getContext('2d'), renk = fon(l, s.id + s.ad); bildir('Resim hazırlanıyor.', { sure: 20000 });
  try {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, renk); g.addColorStop(.86, renk); g.addColorStop(1, '#' + [1, 3, 5].map(i => Math.round(parseInt(renk.slice(i, i + 2), 16) * .88).toString(16).padStart(2, '0')).join('')); x.fillStyle = g; x.fillRect(0, 0, W, H); await document.fonts?.load('700 84px "Bodoni Moda"').catch(() => 0);
    x.fillStyle = '#151515'; x.textBaseline = 'alphabetic'; let b = 92; const font = () => { x.font = `700 ${b}px "Bodoni Moda", Didot, Georgia, serif`; }; font(); while (x.measureText(s.ad).width > W - 120 && b > 44) { b -= 4; font(); } x.fillText(s.ad, 60, 64 + b * .8);
    const r = await Sahne.ciz(l.map(p => sahneOgesi(p, icindekiler(s).includes(p.kod))).filter(Boolean), { en: W - 40, boy: 1090, bosluk: 4, oncelik: 0 }); x.drawImage(r.tuval, 20, 170);
    x.font = '500 27px Figtree, system-ui, sans-serif'; const satirlar = ['']; for (const [i, p] of l.entries()) { const ek = p.ad + (i < l.length - 1 ? ', ' : ''); if (x.measureText(satirlar.at(-1) + ek).width > W - 120) satirlar.push(''); satirlar[satirlar.length - 1] += ek; }
    satirlar.slice(0, 4).forEach((m, i, a) => x.fillText(m, 60, H - 52 - (a.length - 1 - i) * 38));
    const dosya = await new Promise(ok => t.toBlob(ok, 'image/png')), ad = B.kck(s.ad).replace(/[çğıöşü]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kombin';
    await indirici.save({ filename: `${ad}.png`, data: dosya }); bildir('Resim hazır.', { sure: 4000 });
  } catch (e) { if (e?.code === 'declined') bildirimKapat(); else bildir('Resim kaydedilemedi. Biraz sonra yeniden dene.'); }
}
