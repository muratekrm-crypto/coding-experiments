// giysi.js — gerçek ışıklı çekimleri seçilen renk, desen ve kumaşla birleştirir.
// Her model için giysi/<ad>.webp: ışık, parlaklık, siluet ve bölge katmanları; giysi/<ad>.u.webp: kumaş üzerindeki santimetre koordinatı (MODEL[ad].u bir adsa o modelinki kullanılır).
// Takı, gözlük, babet ve çizmeler türüne göre tek dosyadadır: MODEL[ad].pk = [dosya, üst kenar, en, boy].
const Giysi = (() => {
  const DIZIN = 'giysi/', LSB = .03, TUR = 4096 * LSB;
  const DOG = Float32Array.from({ length: 256 }, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4);
  const EKR = Uint8ClampedArray.from({ length: 4097 }, (_, i) => 255 * ((i /= 4096) <= .0031308 ? i * 12.92 : 1.055 * i ** (1 / 2.4) - .055) + .5);
  const KAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2);
  const lin = h => [1, 3, 5].map(i => DOG[parseInt(h.slice(i, i + 2), 16)]), isik = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  const kari = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), sik = (x, a, b) => x < a ? a : x > b ? b : x;
  // ——— dosyalar ———
  const resim = yol => new Promise((ok, no) => { const g = new Image(); g.onload = () => ok(g); g.onerror = () => no(new Error(yol)); g.src = yol; });
  const piksel = (g, k) => { const t = document.createElement('canvas'); t.width = k ? k[2] : g.naturalWidth; t.height = k ? k[3] : g.naturalHeight; const x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(g, 0, k ? -k[1] : 0); const d = x.getImageData(0, 0, t.width, t.height); t.width = t.height = 0; return d; };
  const depo = new Map(), kordepo = new Map(), sinir = (m, n) => { while (m.size > n) m.delete(m.keys().next().value); };
  function yukle(ad) {
    if (depo.has(ad)) { const v = depo.get(ad); depo.delete(ad); depo.set(ad, v); return v; }
    const M = MODEL[ad], v = (async () => {
      const P = piksel(await resim(DIZIN + (M.pk ? M.pk[0] : ad) + '.webp'), M.pk), W = P.width, veri = { ad, M, w: M.w, h: M.h, px: M.px };
      for (const [k2, [x0, y0, w, h]] of Object.entries(M.t)) {
        const n = k2 === 'o' ? 3 : 1, A = new Uint8Array(w * h * n);
        for (let y = 0, o = 0; y < h; y++) for (let i = ((y0 + y) * W + x0) * 4, s = i + w * 4; i < s; i += 4) { A[o++] = P.data[i]; if (n === 3) { A[o++] = P.data[i + 1]; A[o++] = P.data[i + 2]; } }
        veri[k2] = A;
      }
      return veri;
    })();
    depo.set(ad, v); v.catch(() => depo.delete(ad)); sinir(depo, 20); return v;
  }
  // yarım boy kumaş koordinatı, yalnız desen ya da doku boyanacaksa alınır. 12 bitlik iki sayı; hangi turda olduğu pikselin yerinden anlaşılır
  function koordinat(ad) {
    if (kordepo.has(ad)) { const v = kordepo.get(ad); kordepo.delete(ad); kordepo.set(ad, v); return v; }
    const M = MODEL[ad], v = resim(DIZIN + (M.u === 1 ? ad : M.u) + '.u.webp').then(g => {
      const Q = piksel(g), w = Q.width, h = Q.height, U = new Float32Array(w * h), V = new Float32Array(w * h);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const a = Q.data[i * 4], b = Q.data[i * 4 + 1], c = Q.data[i * 4 + 2], X = M.x + (2 * x + 1) / M.px, Z = M.z - (2 * y + 1) / M.px;
        const u = ((a | (c >> 4) << 8) - 2048) * LSB, v2 = ((b | (c & 15) << 8) - 2048) * LSB;
        U[i] = u + Math.round((X - u) / TUR) * TUR; V[i] = v2 + Math.round((Z - v2) / TUR) * TUR;
      }
      return { U, V, uw: w, uh: h };
    });
    kordepo.set(ad, v); v.catch(() => kordepo.delete(ad)); sinir(kordepo, 20); return v;
  }
  // katmanları küçült (alan ortalaması) — küçük kartlarda hızlı ve temiz sonuç
  function kucult(v, b) {
    if (b === 1) return v; v.kucuk ||= {}; if (v.kucuk[b]) return v.kucuk[b];
    const w = Math.floor(v.w / b), h = Math.floor(v.h / b), y = { ad: v.ad, M: v.M, w, h, px: v.px / b }, orta = (A, W, H, n, k) => { const Z = new Uint8Array(w * h * n); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let c = 0; c < n; c++) { let t = 0, s = 0; for (let q = 0; q < k; q++) for (let r = 0; r < k; r++) { const yy = j * k + q, xx = i * k + r; if (yy < H && xx < W) { t += A[(yy * W + xx) * n + c]; s++; } } Z[(j * w + i) * n + c] = s ? t / s + .5 : 0; } return Z; };
    for (const k of ['d', 'a', 'b', 'm', 'i']) if (v[k]) y[k] = orta(v[k], v.w, v.h, 1, b); if (v.o) y.o = orta(v.o, v.w, v.h, 3, b);
    if (v.s) { const [, , sw, sh] = v.M.t.s; if (b === 2) { y.s = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) y.s[j * w + i] = v.s[Math.min(sh - 1, j) * sw + Math.min(sw - 1, i)]; } else y.s = orta(v.s, sw, sh, 1, b / 2); y.sTam = 1; }
    return v.kucuk[b] = y;
  }
  // ——— kumaşın ışığa verdiği karşılık: parlaklık, kıvrım derinliği, doku, ikinci ipliğin rengi ———
  const beyaza = k => c => kari(c, [.9, .9, .88], k), acikKoyu = (a, b, k1, k2) => c => isik(c) > .4 ? kari(c, a, k1) : kari(c, b, k2);
  /* doku: kare adı, guc: dokunun derinliği, ip: ikinci ipliğin rengi, par: parlaklık çarpanı, us: parlaklığın keskinliği, der: kıvrım derinliği, yip: yıkanmış açılma */
  const KUMAS = {
    '': {}, poplin: {}, oxford: { doku: 'ince', guc: .8, ip: beyaza(.35), pay: .35 }, keten: { doku: 'keten', guc: .24, ip: beyaza(.12) }, pike: { doku: 'pike', guc: 1 },
    melanj: { doku: 'melanj', guc: .9, ip: acikKoyu([.05, .05, .055], [.8, .8, .78], .42, .4) }, denim: { doku: 'denim', guc: .5, ip: c => kari(c, [.88, .89, .9], isik(c) < .03 ? .10 : .30), yip: .2 }, yikali: { doku: 'denim', guc: .42, ip: c => kari(c, [.88, .89, .9], isik(c) < .03 ? .16 : .38), yip: .34 },
    orgu: { doku: 'orgu', guc: 1.1 }, ribana: { doku: 'ribana', guc: 1.1 }, fitil: { doku: 'fitil', guc: 1.1, par: .6 }, polar: { doku: 'kabarik', guc: .7, par: .3 }, bukle: { doku: 'kabarik', guc: 1.7, par: .3 }, tuvit: { doku: 'tuvit', guc: 1.1, ip: acikKoyu([.04, .035, .03], [.75, .7, .6], .7, .6) },
    saten: { hedef: .034, der: 1.16 }, kadife: { par: .7, der: 1.5 }, suet: { doku: 'ince', guc: 1, par: .15, der: 1.05 }, deri: { hedef: .06, der: 1.12 }, rugan: { hedef: .2, der: 1.15 }, naylon: { hedef: .05, der: 1.04 },
    payet: { doku: 'payet', guc: 1.5, ip: c => c.map(q => q * .5 + .75), hedef: .06 }, sim: { doku: 'parilti', guc: 1, ip: () => [1.3, 1.28, 1.2] }
  };
  // göğüs yazısı ve nakış: küçük bir tuvale çizilir, giysinin ışığını üstüne alır
  function damga(tur, metin) {
    const t = document.createElement('canvas'), n = 512; t.width = n; t.height = tur === 'nakis' ? n : 256; const x = t.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (tur === 'nakis') { x.lineWidth = 30; x.strokeStyle = '#fff'; x.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; x.moveTo(256, 256); x.quadraticCurveTo(256 + Math.cos(a - .55) * 170, 256 + Math.sin(a - .55) * 170, 256 + Math.cos(a) * 232, 256 + Math.sin(a) * 232); x.quadraticCurveTo(256 + Math.cos(a + .55) * 170, 256 + Math.sin(a + .55) * 170, 256, 256); } x.fill(); }
    else { const s = (metin || 'İSTANBUL').toLocaleUpperCase('tr').split('\n').slice(0, 2); let b = s.length > 1 ? 110 : 170; do { x.font = `800 ${b}px "Helvetica Neue",Arial,system-ui,sans-serif`; b -= 6; } while (Math.max(...s.map(m => x.measureText(m).width)) > 490 && b > 20); s.forEach((m, i) => x.fillText(m, 256, 128 + (i - (s.length - 1) / 2) * (b + 22))); }
    const d = x.getImageData(0, 0, t.width, t.height).data, A = new Uint8Array(t.width * t.height); for (let i = 0; i < A.length; i++) A[i] = d[i * 4 + 3]; return { A, W: t.width, H: t.height };
  }
  const PARLAK = { 'maxi-saten': .3, 'maxi-dar': .5, 'mini-balon': .5, 'askili-ince': .45 }; // kıvrımı az, düz yüzeylerde saten plastik gibi durmasın
  /* boya: seçim → tuval. s = {r, r2, r3, r4 (desen renkleri), rb (yaka/kol/bant rengi), d (desen), k (kumaş), yazi, olcek (desen boyu)}; kor: koordinat() sonucu */
  function boya(v0, s, enUzun, kor) {
    const M = v0.M, tam = Math.max(v0.w, v0.h), b = enUzun < tam * .3 ? 4 : enUzun < tam * .62 ? 2 : 1, v = kucult(v0, b), T = s.d && Desen.T[s.d], buyut = b === 1 && T && !M.sab && enUzun > tam * 1.25 ? 2 : 1;
    const { w, h } = v, W = w * buyut, H = h * buyut, t = document.createElement('canvas'); t.width = W; t.height = H; const x = t.getContext('2d'), I = x.createImageData(W, H), O = I.data;
    const K = KUMAS[s.k] || KUMAS[''], foto = M.f, ust = foto ? 2.4 : 1.5, sust = foto ? 1 : .6, ana = lin(s.r || M.r || '#8a8a8a'), des = T ? (s.des || T.r).concat(T.r).slice(0, 3) : [], renk = [ana, ...[s.r2, s.r3, s.r4].map((r, i) => lin(r || des[i] || des[0] || s.r || '#ffffff'))], ip = K.ip ? K.ip(ana) : null;
    // her renk için ışık eğrisi: koyu renkte kıvrım derinleşir, fotoğrafta kaynak renge göre düzeltilir
    const egri = c => {
      const Y = isik(c), L = new Float32Array(256), der = K.der || 1; let p;
      if (foto) {
        const r = Math.log((Y + .01) / ((M.y || .2) + .01)), g = r > 0 ? Math.max(.34, 1 / (1 + .42 * r)) : Math.min(1.3, 1 - .1 * r);
        for (let i = 0; i < 256; i++) { let D = KAR[i] * ust; if (M.met) L[i] = Math.min(D, 1.25); else { D = Math.max(D, 1e-4) ** (g * der); if (D > 1) D = 1 + (D - 1) * (Y > .35 ? .45 : .8); L[i] = D * (Y > .6 ? .9 : 1); } }
        p = M.met ? 0 : (Y > .5 ? .55 : .9) * (K.par ?? 1);
      } else { for (let i = 0; i < 256; i++) L[i] = (KAR[i] * ust) ** der; p = (.5 + 1.6 * (1 - Math.min(1, Y * 4))) * (K.par ?? 1); parlak(L, Y); }
      return { L, p, c };
    };
    const parlak = (L, Y) => { const t = sik((Y - .25) / .4, 0, 1); for (let i = 0; i < 256; i++) { const a = L[i] * 1.12; let q = L[i] ** .8 * 1.14; if (q > .8) q = .8 + .2 * (1 - Math.exp((.8 - q) / .2)); L[i] = a + (q - a) * t; } };
    const pk = foto ? 1 : K.hedef ? sik(K.hedef / (M.p || .02), .3, 3.2) * (PARLAK[v0.ad] || 1) : Math.min(1, .018 / (M.p || .018)), pb = foto ? 0 : (M.pb || 0) * (K.hedef ? .75 : .5);
    const E = renk.map(egri), EI = ip && egri(ip), rb = s.rb ? lin(s.rb) : null, EB = egri(rb || (T ? ana : ana.map(q => q * .9)));
    const ka = T && !T.yer && Desen.karo(s.d), dk = K.doku && Desen.karo(K.doku), olc = s.olcek || 1, px = v.px * buyut;
    const yer = T && T.yer, dam = yer === 'yazi' || yer === 'nakis' ? damga(yer, s.yazi) : null, boy = v0.h / v0.px, xM = M.x ?? -v0.w / v0.px / 2, kenar = yer === 'yan' ? yanlar(v) : null;
    const sw = v.sTam ? w : v.s ? M.t.s[2] : 0, sh = v.sTam ? h : v.s ? M.t.s[3] : 0, so = v.sTam ? 1 : 2;
    const ince = (b > 1 ? .55 : .12) + Math.log2(Math.max(1, Math.max(W, H) / enUzun)); // küçük resimde sık desen hareli görünmesin diye karenin daha yumuşak boyu okunur
    const sev = (k, f) => { const q = Math.log2(Math.max(1e-6, f * k.ppc)); return k.L[sik(Math.round(q + ince), 0, k.L.length - 1)]; };
    const oku = (S, k, u, vv, c) => { // karede yumuşak örnekleme
      let a = u / k.w, e = vv / k.h; a = (a - Math.floor(a)) * S.W - .5; e = (e - Math.floor(e)) * S.H - .5; const i = Math.floor(a), j = Math.floor(e), f = a - i, g = e - j, i0 = i < 0 ? S.W - 1 : i, i1 = i + 1 >= S.W ? 0 : i + 1, j0 = (j < 0 ? S.H - 1 : j) * S.W, j1 = (j + 1 >= S.H ? 0 : j + 1) * S.W, A = S.A, p = (j0 + i0) * 3 + c, q = (j0 + i1) * 3 + c, r = (j1 + i0) * 3 + c, t2 = (j1 + i1) * 3 + c;
      return ((A[p] * (1 - f) + A[q] * f) * (1 - g) + (A[r] * (1 - f) + A[t2] * f) * g) / 255;
    };
    const uv = !!kor, us = uv ? kor.uw / w : 1, coz = 1 / px; let u = 0, vv = 0, fp = coz; // fp: bir pikselin kumaşta kapladığı yer (cm)
    const us_ = K.us || 1, SUS = us_ === 1 ? null : Float32Array.from({ length: 1025 }, (_, i) => (i / 1024) ** us_ * 1.35);
    const nokta = (X, Y) => { // tuval pikselinin kumaştaki yeri
      if (!uv) { u = (X + .5) * coz + xM; vv = -(Y + .5) * coz; fp = coz; return; }
      const a = (X + .5) / buyut * us - .5, e = (Y + .5) / buyut * us - .5, i = sik(Math.floor(a), 0, kor.uw - 2), j = sik(Math.floor(e), 0, kor.uh - 2), f = sik(a - i, 0, 1), g = sik(e - j, 0, 1), o = j * kor.uw + i, U = kor.U, V = kor.V, u0 = U[o], u1 = U[o + 1], u2 = U[o + kor.uw], u3 = U[o + kor.uw + 1], v0_ = V[o], v1 = V[o + 1], v2 = V[o + kor.uw], v3 = V[o + kor.uw + 1];
      const gx = Math.hypot(u1 - u0, v1 - v0_), gy = Math.hypot(u2 - u0, v2 - v0_), ad = 2 / v0.px * 3.2;
      if (gx < ad && gy < ad && Math.hypot(u3 - u0, v3 - v0_) < ad * 1.4) { u = (u0 * (1 - f) + u1 * f) * (1 - g) + (u2 * (1 - f) + u3 * f) * g; vv = (v0_ * (1 - f) + v1 * f) * (1 - g) + (v2 * (1 - f) + v3 * f) * g; fp = Math.max(gx, gy) * us / buyut; }
      else { const q = (g > .5 ? j + 1 : j) * kor.uw + (f > .5 ? i + 1 : i); u = U[q]; vv = V[q]; fp = coz * 1.4; }
    };
    const yari = buyut === 2, al2 = (A, X, Y) => { if (!yari) return A[Y * w + X]; const a = (X + .5) / 2 - .5, e = (Y + .5) / 2 - .5, i = Math.max(0, Math.floor(a)), j = Math.max(0, Math.floor(e)), f = a - i < 0 ? 0 : a - i, g = e - j < 0 ? 0 : e - j, I2 = Math.min(w - 1, i + 1), J2 = Math.min(h - 1, j + 1); return (A[j * w + i] * (1 - f) + A[j * w + I2] * f) * (1 - g) + (A[J2 * w + i] * (1 - f) + A[J2 * w + I2] * f) * g; };
    const sParla = (X, Y) => { const a = (X + .5) / buyut / so - .5, e = (Y + .5) / buyut / so - .5, i = Math.max(0, Math.floor(a)), j = Math.max(0, Math.floor(e)), f = Math.max(0, a - i), g = Math.max(0, e - j), I2 = Math.min(sw - 1, i + 1), J2 = Math.min(sh - 1, j + 1), A = v.s, i0 = Math.min(sw - 1, i), j0 = Math.min(sh - 1, j) * sw; return KAR[((A[j0 + i0] * (1 - f) + A[j0 + I2] * f) * (1 - g) + (A[J2 * sw + i0] * (1 - f) + A[J2 * sw + I2] * f) * g) | 0] * sust; };
    for (let Y = 0, n = 0; Y < H; Y++) for (let X = 0; X < W; X++, n += 4) {
      const alfa = al2(v.a, X, Y); if (alfa < 2) continue; let r = 0, g = 0, bb = 0;
      const sab = v.m ? al2(v.m, X, Y) / 255 : M.sab ? 1 : 0, bp = v.b ? al2(v.b, X, Y) / 255 : 0;
      if (sab < .996) {
        const di = al2(v.d, X, Y) | 0; let S = v.s ? sParla(X, Y) : 0; if (!foto) S = S > pb ? (S - pb) * pk : 0; if (SUS) S = SUS[Math.min(1024, S * 1024 | 0)]; let w1 = 0, w2 = 0, w3 = 0, z = 1, ik = 0;
        if (ka || dk || dam) nokta(X, Y);
        if (ka) { const q = sev(ka, fp / olc), uu = u / olc, v3 = -vv / olc; w1 = oku(q, ka, uu, v3, 0); w2 = oku(q, ka, uu, v3, 1); w3 = oku(q, ka, uu, v3, 2); const t3 = w1 + w2 + w3; if (t3 > 1) { w1 /= t3; w2 /= t3; w3 /= t3; } }
        else if (yer) {
          const zt = (Y + .5) / H, xc = (X + .5) * coz + xM;
          if (yer === 'boy') { const k = zt + (KAR[di] * ust - .75) * .006; for (const [a, c, i] of T.b) if (k >= a && k < c) i ? w2 = 1 : w1 = 1; }
          else if (yer === 'en') w1 = sik(xc * px + .5, 0, 1); else if (yer === 'gecis') { const k = sik((zt - .12) / .76, 0, 1); w1 = k * k * (3 - 2 * k); }
          else if (yer === 'yan') { const q = kenar[Math.floor(Y / buyut)], e = q && Math.min((X + .5) / buyut - q[0], q[1] - (X + .5) / buyut) / v.px; if (q) for (const [a, c] of T.b) { const f = Math.min(e - a, c - e) * v.px * buyut + .5; if (f > 0) w1 = Math.max(w1, Math.min(1, f)); } }
          else if (dam) { const [cx, cz, en] = yer === 'yazi' ? [0, M.gogus ?? boy * .3, Math.min(30, v0.w / v0.px * .42)] : [M.nx ?? 8.5, (M.gogus ?? boy * .3) - 2, 3.4], by = en * dam.H / dam.W, dz = (KAR[di] * ust - .75) * .5, p = ((xc - cx) / en + .5) * dam.W, q = (((Y + .5) * coz - cz + dz) / by + .5) * dam.H; if (p >= 0 && q >= 0 && p < dam.W && q < dam.H) w1 = dam.A[(q | 0) * dam.W + (p | 0)] / 255; }
        }
        if (dk) { const q = sev(dk, fp), a = oku(q, dk, u, -vv, 0); z = Math.max(.1, 1 + (a * 2 - 1) * K.guc); if (EI) ik = K.pay ?? oku(q, dk, u, -vv, 1); if (K.yip) { const y = KAR[di] * ust; ik = sik(ik * .75 + K.yip * sik((y - .62) * 1.9, 0, .62), 0, 1); } }
        const w0 = 1 - w1 - w2 - w3, A = E[0], ek = (e, k) => { const L = e.L[di] * k * z; r += L * e.c[0]; g += L * e.c[1]; bb += L * e.c[2]; const p = S * e.p * k; r += p; g += p; bb += p; if (foto && M.met) { const f = Math.max(0, KAR[di] * ust - 1.05) * .42 * k; r += f; g += f; bb += f; } }, ka2 = 1 - bp;
        if (ik > 0 && w0 > 0) { ek(A, w0 * (1 - ik) * ka2); ek(EI, w0 * ik * ka2); } else if (w0 > 0) ek(A, w0 * ka2); if (w1 > .002) ek(E[1], w1 * ka2); if (w2 > .002) ek(E[2], w2 * ka2); if (w3 > .002) ek(E[3], w3 * ka2); if (bp > .002) ek(EB, bp);
      }
      if (sab > .004) { const X2 = yari ? X >> 1 : X, Y2 = yari ? Y >> 1 : Y, o = (Y2 * w + X2) * 3, k = 1 - sab; r = r * k + DOG[v.o[o]] * sab; g = g * k + DOG[v.o[o + 1]] * sab; bb = bb * k + DOG[v.o[o + 2]] * sab; }
      O[n] = EKR[r >= 1 ? 4096 : r * 4096 | 0]; O[n + 1] = EKR[g >= 1 ? 4096 : g * 4096 | 0]; O[n + 2] = EKR[bb >= 1 ? 4096 : bb * 4096 | 0]; O[n + 3] = alfa;
    }
    x.putImageData(I, 0, 0); return t;
  }
  // yan şerit için her satırın dış kenarı; kol bittiğinde durur
  function yanlar(v) {
    const { w, h, a, px } = v, L = [], R = []; for (let y = 0; y < h; y++) { let i = 0, j = w - 1; while (i < w && a[y * w + i] < 128) i++; while (j > i && a[y * w + j] < 128) j--; L.push(i < w ? i : NaN); R.push(i < w ? j + 1 : NaN); }
    const yum = (A, yon) => { const Z = Array(h).fill(NaN), n = Math.max(1, Math.round(px * 1.2)); let bas = Math.max(0, A.findIndex(q => !isNaN(q))), son = h; for (let y = bas + Math.round(8 * px); y < h; y++) if ((A[y] - A[y - 2]) * yon > 3 * px) { son = y - 2; break; } for (let y = bas; y < son; y++) { let t = 0, s = 0; for (let k = -n; k <= n; k++) { const q = A[y + k]; if (y + k >= bas && y + k < son && !isNaN(q)) { t += q; s++; } } Z[y] = t / s; } return Z; };
    const l = yum(L, 1), r = yum(R, -1); return l.map((q, i) => isNaN(q) && isNaN(r[i]) ? null : [isNaN(q) ? 1e9 : q, isNaN(r[i]) ? -1e9 : r[i]]);
  }
  // ——— sıra ve önbellek: aynı seçim bir kez boyanır; uzun işler ekranı dondurmasın diye tek tek yapılır ———
  const biten = new Map(), bekleyen = new Map(), isler = []; let calisiyor = false, alan = 0; // alan: bellekte tutulan toplam piksel
  const ANAHTAR = ['r', 'r2', 'r3', 'r4', 'rb', 'd', 'k', 'yazi', 'olcek'], anahtar = (ad, s, en) => ad + '|' + ANAHTAR.map(k => s[k] || '').join('|') + '|' + en;
  const boylar = [96, 180, 340, 620, 1000, 1500], boySec = n => boylar.find(b => b >= n) || 1500;
  async function tuket() { if (calisiyor) return; calisiyor = true; while (isler.length) { isler.sort((a, b) => a.on - b.on); const i = isler.shift(); try { const D = Desen.T[i.s.d], doku = KUMAS[i.s.k]?.doku, [v, kor] = await Promise.all([yukle(i.ad), MODEL[i.ad].u && (doku || D && !D.yer) && koordinat(i.ad), D && Desen.yukle(i.s.d), doku && Desen.yukle(doku)]), t = boya(v, i.s, i.en, kor); biten.set(i.k, t); alan += t.width * t.height; for (const [e, r] of biten) { if (alan < 22e6 || e === i.k) break; biten.delete(e); alan -= r.width * r.height; } i.ok(t); } catch (e) { i.no(e); } bekleyen.delete(i.k); await new Promise(r => setTimeout(r)); } calisiyor = false; }
  function al(ad, s, px = 620, on = 1) { const en = boySec(px), k = anahtar(ad, s, en); if (biten.has(k)) { const t = biten.get(k); biten.delete(k); biten.set(k, t); return Promise.resolve(t); } if (bekleyen.has(k)) return bekleyen.get(k); const z = new Promise((ok, no) => isler.push({ ad, s: { ...s }, en, k, ok, no, on })); bekleyen.set(k, z); tuket(); return z; }
  const varsa = (ad, s, px = 620) => biten.get(anahtar(ad, s, boySec(px)));
  return { yukle, boya, al, varsa, KUMAS, lin, isik };
})();
