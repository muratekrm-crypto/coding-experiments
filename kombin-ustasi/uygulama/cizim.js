'use strict';
/* Kıyafet çizimleri.
   Giysiler tek bir beden ölçüsüyle çizilir (200×490, ortası x=100). Aynı çizim
   hem mankende üst üste biner hem de dolap karosunda tek başına durur.
   Dışarıya: Cizim.karo(parca), Cizim.manken(parcalar), Cizim.saat(parca), Cizim.fon(parcalar) */
const Cizim = (() => {
  /* ---------- renk ---------- */
  const hexMi = s => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const kar = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const koyu = (h, t) => kar(h, '#000000', t), acik = (h, t) => kar(h, '#ffffff', t);
  const dog = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const isik = h => { const [r, g, b] = rgb(h).map(dog); return .2126 * r + .7152 * g + .0722 * b; };
  const lab = h => {
    const [r, g, b] = rgb(h).map(dog);
    const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
    return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .026 * l + .7828 * m - .8087 * s];
  };
  const uzak = (a, b) => { const x = lab(a), y = lab(b); return Math.hypot((x[0] - y[0]) * 1.1, x[1] - y[1], x[2] - y[2]); };
  const METAL = { 'altın': '#d8b04c', 'gümüş': '#c9ccd0', 'çelik': '#c9ccd0', 'rose': '#d9a08b', 'siyah': '#2b2b2d', 'bronz': '#a9793f', 'titanyum': '#8f9296' };
  const metal = (ad, yedek = '#c9ccd0') => { const k = Object.keys(METAL).find(m => String(ad || '').toLocaleLowerCase('tr').includes(m)); return k ? METAL[k] : yedek; };

  /* ---------- yol yardımcıları ---------- */
  /* Sol yarıyı yukarıdan aşağıya ver, sağ yarıyı ayna olarak ekler. [x,y] çizgi, 4 sayı ikinci, 6 sayı üçüncü derece eğri. */
  const sim = n => {
    const u = p => p.slice(-2), a = x => 200 - x;
    let d = 'M' + n[0];
    for (let i = 1; i < n.length; i++) d += ['', '', 'L', '', 'Q', '', 'C'][n[i].length] + n[i];
    const s = u(n[n.length - 1]); d += 'L' + [a(s[0]), s[1]];
    for (let i = n.length - 1; i > 0; i--) {
      const p = n[i], h = u(n[i - 1]), k = [];
      for (let j = p.length - 4; j >= 0; j -= 2) k.push(a(p[j]), p[j + 1]);
      d += ['', '', 'L', '', 'Q', '', 'C'][p.length] + [...k, a(h[0]), h[1]];
    }
    return d + 'Z';
  };
  const AYNA = 'transform="matrix(-1 0 0 1 200 0)"';
  const cift = s => s + `<g ${AYNA}>${s}</g>`;
  const cz = (d, k, w = 1, ek = '') => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${w}" ${ek.includes('linecap') ? '' : 'stroke-linecap="round" '}${ek}/>`;
  const dugme = (x, y, r, k = 1.5) => `<circle cx="${x}" cy="${y}" r="${k}" fill="${r.k}"/>`;

  /* ---------- kumaş ve desen ---------- */
  let sira = 0;
  const kucuk = s => String(s || '').toLocaleLowerCase('tr');
  function hazirla(p) {
    const a = hexMi(p.hex) ? p.hex : '#b9b2a8', l = isik(a);
    const b = hexMi(p.hex2) ? p.hex2 : (l > .4 ? koyu(a, .55) : acik(a, .6));
    const k = l < .06 ? acik(a, .36) : koyu(a, l > .55 ? .5 : .48);
    const ds = kucuk(p.desen), km = kucuk(p.kumas) + ' ' + kucuk(p.ad), kl = kucuk(p.kalip) + ' ' + kucuk(p.ad);
    const r = { a, b, k, g: koyu(a, l < .06 ? .35 : .2), s: p.sekil, kl, km, ds, yaz: /yaz/.test(kucuk(p.mevsim)), u: 'cz' + (++sira), dikis: /denim|kot/.test(km) ? '#cf9a4a' : k, desenli: '' };
    r.gen = /oversize|bol|salaş|geniş|rahat/.test(kl) ? 1.09 : /dar|slim|fit|oturan|vücuda/.test(kl) ? .95 : 1;
    const dikey = /gomlek|pantolon|takim|blazer|kaban|etek|yelek|bluz/.test(p.sekil || '');
    const K = (w, h, ic, tr = '') => `<pattern id="${r.u}" patternUnits="userSpaceOnUse" width="${w}" height="${h}" ${tr}>${ic}</pattern>`;
    if (/çizgi/.test(ds)) r.desenli = dikey ? K(7, 7, `<rect width="1.6" height="7" fill="${b}"/>`) : K(10, 11, `<rect width="10" height="4" fill="${b}"/>`);
    else if (/kare|ekose|pötikare|oduncu/.test(ds)) r.desenli = K(18, 18, `<rect width="8" height="18" fill="${b}" opacity=".5"/><rect width="18" height="8" fill="${b}" opacity=".5"/><path d="M13 0V18M0 13H18" stroke="${b}" stroke-width=".9" opacity=".8"/>`);
    else if (/kazayağı|balıksırtı|tüvit|prens/.test(ds + km)) r.desenli = K(6, 6, `<path d="M0 0L3 3L0 6M6 0L3 3" stroke="${b}" stroke-width=".9" fill="none" opacity=".6"/>`);
    else if (/puantiye|puanlı|nokta/.test(ds)) r.desenli = K(12, 12, `<circle cx="3" cy="3" r="1.9" fill="${b}"/><circle cx="9" cy="9" r="1.9" fill="${b}"/>`);
    else if (/çiçek|floral/.test(ds)) r.desenli = K(26, 26, [[7, 7], [20, 19]].map(([x, y]) => [0, 72, 144, 216, 288].map(t => `<circle cx="${(x + 3 * Math.cos(t * Math.PI / 180)).toFixed(1)}" cy="${(y + 3 * Math.sin(t * Math.PI / 180)).toFixed(1)}" r="2.1" fill="${b}"/>`).join('') + `<circle cx="${x}" cy="${y}" r="1.2" fill="${a}"/>`).join(''));
    else if (/leopar|hayvan|zebra|yılan/.test(ds)) r.desenli = K(16, 15, `<g fill="none" stroke="${b}" stroke-width="2" stroke-linecap="round"><path d="M3 4q2-3 4 0M8 6q0 2-3 2M12 11q3-2 3 1M10 13q1 2 4 1M1 12q2 2 3 0"/></g>`);
    else if (/kamuflaj/.test(ds)) r.desenli = K(34, 30, `<path d="M0 6q8-8 14 0t12-2q4 8-6 9T0 14ZM18 20q8-6 14 2-4 8-12 5Z" fill="${b}"/><path d="M4 20q6-4 9 2t-6 6ZM24 2q8 0 8 6-6 3-9-1Z" fill="${koyu(a, .55)}"/>`);
    else if (/fitilli/.test(km)) r.desenli = K(4, 4, `<rect width="1.1" height="4" fill="${r.g}"/>`);
    else if (/saç örgü|örgülü/.test(km + ds)) r.desenli = K(16, 14, `<path d="M4 0q6 3.500 0 7t0 7M9 0q-6 3.500 0 7t0 7" stroke="${r.k}" stroke-width=".9" fill="none" opacity=".7"/>`);
    r.parlak = /saten|ipek|rugan|deri\b|payet|metalik|parlak|kadife/.test(km + ' ' + ds) && !/kemer/.test(p.sekil || '');
    r.baski = /baskı|grafik|logo|yazı/.test(ds);
    return r;
  }
  /* Bir parça: zemin + desen + ışık-gölge */
  const yuz = (d, r, o = {}) => {
    const f = o.f || r.a;
    return `<path d="${d}" fill="${f}" stroke="${o.k || r.k}" stroke-width="${o.w || 1.2}" stroke-linejoin="round"/>`
      + (r.desenli && !o.duz ? `<path d="${d}" fill="url(#${r.u})"/>` : '')
      + (o.mat ? '' : `<path d="${d}" fill="url(#cz-golge)"/>`)
      + (r.parlak && !o.duz ? `<path d="${d}" fill="url(#cz-parlak)"/>` : '');
  };
  const TANIM = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="cz-golge"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
    <linearGradient id="cz-parlak" x1="0" y1="0" x2="1" y2=".55"><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".34" stop-color="#fff" stop-opacity=".34"/><stop offset=".46" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#fff" stop-opacity=".16"/><stop offset=".9" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="cz-bel"><path d="M-100,-20H300V500H-100Z M57,199H143V500H57Z" clip-rule="evenodd"/></clipPath>
  </defs></svg>`;

  /* ---------- kollar ---------- */
  const KISA = 'M65,73C53,80 45,99 40,121L62,129C64,119 67,108 68,98Z';
  const UZUN = 'M65,73C52,82 45,110 41,150C38,182 35,206 33,227L48,231C54,202 63,160 67,118C68,104 67,88 65,73Z';
  const KALIN = 'M63,73C48,82 41,112 37,150C34,182 31,204 30,225L48,230C55,200 63,160 67,118C68,104 66,88 63,73Z';
  const PALTO = 'M59,72C44,83 37,114 33,152C30,186 28,210 27,232L48,237C55,206 62,160 64,122C65,104 63,88 59,72Z';
  /* Üstte uzun kollu bir şey varsa kısa ve kabarık kollar çizilmez, yoksa altından taşar */
  const kol = (d, r, ek = '') => r.ortulu && d !== UZUN && d !== KALIN && d !== PALTO ? '' : cift(yuz(d, r) + ek);
  const lastik = (d, r, w) => cz(d, r.k, w, 'stroke-dasharray=".9 2" stroke-linecap="butt" opacity=".55"');
  const ense = (r, d = 'M86,65Q100,59 114,65Q110,78 100,79Q90,78 86,65Z') => `<path d="${d}" fill="${r.g}" stroke="${r.k}" stroke-width="1"/>`;

  /* ---------- üstler ---------- */
  const govde = (alt = 216, yak = 79) => sim([[100, yak], [90, yak - 1, 86, 65], [65, 73], [68, 95, 67, 118], [65, (118 + alt) / 2, 66, alt - 3], [83, alt, 100, alt]]);
  const baski = r => r.baski ? `<rect x="85" y="104" width="30" height="34" rx="2" fill="${r.b}"/><path d="M89 130l7-12 5 7 4-5 6 10z" fill="${r.a}"/><circle cx="107" cy="112" r="3" fill="${r.a}"/>` : '';
  const yakaRib = r => cz('M84,66Q88,82 100,83Q112,82 116,66', r.k, 1, 'opacity=".7"');
  const tisort = (r, alt) => ({ on: kol(KISA, r, cz('M41,117L63,125', r.k, .8, 'stroke-dasharray="2 2" opacity=".7"')) + ense(r) + yuz(govde(alt), r) + yakaRib(r) + baski(r) + (alt ? '' : cz('M67,211Q100,215 133,211', r.k, .8, 'stroke-dasharray="2 2" opacity=".6"')) });
  const gomlekYaka = r => cift(yuz('M86,62L100,80L90,95L79,71Z', r, { mat: 1 }));
  const kisaKol = r => /kısa kol/.test(r.kl) || (r.yaz && !/uzun kol/.test(r.kl));
  const gomlekKol = r => /kısa kol/.test(r.kl) ? kol(KISA, r, cz('M41,117L63,125', r.k, .8)) : kol(UZUN, r, yuz('M34.500,214L50.500,218L48,233L32.500,229Z', r, { mat: 1 }));
  const gomlek = r => ({
    on: gomlekKol(r) + `<path d="M86,62Q100,55 114,62L100,81Z" fill="${r.g}" stroke="${r.k}"/>`
      + yuz(sim([[100, 80], [86, 63], [64, 73], [68, 95, 67, 118], [65, 165, 64, 212], [66, 227, 82, 225], [92, 224, 100, 219]]), r)
      + cz('M103.500,84V219', r.k, .9) + [98, 121, 144, 167, 190].map(y => dugme(100, y, r)).join('') + cz('M110,112h15v13l-7.500,5l-7.500,-5z', r.k, .9),
    yaka: gomlekYaka(r)
  });
  /* Tişörtün üstüne önü açık giyilen gömlek */
  const gomlekAcik = r => ({
    arka: sirt(r, 220, 62),
    on: gomlekKol(r) + onPanel(r, 'M86,63L64,73C67,95 66,108 66,118C64,160 63,190 62,212C62,225 74,228 88,223C91,180 92,140 91,118C90,98 89,80 86,63Z')
      + cift(yuz('M86,61L90,86L80,92L73,72Z', r, { mat: 1 }) + cz('M88,92C89,120 89,170 86,222', r.k, .8, 'opacity=".7"')) + [112, 136, 160, 184].map(y => dugme(111, y, r)).join('')
  });
  const polo = r => ({
    on: kol(KISA, r, lastik('M41,118L62.500,126', r, 5)) + `<path d="M86,63Q100,56 114,63L100,80Z" fill="${r.g}" stroke="${r.k}"/>` + yuz(sim([[100, 82], [87, 64], [65, 73], [68, 95, 67, 118], [65, 165, 66, 213], [83, 216, 100, 216]]), r)
      + cz('M96.500,82V116H103.500V82', r.k, .9) + dugme(100, 93, r) + dugme(100, 106, r),
    yaka: cift(yuz('M86,62L100,81L91,90L79,71Z', r, { mat: 1 }))
  });
  const bluz = r => ({
    on: (/kolsuz/.test(r.kl) ? '' : kisaKol(r) ? kol(KISA, r) : kol('M65,72C50,82 42,112 36,150C30,186 27,204 33,221L47,225C57,205 64,160 67,118C68,104 67,88 65,72Z', r, yuz('M33,219L47,223L46,232L32,228Z', r, { mat: 1 }))) + `<path d="M85,64Q100,57 115,64L100,106Z" fill="${r.g}" stroke="${r.k}"/>`
      + yuz(sim([[100, 106], [92, 86, 85, 64], [65, 72], [69, 95, 67, 118], [71, 165, 63, 216], [82, 223, 100, 221]]), r) + cz('M90,112Q86,160 88,214M112,116Q116,160 111,216', r.k, .8, 'opacity=".5"')
  });
  const askili = (r, alt = 217) => ({
    on: cift(`<path d="M80,96L77,67L80,66.500L84,95Z" fill="${r.a}" stroke="${r.k}" stroke-width=".9"/>`)
      + yuz(sim([[100, 106], [88, 103, 82, 93], [77, 104, 69, 112], [69, 160, 65, alt - 3], [83, alt, 100, alt]]), r) + cz('M88,112Q86,160 86,210', r.k, .8, 'opacity=".45"')
  });
  const atlet = r => ({ on: ense(r, 'M84,66Q100,62 116,66Q112,92 100,94Q88,92 84,66Z') + yuz(sim([[100, 95], [87, 93, 84, 66], [75, 69], [75, 98, 67, 118], [65, 165, 66, 213], [83, 216, 100, 216]]), r) });
  const tunik = r => ({ on: kol(UZUN, r) + ense(r) + yuz(sim([[100, 79], [90, 78, 86, 65], [65, 73], [68, 95, 67, 118], [68, 180, 60, 286], [80, 291, 100, 291]]), r) + yakaRib(r) + cift(cz('M62,262L63,288', r.k)) });

  /* ---------- orta kat ---------- */
  const kazakGovde = r => yuz(sim([[100, 80], [89, 79, 85, 64], [63, 73], [67, 95, 66, 118], [62, 165, 63, 212], [66, 222], [83, 225, 100, 225]]), r);
  const kazak = (r, ek = '') => ({
    kapali: 1,
    on: kol(KALIN, r, lastik('M31.500,221L49,226', r, 8)) + ense(r, 'M85,64Q100,58 115,64Q111,79 100,80Q89,79 85,64Z') + kazakGovde(r) + lastik('M66,219Q100,223 134,219', r, 7) + lastik('M83.500,66Q88,83 100,84Q112,83 116.500,66', r, 5) + baski(r) + ek
  });
  const balikci = r => ({ ...kazak(r), on: kol(KALIN, r, lastik('M31.500,221L49,226', r, 7)) + kazakGovde(r) + lastik('M66,219Q100,223 134,219', r, 6) + yuz('M84,68L87,48Q100,43 113,48L116,68Q100,80 84,68Z', r) + cz('M86,58Q100,65 114,58', r.k, .9), bogaz: 1 });
  const sweat = r => kazak(r, cz('M95,84L100,92L105,84', r.k, .9));
  const hoodie = r => ({
    kapali: 1, bogaz: 1,
    arka: `<path d="M77,72C71,46 84,34 100,34C116,34 129,46 123,72Q100,86 77,72Z" fill="${r.g}" stroke="${r.k}" stroke-width="1.2"/>`,
    arkaM: `<path d="M74,74C68,58 82,51 100,51C118,51 132,58 126,74Q100,88 74,74Z" fill="${r.g}" stroke="${r.k}" stroke-width="1.2"/>`,
    on: kol(KALIN, r, lastik('M31.500,221L49,226', r, 8)) + kazakGovde(r) + lastik('M66,219Q100,223 134,219', r, 7) + baski(r) + yuz('M81,174L119,174L128,198L126,213L74,213L72,198Z', r, { mat: 1 })
      + cift(yuz('M84,60C74,64 76,76 100,94L100,82C92,78 88,70 84,60Z', r)) + cift(cz('M94,88Q92,104 93.500,116', r.b, 1.8))
  });
  const suveter = r => ({ kapali: 1, on: yuz(sim([[100, 116], [91, 94, 85, 64], [72, 69], [77, 96, 66, 120], [62, 165, 63, 212], [66, 222], [83, 225, 100, 225]]), r) + cift(lastik('M86,66Q92,94 100,113', r, 5) + lastik('M73,71Q78,97 67,119', r, 4)) + lastik('M66,219Q100,223 134,219', r, 7) });
  const onPanel = (r, d) => cift(yuz(d, r));
  const sirt = (r, alt, g = 60) => `<path d="${sim([[100, 60], [92, 59, 85, 63], [g + 2, 73], [g + 6, 95, g + 5, 120], [g + 2, (120 + alt) / 2, g, alt], [80, alt + 3, 100, alt + 3]])}" fill="${koyu(r.a, isik(r.a) < .06 ? .3 : .42)}" stroke="${r.k}" stroke-width="1"/>`;
  const hirka = r => ({
    arka: sirt(r, 220, 62),
    on: kol(KALIN, r, lastik('M31.500,221L49,226', r, 7)) + onPanel(r, 'M85,63L63,73C67,95 66,108 66,118C63,160 62,190 62,223L89,226C91,180 91,140 90,118C89,98 88,80 85,63Z')
      + cift(lastik('M86,66C89,82 90,98 90,118C91,140 91,180 88.500,226', r, 5) + lastik('M63,219L88,222', r, 6)) + [130, 152, 174, 196].map(y => dugme(111, y, r, 1.7)).join('')
  });
  const yelek = r => ({ on: cift(yuz('M86,63L74,69C77,92 72,108 67,120C67,155 67,180 67,206L88,223L101,211L101,120C97,100 91,80 86,63Z', r)) + cz('M100,122V211', r.k) + [128, 146, 164, 182, 200].map(y => dugme(104, y, r)).join('') + cift(cz('M73,180l13,2', r.k, 1.4)) });
  const blazer = r => ({
    arka: sirt(r, 232, 63),
    on: cift(yuz(KALIN.replaceAll('225', '229').replaceAll('230', '234'), r, {}) + dugme(47, 214, r, 1) + dugme(46.500, 219, r, 1) + dugme(46, 224, r, 1))
      + `<g ${AYNA}>${blazerOn(r)}</g>${blazerOn(r)}` + dugme(100, 162, r, 2) + cz('M112,120l14,-2', r.k, 2)
  });
  const blazerOn = r => yuz('M86,62L63,73C67,92 66,106 66,120C69,150 67,180 62,238Q80,243 93,239C99,222 102,186 102,161C99,130 92,94 86,62Z', r)
    + yuz('M86,62L77,85L86,89L82,98L101.500,160C99,128 92,92 86,62Z', r, { f: acik(r.a, .07), mat: 1 }) + cz('M86,89L91.500,81', r.k, 1) + yuz('M70,196l17,2l-.6,6.500l-17,-2z', r, { mat: 1, w: .9 });

  /* ---------- dış giyim ---------- */
  const uzunYaka = r => cift(yuz('M84,61L72,89L82,93L78,104L93,154C93,118 90,86 84,61Z', r, { f: acik(r.a, .07), mat: 1 }));
  const kaban = r => ({ dis: 1, arka: sirt(r, 334, 57), on: kol(PALTO, r, cz('M28,222L49,227', r.k, .9)) + onPanel(r, 'M84,61L59,72C64,94 63,108 63,122C62,200 58,270 54,336Q72,342 88,338C92,270 94,200 93,150C92,112 89,82 84,61Z') + uzunYaka(r) + cift(cz('M66,214l15,10', r.k, 2.4)) + [172, 200].map(y => dugme(111, y, r, 2.4)).join('') });
  const trenc = r => { const t = kaban(r); return { ...t, on: t.on + cift(cz('M60,102Q74,116 88,110', r.k, 1) + cz('M62,73L78,68L79,72L63,78Z', r.k, .9)) + [138, 164].map(y => dugme(83, y, r, 2.2) + dugme(117, y, r, 2.2)).join('') + cift(yuz('M62,186L93,189L93,198L62,195Z', r, { mat: 1 })) + yuz('M108,190L118,190L124,240L115,242Z', r, { mat: 1 }) }; };
  const monts = 'M86,52L80,63L57,73C62,94 61,108 61,122C58,160 58,190 60,222Q76,229 91,226L92,120C92,96 90,72 86,52Z';
  const mont = r => ({
    dis: 1, arka: sirt(r, 222, 60) + `<path d="M85,52Q100,45 115,52L118,64Q100,72 82,64Z" fill="${r.g}" stroke="${r.k}"/>`,
    on: kol(PALTO, r, [104, 130, 156, 182, 208].map((y, i) => cz(`M${45 - i * 3.600},${y}Q${54 - i * 2.500},${y + 7} ${62.500 - i * 3.400},${y + 3}`, r.k, 1.1, 'opacity=".8"')).join('')) + onPanel(r, monts)
      + cift([96, 121, 146, 171, 196].map(y => cz(`M${y < 110 ? 62 : 60},${y}Q77,${y + 7} 92,${y + 3}`, r.k, 1.1, 'opacity=".8"')).join('') + cz('M91.500,226L92,120C92,96 90,72 86,52', r.b, 1.4))
  });
  const sismeyelek = r => ({ ...mont(r), on: mont(r).on.slice(mont(r).on.indexOf(onPanel(r, monts))) });
  const bomber = r => ({ dis: 1, arka: sirt(r, 208, 61), on: kol(PALTO, r, lastik('M28,228L48.500,233', r, 9)) + onPanel(r, monts.replaceAll('222Q76,229 91,226', '208Q76,214 91,212')) + cift(lastik('M60,206Q76,211 91,209', r, 9) + cz('M66,168l9,20', r.k, 1.8) + cz('M91,212L92,120C92,96 90,72 86,52', METAL['gümüş'], 1.6)) });
  const deriCeket = r => ({
    dis: 1, arka: sirt(r, 206, 62), on: kol(PALTO, r, cz('M29,214L50,219', r.k, 1) + cz('M46,190L43,214', METAL['gümüş'], 1.3)) + onPanel(r, 'M85,61L60,72C65,94 64,108 64,122C62,155 62,180 62,206L92,210C94,170 95,140 93,120C92,96 89,78 85,61Z')
      + cift(yuz('M85,61L70,86L80,94L76,102L92,140C93,112 90,84 85,61Z', r, { f: acik(r.a, .1), mat: 1 }) + cz('M92,140L92,210', METAL['gümüş'], 1.6) + cz('M68,170l14,-8', METAL['gümüş'], 1.6) + cz('M62,199L92,203', r.k, 1)) + dugme(76, 98, { k: METAL['gümüş'] }, 1.4) + dugme(124, 98, { k: METAL['gümüş'] }, 1.4)
  });
  const kotCeket = r => ({
    dis: 1, arka: sirt(r, 206, 62), on: kol(PALTO, r, cz('M28.500,221L49,226', r.dikis, 1, 'stroke-dasharray="3 1.500"')) + onPanel(r, 'M86,62L60,72C65,94 64,108 64,122C62,155 62,180 63,208L91,212C92,170 92,140 92,120C92,96 90,78 86,62Z')
      + cift(yuz('M86,62L76,74L88,90L93,82Z', r, { mat: 1 }) + cz('M63,104L92,107M69,107L74,200M86,108L82,202M63,200L91,204', r.dikis, 1, 'stroke-dasharray="3 1.500"') + cz('M70,112h15v10l-7.500,4l-7.500,-4z', r.dikis, .9)) + [120, 142, 164, 186].map(y => dugme(111, y, { k: '#d8b04c' }, 1.6)).join('')
  });
  const parka = r => ({
    dis: 1, arka: `<path d="M76,72C70,44 84,30 100,30C116,30 130,44 124,72Q100,84 76,72Z" fill="${r.g}" stroke="${/kürk|peluş/.test(r.km) ? '#b89873' : r.k}" stroke-width="${/kürk|peluş/.test(r.km) ? 6 : 1.4}"/>` + sirt(r, 298, 58),
    on: kol(PALTO, r, cz('M28,222L49,227', r.k)) + onPanel(r, 'M85,60L59,72C64,94 63,108 63,122C62,190 58,250 56,300Q72,305 90,302C92,240 93,190 92,140C92,106 89,80 85,60Z') + cift(yuz('M62,214h22v24h-22z', r, { mat: 1 }) + yuz('M61,210h24v8h-24z', r, { mat: 1 }) + cz('M62,184Q77,189 92,187', r.k) + cz('M90,302C92,240 93,190 92,140', r.k, 1.6))
  });
  const ferace = r => ({ dis: 1, arka: sirt(r, 436, 56), on: kol('M59,72C42,84 34,114 28,152C23,190 20,212 19,232L50,238C56,206 62,160 64,122C65,104 63,88 59,72Z', r) + onPanel(r, 'M85,61L59,72C64,94 63,108 63,122C60,220 54,340 48,438Q68,444 86,440C90,330 93,220 92,150C92,112 89,82 85,61Z') + cift(cz('M72,130Q68,280 62,432', r.k, .8, 'opacity=".5"')) });

  /* ---------- altlar ---------- */
  const paca = r => {
    const k = r.kl;
    if (r.s === 'tayt') return [77, 90, 62];
    if (r.s === 'esofman') return [72, 92, 60];
    if (/ispanyol/.test(k)) return [57, 97, 63, 1];
    if (/çok bol|baggy|palazzo|geniş|bol|wide/.test(k)) return [52, 97, 59];
    if (/dar|slim|skinny|havuç|daralan/.test(k)) return [74, 91, 63];
    return [66, 94, 62];
  };
  const bacak = (r, x, i, b, alt = 447, isp) => yuz(sim([[100, 197], [69, 197], [65, 215, b, 232, b, 252], isp ? [b, 300, 74, 345, x, alt - 2] : [b, 320, x, 380, x, alt - 2], [i, alt], [97, 380, 98, 320, 98, 268], [100, 258]]), r);
  const kemerlik = (r, k) => cz('M69,206Q100,209 131,206', k, 1) + cift(cz('M77,197v9', k, 1.6)) + cz('M100,206V240Q99,248 94,250', k, .9);
  const pantolon = r => { const [x, i, b, isp] = paca(r); return { on: bacak(r, x, i, b, 447, isp) + kemerlik(r, r.k) + cift(cz('M72,208L66,234', r.k, .9) + cz(`M${(b + 98) / 2},262L${(x + i) / 2},444`, r.k, .9, 'opacity=".6"')) }; };
  const kot = r => {
    const [x, i, b, isp] = paca(r), n = 'stroke-dasharray="3 1.500"';
    return { on: bacak(r, x, i, b, 447, isp) + kemerlik(r, r.dikis) + cift(cz('M72,207Q78,224 63.500,230', r.dikis, 1, n) + cz(`M${x + 1.500},439L${i - .5},441`, r.dikis, 1, n) + cz(`M${b + 3},256Q${b + 2},320 ${x + 3},436`, r.dikis, .8, n + ' opacity=".7"') + (/yırtık|yıpran/.test(r.km + r.kl + r.ds) ? cz(`M${x + 6},336l14,2M${x + 7},342l12,1`, acik(r.a, .75), 2) : '')) };
  };
  const kargo = r => { const p = pantolon(r), [x] = paca(r); return { on: p.on + cift(yuz(`M${x - 1},304h19v26h-19z`, r, { mat: 1 }) + yuz(`M${x - 2},300h21v8h-21z`, r, { mat: 1 })) }; };
  const esofman = r => { const [x, i, b] = paca(r); return { on: bacak(r, x, i, b, 440) + lastik('M69,201Q100,204 131,201', r, 7) + cift(lastik(`M${x},438L${i},440`, r, 9) + cz(`M${b + 2.500},236Q${b + 1},330 ${x + 3},432`, /şerit|çizgi/.test(r.ds) ? r.b : r.k, /şerit|çizgi/.test(r.ds) ? 3 : .8) + cz('M97,205q-2,14 -4,20', r.b, 1.6)) }; };
  const tayt = r => ({ on: bacak(r, 77, 90, 64) + cz('M69,207Q100,210 131,207', r.k) });
  const sort = r => ({ on: (y => yuz(sim([[100, 197], [69, 197], [65, 215, 62, 232, 58, y], [77, y + 4, 97, y + 2], [98, 268], [100, 258]]), r) + cift(cz(`M59,${y - 5}Q77,${y - 1} 97,${y - 3}`, r.dikis, .8, 'stroke-dasharray="3 1.500"')))(/mini|kısa/.test(r.kl) ? 286 : 316) + kemerlik(r, r.dikis) + cift(cz('M72,208L66,230', r.dikis, .9)) });
  const etek = (r, alt) => {
    const kalem = /kalem|dar|oturan/.test(r.kl), x = kalem ? 66 : alt < 300 ? 58 : alt < 400 ? 52 : 46;
    return { on: yuz(sim([[100, 197], [70, 197], [64, 220, 63, 236, x, alt], [78, alt + 6, 100, alt + 6]]), r) + cz('M69.500,205Q100,209 130.500,205', r.k) + (/pile/.test(r.kl + r.km + r.ds) ? [-24, -12, 0, 12, 24].map(o => cz(`M${100 + o},207L${100 + o * 1.750},${alt + 4}`, r.k, .9)).join('') : cift(cz(`M86,212Q82,${(alt + 210) / 2} ${x + 20},${alt}`, r.k, .8, 'opacity=".5"'))) };
  };

  /* ---------- tek parçalar ---------- */
  const elbise = (r, alt) => {
    const k = r.kl, askl = /askılı|straplez|kolsuz/.test(k), kisa = kisaKol(r), x = /kalem|dar|vücuda|bodycon/.test(k) ? 65 : alt < 320 ? 54 : alt < 400 ? 50 : 44;
    const ust = askl ? [[100, 104], [88, 101, 82, 92], [77, 104, 69, 112]] : [[100, 90], [90, 87, 86, 65], [66, 73], [70, 95, 68, 118]];
    return {
      on: (askl ? cift(`<path d="M80,95L77,67L80,66.500L84,94Z" fill="${r.a}" stroke="${r.k}" stroke-width=".9"/>`) : kol(kisa ? KISA : UZUN, r) + ense(r, 'M86,65Q100,59 114,65Q110,88 100,90Q90,87 86,65Z'))
        + yuz(sim([...ust, [71, 150, 73, 184], [64, 214, 60, 250, x, alt], [78, alt + 6, 100, alt + 6]]), r) + cz('M73,184Q100,190 127,184', r.k, 1) + cift(cz(`M84,192Q80,${(alt + 200) / 2} ${x + 20},${alt}`, r.k, .8, 'opacity=".5"'))
    };
  };
  const tulum = r => { const [x, i, b, isp] = paca(r); return { on: bacak(r, x, i, b, 447, isp) + askili({ ...r }, 204).on + cz('M67,198Q100,204 133,198', r.k, 1.4) }; };
  const takim = r => { const p = pantolon(r), b = blazer(r); return { alt: p.on, arka: b.arka, on: b.on, takim: 1 }; };

  /* ---------- mankendeki ayakkabı, önden ---------- */
  const ayakOn = r => {
    const s = r.s, taban = acik(isik(r.a) > .6 ? '#e7e4de' : '#f4f2ee', .1);
    if (s === 'topuklu') return cift(yuz('M78,446C76,458 77,470 83.500,476C90,470 91,458 90,446Q84,456 78,446Z', r));
    if (s === 'babet') return cift(yuz('M75,456C73,466 75,474 83,475C91,474 93,466 91,456Q83,464 75,456Z', r));
    if (s === 'sandalet' || s === 'terlik') return cift(`<path d="M74,452C71,466 74,475 83,475C92,475 95,466 92,452Z" fill="none" stroke="${r.k}" stroke-width="1"/>` + yuz('M73,460L93,460L92.500,467L73.500,467Z', r) + (s === 'sandalet' ? cz('M83,446L83,460', r.a, 2.6) : ''));
    if (s === 'cizme') return cift(yuz('M69,352L96,352C95,396 92,430 92,452C95,464 94,472 90,475L74,475C70,470 73,460 74,452C74,430 70,396 69,352Z', r));
    if (s === 'bot' || s === 'postal') return cift(yuz('M73,418L93,418L92,452C95,463 94,471 91,474L73,474C69,469 72,460 74,452Z', r) + (s === 'postal' ? [426, 434, 442, 450].map(y => cz(`M78,${y}h10`, r.b, 1.2)).join('') : '') + cz('M72,474h20', koyu(r.a, .5), 2.6));
    const spor = s === 'sneaker' || s === 'kosu';
    return cift(yuz('M76,444C73,455 69,466 73,474L91,474C96,467 93,455 90,444Z', r) + (spor ? `<path d="M71.500,468.500Q82,472 94,468.500L92.500,476L73,476Z" fill="${taban}" stroke="${r.k}" stroke-width=".9"/>` + [450, 455, 460].map(y => cz(`M79.500,${y}h8`, taban, 1.300)).join('') : cz('M72,474.500h20', koyu(r.a, .5), 2) + (s === 'oxford' ? [450, 454].map(y => cz(`M80,${y}h7`, r.k, 1)).join('') : cz('M76,458h14', r.k, 1.6))));
  };

  /* ---------- ayakkabı karosu, yandan (120×80) ---------- */
  const okce = (k, y = 62) => `<path d="M12,${y}h97v3.500h-68l-2,6h-27z" fill="${k}"/>`;
  const ayakYan = r => {
    const s = r.s, t = isik(r.a) > .6 ? '#e9e6e0' : '#f6f4f0', kt = koyu(r.a, .6);
    const bag = (n, x, y, dx, dy) => Array.from({ length: n }, (_, i) => cz(`M${x + i * dx},${y + i * dy}l8,-5`, t === '#f6f4f0' ? t : r.k, 1.8)).join('');
    if (s === 'sneaker') return yuz('M14,60C12,44 15,30 21,19C27,15 36,16 42,22C48,34 62,40 80,43C98,46 108,50 109,60Z', r) + cz('M22,20C24,32 22,46 24,59M80,43C76,50 76,55 78,60', r.k, 1) + bag(4, 44, 29, 7, 4) + `<path d="M11,58H110.500C112.500,64 111,71 104,71H18C12,71 10,64 11,58Z" fill="${t}" stroke="${r.k}"/>` + cz('M14,64.500H109', r.k, .8, 'opacity=".5"');
    if (s === 'kosu') return yuz('M13,54C12,42 16,28 22,18C28,14 37,16 43,22C50,33 64,38 82,41C99,44 109,48 110,56Z', r) + `<path d="M34,54C40,40 50,36 58,37L70,54Z" fill="${r.b}" opacity=".85"/><path d="M92,43C104,46 109,50 110,56H90C89,50 90,46 92,43Z" fill="${r.b}" opacity=".6"/>` + bag(4, 45, 28, 7, 3.500) + `<path d="M9,54C20,57 34,52 52,55S96,55 112,54C115,62 112,72 104,72H20C11,72 8,62 9,54Z" fill="${t}" stroke="${r.k}"/>` + cz('M14,63Q40,58 62,64T110,62', r.b, 2);
    if (s === 'loafer') return yuz('M12,62C10,46 12,34 19,27C26,30 34,34 44,33C52,29 62,30 71,35C85,42 102,44 108,52C111,57 110,60 109,62Z', r) + cz('M50,33C60,43 84,45 101,47', r.k, 1.200) + yuz('M52,29.500L72,35L66,46L48,41Z', r, { mat: 1 }) + okce(kt);
    if (s === 'oxford') return yuz('M12,62C10,44 12,28 19,21C27,24 36,26 45,21C52,30 62,36 75,40C93,44 107,48 109,57V62Z', r) + cz('M88,43C85,50 85,56 87,62M42,24C44,36 52,46 64,52M34,62C34,48 44,42 64,52', r.k, 1.100) + bag(4, 47, 30, 6, 4) + okce(kt);
    if (s === 'bot') return yuz('M20,4H58C58,18 60,28 70,34C86,40 104,44 109,54V62H16C15,40 20,20 20,4Z', r) + `<path d="M33,5H48L45,33H37Z" fill="${kt}"/>` + cz('M22,4v-3', r.k, 2.500) + okce(koyu(r.a, .5));
    if (s === 'postal') return yuz('M19,3H60C58,16 60,26 71,33C87,39 105,43 110,54V60H15C14,40 20,20 19,3Z', r) + bag(6, 53, 9, 3.200, 5.600) + `<path d="M12,59H111V70H98l-3,-3h-5l-3,3H40l-3,-3h-5l-3,3H12Z" fill="${isik(r.a) > .2 ? '#6b4a2c' : koyu(r.a, .5)}" stroke="${r.k}"/>`;
    if (s === 'cizme') return `<g transform="translate(26 -2) scale(.62)">${yuz('M18,2H62C62,40 58,70 60,88C74,96 100,100 109,112V120H18C18,90 14,50 18,2Z', r) + cz('M52,3C52,40 50,64 50,86', r.k, 1.200) + `<path d="M16,120H110V123.500H44l-2,9H18z" fill="${koyu(r.a, .5)}"/>`}</g>`;
    if (s === 'topuklu') return yuz('M13,27C20,23 31,28 41,39C54,53 78,55 98,57.500C108,59 113,63 110,67H76C57,67 44,61 34,50C28,45 23,43 20,43L18.500,68H15C15.500,50 11,38 13,27Z', r) + cz('M41,39C50,44 62,46 70,54', r.k, 1);
    if (s === 'babet') return yuz('M12,62C10,48 13,38 20,39C32,50 56,53 68,46C84,43 106,47 110,58V62Z', r) + cz('M84,45.500l9,-5M84,45.500l10,4', r.k, 2.200) + `<path d="M12,62h98v3H12z" fill="${kt}"/>`;
    if (s === 'sandalet') return `<path d="M12,60C30,54 60,60 110,59V66H12Z" fill="#b98d5e" stroke="${r.k}"/>` + yuz('M60,59C62,42 86,38 99,58L89,59C82,49 72,50 71,59Z', r) + cz('M17,58C15,46 17,36 21,30L45,31L52,58', r.k, 7.600) + cz('M17,58C15,46 17,36 21,30L45,31L52,58', r.a, 5.400) + `<circle cx="45" cy="31" r="2.600" fill="${METAL['altın']}"/>`;
    return `<path d="M12,58C30,50 60,58 110,57V66H12Z" fill="${isik(r.a) > .3 ? '#8d6a45' : koyu(r.a, .3)}" stroke="${r.k}"/>` + yuz('M48,57C52,36 78,32 96,42L104,57Z', r);
  };

  /* ---------- saat (120×170) ---------- */
  function saat(p, sinif = '') {
    const s = p.sekil, kasa = hexMi(p.kasaHex) ? p.kasaHex : metal(p.metal || p.kasa), kad = hexMi(p.kadranHex) ? p.kadranHex : '#f3f1ec', kay = hexMi(p.kayisHex) ? p.kayisHex : kasa;
    const kk = koyu(kasa, .45), kyk = isik(kay) < .06 ? acik(kay, .35) : koyu(kay, .4), yaz = isik(kad) > .35 ? '#1b1b1d' : '#f6f4ef', tur = kucuk(p.kayis);
    const kose = s === 'dijital' || s === 'akilli' || s === 'kare', u = [44, 6, 76, 6, 81, 48, 39, 48], a = [39, 122, 81, 122, 75, 165, 45, 165];
    const bant = q => `<path d="M${q[0]},${q[1]}L${q[2]},${q[3]}L${q[4]},${q[5]}L${q[6]},${q[7]}Z" fill="${kay}" stroke="${kyk}" stroke-width="1.4" stroke-linejoin="round"/>`;
    let ic = '';
    if (/bilezik|çelik|metal|titanyum/.test(tur)) ic = [12, 20, 28, 36, 44, 127, 135, 143, 151, 159].map(y => `<path d="M42,${y}H78" stroke="${kyk}" stroke-width="1.2"/>`).join('') + `<path d="M53,6V48M67,6V48M53,122V165M67,122V165" stroke="${kyk}" stroke-width="1"/>`;
    else if (/örgü|hasır|milano|mesh/.test(tur)) ic = [10, 16, 22, 28, 34, 40, 46, 126, 132, 138, 144, 150, 156, 162].map(y => `<path d="M43,${y}H77" stroke="${kyk}" stroke-width=".8" stroke-dasharray="2 1.4"/>`).join('');
    else if (/nato|kanvas|kumaş/.test(tur)) ic = `<path d="M60,6V48M60,122V165" stroke="${acik(kay, .5)}" stroke-width="7"/>`;
    else if (/kauçuk|silikon|reçine|plastik/.test(tur)) ic = [134, 143, 152].map(y => `<rect x="56" y="${y}" width="8" height="3.400" rx="1.700" fill="${kyk}"/>`).join('') + `<path d="M50,10V46M70,10V46" stroke="${kyk}" stroke-width="1.200"/>`;
    else ic = `<path d="M47.500,9L43.500,46M72.500,9L76.500,46M43.500,124L48,162M76.500,124L72,162" stroke="${acik(kay, .45)}" stroke-width="1" stroke-dasharray="3 2.400" fill="none"/>` + [142, 151].map(y => `<circle cx="60" cy="${y}" r="1.500" fill="${kyk}"/>`).join('');
    const cizgi = (n, r1, r2, w) => Array.from({ length: n }, (_, i) => { const t = i / n * 2 * Math.PI; return `<path d="M${(60 + r1 * Math.sin(t)).toFixed(1)},${(85 - r1 * Math.cos(t)).toFixed(1)}L${(60 + r2 * Math.sin(t)).toFixed(1)},${(85 - r2 * Math.cos(t)).toFixed(1)}" stroke="${yaz}" stroke-width="${w}" stroke-linecap="round"/>`; }).join('');
    const kollar = `<g stroke="${yaz}" stroke-linecap="round"><path d="M60,85L46.500,77" stroke-width="3.400"/><path d="M60,85L78,70.500" stroke-width="2.400"/><path d="M60,92L58,60" stroke="${/altın|rose/.test(kucuk(p.metal)) ? kasa : '#d3402f'}" stroke-width="1.100"/></g><circle cx="60" cy="85" r="2.400" fill="${yaz}"/>`;
    let g = '';
    if (s === 'akilli') g = `<rect x="29" y="44" width="62" height="82" rx="20" fill="${kasa}" stroke="${kk}" stroke-width="1.400"/><rect x="34" y="49" width="52" height="72" rx="15" fill="#0d0d10"/><rect x="91" y="72" width="4" height="13" rx="2" fill="${kk}"/><text x="60" y="84" text-anchor="middle" font-size="17" font-weight="700" fill="#fff" font-family="Figtree,sans-serif">10:08</text><path d="M46,100h28" stroke="#ff8a5c" stroke-width="4" stroke-linecap="round"/><path d="M46,108h18" stroke="#8fd3ff" stroke-width="4" stroke-linecap="round"/>`;
    else if (s === 'dijital') g = `<path d="M36,46H84L95,58V112L84,124H36L25,112V58Z" fill="${kasa}" stroke="${kk}" stroke-width="1.400"/><rect x="33" y="60" width="54" height="42" rx="4" fill="${koyu(kasa, .55)}"/><rect x="37" y="66" width="46" height="30" rx="2" fill="${isik(kad) > .25 ? kad : '#b7bfa6'}"/><text x="60" y="89" text-anchor="middle" font-size="19" font-weight="700" fill="#22261d" font-family="ui-monospace,Menlo,monospace" textLength="42" lengthAdjust="spacingAndGlyphs">10:08</text><path d="M38,110h44" stroke="${kk}" stroke-width="2"/><path d="M95,68h4v8h-4M95,94h4v8h-4M25,68h-4v8h4M25,94h-4v8h4" fill="${kk}"/>`;
    else if (s === 'kare') g = `<rect x="33" y="44" width="54" height="82" rx="6" fill="${kasa}" stroke="${kk}" stroke-width="1.400"/><rect x="39" y="52" width="42" height="66" rx="2" fill="${kad}" stroke="${kk}"/><path d="M60,55v8M60,107v8M42,85h6M72,85h6M44,56l5,8M76,56l-5,8M44,114l5,-8M76,114l-5,-8" stroke="${yaz}" stroke-width="1.800"/><path d="M87,82h5v7h-5z" fill="${kk}"/>${kollar}`;
    else {
      const cap = s === 'kronograf' || s === 'dalgic' ? 41 : 38, bz = s === 'dalgic';
      g = `<path d="M37,58L41,43H79L83,58ZM37,112L41,127H79L83,112Z" fill="${kasa}" stroke="${kk}" stroke-width="1.200"/>` + `<path d="M${60 + cap - 1},81h7v9h-7z" fill="${kasa}" stroke="${kk}"/>`
        + (s === 'kronograf' ? `<path d="M92,58l6,-5l5,6l-6,5zM92,112l6,5l5,-6l-6,-5z" fill="${kasa}" stroke="${kk}"/>` : '')
        + `<circle cx="60" cy="85" r="${cap}" fill="${kasa}" stroke="${kk}" stroke-width="1.400"/>` + (bz ? `<circle cx="60" cy="85" r="38.500" fill="${isik(kad) > .5 ? '#1d2230' : koyu(kad, .35)}"/><path d="M60,48.500l3.600,6h-7.200z" fill="#f2efe8"/>` + [90, 180, 270].map(t => `<path d="M60,49v5" stroke="#f2efe8" stroke-width="2" transform="rotate(${t} 60 85)"/>`).join('') : '')
        + `<circle cx="60" cy="85" r="${bz ? 30 : cap - 6}" fill="${kad}" stroke="${kk}" stroke-width=".8"/>`
        + (bz ? Array.from({ length: 12 }, (_, i) => `<circle cx="60" cy="60" r="${i % 3 ? 1.900 : 2.700}" fill="${yaz}" transform="rotate(${i * 30} 60 85)"/>`).join('') : cizgi(12, cap - 9, cap - 14, 1.900) + (s === 'kronograf' ? cizgi(60, cap - 7, cap - 9, .5) : ''))
        + (s === 'kronograf' ? [[47, 85], [73, 85], [60, 99]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.500" fill="${isik(kad) > .35 ? koyu(kad, .1) : acik(kad, .14)}" stroke="${yaz}" stroke-width=".6"/><path d="M${x},${y}v-5" stroke="${yaz}" stroke-width="1"/>`).join('') : bz ? '' : `<rect x="77" y="81.500" width="9" height="7" fill="${acik(kad, .7)}" stroke="${yaz}" stroke-width=".5"/>`)
        + kollar;
    }
    return `<svg class="${sinif}" viewBox="0 0 120 170" aria-hidden="true">${bant(u)}${bant(a)}${ic}${g}<path d="${kose ? 'M36,50L56,46L40,100Z' : 'M36,72A27,27 0 0 1 62,56L48,96Z'}" fill="#fff" opacity=".13"/></svg>`;
  }

  /* ---------- aksesuar karosu (120×100) ---------- */
  const aks = (r, p) => {
    const m = metal(p.metal, METAL['altın']), mk = koyu(m, .4), s = r.s;
    const halka = (cx, cy, q, w = 3) => `<circle cx="${cx}" cy="${cy}" r="${q}" fill="none" stroke="${mk}" stroke-width="${w + 1.600}"/><circle cx="${cx}" cy="${cy}" r="${q}" fill="none" stroke="${m}" stroke-width="${w}"/>`;
    const sekiller = {
      kemer: () => `<path d="M60,18A34,32 0 1 0 94,50" fill="none" stroke="${r.k}" stroke-width="15"/><path d="M60,18A34,32 0 1 0 94,50" fill="none" stroke="${r.a}" stroke-width="12.500"/>` + yuz('M56,11H104V25H56Z', r) + cz('M58,14H102M58,22H102', r.k, .7, 'stroke-dasharray="2.500 2"') + `<rect x="50" y="7" width="17" height="22" rx="2.500" fill="none" stroke="${mk}" stroke-width="5"/><rect x="50" y="7" width="17" height="22" rx="2.500" fill="none" stroke="${m}" stroke-width="3.400"/><path d="M54,18H71" stroke="${m}" stroke-width="2.600"/>` + [80, 88, 96].map(x => `<circle cx="${x}" cy="18" r="1.300" fill="${r.k}"/>`).join(''),
      canta: () => cz('M38,42C38,10 82,10 82,42', r.k, 6.400) + cz('M38,42C38,10 82,10 82,42', r.a, 4) + yuz('M22,38H98L104,88Q60,95 16,88Z', r) + yuz('M22,38H98L92,62Q60,72 28,62Z', r, { mat: 1 }) + `<rect x="54" y="58" width="12" height="10" rx="2" fill="${m}" stroke="${mk}"/>`,
      capraz: () => cz('M34,40C20,2 100,2 86,40', /zincir/.test(r.km) ? m : r.k, 2.600, /zincir/.test(r.km) ? 'stroke-dasharray="4 2.500"' : '') + yuz('M28,38H92Q96,38 96,44V82Q96,88 90,88H30Q24,88 24,82V44Q24,38 28,38Z', r) + yuz('M24,42Q24,38 28,38H92Q96,38 96,42V60Q60,76 24,60Z', r, { mat: 1 }) + `<circle cx="60" cy="67" r="4" fill="${m}" stroke="${mk}"/>`,
      sirtcantasi: () => cz('M50,14C50,2 70,2 70,14', r.k, 3.500) + yuz('M34,30C34,14 46,10 60,10C74,10 86,14 86,30V88Q86,94 80,94H40Q34,94 34,88Z', r) + yuz('M42,56H78V84Q78,88 74,88H46Q42,88 42,84Z', r, { mat: 1 }) + cz('M42,64H78M38,34H82', r.k, 1.400),
      gozluk: () => cift2(`<path d="M18,40Q20,34 30,34H48Q55,34 55,42C55,58 49,66 38,66C25,66 18,56 18,40Z" fill="${/numara|şeffaf|optik/.test(r.km) ? 'rgba(200,220,235,.35)' : koyu(r.a, .25)}" stroke="${r.k}" stroke-width="3.600"/><path d="M26,42l8,16" stroke="#fff" stroke-width="3" opacity=".28"/>`) + cz('M54,41Q60,36 66,41', r.k, 3.600) + cz('M18,40L8,34M102,40L112,34', r.k, 3.600),
      sapka: () => yuz('M24,62C22,34 40,20 60,20C80,20 92,34 92,60C74,54 44,54 24,62Z', r) + yuz('M88,58C102,60 112,66 114,74C98,70 62,66 24,62C40,54 72,52 88,58Z', r) + cz('M60,20C54,32 52,44 52,55M60,20C70,30 74,44 74,55', r.k, .9) + `<circle cx="60" cy="19" r="2.600" fill="${r.k}"/>`,
      fotr: () => yuz('M6,66C24,58 96,58 114,66C104,80 16,80 6,66Z', r) + yuz('M34,64C34,38 38,20 50,22C56,26 64,26 70,22C82,20 86,38 86,64C70,70 50,70 34,64Z', r) + `<path d="M34,56C50,62 70,62 86,56V64C70,70 50,70 34,64Z" fill="${r.b}"/>`,
      bere: () => yuz('M26,66C22,30 40,14 60,14C80,14 98,30 94,66Z', r) + yuz('M22,62H98V84H22Z', r, { mat: 1 }) + lastik('M24,73H96', r, 20) + [40, 52, 66, 80].map(x => cz(`M${x},${x === 40 || x === 80 ? 30 : 20}V60`, r.k, .8, 'opacity=".5"')).join(''),
      atki: () => yuz('M34,14C44,30 76,30 86,14L94,26C80,46 40,46 26,26Z', r) + yuz('M40,36L32,88H54L58,40Z', r) + yuz('M62,40L66,80H86L80,36Z', r) + cz('M34,88v7M39,88v7M44,88v7M49,88v7M68,80v7M73,80v7M78,80v7M83,80v7', r.a, 2.200),
      sal: () => yuz('M60,8C38,8 30,28 34,48C32,64 22,74 14,86Q60,100 106,86C98,74 88,64 86,48C90,28 82,8 60,8Z', r) + `<path d="M60,20C48,20 43,32 45,44C47,56 54,62 60,62C66,62 73,56 75,44C77,32 72,20 60,20Z" fill="var(--karo,#ddd)" stroke="${r.k}" stroke-width="1.200"/>` + cz('M44,58Q60,78 92,74M40,66Q58,88 84,88', r.k, 1, 'opacity=".6"'),
      fular: () => yuz('M18,22Q60,40 102,22L96,38Q60,58 24,38Z', r) + yuz('M52,36L30,86L52,82L62,46Z', r) + yuz('M60,44L70,90L90,78L70,38Z', r) + yuz('M50,34H70V50H50Z', r, { mat: 1 }),
      kravat: () => yuz('M52,6H68L64,20H56Z', r) + yuz('M56,20H64L73,78L60,95L47,78Z', r),
      papyon: () => yuz('M56,44L22,28Q16,50 22,72L56,56Z', r) + yuz('M64,44L98,28Q104,50 98,72L64,56Z', r) + yuz('M53,41H67V59H53Z', r, { mat: 1 }),
      kolye: () => `<path d="M28,10C28,60 48,76 60,76C72,76 92,60 92,10" fill="none" stroke="${mk}" stroke-width="3.400"/><path d="M28,10C28,60 48,76 60,76C72,76 92,60 92,10" fill="none" stroke="${m}" stroke-width="2" stroke-dasharray="3 1.500"/><circle cx="60" cy="83" r="7" fill="${/inci/.test(r.km) ? '#f4efe6' : m}" stroke="${mk}"/>`,
      kupe: () => /halka/.test(r.km + r.kl) ? halka(38, 54, 18, 4) + halka(82, 54, 18, 4) : [38, 82].map(x => `<path d="M${x},22v14" stroke="${mk}" stroke-width="2"/><circle cx="${x}" cy="20" r="5" fill="${m}" stroke="${mk}"/><path d="M${x},34l10,22l-10,14l-10,-14z" fill="${/inci/.test(r.km) ? '#f4efe6' : m}" stroke="${mk}"/>`).join(''),
      yuzuk: () => halka(60, 58, 24, 7) + `<path d="M48,30L54,20H66L72,30L60,42Z" fill="${hexMi(p.hex2) ? r.b : m}" stroke="${mk}" stroke-width="1.300"/>`,
      bileklik: () => `<ellipse cx="60" cy="50" rx="40" ry="26" fill="none" stroke="${mk}" stroke-width="7"/><ellipse cx="60" cy="50" rx="40" ry="26" fill="none" stroke="${/deri|ip|boncuk/.test(r.km) ? r.a : m}" stroke-width="5" ${/zincir|boncuk/.test(r.km) ? 'stroke-dasharray="6 2"' : ''}/>`,
      eldiven: () => yuz('M36,92V50L30,26Q34,20 40,26L46,44L46,14Q51,8 56,14L57,42L61,12Q67,8 71,14L69,43L76,20Q82,17 85,23L80,54L88,46Q95,46 94,53L80,78V92Z', r) + cz('M36,82H80', r.k, 1),
      corap: () => yuz('M38,6H66V52C66,60 74,64 88,70C98,75 96,90 84,91C66,92 38,84 38,62Z', r) + yuz('M38,6H66V18H38Z', r, { f: r.b, mat: 1 }) + cz('M38,58C46,58 52,64 52,74', r.k, 1),
      cuzdan: () => yuz('M20,28H96Q100,28 100,32V76Q100,80 96,80H20Q16,80 16,76V32Q16,28 20,28Z', r) + yuz('M74,46H104V62H74Q68,62 68,54T74,46Z', r, { mat: 1 }) + `<circle cx="78" cy="54" r="2.600" fill="${m}"/>`,
    };
    return (sekiller[s] || (() => yuz('M30,22L52,10H92V90H30Z', r) + `<circle cx="50" cy="26" r="5" fill="var(--karo,#ddd)" stroke="${r.k}"/>` + cz('M44,50H80M44,62H80M44,74H66', r.k, 2)))();
  };
  const cift2 = s => s + `<g transform="matrix(-1 0 0 1 120 0)">${s}</g>`;

  /* ---------- mankendeki aksesuar ---------- */
  const aksOn = (r, p) => {
    const m = metal(p.metal, METAL['altın']), mk = koyu(m, .4);
    const o = {
      gozluk: () => ['bas', cift(`<path d="M86,30.500H98Q98,41 92,41T86,30.500Z" fill="${/numara|şeffaf|optik/.test(r.km) ? 'rgba(255,255,255,.35)' : koyu(r.a, .2)}" stroke="${r.k}" stroke-width="1.500"/>`) + cz('M98,32h4', r.k, 1.500)],
      sapka: () => ['bas', yuz('M85,24C84,8 92,4 100,4C108,4 116,8 115,24Q100,19 85,24Z', r) + yuz('M85,24Q100,17 115,24Q117,29 114,30Q100,23 86,30Q83,29 85,24Z', r, { mat: 1 })],
      fotr: () => ['bas', yuz('M74,23Q100,12 126,23Q100,33 74,23Z', r) + yuz('M86,21C86,6 90,2 95,4Q100,7 105,4C110,2 114,6 114,21Q100,26 86,21Z', r)],
      bere: () => ['bas', yuz('M85,25C82,4 118,4 115,25Q100,29 85,25Z', r) + lastik('M85,23Q100,27 115,23', r, 6)],
      atki: () => ['boyun', yuz('M88,74L80,150L95,152L101,80Z', r) + yuz('M100,78L108,132L121,129L111,74Z', r) + yuz('M80,58Q100,50 120,58L122,73Q100,90 78,73Z', r) + cz('M82,150v5M87,151v5M92,152v5M112,132v5M117,131v5', r.a, 1.600)],
      fular: () => ['boyun', yuz('M86,58Q100,52 114,58L117,69Q100,80 83,69Z', r) + yuz('M96,72L88,98L99,96L103,76Z', r) + yuz('M100,74L106,101L115,94L107,72Z', r) + yuz('M95,68H106V77H95Z', r, { mat: 1 })],
      corap: () => ['corap', cift(yuz(/külotlu|opak|diz/.test(r.kl + r.km) ? 'M69,300C70,360 73,420 75,456H91C95,420 97,360 98,300Z' : 'M74,412C75,430 76,445 76,458H90C91,445 92,430 92,412Z', r))],
      sal: () => ['boyun', `<path d="${'M100,10C80,10 76,30 79,48C77,62 68,72 63,86Q100,104 137,86C132,72 123,62 121,48C124,30 120,10 100,10Z'}M100,20C90,20 87,30 88,40C90,50 95,54 100,54C105,54 110,50 112,40C113,30 110,20 100,20Z" fill="${r.a}" fill-rule="evenodd" stroke="${r.k}" stroke-width="1.200"/>` + (r.desenli ? `<path d="M100,10C80,10 76,30 79,48C77,62 68,72 63,86Q100,104 137,86C132,72 123,62 121,48C124,30 120,10 100,10ZM100,20C90,20 87,30 88,40C90,50 95,54 100,54C105,54 110,50 112,40C113,30 110,20 100,20Z" fill="url(#${r.u})" fill-rule="evenodd"/>` : '') + cz('M86,54Q100,68 126,66M80,66Q100,84 122,82', r.k, .9, 'opacity=".6"')],
      kravat: () => ['kravat', yuz('M95,79H105L102.500,88H97.500Z', r) + yuz('M97.500,88H102.500L107,178L100,190L93,178Z', r)],
      papyon: () => ['kravat', yuz('M98,82L84,75Q82,84 84,93L98,86Z', r) + yuz('M102,82L116,75Q118,84 116,93L102,86Z', r) + yuz('M96.500,80H103.500V88H96.500Z', r, { mat: 1 })],
      kemer: () => ['kemer', yuz('M68.500,197H131.500V206H68.500Z', r, { mat: 1 }) + `<rect x="94" y="196" width="12" height="11" rx="1.500" fill="none" stroke="${mk}" stroke-width="3"/><rect x="94" y="196" width="12" height="11" rx="1.500" fill="none" stroke="${m}" stroke-width="2"/>`],
      kolye: () => ['kolye', `<path d="M87,66Q92,96 100,100Q108,96 113,66" fill="none" stroke="${mk}" stroke-width="2.200"/><path d="M87,66Q92,96 100,100Q108,96 113,66" fill="none" stroke="${m}" stroke-width="1.300"/><circle cx="100" cy="102" r="2.800" fill="${m}" stroke="${mk}" stroke-width=".7"/>`],
      kupe: () => ['bas', cift(`<circle cx="85.500" cy="45" r="2.600" fill="${/halka/.test(r.km + r.kl) ? 'none' : m}" stroke="${/halka/.test(r.km + r.kl) ? m : mk}" stroke-width="1.400"/>`)],
      canta: () => ['canta', cz('M158,240C158,262 150,262 150,270M158,240C158,262 176,262 176,270', r.k, 2) + yuz('M146,268H182L187,304Q164,308 141,304Z', r) + yuz('M146,268H182L178,284Q164,290 150,284Z', r, { mat: 1 }) + `<rect x="161" y="282" width="6" height="5" rx="1" fill="${m}"/>`],
      capraz: () => ['canta', cz('M66,75C96,130 126,176 146,204', /zincir/.test(r.km) ? m : r.k, 2.200) + yuz('M130,200H164V226H130Z', r) + yuz('M130,200H164V211Q147,220 130,211Z', r, { mat: 1 }) + `<circle cx="147" cy="215" r="1.800" fill="${m}"/>`],
      sirtcantasi: () => ['canta', cift(cz('M80,69C75,90 74,112 69,136', r.k, 6.600) + cz('M80,69C75,90 74,112 69,136', r.a, 4.600))],
      eldiven: () => ['canta', cift(yuz('M32,230L48,234L46,250Q38,258 33,248Z', r))],
      bileklik: () => ['canta', cz('M154,237L168,233', mk, 3.600) + cz('M154,237L168,233', m, 2.400)],
      yuzuk: () => ['canta', `<circle cx="162" cy="248" r="2.200" fill="none" stroke="${m}" stroke-width="1.500"/>`],
    }[r.s];
    return o ? o() : null;
  };

  /* ---------- eşleme ---------- */
  const GIY = {
    tisort: r => tisort(r), uzunkollu: r => { const t = tisort(r); return { on: kol(UZUN, r, cz('M34,222L49,226', r.k, .8)) + t.on.slice(t.on.indexOf(ense(r))) }; }, crop: r => tisort(r, 166), gomlek, polo, bluz, askili: r => askili(r), atlet, tunik,
    kazak: r => kazak(r), suveter, balikci, sweatshirt: sweat, hoodie, hirka, yelek, blazer,
    kaban, trenckot: trenc, mont, sismeyelek, bomber, dericeket: deriCeket, kotceket: kotCeket, parka, ferace,
    pantolon, kot, kargo, esofman, tayt, sort, etekmini: r => etek(r, 276), etekmidi: r => etek(r, 360), etekmaxi: r => etek(r, 432),
    elbisemini: r => elbise(r, 300), elbisemidi: r => elbise(r, 372), elbisemaxi: r => elbise(r, 438), tulum, takim
  };
  const KIRP = { blazer: '20 44 160 202', ust: '20 40 160 194', kisa: '30 44 140 180', kaban: '18 34 164 312', parka: '18 24 164 286', ferace: '12 40 176 408', alt: '38 188 124 266', sort: '44 186 112 142', etekmini: '46 186 108 102', etekmidi: '40 186 120 186', etekmaxi: '34 186 132 260', elbisemini: '26 52 148 260', elbisemidi: '26 52 148 332', elbisemaxi: '26 52 148 398', tulum: '34 56 132 398', takim: '18 48 164 408' };
  const kirp = s => KIRP[s] || (/^(kaban|trenckot)$/.test(s) ? KIRP.kaban : /^(pantolon|kot|kargo|esofman|tayt)$/.test(s) ? KIRP.alt : /^(tisort|polo|askili|atlet|crop)$/.test(s) ? KIRP.kisa : s === 'tunik' ? '20 40 160 260' : KIRP.ust);
  const VARSAYILAN = { 'ÜST': 'tisort', 'KAT': 'kazak', 'DIŞ': 'kaban', 'ALT': 'pantolon', 'TEK': 'elbisemidi', 'AYK': 'sneaker', 'SAAT': 'klasik', 'AKS': 'diger' };
  const duzelt = p => p.kat === 'AYK' || p.kat === 'AKS' || p.kat === 'SAAT' ? p : GIY[p.sekil] ? p : { ...p, sekil: VARSAYILAN[p.kat] || 'tisort' };
  const genis = (r, s) => r.gen === 1 || !s ? s : `<g transform="matrix(${r.gen} 0 0 1 ${(100 - 100 * r.gen).toFixed(2)} 0)">${s}</g>`;
  function giy(p, r = hazirla(p)) {
    const o = GIY[p.sekil](r), alt = p.kat === 'ALT' || p.sekil === 'tulum' || /elbise|etek/.test(p.sekil);
    if (!alt) for (const k of ['on', 'arka', 'arkaM', 'yaka']) o[k] = genis(r, o[k]);
    return { ...o, tanim: r.desenli };
  }

  function karo(p, sinif = '') {
    if (p.kat === 'SAAT') return saat(p, sinif);
    p = duzelt(p);
    if (p.kat === 'AYK') { const r = hazirla(p); return `<svg class="${sinif}" viewBox="0 -4 122 82" aria-hidden="true">${r.desenli ? `<defs>${r.desenli}</defs>` : ''}${ayakYan(r)}</svg>`; }
    if (p.kat === 'AKS') { const r = hazirla(p); return `<svg class="${sinif}" viewBox="0 0 120 100" aria-hidden="true">${r.desenli ? `<defs>${r.desenli}</defs>` : ''}${aks(r, p)}</svg>`; }
    const o = giy(p);
    return `<svg class="${sinif}" viewBox="${kirp(p.sekil)}" aria-hidden="true">${o.tanim ? `<defs>${o.tanim}</defs>` : ''}${o.arka || ''}${o.alt || ''}${o.on}${o.yaka || ''}</svg>`;
  }

  /* Kesik çizgili kalıp: giysiler bunun üstüne oturur */
  const KALIP = `<g class="kalip" fill="none" stroke="currentColor" stroke-width="1.100" stroke-dasharray="3.500 3" stroke-linecap="round" opacity=".55"><path d="M100,17C90,17 86,26 87,36C88,46 94,53 100,53C106,53 112,46 113,36C114,26 110,17 100,17Z"/>${cift('<path d="M93,50L92,60C88,66 76,68 66,73C54,80 47,108 43,150C41,180 38,206 35,230C32,242 33,252 38,254C43,253 47,244 49,232C55,202 63,160 67,118C69,146 73,164 72,184C68,204 64,226 64,250C66,300 74,330 74,350C72,386 77,420 78,444C74,456 70,468 75,474H90C94,466 91,456 90,444C94,410 95,380 94,350C97,320 99,290 100,258"/>')}</g>`;

  /* Mankene giydir. Parçalar: dolap kayıtları; sec.icinde: pantolonun içine giren üstlerin kodları; sec.yeni: canlandırılacak kod */
  const SIRA_KAT = ['kazak', 'balikci', 'sweatshirt', 'suveter', 'hoodie', 'yelek', 'hirka', 'blazer'], SIRA_DIS = ['kotceket', 'dericeket', 'bomber', 'sismeyelek', 'mont', 'trenckot', 'kaban', 'parka', 'ferace'];
  function figur(liste, sec = {}) {
    const L = liste.map(duzelt), kat = (k, sira) => { const l = L.filter(p => p.kat === k); return sira ? l.sort((a, b) => sira.indexOf(a.sekil) - sira.indexOf(b.sekil)) : l; };
    const k = { arka: '', corap: '', ayak: '', alt: '', ic: '', ust: '', yaka: '', kravat: '', kemer: '', kolye: '', orta: '', dis: '', boyun: '', bas: '', canta: '', saat: '', tanim: '' };
    const ustler = kat('ÜST', ['atlet', 'askili', 'crop', 'tisort', 'uzunkollu', 'polo', 'bluz', 'tunik', 'gomlek']);
    const kollu = L.some(p => (p.kat === 'KAT' && !/yelek|suveter/.test(p.sekil)) || (p.kat === 'DIŞ' && p.sekil !== 'sismeyelek') || p.sekil === 'takim');
    const sar = (p, x) => x && `<g class="p${sec.yeni === p.kod ? ' yeni' : ''}" data-kod="${p.kod || ''}">${x}</g>`;
    const ekle = (p, ciz) => {
      const r = hazirla(p); r.ortulu = p.kat === 'ÜST' && (kollu || (p.sekil !== 'gomlek' && ustler.some(u => u.sekil === 'gomlek')));
      const o = { ...(ciz ? ciz(r) : giy(p, r)) };
      k.tanim += r.desenli;
      for (const a of ['on', 'alt', 'yaka']) if (o[a]) o[a] = sar(p, o[a]);
      k.arka = (o.arkaM || o.arka || '') + k.arka;
      return o;
    };
    let kapali = false, bogaz = false;
    const katIc = p => !!sec.icinde?.includes(p.kod) && /^(kazak|balikci)$/.test(p.sekil), hepIc = L.some(p => p.kat === 'KAT' && katIc(p));
    for (const p of ustler) {
      if (p.sekil === 'gomlek' && ustler.length > 1) { k.acik = ekle(p, gomlekAcik).on; continue; }
      const o = ekle(p), ic = hepIc || (sec.icinde ? sec.icinde.includes(p.kod) : /gomlek|bluz|askili/.test(p.sekil));
      if (ic) k.ic += o.on; else k.ust += o.on;
      k.yaka += o.yaka || '';
    }
    for (const p of kat('ALT')) k.alt += ekle(p).on;
    for (const p of kat('KAT', SIRA_KAT)) { const o = ekle(p); if (katIc(p)) { k.ic += o.on; if (o.bogaz) k.yaka = ''; } else k.orta += o.on; if (o.kapali) kapali = true; if (o.bogaz) bogaz = true; }
    for (const p of kat('TEK')) { const o = ekle(p); if (o.takim) { k.alt += o.alt; k.orta += o.on; } else k.alt += o.on; }
    for (const p of kat('DIŞ', SIRA_DIS)) k.dis += ekle(p).on;
    for (const p of kat('AYK').slice(0, 1)) k.ayak += sar(p, ayakOn(hazirla(p)));
    for (const p of kat('AKS')) { const r = hazirla(p), o = aksOn(r, p); if (o) { k[o[0]] += sar(p, o[1]); k.tanim += r.desenli; } }
    for (const p of kat('SAAT').slice(0, 1)) {
      const kasa = hexMi(p.kasaHex) ? p.kasaHex : metal(p.metal || p.kasa), kad = hexMi(p.kadranHex) ? p.kadranHex : '#f3f1ec', kay = hexMi(p.kayisHex) ? p.kayisHex : kasa, kk = koyu(kasa, .5);
      k.saat = sar(p, `<g transform="rotate(13 40 238)"><rect x="31" y="234" width="18" height="8.500" rx="1.500" fill="${kay}" stroke="${isik(kay) < .06 ? acik(kay, .35) : koyu(kay, .45)}" stroke-width=".9"/>${/dijital|akilli|kare/.test(p.sekil) ? `<rect x="33.500" y="231.500" width="13" height="13" rx="3" fill="${kasa}" stroke="${kk}"/><rect x="35.500" y="233.500" width="9" height="9" rx="1.500" fill="${p.sekil === 'akilli' ? '#0d0d10' : kad}"/>` : `<circle cx="40" cy="238" r="7.200" fill="${kasa}" stroke="${kk}"/><circle cx="40" cy="238" r="5.200" fill="${kad}"/><path d="M40,238l-2.200,-1.500M40,238l2.800,-2.300" stroke="${isik(kad) > .35 ? '#1b1b1d' : '#fff'}" stroke-width="1"/>`}</g>`);
    }
    const yakaUst = kapali && !bogaz ? k.yaka : '', g = x => x && `<g class="kt">${x}</g>`;
    return (k.tanim ? `<defs>${k.tanim}</defs>` : '') + `<ellipse cx="100" cy="478" rx="52" ry="6" fill="#000" opacity=".13"/>${KALIP}`
      + g(k.arka) + g(k.corap) + g(k.ayak) + g(k.ic && `<g clip-path="url(#cz-bel)">${k.ic}</g>` + (yakaUst || k.ust ? '' : k.yaka)) + g(k.alt + k.kemer + k.ust + (k.ust && !yakaUst ? k.yaka : '')) + g(k.kravat + (kapali ? '' : k.kolye)) + g(k.acik || '')
      + g(k.orta + yakaUst + (kapali ? k.kolye : '')) + g(k.dis) + g(k.boyun + k.bas + k.canta + k.saat);
  }
  const manken = (liste, sec = {}) => `<svg class="manken ${sec.sinif || ''}" viewBox="0 0 200 490" ${sec.etiket ? `role="img" aria-label="${sec.etiket}"` : 'aria-hidden="true"'}>${figur(liste, sec)}</svg>`;

  /* Büyük sahne: manken, yanında saatin, ayakkabının ve küçük parçaların yakın çekimi */
  function sahne(liste, sec = {}) {
    const ic = (svg, x, y, w, h) => svg.replace('<svg class=""', `<svg x="${x}" y="${y}" width="${w}" height="${h}"`), cizgi = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width=".9" opacity=".5"/>`;
    const sar = (p, x) => `<g class="p yakin${sec.yeni === p.kod ? ' yeni' : ''}" data-kod="${p.kod || ''}">${x}</g>`;
    const s = liste.find(p => p.kat === 'SAAT'), a = liste.find(p => p.kat === 'AYK'), k = liste.filter(p => p.kat === 'AKS' && !/canta|capraz|sirtcantasi|sal|atki|corap|kravat|papyon/.test(p.sekil)).slice(0, 3);
    let yan = '';
    if (s) yan += cizgi('M-20,238H28') + sar(s, ic(saat(s), -92, 187, 72, 102));
    if (a) yan += cizgi('M130,466H200') + sar(a, ic(karo(a), 202, 418, 88, 59));
    k.forEach((p, i) => { yan += sar(p, ic(karo(p), 214, 50 + i * 66, 66, 55)); });
    return `<svg class="manken ${sec.sinif || ''}" viewBox="-98 0 396 490" role="img" aria-label="${sec.etiket || 'Kombin çizimi'}">${figur(liste, sec)}${yan}</svg>`;
  }

  /* Stüdyo fonu: kombinin renklerinden en uzak kâğıt */
  const FONLAR = ['#f6cf5b', '#f4a9b8', '#8fc1f2', '#ff8d6b', '#c3adf0', '#d8bf9a', '#c8c9cd'];
  function fon(liste, tohum = '') {
    const renk = liste.filter(p => p.kat !== 'SAAT').map(p => p.hex).filter(hexMi);
    if (!renk.length) return FONLAR[0];
    const s = FONLAR.map(f => [f, Math.min(...renk.map(h => uzak(f, h)))]).sort((x, y) => y[1] - x[1]);
    const iyi = s.filter((x, i) => i < 3 && x[1] > s[0][1] * .72);
    return iyi[[...String(tohum)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7) % iyi.length][0];
  }
  return { karo, manken, sahne, saat, fon, TANIM, FONLAR, SEKIL: GIY, hexMi, isik, koyu };
})();
if (typeof module !== 'undefined') module.exports = Cizim;
