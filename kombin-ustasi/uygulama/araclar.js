'use strict';
/* araclar.js — Claude'un dolaba bakarak yaptığı öteki işler (plan, valiz, alışveriş, puan, soru) ve ay takvimi. */

/* ================= araçlar ================= */
const alanMetin = (ad, ip, satir = 2) => `<label class="alan" for="a-metin">${ad}<textarea id="a-metin" rows="${satir}" maxlength="1500" placeholder="${esc(ip)}"></textarea></label>`;
const alanFoto = ad => D.limit?.images ? `<div class="dugmeler"><label class="dugme">${ikon('foto')}<span id="a-foto-ad">${ad}</span><input class="gizli" type="file" accept="image/*" id="a-foto"></label></div>` : '';
const miniKombin = (l, ic, tohum) => `<span class="mini" style="--mini:${fon(l, tohum)}">${kombinResmi(l, ic)}</span>`;
const secListe = l => `<div class="sec-liste">${l.map(p => `<button type="button" data-is="parca" data-id="${esc(p.id)}"><span class="karo">${gorsel(p)}</span>${esc(p.ad)}</button>`).join('')}</div>`;
const gunKarti = (g, i, ek = '') => { const l = liste(g.kodlar).map(k => k === 'YENİ' ? A.v.yeni : bak(k)).filter(Boolean); return `<button type="button" class="gun" data-is="gunAc" data-i="${i}"${ek}>${miniKombin(l, liste(g.icinde), g.ad)}<span>${g.gun ? `<b>${esc(g.gun)}</b>` : ''}${esc(g.ad)}</span></button>`; };
const gunSatiri = (v, o, b) => { const kodlar = B.kodlariSuz(o.kodlar, b); if (kodlar.length > 1) v.gunler.push({ gun: B.kis(o.gun, 20), ad: B.adAc(o.ad, b), stil: B.kis(o.stil, 40), kodlar, icinde: liste(o.icinde).map(B.kodBul).filter(k => kodlar.includes(k) && B.icineGirer(b(k))), not: B.adAc(o.not || o.metin, b) }); };
const gunEkle = (g, n) => { const d = B.gunOku(g); d.setDate(d.getDate() + n); return B.gunISO(d); }, gunFarki = (a, b) => Math.round((B.gunOku(b) - B.gunOku(a)) / 864e5);
const planGunu = (g = B.gunISO()) => D.plan?.bas ? gunFarki(D.plan.bas, g) : -1;
/* tam: dolapta üst, alt ve ayakkabı olmadan çalışmaz */
const ARAC = {
  haftalik: { ad: 'Haftalık plan', alt: 'Yarından başlayarak yedi gün', ikon: 'plan', dugme: 'Planı yap', yeniden: 'Planı yeniden yap', kirli: true, tam: true,
    form: () => alanMetin('Haftan nasıl geçecek?', 'Salı toplantı, cuma akşam yemeği, hafta sonu gezi'), kayitli: () => D.plan, bos: () => ({ bas: gunEkle(B.gunISO(), 1), gunler: [], not: '' }),
    istem: b => B.haftalikIstegi(b, $('#a-metin').value.trim()), satir: (v, o, b) => { if (o.tip === 'gun' && v.gunler.length < 7) gunSatiri(v, o, b); else if (o.tip === 'not') v.not = B.adAc(o.metin, b); }, dolu: v => v.gunler.length,
    html: v => `<div class="gunler">${v.gunler.map((g, i) => gunKarti(g, i, v === D.plan && planGunu() === i ? ' aria-current="date"' : '')).join('')}</div>${v.not ? `<p>${esc(v.not)}</p>` : ''}`, bitti: v => { D.plan = v; belgeYaz('plan', v); } },
  valiz: { ad: 'Valiz hazırla', alt: 'En az parçayla gün gün kombin', ikon: 'valiz', dugme: 'Valizi hazırla', yeniden: 'Yeni valiz', kirli: true, tam: true,
    form: () => `<div class="alanlar"><label class="alan" for="a-yer">Nereye?<input id="a-yer" maxlength="60" placeholder="Antalya"></label><label class="alan" for="a-gun">Kaç gün?<input id="a-gun" inputmode="numeric" maxlength="2" value="3"></label></div>${alanMetin('Ne için?', 'deniz, bir akşam yemeği, uçakla gidiyorum')}`,
    kayitli: () => D.valiz, bos: () => ({ yer: B.kis($('#a-yer').value, 60), gunler: [], liste: [], unutma: [], isaret: [] }), hazirMi: () => $('#a-yer').value.trim() ? '' : 'Nereye gittiğini yaz.',
    istem: b => B.valizIstegi(b, { gun: Math.min(14, Math.max(1, parseInt($('#a-gun').value, 10) || 3)), yer: B.kis($('#a-yer').value, 60), amac: $('#a-metin').value.trim() }),
    satir: (v, o, b) => { if (o.tip === 'gun') gunSatiri(v, o, b); else if (o.tip === 'liste') v.liste = [...new Set(liste(o.kodlar).map(B.kodBul))].filter(b); else if (o.tip === 'unutma' && v.unutma.length < 6) v.unutma.push(B.adAc(o.metin, b)); }, dolu: v => v.gunler.length,
    html: v => { const l = [...new Set([...liste(v.liste), ...v.gunler.flatMap(g => g.kodlar)])].map(bak).filter(Boolean); return `${v.yer ? `<h3>${esc(bas(v.yer))}</h3>` : ''}<div class="gunler">${v.gunler.map((g, i) => gunKarti(g, i)).join('')}</div>${l.length ? `<div class="liste-isaret"><h3>Valiz listesi</h3>${[...l.map(p => [p.kod, p.ad]), ...liste(v.unutma).map(m => ['+' + m, m])].map(([k, m]) => `<label><input type="checkbox" data-is="isaret" data-d="${esc(k)}"${liste(v.isaret).includes(k) ? ' checked' : ''}><span>${esc(m)}</span></label>`).join('')}</div>` : ''}`; }, bitti: v => { D.valiz = v; belgeYaz('valiz', v); } },
  sor: { ad: 'Stiliste sor', alt: 'Aklındaki giyim sorusu, dolabına göre', ikon: 'sor', dugme: 'Sor', yeniden: 'Sor',
    form: () => alanMetin('Sorun', 'Lacivert takımla kahverengi ayakkabı olur mu? Düğünde hangi saat?') + alanFoto('Fotoğraf ekle'), hazirMi: () => $('#a-metin').value.trim() ? '' : 'Sorunu yaz.',
    bos: () => ({ l: [{ soru: $('#a-metin').value.trim(), metin: '', ek: '', kodlar: [] }, ...liste(A.v?.l)].slice(0, 8) }), istem: b => B.sorIstegi(b, $('#a-metin').value.trim(), !!A.foto, liste(A.v?.l).slice(1, 4)), dolu: v => v.l[0]?.metin,
    satir: (v, o, b) => { const c = v.l[0]; if (o.tip === 'cevap') c.metin = B.adAc(o.metin, b); else if (o.tip === 'ek') c.ek = B.adAc(o.metin, b); if (o.kodlar) c.kodlar = B.kodlariSuz(o.kodlar, b); },
    html: v => v.l.filter(c => c.metin).map(c => `<div class="cevap"><h3>${esc(c.soru)}</h3><p>${esc(c.metin)}</p>${c.ek ? `<p>${esc(c.ek)}</p>` : ''}${c.kodlar.length ? secListe(c.kodlar.map(bak).filter(Boolean)) : ''}</div>`).join(''), bitti: () => { const m = $('#a-metin'); if (m) m.value = ''; } },
  alayim: { ad: 'Alayım mı?', alt: 'Dolabına göre alışveriş kararı', ikon: 'alayim', dugme: 'Karar ver', yeniden: 'Karar ver',
    form: () => alanMetin('Ne almayı düşünüyorsun?', 'koyu yeşil süet ceket, 4.500 TL') + alanFoto('Fotoğrafını ekle'), bos: () => ({ kombinler: [], benzer: [] }), hazirMi: () => $('#a-metin').value.trim() || A.foto ? '' : 'Parçayı yaz ya da fotoğrafını ekle.',
    istem: b => B.alayimIstegi(b, $('#a-metin').value.trim(), !!A.foto), dolu: v => v.karar,
    satir: (v, o, b) => { const by = k => k === 'YENİ' ? v.yeni : b(k); if (o.tip === 'yeni') { const p = B.temizle({ ...o, tip: B.katBul(o.kat) === 'SAAT' ? 'saat' : 'parca', kod: '' }); if (p) v.yeni = { ...p, kod: 'YENİ' }; } else if (o.tip === 'karar') { v.karar = ['al', 'alma', 'bekle'].find(x => x === B.kck(o.karar)) || 'bekle'; v.metin = B.adAc(o.metin, b); } else if (o.tip === 'benzer') { v.benzer = B.kodlariSuz(o.kodlar, b); v.fark = B.adAc(o.metin, b); } else if (o.tip === 'kombin' && v.kombinler.length < 3) { const kodlar = B.kodlariSuz(o.kodlar, by); if (kodlar.length > 1) v.kombinler.push({ ad: B.adAc(o.ad, b), kodlar, not: B.adAc(o.metin, b) }); } },
    html: v => `${v.karar ? `<div class="karar">${v.yeni ? `<span class="karo">${cizim(v.yeni)}</span>` : ''}<div><p class="buyuk">${{ al: 'Al.', alma: 'Alma.', bekle: 'Bekle.' }[v.karar]}</p><p>${esc(v.metin)}</p></div></div>` : ''}${v.benzer.length ? `<div><h3 class="ara-baslik">Dolabındaki benzerleri</h3>${secListe(v.benzer.map(bak).filter(Boolean))}<p class="alt-not">${esc(v.fark)}</p></div>` : ''}${v.kombinler.length ? `<div><h3 class="ara-baslik">Alırsan</h3><div class="gunler">${v.kombinler.map((g, i) => gunKarti(g, i)).join('')}</div></div>` : ''}${v.yeni && v.karar && !A.c ? '<div><button type="button" class="dugme" data-is="aldim">Aldım, dolaba ekle</button></div>' : ''}` },
  eksik: { ad: 'Eksiklerim', alt: 'En çok yeni kombin açacak üç parça', ikon: 'eksik', dugme: 'Eksiklerimi bul', yeniden: 'Yeniden bak', form: () => '<p>Dolabına bakıp en çok işine yarayacak üç parçayı söyler. Marka değil tür, renk ve kalıp.</p>',
    bos: () => ({ eksikler: [] }), istem: b => B.eksikIstegi(b), dolu: v => v.eksikler.length, satir: (v, o, b) => { if (o.tip !== 'eksik' || v.eksikler.length > 2) return; const p = B.temizle({ ...o, tip: B.katBul(o.kat) === 'SAAT' ? 'saat' : 'parca', kod: '' }); if (p) { const y = { ...p, kod: 'YENİ' }; v.eksikler.push({ p: y, neden: B.adAc(o.neden, b), kodlar: B.kodlariSuz(o.kodlar, k => k === 'YENİ' ? y : b(k)) }); } },
    html: v => v.eksikler.map(e => { const l = e.kodlar.map(k => k === 'YENİ' ? e.p : bak(k)).filter(Boolean); return `<div class="eksik">${l.length > 1 ? miniKombin(l, [], e.p.ad) : `<span class="mini" style="--mini:${fon([e.p], e.p.ad)}">${cizim(e.p)}</span>`}<div><b>${esc(e.p.ad)}</b><p>${esc(e.neden)}</p>${l.length > 1 ? `<p class="not">${esc(l.filter(p => p.kod !== 'YENİ').map(p => p.ad).join(', '))} ile.</p>` : ''}</div></div>`; }).join('') },
  puan: { ad: 'Kombinimi puanla', alt: 'Üstündekini fotoğrafla ya da anlat', ikon: 'puan', dugme: 'Puanla', yeniden: 'Yeniden puanla',
    form: () => alanMetin('Üstünde ne var?', 'gri kazak, siyah kot, beyaz sneaker, Casio') + alanFoto('Fotoğrafını ekle'), bos: () => ({ iyi: [], duzelt: [] }), hazirMi: () => $('#a-metin').value.trim() || A.foto ? '' : 'Üstündekileri yaz ya da fotoğrafını ekle.',
    istem: b => B.puanIstegi(b, $('#a-metin').value.trim(), !!A.foto), dolu: v => v.puan, satir: (v, o, b) => { if (o.tip === 'puan') { const n = Math.min(10, Math.max(0, parseFloat(String(o.puan).replace(',', '.')) || 0)); v.puan = n.toLocaleString('tr-TR', { maximumFractionDigits: 1 }); v.metin = B.adAc(o.metin, b); } else if (o.tip === 'iyi') v.iyi.push(B.adAc(o.metin, b)); else if (o.tip === 'duzelt') v.duzelt.push({ metin: B.adAc(o.metin, b), kodlar: B.kodlariSuz(o.kodlar, b) }); },
    html: v => `${v.puan ? `<div><p class="buyuk">${esc(v.puan)}</p><p class="soluk">10 üzerinden</p><p class="alt-not">${esc(v.metin)}</p></div>` : ''}${v.iyi.length ? `<div><h3>İşleyenler</h3>${v.iyi.slice(0, 3).map(m => `<p>${esc(m)}</p>`).join('')}</div>` : ''}${v.duzelt.slice(0, 3).map(d => `<div><h3>Düzelt</h3><p>${esc(d.metin)}</p>${d.kodlar.length ? secListe(d.kodlar.map(bak).filter(Boolean)) : ''}</div>`).join('')}` }
};
let A = { tur: '', v: null, c: null, foto: null, hata: '', ekle: false };
function aracAc(tur) {
  const t = ARAC[tur]; if (A.c) A.c.dur();
  A = { tur, v: t.kayitli?.() || null, c: null, foto: null, hata: '', ekle: false };
  ac($('#d-arac'), `${ust('da-baslik', t.ad)}<div class="d-ic"><form id="a-form" class="a-form" autocomplete="off">${t.form()}</form><div id="a-sonuc" class="a-sonuc" aria-live="polite"></div></div><div class="d-alt" id="a-alt"></div>`);
  $('#a-form').onsubmit = e => { e.preventDefault(); aracCalis(); };
  const f = $('#a-foto'); if (f) f.onchange = () => { A.foto = f.files[0] || null; $('#a-foto-ad').textContent = A.foto ? 'Fotoğraf eklendi' : 'Fotoğrafını ekle'; };
  aracCiz();
}
function aracCiz() {
  const t = ARAC[A.tur], v = A.v, dolu = v && t.dolu(v);
  icerik($('#a-sonuc'), `${A.hata ? `<p class="sorun" role="alert">${esc(A.hata)}</p>` : ''}${A.ekle ? '<div><button type="button" class="dugme" data-is="ekleGit">Kıyafet ekle</button></div>' : ''}${A.c && !dolu ? '<p>Dolabına bakıyorum. Bir dakikayı bulabilir.</p>' : ''}${v ? t.html(v) : ''}`);
  icerik($('#a-alt'), A.c ? '<button type="button" class="dugme" data-is="aracDur">Durdur</button>' : D.ai === 'kapali' ? '<p class="not">Claude bu sayfada kapalı olduğu için bu araç çalışmıyor.</p>' : `<button class="etiket" form="a-form">${dolu ? t.yeniden : t.dugme}</button>`);
  const ic = $('.d-ic', $('#d-arac')); if ($('a,button,input,textarea', ic)) ic.removeAttribute('tabindex'); else ic.tabIndex = 0; /* içinde düğme yoksa klavyeyle kaydırılabilsin */
}
async function aracCalis() {
  const t = ARAC[A.tur], a = A; if (a.c) return;
  const ek_ = t.tam ? eksikler() : []; a.ekle = ek_.length > 0;
  a.hata = ek_.length ? `Bunun için dolabında en az bir üst, bir alt ve bir ayakkabı olmalı. Eksik olan: ${ek_.join(', ')}.` : t.hazirMi?.() || ''; if (a.hata) return aracCiz();
  const l = D.parcalar.filter(p => p.durum === 'hazır' || (t.kirli && ['kirli', 'ütüsüz'].includes(p.durum))), b = k => l.find(p => p.kod === k), v = t.bos(), onceki = a.v, c = a.c = { dur() { c.durdu = true; } };
  a.v = v; const istem = t.istem(baglam(l)); aracCiz();
  try {
    const ek = a.foto ? { images: [await fotoKucult(await fotoAc(a.foto))] } : {}, r = await akit(c, istem, o => { t.satir(v, o, b); if (A === a) aracCiz(); }, ek);
    if (!t.dolu(v)) a.hata = 'Bu kez sonuç çıkmadı. Bir daha dene.'; else if (r.truncated) a.hata = 'Cevap yarıda kaldı.';
  } catch (e) { if (e?.code !== 'cancelled') a.hata = hataMetni(e); if (e?.code === 'refused') a.v = null; }
  a.c = null; if (t.dolu(v)) t.bitti?.(JSON.parse(JSON.stringify(v))); else a.v = onceki;
  if (A === a && $('#d-arac').open) aracCiz(); ciz();
}
$('#d-arac').addEventListener('close', () => A.c?.dur());
const ARAC_IS = {
  arac(b) { b.dataset.d === 'takvim' ? takvimAc() : aracAc(b.dataset.d); }, aracDur() { A.c?.dur(); }, ekleGit() { $$('dialog[open]').forEach(d => d.close()); location.hash = 'ekle'; },
  gunAc(b) { const g = (A.v.gunler || A.v.kombinler)[b.dataset.i]; if (g.kodlar.includes('YENİ')) return bildir('Bu kombin henüz almadığın parçayla kuruldu.'); sahneyeKoy({ ...g, varsayim: g.gun }); },
  isaret(b) { const v = A.v, k = b.dataset.d, l = liste(v.isaret); v.isaret = b.checked ? [...l, k] : l.filter(x => x !== k); belgeYaz('valiz', JSON.parse(JSON.stringify(v))); },
  aldim() { const { kod, ...p } = A.v.yeni; parcaEkle({ ...p, durum: 'hazır' }); sayacYaz(); $('#d-arac').close(); bildir(`${p.ad} dolabına eklendi.`); }
};

