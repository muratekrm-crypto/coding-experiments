/* The stylist brain: pairs the user's piece with in-stock candidates.
   Score = what-goes-with-what (category) + colour harmony + occasion fit.
   Only items present in the selected mall's inventory are considered. */
(function () {
  'use strict';

  const { CATALOG, BRANDS } = window.EnsembleData;
  const { harmony } = window.EnsembleColor;

  /* How strongly each category completes the user's piece. */
  const PAIRING = {
    top:       { bottom: 1.0, outerwear: 0.9, shoes: 0.85, bag: 0.7, accessory: 0.6 },
    bottom:    { top: 1.0, outerwear: 0.85, shoes: 0.9, bag: 0.65, accessory: 0.55 },
    dress:     { shoes: 1.0, outerwear: 0.95, bag: 0.85, accessory: 0.75 },
    outerwear: { top: 0.95, bottom: 0.9, dress: 0.85, shoes: 0.8, bag: 0.6, accessory: 0.6 },
    shoes:     { bottom: 0.95, dress: 0.9, top: 0.85, bag: 0.8, outerwear: 0.7, accessory: 0.5 },
    bag:       { shoes: 0.85, dress: 0.8, top: 0.75, outerwear: 0.7, bottom: 0.7, accessory: 0.6 },
    accessory: { top: 0.85, dress: 0.85, outerwear: 0.8, bottom: 0.7, shoes: 0.7, bag: 0.6 },
  };

  const CATEGORY_VERB = {
    bottom: 'to wear with it', top: 'to wear with it', dress: 'to build around it',
    outerwear: 'to layer over it', shoes: 'to ground the look',
    bag: 'to carry it off', accessory: 'to finish the look',
  };

  /**
   * @param {{hex: string, category: string, style: string|null}} userItem
   * @param {Map} inventory  itemId → { storeBrand, floor, sizes, total }
   * @returns ranked matches with reasons and stock details
   */
  function buildMatches(userItem, inventory) {
    const results = [];
    for (const item of CATALOG) {
      const stock = inventory.get(item.id);
      if (!stock) continue; // not on the shelf in this mall — never shown
      const catWeight = (PAIRING[userItem.category] || {})[item.category];
      if (!catWeight) continue; // same category as the user's piece

      const colour = harmony(userItem.hex, item.hex, item.neutral);
      const styleScore = userItem.style
        ? (item.styles.includes(userItem.style) ? 1 : 0.5)
        : 0.85;

      const score = catWeight * 0.45 + colour.score * 0.45 + styleScore * 0.10;
      if (score < 0.56) continue;

      results.push({
        item,
        brand: BRANDS[item.brand],
        stock,
        score,
        matchPct: Math.min(99, Math.round(score * 100)),
        reason: colour.reason + ' — ' + (CATEGORY_VERB[item.category] || 'to complete it'),
      });
    }
    results.sort((a, b) => b.score - a.score);

    /* Greedy re-rank with a small repeat-category penalty, so the board
       reads like a styled look (shoes AND a bag AND a layer), not twelve
       of the same thing. */
    const picked = [];
    const seen = {};
    const pool = [...results];
    while (pool.length && picked.length < 12) {
      let bestI = 0, bestV = -Infinity;
      for (let i = 0; i < pool.length; i++) {
        const v = pool[i].score - 0.045 * (seen[pool[i].item.category] || 0);
        if (v > bestV) { bestV = v; bestI = i; }
      }
      const m = pool.splice(bestI, 1)[0];
      seen[m.item.category] = (seen[m.item.category] || 0) + 1;
      picked.push(m);
    }
    return picked;
  }

  window.EnsembleMatcher = { buildMatches };
})();
