/* Simulated live stock service.
   In production this would call each retailer's inventory API for the
   selected mall. Here, per-mall stock is generated from a deterministic
   hash so every mall carries genuinely different availability — and some
   pieces are simply sold out where you are. */
(function () {
  'use strict';

  const { MALLS, CATALOG } = window.EnsembleData;

  /* Small deterministic PRNG seeded from a string (xmur3 + mulberry32). */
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

  const SIZES = {
    apparel: ['XS', 'S', 'M', 'L', 'XL'],
    shoes: ['36', '37', '38', '39', '40', '41'],
    one: ['One size'],
  };

  function sizeSetFor(category) {
    if (category === 'shoes') return SIZES.shoes;
    if (category === 'bag' || category === 'accessory') return SIZES.one;
    return SIZES.apparel;
  }

  /* Build the full stock picture for one mall:
     Map(itemId → { storeBrand, floor, sizes: {label: qty}, total }). */
  function buildMallInventory(mall) {
    const inventory = new Map();
    for (const store of mall.stores) {
      const items = CATALOG.filter((it) => it.brand === store.brand);
      for (const item of items) {
        const rand = seeded(`${mall.id}|${store.brand}|${item.id}`);
        if (rand() < 0.28) continue; // sold out at this mall
        const labels = sizeSetFor(item.category);
        const sizes = {};
        let total = 0;
        for (const label of labels) {
          const qty = labels.length === 1
            ? 1 + Math.floor(rand() * 6)
            : Math.floor(rand() * 3.4);
          if (qty > 0) { sizes[label] = qty; total += qty; }
        }
        if (total === 0) { sizes[labels[0]] = 1; total = 1; }
        inventory.set(item.id, { storeBrand: store.brand, floor: store.floor, sizes, total });
      }
    }
    return inventory;
  }

  /* Async facade with realistic latency, so the UI can show the
     store-by-store check honestly. */
  function checkMallStock(mallId, onProgress) {
    const mall = MALLS.find((m) => m.id === mallId);
    if (!mall) return Promise.reject(new Error('Unknown mall: ' + mallId));

    return new Promise((resolve) => {
      const perStore = 160 + Math.random() * 120;
      mall.stores.forEach((store, i) => {
        setTimeout(() => {
          if (onProgress) onProgress(store, i + 1, mall.stores.length);
        }, perStore * (i + 1));
      });
      setTimeout(() => {
        resolve({ mall, inventory: buildMallInventory(mall), checkedAt: new Date() });
      }, perStore * (mall.stores.length + 1) + 200);
    });
  }

  window.EnsembleStock = { checkMallStock };
})();
