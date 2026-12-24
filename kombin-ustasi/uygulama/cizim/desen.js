// desen.js — kumaş desenleri ve dokuları. Her desen giysi/desen/<ad>.webp içinde, tekrarlanan bir karedir (ölçüler santimetre); küçük kareler ortak dosyalardadır (KARE).
// Karenin kırmızı, yeşil ve mavi kanalı 2., 3. ve 4. rengin payını tutar; siyah kalan yer giysinin ana rengidir. "yer" olanlar kareyle değil, giysinin boyuna göre konur.
const Desen = (() => {
  const DIZIN = 'giysi/desen/';
  const T = {
    'cizgi-breton': { ad: "İnce yatay (marin)", d: "çizgili", r: ['#1d2a4a'], w: 4, h: 2.5 },
    'cizgi-esit': { ad: "Eşit yatay", d: "çizgili", r: ['#1d2a4a'], w: 4, h: 4.4 },
    'cizgi-kalin': { ad: "Kalın yatay", d: "çizgili", r: ['#1d2a4a'], w: 4, h: 12 },
    'cizgi-renkli': { ad: "Renkli yatay", d: "çizgili", r: ['#b5502f', '#2f4a6b', '#d8a441'], w: 4, h: 7.9 },
    'cizgi-ince-dikey': { ad: "Çok ince dikey (pinstripe)", d: "çizgili", r: ['#e9e6de'], w: 1.7, h: 1.6 },
    'cizgi-gomlek': { ad: "Gömlek çizgisi (dikey)", d: "çizgili", r: ['#4a78b5'], w: 0.85, h: 4 },
    'cizgi-dikey': { ad: "Geniş dikey", d: "çizgili", r: ['#1d2a4a'], w: 4.8, h: 4 },
    'cizgi-cift-dikey': { ad: "İki renkli dikey", d: "çizgili", r: ['#a3423b', '#2f4a6b'], w: 3.36, h: 4 },
    'cizgi-capraz': { ad: "Çapraz", d: "çizgili", r: ['#1d2a4a'], w: 4 },
    'kare-potikare': { ad: "Pötikare", d: "kareli", r: ['#1d2a4a'], w: 1.4 },
    'kare-piknik': { ad: "Orta kare", d: "kareli", r: ['#a8322e'], w: 3.4 },
    'kare-oduncu': { ad: "Büyük kare (oduncu)", d: "kareli", r: ['#16161a'], w: 8 },
    'kare-pencere': { ad: "Pencere kare", d: "kareli", r: ['#e9e6de'], w: 5.78 },
    'kare-ince': { ad: "İnce çizgili kare", d: "kareli", r: ['#2f4a6b', '#a3423b'], w: 3.72 },
    'kare-dama': { ad: "Dama", d: "kareli", r: ['#16161a'], w: 5 },
    'kare-baklava': { ad: "Baklava (argyle)", d: "kareli", r: ['#2f4a6b', '#8c1f2d', '#e9e6de'], w: 14, h: 11 },
    'ekose-iskoc': { ad: "İskoç ekose", d: "ekose", r: ['#1d2a4a', '#1f4a35', '#e0c15a'], w: 17.6 },
    'ekose-flanel': { ad: "Flanel ekose", d: "ekose", r: ['#16161a', '#e9e6de'], w: 11.4 },
    'ekose-klasik': { ad: "Klasik bej ekose", d: "ekose", r: ['#16161a', '#f3efe6', '#a8322e'], w: 17.6 },
    'ekose-ince': { ad: "İnce ekose", d: "ekose", r: ['#2f4a6b', '#7a8f5a'], w: 5.2 },
    'puan-minik': { ad: "Minik puan", d: "puantiyeli", r: ['#f3f1ec'], w: 1.5 },
    'puan-orta': { ad: "Orta puan", d: "puantiyeli", r: ['#f3f1ec'], w: 3.2 },
    'puan-iri': { ad: "İri puan", d: "puantiyeli", r: ['#f3f1ec'], w: 7 },
    'puan-daginik': { ad: "Dağınık benek", d: "puantiyeli", r: ['#16161a'], w: 12 },
    'cicek-minik': { ad: "Minik çiçek", d: "çiçekli", r: ['#f3f1ec', '#e0b13c', '#6f8f5a'], w: 9 },
    'cicek-orta': { ad: "Orta çiçek", d: "çiçekli", r: ['#d9667b', '#e8c04a', '#4f7a4c'], w: 18 },
    'cicek-iri': { ad: "İri gül", d: "çiçekli", r: ['#c4485a', '#5a1a28', '#4f6b48'], w: 34 },
    'cicek-tropik': { ad: "Tropik yaprak", d: "çiçekli", r: ['#2f6b4a', '#7fae6a', '#e08a6a'], w: 36 },
    'cicek-dal': { ad: "Dallı çiçek", d: "çiçekli", r: ['#8a9bb5', '#e9e6de', '#5d7355'], w: 20, h: 24 },
    'hayvan-leopar': { ad: "Leopar", d: "leopar", r: ['#1d1512', '#8a5a2e'], taban: '#c79a5e', w: 17 },
    'hayvan-zebra': { ad: "Zebra", d: "leopar", r: ['#141416'], taban: '#f1eee6', w: 26 },
    'hayvan-yilan': { ad: "Yılan derisi", d: "leopar", r: ['#3b342c', '#8f8371'], taban: '#cfc5b2', w: 16.8 },
    'hayvan-inek': { ad: "İnek", d: "leopar", r: ['#1b1715'], taban: '#f1eee6', w: 34 },
    'kamu-orman': { ad: "Orman", d: "kamuflaj", r: ['#3a4a2c', '#5b4630', '#1c1d18'], taban: '#8a8a5c', w: 40 },
    'kamu-dijital': { ad: "Dijital", d: "kamuflaj", r: ['#5b6b4a', '#3a4030', '#22241e'], taban: '#a3a184', w: 32 },
    'kaz-kucuk': { ad: "Kazayağı", d: "kazayağı", r: ['#16161a'], w: 1.6 },
    'kaz-buyuk': { ad: "Büyük kazayağı", d: "kazayağı", r: ['#16161a'], w: 4.4 },
    'balik-klasik': { ad: "Balıksırtı", d: "balıksırtı", r: ['#4a4a4e'], w: 4.8, h: 1.6 },
    'galler': { ad: "Galler prensi", d: "balıksırtı", r: ['#3a3a40', '#7a93b0'], w: 10.88 },
    'baski-batik': { ad: "Batik", d: "baskılı", r: ['#3f6fb0', '#e07a9a', '#f0c95a'], taban: '#f3f1ec', w: 56 },
    'baski-sal': { ad: "Şal deseni", d: "baskılı", r: ['#8c1f2d', '#d8a441', '#f3efe6'], w: 16 },
    'baski-soyut': { ad: "Soyut", d: "baskılı", r: ['#b5502f', '#2f4a6b', '#d8a441'], w: 44 },
    'baski-geometrik': { ad: "Geometrik", d: "baskılı", r: ['#b5502f', '#1f4a4a', '#d8a441'], w: 12 },
    'baski-yildiz': { ad: "Yıldızlı", d: "baskılı", r: ['#f3f1ec'], w: 7 },
    'baski-kalp': { ad: "Kalpli", d: "baskılı", r: ['#c4485a'], w: 5 },
    'baski-norvec': { ad: "Norveç (kar taneli)", d: "baskılı", r: ['#f3f1ec', '#a8322e'], w: 11.52, h: 15.96 },
    'baski-aztek': { ad: "Etnik", d: "baskılı", r: ['#a3423b', '#1f4a4a', '#d8a441'], w: 8, h: 18 },
    'serit-yan': { ad: "Yanda tek şerit", d: "şeritli", r: ['#f3f1ec'], yer: 'yan', b: [[0.5,2.7,0]] },
    'serit-uc': { ad: "Yanda üç şerit", d: "şeritli", r: ['#f3f1ec'], yer: 'yan', b: [[0.4,1.2,0],[1.9,2.7,0],[3.4,4.2,0]] },
    'serit-gogus': { ad: "Göğüs şeridi", d: "şeritli", r: ['#f3f1ec', '#8c1f2d'], yer: 'boy', b: [[0.33,0.43,0],[0.445,0.465,1]] },
    'blok-yari': { ad: "İki renk (üst-alt)", d: "şeritli", r: ['#e9e6de'], yer: 'boy', b: [[0.5,2,0]] },
    'blok-uc': { ad: "Üç renk blok", d: "şeritli", r: ['#e9e6de', '#b5502f'], yer: 'boy', b: [[0.36,0.62,0],[0.62,2,1]] },
    'blok-dikey': { ad: "İki renk (sağ-sol)", d: "şeritli", r: ['#e9e6de'], yer: 'en' },
    'blok-gecis': { ad: "Renk geçişli", d: "desenli", r: ['#e9e6de'], yer: 'gecis' },
    'yazi': { ad: "Göğüste yazı", d: "baskılı", r: ['#f3f1ec'], yer: 'yazi' },
    'nakis': { ad: "Küçük göğüs nakışı", d: "baskılı", r: ['#f3f1ec'], yer: 'nakis' }
  };
  const DOKU = { ince: [6, 6], melanj: [12, 12], keten: [14, 14], denim: [10, 10], orgu: [4.5, 3.6], fitil: [4.2, 4], ribana: [4.8, 4], kabarik: [12, 12], tuvit: [12, 12], pike: [3.2, 3.2], payet: [10, 10], parilti: [9, 9] };
  // ortak dosyadaki kareler: [dosya, sol, üst, en, boy]
  const KARE = { 'cizgi-kalin': ['kucuk', 0, 0, 32, 512], 'baski-yildiz': ['kucuk', 32, 0, 256, 256], 'cicek-minik': ['kucuk', 0, 512, 256, 256], 'ekose-flanel': ['kucuk', 256, 512, 256, 256], 'galler': ['kucuk', 0, 768, 256, 256], 'kare-oduncu': ['kucuk', 256, 768, 256, 256], 'puan-iri': ['kucuk', 0, 1024, 256, 256], 'cizgi-renkli': ['kucuk', 256, 1024, 32, 256], 'baski-kalp': ['kucuk', 288, 1024, 128, 128], 'cizgi-capraz': ['kucuk', 0, 1280, 128, 128], 'ekose-ince': ['kucuk', 128, 1280, 128, 128], 'kare-dama': ['kucuk', 256, 1280, 128, 128], 'kare-ince': ['kucuk', 384, 1280, 128, 128], 'kare-pencere': ['kucuk', 0, 1408, 128, 128], 'kare-piknik': ['kucuk', 128, 1408, 128, 128], 'kaz-buyuk': ['kucuk', 256, 1408, 128, 128], 'puan-orta': ['kucuk', 384, 1408, 128, 128], 'cizgi-esit': ['kucuk', 0, 1536, 32, 128], 'balik-klasik': ['kucuk', 32, 1536, 128, 64], 'cizgi-ince-dikey': ['kucuk', 160, 1536, 64, 64], 'kaz-kucuk': ['kucuk', 224, 1536, 64, 64], 'puan-minik': ['kucuk', 288, 1536, 64, 64], 'cizgi-breton': ['kucuk', 352, 1536, 32, 64], 'cizgi-cift-dikey': ['kucuk', 384, 1536, 128, 32], 'cizgi-dikey': ['kucuk', 0, 1664, 128, 32], 'cizgi-gomlek': ['kucuk', 128, 1664, 32, 32], 'kare-potikare': ['kucuk', 160, 1664, 32, 32], 'baski-geometrik': ['orta', 0, 0, 512, 512], 'baski-soyut': ['orta', 512, 0, 512, 512], 'ekose-iskoc': ['orta', 0, 512, 512, 512], 'ekose-klasik': ['orta', 512, 512, 512, 512], 'hayvan-inek': ['orta', 0, 1024, 512, 512], 'hayvan-zebra': ['orta', 512, 1024, 512, 512], 'puan-daginik': ['orta', 0, 1536, 512, 512], 'baski-aztek': ['orta', 512, 1536, 256, 512], 'baski-norvec': ['orta', 768, 1536, 256, 512], 'kamu-dijital': ['orta', 0, 2048, 256, 512], 'kare-baklava': ['orta', 256, 2048, 512, 256], 'orgu': ['orgu-doku', 0, 0, 128, 128], 'pike': ['orgu-doku', 128, 0, 128, 128], 'fitil': ['orgu-doku', 0, 128, 128, 16], 'ribana': ['orgu-doku', 128, 128, 128, 16] };
  const ortak = new Map(), resim = yol => new Promise((ok, no) => { const g = new Image(); g.onload = () => ok(g); g.onerror = () => no(new Error(yol)); g.src = yol; });
  const ortakResim = ad => { let s = ortak.get(ad); if (!s) { ortak.set(ad, s = resim(DIZIN + ad + '.webp')); s.catch(() => ortak.delete(ad)); } return s; };
  const hazir = new Map(), gelen = new Map(), mod = (a, b) => ((a % b) + b) % b;
  // kareyi okur, uzaktan bakış için küçültülmüş kopyalarını hazırlar
  function yukle(ad) {
    const o = T[ad] ? !T[ad].yer && [T[ad].w, T[ad].h || T[ad].w] : DOKU[ad]; if (!o) return null; if (gelen.has(ad)) return gelen.get(ad);
    const k = KARE[ad], s = (k ? ortakResim(k[0]) : resim(DIZIN + ad + '.webp')).then(g => {
      const t = document.createElement('canvas'), W = t.width = k ? k[3] : g.naturalWidth, H = t.height = k ? k[4] : g.naturalHeight, x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(g, k ? -k[1] : 0, k ? -k[2] : 0); const P = x.getImageData(0, 0, W, H).data, A = new Uint8Array(W * H * 3); for (let i = 0; i < W * H; i++) { A[i * 3] = P[i * 4]; A[i * 3 + 1] = P[i * 4 + 1]; A[i * 3 + 2] = P[i * 4 + 2]; }
      const L = [{ W, H, A }]; for (let q = L[0]; q.W > 2 && q.H > 2; q = L[L.length - 1]) { const w = q.W >> 1, h = q.H >> 1, Z = new Uint8Array(w * h * 3), n = q.W * 3; for (let y = 0, k = 0; y < h; y++) for (let i = 0; i < w; i++) for (let c = 0; c < 3; c++) { const p = (2 * y * q.W + 2 * i) * 3 + c; Z[k++] = (q.A[p] + q.A[p + 3] + q.A[p + n] + q.A[p + n + 3] + 2) >> 2; } L.push({ W: w, H: h, A: Z }); }
      const v = { w: o[0], h: o[1], ppc: Math.sqrt(W / o[0] * H / o[1]), L }; hazir.set(ad, v); return v;
    });
    gelen.set(ad, s); s.catch(() => gelen.delete(ad)); return s;
  }
  // katalogdaki küçük örnek: kumaşın kendisi, seçilen renklerle
  async function ornek(ad, renk, px = 96, cm = 9) {
    const t = T[ad], c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'); x.fillStyle = renk[0]; x.fillRect(0, 0, px, px); if (!t) return c;
    if (t.yer) {
      x.fillStyle = renk[1]; const p = px / 100;
      if (t.yer === 'yan') for (const [a, b] of t.b) x.fillRect((30 + a * 9) * p, 0, (b - a) * 9 * p, px);
      else if (t.yer === 'boy') for (const [a, b, i] of t.b) { x.fillStyle = renk[1 + i] || renk[1]; x.fillRect(0, a * px, px, (Math.min(1, b) - a) * px); }
      else if (t.yer === 'en') x.fillRect(px / 2, 0, px / 2, px);
      else if (t.yer === 'gecis') { const g = x.createLinearGradient(0, 0, 0, px); g.addColorStop(.1, renk[0]); g.addColorStop(.9, renk[1]); x.fillStyle = g; x.fillRect(0, 0, px, px); }
      else if (t.yer === 'yazi') { x.font = `800 ${34 * p}px system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ABC', px / 2, px / 2); }
      else { x.beginPath(); x.arc(px * .64, px * .4, 9 * p, 0, 7); x.fill(); }
      return c;
    }
    const s = await yukle(ad), R = renk.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))), q = s.L[Math.max(0, Math.min(s.L.length - 1, Math.round(Math.log2(s.ppc * cm / px))))], I = x.createImageData(px, px);
    for (let y = 0, n = 0; y < px; y++) for (let z = 0; z < px; z++, n += 4) {
      const i = mod(Math.floor(z / px * cm / s.w * q.W), q.W), j = mod(Math.floor(y / px * cm / s.h * q.H), q.H), o = (j * q.W + i) * 3, a = q.A[o] / 255, b = q.A[o + 1] / 255, d = q.A[o + 2] / 255, e = Math.max(0, 1 - a - b - d), r1 = R[1] || R[0], r2 = R[2] || r1, r3 = R[3] || r2;
      for (let g = 0; g < 3; g++) I.data[n + g] = R[0][g] * e + r1[g] * a + r2[g] * b + r3[g] * d; I.data[n + 3] = 255;
    }
    x.putImageData(I, 0, 0); return c;
  }
  return { T, yukle, karo: ad => hazir.get(ad) || null, ornek };
})();