/* ================= takvim ================= */
/* Güne konan kombinler tek belgede durur; her gün kendi alanına yazılır, iki cihaz birbirini ezmez: {g20261224: {ad, stil, kodlar, icinde}} */
const gunAnahtari = g => 'g' + g.replace(/-/g, '');
function takvimYaz(g, v) {
  const a = gunAnahtari(g); D.takvim = { ...D.takvim, [a]: v };
  yaz('takvim', async () => { try { await depo.degis('takvim', { [a]: v }); } catch (e) { if (e?.code !== 'invalid_argument') throw e; await depo.koy('takvim', { [a]: v }); } }); ciz();
}
/* O gün ne giyildi, giyilmediyse ne planlandı */
function gunKombini(g) {
  const k = D.gecmis.find(x => x.tarih === g && x.giydi); if (k) return { tur: 'giydin', id: k.id, ad: k.ad, l: liste(k.cizim).map(B.temizle).filter(Boolean), icinde: liste(k.icinde) };
  const h = planGunu(g), t = D.takvim?.[gunAnahtari(g)] || (h >= 0 && D.plan.gunler?.[h] && { ...D.plan.gunler[h], hafta: true }); if (!t) return null;
  const l = liste(t.kodlar).map(bak).filter(Boolean); return l.length > 1 ? { tur: t.hafta ? 'hafta' : 'plan', ad: t.ad, stil: t.stil, not: t.not, l, icinde: liste(t.icinde) } : null;
}
let T = { ay: '', gun: '', koy: false };
function takvimAc(koy = false) { const b = B.gunISO(); T = { ay: b.slice(0, 7), gun: koy ? '' : b, koy }; ac($('#d-takvim'), `${ust('dk-baslik', koy ? 'Hangi güne?' : 'Takvim')}<div class="d-ic" id="t-ic"></div>`); takvimCiz(); }
const konur = () => { const s = aktif(); return s && !s.ornek && gercekler(s).length > 1 && !sonucParcalari(s).some(p => p.fikir) ? s : null; };
function takvimCiz() {
  if (!$('#d-takvim').open) return; const [y, a] = T.ay.split('-').map(Number), ilk = new Date(y, a - 1, 1), kay = (ilk.getDay() + 6) % 7, son = new Date(y, a, 0).getDate(), bugun = B.gunISO();
  const gun = n => { const g = `${T.ay}-${String(n).padStart(2, '0')}`, k = gunKombini(g), kapali = T.koy && g < bugun; return `<button type="button" class="gunu${k ? ' ' + k.tur : ''}" data-is="gunSec" data-d="${g}"${g === bugun ? ' aria-current="date"' : ''} aria-pressed="${T.gun === g}"${kapali ? ' disabled' : ''} aria-label="${esc(tarihYaz(g) + (k ? ', ' + (k.tur === 'giydin' ? 'giydin: ' : 'planda: ') + k.ad : ''))}"${k ? ` style="--mini:${fon(k.l, k.ad)}"` : ''}><b>${n}</b>${k ? kombinResmi(k.l, k.icinde) : ''}</button>`; };
  const k = T.gun && gunKombini(T.gun), ileri = T.gun >= bugun, s = konur(), uzun = T.gun && B.gunOku(T.gun).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  const alt = !T.gun ? `<p class="not">${T.koy ? 'Kombinin o güne konur; günü gelince Kombin sayfasında çıkar.' : ''}</p>` : `<div class="gun-ayrinti">${k ? miniKombin(k.l, k.icinde, k.ad) : ''}<div><h3>${esc(uzun)}</h3>${k ? `<p><b>${esc(k.ad)}</b></p><p class="soluk">${k.tur === 'giydin' ? 'Bunu giydin.' : k.tur === 'hafta' ? 'Haftalık planından.' : 'Sen koydun.'} ${esc(k.l.map(p => p.ad).join(', '))}.</p>` : `<p class="soluk">${ileri ? 'Bu güne kombin konmadı.' : 'O gün için kayıt yok.'}</p>`}
    <div class="dugmeler">${k ? `<button type="button" class="dugme" data-is="gunGoster">Bunu göster</button>` : ''}${ileri && s && k?.tur !== 'giydin' ? `<button type="button" class="${k ? 'metin-dugme' : 'dugme'}" data-is="gunKoy">${k ? 'Yerine ekrandaki kombini koy' : 'Ekrandaki kombini koy'}</button>` : ''}${k?.tur === 'plan' ? '<button type="button" class="metin-dugme" data-is="gunSil">Takvimden çıkar</button>' : ''}</div></div></div>`;
  icerik($('#t-ic'), `<div class="ay-ust"><button type="button" class="yuvarlak" data-is="ayDegis" data-d="-1" aria-label="Önceki ay">${ikon('geri')}</button><h3>${esc(bas(ilk.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })))}</h3><button type="button" class="yuvarlak ters" data-is="ayDegis" data-d="1" aria-label="Sonraki ay">${ikon('geri')}</button></div>
  <div class="ay"><span>Pt</span><span>Sa</span><span>Ça</span><span>Pe</span><span>Cu</span><span>Ct</span><span>Pz</span>${'<i></i>'.repeat(kay)}${Array.from({ length: son }, (_, i) => gun(i + 1)).join('')}</div>${alt}`);
}
function guneKoy(g) {
  const s = konur(); if (!s) return; const eski = D.takvim?.[gunAnahtari(g)] || null;
  takvimYaz(g, { ad: s.ad || 'Kombin', stil: s.stil || '', kodlar: gercekler(s).map(p => p.kod), icinde: icindekiler(s) }); bildir(`${s.ad || 'Kombin'}, ${tarihYaz(g)} gününe kondu.`, { dugme: 'Geri al', gecici: true, is: () => { takvimYaz(g, eski); takvimCiz(); } });
}
const TAKVIM_IS = {
  guneKoy() { if (konur()) takvimAc(true); }, ayDegis(b) { const [y, a] = T.ay.split('-').map(Number), d = new Date(y, a - 1 + +b.dataset.d, 1); T.ay = B.gunISO(d).slice(0, 7); if (T.gun && !T.gun.startsWith(T.ay)) T.gun = ''; takvimCiz(); },
  gunSec(b) { const g = b.dataset.d; if (T.koy) { $('#d-takvim').close(); return guneKoy(g); } T.gun = g; takvimCiz(); $('.gun-ayrinti', $('#d-takvim'))?.scrollIntoView({ block: 'nearest', behavior: sakin.matches ? 'auto' : 'smooth' }); },
  gunKoy() { guneKoy(T.gun); takvimCiz(); }, gunSil() { const g = T.gun, eski = D.takvim?.[gunAnahtari(g)]; takvimYaz(g, null); takvimCiz(); bildir('Takvimden çıktı.', { dugme: 'Geri al', is: () => { takvimYaz(g, eski); takvimCiz(); } }); },
  gunGoster() { const k = gunKombini(T.gun); if (k.tur === 'giydin') return ISLER.gecmisAc({ dataset: { id: k.id } }); sahneyeKoy({ ad: k.ad, stil: k.stil, kodlar: k.l.map(p => p.kod), icinde: k.icinde, not: k.not, varsayim: tarihYaz(T.gun) }); },
  planBugun() { const k = gunKombini(B.gunISO()); if (k) sahneyeKoy({ ad: k.ad, stil: k.stil, kodlar: k.l.map(p => p.kod), icinde: k.icinde, not: k.not, varsayim: 'bugünün planı' }); }
};
