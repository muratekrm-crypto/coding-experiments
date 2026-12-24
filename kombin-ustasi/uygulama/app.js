'use strict';
/* app.js — pencereler, ekranlar, profil, düğmeler, mikrofon ve başlangıç. En son yüklenir. */

/* ================= pencereler ================= */
const ust = (id, baslik) => `<div class="d-ust"><h2 id="${id}">${esc(baslik)}</h2><button type="button" class="yuvarlak" data-is="kapat" aria-label="Kapat">${ikon('kapat')}</button></div>`;
const ac = (d, html) => { if (!d.open) d._acan = imza(document.activeElement); if (d.contains($('#bildirim'))) document.body.append($('#bildirim')); d.innerHTML = html; d._html = null; if (!d.open) d.showModal(); bildirimYeri(); };
/* Pencereyi açan düğme bu arada yeniden çizildiyse odak onun yenisine döner */
$$('dialog').forEach(d => d.addEventListener('close', () => { bildirimYeri(); const a = document.activeElement; if (a === document.body || d.contains(a)) $$('[data-is]').find(e => e.offsetParent && imza(e) === d._acan)?.focus({ preventScroll: true }); }));

/* ---------- saat bilgisi ---------- */
const KURMA = { o: 'Otomatik', e: 'Elle kurulan', p: 'Pilli', s: 'Şarjlı' };
const bilekNotu = p => {
  const b = parseFloat(String(D.profil.bilek || '').replace(',', '.')); if (!b || b < 10 || b > 25 || !p.mm) return '';
  const [a, u] = b < 15 ? [28, 36] : b <= 18 ? [36, 42] : [40, 44];
  return p.mm < a ? `Bileğin için küçük kalabilir; ${a}–${u} mm sana daha yakın.` : p.mm > u ? `Bileğin için büyük durabilir; ${a}–${u} mm sana daha yakın.` : `Bileğine uygun ölçü (${a}–${u} mm).`;
};
/* Otomatik ve elle kurulan saat, takılmayınca güç rezervi bitince durur */
function takmaNotu(p) {
  if (!p.sonGiyim) return ''; const g = Math.max(0, gunFarki(p.sonGiyim, B.gunISO())), m = Saat.bilinen(p), dur = m && /[oe]/.test(m.kur) && m.rez && g * 24 > m.rez;
  return (g === 0 ? 'Bugün taktın' : g === 1 ? 'Dün taktın' : `${g} gündür takmadın`) + (dur ? ', durmuş olabilir' : '');
}
function calismaNotu(p) {
  const m = Saat.bilinen(p); if (!m || !KURMA[m.kur]) return ''; const t = m.bas === 'sonsuz-takvim';
  return `${KURMA[m.kur]}${m.rez && /[oe]/.test(m.kur) ? `, tam kurulu yaklaşık ${m.rez} saat çalışır` : ''}.${t ? ' Durursa takvimini yeniden ayarlamak uğraştırır; takmadığın günlerde kurma kutusunda tut.' : ''}`;
}
/* Penceredeki saat gerçek zamanı gösterir */
let canliSaat = 0;
function saatiCalistir(p) {
  clearTimeout(canliSaat); const k = $('#p-saat'); if (!k || !$('#d-parca').open) return;
  const boy = Math.round(k.clientHeight * piksel()); if (boy < 20) return;
  Saat.al(B.ozet(p), boy, { an: new Date(), kadraj: 'tam' }).then(r => { if (!k.isConnected) return; if (k.width !== r.width || k.height !== r.height) { k.width = r.width; k.height = r.height; } const x = k.getContext('2d'); x.clearRect(0, 0, r.width, r.height); x.drawImage(r, 0, 0); }, () => {});
  canliSaat = setTimeout(() => saatiCalistir(p), sakin.matches ? 60000 - Date.now() % 60000 : 1000 - Date.now() % 1000);
}
$('#d-parca').addEventListener('close', () => clearTimeout(canliSaat));

