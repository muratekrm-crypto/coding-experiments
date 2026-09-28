// Painted shop fascias, enamel plates, posters and painted wall adverts, drawn on canvas atlases.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial } from "./ink.js";
import { rng, hashStr } from "./util.js";

const SERIF = "'IM Fell English', 'Source Serif 4', Georgia, 'DejaVu Serif', 'Times New Roman', serif";
const DISPLAY = "'Bodoni Moda', 'IM Fell English', Georgia, 'DejaVu Serif', serif";

// Period shop names by style (language of the street).
export const SHOP_NAMES = {
  vienna: ["KAFFEEHAUS", "DELIKATESSEN", "K. K. TABAK-TRAFIK", "BUCHHANDLUNG", "APOTHEKE ZUM ADLER", "WEIN & SPIRITUOSEN", "MODEWAREN", "UHREN & JUWELEN", "CONDITOREI", "HANDSCHUHE"],
  berlin: ["KOLONIALWAREN", "BÄCKEREI", "DESTILLATION", "ZIGARREN", "PAPIERWAREN", "APOTHEKE", "RESTAURANT", "HERRENMODEN", "KONDITOREI", "BIERHALLE"],
  sarajevo: ["DELIKATESSEN", "KAFANA", "APOTEKA", "BUCHHANDLUNG", "TABAK-TRAFIK", "HOTEL EUROPA", "MANUFAKTUR", "SPEZEREI"],
  belgrade: ["КАФАНА", "АПОТЕКА", "КЊИЖАРА", "ХОТЕЛ МОСКВА", "ПЕКАРА", "ДУВАН", "БАКАЛНИЦА", "ТРГОВИНА"],
  paris: ["CAFÉ", "BOULANGERIE", "PHARMACIE", "TABAC", "VINS & LIQUEURS", "ÉPICERIE FINE", "LIBRAIRIE", "CHAPELLERIE", "BOUCHERIE", "BRASSERIE"],
  london: ["TEA ROOMS", "CHEMIST", "TOBACCONIST", "STATIONER", "THE RED LION", "TAILOR & OUTFITTER", "BOOTMAKER", "NEWSAGENT", "GROCER", "HOSIER"],
  whitehall: ["NEWSAGENT", "TOBACCONIST", "TEA ROOMS", "CHEMIST"],
  petrograd: ["БУЛОЧНАЯ", "АПТЕКА", "ТАБАКЪ", "ЧАЙ И КОФЕ", "КНИЖНЫЙ МАГАЗИНЪ", "ГАСТРОНОМІЯ", "ТРАКТИРЪ", "ВИНА", "ПЕКАРНЯ"],
  ottoman: ["قهوه خانه", "PHARMACIE", "بقال", "LOKANTA", "اجزاخانه", "TÜTÜN", "كتبخانه", "BONMARCHÉ"],
  arab: ["قهوة", "خان", "عطار", "دكان"],
  hejaz: ["قهوة", "خان"],
  mudbrick: ["قهوة", "خان"],
  village: ["ESTAMINET", "BOULANGERIE", "CAFÉ", "ÉPICERIE", "MARÉCHAL-FERRANT", "TABAC"],
  balkan: ["КАФАНА", "ДУВАН", "БАКАЛНИЦА"],
};
const BOARD = [["#1c2a22", "#c9a24e", "#e8d6a0"], ["#141414", "#b89040", "#e6d8b0"], ["#3a1414", "#c0994a", "#ecdcb0"], ["#18202e", "#b8a060", "#e4dcc4"], ["#2e2418", "#a8844a", "#e8d4a4"], ["#d8d0bc", "#2a2420", "#1e1a16"], ["#e4dcc8", "#6a1a14", "#6a1a14"]];

