// Engraved portraits of the characters, rendered from the films' 3D busts (dev/portrait.html).
// Usage: node tools/portraits.js [--sizes list] [ids...]
//          -> assets/img/people/<id>.jpg (720x900) and the smaller versions the pages choose from
//             (see SIZES); --sizes limits a run to some of them, e.g. --sizes xs,xxs ('plate' is
//             the 720 one)
//        node tools/portraits.js --sheet <out.png> [ids...]   -> a contact sheet for review
// Needs the local server on 127.0.0.1:8765 (python3 -m http.server 8765 --bind 127.0.0.1), and
// python3 with Pillow for the reductions.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

// per character: who (id or {id, hat, glasses, shades, acc}), face (+1 turned to frame-right), framing
const SPEC = {
  hitler: { who: { id: 'hitler', hat: 'none' }, face: 1 },
  churchill: { who: { id: 'churchill', hat: 'none' }, face: -1 },
  roosevelt: { who: { id: 'roosevelt', hat: 'none' }, face: 1 },
  stalin: { who: { id: 'stalin', hat: 'none' }, face: -1 },
  lenin: { who: { id: 'lenin', hat: 'none' }, face: 1 },
  mussolini: { who: { id: 'mussolini', hat: 'none' }, face: 1 },
  hirohito: { who: { id: 'hirohito', hat: 'none' }, face: -1, asian: true },
  tojo: { who: { id: 'tojo', hat: 'none' }, face: 1, asian: true },
  goering: { who: { id: 'goering', hat: 'peaked' }, face: -1 },
  goebbels: { who: { id: 'goebbels', hat: 'none' }, face: 1 },
  himmler: { who: { id: 'himmler', hat: 'none' }, face: 1 },
  truman: { who: { id: 'truman', hat: 'none' }, face: -1 },
  de_gaulle: { who: { id: 'de_gaulle', hat: 'kepi' }, face: 1 },
  chiang: { who: { id: 'chiang', hat: 'none' }, face: -1, asian: true, extra: { tgtY: 7.28, dist: 10.5 } },
  eisenhower: { who: { id: 'eisenhower', hat: 'none' }, face: 1 },
  zhukov: { who: { id: 'zhukov', hat: 'peaked' }, face: 1 },
  montgomery: { who: { id: 'montgomery', hat: 'beret' }, face: -1 },
  macarthur: { who: { id: 'macarthur', hat: 'peaked_us', glasses: 'aviator', shades: true, glassesCol: '#b8a070', acc: ['pipe'] }, face: 1 },
  rommel: { who: { id: 'rommel', hat: 'peaked' }, face: -1 },
  yamamoto: { who: { id: 'yamamoto', hat: 'naval' }, face: 1, asian: true },
  chamberlain: { who: { id: 'chamberlain', hat: 'none' }, face: -1 },
  petain: { who: { id: 'petain', hat: 'kepi' }, face: 1 },
  franco: { who: { id: 'franco', hat: 'none' }, face: -1 },
  inonu: { who: { id: 'inonu', hat: 'none' }, face: 1 },
  ataturk: { who: { id: 'ataturk', hat: 'none' }, face: -1 },
};
const opts = (id, size) => {
  const s = SPEC[id];
  // head and shoulders inside the oval with a margin; the Asian macro model is smaller (frame
  // it lower and closer), a cap or kepi needs a little more room above
  const hat = s.who.hat && s.who.hat !== 'none';
  const frame = s.asian ? { tgtY: 7.32 + (hat ? 0.1 : 0), dist: 11.3 + (hat ? 0.4 : 0) } : { tgtY: 7.65 + (hat ? 0.1 : 0), dist: 12.8 + (hat ? 0.4 : 0) };
  // under a peak the key light comes in lower, so the eyes are not lost in the shadow
  const key = hat ? { key: { dir: [-0.7 * s.face, 0.2, 0.68] } } : {};
  return Object.assign({ who: s.who, face: s.face, yaw: 0.3, style: 'engrave', size }, frame, key, s.extra || {});
};

