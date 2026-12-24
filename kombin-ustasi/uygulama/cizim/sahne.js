'use strict';
/* sahne.js — kombini gerçekten giyilmiş gibi üst üste dizer ve tek tuvale çizer.
   Ölçüler santimetredir: x=0 bedenin ortası, z yerden yükseklik. Parçaların boyu ve omuz yeri MODEL tablosundan gelir. */
const Sahne = (() => {
  const OMUZ = 143.8, BEL = 104;
  // omzu dar, askılı ya da açık modellerde omuz yerine üst kenar hizalanır
  const UST = { 'askili-ince': 147, 'crop-atlet': 147, 'crop-straplez': 139, 'atlet-kadin': 147, 'atlet-erkek': 148, 'bluz-kruvaze': 149, 'suveter-vyaka': 149, 'yelek-kadin': 147, 'mini-fitilli': 147, 'mini-klos': 147, 'mini-straplez': 134, 'mini-kolsuz': 147, 'mini-volanli': 139, 'mini-dar': 139, 'midi-klos': 147, 'midi-kalem': 134, 'midi-kolsuz': 148, 'midi-asimetrik': 147, 'maxi-askili': 147, 'maxi-fiyonk': 146, 'maxi-drape': 147, 'maxi-saten': 148, 'maxi-dar': 150, 'tulum-salopet': 142, 'mayo-firfirli': 147, 'ferace-kapsonlu': 170, 'deri-kadin': 154 };
  // içten dışa sıra: aynı bölümden iki parça varsa ince olan altta kalır
  const SIRA = { askili: 1, atlet: 1, crop: 1, tisort: 2, uzunkollu: 2, bluz: 3, polo: 3, gomlek: 4, tunik: 5, balikci: 10, kazak: 11, suveter: 12, yelek: 13, sweatshirt: 14, hirka: 15, hoodie: 16, blazer: 17, sismeyelek: 20, kotceket: 21, dericeket: 21, bomber: 22, mont: 23, parka: 23, kaban: 24, trenckot: 24, ferace: 25, mayo: 0, elbisemini: 5, elbisemidi: 5, elbisemaxi: 5, tulum: 5, takim: 6 };
  const BOYUN = { 'atki-sarili': 'om', 'atki-dolama': 'om', 'sal-omuz': 'om', 'sal-basortusu': 178, 'fular-basortusu': 181, 'atki-sade': 153, 'atki-puskullu': 153, 'sal-buyuk': 153 }; // boyunda ya da başta duranlar: om omuz hizası, sayı üst kenar
  const TEKLIK = new Set(['terlik-parmak', 'terlik-havuz']); // çifti zaten bir arada çekilmiş ayakkabılar
  const BOY = { gozluk: 19, kolye: 13, kupe: 6.5, yuzuk: 5.5, bileklik: 11, cuzdan: 14, kemer: 23, eldiven: 19, corap: 17, sapka: 25, fotr: 28, bere: 20, canta: 33, capraz: 29, sirtcantasi: 29, kravat: 10, diger: 15, papyon: 13, atki: 24, sal: 26, fular: 17 }; // yan sütunda görünen genişlik
  const tuval = (w, h) => { const t = document.createElement('canvas'); t.width = Math.max(1, Math.round(w)); t.height = Math.max(1, Math.round(h)); return t; };
  const maskeler = new Map(), icMaske = async ad => { // açık yakadan ya da önden görünen iç yüz
    if (maskeler.has(ad)) return maskeler.get(ad); const v = await Giysi.yukle(ad), q = MODEL[ad].t.i; let t = null;
    if (q && v.i) { const [, , w, h] = q; t = tuval(w, h); const x = t.getContext('2d'), I = x.createImageData(w, h); for (let i = 0; i < w * h; i++) I.data[i * 4 + 3] = v.i[i];
      // arka kenarın ince kalınlığı da iç yüze katılır, yoksa etek ucunda ve ensede çizgi kalır
      const D = I.data, oy = v.h / h, ox = v.w / w, ic = (a, b) => b >= 0 && b < h && v.i[b * w + a] > 127, dolu = (a, b) => b >= 0 && b < h && v.a[Math.min(v.h - 1, (b + .5) * oy | 0) * v.w + Math.min(v.w - 1, (a + .5) * ox | 0)] > 9;
      for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) if (ic(a, b)) for (const y of [-1, 1]) if (!ic(a, b + y)) for (let n = 1; n < 6; n++) if (!dolu(a, b + y * n)) { for (let m = 0; m <= n; m++) { const c = b + y * m; if (c >= 0 && c < h) D[(c * w + a) * 4 + 3] = 255; } break; }
      x.putImageData(I, 0, 0); } maskeler.set(ad, t); return t;
  };
  const olcu = ad => { const M = MODEL[ad]; return { w: M.w / M.px, h: M.h / M.px }; };

  /* yerlesim: parçalar → {govde: [içten dışa], alt, ayk, boyun, yaka, yan} */
  function ayir(L) {
    const g = { govde: [], alt: null, ayk: null, boyun: [], yaka: null, yan: [] };
    for (const q of L) {
      if (MODEL[q.ad + '.ac'] && L.some(o => o !== q && (['ÜST', 'TEK'].includes(o.kat) || o.kat === 'KAT' && q.kat === 'DIŞ'))) q.ad += '.ac'; // içinde bir şey varsa palto ve hırka önü açık giyilir, altındakiler görünür
      if (q.kat === 'SAAT') { g.yan.push(q); continue; } if (!q.ad || !MODEL[q.ad]) continue; const M = MODEL[q.ad];
      if (['ÜST', 'KAT', 'DIŞ', 'TEK'].includes(q.kat)) { q.dz = (UST[q.ad] ? UST[q.ad] - M.z : OMUZ - M.om) + (q.kat === 'KAT' ? .5 : q.kat === 'DIŞ' ? 1 : 0); g.govde.push(q); }
      else if (q.kat === 'ALT' && !g.alt) { q.dz = BEL - M.z; g.alt = q; } else if (q.kat === 'AYK' && !g.ayk) g.ayk = q;
      else if (BOYUN[q.ad] && !g.boyun.length) g.boyun.push(q); else if ((q.sekil === 'kravat' || q.ad === 'papyon-klasik' || q.ad === 'papyon-orgu') && !g.yaka) g.yaka = q; else g.yan.push(q);
    }
    g.govde.sort((a, b) => (SIRA[a.sekil] || 9) - (SIRA[b.sekil] || 9) || (a.kat === 'DIŞ') - (b.kat === 'DIŞ'));
    if (g.yaka && !g.govde.some(q => ['gomlek', 'takim'].includes(q.sekil))) { g.yan.push(g.yaka); g.yaka = null; } // gömlek yoksa kravat yanda durur
    if (g.alt && g.govde.some(q => q.kat === 'TEK' && q.sekil !== 'mayo')) { const d = g.govde.filter(q => q.kat !== 'TEK' || q.sekil === 'mayo'); if (d.length && g.govde.some(q => ['elbisemini', 'elbisemidi', 'elbisemaxi', 'tulum', 'takim'].includes(q.sekil))) g.alt = g.alt; }
    return g;
  }
  const beli = q => { const E = q.etek, x = MODEL[q.ad].x, [u, s] = E.sinir; return Math.max(0, Math.min(-(x + u * E.ad), x + (s + 1) * E.ad, E.yari)); }; // üstün etek ucundaki yarı genişliği
  const kutu = q => { const M = MODEL[q.ad], o = olcu(q.ad); return { x0: M.x, x1: M.x + o.w, z1: M.z + q.dz, z0: M.z + q.dz - o.h }; };

  // takılmış kravat: düz çekimden düğümlü biçime
  function kravat(t) {
    const W = 200, H = 900, y = tuval(W, H), x = y.getContext('2d'), w = t.width, h = t.height, en = z => z < .85 ? 74 + (z / .85) ** 1.1 * 96 : 170; x.imageSmoothingQuality = 'high';
    for (let i = 90; i < H; i++) { const z = (i - 90) / (H - 90), sy = Math.min(h - 1, (.03 + z * .965) * h), sol = (.265 - .09 * z ** 2) * w, sag = (.975 - .045 * z) * w, e = en(z); x.drawImage(t, sol, sy, sag - sol, 1.5, (W - e) / 2, i, e, 1.6); }
    const g = x.createLinearGradient(0, 100, 0, 230); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 80, W, 180); x.globalCompositeOperation = 'source-over';
    x.save(); x.beginPath(); x.moveTo(50, 30); x.quadraticCurveTo(58, 10, 100, 8); x.quadraticCurveTo(142, 10, 150, 30); x.quadraticCurveTo(150, 60, 138, 112); x.quadraticCurveTo(100, 126, 66, 112); x.quadraticCurveTo(50, 60, 50, 30); x.clip(); x.save(); x.translate(100, 60); x.rotate(-.34); x.drawImage(t, .30 * w, .55 * h, .6 * w, .22 * h, -95, -80, 190, 170); x.restore();
    const k = x.createLinearGradient(40, 0, 160, 0); k.addColorStop(0, 'rgba(0,0,0,.42)'); k.addColorStop(.35, 'rgba(255,255,255,.10)'); k.addColorStop(.62, 'rgba(0,0,0,.02)'); k.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = k; x.fillRect(0, 0, W, 130); const k2 = x.createLinearGradient(0, 0, 0, 125); k2.addColorStop(0, 'rgba(0,0,0,.55)'); k2.addColorStop(.34, 'rgba(0,0,0,0)'); k2.addColorStop(.8, 'rgba(0,0,0,0)'); k2.addColorStop(1, 'rgba(0,0,0,.35)'); x.fillStyle = k2; x.fillRect(0, 0, W, 130); x.restore(); return y;
  }

  /* ciz(parçalar, {en, boy, sikis, harita}) → {tuval, bul(x, y)}. parçalar: [{kod, kat, sekil, ad: model, s: boya, icinde, p: saat kaydı}] */
  async function ciz(L, { en = 900, boy = 0, bosluk = 4, enAz = .62, enCok = 1.15, oncelik = 0 } = {}) {
    const g = ayir(L.map(q => ({ ...q }))), B = g.govde, K = {}; let sol = 0, sag = 0, alt = 1e9, ust = -1e9; const kat = (x0, x1, z0, z1) => { sol = Math.min(sol, x0); sag = Math.max(sag, x1); alt = Math.min(alt, z0); ust = Math.max(ust, z1); };
    for (const q of B) { K[q.kod] = kutu(q); kat(K[q.kod].x0, K[q.kod].x1, K[q.kod].z0, K[q.kod].z1); } if (g.alt) { K[g.alt.kod] = kutu(g.alt); const k = K[g.alt.kod]; kat(k.x0, k.x1, k.z0, k.z1); }
    for (const q of g.boyun) { const M = MODEL[q.ad], o = olcu(q.ad), y = BOYUN[q.ad], z1 = y === 'om' ? OMUZ - M.om + M.z + 1.5 : y, w = M.f ? .92 : 1, e = /^atki/.test(q.ad) && !M.f ? .62 : 1; q.k = { x0: M.f ? -o.w * w / 2 : M.x * e, x1: M.f ? o.w * w / 2 : (M.x + o.w) * e, z1, z0: z1 - o.h * w }; kat(q.k.x0, q.k.x1, q.k.z0, q.k.z1); }
    const govdeVar = alt < 1e8; if (!govdeVar) { alt = 40; ust = 40; }
    // ayakkabı en alttaki eteğin ya da paçanın hemen altında durur
    if (g.ayk) { const o = olcu(g.ayk.ad), cift = !TEKLIK.has(g.ayk.ad), k = o.h > 34 ? .92 : 1, W = o.w * k, H = o.h * k, z1 = govdeVar ? alt - 2.2 : 40; g.ayk.k = cift ? [{ x: -W / 2 + 4.6, z: z1 + 0, w: W * .96, h: H * .96, k: .82 }, { x: -W / 2 - 4.6, z: z1 - 2.4, w: W, h: H, k: 1 }] : [{ x: -W / 2, z: z1, w: W, h: H, k: 1 }]; for (const q of g.ayk.k) kat(q.x, q.x + q.w, q.z - q.h, q.z); }
    // ——— yan sütunlar: gövdenin iki yanı, bacakların hizası ———
    const govAlt = alt, yanda = g.yan.map(q => { if (q.kat === 'SAAT') return { q, w: 20, h: 20 * 92 / 56 }; const o = olcu(q.ad), w = Math.min(BOY[q.sekil] || 18, (34 / o.h) * o.w); return { q, w, h: w * o.h / o.w }; });
    const oncel = { SAAT: 0, sapka: 9, fotr: 9, bere: 9, gozluk: 8, kolye: 7, kupe: 7 }, sut = [[], []], yuk = [0, 0]; yanda.sort((a, b) => (oncel[a.q.kat] ?? oncel[a.q.sekil] ?? 3) - (oncel[b.q.kat] ?? oncel[b.q.sekil] ?? 3) || b.h - a.h);
    for (const y of yanda) { const buyuk = ['canta', 'capraz', 'sirtcantasi', 'atki', 'sal'].includes(y.q.sekil), i = y.q.kat === 'SAAT' ? 1 : buyuk ? 0 : yuk[0] <= yuk[1] ? 0 : 1; sut[i].push(y); yuk[i] += y.h + 3.5; }
    const genislik = (z0, z1) => { let m = 0; for (const q of [...B, g.alt].filter(Boolean)) { const k = K[q.kod]; if (k.z0 < z1 && k.z1 > z0) { const P = q.profil; if (!P) { m = Math.max(m, Math.abs(k.x0), k.x1); continue; } for (let i = 0; i < P.length; i++) { const z = k.z1 - (i + .5) * (k.z1 - k.z0) / P.length; if (z > z0 - 1.5 && z < z1 + 1.5) m = Math.max(m, P[i]); } } } for (const q of g.ayk?.k || []) if (q.z - q.h < z1 && q.z > z0) m = Math.max(m, -q.x, q.x + q.w); for (const q of g.boyun) if (q.k.z0 < z1 && q.k.z1 > z0) m = Math.max(m, -q.k.x0, q.k.x1); return m; };
    // ——— dosyalar ———
    const kaba = (ust - alt) || 100, ppc0 = (boy || en / .7) / Math.max(90, kaba), iste = (q, h) => Giysi.al(q.ad, q.s || {}, Math.max(h, olcu(q.ad).w) * ppc0 * 1.05, oncelik), T = new Map(), hepsi = [...B, g.alt, g.ayk, g.yaka, ...g.boyun].filter(Boolean);
    await Promise.all([...hepsi.map(async q => T.set(q.kod, await (q === g.yaka && q.sekil === 'kravat' ? Giysi.al('kravat-klasik', q.s || {}, 620, oncelik) : iste(q, olcu(q.ad).h)))), ...[...B, g.alt].filter(Boolean).map(async q => { q.ic = await icMaske(q.ad); q.profil = await profil(q.ad); q.etek = await etek(q.ad); }), ...yanda.map(async y => T.set(y.q.kod, y.q.kat === 'SAAT' ? await Saat.al(y.q.p, y.h * ppc0 * 1.1) : await Giysi.al(y.q.ad, y.q.s || {}, Math.max(y.w, y.h) * ppc0 * 1.05, oncelik)))]);
    if (g.alt) { // dışarıda duran üst, alttan dar ise alt parça ona uyacak kadar daralır
      const dis = B.filter(q => !(q.icinde && ['ÜST', 'KAT'].includes(q.kat)) && q.kat !== 'TEK'), k = K[g.alt.kod], P = g.alt.profil, etekMi = ['etekmini', 'etekmidi', 'etekmaxi'].includes(g.alt.sekil); let e = 1, enAzE = etekMi ? .94 : .86;
      for (const q of dis) { const z = K[q.kod].z1 - q.etek.orta + 1.5, n = Math.floor((k.z1 - z) / (k.z1 - k.z0) * P.length); if (n < 0 || n >= P.length || !P[n]) continue; const en1 = beli(q); if (en1) { e = Math.min(e, en1 / P[n]); if (BEL - z > 16) enAzE = etekMi ? .74 : .66; } } // uzun paltonun altında kalan bol paça ya da etek, paltonun eteğine sığar
      e = Math.max(enAzE, Math.min(1, e)); k.x0 *= e; k.x1 *= e;
    }
    sut.forEach((S, i) => { if (!S.length) return; const top = S.reduce((a, y) => a + y.h + 3.5, -3.5), enG = Math.max(...S.map(y => y.w)); let z = govdeVar ? Math.max(govAlt + 1, Math.min(govAlt + 8, 60)) : 0; const ic = govdeVar ? genislik(z, z + top) + 3.2 : i ? 2 : 2; for (const y of S) { const x = i ? ic + (enG - y.w) / 2 : -ic - enG + (enG - y.w) / 2; y.k = { x0: x, x1: x + y.w, z0: z, z1: z + y.h }; z += y.h + 3.5; kat(y.k.x0, y.k.x1, y.k.z0, y.k.z1); } });
    // ——— tuval: içerik + kenar boşluğu, oran sınırları içinde ———
    let gw = sag - sol + bosluk * 2, gh = ust - alt + bosluk * 2, ox = -sol + bosluk, oz = ust + bosluk; if (!yanda.length && govdeVar) { const y = Math.max(-sol, sag); gw = 2 * (y + bosluk); ox = gw / 2; }
    const oran = gw / gh; if (oran < enAz) { const y = gh * enAz; ox += (y - gw) / 2; gw = y; } else if (oran > enCok) { const y = gw / enCok; oz += (y - gh) / 2; gh = y; }
    const px = boy ? Math.min(en / gw, boy / gh) : en / gw, W = Math.round(boy ? en : gw * px), H = Math.round(boy || gh * px), dx = (W - gw * px) / 2 + ox * px, dy = (H - gh * px) / 2 + oz * px, X = x => dx + x * px, Y = z => dy - z * px;
    const cik = tuval(W, H), c = cik.getContext('2d'); c.imageSmoothingQuality = 'high'; const izler = [];
    const koy = (y, t, k) => y.drawImage(t, X(k.x0), Y(k.z1), (k.x1 - k.x0) * px, (k.z1 - k.z0) * px), golge = (y, a = .30, b = 1.5) => { y.shadowColor = `rgba(28,20,10,${a})`; y.shadowBlur = b * px; y.shadowOffsetY = .55 * px; y.shadowOffsetX = .15 * px; };
    // katman: yalnız parçanın kapladığı dikdörtgen kadar tuval; içine bütün sahnenin koordinatlarıyla çizilir. duz: parçanın sahne boyuna getirilmiş hâli, bir kez hazırlanır
    const katman = k => { const x0 = Math.max(0, Math.floor(X(k.x0)) - 2), y0 = Math.max(0, Math.floor(Y(k.z1)) - 2), t = tuval(Math.min(W, Math.ceil(X(k.x1)) + 2) - x0, Math.min(H, Math.ceil(Y(k.z0)) + 2) - y0), y = t.getContext('2d'); y.imageSmoothingQuality = 'high'; y.translate(-x0, -y0); return { t, y, x0, y0, k }; }, ser = (y, l, u = 0, v = 0) => y.drawImage(l.t, l.x0 + u, l.y0 + v);
    const duzler = new Map(), duz = q => { let l = duzler.get(q.kod); if (!l) { l = katman(K[q.kod]); koy(l.y, T.get(q.kod), K[q.kod]); duzler.set(q.kod, l); } return l; };
    const ustune = (kod, l, a, b) => { c.save(); golge(c, a, b); ser(c, l); c.restore(); izler.push([kod, l]); };
    let nefes = performance.now(); const ara = async () => { if (performance.now() - nefes > 20) { await new Promise(r => setTimeout(r)); nefes = performance.now(); } }; // uzun çizim arada ekrana ve dokunuşa yol verir
    // siluet dışına taşan iç katman kırpılır; boyun açıklığı ve (etek için) dış parçanın altı serbesttir
    const ucu = q => K[q.kod].z1 - q.etek.orta, kisaMi = d => ucu(d) > BEL + 1; // etek ucu belin üstünde kalan ceket: altındaki kazak kendi boyuna kadar görünür
    // dış parçanın silueti kıl payı küçültülür: içteki renk kenardan çizgi olarak sızmasın
    const siluetler = new Map(), siluet = d => { let m = siluetler.get(d.kod); if (m) return m; m = katman(K[d.kod]); const e = Math.max(.8, .11 * px); ser(m.y, duz(d)); m.y.globalCompositeOperation = 'destination-in'; for (const [u, v] of [[e, 0], [-e, 0], [0, e], [0, -e]]) ser(m.y, duz(d), u, v); siluetler.set(d.kod, m); return m; };
    const kirp = (l, q, dis) => { for (const d of dis) { const m = katman(l.k), a = m.y, k = K[d.kod]; ser(a, siluet(d)); const by = ['gomlek', 'polo', 'balikci', 'takim'].includes(q.sekil) || !q.sekil ? ['takim', 'blazer', 'kaban', 'trenckot'].includes(d.sekil) ? 9.4 : 13 : q.kat === 'DIŞ' || q.kat === 'KAT' ? 11 : d.kat === 'DIŞ' && !d.ic ? 0 : 8.5; if (by) { const [n0, n1] = d.etek.ense, u = Math.max(-by, n0), v = Math.min(by, n1); if (v > u) a.fillRect(X(u), Y(200), (v - u) * px, (200 - 139) * px); } if (q.sekil === 'hoodie' || q.ad === 'ferace-kapsonlu') a.fillRect(X(-22), Y(200), 44 * px, (200 - 145) * px); if (['ÜST', 'KAT'].includes(q.kat) && q.etek && kisaMi(d)) { const e = Math.min(q.etek.yari, beli(d) + 7) + .4; a.fillRect(X(-e), Y(ucu(d) + 1.5), 2 * e * px, H); } if (['ALT', 'TEK'].includes(q.kat) && !(/^(elbise|etek)/.test(q.sekil) && ucu(q) > ucu(d) - 3)) { /* ucu paltoyla bir hizada biten etek altından sarkmaz */ const E = d.etek, [u, s] = E.sinir; for (let i = 0; i < E.alt.length; i++) { const kenar = i < u || i > s, v = kenar ? Math.max(E.alt[i < u ? u : s], E.orta - 1) + .5 : Math.min(E.dolu[i] || E.orta, E.orta + .3) - .8; a.fillRect(X(k.x0 + i * E.ad), Y(k.z1 - v), E.ad * px + 1, H); } a.fillRect(0, Y(k.z1 - E.orta - .5), X(k.x0), H); a.fillRect(X(k.x1), Y(k.z1 - E.orta - .5), W, H); if (d.sekil !== 'ferace' && ['suveter', 'yelek', 'sismeyelek'].includes(d.sekil) && q.kat === 'TEK') a.fillRect(0, 0, W, H); } if (/^(elbise|etek)/.test(q.sekil) && ucu(d) < 88) { const e = beli(d) + .4, z = ucu(d) + 1.8, u = 130; a.globalCompositeOperation = 'destination-out'; for (const y of [-1, 1]) { a.beginPath(); a.moveTo(X(y * e), Y(z)); a.lineTo(X(y * (e + u * .62)), Y(z - u)); a.lineTo(X(y * 300), Y(z - u)); a.lineTo(X(y * 300), Y(z)); a.fill(); } a.globalCompositeOperation = 'source-over'; } /* geniş etek paltonun ucundan açılarak çıkar */ if (['suveter', 'yelek', 'sismeyelek'].includes(d.sekil) && q.kat !== 'ALT') { a.fillRect(0, 0, W, Y(k.z0 + 3)); } l.y.globalCompositeOperation = 'destination-in'; ser(l.y, m); l.y.globalCompositeOperation = 'source-over'; m.t.width = 0; } };
    const gorunen = l => l.filter((q, i) => !l.slice(i + 1).some(d => ucu(d) > ucu(q) + 1 && !kisaMi(d))); // kısa ceketin altında gizlenen uzun hoodie, pantolonun kırpılmasına karışmaz
    const bas = async (q, tur, dis = [], a, b) => { // tur: 'tam' bütün parça, 'on' yalnız ön yüz
      await ara(); const k = K[q.kod], l = katman(k), z = l.y; ser(z, duz(q)); if (tur === 'on' && q.ic) { z.globalCompositeOperation = 'destination-out'; koy(z, q.ic, k); if (q.kat === 'ALT') for (const u of [.18, .4, .7]) koy(z, q.ic, { ...k, z0: k.z0 + u, z1: k.z1 + u }); z.globalCompositeOperation = 'source-over'; } if (dis.length) kirp(l, q, ['ALT', 'TEK'].includes(q.kat) ? gorunen(dis) : dis); ustune(q.kod, l, a, b);
    };
    // 1) arkada kalan yüzler, dıştan içe
    for (let i = B.length - 1; i > 0; i--) await bas(B[i], 'tam', B.slice(i + 1), i === B.length - 1 ? .30 : .2);
    // 2) alt parça ve içe sokulmuş üst
    const enIc = B[0], sokulu = g.alt && B.filter(q => q.icinde && ['ÜST', 'KAT'].includes(q.kat));
    if (g.alt) await bas(g.alt, 'tam', B.filter(q => !sokulu.includes(q) && q.kat !== 'TEK'));
    for (const [i, q] of B.entries()) {
      const dis = B.slice(i + 1); if (sokulu && !sokulu.includes(q) && sokulu.length && i && sokulu.includes(B[i - 1])) await bas(g.alt, 'on', B.filter(b => !sokulu.includes(b) && b.kat !== 'TEK'), .28, .9);
      await bas(q, i ? 'on' : 'tam', dis, .34, i ? 1.7 : 1.4);
      if (g.yaka && q === (B.filter(b => b.sekil === 'gomlek').pop() || B.find(b => b.sekil === 'takim'))) { const k = g.yaka.sekil === 'kravat' ? { x0: -5.2, x1: 5.2, z1: 147, z0: 147 - 47 } : { x0: -6.6, x1: 6.6, z1: 145.6, z0: 145.6 - 6.6 * 2 * olcu(g.yaka.ad).h / olcu(g.yaka.ad).w }; K[g.yaka.kod] = k; const l = katman(k); koy(l.y, g.yaka.sekil === 'kravat' ? kravat(T.get(g.yaka.kod)) : T.get(g.yaka.kod), k); if (dis.length) kirp(l, { kat: 'ÜST' }, dis); ustune(g.yaka.kod, l, .4, .9); }
    }
    if (sokulu && sokulu.length && sokulu.includes(B[B.length - 1])) await bas(g.alt, 'on', [], .28, .9);
    // 3) boyun, ayakkabı, yan sütunlar
    const ek = async (kod, t, k, a = .30, b = 1.5, koyu = 1) => { await ara(); const l = katman(k), z = l.y; koy(z, t, k); if (koyu < 1) { z.globalCompositeOperation = 'source-atop'; z.fillStyle = `rgba(20,16,12,${1 - koyu})`; z.fillRect(0, 0, W, H); } ustune(kod, l, a, b); };
    for (const q of g.boyun) await ek(q.kod, T.get(q.kod), q.k, .36, 1.8);
    if (g.ayk) for (const q of g.ayk.k) await ek(g.ayk.kod, T.get(g.ayk.kod), { x0: q.x, x1: q.x + q.w, z1: q.z, z0: q.z - q.h }, .34, 1.6, q.k);
    for (const y of yanda) await ek(y.q.kod, T.get(y.q.kod), y.k, .30, 1.4);
    // ——— dokunulan yerde hangi parça var ———
    const hw = 90, hh = Math.max(1, Math.round(hw * H / W)), h1 = tuval(hw, hh), h2 = h1.getContext('2d', { willReadFrequently: true }), ha = new Uint8Array(hw * hh), adlar = []; await ara(); for (const [kod, l] of izler) { let n = adlar.indexOf(kod); if (n < 0) n = adlar.push(kod) - 1; h2.clearRect(0, 0, hw, hh); h2.drawImage(l.t, l.x0 * hw / W, l.y0 * hh / H, l.t.width * hw / W, l.t.height * hh / H); const d = h2.getImageData(0, 0, hw, hh).data; for (let i = 0; i < ha.length; i++) if (d[i * 4 + 3] > 90) ha[i] = n + 1; l.t.width = 0; }
    for (const l of [...duzler.values(), ...siluetler.values()]) l.t.width = 0;
    return { tuval: cik, bul: (x, y) => { const i = Math.floor(x * hw), j = Math.floor(y * hh); for (const r of [0, 1, 2, 3]) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < hw && v < hh && ha[v * hw + u]) return adlar[ha[v * hw + u] - 1]; } return ''; } };
  }
  // gövdenin (|x|≤24 cm) her sütunda bittiği yer, üst kenardan cm; orta: sarkan kemer ucu gibi şeyler sayılmasın diye ortanca
  const etekler = new Map(); async function etek(ad) { if (etekler.has(ad)) return etekler.get(ad); const v = await Giysi.yukle(ad), M = MODEL[ad], ADIM = .6, n = Math.ceil(M.w / M.px / ADIM), alt = new Float32Array(n), L = []; for (let i = 0; i < n; i++) { const x = Math.min(v.w - 1, Math.round((i + .5) * ADIM * M.px)), cm = M.x + x / M.px; if (Math.abs(cm) > 24) continue; let y = v.h - 1; while (y > 0 && v.a[y * v.w + x] < 128) y--; alt[i] = y / M.px; if (Math.abs(cm) < 13) L.push(alt[i]); } L.sort((a, b) => a - b); const o = { alt, ad: ADIM, orta: L[L.length >> 1] || M.h / M.px, yari: 0, ense: [-13, 13] }, m0 = Math.round(-M.x * M.px); // yari: gövdenin etek ucuna yakın yarı eni, kollar hariç
    for (const u of [2.2, 5, 8]) { const y = Math.max(0, Math.round((o.orta - u) * M.px)) * v.w, a = i => i >= 0 && i < v.w && v.a[y + i] > 127; let p = 0, q = 0; while (p < 23 * M.px && a(m0 + p)) p++; while (q < 23 * M.px && a(m0 - q)) q++; const r = Math.max(p, q) / M.px; if (r < 22) o.yari = Math.max(o.yari, r); } o.yari ||= 24;
    { // ense: yakanın en yüksek durduğu aralık; içteki yaka yalnız buradan taşabilir, dik yakanın yanından sarkmaz
      const tepe = i => { let y = 0; while (y < v.h && v.a[y * v.w + i] < 128) y++; return y / M.px; }, C = []; let en = 1e9; for (let c = -14; c <= 14; c += .3) { const i = m0 + Math.round(c * M.px), t = i >= 0 && i < v.w ? tepe(i) : 1e9; C.push([c, t]); en = Math.min(en, t); }
      const S = C.filter(x => x[1] < en + 2.4); if (S.length) o.ense = [S[0][0] - .3, S.at(-1)[0] + .3];
    }
    for (let i = 0; i < n; i++) if (alt[i] > o.orta + 3 || alt[i] < o.orta - 14) alt[i] = 0; const m = Math.min(n - 1, Math.max(0, Math.round(-M.x / ADIM))), D = o.dolu = Float32Array.from(alt); D[m] ||= o.orta; for (let i = m + 1; i < n; i++) D[i] ||= D[i - 1]; for (let i = m - 1; i >= 0; i--) D[i] ||= D[i + 1];
    // sinir: eteğin ortadan iki yana kesintisiz sürdüğü sütunlar; ötesi kol ağzıdır
    const yuru = y => { let i = m; for (;;) { const j = i + y, v = j >= 0 && j < n && (alt[j] || Math.abs(j - m) * ADIM < 12 && D[j]); if (!v || Math.abs(j - m) * ADIM > 12 && Math.abs(v - D[i]) > 2.5) return i; i = j; } }; o.sinir = [yuru(-1), yuru(1)]; etekler.set(ad, o); return o; }
  // her yükseklikte parçanın yarı genişliği (cm): yan sütunlar gövdeye değmesin
  const profiller = new Map(); async function profil(ad) { if (profiller.has(ad)) return profiller.get(ad); const v = await Giysi.yukle(ad), M = MODEL[ad], n = 60, P = new Float32Array(n); for (let y = 0; y < v.h; y += 3) { let a = 0, b = v.w - 1; const o = y * v.w; while (a < v.w && v.a[o + a] < 128) a += 2; while (b > a && v.a[o + b] < 128) b -= 2; if (a < b) { const i = Math.min(n - 1, y * n / v.h | 0); P[i] = Math.max(P[i], Math.abs(M.x + a / M.px), Math.abs(M.x + b / M.px)); } } profiller.set(ad, P); return P; }
  return { ciz, UST, OMUZ, BEL };
})();