/* ---------- parça penceresi ---------- */
let F = null; /* açık parça */
const F2 = () => D.parcalar.find(p => p.id === F?.p.id) || F?.p;
const giyimNotu = p => [p.kat === 'SAAT' ? (takmaNotu(p) || 'Henüz takılmadı') + '.' : p.giyim ? `${p.giyim} kez giydin, son ${tarihYaz(p.sonGiyim || B.gunISO())}.` : 'Henüz giyilmedi.', `Kodu ${p.kod}.`].join(' ');
function parcaAc(p) {
  F = { p }; const saat = p.kat === 'SAAT', bugun = B.gunISO(), t = a => p.tahmin?.includes(a) ? ' (tahmin)' : '', d = !saat && K.desenBul(p);
  const bilgi = saat ? [['Tür', Saat.BAS[Saat.cozum(p).bas]?.ad || turAdi(p)], ['Kasa', p.kasa && p.kasa + t('kasa')], ['Çap', p.mm && p.mm.toLocaleString('tr-TR') + ' mm' + t('mm')], ['Kadran', p.kadran], ['Kayış', p.kayis], ['Yedek kayış', p.yedek], ['Su dayanımı', p.su && p.su + t('su')], ['Çalışması', calismaNotu(p)], ['Ölçü', bilekNotu(p)], ['Not', p.not]]
    : [['Tür', turAdi(p)], ['Renk', p.renk], ['Desen', d ? Desen.T[d]?.ad || p.desen : p.desen], ['Kumaş', p.kumas && p.kumas + t('kumas')], ['Kalıp', p.kalip && p.kalip + t('kalip')], ['Mevsim', p.mevsim + t('mevsim')], ['Metal', p.metal], ['Resmiyet', B.RESMI[p.r].replace(/^R\d · /, '') + t('r')], ['Adet', p.adet > 1 && p.adet], ['Not', p.not]];
  ac($('#d-parca'), `${ust('dp-baslik', p.ad)}<div class="d-ic"><div class="on-resim${saat ? ' saatli' : ''}" style="--kagit:${saat ? '#c8c9cd' : fon([p], p.kod)}">${p.foto ? gorsel(p) : saat ? `<canvas class="cizim" id="p-saat" role="img" aria-label="${esc(p.ad)}, şu anki saati gösteriyor"></canvas>` : cizim(p, { ad: p.ad, on: 0 })}</div>
  <div class="dugmeler"><button type="button" class="dugme dolu" data-is="merkezAl">Bununla kombin yap</button><button type="button" class="dugme" data-is="duzenle">Düzenle</button>${saat ? `<button type="button" class="dugme" data-is="taktim" aria-pressed="${p.sonGiyim === bugun}">Bugün taktım</button>` : ''}</div>
  <div class="durumlar" role="group" aria-label="Durum">${(saat ? B.SAAT_DURUM : B.DURUM).map(x => `<button type="button" class="dugme" data-is="durum" data-d="${x}" aria-pressed="${p.durum === x}">${bas(x)}</button>`).join('')}</div>
  <dl class="bilgi">${bilgi.filter(x => x[1]).map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(bas(String(b)))}</dd></div>`).join('')}</dl>
  <p class="not" id="p-giyim">${esc(giyimNotu(p))}</p>
  ${varlik ? `<div class="dugmeler"><label class="metin-dugme dosya">${p.foto ? 'Fotoğrafı değiştir' : 'Kendi fotoğrafını koy'}<input class="gizli" type="file" accept="image/*" id="f-foto"></label>${p.foto ? '<button type="button" class="metin-dugme" data-is="fotoKaldir">Fotoğrafı kaldır, çizimi göster</button>' : ''}</div>` : ''}</div>
  <div class="d-alt"><button type="button" class="metin-dugme sorun" data-is="sil">${saat ? 'Saati sil' : 'Dolaptan sil'}</button></div>`);
  if (saat && !p.foto) saatiCalistir(p);
  const foto = $('#f-foto'); if (foto) foto.onchange = async () => { if (!foto.files[0]) return; try { const b = await fotoKucult(await fotoAc(foto.files[0]), 640), eski = p.foto; $('#d-parca').close(); bildir('Fotoğraf yükleniyor.'); fotoBagla(p, b, eski, true); } catch (e) { bildir(hataMetni(e)); } };
}

/* ---------- parça seçici: yerine başkası ya da ekle ---------- */
let secKipi = { kod: '', bos: false }; /* bos: kişi sıfırdan kendi kombinini kuruyor */
function secAc(kod = '', bos = false) {
  secKipi = { kod, bos }; const s = bos ? null : aktif(), eski = kod && bak(kod), par = sonucParcalari(s), icte = new Set(par.map(p => p.kod)), istek = { ...istekOku(), ...(s?.istek?.stiller?.length ? { stiller: s.istek.stiller } : {}) }; let l = hazir();
  const dugme = p => `<button type="button" data-is="${eski ? 'secildi' : 'ekleCikar'}" data-kod="${esc(p.kod)}"${eski ? (p.kod === kod ? ' aria-current="true"' : '') : ` aria-pressed="${icte.has(p.kod)}"`}><span class="karo">${gorsel(p)}</span>${esc(p.ad)}</button>`;
  if (eski) {
    l = l.filter(p => p.kat === eski.kat && (p.kod === kod || !icte.has(p.kod))); const uygun = Kur.sirala(l.filter(p => p.kod !== kod), par.filter(p => p.kod !== kod), istek), bu = l.filter(p => p.kod === kod), saat = eski.kat === 'SAAT';
    ac($('#d-sec'), `${ust('ds-baslik', 'Yerine ne gelsin?')}<div class="d-ic">${uygun.length ? `<p class="not">En uyumlu olan başta.</p><div class="sec-liste">${[...uygun, ...bu].map(dugme).join('')}</div>` : `<p>Dolabında hazır duran başka ${esc(B.KAT[eski.kat].ad.toLocaleLowerCase('tr'))} yok.</p><div><button type="button" class="dugme" data-is="${saat ? 'saatEkleGit' : 'ekleGit'}">${saat ? 'Saat ekle' : 'Kıyafet ekle'}</button></div>`}</div>
    <div class="d-alt"><button type="button" class="metin-dugme" data-is="cikar" data-kod="${esc(kod)}">Bu parçayı çıkar</button>${!eksikler().length ? `<button type="button" class="metin-dugme" data-is="tut" data-kod="${esc(kod)}">Bunu tut, gerisini karıştır</button>` : ''}${D.ai !== 'kapali' && uygun.length > 1 ? `<button type="button" class="metin-dugme" data-is="claudeSecsin" data-kod="${esc(kod)}">Claude seçsin</button>` : ''}</div>`);
  } else ac($('#d-sec'), `${ust('ds-baslik', bos ? 'Kendi kombinini kur' : 'Parça ekle')}<div class="d-ic"><p class="not">Bastığın parça kombine girer, bir daha basınca çıkar.</p>${B.KATLAR.map(k => { const g = l.filter(p => p.kat === k); return g.length ? `<div><h3 class="ara-baslik">${B.KAT[k].cok}</h3><div class="sec-liste">${g.map(dugme).join('')}</div></div>` : ''; }).join('') || '<p>Eklenebilecek hazır parça yok.</p>'}</div><div class="d-alt"><button type="button" class="etiket" data-is="kapat">Tamam</button></div>`);
}
/* Ekleme penceresinde parçaya basınca kombine girer ya da çıkar; pencere açık kalır */
function ekleCikar(b) {
  const kod = b.dataset.kod;
  if (secKipi.bos) { kenaraKoy(); D.sonuc = { id: yeniId(), tarih: B.gunISO(), ad: 'Kendi kombinin', istek: { stiller: [...D.stiller] }, parcalar: [{ kod, nasil: '', icinde: false }] }; secKipi.bos = false; sonYaz(); ciz(); }
  else if (sonucParcalari(aktif()).some(p => p.kod === kod)) parcaCikar(kod); else parcaKoy('', kod);
  const icte = new Set(sonucParcalari(D.sonuc).map(p => p.kod)); $$('[data-is=ekleCikar]', $('#d-sec')).forEach(x => x.setAttribute('aria-pressed', icte.has(x.dataset.kod)));
}
const stilAc = () => ac($('#d-stil'), `${ust('dt-baslik', 'Bütün stiller')}<div class="d-ic">${[['Temel', B.STIL.map(([a, b]) => [a, b.replace(/^[RG0-9–, ]+\.?\s*/, '')])], ...B.ATLAS].map(([g, l]) => `<div><h3 class="ara-baslik">${g}</h3>${l.map(([a, b]) => `<button type="button" class="stil-satir" data-is="stil" data-d="${esc(a)}" aria-pressed="${D.stiller.includes(a)}"><b>${esc(bas(a))}</b><span>${esc(bas(b))}</span></button>`).join('')}</div>`).join('')}</div><div class="d-alt"><button type="button" class="etiket" data-is="kapat">Tamam</button></div>`);

/* ================= ekranlar ================= */
const ve = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' ve ' + l.at(-1) : l[0] || '';
const rozet = p => p.durum === 'hazır' ? '' : `<span class="rozet">${esc(bas(p.durum))}</span>`;
const kart = (p, hiza) => `<li><button type="button" class="kart${p.durum === 'hazır' ? '' : ' yok'}" data-is="parca" data-id="${esc(p.id)}"><span class="cerceve">${gorsel(p, { hiza })}</span><span class="ad">${esc(p.ad)}${p.adet > 1 ? ` ×${p.adet}` : ''}</span>${rozet(p)}</button></li>`;
const saatKarti = p => `<li><button type="button" class="kart${p.durum === 'hazır' ? '' : ' yok'}" data-is="parca" data-id="${esc(p.id)}"><span class="cerceve">${gorsel(p)}</span><span class="ad">${esc(p.ad)}</span><span class="ayrinti">${esc([p.mm && p.mm.toLocaleString('tr-TR') + ' mm', p.kadran && p.kadran + (/ekran|kadran/i.test(p.kadran) ? '' : ' kadran')].filter(Boolean).join(', '))}</span>${takmaNotu(p) ? `<span class="ayrinti">${esc(takmaNotu(p))}</span>` : ''}${rozet(p)}</button>${p.durum === 'hazır' ? `<button type="button" class="metin-dugme" data-is="merkezAl" data-id="${esc(p.id)}" aria-label="${esc(p.ad)} ile kombin kur">Kombin kur</button>` : ''}</li>`;
const HIZLI = ['tisort', 'gomlek', 'kazak', 'sweatshirt', 'hoodie', 'kot', 'pantolon', 'sneaker', 'bot', 'mont', 'elbisemidi', 'etekmidi'];
const EKRAN = {
  kombin() {
    const acik = D.acildi || D.parcalar.length > 0, giysi = D.parcalar.some(p => p.kat !== 'SAAT'), ek = acik ? eksikler() : [], kirli = D.parcalar.length - hazir().length;
    $('#g-aciliyor').hidden = acik; $('#g-istek').hidden = !acik; $('#araclar').hidden = !acik || !D.parcalar.length;
    $('#ozet').textContent = !D.parcalar.length ? 'Dolabın henüz boş. Stilini seç, örnek kombinler çizeyim. Kıyafetlerini ekledikçe kombinler kendi dolabından çıkar.'
      : !giysi ? `Kutunda ${say(D.parcalar)} var, dolabında henüz kıyafet yok. Stilini seç; saatine göre kombin fikri çizeyim.`
      : `Dolabında ${say(D.parcalar)} var.${kirli ? ` ${kirli} tanesi şu an kullanılamıyor.` : ''}${ek.length ? ` Eksik olan ${ve(ek)}; onları fikir olarak çizerim.` : ''}`;
    $('#kiyafet-ekle').hidden = !ek.length; $('#kendim').hidden = !giysi;
    const sor = !D.profil.tarz && ek.length > 0 && D.acildi; $('#tarz-sor').hidden = !sor; icerik($('#tarz-sor'), sor ? `<p>Örnekler hangi tarzda olsun?</p><div class="dugmeler">${[['kadın giyim', 'Kadın giyim'], ['erkek giyim', 'Erkek giyim'], ['ikisi de', 'İkisi de']].map(([d, m]) => `<button type="button" class="dugme" data-is="tarz" data-d="${d}">${m}</button>`).join('')}</div>` : '');
    const m = bak(D.merkez), g = !m && gunKombini(B.gunISO()), plan = g && g.tur !== 'giydin' ? g : null;
    $('#merkez').hidden = !m && !plan;
    icerik($('#merkez'), m ? `<button type="button" class="dugme" data-is="merkezBirak" aria-label="${esc(m.ad)} etrafına kurmaktan vazgeç">${esc(m.ad)} etrafına ${ikon('kapat')}</button>` : plan ? `<button type="button" class="metin-dugme" data-is="planBugun">Planında bugün: ${esc(plan.ad)}</button>` : '');
    const baska = D.stiller.filter(s => !B.STIL.some(x => x[0] === s)), stil = a => `<button type="button" class="kart-etiket" data-is="stil" data-d="${esc(a)}" aria-pressed="${D.stiller.includes(a)}">${esc(a)}</button>`;
    icerik($('#stiller'), [...baska, ...B.STIL.map(x => x[0])].map(stil).join('') + `<button type="button" class="kart-etiket" data-is="acele" aria-pressed="${D.acele}">5 dakikam var</button>${ek.length ? '' : `<button type="button" class="kart-etiket" data-is="fikirAc" aria-pressed="${D.fikir}">Dolabımda olmayanı da öner</button>`}<button type="button" class="kart-etiket duz" data-is="stilAc">Bütün stiller</button>`);
    $('#yap').disabled = !!D.cagri; $('#yap').textContent = D.cagri ? 'Hazırlanıyor' : 'Kombin yap'; $('#kendim').disabled = !!D.cagri;
    $('#ai-yok').hidden = D.ai !== 'kapali'; icerik($('#ai-yok'), D.ai === 'kapali' ? `Claude bu sayfada kapalı; kombinleri sayfa kendisi kuruyor.${ek.length ? '' : ' Bir stilistten istersen isteğini dolabınla birlikte kopyalayıp bir Claude sohbetine yapıştır. <button type="button" class="metin-dugme" data-is="istekKopyala">İsteği kopyala</button>'}` : '');
    sahneCiz(); sonucCiz();
    $('#gecmis').hidden = !D.gecmis.length;
    yama($('#gecmis-liste'), D.gecmis.slice(0, 40).map(k => { const l = liste(k.cizim).map(B.temizle).filter(Boolean); return [k.id, `<button type="button" class="gun" data-is="gecmisAc" data-id="${esc(k.id)}">${miniKombin(l, liste(k.icinde), k.id)}<span><b>${esc(k.ad)}</b><span class="soluk">${esc([tarihYaz(k.tarih), k.giydi ? 'giydin' : k.begeni > 0 ? 'beğendin' : 'beğenmedin'].join(', '))}</span></span></button>`]; }));
  },
  dolap() {
    const g = D.parcalar.filter(p => p.kat !== 'SAAT'), ara = B.kck($('#ara').value).trim().split(/\s+/).filter(Boolean), suz = $('#suz').value;
    const uyan = g.filter(p => { const m = B.kck([p.ad, p.renk, p.kumas, p.kalip, p.desen, p.mevsim, p.not, p.kod, turAdi(p)].join(' ')); return ara.every(a => m.includes(a)) && (!suz || (suz === 'yok' ? p.durum !== 'hazır' : !p.giyim)); });
    $('#dolap-ozet').textContent = !D.acildi && !g.length ? 'Açılıyor.' : g.length ? say(g) + '.' : 'Henüz boş.'; $('#suzgec').hidden = !g.length;
    const kirli = g.filter(p => p.durum === 'kirli'), kk = $('#kirliler'); kk.hidden = !kirli.length; icerik(kk, `<span>${kirli.length} parça kirli</span><button type="button" class="metin-dugme" data-is="yikandi">Yıkandı, geri as</button>`);
    const katlar = B.KATLAR.filter(k => k !== 'SAAT' && uyan.some(p => p.kat === k));
    yama($('#raylar'), katlar.map(k => [k, `<section class="bolum-kutu"><h2>${B.KAT[k].cok}<span></span></h2><ul class="liste ${k === 'AYK' ? 'raf' : k === 'AKS' ? 'cekmece' : 'ray'}"></ul></section>`]));
    katlar.forEach(k => {
      const e = $(`#raylar > [data-k="${k}"]`), l = uyan.filter(p => p.kat === k), acik = e._acik ? l : l.slice(0, 60); $('h2 span', e).textContent = l.reduce((a, p) => a + p.adet, 0);
      yama($('ul', e), [...acik.map(p => [p.id, kart(p, k === 'AYK' ? 'alt' : k === 'AKS' ? '' : 'ust')]), ...(l.length > acik.length ? [['daha', `<li><button type="button" class="dugme" data-is="daha">${l.length - acik.length} parça daha</button></li>`]] : [])]);
    });
    const b = $('#dolap-bos'); b.hidden = !!uyan.length || !D.acildi; if (b.hidden) return icerik(b, '');
    if (g.length) return icerik(b, '<p>Bu aramaya uyan parça yok.</p>');
    const son = SONA[D.profil.tarz], l = HIZLI.filter(s => !son?.test(s)).map(s => TURLER.find(t => t.sekil === s)).filter(Boolean);
    icerik(b, `<h2>Neyle başlayalım?</h2><p>Sende olanı seç, rengini ve desenini ayarla, askıya as. Fotoğraf gerekmez.</p><ul class="turler">${l.map(t => `<li><button type="button" class="tur" data-is="turAc" data-d="${t.sekil}">${kapak('tur-kapak', t.i)}<span class="ad">${esc(turAdi(t))}</span></button></li>`).join('')}</ul><div class="dugmeler"><a class="dugme" href="#ekle">Bütün kıyafetler</a></div>`);
  },
  ekle() {
    const yol = location.hash.slice(1), kur = yol !== 'ekle' && yol !== 'ekle-saat' && kurucuYoldan(yol);
    $('#e-katalog').hidden = kur || yol === 'ekle-saat'; $('#e-saatler').hidden = yol !== 'ekle-saat'; $('#e-kurucu').hidden = !kur; document.body.classList.toggle('kurucuda', kur);
    if (kur) kurucuCiz(); else if (yol === 'ekle-saat') saatListesiCiz(); else { katalogCiz(); katalogAra(); }
  },
  saatler() {
    const s = D.parcalar.filter(p => p.kat === 'SAAT'); $('#saat-ozet').textContent = s.length ? `${s.length} saat. Her kombinde uygun olan seçilir.` : D.acildi ? 'Saatlerini ekle; her kombinde uygun olan seçilir.' : 'Açılıyor.';
    yama($('#kutu'), [...s.map(p => [p.id, saatKarti(p)]), ...Array.from({ length: s.length ? (6 - s.length % 6) % 6 : 6 }, (_, i) => ['bos' + i, i ? '<li class="bosluk" aria-hidden="true"><span class="kart"><span class="cerceve"></span></span></li>' : `<li class="bosluk"><a class="kart" href="#ekle-saat"><span class="cerceve"><span>${ikon('ekle')}Saat ekle</span></span></a></li>`])]);
  },
  profil() { $('#indir').hidden = !indirici; }
};
/* Adres → ekran. Katalogdan bir türe girip dönünce kaldığın yer korunur. */
let eskiYol = null; const kaydirma = {};
function gorunumAc() {
  const yol = location.hash.slice(1), g = /^ekle(-|$)/.test(yol) ? 'ekle' : Object.hasOwn(EKRAN, yol) ? yol : 'kombin', once = eskiYol; if (once !== null && once !== yol) kaydirma[once] = scrollY; eskiYol = yol; D.gorunum = g;
  for (const k of Object.keys(EKRAN)) $('#g-' + k).hidden = k !== g; if (g !== 'ekle') document.body.classList.remove('kurucuda');
  $$('.menu a').forEach(a => a.hash === '#' + g ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  EKRAN[g](); if (once === yol) return; if (once !== null && $('#bildirim').dataset.gecici) bildirimKapat();
  const icerden = once?.startsWith('ekle-') && (yol === 'ekle' || yol === 'ekle-saat' || once === 'ekle-duzen'); scrollTo(0, icerden ? kaydirma[yol] || 0 : 0);
  if (once !== null && g === 'ekle' && !$('#e-kurucu').hidden) $('#k-ad').focus({ preventScroll: true });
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
const pencereleriKapat = () => $$('dialog[open]').forEach(d => d.close());
const ISLER = {
  ...KURUCU, ...ARAC_IS, ...TAKVIM_IS,
  stil(b) { const s = b.dataset.d, i = D.stiller.indexOf(s); if (i < 0) D.stiller.push(s); else D.stiller.splice(i, 1); D.ornek = 0; if (b.closest('dialog')) b.setAttribute('aria-pressed', i < 0); ciz(); },
  acele() { D.acele = !D.acele; ciz(); }, fikirAc() { D.fikir = !D.fikir; ciz(); }, stilAc, dur() { D.cagri?.dur(); }, kendim() { secAc('', true); }, karistir() { karistir(); }, oncekiAc,
  tarz(b) { if (!D.acildi) return bildir('Dolabın henüz açılmadı. Birkaç saniye sonra yeniden dene.'); D.profil = { ...D.profil, tarz: b.dataset.d }; D.ornek = 0; belgeYaz('profil', D.profil); profilDoldur(); ciz(); },
  rafine(b) { kombinYap(RAFINE[b.dataset.i][1]); }, degistir(b) { secAc(b.dataset.kod); }, bendeVar(b) { bendeVar(b.dataset.kod); }, ekleCikar, resimKaydet,
  secildi(b) { $('#d-sec').close(); if (b.dataset.kod !== secKipi.kod) { kenaraKoy(); parcaKoy(secKipi.kod, b.dataset.kod); sahneyeGit(); } }, cikar(b) { $('#d-sec').close(); kenaraKoy(); parcaCikar(b.dataset.kod); }, tut(b) { $('#d-sec').close(); karistir([b.dataset.kod]); },
  claudeSecsin(b) { $('#d-sec').close(); const p = bak(b.dataset.kod); kombinYap(`${p.ad} (${p.kod}) yerine aynı bölümden başka bir parça seç; gerisi olabildiğince aynı kalsın.`); }, saatEkleGit() { pencereleriKapat(); location.hash = 'ekle-saat'; },
  alternatif() { const s = D.sonuc, a = s.alternatif; sahneyeKoy({ ad: a.ad || 'Alternatif', stil: s.stil, varsayim: s.varsayim, kodlar: a.kodlar, icinde: icindekiler(s), not: a.metin }); },
  giydim, begeni(b) { const s = sahiplen(), d = +b.dataset.d; s.begeni = s.begeni === d ? 0 : d; if (s.begeni >= 0) s.sebep = ''; gecmisYaz(); }, sebep(b) { const s = D.sonuc; s.sebep = s.sebep === b.dataset.d ? '' : b.dataset.d; gecmisYaz(); },
  gecmisAc(b) { const k = D.gecmis.find(x => x.id === b.dataset.id), var_ = k.kodlar.filter(bak); if (var_.length < 2) return bildir('Bu kombinin parçaları artık dolabında değil.'); sahneyeKoy({ ...k, not: var_.length < k.kodlar.length ? 'Bu kombinin bazı parçaları artık dolabında değil.' : '' }); },
  parca(b) { const p = D.parcalar.find(x => x.id === b.dataset.id); if (p) parcaAc(p); }, duzenle() { const p = F2(), g = D.gorunum === 'ekle' ? location.hash.slice(1) : D.gorunum; kurucuAc(p, { duzen: p.id, geri: g === 'ekle-duzen' ? 'dolap' : g }); },
  durum(b) { const p = F2(), d = b.dataset.d; if (d === p.durum) return; durumDegis([p], d); $$('[data-is=durum]', $('#d-parca')).forEach(x => x.setAttribute('aria-pressed', x === b)); F.p = { ...F.p, durum: d }; },
  taktim(b) { const p = F2(), bugun = B.gunISO(), takti = p.sonGiyim === bugun, a = takti ? { giyim: Math.max(0, p.giyim - 1), sonGiyim: F.once || '' } : { giyim: p.giyim + 1, sonGiyim: bugun }; if (!takti) F.once = p.sonGiyim; alanYaz(p.id, a); F.p = { ...p, ...a }; b.setAttribute('aria-pressed', !takti); $('#p-giyim').textContent = giyimNotu(F.p); },
  sil() { const p = F2(); $('#d-parca').close(); parcaSil(p); bildir(`${p.ad} silindi.`, { dugme: 'Geri al', is: () => parcaGeri(p), sonra: () => varlikSil(p.foto) }); },
  fotoKaldir() { const p = F2(); $('#d-parca').close(); alanYaz(p.id, { foto: '' }, () => varlikSil(p.foto)); },
  merkezAl(b) {
    const p = b.dataset.id ? D.parcalar.find(x => x.id === b.dataset.id) : F2(); if (!p) return; if (p.durum !== 'hazır') return bildir(`${p.ad} şu an ${p.durum}. Önce hazır yap.`);
    D.merkez = p.kod; pencereleriKapat(); if (!kayitliMi() || !sonucParcalari(D.sonuc).some(x => x.kod === p.kod)) { kenaraKoy(); D.sonuc = anindaKombin(); if (D.sonuc) sonYaz(); }
    if (D.gorunum === 'kombin') { ciz(); scrollTo(0, 0); } else location.hash = 'kombin';
  },
  merkezBirak() { D.merkez = ''; ciz(); },
  ekleDur() { kutu.c?.dur(); }, fotoCikar(b) { kutu.fotolar.splice(b.dataset.i, 1).forEach(f => URL.revokeObjectURL(f.url)); fotolarCiz(); },
  silGeri(b) { parcaGeri(kutu.o.silinen.splice(b.dataset.i, 1)[0]); ekleCiz(); }, cevap(b) { const q = kutu.o.sorular[b.dataset.i]; q.secim = +b.dataset.d; q.p = parcaDegis(q.p, q.se[q.secim].degis); ekleCiz(); },
  daha(b) { b.closest('section')._acik = true; ciz(); },
  yikandi() { const l = D.parcalar.filter(p => p.durum === 'kirli'); durumDegis(l, 'hazır'); bildir(`${l.length} parça geri asıldı.`, { dugme: 'Geri al', is: () => durumDegis(l, 'kirli') }); },
  kopyala() { kopyala(kayitMetni(), 'Dolap kaydı kopyalandı.'); }, istekKopyala() { kopyala(B.sohbetMetni(baglam(hazir()), istekOku()), 'İstek kopyalandı. Bir Claude sohbetine yapıştır.'); },
  async indir() { try { await indirici.save({ filename: `dolap-kaydi-${B.gunISO()}.txt`, data: kayitMetni() }); bildir('Dosya hazır.'); } catch (e) { if (e?.code !== 'declined') bildir('Dosya indirilemedi. Kaydı kopyalayabilirsin.'); } },
  mik(b) { mik?.(b); }, kapat(b) { b.closest('dialog').close(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-is]'); if (b) return ISLER[b.dataset.is]?.(b, e);
  if (e.target.matches?.('dialog')) e.target.close();
});
$('#g-istek').addEventListener('submit', e => { e.preventDefault(); kombinYap(); });
$('#ara').addEventListener('input', ciz); $('#suz').addEventListener('change', ciz); $('#ortam').addEventListener('change', ciz);
$('#hava').addEventListener('change', e => { const n = $('#hava-notu'); n.hidden = e.target.value !== 'bak' || !!D.profil.sehir; n.innerHTML = 'Önce <a href="#profil">profiline</a> şehrini yaz.'; if (!n.hidden) e.target.value = ''; ciz(); });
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

/* ================= resimlerin kaynakları ================= */
$('#kaynaklar').addEventListener('toggle', () => {
  const kap = $('#kaynak-liste'), SK = 'https://sketchfab.com/', CC = 'https://creativecommons.org/', bag = (u, m) => `<a href="${esc(u)}">${esc(m)}</a>`; if (kap.firstChild) return;
  kap.innerHTML = `<h3>Ayakkabı, çanta, takı ve bazı aksesuarlar</h3><p>${bag('https://amazon-berkeley-objects.s3.amazonaws.com/index.html', 'Amazon Berkeley Objects')} ürün fotoğrafları, © Amazon.com, ${bag(CC + 'licenses/by/4.0/deed.tr', 'CC BY 4.0')}. Arka planları silindi, seçtiğin renge boyanabilir hâle getirildi.</p>
  <h3>Kıyafetler</h3><p>Aşağıdaki kişilerin Sketchfab'da paylaştığı üç boyutlu modellerden çekildi. Işık, renk, kumaş ve bazı kesimler değiştirildi. Yıldızsız olanların lisansı ${bag(CC + 'licenses/by/4.0/deed.tr', 'CC BY 4.0')}, yıldızlı olanlarınki ${bag(CC + 'publicdomain/zero/1.0/deed.tr', 'CC0')}. Emeklerine teşekkürler.</p>
  <ul>${KAYNAKLAR.map(([ad, kisi, no, sayfa, acik]) => `<li>${bag(SK + '3d-models/' + no, ad)}${acik ? '*' : ''}, ${bag(SK + sayfa, kisi)}</li>`).join('')}</ul>
  <h3>Saatler ve desenler</h3><p>Bu sayfa için çizildi. Saat markaları ve model adları sahiplerinindir; sayfanın o markalarla bir ilgisi yoktur.</p>`;
});

/* ================= başlangıç ================= */
const ALANLAR = ['istek-metin', 'ortam', 'hava', 'ekle-metin', 'ara', 'suz', 'e-ara', 's-ara'];
function baslat(eski = {}) {
  $('#ortam').innerHTML = `<option value="">Fark etmez</option>${B.ORTAM.map(x => `<option>${x}</option>`).join('')}`;
  $('#hava').innerHTML = `<option value="">Mevsime göre</option>${B.HAVA.map(x => `<option>${x}</option>`).join('')}`;
  $('#arac-liste').innerHTML = [['takvim', { ad: 'Takvim', alt: 'Ne giydin, ne giyeceksin', ikon: 'takvim' }], ...Object.entries(ARAC)].map(([k, t]) => `<button type="button" class="arac" data-is="arac" data-d="${k}">${ikon(t.ikon)}<span><b>${t.ad}</b><small>${t.alt}</small></span></button>`).join('');
  ekleBaslat();
  /* Yeni sürüm gelince yazılanlar kaybolmasın; önceki sürümün üç ayrı ekleme kutusu tek kutuda toplandı */
  const alan = { ...eski.alan }, kalan = [alan['ekle-metin'], alan['ekle-ilk'], alan['ekle-dolap'], alan['ekle-saat']].filter(Boolean).join('\n'); if (kalan) alan['ekle-metin'] = kalan;
  for (const id of ALANLAR) if (alan[id]) document.getElementById(id).value = alan[id]; if (kalan) $('#yaz-kutusu').open = true;
  Object.assign(D, { stiller: liste(eski.stiller), merkez: eski.merkez || '', sonEklenen: eski.sonEklenen || '', acele: !!eski.acele, fikir: !!eski.fikir, ornek: +eski.ornek || 0, onceki: liste(eski.onceki) }); if (eski.E?.p?.kat && eski.E.yol) E = { ...YENI_E, ...eski.E };
  window.claude?.hot?.snapshot?.(() => ({ stiller: D.stiller, merkez: D.merkez, sonEklenen: D.sonEklenen, acele: D.acele, fikir: D.fikir, ornek: D.ornek, onceki: D.onceki.slice(-5), E, alan: Object.fromEntries(ALANLAR.map(i => [i, document.getElementById(i).value])) }));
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