// The smaller versions are scaled down from a larger plate with a Lanczos filter (engraving lines
// drawn at those sizes break up into contour waves). The site uses two families of them, never
// mixed in one srcset, because Chrome takes any larger candidate it already has in its cache and
// scales it down itself, and engraved lines scaled down by much break into moiré bands:
//  - engraved: _m 432 and the 720 plate for the profile page, _s 288 and the plate for the large
//    cards of the featured five (in their 210 px _s shows the lines about 1.7 px apart, close
//    enough to blend smoothly; coarser lines beat into bands at that size). _m and _s are drawn
//    at twice their size, scaled down and sharpened a little to give the lines back the contrast
//    the reduction takes.
//  - tonal, for the small cards and strips: _xxs 88, _xs 176, _xs2 352. Below about 200 px the
//    lines cannot be shown at all; scaled down they average out to a pale grey in which the
//    paper-white lights of the face stand out like a mask. These come from a plate printed
//    darker, which gives the faces their middle tones, and laid in tone only (the ink the lines
//    would lay down, with the same contours), like a small photogravure, so that any of them can
//    be shown in any small slot.
const PLATES = { m: { size: 864 }, s: { size: 576 }, thumb: { size: 720, exposure: 0.85, tone: true } };
// w: width, q: JPEG quality, featured: made for the featured five only
const SIZES = {
  m: { w: 432, plate: 'm', q: 86, sharpen: true },
  s: { w: 288, plate: 's', q: 86, sharpen: true, featured: true },
  xs2: { w: 352, plate: 'thumb', q: 88 },
  xs: { w: 176, plate: 'thumb', q: 88 },
  xxs: { w: 88, plate: 'thumb', q: 88 },
};
const PY = `import sys
from PIL import Image, ImageFilter
src, dst, w, q, sharpen = sys.argv[1:]
w = int(w)
im = Image.open(src).convert('RGB').resize((w, w * 5 // 4), Image.LANCZOS)
if sharpen == '1':
    im = im.filter(ImageFilter.UnsharpMask(radius=0.8, percent=120, threshold=0))
im.save(dst, quality=int(q))`;
const reduce = (src, dst, z) => execFileSync('python3', ['-c', PY, src, dst, String(z.w), String(z.q), z.sharpen ? '1' : '0']);

module.exports = { SPEC, opts };
if (require.main === module) (async () => {
  let args = process.argv.slice(2);
  let sheet = null;
  let sizes = ['plate', ...Object.keys(SIZES)];
  if (args[0] === '--sheet') {
    sheet = args[1];
    args = args.slice(2);
  }
  if (args[0] === '--sizes') {
    sizes = args[1].split(',');
    args = args.slice(2);
  }
  for (const k of sizes) if (k !== 'plate' && !SIZES[k]) throw new Error('no size ' + k);
  const ids = args.length ? args : Object.keys(SPEC);
  for (const id of ids) if (!SPEC[id]) throw new Error('no portrait spec for ' + id);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1900, height: 1000 } });
  page.on('pageerror', (e) => console.log('pageerror: ' + e.message));
  await page.goto('http://127.0.0.1:8765/dev/portrait.html', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.ready === true || window.failed === true, null, { timeout: 90000 });
  if (sheet) {
    await page.evaluate((list) => window.sheet(list, 300), ids.map((id) => opts(id, 600)));
    await page.locator('#out').screenshot({ path: sheet });
    console.log(sheet);
  } else {
    fs.mkdirSync('assets/img/people', { recursive: true });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'portraits-'));
    const render = async (o, file) => {
      const url = await page.evaluate((o) => window.portrait(o), o);
      fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    };
    for (const id of ids) {
      if (sizes.includes('plate')) await render(Object.assign(opts(id, 720), { q: 0.84 }), `assets/img/people/${id}.jpg`);
      const featured = JSON.parse(fs.readFileSync(`data/people/${id}.json`, 'utf8')).featured;
      const plates = {};
      const made = sizes.filter((k) => k === 'plate' || (SIZES[k] && (featured || !SIZES[k].featured)));
      for (const k of made.filter((k) => SIZES[k])) {
        const from = SIZES[k].plate;
        if (!plates[from]) {
          plates[from] = path.join(tmp, `${id}-${from}.png`);
          const { size, ...o } = PLATES[from];
          await render(Object.assign(opts(id, size), o, { png: true }), plates[from]);
        }
        reduce(plates[from], `assets/img/people/${id}_${k}.jpg`, SIZES[k]);
      }
      console.log(id, made.join(' '));
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  await browser.close();
})();
