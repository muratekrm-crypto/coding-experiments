/* Colour science: hex/HSL conversion, palette extraction from a photo,
   and the harmony rules the stylist reasons with. */
(function () {
  'use strict';

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
    return { h: h * 360, s, l };
  }

  function hexToHsl(hex) {
    const { r, g, b } = hexToRgb(hex);
    return rgbToHsl(r, g, b);
  }

  function isNeutralHsl(hsl) {
    return hsl.s < 0.16 || hsl.l > 0.93 || hsl.l < 0.09;
  }

  /* Pick a legible glyph tone for a given ground colour. */
  function readableOn(hex) {
    const { r, g, b } = hexToRgb(hex);
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return lum > 0.6 ? 'rgba(20,17,14,.72)' : 'rgba(252,250,246,.88)';
  }

  /* Human-ish name for a colour, used in copy. */
  function describe(hsl) {
    if (hsl.l > 0.93) return 'white';
    if (hsl.l < 0.09) return 'black';
    if (hsl.s < 0.16) return hsl.l > 0.6 ? 'light grey' : 'charcoal';
    const h = hsl.h;
    const names = [
      [15, 'red'], [40, 'amber'], [65, 'yellow'], [95, 'lime'],
      [150, 'green'], [185, 'teal'], [215, 'sky blue'], [255, 'blue'],
      [290, 'violet'], [330, 'magenta'], [360, 'red'],
    ];
    let base = 'red';
    for (const [limit, name] of names) { if (h <= limit) { base = name; break; } }
    if (hsl.l < 0.28) return 'deep ' + base;
    if (hsl.l > 0.72) return 'pale ' + base;
    if (hsl.s < 0.35) return 'muted ' + base;
    return base;
  }

  /* Extract up to 4 candidate colours from an image element.
     Downsamples, buckets pixels, weights saturated + centre pixels,
     and drops paper-white background. */
  function extractPalette(img) {
    const size = 72;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const buckets = new Map();
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        if (data[i + 3] < 200) continue;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const hsl = rgbToHsl(r, g, b);
        if (hsl.l > 0.95) continue; // paper-white background
        const dx = x / size - 0.5, dy = y / size - 0.5;
        const centre = 1.25 - (dx * dx + dy * dy) * 2.4; // centre-weighted
        let weight = Math.max(0.05, centre) * (0.12 + hsl.s * hsl.s * 1.6);
        if (hsl.l > 0.85) weight *= 0.35; // bright, washed pixels are usually backdrop
        const key = `${Math.round(r / 24)}-${Math.round(g / 24)}-${Math.round(b / 24)}`;
        const bucket = buckets.get(key) || { r: 0, g: 0, b: 0, w: 0 };
        bucket.r += r * weight; bucket.g += g * weight; bucket.b += b * weight; bucket.w += weight;
        buckets.set(key, bucket);
      }
    }

    const ranked = [...buckets.values()].sort((a, b) => b.w - a.w).slice(0, 12)
      .map((b) => rgbToHex(b.r / b.w, b.g / b.w, b.b / b.w));

    // De-duplicate near-identical shades.
    const picks = [];
    for (const hex of ranked) {
      const hsl = hexToHsl(hex);
      const clash = picks.some((p) => {
        const q = hexToHsl(p);
        const dh = Math.min(Math.abs(q.h - hsl.h), 360 - Math.abs(q.h - hsl.h));
        return dh < 24 && Math.abs(q.l - hsl.l) < 0.14 && Math.abs(q.s - hsl.s) < 0.2;
      });
      if (!clash) picks.push(hex);
      if (picks.length === 4) break;
    }
    return picks.length ? picks : ['#8C8A86'];
  }

  /* The stylist's colour rules. Returns { score 0..1, reason }. */
  function harmony(userHex, itemHex, itemNeutral) {
    const u = hexToHsl(userHex);
    const c = hexToHsl(itemHex);
    const uNeutral = isNeutralHsl(u);
    const cNeutral = itemNeutral || isNeutralHsl(c);

    if (uNeutral && cNeutral) {
      const contrast = Math.abs(u.l - c.l);
      return contrast > 0.3
        ? { score: 0.86, reason: 'Tone-on-tone neutrals with crisp contrast' }
        : { score: 0.76, reason: 'Quiet tonal neutrals' };
    }
    if (cNeutral) {
      return { score: 0.88, reason: `A neutral anchor that lets your ${describe(u)} lead` };
    }
    if (uNeutral) {
      return { score: 0.85, reason: `A ${describe(c)} accent to lift your neutral piece` };
    }

    const d = Math.min(Math.abs(u.h - c.h), 360 - Math.abs(u.h - c.h));
    if (d <= 18) {
      return Math.abs(u.l - c.l) >= 0.18
        ? { score: 0.92, reason: 'Tonal dressing — same family, a deeper shade' }
        : { score: 0.68, reason: 'Same shade — wear with confidence' };
    }
    if (d <= 45) return { score: 0.84, reason: 'Analogous colours that sit naturally together' };
    if (d >= 150 && d <= 210) return { score: 0.9, reason: 'Complementary contrast — editorial and deliberate' };
    if (d >= 100 && d < 150) return { score: 0.72, reason: 'A fashion-forward triadic pairing' };
    return { score: 0.42, reason: 'An unexpected clash' };
  }

  window.EnsembleColor = {
    hexToHsl, hexToRgb, rgbToHex, rgbToHsl,
    isNeutralHsl, readableOn, describe, extractPalette, harmony,
  };
})();
