// saat.js — saatler: gerçek ışıklı kasa, kadran ve kayış çekimleri seçilen renklere boyanır; akrep, yelkovan, tarih ve ekran o anki zamanı gösterir.
// Ölçüler milimetredir, (0,0) kadranın ortasıdır, y yukarı doğru artar. Çekimler: giysi/saat/<ad>.webp (ışık katmanları); bölge haritaları üçer üçer ortak dosyalardadır: SAATP[ad].b = [dosya, renk kanalı].
const Saat = (() => {
  const DIZIN = 'giysi/saat/', { lin, isik } = Giysi, TAU = Math.PI * 2, AC = Math.PI / 180;
  const UST = 4096, EKR = Uint8ClampedArray.from({ length: UST * 2 + 1 }, (_, i) => { let x = i / UST; if (x > .72) x = .72 + .28 * (1 - Math.exp((.72 - x) / .28)); return 255 * (x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055) + .5; });
  const KAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2), kari = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  const css = (c, k = 1) => `rgb(${c.map(x => EKR[Math.min(UST * 2, Math.max(0, x * k * UST)) | 0]).join(',')})`;
  // bölge numaraları çekimdekiyle aynı sıradadır
  const B = { ana: 1, iki: 2, ind: 3, kadran: 4, alt: 5, baski: 6, bez1: 7, bez2: 8, bezyazi: 9, lum: 10, kayis: 11, dikis: 12, pencere: 13, karanlik: 14, ekran: 15, gece: 16, ay: 17, tas: 18, govde2: 19, tastac: 20, baski2: 21 }, METALLER = [1, 2, 3, 17, 18];
  /* Başlar: ad; R kadran yarıçapı; kol: akrep-yelkovan türü; p: pencereler; a: alt kadranlar; y: marka yazısının yeri; e: ekran; g: kullanılan seçilebilir bölgeler; lug: kayış eni; ly: kayışın başladığı yer */
  const BAS = {
    ince: { ad: 'İnce, sade', kat: 'klasik', R: 17.65, kol: 'ince', y: [7.6, -8.4] },
    romen: { ad: 'Romen rakamlı', kat: 'klasik', R: 16.95, kol: 'yaprak', y: [6.6, -7.2], p: [['tarih', 11.2, 0, 3.6, 3]] },
    celik: { ad: 'Günlük çelik', kat: 'klasik', R: 16.1, kol: 'sopa', y: [6.6, -6.4] },
    tirtik: { ad: 'Tırtıklı çerçeveli, tarihli', kat: 'klasik', R: 15.7, kol: 'baton', y: [6.4, -6], p: [['tarih', 10.4, 0, 4.4, 3.3, 1]] },
    'gun-tarih': { ad: 'Gün ve tarih gösteren', kat: 'klasik', R: 15.7, kol: 'baton', y: [6.2, -5.2], p: [['tarih', 10.95, 0, 5, 3.7, 1], ['gun', 0, 0, 11.75, 14.15, 25]] },
    saniye: { ad: 'Küçük saniyeli', kat: 'klasik', R: 17.45, kol: 'ince', y: [7.4, 4.6], a: [['saniye', 0, -8.6, 3.9]] },
    'ayli': { ad: 'Ay evreli', kat: 'klasik', R: 17.1, kol: 'yaprak', y: [7.4, 4.8] },
    'sonsuz-takvim': { ad: 'Sonsuz takvimli', kat: 'klasik', R: 17.3, kol: 'ince', y: [-11.2, -12.5], a: [['ay48', 0, 7.55, 3.7], ['gun', -7.75, 0, 3.7], ['tarih', 7.75, 0, 3.7]] },
    saha: { ad: 'Arazi (rakamlı)', kat: 'klasik', R: 16.9, kol: 'kilic', y: [5.4, -5.2] },
    pilot: { ad: 'Pilot', kat: 'klasik', R: 17.5, kol: 'pilot', y: [6.4, -6] },
    tasli: { ad: 'Taşlı çerçeveli', kat: 'klasik', R: 15.2, kol: 'ince', y: [6.6, -7.2] },
    sekiz: { ad: 'Sekizgen spor', kat: 'klasik', R: 15.2, kol: 'sopa', y: [6, -5.8], p: [['tarih', 11, 0, 2.9, 2.6]], lug: 27, ly: 18.3, entegre: 1 },
    fici: { ad: 'Fıçı kasa, bütün bilezik', kat: 'klasik', R: 16.4, kol: 'sopa', y: [6.4, -6.2], p: [['tarih', 12, 0, 3, 2.7]], lug: 26, ly: 18.8, entegre: 1 },
    'krono-spor': { ad: 'Spor kronograf', kat: 'kronograf', R: 15.4, kol: 'sopa', krono: 1, y: [6.4, 3.6], a: [['bos', 7.7, 0, 3.6], ['saniye', -7.7, 0, 3.6], ['bos', 0, -7.7, 3.6]] },
    'krono-klasik': { ad: 'Klasik kronograf', kat: 'kronograf', R: 17, kol: 'yaprak', krono: 1, y: [7.2, -7.4], a: [['bos', 7.6, 0, 3.9], ['saniye', -7.6, 0, 3.9]] },
    dalgic: { ad: 'Dalgıç', kat: 'dalgic', R: 13.2, kol: 'mercedes', y: [5, -4.4], p: [['tarih', 9, 0, 4, 3.1, 1]] },
    gmt: { ad: 'Çift zamanlı (GMT)', kat: 'dalgic', R: 12.95, kol: 'mercedes', gmt: 1, y: [4.9, -4.2], p: [['tarih', 8.8, 0, 4, 3.1, 1]] },
    'gmt-sol': { ad: 'Çift zamanlı, solda kurmalı', kat: 'dalgic', R: 12.95, kol: 'mercedes', gmt: 1, y: [4.3, -3.6], p: [['tarih', -8.6, 0, 4.7, 3.4, 1]] },
    tank: { ad: 'Dikdörtgen', kat: 'kare', R: 12.2, kol: 'kilicmavi', y: [4.2, -4.4], lug: 18.6, ly: 17.4 },
    vidali: { ad: 'Kare, vidalı çerçeve', kat: 'kare', R: 13.6, kol: 'kilicmavi', y: [4.2, -4.2], lug: 18.6, ly: 19.6 },
    'akilli-kare': { ad: 'Kare akıllı saat', kat: 'akilli', e: [0, 0, 31, 38], lug: 22.5, ly: 19.2 },
    'akilli-yuvarlak': { ad: 'Yuvarlak akıllı saat', kat: 'akilli', e: [0, 0, 36, 36, 1], lug: 20, ly: 20 },
    dijital: { ad: 'Dijital, plastik', kat: 'dijital', e: [0, 0, 21.4, 11.4], lug: 23, ly: 18, y: [9.6] },
    'dijital-metal': { ad: 'Dijital, metal', kat: 'dijital', e: [0, 0, 21.4, 11.4], lug: 21, ly: 18, y: [9.6] },
    dayanikli: { ad: 'Darbeye dayanıklı', kat: 'dijital', e: [0, 0, 24.6, 13.4], lug: 24, ly: 20.4, y: [10] }
  };
  const KAYIS = {
    deri: { ad: 'Deri, dikişli', soz: 'deri' }, 'deri-duz': { ad: 'Düz deri', soz: 'deri' }, timsah: { ad: 'Timsah desenli deri', soz: 'timsah desenli deri' }, nato: { ad: 'Kumaş (NATO)', soz: 'kumaş' }, kaucuk: { ad: 'Kauçuk', soz: 'kauçuk' }, dijital: { ad: 'Kauçuk, dijital', soz: 'kauçuk', lug: 24 },
    oyster: { ad: 'Üç sıra çelik', soz: 'metal bilezik', m: 1 }, jubilee: { ad: 'Beş sıra (jubilee)', soz: 'jubilee bilezik', m: 1 }, president: { ad: 'Yarım yuvarlak (president)', soz: 'president bilezik', m: 1 }, uclu: { ad: 'Yuvarlak baklalı', soz: 'metal bilezik', m: 1 }, milano: { ad: 'Hasır örgü (milano)', soz: 'hasır örgü bilezik', m: 1 }, royal: { ad: 'Kasayla bütün bilezik', soz: 'bütün metal bilezik', m: 1, lug: 27 }
  };
  const METAL = { çelik: '#c9cbce', gümüş: '#c9cbce', altın: '#e2b566', 'rose altın': '#e2ac92', 'beyaz altın': '#d9d5cd', platin: '#d2d5da', titanyum: '#8f8d8a', siyah: '#2b2b2e', bronz: '#a87a4a', 'çift renk': '#c9cbce' };

  // ——— dosyalar ———
  const depo = new Map(), resim = yol => new Promise((ok, no) => { const g = new Image(); g.onload = () => ok(g); g.onerror = () => no(new Error(yol)); g.src = yol; });
  const veri = g => { const t = document.createElement('canvas'); t.width = g.naturalWidth; t.height = g.naturalHeight; const x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(g, 0, 0); const d = x.getImageData(0, 0, t.width, t.height); t.width = t.height = 0; return d; };
  function yukle(ad) {
    if (depo.has(ad)) return depo.get(ad); const M = SAATP[ad]; if (!M) return Promise.reject(new Error('saat parçası yok: ' + ad));
    const s = Promise.all([resim(DIZIN + ad + '.webp'), resim(DIZIN + M.b[0] + '.webp')]).then(([a, b]) => {
      const P = veri(a), Q = veri(b), { w, h } = M, kat = k => { const [x0, y0] = M.t[k], A = new Uint8Array(w * h); for (let y = 0, o = 0; y < h; y++) for (let x = 0, i = ((y0 + y) * P.width + x0) * 4; x < w; x++, i += 4) A[o++] = P.data[i]; return A; };
      const Z = new Uint8Array(w * h * 4); for (let y = 0, o = 0; y < h * 2; y++) for (let x = 0, i = y * Q.width * 4 + M.b[1]; x < w * 2; x++, i += 4) Z[o++] = Math.round(Q.data[i] / 10); return { M, w, h, d: kat('d'), g: kat('g'), a: kat('a'), b: Z };
    });
    depo.set(ad, s); s.catch(() => depo.delete(ad)); return s;
  }
  // parçayı seçilen renklerle boya: metal bölgede yansıma metalin rengini alır, ötekilerde kumaş/lake rengi + beyaz parlaklık
  function boya(v, C) {
    const { w, h, d, g, a, b } = v, t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d'), I = x.createImageData(w, h), O = I.data, met = new Uint8Array(32); METALLER.forEach(i => met[i] = 1); const W2 = w * 2;
    for (let y = 0, n = 0, o = 0; y < h; y++) for (let i = 0; i < w; i++, n++, o += 4) {
      if (a[n] < 2) continue; const D = KAR[d[n]] * 1.5, G = KAR[g[n]] * 5, k = y * 2 * W2 + i * 2; let R = 0, Y = 0, L = 0;
      for (const q of [b[k], b[k + 1], b[k + W2], b[k + W2 + 1]]) { const c = C[q] || C[14]; if (met[q]) { R += c[0] * G * 1.25; Y += c[1] * G * 1.25; L += c[2] * G * 1.25; } else { const p = C.par[q] ?? 1, m = D + G * (C.ton[q] || 0); R += c[0] * m + G * p; Y += c[1] * m + G * p; L += c[2] * m + G * p; } }
      const e = UST / 4; O[o] = EKR[Math.min(UST * 2, R * e) | 0]; O[o + 1] = EKR[Math.min(UST * 2, Y * e) | 0]; O[o + 2] = EKR[Math.min(UST * 2, L * e) | 0]; O[o + 3] = a[n];
    }
    x.putImageData(I, 0, 0); return t;
  }

  // ——— parçadan saate: kayıtlı bilgi, bilinen model ve varsayılanlar birleştirilir ———
  const kucuk = s => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function kayisTuru(p, bas, bil) {
    const s = kucuk(p.kayis), B2 = BAS[bas], m = [['president', /presid/], ['jubilee', /jubil/], ['milano', /milan|hasir|mesh/], ['timsah', /timsah|croc|kroko|alligat/], ['nato', /nato|kumas|tekstil|naylon|kanvas/], ['kaucuk', /kaucuk|silikon|lastik|rubber|plastik|recine/], ['deri', /deri|suet|nubuk/], ['oyster', /oyster|bilezik|celik|metal|titan|altin|seramik/]].find(x => x[1].test(s));
    let k = m && m[0]; if (bil && (!k || (k === 'oyster' && !/oyster/.test(s) && KAYIS[bil]?.m))) return bil; if (B2?.kat === 'dijital' && (!k || k === 'kaucuk')) k = bas === 'dijital-metal' ? 'uclu' : 'dijital'; if (B2?.entegre && (!k || k === 'oyster')) k = 'royal';
    return k || ({ kronograf: 'oyster', dalgic: 'oyster', akilli: 'kaucuk' }[p.sekil]) || 'deri';
  }
  function basTuru(p) {
    if (BAS[p.model]) return p.model; const s = kucuk([p.ad, p.kadran, p.not].join(' ')), metalKayis = /bilezik|celik|metal|oyster|jubil|presid|altin/.test(kucuk(p.kayis));
    if (p.sekil === 'kronograf') return metalKayis ? 'krono-spor' : 'krono-klasik'; if (p.sekil === 'dalgic') return /gmt/.test(s) ? 'gmt' : 'dalgic'; if (p.sekil === 'dijital') return /g-?shock|dayanikli/.test(s) ? 'dayanikli' : metalKayis ? 'dijital-metal' : 'dijital';
    if (p.sekil === 'akilli') return /galaxy|huawei|garmin|gt\b|yuvarlak|pixel|amazfit/.test(s) ? 'akilli-yuvarlak' : 'akilli-kare'; if (p.sekil === 'kare') return /santos|vidali/.test(s) ? 'vidali' : 'tank';
    if (/ay evre|moon/.test(s)) return 'ayli'; if (/romen/.test(s)) return 'romen'; if (/pilot|flieger/.test(s)) return 'pilot'; if (/field|arazi|saha/.test(s)) return 'saha'; if (/tasli|pirlanta/.test(s)) return 'tasli'; return metalKayis ? 'celik' : 'ince';
  }
  const bilinen = p => { const s = kucuk(p.ad); return (typeof SAATLER_BILINEN !== 'undefined' ? SAATLER_BILINEN : []).find(m => m.re.test(s)) || null; };
  // kayıttaki saate en yakın renk seçeneği: önce kadran rengi, eşitlikte kasa metali
  const secenek = (m, p) => m.v.filter(v => kucuk(v[1]) === kucuk(p.kadranHex)).sort((a, b) => (kucuk(b[2]?.kasa || m.kasa) === kucuk(p.metal)) - (kucuk(a[2]?.kasa || m.kasa) === kucuk(p.metal)))[0];
  /* hazır listeden seçilen model → dolaba yazılacak alanlar (ölçü ve su dayanımı tahmin sayılır) */
  function modelden(m, v = m.v[0]) {
    const f = v[2] || {}, kasa = f.kasa || m.kasa, kordon = f.kordon || m.k, K = KAYIS[kordon], metal = { çelik: 'gümüş', 'beyaz altın': 'gümüş', platin: 'gümüş', titanyum: 'gümüş' }[kasa] || kasa, kasaHex = f.kasaHex || METAL[kasa] || METAL.çelik;
    const kr = f.kayisHex || (K.m ? kasaHex : m.c.kayisR || '#1b1b1d'), T = BAS[m.bas], b1 = f.bezelHex || (['dalgic', 'gmt', 'gmt-sol', 'krono-spor'].includes(m.bas) ? m.c.b1 || '' : ''), b2 = f.bezelHex2 || (T.gmt ? m.c.b2 || '' : '');
    return { kat: 'SAAT', sekil: T.kat, model: m.bas, kordon, ad: `${m.m} ${m.ad}`, kasa: K.m || kasa !== 'siyah' ? kasa : 'siyah kasa', kasaHex, kadran: T.e ? 'ekran' : v[0].split(',')[0], kadranHex: v[1], kayis: K.m ? K.soz : '', kayisHex: kr, bezelHex: b1, bezelHex2: b2, mm: m.mm, su: m.su, r: f.r || m.r, metal, tahmin: ['mm', 'su', 'r'] };
  }
  const hex = h => /^#[0-9a-f]{6}$/i.test(h || '') ? h : '';
  function cozum(p) {
    const bil = bilinen(p), o = bil ? { ...bil.c, ...(secenek(bil, p)?.[3]) } : {}, bas = BAS[p.model] ? p.model : bil?.bas || basTuru(p), T = BAS[bas];
    const kayis = KAYIS[p.kordon] ? p.kordon : kayisTuru(p, bas, bil?.k), ks = kucuk(p.kasa), kasa = hex(p.kasaHex) || METAL[Object.keys(METAL).find(m => ks.includes(kucuk(m)))] || METAL[p.metal] || METAL[bil?.kasa] || METAL.çelik, cift = p.metal === 'çift renk', iki = hex(p.bezelHex2) && T.kat !== 'dalgic' ? p.bezelHex2 : cift ? METAL.altın : kasa;
    const kadran = hex(p.kadranHex) || bil?.v[0][1] || (T.e ? '#0d0d10' : '#f1efe9'), Y = isik(lin(kadran)), koyu = Y < .22, yaz = o.baski || (koyu ? '#f1f0ec' : '#1f1f22');
    return { bas, kayis, kasa, iki, ind: o.ind || (koyu && T.kat !== 'dalgic' ? iki : iki), kadran, alt: o.alt || (T.kat === 'kronograf' && o.alt !== 0 ? '#' + lin(kadran).map(c => EKR[Math.min(1, koyu ? c * .7 + .004 : c * .86) * UST | 0].toString(16).padStart(2, '0')).join('') : kadran), baski: yaz, baski2: o.baski2 || '#0f8a50', b1: hex(p.bezelHex) || o.b1 || '#0d0d10', b2: (T.gmt && hex(p.bezelHex2)) || o.b2 || hex(p.bezelHex) || o.b1 || '#0d0d10', byazi: o.byazi || '#e9e9e6',
      kayisR: hex(p.kayisHex) || o.kayisR || (KAYIS[kayis].m ? kasa : '#4a3022'), dikis: o.dikis, kol: o.kol, kolR: o.kolR, marka: o.marka ?? (bil ? bil.m : markaBul(p.ad)), alt2: o.yazi || '', amblem: o.amblem || '', tarihsiz: o.tarihsiz, isin: o.isin, snR: o.snR, gmtR: o.gmtR, altKol: o.altKol, lcd: o.lcd, vurgu: o.vurgu, govde2: o.govde2, model: bil };
  }
  const MARKA = ['Rolex', 'Omega', 'Tudor', 'Cartier', 'Seiko', 'Citizen', 'Casio', 'Tissot', 'Longines', 'Orient', 'Hamilton', 'Swatch', 'Timex', 'Fossil', 'Breitling', 'Panerai', 'Hublot', 'Zenith', 'Oris', 'Mido', 'Certina', 'Rado', 'Bulova', 'Guess', 'Diesel', 'Nacar', 'Junghans', 'Nomos', 'Montblanc', 'Chopard', 'Piaget', 'Skagen', 'Garmin', 'Lacoste', 'Festina', 'Versace', 'Gucci', 'Hermès', 'Bulgari', 'Tag Heuer', 'Patek Philippe', 'Audemars Piguet', 'Vacheron Constantin', 'Jaeger-LeCoultre', 'Daniel Wellington', 'Michael Kors', 'Emporio Armani', 'Tommy Hilfiger', 'Calvin Klein', 'Hugo Boss', 'IWC', 'G-Shock'];
  const markaBul = ad => { const s = kucuk(ad); return MARKA.find(m => s.includes(kucuk(m))) || ''; };

  // ——— akrep, yelkovan ———
  // iki yamaçlı metal kol: her yamaç, döndüğü açıya göre ışık alır
  function kolCiz(x, sek, aci, c, lum, duz) {
    const isikli = yon => { const q = Math.max(0, Math.cos(yon + .62)); return .42 + .95 * q * q; }, a = aci * AC;
    x.save(); x.rotate(a);
    for (const y of duz ? [0] : [-1, 1]) { x.beginPath(); const P = duz ? [...sek.map(([w, l]) => [w, l]), ...[...sek].reverse().map(([w, l]) => [-w, l])] : [[0, sek[0][1]], ...sek.map(([w, l]) => [w * y, l]), [0, sek[sek.length - 1][1]]]; P.forEach(([u, l], i) => i ? x.lineTo(u, -l) : x.moveTo(u, -l)); x.closePath(); x.fillStyle = css(c, duz ? 1 : isikli(a + y * Math.PI / 2)); x.fill(); }
    x.restore(); if (lum) { x.save(); x.rotate(a); x.fillStyle = '#e8ece2'; for (const [w, l0, l1, uc] of lum) { x.beginPath(); x.moveTo(-w, -l0); x.lineTo(w, -l0); x.lineTo(w, -(l1 - (uc || 0))); if (uc) x.lineTo(0, -l1); else x.lineTo(-w, -l1); x.lineTo(-w, -(l1 - (uc || 0))); x.closePath(); x.fill(); } x.restore(); }
  }
  const golge = (x, px, k = 1) => { x.shadowColor = 'rgba(0,0,0,.42)'; x.shadowBlur = .75 * k * px; x.shadowOffsetX = .22 * k * px; x.shadowOffsetY = .5 * k * px; }, golgesiz = x => { x.shadowColor = 'transparent'; };
  // gölge yalnız bir kez düşsün diye kol önce ayrı tuvale çizilir
  function katman(x, px, W, H, k, ciz) { const t = document.createElement('canvas'); t.width = W; t.height = H; const y = t.getContext('2d'); y.setTransform(x.getTransform()); ciz(y); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); golge(x, px, k); x.drawImage(t, 0, 0); golgesiz(x); x.restore(); t.width = 0; }
  function gobek(x, r, c, k = 1) { const g = x.createRadialGradient(-r * .4, -r * .5, r * .05, 0, 0, r); g.addColorStop(0, css(c, 1.6 * k)); g.addColorStop(.55, css(c, .8 * k)); g.addColorStop(1, css(c, .35 * k)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); }
  const KOLLAR = {
    ince: (R, g) => ({ s: { p: [[.46 * g, -2.2], [.40 * g, R * .53]] }, d: { p: [[.40 * g, -2.4], [.30 * g, R * .87]] } }),
    baton: (R, g) => ({ s: { p: [[.72 * g, -2.4], [.62 * g, R * .53]] }, d: { p: [[.60 * g, -2.8], [.48 * g, R * .85]] } }),
    sopa: (R, g) => ({ s: { p: [[.80 * g, -2.4], [.80 * g, R * .54]], l: [[.36 * g, R * .16, R * .50]] }, d: { p: [[.64 * g, -2.8], [.64 * g, R * .86]], l: [[.28 * g, R * .22, R * .82]] } }),
    yaprak: (R, g) => ({ s: { p: [[.3, 0], [.36, R * .08], [.95 * g, R * .27], [.60 * g, R * .43], [.05, R * .55]] }, d: { p: [[.28, 0], [.30, R * .12], [.78 * g, R * .42], [.50 * g, R * .68], [.05, R * .88]] } }),
    kilic: (R, g) => ({ s: { p: [[.35, -2.4], [.42, R * .08], [1.0 * g, R * .42], [.05, R * .56]], l: [[.34 * g, R * .2, R * .47, R * .07]] }, d: { p: [[.32, -2.8], [.36, R * .10], [.80 * g, R * .72], [.05, R * .90]], l: [[.26 * g, R * .3, R * .80, R * .08]] } }),
    pilot: (R, g) => ({ s: { p: [[.6, -3], [.6, 0], [1.25 * g, R * .16], [1.25 * g, R * .42], [.05, R * .56]], l: [[.78 * g, R * .17, R * .52, R * .10]] }, d: { p: [[.5, -3], [.5, 0], [1.0 * g, R * .22], [1.0 * g, R * .74], [.05, R * .90]], l: [[.60 * g, R * .23, R * .86, R * .11]] } }),
    kilicmavi: (R, g) => ({ mavi: 1, s: { p: [[.4, 0], [.95 * g, R * .12], [.45 * g, R * .42], [.05, R * .50]] }, d: { p: [[.35, 0], [.80 * g, R * .14], [.36 * g, R * .72], [.05, R * .84]] } }),
    kartanesi: (R, g) => ({ s: { p: [[.62 * g, -2.2], [.62 * g, R * .22], [1.9 * g, R * .33], [.62 * g, R * .44], [.62 * g, R * .53], [.03, R * .57]], l: [[.34, R * .10, R * .24], [.34, R * .44, R * .54, .8]], kar: [R * .33, 1.35 * g] }, d: { p: [[.72 * g, -2.6], [.72 * g, R * .84], [.03, R * .90]], l: [[.40 * g, 3, R * .87, 1]] } }),
    mercedes: (R, g) => { const r = 1.95 * R / 14, yb = R * .60 - 2.9 * R / 14 - r; return { s: { p: [[.6, -2.2], [.6, yb - r]], hal: [yb, r], uc: [[.60, yb + r - .1], [.60, R * .60 - 1.1], [.02, R * .60]], l: [[.32, yb + r + .05, R * .59, 1]] }, d: { p: [[.72, -2.6], [.72, R * .90 - 1.4], [.02, R * .90]], l: [[.38, 3, R * .87, 1]] } }; }
  };
  const YAZI = { serif: 'Georgia,"Times New Roman",serif', sans: '"Helvetica Neue",Arial,system-ui,sans-serif' };
  function yazi(x, s, X, Y, boy, renk, { serif, ara = 0, en = 1, kalin = 400, uz = 0, hiza = 'center' } = {}) { x.save(); x.translate(X, -Y); x.scale(en, 1); x.font = `${kalin} ${boy}px ${YAZI[serif ? 'serif' : 'sans']}`; if ('letterSpacing' in x) x.letterSpacing = ara + 'px'; x.textAlign = hiza; x.textBaseline = 'middle'; x.fillStyle = renk; if (uz) { const w = x.measureText(s).width; if (w > uz) x.scale(uz / w, 1); } x.fillText(s, ara / 2, boy * .04); x.restore(); }
  function amblem(x, tur, X, Y, h, c) { // kadrandaki küçük kabartma işaret
    x.save(); x.translate(X, -Y); x.fillStyle = css(c, .95);
    if (tur === 'tac') { for (let i = 0; i < 5; i++) { const a = (i - 2) * .40, u = h * [.80, .94, 1, .94, .80][i], bx = (i - 2) * h * .10, tx = bx + Math.sin(a) * u * .9, ty = -Math.cos(a) * u * .95 + h * .42; x.beginPath(); x.moveTo(bx - h * .07, h * .42); x.lineTo(bx + h * .07, h * .42); x.lineTo(tx + h * .015, ty); x.lineTo(tx - h * .015, ty); x.fill(); x.beginPath(); x.arc(tx, ty, h * .065, 0, TAU); x.fill(); } x.beginPath(); x.ellipse(0, h * .46, h * .34, h * .11, 0, 0, TAU); x.fill(); }
    else if (tur === 'hac') for (let i = 0; i < 4; i++) { x.rotate(TAU / 4); x.beginPath(); x.moveTo(0, -h * .08); x.lineTo(h * .26, -h * .5); x.lineTo(0, -h * .38); x.lineTo(-h * .26, -h * .5); x.fill(); }
    else if (tur === 'omega') { x.font = `400 ${h * 1.25}px ${YAZI.serif}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Ω', 0, 0); }
    x.restore();
  }
  const GUNLER = ['PAZAR', 'PAZARTESİ', 'SALI', 'ÇARŞAMBA', 'PERŞEMBE', 'CUMA', 'CUMARTESİ'], KISA = ['PAZ', 'PZT', 'SAL', 'ÇAR', 'PER', 'CUM', 'CMT'];
  // yedi parçalı ekran rakamı
  function rakam(x, s, X, Y, h, renk, soluk) { const w = h * .56, k = h * .115, D = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd', ' ': '', '-': 'g' }; for (const c of s) { if (c === ':') { x.fillStyle = renk; for (const q of [.32, .68]) x.fillRect(X + k * .3, Y + h * q - k / 2, k, k); X += k * 2.1; continue; } const P = { a: [k * .5, 0, w - k, 1], g: [k * .5, h / 2 - k / 2, w - k, 1], d: [k * .5, h - k, w - k, 1], f: [0, k * .5, h / 2 - k * .7, 0], b: [w - k, k * .5, h / 2 - k * .7, 0], e: [0, h / 2 + k * .2, h / 2 - k * .7, 0], c: [w - k, h / 2 + k * .2, h / 2 - k * .7, 0] }; for (const [n, [px, py, L, yat]] of Object.entries(P)) { const acik = (D[c] || '').includes(n); if (!acik && !soluk) continue; x.fillStyle = acik ? renk : soluk; x.beginPath(); const e = k / 2; if (yat) { x.moveTo(X + px + e * .2, Y + py + e); x.lineTo(X + px + e, Y + py); x.lineTo(X + px + L - e, Y + py); x.lineTo(X + px + L - e * .2, Y + py + e); x.lineTo(X + px + L - e, Y + py + k); x.lineTo(X + px + e, Y + py + k); } else { x.moveTo(X + px + e, Y + py + e * .2); x.lineTo(X + px + k, Y + py + e); x.lineTo(X + px + k, Y + py + L - e); x.lineTo(X + px + e, Y + py + L - e * .2); x.lineTo(X + px, Y + py + L - e); x.lineTo(X + px, Y + py + e); } x.fill(); } X += w + k * .9; } return X; }
  const iki = n => String(n).padStart(2, '0');

  // ——— kadranın üstü: yazı, tarih, kollar, ekran ———
  function yuz(x, o, T, z, px, W, H) {
    const R = T.R, c = lin(o.kolR || o.ind), sa = z.getHours(), dk = z.getMinutes(), sn = z.getSeconds(), pencere = '#17171a';
    if (T.kat !== 'akilli' && T.y && o.marka) {
      const [y1, y2] = T.y, ser = /rolex|cartier|longines|patek|breguet|tudor/i.test(o.marka), dij = T.kat === 'dijital', k = R ? R / 15.7 : 1, am = o.amblem;
      if (dij) yazi(x, o.marka.toLocaleUpperCase('en'), 0, y1, 2.3, o.baski, { kalin: 700, ara: .15, uz: 15 });
      else { const s = o.marka.toLocaleUpperCase('en'), uzun = s.length > 12, b = uzun ? 1.15 * k : 1.5 * k; if (am && y1 > 0) amblem(x, am, 0, y1 + 1.9 * k, 2.1 * k, c); yazi(x, s, 0, y1, b, o.baski, { serif: ser, ara: ser ? .16 : .05, uz: R * .95 }); if (am && y1 < 0) amblem(x, am, 0, y1 + 1.7 * k, 1.9 * k, c);
        (o.alt2 || '').split('|').forEach((s2, i) => s2 && yazi(x, s2.replace(/^~/, ''), 0, i < 1 && y1 > 0 ? y1 - 1.45 * k : y2 - (y1 < 0 ? 0 : (i - 1) * 1.15 * k), (i ? .74 : .84) * k, s2[0] === '~' ? o.baski2 : o.baski, { uz: R * .9, ara: .03 })); }
    }
    for (const [tur, X, Y, w, h, mercek] of T.p || []) {
      if (tur === 'tarih') { if (!o.tarihsiz) yazi(x, String(z.getDate()), X, Y - .05, h * (mercek ? .92 : .86), pencere, { kalin: 500, en: .92 }); }
      else { const s = GUNLER[z.getDay()], r = (w + h) / 2 + .05, b = 1.95; x.save(); x.font = `600 ${b}px ${YAZI.sans}`; x.fillStyle = pencere; x.textAlign = 'center'; x.textBaseline = 'middle'; const G = [...s].map(q => x.measureText(q).width + .14), t = G.reduce((a, q) => a + q, 0), sig = Math.min(1, 9.6 / t); let u = -t / 2; [...s].forEach((q, i) => { const a = (u + G[i] / 2) * sig / r; u += G[i]; x.save(); x.rotate(a); x.translate(0, -r); x.scale(sig, 1); x.fillText(q, 0, .1); x.restore(); }); x.restore(); }
    }
    if (T.e) return ekran(x, o, T, z);
    const kucukKol = (X, Y, L, aci) => { x.save(); x.translate(X, -Y); katman(x, px, W, H, .35, y => { kolCiz(y, [[.17, -L * .28], [.24, 0], [.08, L]], aci, lin(o.altKol || (isik(lin(o.kadran)) > .3 ? '#1b1b20' : '#eceae4')), null, 1); gobek(y, .42, c); }); x.restore(); };
    for (const [tur, X, Y, L] of T.a || []) { const y4 = ((z.getFullYear() - 1) % 4) * 12 + z.getMonth(); kucukKol(X, Y, L, tur === 'saniye' ? sn * 6 : tur === 'gun' ? [350, 40, 93, 146, 198, 250, 300][z.getDay()] : tur === 'tarih' ? 12 + (z.getDate() - 1) * 360 / 31 : tur === 'ay48' ? y4 * 7.5 : 0); }
    const K = (KOLLAR[o.kol || T.kol] || KOLLAR.baton)(R, 1), renk = K.mavi && !o.kolR ? lin('#1c2f6b') : c, A = { s: (sa % 12 + dk / 60) * 30, d: (dk + sn / 60) * 6 };
    if (T.gmt) katman(x, px, W, H, .7, y => { const L = R * .88, g = lin(o.gmtR || o.b2 || '#0f8a50'), G = isik(g) < .02 ? lin('#c23b2e') : g; kolCiz(y, [[.21, 0], [.21, L - 2.4]], (sa + dk / 60) * 15, G, null, 1); kolCiz(y, [[1.35, L - 2.6], [.03, L]], (sa + dk / 60) * 15, G, null, 1); kolCiz(y, [[.72, L - 2.25], [.02, L - .8]], (sa + dk / 60) * 15, lin('#eef0ea'), null, 1); });
    for (const [k, kat] of [['s', .8], ['d', 1.1]]) katman(x, px, W, H, kat, y => { const q = K[k]; kolCiz(y, q.p, A[k], renk, q.hal ? null : q.l); if (q.kar) { const [yb, r] = q.kar; y.save(); y.rotate(A[k] * AC); y.fillStyle = '#e8ece2'; y.beginPath(); y.moveTo(0, -yb - r * 1.5); y.lineTo(r * 1.0, -yb); y.lineTo(0, -yb + r * 1.5); y.lineTo(-r * 1.0, -yb); y.fill(); y.restore(); } if (q.hal) { const [yb, r] = q.hal; y.save(); y.rotate(A[k] * AC); y.fillStyle = '#e8ece2'; y.beginPath(); y.arc(0, -yb, r * .86, 0, TAU); y.fill(); y.strokeStyle = css(renk, .95); y.lineWidth = r * .22; y.beginPath(); y.arc(0, -yb, r * .9, 0, TAU); y.stroke(); y.lineWidth = r * .17; for (let i = 0; i < 3; i++) { const a = i * TAU / 3; y.beginPath(); y.moveTo(0, -yb); y.lineTo(Math.sin(a) * r * .9, -yb - Math.cos(a) * r * .9); y.stroke(); } y.restore(); kolCiz(y, q.uc, A[k], renk, q.l); } gobek(y, 1.05, renk); });
    if (!['saniye', 'sonsuz-takvim', 'ayli', 'ince', 'tank', 'vidali'].includes(o.bas)) katman(x, px, W, H, 1.3, y => { const a = T.krono ? 0 : sn * 6, L = R * (T.krono ? .93 : .90), rr = lin(o.snR || o.kolR || o.ind); kolCiz(y, [[.15, -R * .28], [.06, L]], a, rr, null, 1); if (T.kat === 'dalgic') { y.save(); y.rotate(a * AC); y.fillStyle = css(rr, .9); y.beginPath(); y.arc(0, -R * .56, .74, 0, TAU); y.fill(); y.fillStyle = '#e8ece2'; y.beginPath(); y.arc(0, -R * .56, .52, 0, TAU); y.fill(); y.restore(); } else if (o.bas === 'pilot' || T.krono) { kolCiz(y, [[.32, -R * .30], [.32, -R * .14]], a, rr, null, 1); } gobek(y, .72, rr); });
    else gobek(x, .5, renk, 1.1);
  }
  function ekran(x, o, T, z) {
    const [X, Y, w, h, yuvarlak] = T.e, sa = z.getHours(), dk = z.getMinutes();
    if (T.kat === 'dijital') {
      const kr = isik(lin(o.lcd || '#c3c8b8')) > .2 ? '#15171a' : '#e8ece6', sol = kr === '#15171a' ? 'rgba(20,24,20,.055)' : 'rgba(255,255,255,.05)', b = Math.min(h * .5, w * .88 / 3.82), y0 = -Y + h / 2 - b - h * .10, x0 = X - w * .435;
      const son = rakam(x, `${iki(sa)}:${iki(dk)}`, x0, y0, b, kr, sol); rakam(x, iki(z.getSeconds()), son + w * .025, y0 + b * .36, b * .64, kr, sol);
      yazi(x, KISA[z.getDay()], X - w * .06, Y + h * .30, h * .21, kr, { kalin: 700, hiza: 'left', uz: w * .24 }); rakam(x, String(z.getDate()).padStart(2, ' '), X + w * .265, -Y - h * .405, h * .21, kr, ''); return;
    }
    const s = Math.min(w, h), r = yuvarlak ? .82 : 1; x.save(); x.translate(X, -Y);
    yazi(x, `${iki(sa)}:${iki(dk)}`, 0, s * (yuvarlak ? .10 : .26), s * .30 * r, '#ffffff', { kalin: 300, uz: w * .8 }); yazi(x, `${GUNLER[z.getDay()].slice(0, 1)}${GUNLER[z.getDay()].slice(1).toLocaleLowerCase('tr')} ${z.getDate()}`, 0, s * (yuvarlak ? .30 : .47), s * .082, o.vurgu || '#ff9f5a', { kalin: 600 });
    const hal = [['#ff375f', .78], ['#a8ff3a', .62], ['#2ee6f0', .86]], cy = yuvarlak ? s * .20 : s * .22; x.lineCap = 'round'; hal.forEach(([c, k], i) => { const q = s * (.185 - i * .052) * r; x.lineWidth = s * .040 * r; x.strokeStyle = c; x.globalAlpha = .22; x.beginPath(); x.arc(0, cy, q, 0, TAU); x.stroke(); x.globalAlpha = 1; x.beginPath(); x.arc(0, cy, q, -TAU / 4, -TAU / 4 + TAU * k); x.stroke(); }); x.restore();
  }

  // ——— bütün saat ———
  const biten = new Map(), POZ = new Date(2026, 5, 24, 10, 9, 36), SINIR = 90;
  const renkler = o => { const C = Array(32).fill(lin('#050506')), m = { ana: o.kasa, iki: o.iki, ind: o.ind, kadran: o.kadran, alt: o.alt, baski: o.baski, bez1: o.b1, bez2: o.b2, bezyazi: o.byazi, lum: '#e3e8da', kayis: o.kayisR, dikis: o.dikis || dikisR(o.kayisR), pencere: BAS[o.bas].kat === 'dijital' ? o.lcd || '#c3c8b8' : o.tarihsiz ? o.kadran : '#f6f5f1', karanlik: '#050506', ekran: '#050507', gece: '#182650', ay: '#e8c878', tas: '#f4f6fa', govde2: o.govde2 || (BAS[o.bas].kat === 'dijital' ? koyult(o.kayisR) : koyult(o.kayisR)), tastac: '#1b2f7a', baski2: o.baski2 }; for (const [k, h] of Object.entries(m)) C[B[k]] = lin(h); return C; };
  const koyult = h => '#' + lin(h).map(c => EKR[Math.min(1, isik(lin(h)) > .05 ? c * .62 : c + .012) * UST | 0].toString(16).padStart(2, '0')).join('');
  const dikisR = h => '#' + kari(lin(h), isik(lin(h)) > .4 ? [.25, .2, .15] : [.8, .74, .62], .42).map(c => EKR[c * UST | 0].toString(16).padStart(2, '0')).join('');
  const temelAnahtar = o => ['bas', 'kayis', 'kasa', 'iki', 'ind', 'kadran', 'alt', 'baski', 'baski2', 'b1', 'b2', 'byazi', 'kayisR', 'dikis', 'tarihsiz', 'lcd'].map(k => o[k] || '').join('|');
  const govdeler = new Map();
  async function govde(o) { // kolsuz saat, çekim çözünürlüğünde (13 piksel/mm)
    const k = temelAnahtar(o); if (govdeler.has(k)) { const v = govdeler.get(k); govdeler.delete(k); govdeler.set(k, v); return v; }
    const s = (async () => {
      const T = BAS[o.bas], [b, y] = await Promise.all([yukle(o.bas), yukle('k-' + o.kayis)]), C = renkler(o), par = C.par = { 4: .26, 5: .22, 7: .34, 8: .34, 14: .4, 15: .16 }; C.ton = { 4: .5, 5: .4, 7: .4, 8: .4 }; if (['deri', 'deri-duz', 'timsah', 'nato'].includes(o.kayis)) par[11] = o.kayis === 'nato' ? .4 : .8;
      const P = 13, W = 60 * P, H = 94 * P, t = document.createElement('canvas'); t.width = W; t.height = H; const x = t.getContext('2d'), kb = boya(b, C), ky = boya(y, C), M = y.M, lug = (T.lug || 20) / (KAYIS[o.kayis].lug || 20), kay = ((T.ly || 20.8) - 20.8 - (KAYIS[o.kayis].m || o.kayis === 'nato' ? 0 : 1.1)) * P;
      const yx = W / 2 + M.x * P * lug, yy = H / 2 + M.y * P, yar = Math.round(H / 2 - yy); // kayışın üst ve alt yarısı ayrı ayrı kasaya yaklaştırılır
      x.imageSmoothingQuality = 'high'; x.drawImage(ky, 0, 0, M.w, yar, yx, yy - kay, M.w * lug, yar); x.drawImage(ky, 0, yar, M.w, M.h - yar, yx, H / 2 + kay, M.w * lug, M.h - yar);
      x.globalCompositeOperation = 'source-atop'; const g = x.createRadialGradient(W / 2, H / 2, 17 * P, W / 2, H / 2, 25 * P); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
      x.drawImage(kb, W / 2 + b.M.x * P, H / 2 + b.M.y * P);
      const pen = o.tarihsiz && T.p?.find(q => q[0] === 'tarih' && q[1] > 0); if (pen) { const u = (pen[1] - pen[3] / 2 - 1.1) * P, w = (Math.min(T.R - .9, pen[1] + pen[3] / 2 + 1.1)) * P - u, y2 = (pen[4] / 2 + 1.1) * P; x.save(); x.beginPath(); x.rect(W / 2 + u, H / 2 - y2, w, y2 * 2); x.clip(); x.translate(W, 0); x.scale(-1, 1); x.drawImage(kb, W / 2 + b.M.x * P, H / 2 + b.M.y * P); x.restore(); } /* tarihsiz sürümde pencerenin yerine 9 yönündeki işaretin aynası gelir */
      return t;
    })();
    govdeler.set(k, s); s.catch(() => govdeler.delete(k)); while (govdeler.size > 14) govdeler.delete(govdeler.keys().next().value); return s;
  }
  const yarila = (t, en) => { while (t.width > en * 2.1) { const y = document.createElement('canvas'); y.width = t.width >> 1; y.height = t.height >> 1; const x = y.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, y.width, y.height); t = y; } return t; };
  /* al(parça, yükseklik px, {an: Date | null, kadraj: 'tam' | 'bas'}) → tuval. an verilmezse vitrin saati (10:09) */
  async function al(p, boy = 340, { an = null, kadraj = 'tam' } = {}) {
    const o = p.bas ? p : cozum(p), mmH = kadraj === 'bas' ? 62 : 92, mmW = kadraj === 'bas' ? 58 : 56, H = Math.round(boy), px = H / mmH, W = Math.round(mmW * px), k = !an && temelAnahtar(o) + '|' + [o.marka, o.alt2, o.kol, o.kolR, o.snR, o.gmtR, o.amblem, boy, kadraj].join('|'); if (k && biten.has(k)) return biten.get(k);
    const T = BAS[o.bas], g = yarila(await govde(o), W * 60 / mmW), t = document.createElement('canvas'); t.width = W; t.height = H; const x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(g, W / 2 - 30 * px, H / 2 - 47 * px, 60 * px, 94 * px);
    x.setTransform(px, 0, 0, px, W / 2, H / 2); x.lineJoin = 'round'; yuz(x, o, T, an || POZ, px, W, H); if (k) { biten.set(k, t); while (biten.size > SINIR) biten.delete(biten.keys().next().value); } return t;
  }
  return { al, cozum, bilinen, modelden, BAS, KAYIS, METAL, POZ, markaBul };
})();