// Atlas of fascia boards. names: array of strings. Returns { tex, mat, rect(name) → {uv:[u0,v0,u1,v1], aspect} }
const atlasCache = new Map();
export function signAtlas(names) {
  const list = [...new Set(names.filter(Boolean))].slice(0, 24);
  const key = list.join("|");
  if (atlasCache.has(key)) return atlasCache.get(key);
  const W = 1024, SH = 84, rows = Math.max(1, list.length);
  const H = Math.pow(2, Math.ceil(Math.log2(SH * rows)));
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#101010"; g.fillRect(0, 0, W, H);
  const rects = new Map();
  list.forEach((name, i) => {
    const h = hashStr(name);
    const r = rng(h);
    const [bg, rule, ink] = BOARD[h % BOARD.length];
    const y0 = i * SH;
    const rtl = /[؀-ۿ]/.test(name);
    const font = `${rtl ? 500 : 600} ${rtl ? 54 : 50}px ${rtl ? "'DejaVu Sans', 'Noto Naskh Arabic', 'Geeza Pro', 'Arial', sans-serif" : r() < 0.5 ? SERIF : DISPLAY}`;
    g.font = font;
    const spacing = rtl ? 0 : 6;
    const tw = g.measureText(name).width + spacing * name.length;
    const bw = Math.min(W - 4, Math.max(260, tw + 90));
    const x0 = (W - bw) / 2;
    g.fillStyle = bg; g.fillRect(x0, y0 + 4, bw, SH - 8);
    // weathering: streaks and chips
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,240,210"},${0.03 + r() * 0.05})`; g.fillRect(x0 + r() * bw, y0 + 4 + r() * (SH - 8), 2 + r() * 30, 1 + r() * 3); }
    g.strokeStyle = rule; g.lineWidth = 3; g.strokeRect(x0 + 7, y0 + 11, bw - 14, SH - 22);
    g.fillStyle = ink; g.textBaseline = "middle"; g.textAlign = "center";
    g.save();
    const scale = Math.min(1, (bw - 50) / tw);
    g.translate(W / 2, y0 + SH / 2 + 3);
    g.scale(scale, 1);
    if (spacing && "letterSpacing" in g) { g.letterSpacing = spacing + "px"; g.fillText(name, spacing / 2, 0); }
    else g.fillText(name, 0, 0);
    // gilt letters get a dark drop shadow
    g.restore();
    rects.set(name, { uv: [x0 / W, 1 - (y0 + SH - 4) / H, (x0 + bw) / W, 1 - (y0 + 4) / H], aspect: bw / (SH - 8) });
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = inkMaterial({ name: "signs:" + key.slice(0, 40), color: 0xffffff, map: tex, roughness: 0.55, hatch: 0.5, hatchAmt: 0.6, vertexColors: true, lineW: 0.5 });
  const out = { tex, mat, rect: (n) => rects.get(n) || rects.values().next().value, names: list };
  atlasCache.set(key, out);
  return out;
}

// Posters: an atlas of pasted bills (proclamations, theatre bills, adverts). 8 cells, 4 x 2.
const POSTER_TEXT = {
  de: [["BEKANNTMACHUNG", "An meine Völker!"], ["THEATER", "Heute Abend"], ["MOBILMACHUNG", "Allgemeine"], ["KONZERT", "Kursalon"], ["KRIEGSANLEIHE", "Zeichnet!"], ["VARIETÉ", "Apollo"], ["AUFRUF", ""], ["ODOL", ""]],
  fr: [["ORDRE DE MOBILISATION", "GÉNÉRALE"], ["ARMÉE DE PARIS", "Habitants de Paris"], ["THÉÂTRE", "Ce soir"], ["BYRRH", "Tonique"], ["EMPRUNT", "National"], ["AVIS", "Préfecture"], ["CIRQUE", "Médrano"], ["DUBONNET", ""]],
  en: [["YOUR COUNTRY", "NEEDS YOU"], ["PROCLAMATION", "By the King"], ["BOVRIL", ""], ["THEATRE ROYAL", "Tonight"], ["WAR LOAN", "Invest"], ["NOTICE", ""], ["PEARS' SOAP", ""], ["DAILY MAIL", "Latest"]],
  ru: [["МАНИФЕСТЪ", "Божiею милостiю"], ["ОБЪЯВЛЕНIЕ", ""], ["ТЕАТРЪ", "Сегодня"], ["ЗАЁМЪ", "Военный"], ["ПРИКАЗЪ", ""], ["ЦИРКЪ", "Чинизелли"], ["ВОЗЗВАНIЕ", ""], ["КИНЕМАТОГРАФЪ", ""]],
  sr: [["ПРОГЛАС", "Народу"], ["ОБЈАВА", ""], ["ПОЗОРИШТЕ", "Вечерас"], ["МОБИЛИЗАЦИЈА", "Општа"], ["BEKANNTMACHUNG", ""], ["KAFANA", ""], ["ОГЛАС", ""], ["ТЕАТАР", ""]],
  tr: [["ILAN", ""], ["بيان", "اعلان"], ["TİYATRO", ""], ["سفربرلك", ""], ["İKDAM", ""], ["AVIS", ""], ["اعلان", ""], ["TANİN", ""]],
};
export function posterAtlas(lang = "de") {
  const key = "posters:" + lang;
  if (atlasCache.has(key)) return atlasCache.get(key);
  const W = 1024, H = 1024, cw = 256, ch = 512;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const texts = POSTER_TEXT[lang] || POSTER_TEXT.de;
  const r = rng(hashStr(key));
  const cells = [];
  for (let i = 0; i < 8; i++) {
    const x0 = (i % 4) * cw, y0 = Math.floor(i / 4) * ch;
    const paper = ["#e6dcc4", "#d8ccb0", "#e8e0cc", "#cfc2a0", "#c8b89a"][i % 5];
    const accent = ["#1a1612", "#7a1e16", "#1c2a44", "#1a1612"][i % 4];
    g.fillStyle = paper; g.fillRect(x0 + 6, y0 + 6, cw - 12, ch - 12);
    const [t1, t2] = texts[i];
    const rtl = /[؀-ۿ]/.test(t1);
    g.fillStyle = accent; g.textAlign = "center"; g.textBaseline = "top";
    let y = y0 + 34;
    if (i === 0 || i === 1) {
      // proclamation: an eagle-like crest and dense columns of text
      g.beginPath(); g.ellipse(x0 + cw / 2, y + 30, 26, 30, 0, 0, Math.PI * 2); g.fill();
      g.fillRect(x0 + cw / 2 - 60, y + 22, 120, 10);
      y += 76;
    }
    g.font = `700 ${Math.min(34, (cw - 30) / Math.max(4, t1.length) * 1.7)}px ${rtl ? "'DejaVu Sans', sans-serif" : DISPLAY}`;
    g.fillText(t1, x0 + cw / 2, y); y += 46;
    if (t2) { g.font = `italic 24px ${SERIF}`; g.fillText(t2, x0 + cw / 2, y); y += 38; }
    g.fillStyle = "rgba(30,26,22,0.8)";
    const lines = i < 2 ? 22 : 6 + Math.floor(r() * 5);
    for (let k = 0; k < lines && y < y0 + ch - 40; k++) { const lw = (cw - 60) * (0.6 + r() * 0.4); g.fillRect(x0 + (cw - lw) / 2, y, lw, i < 2 ? 5 : 8); y += i < 2 ? 14 : 22; }
    // paste wrinkles, tears, soot
    for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(${r() < 0.5 ? "40,30,20" : "255,250,235"},${0.03 + r() * 0.06})`; g.fillRect(x0 + 6 + r() * (cw - 12), y0 + 6 + r() * (ch - 12), 2 + r() * 20, 1 + r() * 2); }
    const tear = r() * (cw - 40);
    g.fillStyle = "#101010"; g.beginPath(); g.moveTo(x0 + 20 + tear, y0 + ch - 6); g.lineTo(x0 + 40 + tear, y0 + ch - 30 - r() * 30); g.lineTo(x0 + 60 + tear, y0 + ch - 6); g.fill();
    cells.push([x0 / W, 1 - (y0 + ch) / H, (x0 + cw) / W, 1 - y0 / H]);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = inkMaterial({ name: key, color: 0xffffff, map: tex, roughness: 0.9, hatch: 0.6, vertexColors: true, lineW: 0.3 });
  const out = { tex, mat, cells };
  atlasCache.set(key, out);
  return out;
}

// Large adverts painted on blank firewalls (the side walls left exposed by lower neighbours).
const WALL_ADS = {
  de: ["PERSIL", "ODOL", "KATHREINER", "MAGGI"], fr: ["BYRRH", "DUBONNET", "CHOCOLAT MENIER", "RIPOLIN"], en: ["BOVRIL", "PEARS' SOAP", "LIPTON'S TEA", "COLMAN'S"],
  ru: ["ТОВАРИЩЕСТВО", "ЭЙНЕМЪ", "ШУСТОВЪ", "ЗИНГЕРЪ"], sr: ["ВАЈФЕРТ", "СИНГЕР", "BATA", "ODOL"], tr: ["SINGER", "HACI BEKIR", "BON MARCHÉ", "TÜTÜN"],
};
export function wallAdAtlas(lang = "de") {
  const key = "wallads:" + lang;
  if (atlasCache.has(key)) return atlasCache.get(key);
  const W = 1024, H = 1024, ch = 256;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const names = WALL_ADS[lang] || WALL_ADS.de;
  const r = rng(hashStr(key));
  const cells = [];
  names.forEach((n, i) => {
    const y0 = i * ch;
    const bg = ["#6a2a1e", "#1e2a3a", "#2a3a2a", "#3a2a1a"][i % 4];
    g.fillStyle = bg; g.fillRect(0, y0, W, ch);
    g.strokeStyle = "#d8c8a0"; g.lineWidth = 10; g.strokeRect(18, y0 + 18, W - 36, ch - 36);
    g.fillStyle = "#e8dcc0"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `800 ${Math.min(150, (W - 120) / Math.max(3, n.length) * 1.75)}px ${DISPLAY}`;
    g.fillText(n, W / 2, y0 + ch / 2 + 6);
    // faded, flaking paint
    for (let k = 0; k < 1400; k++) { g.fillStyle = `rgba(${r() < 0.6 ? "150,140,120" : "20,16,12"},${0.05 + r() * 0.12})`; g.fillRect(r() * W, y0 + r() * ch, 3 + r() * 40, 2 + r() * 8); }
    cells.push([0, 1 - (y0 + ch) / H, 1, 1 - y0 / H]);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = inkMaterial({ name: key, color: 0xffffff, map: tex, roughness: 0.95, pattern: "plaster", hatch: 0.8, vertexColors: true, lineW: 0.3 });
  const out = { tex, mat, cells };
  atlasCache.set(key, out);
  return out;
}

export const LANG = { vienna: "de", berlin: "de", sarajevo: "de", belgrade: "sr", balkan: "sr", paris: "fr", village: "fr", london: "en", whitehall: "en", downing: "en", petrograd: "ru", ottoman: "tr", arab: "tr", hejaz: "tr", mudbrick: "tr" };
