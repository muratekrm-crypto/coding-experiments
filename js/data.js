/* Demo data: five Istanbul malls, eight fictional boutiques, and a
   ~40-piece catalogue. Inventory per mall is generated deterministically
   in stock.js so every mall genuinely differs. */
(function () {
  'use strict';

  const BRANDS = {
    loom:     { name: 'Maison Loom',  vibe: 'elevated womenswear' },
    nord:     { name: 'Atelier Nord', vibe: 'sharp minimalism' },
    cinder:   { name: 'Cinder',      vibe: 'street & sport' },
    vela:     { name: 'Vela',        vibe: 'footwear' },
    forma:    { name: 'Forma',       vibe: 'bags & leather' },
    marais:   { name: 'Rue Marais',  vibe: 'dresses & evening' },
    kestane:  { name: 'Kestane',     vibe: 'knitwear' },
    solstice: { name: 'Solstice',    vibe: 'accessories' },
  };

  /* Small deterministic PRNG seeded from a string (xmur3 + mulberry32).
     Shared with stock.js so mall lineups and inventory stay stable
     between visits — but genuinely differ mall to mall. */
  function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    let a = (h ^= h >>> 16) >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Istanbul's shopping malls — both sides of the Bosphorus. */
  const MALL_LIST = [
    // European side
    { id: 'zorlu', name: 'Zorlu Center', district: 'Beşiktaş', side: 'european' },
    { id: 'akmerkez', name: 'Akmerkez', district: 'Etiler', side: 'european' },
    { id: 'istinye', name: 'İstinye Park', district: 'Sarıyer', side: 'european' },
    { id: 'vadistanbul', name: 'Vadistanbul', district: 'Sarıyer', side: 'european' },
    { id: 'skyland', name: 'Skyland İstanbul', district: 'Sarıyer', side: 'european' },
    { id: 'kanyon', name: 'Kanyon', district: 'Levent', side: 'european' },
    { id: 'metrocity', name: 'Metrocity', district: 'Levent', side: 'european' },
    { id: 'ozdilekpark', name: 'Özdilek Park', district: 'Levent', side: 'european' },
    { id: 'sapphire', name: 'Sapphire Çarşı', district: 'Levent', side: 'european' },
    { id: 'cevahir', name: 'İstanbul Cevahir', district: 'Şişli', side: 'european' },
    { id: 'citys', name: "City's Nişantaşı", district: 'Nişantaşı', side: 'european' },
    { id: 'trump', name: 'Trump Towers Mall', district: 'Mecidiyeköy', side: 'european' },
    { id: 'profilo', name: 'Profilo AVM', district: 'Mecidiyeköy', side: 'european' },
    { id: 'astoria', name: 'Astoria', district: 'Esentepe', side: 'european' },
    { id: 'galataport', name: 'Galataport', district: 'Karaköy', side: 'european' },
    { id: 'demiroren', name: 'Demirören İstiklal', district: 'Beyoğlu', side: 'european' },
    { id: 'historia', name: 'Historia', district: 'Fatih', side: 'european' },
    { id: 'forumist', name: 'Forum İstanbul', district: 'Bayrampaşa', side: 'european' },
    { id: 'isfanbul', name: 'İsfanbul', district: 'Eyüpsultan', side: 'european' },
    { id: 'axis', name: 'Axis İstanbul', district: 'Kağıthane', side: 'european' },
    { id: 'venezia', name: 'Venezia Mega Outlet', district: 'Gaziosmanpaşa', side: 'european' },
    { id: 'moi', name: 'Mall of İstanbul', district: 'Başakşehir', side: 'european' },
    { id: 'outlet212', name: '212 İstanbul Power Outlet', district: 'Bağcılar', side: 'european' },
    { id: 'arenapark', name: 'ArenaPark', district: 'Güneşli', side: 'european' },
    { id: 'galleria', name: 'Galleria Ataköy', district: 'Ataköy', side: 'european' },
    { id: 'capacity', name: 'Capacity', district: 'Bakırköy', side: 'european' },
    { id: 'carousel', name: 'Carousel', district: 'Bakırköy', side: 'european' },
    { id: 'marmaraforum', name: 'Marmara Forum', district: 'Bakırköy', side: 'european' },
    { id: 'aquaflorya', name: 'Aqua Florya', district: 'Florya', side: 'european' },
    { id: 'olivium', name: 'Olivium Outlet Center', district: 'Zeytinburnu', side: 'european' },
    { id: 'starcity', name: 'Starcity Outlet', district: 'Yenibosna', side: 'european' },
    { id: 'akbati', name: 'Akbatı', district: 'Esenyurt', side: 'european' },
    { id: 'marmarapark', name: 'Marmara Park', district: 'Esenyurt', side: 'european' },
    { id: 'torium', name: 'Torium', district: 'Esenyurt', side: 'european' },
    { id: 'perlavista', name: 'Perlavista', district: 'Beylikdüzü', side: 'european' },
    // Asian side
    { id: 'akasya', name: 'Akasya', district: 'Üsküdar', side: 'asian' },
    { id: 'emaar', name: 'Emaar Square', district: 'Üsküdar', side: 'asian' },
    { id: 'capitol', name: 'Capitol', district: 'Altunizade', side: 'asian' },
    { id: 'nautilus', name: 'Tepe Nautilus', district: 'Kadıköy', side: 'asian' },
    { id: 'optimum', name: 'Optimum Outlet', district: 'Ataşehir', side: 'asian' },
    { id: 'watergarden', name: 'Watergarden', district: 'Ataşehir', side: 'asian' },
    { id: 'brandium', name: 'Brandium', district: 'Ataşehir', side: 'asian' },
    { id: 'metropol', name: 'Metropol İstanbul', district: 'Ataşehir', side: 'asian' },
    { id: 'palladium', name: 'Palladium', district: 'Ataşehir', side: 'asian' },
    { id: 'buyaka', name: 'Buyaka', district: 'Ümraniye', side: 'asian' },
    { id: 'meydan', name: 'Meydan İstanbul', district: 'Ümraniye', side: 'asian' },
    { id: 'canpark', name: 'Canpark', district: 'Ümraniye', side: 'asian' },
    { id: 'hilltown', name: 'Hilltown', district: 'Küçükyalı', side: 'asian' },
    { id: 'maltepepark', name: 'Maltepe Park', district: 'Maltepe', side: 'asian' },
    { id: 'piazzamaltepe', name: 'Piazza Maltepe', district: 'Maltepe', side: 'asian' },
    { id: 'istmarina', name: 'İstMarina', district: 'Kartal', side: 'asian' },
    { id: 'anatolium', name: 'Anatolium Marmara', district: 'Kartal', side: 'asian' },
    { id: 'pendorya', name: 'Pendorya', district: 'Pendik', side: 'asian' },
    { id: 'neomarin', name: 'Neomarin', district: 'Pendik', side: 'asian' },
    { id: 'viaport', name: 'Viaport Asia', district: 'Kurtköy', side: 'asian' },
    { id: 'viamarina', name: 'Via Port Marina', district: 'Tuzla', side: 'asian' },
  ];

  /* Each mall gets its own deterministic boutique lineup (5–8 of our
     8 partner brands) and floor plan, so no two malls shop the same. */
  const FLOOR_SCHEMES = [
    ['B1', 'GF', '1F', '2F'],
    ['G', 'L1', 'L2', 'L3'],
    ['1', '2', '3'],
    ['GF', '1F', '2F', '3F'],
  ];
  const BRAND_IDS = Object.keys(BRANDS);

  const MALLS = MALL_LIST.map((m) => {
    const rand = seeded('lineup|' + m.id);
    const scheme = FLOOR_SCHEMES[Math.floor(rand() * FLOOR_SCHEMES.length)];
    const shuffled = BRAND_IDS
      .map((b) => ({ b, k: rand() }))
      .sort((x, y) => x.k - y.k)
      .map((x) => x.b);
    const count = 5 + Math.floor(rand() * 4);
    const stores = shuffled.slice(0, Math.min(count, BRAND_IDS.length)).map((brand) => ({
      brand,
      floor: scheme[Math.floor(rand() * scheme.length)],
    }));
    return Object.assign({}, m, { stores });
  });

  /* category: top | bottom | dress | outerwear | shoes | bag | accessory
     styles:   casual | smart | evening | sport */
  const CATALOG = [
    // Maison Loom
    { id: 'ml1', brand: 'loom', name: 'Silk Wrap Blouse', category: 'top', hex: '#F3EFE6', colorName: 'ivory', neutral: true, styles: ['smart', 'evening'], price: 2450 },
    { id: 'ml2', brand: 'loom', name: 'High-Rise Palazzo Trouser', category: 'bottom', hex: '#23242C', colorName: 'ink navy', neutral: true, styles: ['smart', 'evening'], price: 2900 },
    { id: 'ml3', brand: 'loom', name: 'Cropped Tweed Jacket', category: 'outerwear', hex: '#C7B9A5', colorName: 'oat', neutral: true, styles: ['smart'], price: 4800 },
    { id: 'ml4', brand: 'loom', name: 'Satin Slip Skirt', category: 'bottom', hex: '#722F37', colorName: 'merlot', neutral: false, styles: ['evening', 'smart'], price: 2200 },
    { id: 'ml5', brand: 'loom', name: 'Belted Trench', category: 'outerwear', hex: '#A9906E', colorName: 'camel', neutral: true, styles: ['smart', 'casual'], price: 5600 },
    // Atelier Nord
    { id: 'an1', brand: 'nord', name: 'Boxy Poplin Shirt', category: 'top', hex: '#FBFAF7', colorName: 'white', neutral: true, styles: ['casual', 'smart'], price: 1650 },
    { id: 'an2', brand: 'nord', name: 'Tapered Wool Trouser', category: 'bottom', hex: '#3A3D3F', colorName: 'graphite', neutral: true, styles: ['smart'], price: 2750 },
    { id: 'an3', brand: 'nord', name: 'Longline Coat', category: 'outerwear', hex: '#2E2A26', colorName: 'espresso', neutral: true, styles: ['smart'], price: 6200 },
    { id: 'an4', brand: 'nord', name: 'Rib Tank', category: 'top', hex: '#1B1B1B', colorName: 'black', neutral: true, styles: ['casual'], price: 850 },
    { id: 'an5', brand: 'nord', name: 'Wide-Leg Denim', category: 'bottom', hex: '#46617E', colorName: 'mid-wash denim', neutral: true, styles: ['casual'], price: 1950 },
    { id: 'an6', brand: 'nord', name: 'Half-Zip Merino', category: 'top', hex: '#5C6B57', colorName: 'sage', neutral: false, styles: ['casual', 'smart'], price: 2400 },
    // Cinder
    { id: 'ci1', brand: 'cinder', name: 'Oversized Hoodie', category: 'top', hex: '#8A8E94', colorName: 'slate', neutral: true, styles: ['casual', 'sport'], price: 1400 },
    { id: 'ci2', brand: 'cinder', name: 'Cargo Pant', category: 'bottom', hex: '#6A6A45', colorName: 'olive', neutral: false, styles: ['casual', 'sport'], price: 1700 },
    { id: 'ci3', brand: 'cinder', name: 'Coach Jacket', category: 'outerwear', hex: '#22303F', colorName: 'midnight', neutral: true, styles: ['casual', 'sport'], price: 2600 },
    { id: 'ci4', brand: 'cinder', name: 'Graphic Tee', category: 'top', hex: '#EDE6D6', colorName: 'bone', neutral: true, styles: ['casual'], price: 750 },
    { id: 'ci5', brand: 'cinder', name: 'Pleated Track Skirt', category: 'bottom', hex: '#1E1E22', colorName: 'black', neutral: true, styles: ['casual', 'sport'], price: 1300 },
    { id: 'ci6', brand: 'cinder', name: 'Puffer Vest', category: 'outerwear', hex: '#7A2B23', colorName: 'brick', neutral: false, styles: ['casual', 'sport'], price: 2900 },
    // Vela
    { id: 've1', brand: 'vela', name: 'Leather Ballet Flat', category: 'shoes', hex: '#1C1A18', colorName: 'black', neutral: true, styles: ['smart', 'casual'], price: 2300 },
    { id: 've2', brand: 'vela', name: 'Suede Loafer', category: 'shoes', hex: '#6E4A2F', colorName: 'chestnut', neutral: false, styles: ['smart', 'casual'], price: 3100 },
    { id: 've3', brand: 'vela', name: 'Retro Runner', category: 'shoes', hex: '#D8D3C8', colorName: 'ecru', neutral: true, styles: ['casual', 'sport'], price: 2700 },
    { id: 've4', brand: 'vela', name: 'Heeled Ankle Boot', category: 'shoes', hex: '#5A2A30', colorName: 'oxblood', neutral: false, styles: ['evening', 'smart'], price: 3900 },
    { id: 've5', brand: 'vela', name: 'Strappy Sandal', category: 'shoes', hex: '#C4A15E', colorName: 'champagne', neutral: false, styles: ['evening'], price: 2500 },
    { id: 've6', brand: 'vela', name: 'Court Sneaker', category: 'shoes', hex: '#F2F0EA', colorName: 'white', neutral: true, styles: ['casual'], price: 2100 },
    // Forma
    { id: 'fo1', brand: 'forma', name: 'Structured Tote', category: 'bag', hex: '#201D1A', colorName: 'black', neutral: true, styles: ['smart', 'casual'], price: 4200 },
    { id: 'fo2', brand: 'forma', name: 'Saddle Crossbody', category: 'bag', hex: '#8B5A33', colorName: 'tan', neutral: false, styles: ['casual', 'smart'], price: 3600 },
    { id: 'fo3', brand: 'forma', name: 'Evening Clutch', category: 'bag', hex: '#232E45', colorName: 'sapphire', neutral: false, styles: ['evening'], price: 2800 },
    { id: 'fo4', brand: 'forma', name: 'Slim Leather Belt', category: 'accessory', hex: '#26221E', colorName: 'dark brown', neutral: true, styles: ['smart', 'casual'], price: 900 },
    { id: 'fo5', brand: 'forma', name: 'Micro Shoulder Bag', category: 'bag', hex: '#7E2F38', colorName: 'oxblood', neutral: false, styles: ['evening', 'smart'], price: 3300 },
    // Rue Marais
    { id: 'rm1', brand: 'marais', name: 'Bias-Cut Midi Dress', category: 'dress', hex: '#2E4638', colorName: 'forest', neutral: false, styles: ['evening', 'smart'], price: 3800 },
    { id: 'rm2', brand: 'marais', name: 'Linen Shirt Dress', category: 'dress', hex: '#D9CDB8', colorName: 'sand', neutral: true, styles: ['casual', 'smart'], price: 2600 },
    { id: 'rm3', brand: 'marais', name: 'Velvet Column Gown', category: 'dress', hex: '#3B2141', colorName: 'aubergine', neutral: false, styles: ['evening'], price: 5200 },
    { id: 'rm4', brand: 'marais', name: 'Polka Wrap Dress', category: 'dress', hex: '#27303E', colorName: 'navy', neutral: true, styles: ['smart', 'casual'], price: 2900 },
    // Kestane
    { id: 'ke1', brand: 'kestane', name: 'Chunky Roll-Neck', category: 'top', hex: '#B07A45', colorName: 'caramel', neutral: false, styles: ['casual'], price: 2200 },
    { id: 'ke2', brand: 'kestane', name: 'Merino Cardigan', category: 'top', hex: '#7D8CA3', colorName: 'dusty blue', neutral: false, styles: ['casual', 'smart'], price: 2500 },
    { id: 'ke3', brand: 'kestane', name: 'Knit Midi Skirt', category: 'bottom', hex: '#4A4440', colorName: 'dark taupe', neutral: true, styles: ['smart', 'casual'], price: 1900 },
    { id: 'ke4', brand: 'kestane', name: 'Mohair Scarf', category: 'accessory', hex: '#A34A33', colorName: 'rust', neutral: false, styles: ['casual'], price: 950 },
    { id: 'ke5', brand: 'kestane', name: 'Cable Vest', category: 'top', hex: '#E4DDCB', colorName: 'cream', neutral: true, styles: ['casual'], price: 1600 },
    // Solstice
    { id: 'so1', brand: 'solstice', name: 'Silk Twill Scarf', category: 'accessory', hex: '#C08A2E', colorName: 'saffron', neutral: false, styles: ['smart', 'evening'], price: 1200 },
    { id: 'so2', brand: 'solstice', name: 'Wide-Brim Wool Hat', category: 'accessory', hex: '#35302B', colorName: 'espresso', neutral: true, styles: ['smart', 'casual'], price: 1400 },
    { id: 'so3', brand: 'solstice', name: 'Gold Hoop Earrings', category: 'accessory', hex: '#C9A227', colorName: 'gold', neutral: false, styles: ['evening', 'smart', 'casual'], price: 800 },
    { id: 'so4', brand: 'solstice', name: 'Leather Gloves', category: 'accessory', hex: '#5E2630', colorName: 'burgundy', neutral: false, styles: ['smart', 'evening'], price: 1100 },
    { id: 'so5', brand: 'solstice', name: 'Tortoise Sunglasses', category: 'accessory', hex: '#6E4B2A', colorName: 'tortoise', neutral: false, styles: ['casual', 'smart'], price: 1500 },
  ];

  const CATEGORIES = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'bag', 'accessory'];
  const STYLES = [
    { id: 'casual', label: 'Everyday' },
    { id: 'smart', label: 'Workday' },
    { id: 'evening', label: 'Evening' },
    { id: 'sport', label: 'Active' },
  ];

  const SAMPLES = [
    { label: 'Saffron blouse', hex: '#C08A2E', category: 'top' },
    { label: 'Olive cargos', hex: '#6A6A45', category: 'bottom' },
    { label: 'Oxblood dress', hex: '#722F37', category: 'dress' },
  ];

  window.EnsembleData = { BRANDS, MALLS, CATALOG, CATEGORIES, STYLES, SAMPLES, seeded };
})();
