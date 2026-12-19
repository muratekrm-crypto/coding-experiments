/* Garment glyphs — simple stroke silhouettes, tinted per item. */
(function () {
  'use strict';

  const PATHS = {
    top: 'M17 8l-3.5 4.5L5 16l5 7v17h28V23l5-7-8.5-3.5L31 8c-2 2.2-4.3 3.3-7 3.3S19 10.2 17 8Z',
    bottom: 'M14 8h20l4 32h-11l-3-19-3 19H10L14 8Z',
    dress: 'M18 6l-2 7 3 6-7 17c4 3 7.7 4.5 12 4.5S31.3 39 35 36l-7-17 3-6-2-7c-2 1.6-4 2.4-6 2.4S20 7.6 18 6Z',
    outerwear: 'M16 7l-4 4-4 20h8V17l2 25h12l2-25v14h8L36 11l-4-4-6-1.5L24 12l-2-6.5L16 7Z M24 12v30',
    shoes: 'M6 32c0-2 1-11 2-13 3 3 7 5 11 5 5 0 8 2 12 5 4 2.6 9 3 11 6v3H6v-6Z M6 35h36',
    bag: 'M12 18h24l3 22H9l3-22Z M17 18v-4a7 7 0 0 1 14 0v4',
    accessory: 'M24 9a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z M21 24.5c-2.5 5-3.5 9-2.5 14.5 M27 24.5c2.5 5 3.5 9 2.5 14.5',
  };

  const LABELS = {
    top: 'Top', bottom: 'Bottoms', dress: 'Dress', outerwear: 'Outerwear',
    shoes: 'Shoes', bag: 'Bag', accessory: 'Accessory',
  };

  function garmentSvg(category, stroke, size) {
    const d = PATHS[category] || PATHS.top;
    const s = size || 48;
    return `<svg class="garment" viewBox="0 0 48 48" width="${s}" height="${s}" aria-hidden="true">` +
      `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }

  /* A "fabric tile": the item's colour as ground, glyph inked on top in a
     legible tone, with a soft weave sheen. */
  function fabricTile(hex, category, size) {
    const stroke = window.EnsembleColor.readableOn(hex);
    const sheen = 'linear-gradient(135deg, rgba(255,255,255,.16), rgba(255,255,255,0) 45%, rgba(0,0,0,.10))';
    return `<div class="card__visual" style="background:${sheen}, ${hex}">${garmentSvg(category, stroke, size || 74)}</div>`;
  }

  window.EnsembleIcons = { garmentSvg, fabricTile, LABELS };
})();
