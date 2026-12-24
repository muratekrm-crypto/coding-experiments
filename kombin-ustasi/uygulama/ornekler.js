'use strict';
/* ornekler.js — dolap yetmezken sahnede duran, elle kurulmuş örnek kombinler.
   g: giyim (k kadın, e erkek) · m: mevsim (0 kış, 1 bahar, 2 yaz) · s: stiller · l: [tür, model, renk ya da metal, ek]
   ek: d desen stili, h desen rengi, u kumaş anahtarı, ic pantolonun ya da eteğin içinde */
const ORNEKLER = [
  { ad: 'Sakin Cuma', g: 'e', m: '01', s: ['spor şık', 'sade', 'rahat'], l: [['gomlek', 'gomlek-klasik', 'beyaz', { d: 'cizgi-gomlek', h: 'açık mavi', ic: 1 }], ['kazak', 'kazak-bisiklet', 'lacivert'], ['pantolon', 'pantolon-chino', 'bej'], ['loafer', 'loafer-suet', 'taba']], n: 'Lacivert ve bej yıllardır işleyen bir ikili; gömleğin yakası kazağı toparlıyor.' },
  { ad: 'Uzun Palto', g: 'e', m: '0', s: ['karizmatik', 'şık', 'sade'], l: [['balikci', 'balikci-ince', 'siyah'], ['kaban', 'kaban-uzun', 'deve'], ['pantolon', 'pantolon-pileli', 'antrasit'], ['bot', 'bot-chelsea', 'siyah']], n: 'Siyah balıkçı yaka deve tüyü paltonun altında tek bir uzun çizgi çiziyor.' },
  { ad: 'Takım Günü', g: 'e', m: '012', s: ['klasik', 'şık', 'karizmatik'], l: [['gomlek', 'gomlek-klasik', 'beyaz', { ic: 1 }], ['takim', 'takim-klasik', 'lacivert'], ['kravat', 'kravat-klasik', 'bordo'], ['oxford', 'oxford-klasik', 'siyah'], ['kemer', 'kemer-klasik', 'siyah']], n: 'Lacivert takım, beyaz gömlek, tek renkli kravat. Fazlasına gerek yok.' },
  { ad: 'Motor Sesi', g: 'e', m: '1', s: ['havalı', 'iddialı', 'spor'], l: [['tisort', 'tisort-klasik', 'beyaz'], ['dericeket', 'deri-biker', 'siyah'], ['kot', 'kot-slim', 'koyu mavi'], ['bot', 'bot-chelsea', 'siyah']], n: 'Beyaz tişört deriyi yumuşatıyor, dar kot siluetini topluyor.' },
  { ad: 'Şehir Turu', g: 'e', m: '01', s: ['spor', 'rahat', 'havalı'], l: [['hoodie', 'hoodie-klasik', 'gri', { u: 'melanj' }], ['kotceket', 'kotceket-klasik', 'mavi'], ['pantolon', 'pantolon-chino', 'siyah'], ['sneaker', 'sneaker-deri', 'beyaz']], n: 'Kapüşonlu kot ceketin altında kat oluşturuyor; siyah alt karışıklığı alıyor.' },
  { ad: 'Keten Vakti', g: 'e', m: '2', s: ['sade', 'rahat', 'zarif'], l: [['gomlek', 'gomlek-yazlik', 'kırık beyaz'], ['pantolon', 'pantolon-kumas', 'taş'], ['loafer', 'loafer-surucu', 'taba'], ['gozluk', 'gozluk-klasik', 'siyah']], n: 'Açık tonlar sıcakta serin görünür; taba ayakkabı kombini yere bağlıyor.' },
  { ad: 'Sahil Yolu', g: 'e', m: '2', s: ['rahat', 'spor', 'farklı'], l: [['gomlek', 'gomlek-kisa', 'krem', { d: 'cicek-tropik' }], ['sort', 'sort-bermuda', 'lacivert'], ['sneaker', 'sneaker-kanvas', 'beyaz']], n: 'Gömlek konuşuyor, gerisi susuyor.' },
  { ad: 'Polo Akşamı', g: 'e', m: '12', s: ['spor şık', 'sade', 'zarif'], l: [['polo', 'polo-klasik', 'lacivert'], ['pantolon', 'pantolon-chino', 'krem'], ['kemer', 'kemer-orgu', 'taba'], ['loafer', 'loafer-tekne', 'taba']], n: 'Kemer ve ayakkabı aynı deriden konuşunca polo hemen derli toplu durur.' },
  { ad: 'Oduncu', g: 'e', m: '01', s: ['rahat', 'havalı'], l: [['tisort', 'tisort-klasik', 'beyaz'], ['gomlek', 'gomlek-ceket', 'kırmızı', { d: 'kare-oduncu' }], ['kot', 'kot-duz', 'mavi'], ['postal', 'postal-klasik', 'taba']], n: 'Kareli gömlek ceket gibi açık duruyor; altındaki beyaz nefes aldırıyor.' },
  { ad: 'Koyu Koşu', g: 'e', m: '012', s: ['spor', 'rahat'], l: [['tisort', 'tisort-bol', 'siyah'], ['esofman', 'esofman-jogger', 'koyu gri'], ['kosu', 'kosu-orgu', 'beyaz'], ['sapka', 'sapka-kep', 'siyah']], n: 'Koyu tonlar tek parça gibi akıyor, beyaz ayakkabı enerjiyi veriyor.' },
  { ad: 'Kadife Akşam', g: 'e', m: '01', s: ['gösterişli', 'şık', 'iddialı'], l: [['balikci', 'balikci-ince', 'siyah'], ['blazer', 'blazer-klasik', 'bordo', { u: 'kadife' }], ['pantolon', 'pantolon-kumas', 'siyah'], ['loafer', 'loafer-puskullu', 'siyah']], n: 'Tek parlak nokta bordo kadife; siyah ona sahne kuruyor.' },

  { ad: 'İpek Akşam', g: 'k', m: '12', s: ['şık', 'gösterişli', 'zarif'], l: [['elbisemaxi', 'maxi-saten', 'zümrüt'], ['topuklu', 'topuklu-bantli', 'siyah'], ['canta', 'canta-abiye', 'siyah'], ['kupe', 'kupe-sallanti', 'altın']], n: 'Zümrüt saten tek başına yeter; siyah ve altın yalnızca çerçeve.' },
  { ad: 'Beyaz Gömlek', g: 'k', m: '12', s: ['sade', 'zarif', 'rahat'], l: [['gomlek', 'gomlek-bol', 'beyaz', { ic: 1 }], ['kot', 'kot-mom', 'mavi'], ['babet', 'babet-duz', 'siyah'], ['canta', 'canta-tote', 'taba']], n: 'Bol gömlek yüksek bele girince belin yeri belli olur.' },
  { ad: 'Kış Güneşi', g: 'k', m: '0', s: ['zarif', 'şık', 'klasik'], l: [['kazak', 'kazak-kalin', 'krem'], ['etekmidi', 'etekmidi-pileli', 'vizon', { u: 'saten' }], ['kaban', 'kaban-acik', 'deve'], ['cizme', 'cizme-topuklu', 'koyu kahve']], n: 'Kalın örgü ile akan saten yan yana gelince ikisi de daha güzel görünür.' },
  { ad: 'Trençkot Günü', g: 'k', m: '1', s: ['sade', 'klasik', 'zarif'], l: [['uzunkollu', 'uzunkol-klasik', 'beyaz', { d: 'cizgi-breton' }], ['pantolon', 'pantolon-genis', 'lacivert'], ['trenckot', 'trenc-uzun', 'bej'], ['loafer', 'loafer-deri', 'siyah']], n: 'Marin çizgi ile trençkot birbirini yıllardır tanıyor.' },
  { ad: 'Yaz Rüzgârı', g: 'k', m: '2', s: ['rahat', 'zarif', 'farklı'], l: [['elbisemaxi', 'maxi-askili', 'krem', { d: 'cicek-orta' }], ['sandalet', 'sandalet-capraz', 'taba'], ['sapka', 'sapka-hasir', ''], ['canta', 'canta-hobo', 'taba']], n: 'Çiçekli elbise yürürken güzel; hasır ve taba yazı tamamlıyor.' },
  { ad: 'Toplantı', g: 'k', m: '012', s: ['klasik', 'şık', 'karizmatik'], l: [['bluz', 'bluz-vyaka', 'krem', { ic: 1 }], ['blazer', 'blazer-kadin', 'siyah'], ['pantolon', 'pantolon-genis', 'koyu gri'], ['topuklu', 'topuklu-kalin', 'siyah']], n: 'Akan bluz keskin ceketi yumuşatıyor, bol paça duruşu uzatıyor.' },
  { ad: 'Puan ve Deri', g: 'k', m: '1', s: ['havalı', 'iddialı', 'farklı'], l: [['elbisemidi', 'midi-klos', 'siyah', { d: 'puan-orta' }], ['dericeket', 'deri-kadin', 'siyah'], ['bot', 'bot-topuklu', 'siyah'], ['capraz', 'capraz-zincir', 'kırmızı']], n: 'Uslu puantiyeye deri ceket biraz yaramazlık katıyor; kırmızı çanta son söz.' },
  { ad: 'Pazar Yürüyüşü', g: 'k', m: '012', s: ['spor', 'rahat', 'sade'], l: [['sweatshirt', 'sweat-klasik', 'adaçayı'], ['tayt', 'tayt-uzun', 'siyah'], ['kosu', 'kosu-file', 'beyaz'], ['capraz', 'capraz-bel', 'siyah']], n: 'Bol üst, dar alt. Rahat ama özenli.' },
  { ad: 'Kutlama', g: 'k', m: '01', s: ['gösterişli', 'iddialı', 'şık'], l: [['elbisemini', 'mini-kruvaze', 'bordo'], ['topuklu', 'topuklu-stiletto', 'siyah'], ['capraz', 'capraz-kapitone', 'siyah'], ['kupe', 'kupe-halka', 'altın']], n: 'Bordo gece ışığında derinleşir; altın küpe yüzü aydınlatır.' },
  { ad: 'Örtülü Zarafet', g: 'k', m: '01', s: ['zarif', 'sade', 'klasik'], l: [['sal', 'sal-basortusu', 'vizon'], ['tunik', 'tunik-klasik', 'kırık beyaz'], ['trenckot', 'trenc-uzun', 'taş'], ['pantolon', 'pantolon-genis', 'kahverengi'], ['loafer', 'loafer-deri', 'koyu kahve']], n: 'Aynı sıcak ailenin açıktan koyuya inen tonları; hiçbir şey bağırmıyor.' },
  { ad: 'Renkli Örgü', g: 'k', m: '01', s: ['farklı', 'rahat', 'havalı'], l: [['kazak', 'kazak-sac', 'hardal'], ['kot', 'kot-duz', 'koyu mavi'], ['bot', 'bot-suet', 'deve'], ['bere', 'bere-klasik', 'krem']], n: 'Hardal, denimin mavisine karşı kendiliğinden parlıyor.' }
];
const Ornek = (() => {
  const hazir = new Map();
  /* [tür, model, renk, ek] → eksiksiz parça */
  function parca([sekil, m, renk, ek = {}]) {
    let p = K.yeni(sekil, m); const hex = B.RENK;
    if (renk && K.metalMi(sekil)) p = { ...p, metal: renk, renk, hex: K.METAL_HEX[renk] }; else if (renk) p = { ...p, renk, hex: hex[renk] };
    if (ek.d) p = K.desenKoy(p, ek.d, ek.h ? hex[ek.h] : '');
    if (ek.u) { const k = K.kumaslar(sekil, p.model).find(x => x[0] === ek.u); if (k) p = { ...p, doku: k[0], kumas: k[2] }; }
    return B.temizle(K.adla(p));
  }
  /* İstenen giyim, stil ve havaya uyan örnekler, en uygunu önce */
  function sec({ tarz = '', stiller = [], sicak = 2 }) {
    const g = /kadın/.test(tarz) ? 'k' : /erkek/.test(tarz) ? 'e' : '', m = sicak >= 3 ? '2' : sicak === 2 ? '1' : '0';
    const l = ORNEKLER.map((o, i) => [i, o, (o.m.includes(m) ? 2 : 0) + stiller.filter(s => o.s.includes(s)).length * 3]).filter(([, o]) => !g || o.g === g).filter(([, o], _, a) => o.m.includes(m) || !a.some(x => x[1].m.includes(m)));
    const s = l.sort((a, b) => b[2] - a[2] || a[0] - b[0]).map(x => x[0]); if (g) return s;
    const e = s.filter(i => ORNEKLER[i].g === 'e'), k = s.filter(i => ORNEKLER[i].g === 'k'), y = []; for (let i = 0; i < Math.max(e.length, k.length); i++) { if (e[i] !== undefined) y.push(e[i]); if (k[i] !== undefined) y.push(k[i]); } return y; // giyim belirtilmediyse sırayla ikisinden
  }
  /* Ekrandaki kombinle aynı biçimde; parçalar "fikir" olarak durur */
  function sonuc(i) {
    if (!hazir.has(i)) { const o = ORNEKLER[i]; hazir.set(i, o.l.map((x, n) => ({ kod: 'FİKİR' + (n + 1), fikir: B.ozet(parca(x)), nasil: x[3]?.ic ? 'pantolonun içinde' : '', icinde: !!x[3]?.ic }))); }
    const o = ORNEKLER[i]; return { ornek: true, ad: o.ad, stil: o.s[0], neden: o.n, parcalar: hazir.get(i).map(x => ({ ...x })) };
  }
  /* Örneklerdeki parçalar, her biri bir kez: dolapta hiç olmayan bölümü bunlar tamamlar */
  const havuzlar = new Map();
  function havuz(g) {
    if (!havuzlar.has(g)) { const l = [], im = new Set(); for (const o of ORNEKLER) if (!g || o.g === g) for (const x of o.l) { const a = x.slice(0, 3).join('|'); if (!im.has(a)) { im.add(a); l.push({ ...parca(x), kod: 'FİKİR' + (101 + l.length), fikir: true }); } } havuzlar.set(g, l); }
    return havuzlar.get(g);
  }
  return { parca, sec, sonuc, havuz };
})();
