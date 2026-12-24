'use strict';
/* kur.js — Claude'suz, anında kombin. Dolaptaki hazır parçalardan rastgele kombinler dener; renk, desen, resmiyet, mevsim,
   oran ve son giyilme tarihine göre puanlayıp iyilerden birini verir. Sayfaya dokunmaz; Node'da da çalışır. */
const Kur = (() => {
  const Ka = typeof Katalog !== 'undefined' ? Katalog : require('./katalog.js'), Bi = typeof Bilgi !== 'undefined' ? Bilgi : require('./bilgi.js');
  const kck = s => String(s || '').toLocaleLowerCase('tr'), sik = (x, a, b) => Math.min(b, Math.max(a, x));
  /* ---------- parçanın renk ve hava bilgisi ---------- */
  const renkler = new Map();
  function renk(hex) { // {L, C, H, notr}: nötrler siyah, beyaz, gri, lacivert, denim, bej ve kahve
    if (renkler.has(hex)) return renkler.get(hex);
    const [L, a, b] = Ka.lab(hex), C = Math.hypot(a, b), H = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    const r = { L, C, H, notr: C < .035 || (H > 225 && H < 290 && L < .47 && C < .12) || (H > 35 && H < 100 && C < (L > .75 ? .062 : .078)) }; renkler.set(hex, r); return r;
  }
  const hueFark = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  const desenli = p => p.desen && p.desen !== 'düz', dolgun = p => /oversize|bol|geniş|salaş|kutu/.test(kck(p.kalip + ' ' + p.ad)), dar = p => /dar|slim|skinny|tayt/.test(kck(p.kalip + ' ' + p.ad)) || p.sekil === 'tayt';
  const YUN = /yün|kaşmir|triko|kadife|polar|bukle|süet|dolgu|kürk|flanel/, KIS = ['kaban', 'mont', 'atki', 'bere', 'eldiven', 'balikci', 'cizme'], YAZ = ['sort', 'sandalet', 'terlik', 'askili', 'atlet', 'crop', 'mayo'];
  /* sicak: 0 çok soğuk … 4 çok sıcak */
  const sicaklik = (hava, ay) => { const t = String(hava || ''), n = t.match(/-?\d+/g); if (/kar/i.test(t) && !n) return 0; if (n) { const o = n.slice(0, 2).map(Number).reduce((a, b, i, l) => a + b / l.length, 0); return o >= 27 ? 4 : o >= 20 ? 3 : o >= 13 ? 2 : o >= 6 ? 1 : 0; } if (/yağmur/i.test(t)) return 1; return [0, 0, 1, 2, 3, 4, 4, 4, 3, 2, 1, 0][ay]; };
  function havaUyumu(p, s) {
    const m = p.mevsim || '4 mevsim', mevsim = s >= 3 ? 'yaz' : s === 2 ? 'bahar' : 'kış'; let u = m === '4 mevsim' ? .85 : m.includes(mevsim) ? 1 : m.includes('bahar') || s === 2 ? .55 : .1;
    if (s >= 3 && (KIS.includes(p.sekil) || YUN.test(kck(p.kumas)))) u -= .5; if (s <= 1 && YAZ.includes(p.sekil)) u -= .7; if (s <= 1 && /keten/.test(kck(p.kumas))) u -= .3; return sik(u, 0, 1);
  }
  /* ---------- istenen stil → resmiyet ve gösteriş hedefi ---------- */
  const HEDEF = { sade: [2.5, 0], gösterişli: [3.5, 2], spor: [1.8, 0], 'spor şık': [3, .5], şık: [4, 1], klasik: [4, 0], zarif: [3.6, .6], rahat: [1.7, 0], havalı: [2.5, 1], iddialı: [3.2, 1.6], karizmatik: [3.8, .3], farklı: [2.8, 2] };
  const ORTAM_R = { Ofis: 3.6, 'İş görüşmesi': 4, 'Akşam yemeği': 3.5, 'Gece, parti': 3.6, Düğün: 4.6, 'Nişan, söz, isteme': 4.2, Kına: 3.4, 'Bayram, ev ziyareti': 3.2, 'Cenaze, taziye': 3.8, Cami: 2.8, 'Spor salonu': 1, Yolculuk: 2, Evde: 1, Okul: 2.2 };
  function hedef({ stiller = [], ortam = '' }) { const l = stiller.map(s => HEDEF[s]).filter(Boolean), o = ORTAM_R[ortam], r = [...l.map(x => x[0]), ...(o ? [o, o] : [])]; return { r: r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0, g: l.length ? Math.max(...l.map(x => x[1])) : .5, belli: r.length > 0 }; }

  /* ---------- puan: 0–1 arası yaklaşık beğeni ---------- */
  function puanla(l, o) {
    const g = l.filter(p => p.kat !== 'SAAT' && p.kat !== 'AKS'), ana = g.filter(p => p.kat !== 'AYK'), R = g.map(p => [p, renk(p.hex)]), h = o.hedef; let n = 0;
    // renk: tek vurgu güzel, iki vurgu ancak komşu ya da karşıt tonlardaysa
    const vurgu = []; for (const [, r] of R) if (!r.notr && !vurgu.some(v => hueFark(v.H, r.H) < 28 && Math.abs(v.L - r.L) < .35)) vurgu.push(r);
    n += vurgu.length === 0 ? (h.g > 1 ? .5 : .9) : vurgu.length === 1 ? 1 + h.g * .1 : vurgu.length === 2 ? (hueFark(vurgu[0].H, vurgu[1].H) < 60 ? .7 : hueFark(vurgu[0].H, vurgu[1].H) > 145 ? .62 : .3) : 0;
    const gor = ana.filter(p => p.kat !== 'DIŞ').concat(ana.filter(p => p.kat === 'DIŞ')), ust = [...ana].reverse().find(p => ['ÜST', 'KAT'].includes(p.kat)), alt = ana.find(p => p.kat === 'ALT');
    if (ust && alt) { const a = renk(ust.hex), b = renk(alt.hex), d = Ka.uzak(ust.hex, alt.hex); n += d < .05 ? (a.L < .3 ? .45 : .2) : d < .12 ? .05 : Math.abs(a.L - b.L) > .22 ? .5 : .32; if (a.notr && b.notr && a.L < .33 && b.L < .33 && d > .04 && d < .13) n -= .25; if (dolgun(ust) && dolgun(alt)) n -= .12; if (ust.sekil === 'crop' && !/yüksek/.test(kck(alt.kalip))) n -= .05; } else n += .4;
    const d = gor.filter(desenli).length; n += d === 0 ? .3 : d === 1 ? .38 + h.g * .08 : d === 2 ? -.15 : -.6;
    if (o.sicak <= 1 && !g.some(p => p.kat === 'KAT')) n -= g.some(p => p.kat === 'DIŞ' && /yün|dolgu|kaşmir|kaban|mont|parka/.test(kck(p.ad + ' ' + p.kumas))) ? .1 : .3; // soğukta tek kat yetmez
    // resmiyet: hepsi birbirine ve hedefe yakın
    const rs = g.map(p => p.r), or = rs.reduce((a, b) => a + b, 0) / rs.length, hr = h.r || or; n -= rs.reduce((a, b) => a + Math.max(0, Math.abs(b - or) - .6), 0) * .28; if (h.belli) n -= rs.reduce((a, b) => a + Math.abs(b - hr), 0) / rs.length * .55;
    n += g.reduce((a, p) => a + havaUyumu(p, o.sicak), 0) / g.length * 1.1 - g.filter(p => havaUyumu(p, o.sicak) < .3).length * .4;
    // ayakkabı kombine uysun
    const ayk = g.find(p => p.kat === 'AYK'); if (ayk) { const spor = /^(esofman|tayt|kargo)$/.test(alt?.sekil || '') || (alt?.sekil === 'sort'), ciddi = /^(oxford|loafer|topuklu)$/.test(ayk.sekil), rahat = /^(sneaker|kosu|terlik|sandalet)$/.test(ayk.sekil); if (spor && ciddi) n -= .6; if (g.some(p => p.sekil === 'takim' && !/eşofman/.test(kck(p.ad))) && rahat) n -= ayk.sekil === 'sneaker' ? .15 : .9; if (/^elbise/.test(ana[0]?.sekil || '') && /^(kosu|terlik)$/.test(ayk.sekil)) n -= .4; if (/postal|trek/.test(ayk.sekil + ayk.model) && hr > 3.4) n -= .4; }
    if (alt && /^(esofman|tayt|sort)$/.test(alt.sekil) && ana.some(p => ['blazer', 'gomlek', 'kaban'].includes(p.sekil))) n -= .55; if (ana.some(p => p.sekil === 'hoodie') && ana.some(p => p.sekil === 'blazer')) n -= .25;
    // yakında giyilen dinlensin, hiç giyilmeyen öne çıksın; beğenilen eşleşme artı, beğenilmeyen eksi
    for (const p of g) { const f = p.sonGiyim ? (o.bugun - Bi.gunOku(p.sonGiyim)) / 864e5 : 99; n -= f < 1 ? .3 : f < 3 ? .16 : f < 7 ? .05 : 0; if (!p.giyim) n += .04; }
    const kod = new Set(l.map(p => p.kod)); for (const k of o.gecmis) { const es = k.kodlar.filter(x => kod.has(x) && !/^(SAAT|AKS)/.test(x)).length; if (es < 2) continue; const oran = es / Math.max(2, k.kodlar.length); n += k.begeni > 0 ? .3 * oran : k.begeni < 0 ? -.8 * oran : 0; }
    return n;
  }
  function saatPuani(s, l, o) { const g = l.filter(p => p.kat !== 'AKS'), or = g.reduce((a, p) => a + p.r, 0) / g.length, deri = /deri|timsah|süet/.test(kck(s.kayis)), ayk = l.find(p => p.kat === 'AYK'); let n = -Math.abs(s.r - or) * .5; if (deri && ayk && /deri|süet/.test(kck(ayk.kumas))) n += .25 - Math.min(.35, Ka.uzak(s.kayisHex, ayk.hex)); if (deri && o.sicak >= 4) n -= .15; if (l.some(p => p.sekil === 'takim') && ['dijital', 'akilli', 'dalgic'].includes(s.sekil)) n -= .6; const f = s.sonGiyim ? (o.bugun - Bi.gunOku(s.sonGiyim)) / 864e5 : 9; return n - (f < 1 ? .1 : 0); }

  /* ---------- kombin kur ---------- */
  /* parcalar: hazır parçalar. tut: yerinde kalacak kodlar. disla: daha önce gösterilen imzalar. Yeterli parça yoksa null */
  function kur(parcalar, { stiller = [], ortam = '', hava = '', tut = [], merkez = '', gecmis = [], profil = {}, disla = new Set(), bugun = new Date(), rast = Math.random, deneme = 420 } = {}) {
    const asla = kck(profil.asla).split(/[,;]+/).map(s => s.trim()).filter(s => s.length > 2), l = parcalar.filter(p => !asla.some(a => kck([p.ad, p.desen, p.kalip, p.kumas].join(' ')).includes(a)));
    const o = { hedef: hedef({ stiller, ortam }), sicak: sicaklik(hava, bugun.getMonth()), gecmis, bugun: new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate()) }, kat = k => l.filter(p => p.kat === k), sec = a => a[Math.floor(rast() * a.length)];
    const evde = ortam === 'Evde', sabit = [...new Set([...tut, merkez].filter(Boolean))].map(k => parcalar.find(p => p.kod === k)).filter(Boolean), var_ = k => sabit.find(p => p.kat === k);
    const USTLUK = /^(kazak|balikci|sweatshirt|hoodie)$/, ust = kat('ÜST').filter(p => p.sekil !== 'atlet' || o.sicak >= 3), katman = kat('KAT'), solo = katman.filter(p => USTLUK.test(p.sekil)), dis = evde ? [] : kat('DIŞ'), alt = kat('ALT'), tek = kat('TEK').filter(p => p.sekil !== 'mayo'), ayk = kat('AYK');
    const altaGirer = (p, k) => ['gomlek', 'tisort', 'uzunkollu', 'polo', 'bluz', 'askili'].includes(p.sekil) && !/ceket/.test(kck(p.ad)) && (!dolgun(p) || dolgun(k)); // kazağın altına gömlek ceket ya da bol tişört girmez
    const ikili = (ust.length || solo.length || var_('ÜST') || var_('KAT')) && (alt.length || var_('ALT')); if (!ikili && !tek.length && !var_('TEK')) return null;
    const adaylar = [];
    for (let i = 0; i < deneme; i++) {
      const s = new Map(sabit.filter(p => p.kat !== 'AKS' && p.kat !== 'SAAT').map(p => [p.kat, p])), tekle = s.has('TEK') || (!s.has('ALT') && !s.has('ÜST') && !(s.has('KAT') && ikili) && tek.length && (!ikili || rast() < tek.length / (tek.length + Math.max(ust.length, alt.length) + 1) + .12));
      if (tekle) { if (!s.has('TEK')) s.set('TEK', sec(tek)); s.delete('ALT'); if (!s.has('KAT') && s.get('TEK').sekil !== 'takim' && o.sicak < 3 && rast() < .35) { const k = katman.filter(p => ['hirka', 'blazer'].includes(p.sekil)); if (k.length) s.set('KAT', sec(k)); } }
      else {
        if (!s.has('ALT')) s.set('ALT', sec(alt)); const kv = s.has('KAT');
        if (!kv && katman.length && rast() < [.85, .7, .45, .1, 0][o.sicak]) s.set('KAT', sec(katman));
        const k = s.get('KAT'), yalniz = k && USTLUK.test(k.sekil); if (!s.has('ÜST') && ust.length && (!k || !yalniz || rast() < (['gomlek', 'tisort'].some(x => ust.some(p => p.sekil === x)) && k.sekil !== 'balikci' ? .4 : 0))) { const u = k ? ust.filter(p => altaGirer(p, k)) : ust; if (u.length || !yalniz) s.set('ÜST', sec(u.length ? u : ust)); }
        if (!s.has('ÜST') && !(k && USTLUK.test(k.sekil))) { if (!solo.length || kv) continue; s.set('KAT', sec(solo)); }
      }
      if (!s.has('DIŞ') && dis.length && rast() < [1, .92, .4, .03, 0][o.sicak]) s.set('DIŞ', sec(dis)); if (!s.has('AYK') && ayk.length) s.set('AYK', sec(ayk));
      const v = Bi.sirala([...s.values()]), im = v.map(p => p.kod).sort().join('|'); if (adaylar.some(a => a.im === im)) continue; adaylar.push({ im, v, n: puanla(v, o) - (disla.has(im) ? 1.2 : 0) });
    }
    if (!adaylar.length) return null; adaylar.sort((a, b) => b.n - a.n);
    const ust5 = adaylar.slice(0, 5).filter(a => a.n > adaylar[0].n - .35), a = ust5[Math.floor(rast() ** 1.6 * ust5.length)], v = [...a.v];
    // kemer ayakkabıya, saat kombinin havasına uyar; soğukta bir atkı ya da bere
    const deriAyk = v.find(p => /^(oxford|loafer)$/.test(p.sekil)), kemer = kat('AKS').filter(p => p.sekil === 'kemer'); if (deriAyk && kemer.length && v.some(p => p.kat === 'ALT') && !sabit.some(p => p.sekil === 'kemer')) v.push(kemer.sort((x, y) => Ka.uzak(x.hex, deriAyk.hex) - Ka.uzak(y.hex, deriAyk.hex))[0]);
    if (o.sicak === 0 && !evde && rast() < .6 && !sabit.some(p => ['atki', 'bere'].includes(p.sekil))) { const x = kat('AKS').filter(p => p.sekil === 'atki' || (p.sekil === 'bere' && !v.some(q => q.r > 3))).map(p => [p, puanla([...v, { ...p, kat: 'KAT' }], o)]).sort((x, y) => y[1] - x[1])[0]; if (x) v.push(x[0]); }
    v.push(...sabit.filter(p => p.kat === 'AKS'));
    const saat = var_('SAAT') || kat('SAAT').map(s => [s, saatPuani(s, v, o)]).sort((x, y) => y[1] - x[1])[0]?.[0]; if (saat) v.push(saat);
    const icinde = v.filter(p => (p.sekil === 'gomlek' && !/ceket|bol|oversize|kısa/.test(kck(p.ad + ' ' + p.kalip)) && v.some(q => q.kat === 'ALT') && (p.r >= 3 || v.some(q => q.kat === 'KAT'))) || (p.sekil === 'balikci' && v.some(q => q.kat === 'ALT' && q.r >= 3) && !/kalın|bol/.test(kck(p.ad + p.kalip)))).map(p => p.kod);
    return { im: a.im, kodlar: Bi.sirala(v).map(p => p.kod), icinde, neden: neden(v.filter(p => p.kat !== 'SAAT' && p.kat !== 'AKS')) };
  }
  /* Kombinin neden işlediğini tek cümlede söyler; yalnızca gerçekten ölçülen şeyi yazar */
  function neden(l) {
    const v = l.filter(p => !renk(p.hex).notr), d = l.filter(desenli), ad = p => kck(p.ad[0]) + p.ad.slice(1);
    if (d.length === 1 && v.length <= 2) return `Tek desen ${ad(d[0])}; gerisi düz kalıp ona yer açıyor.`;
    if (v.length === 1) return `Renk yalnızca bir yerde: ${ad(v[0])}. Gerisi nötr.`; if (!v.length) { const L = l.map(p => renk(p.hex).L), f = Math.max(...L) - Math.min(...L); return f > .45 ? 'Bütün renkler nötr; açık koyu karşıtlığı kombini ayakta tutuyor.' : 'Tonlar birbirine yakın ve nötr; farkı kumaşlar yapıyor.'; }
    return hueFark(renk(v[0].hex).H, renk(v[1].hex).H) < 60 ? 'Renkler aynı ailenin komşu tonları.' : 'İki karşıt renk birbirini öne çıkarıyor.';
  }
  /* Aynı bölümde, kombinin gerisine en çok uyanlar (sıradaki parça için) */
  function sirala(adaylar, kalan, istek = {}) { const o = { hedef: hedef(istek), sicak: sicaklik(istek.hava, new Date().getMonth()), gecmis: [], bugun: new Date() }; return adaylar.map(p => [p, p.kat === 'SAAT' ? saatPuani(p, kalan, o) : puanla([...kalan.filter(q => q.kat !== 'SAAT'), p], o)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
  return { kur, sirala, puanla, renk, sicaklik, hedef, neden, havaUyumu };
})();
if (typeof module !== 'undefined') module.exports = Kur;
