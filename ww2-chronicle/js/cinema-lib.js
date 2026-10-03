/* ===========================================================================
 * CINEMA_LIB — the shared art library of THE CINEMA (ww2-chronicle)
 * ---------------------------------------------------------------------------
 * One visual world for every scene: "Technicolor noir" (SPEC §9.7). Bold,
 * simplified TWO-TONE shapes (lit side / shadow side) on deep coloured darks,
 * lit from the scene's key light with a RIM on the edges that face it and an
 * optional cool back-rim on the far edges. ES5, no dependencies; nothing touches
 * the DOM at load time (offscreen canvases are created lazily).
 *
 * ---------------------------------------------------------------- CONVENTIONS
 *  g      a CanvasRenderingContext2D, already transformed by the camera. Draw in
 *         LOGICAL px (1280 × 544). Every library call save()s / restore()s and
 *         never resets the transform.
 *  x, y   the ANCHOR. People, vehicles, trees, buildings, poles: the GROUND point
 *         under the centre (between the feet / under the hull). Ships: the
 *         WATERLINE under the hull's centre. Aircraft: the CENTRE of the airframe.
 *         Effects: see each function.
 *  face   1 = facing / moving right (default), -1 = facing left.
 *  t      animation clock in SECONDS. Pass env.tq (12 fps, animation "on twos")
 *         for subjects; env.time for smooth drift (smoke, fog, clouds).
 *  o.light  a light built by LIB.light(env.pal, {...}) (see LIGHT). Build it ONCE
 *         per shot (keep it in env.cache): sprites are cached per light.
 *  colours  '#rrggbb' strings everywhere.
 *  sprites  figures, vehicles, aircraft and ships are rendered once per (pose
 *         frame, size, light) into cached sprites (an LRU inside the library), so
 *         a crowd of 60 costs ~60 drawImage calls. Very large subjects are drawn
 *         directly as vectors instead.
 *
 * ---------------------------------------------------------------------- LIGHT
 *  LIB.light(pal, o) → L        pal = env.pal (or LIB.pal('night'))
 *     o.x, o.y  direction TOWARD the key light in screen space. x: -1 = light from
 *               the left, +1 = from the right; y: -1 = from above, +1 = from below.
 *               Defaults -0.6, -0.55.
 *     o.key     lit-side colour            (default pal.key)
 *     o.rim     rim on edges facing the key (default pal.key, brightened)
 *     o.back    cool rim on the far edges   (default pal.rim)
 *     o.bk      back-rim strength 0…1 (default .45; 0 = none)
 *     o.k       lit-side strength 0…1 (default .5; .15 = a mere silhouette)
 *     o.amb     tint mixed into the shadow side (default pal.amb)
 *     o.dark    the "black paper" shadow base (default pal.dark)
 *     o.haze    0…1 push into the atmosphere (0 foreground, .4 midground, .75 far)
 *     o.hazeCol haze colour (default pal.haze)       o.rimW  rim width × (1)
 *  LIB.hazed(L, haze) → copy of L at another depth (for depth planes)
 *
 * ------------------------------------------------------------ PALETTE, COLOUR
 *  LIB.moods   the mood palettes: night fire dawn day snow desert jungle sea deco
 *              memorial ash warroom (+ dusk red noir). Each palette:
 *              { name, sky:[top, mid, horizon], ground:[far, near], key, rim,
 *                accent, haze, amb, dark, mid, ink, glow, water:[deep, light] }
 *  LIB.pal(name) → a palette (unknown → night)
 *  LIB.mix(a, b, t) → '#rrggbb'     LIB.rgba(c, a) → 'rgba(…)'
 *  LIB.shade(c, k) → c × k brightness (k < 1 darker, > 1 lighter)
 *  LIB.hash(i) → 0…1 deterministic  LIB.rnd(seed, i) → 0…1
 *
 * --------------------------------------------------------------------- PEOPLE
 *  7.5 heads tall, broad Deco shoulders, long legs; nation read from helmet,
 *  cap and coat silhouettes; no faces beyond a suggestion (brow shadow, nose,
 *  jaw). German figures never carry insignia; no figure carries a symbol.
 *  LIB.figure(g, x, y, h, o)    h = standing height px (crown to sole); a kneeling
 *                               or seated figure is correspondingly lower.
 *   o.nation 'uk' 'us' 'de' 'su' 'jp' 'fr' 'pl' 'tr' 'it' 'in' 'au' 'cn' 'gr'
 *            'yu' — or 'civ' (civilian; the default)
 *   o.dress  soldiers: 'field' (default) 'coat' (greatcoat) 'winter' (white smock)
 *            'officer' 'tanker' 'sailor' 'pilot' 'partisan'
 *            civilians: 'suit' (default) 'coat' 'worker' 'woman' 'child' 'nurse'
 *            'robe' (kimono / long robe) 'prisoner' (plain, restrained)
 *   o.pose   'stand' 'walk' 'march' 'run' 'kneel' 'aim' 'kneelaim' 'prone'
 *            'salute' 'sit' 'write' 'speak' 'grieve' 'point' 'wave' 'cheer'
 *            'vsign' 'carry' 'lean' 'hands' (hands behind back) 'mic' (leaning
 *            to a microphone) 'binoc' (binoculars raised) 'hold' (candle / paper
 *            held in both hands) 'dig' 'throw'
 *   o.t      clock (env.tq)          o.phase  0…1 offset of walk/march cycles
 *   o.talk   true → the speaking gesture animates (pass env.speaking)
 *   o.face   1 | -1                  o.light  L
 *   o.gun    'rifle' 'smg' 'pistol' 'none'      (default by nation and dress)
 *   o.carry  rifle position: 'slung' 'shoulder' 'port' 'aim' 'hold' (default by pose)
 *   o.hat    'brodie' 'm1' 'stahl' 'ssh40' 'pilotka' 'ushanka' 'jpcap' 'jphelmet'
 *            'adrian' 'rogatywka' 'kalpak' 'tcap' 'm33' 'cap' 'side' 'kepi'
 *            'beret' 'fedora' 'homburg' 'bowler' 'top' 'flatcap' 'scarf' 'sailor'
 *            'pilot' 'turban' 'slouch' 'hood' 'rncap' 'none' (hair) — default by nation/dress
 *   o.col    main garment colour; o.col2 trousers/skirt; o.skin; o.hatCol
 *   o.props  array of 'cigar' 'pipe' 'glasses' 'sunglasses' 'cane' 'umbrella'
 *            'moustache' 'cape' 'papers' 'briefcase' 'pack' 'holder' (cigarette
 *            holder) 'candle' 'bag' 'bald' 'grey' (grey hair) 'beard'
 *   o.flag   code of a small hand-held flag (cheering crowds)
 *   o.build  1 = normal; 1.25 = heavy (Churchill); .9 = slight
 *   o.flat   true → pure silhouette (shadow tone + rims)
 *   o.chair  true → draws a simple chair under a 'sit' / 'write' pose
 *   o.seed   variation (skin tone, small costume differences)
 *  LIB.soldier(g, x, y, h, nation, pose, o)     shortcut
 *  LIB.civilian(g, x, y, h, dress, pose, o)     shortcut
 *  LIB.leader(g, x, y, h, who, o)   leaders by costume and props, never mocked:
 *   'churchill' (homburg, cigar, stick, heavy) 'roosevelt' (seated, naval cape,
 *   cigarette holder, pince-nez) 'stalin' (tunic, moustache, pipe) 'degaulle'
 *   (very tall, kepi, greatcoat) 'inonu' (slight, homburg, dark overcoat) 'truman'
 *   (fedora, round glasses, bow tie) 'eisenhower' (peaked cap, short jacket)
 *   'macarthur' (crushed cap, aviator glasses, corncob pipe) 'hirohito' (round
 *   glasses; o.dress 'military' | 'civil' → morning coat, top hat) and also
 *   'chamberlain' 'molotov' 'zhukov' 'montgomery' 'tojo' 'chiang' 'nimitz'
 *   'petain' 'attlee' 'metaxas' 'mannerheim' 'yamamoto' 'anders' 'tito'.
 *   'hitler' and 'mussolini' ONLY as small, distant, insignia-free silhouettes:
 *   h is clamped to 110 and they are always flat.
 *   o: as figure (pose, talk, t, face, light, props added to the costume …)
 *  LIB.leaderFor(text) → the leader key named in a speaker head, or null
 *          ("CHURCHILL, Avam Kamarası’nda" → 'churchill'; "DE GAULLE" → 'degaulle')
 *  LIB.crowd(g, x0, x1, y, h, o)   a crowd band; front-row feet on y, rows recede
 *          upward, smaller and hazier.
 *   o.n (default by width) o.rows (1–6) o.depth (row step, default .5)
 *   o.nation / o.dress (for everyone) or o.mix [figure-option objects to pick
 *   from], o.pose ('stand' 'cheer' 'wave' 'march' 'walk' 'grieve' 'mixed'), o.t,
 *   o.face (1, -1, or 0 = mixed), o.light, o.seed, o.flags [codes: hand flags],
 *   o.hats (true: civilian hats mixed in), o.talk (index of a figure that talks)
 *  LIB.shadow(g, x, y, w, a)       soft contact shadow under a subject
 *  LIB.crew(kind, officers) → figure-option mix for LIB.crowd: kind 'us' (white
 *          caps) | 'rn' (Royal Navy: flat round cap with tally, square collar)
 *          | 'mixed' | 'jp'; officers true adds officers to the mix.
 *          (dress 'sailor' with a non-US nation draws the RN-style rating.)
 *  LIB.chair(g, x, y, h, o)  a simple chair for a seated figure of height h
 *  LIB.candle(g, x, y, h, o) a candle h px tall with a flame on twos (o.t)
 *  LIB.leaders, LIB.aircraft  the costume and airframe tables (read-only)
 *
 * ------------------------------------------------------------------- VEHICLES
 *  LIB.vehicle(g, x, y, len, o)    side view; len = hull length px
 *   o.kind  'panzer4' 'tiger' 't34' 'sherman' 'truck' 'jeep' 'halftrack'
 *           'staffcar' 'fieldgun'
 *   o.face, o.light, o.t (track / wheel animation), o.move (true: tracks run),
 *   o.gun (barrel elevation deg), o.fire (0…1 muzzle flash), o.col (paint),
 *   o.wreck (burnt out: dark, turret askew, smoke is yours), o.snow (snow cap),
 *   o.riders (nation code: infantry riding on the hull), o.skirts (Panzer IV),
 *   o.men (truck / jeep: nation code of helmeted occupants)
 *  LIB.tank(g, x, y, len, kind, o)   shortcut
 *
 * ------------------------------------------------------------------- AIRCRAFT
 *  LIB.plane(g, x, y, span, o)     span = wingspan px in every view
 *   o.kind 'spitfire' 'hurricane' 'bf109' 'ju87' (gull wings) 'he111' 'lancaster'
 *          'b17' 'b29' 'b25' 'zero' 'c47' 'ju52' 'swordfish' (biplane) 'p51'
 *   o.view 'side' (default) 'plan' (seen from below — silhouettes against the sky)
 *          'front' (head-on; shows the Ju 87's gull wing)
 *   o.face, o.bank (roll deg: plan / front), o.pitch (deg, side: + nose up),
 *   o.t (propellers), o.light, o.marks (national markings; default true for
 *   allied and Japanese types, never drawn on German types), o.exhaust (engine
 *   glow 0…1), o.smoke (trailing smoke 0…1, drawn behind), o.lit (0…1 caught in a
 *   searchlight), o.col (paint)
 *
 * ---------------------------------------------------------------------- SHIPS
 *  LIB.ship(g, x, y, len, o)       side view; len = hull length px; waterline anchor
 *   o.kind 'battleship' (tripod mast) 'carrier' 'cruiser' 'destroyer' 'uboat'
 *          'liberty' 'liner' 'small' (little ship / fishing boat) 'lcvp' (bow ramp,
 *          helmets) 'mtb' 'tanker'
 *   o.face, o.light, o.t, o.wake (0…1 speed: bow wave + wake), o.sink (0…1: list,
 *   settle, bow up), o.burn (0…1 fires aboard, animated on twos), o.smoke (funnel
 *   smoke 0…1), o.fire (0…1 gun flashes), o.flag (ensign code), o.men (LCVP /
 *   small: nation of the helmets), o.ramp (0…1 LCVP ramp down), o.lights (0…1 lit
 *   portholes), o.planes (carrier deck load 0…1), o.col (hull paint),
 *   o.reflect (true: dim reflection on calm water)
 *  LIB.sea(g, y, o)   the sea from horizon y down to below the frame.
 *   o.pal, o.light, o.t (env.time), o.glint {x} (moon/sun path column x),
 *   o.swell 0…1, o.col [deep, light], o.x0, o.x1, o.foam (0…1)
 *
 * ---------------------------------------------------------------------- FLAGS
 *  codes: us uk su fr fr_free pl tr cn nl be no gr it jp yu cz dk fi ca au eg hu
 *         ro bg red white gen dark — `dark` is the Reich as an abstract dark
 *         cloth; no hateful symbol is ever drawn. Unknown codes → 'gen'.
 *  LIB.flag(g, x, y, w, code, o)   a waving flag; (x, y) = TOP OF THE POLE;
 *   w = fly length px (height from the flag's proportions)
 *   o.t (env.time), o.wind 0…1 (0 = hanging slack), o.face (fly direction),
 *   o.pole (pole length px below the top; 0 = no pole), o.light, o.haze
 *  LIB.banner(g, x, y, w, h, code, o)   a hanging banner, top-left at (x, y),
 *   folds shaded by o.light; o.t sways it gently; o.vertical (stripes turned)
 *  LIB.flagFlat(g, code, x, y, w, h)   the flat design into a rectangle
 *  LIB.flagCodes                        the list of codes
 *
 * -------------------------------------------------------------------- EFFECTS
 *  LIB.fire(g, x, y, w, h, o)     flame tongues, on twos; base centre (x, y)
 *   o.t (env.tq), o.seed, o.i (intensity 0…1), o.glow (default true)
 *  LIB.embers(g, x, y, w, h, o)   sparks rising from a base line; o.t, o.n, o.seed
 *  LIB.smoke(g, x, y, w, h, o)    a billowing column rising h px from (x, y);
 *   o.t (env.time), o.seed, o.col (body), o.lit (edge light colour), o.wind (-1…1),
 *   o.a (opacity), o.n (puffs), o.spread (top width ×)
 *  LIB.searchlight(g, x, y, ang, len, o)  beam from (x, y); ang deg from vertical
 *   (negative leans left); o.w (width at the far end), o.col, o.a
 *  LIB.flak(g, x, y, r, o)        a burst; o.age 0…1 (flash → dark puff), o.seed
 *  LIB.tracers(g, x0, y0, x1, y1, o)   o.t, o.n, o.col, o.speed, o.w
 *  LIB.explosion(g, x, y, r, o)   o.age 0…1, o.seed: flash, fireball, smoke,
 *   dark debris — no gore
 *  LIB.muzzle(g, x, y, s, o)      muzzle flash; o.ang (deg), o.col
 *  LIB.rain(g, o)    o.t, o.n, o.ang (deg), o.len, o.col, o.a, o.seed, o.w,
 *   o.rect [x, y, w, h] (default: the whole overdrawn frame)
 *  LIB.snow(g, o)    o.t, o.n, o.size, o.wind, o.col, o.seed, o.rect, o.a
 *  LIB.fog(g, y, h, o)  drifting fog bank centred on y; o.t, o.col, o.a, o.seed
 *  LIB.godrays(g, x, y, o)  shafts from (x, y); o.ang (deg, 90 = straight down),
 *   o.spread (deg), o.n, o.len, o.col, o.a, o.t, o.w (shaft width)
 *  LIB.dust(g, x, y, w, h, o)   motes drifting in a beam; o.t, o.n, o.col, o.a
 *  LIB.glow(g, x, y, r, col, a)  additive halo (lamps, fires, windows, halation)
 *  LIB.spark(g, x, y, s, col, a) a four-point glint
 *
 * -------------------------------------------------------------------- SETTING
 *  LIB.sky(g, pal, o)   gradient sky over the overdrawn frame; o.hy horizon y
 *                       (default 340), o.stops [colours] override
 *  LIB.stars(g, o)      o.n, o.seed, o.a, o.y1 (lowest star y), o.t (twinkle)
 *  LIB.moon(g, x, y, r, o)   o.col, o.halo (0…1), o.phase (0 full … .5 half)
 *  LIB.clouds(g, o)     banks of cloud lit from the key; o.y, o.h, o.n, o.t,
 *                       o.col, o.lit, o.seed, o.a, o.light
 *  LIB.ground(g, y, pal, o)   ground from y down; o.col [far, near]
 *  LIB.ridge(g, y, amp, o)    hills / mountains; o.seed, o.col, o.light, o.rough
 *                             (0 smooth … 1 jagged), o.x0, o.x1, o.snow
 *  LIB.haze(g, y0, y1, col, a)   atmospheric band (depth separation)
 *  LIB.building(g, x, y, w, h, o)   o.style 'deco' 'block' 'tower' 'house' 'ruin'
 *                             'church'; o.win (0…1 lit windows), o.light, o.seed,
 *                             o.col
 *  LIB.tree(g, x, y, h, o)    o.kind 'pine' 'broad' 'palm' 'bare'; o.snow, o.light,
 *                             o.seed, o.t (sway)
 *  LIB.wire(g, x0, x1, y, o)  barbed-wire fence; o.h (post height), o.light
 *  LIB.rubble(g, x, y, w, h, o)   o.seed, o.light
 *  LIB.shape(g, trace, o)     YOUR OWN SHAPE in the library's look: trace(g)
 *   builds the path (no fill); o.col (material), o.light, o.depth (lit band px),
 *   o.rim (px), o.flat
 *
 * ---------------------------------------------------------------- DECO & TYPE
 *  LIB.font(role, px)  role 'display' 'caps' 'capsB' 'capsL' 'serif' 'serifI'
 *                      'serifB' 'mono' 'monoB' → a CSS font string with fallbacks
 *  LIB.text(g, s, x, y, o)   o.font, o.col, o.track (letter spacing px), o.align
 *                            'left' | 'center' | 'right', o.a, o.shadow (colour)
 *  LIB.gilt(g, s, x, y, px, o)  gilt Deco lettering (WW Display) with a slow glint;
 *                            o.t, o.align, o.track, o.font (role), o.flat
 *  LIB.decoFrame(g, x, y, w, h, o)  stepped gilt frame; o.col, o.step, o.lw, o.a
 *  LIB.sunburst(g, x, y, r, o)  o.n rays, o.col, o.a, o.rot, o.r0 (inner radius)
 *  LIB.fan(g, x, y, r, o)       Deco fan opening upward; o.n, o.col, o.a, o.open
 *  LIB.plate(g, x, y, w, h, o)  lacquer plate with gilt stepped corners;
 *                               o.col, o.gilt, o.a
 *
 * -------------------------------------------------------------- HOUSEKEEPING
 *  LIB.setScale(s)   render-scale hint for sprite resolution (the player calls it)
 *  LIB.clearCache()  LIB.stats() → { sprites, px }     LIB.version
 * =========================================================================== */
(function () {
  'use strict';
  var LIB = window.CINEMA_LIB = window.CINEMA_LIB || {};
  LIB.version = '1.0';

  var PI = Math.PI, TAU = PI * 2, D2R = PI / 180;
  function sd(a) { return Math.sin(a * D2R); }
  function cd(a) { return Math.cos(a * D2R); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  LIB.clamp = clamp; LIB.lerp = lerp;

  /* ------------------------------------------------------------ colour --- */
  var RGB = {};
  function rgbOf(c) {
    var v = RGB[c];
    if (v) { return v; }
    var s = String(c || '#000000').replace('#', '');
    if (s.length === 3) { s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2); }
    var n = parseInt(s.slice(0, 6), 16);
    if (isNaN(n)) { n = 0; }
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    RGB[c] = v;
    return v;
  }
  function h2(v) { v = Math.round(clamp(v, 0, 255)); return (v < 16 ? '0' : '') + v.toString(16); }
  function hex(r, g, b) { return '#' + h2(r) + h2(g) + h2(b); }
  var MIXC = {}, MIXN = 0;
  function mix(a, b, t) {
    t = clamp(t, 0, 1);
    var q = Math.round(t * 64);
    var k = a + b + q;
    var v = MIXC[k];
    if (v) { return v; }
    var A = rgbOf(a), B = rgbOf(b), f = q / 64;
    v = hex(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f);
    if (++MIXN > 20000) { MIXC = {}; MIXN = 0; }
    MIXC[k] = v;
    return v;
  }
  function rgba(c, a) { var A = rgbOf(c); return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + (Math.round(clamp(a, 0, 1) * 1000) / 1000) + ')'; }
  function shadeC(c, k) { var A = rgbOf(c); return hex(A[0] * k, A[1] * k, A[2] * k); }
  function lum(c) { var A = rgbOf(c); return (0.2126 * A[0] + 0.7152 * A[1] + 0.0722 * A[2]) / 255; }
  LIB.mix = mix; LIB.rgba = rgba; LIB.shade = shadeC; LIB.lum = lum; LIB.rgb = rgbOf;

  /* ------------------------------------------------------------- random --- */
  function hash(n) {
    n = (n | 0) ^ 0x2c1b3c6d;
    n = Math.imul(n ^ (n >>> 16), 0x297a2d39);
    n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function rnd(seed, i) { return hash(((seed | 0) * 7919) ^ ((i | 0) * 104729 + 17)); }
  LIB.hash = hash; LIB.rnd = rnd;

  /* ------------------------------------------------------------- canvas --- */
  function mkCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  LIB.canvas = mkCanvas;
  var RS = 1;
  LIB.setScale = function (s) { RS = clamp(num(s, 1), 0.5, 3); };
  function bucket() { return Math.ceil(RS * 4 - 0.01) / 4; }

  /* LRU sprite cache (pixel budget) */
  var SPR = { map: {}, n: 0, px: 0, tick: 0, max: 22000000 };
  function sprGet(k) { var e = SPR.map[k]; if (e) { e.u = ++SPR.tick; } return e || null; }
  function sprPut(k, e) {
    e.u = ++SPR.tick; SPR.map[k] = e; SPR.n++; SPR.px += e.px;
    if (SPR.px > SPR.max) {
      var arr = [], key;
      for (key in SPR.map) { if (SPR.map.hasOwnProperty(key)) { arr.push([SPR.map[key].u, key]); } }
      arr.sort(function (a, b) { return a[0] - b[0]; });
      for (var i = 0; i < arr.length && SPR.px > SPR.max * 0.7; i++) {
        var ee = SPR.map[arr[i][1]];
        SPR.px -= ee.px; SPR.n--; delete SPR.map[arr[i][1]];
      }
    }
  }
  LIB.clearCache = function () { SPR.map = {}; SPR.n = 0; SPR.px = 0; TONES = {}; TONEN = 0; SOFT = {}; FLAGC = {}; };
  LIB.stats = function () { return { sprites: SPR.n, px: SPR.px }; };

  /* sprite(key, box w, box h, anchor x, anchor y, draw(ctx)) → entry */
  function sprite(key, bw, bh, ax, ay, draw) {
    var s = bucket(), k = key + '@' + s, e = sprGet(k);
    if (e) { return e; }
    var cw = Math.ceil(bw * s) + 2, ch = Math.ceil(bh * s) + 2;
    var c = mkCanvas(cw, ch), cg = c.getContext('2d');
    cg.setTransform(s, 0, 0, s, 1, 1);
    cg.translate(ax, ay);
    try { draw(cg); } catch (err) { /* a broken sprite stays blank */ }
    e = { c: c, s: s, ax: ax + 1 / s, ay: ay + 1 / s, w: cw / s, h: ch / s, px: cw * ch };
    sprPut(k, e);
    return e;
  }
  function blit(g, e, x, y, a) {
    if (a !== undefined && a < 1) { var ga = g.globalAlpha; g.globalAlpha = ga * a; g.drawImage(e.c, x - e.ax, y - e.ay, e.w, e.h); g.globalAlpha = ga; return; }
    g.drawImage(e.c, x - e.ax, y - e.ay, e.w, e.h);
  }
  /* spriteFit(key, build): build() → { box: [x0, y0, x1, y1] (local), draw(ctx) } —
     the canvas is sized to the box; entry anchors map local (0,0) to the call point */
  function spriteFit(key, build) {
    var s = bucket(), k = key + '@' + s, e = sprGet(k);
    if (e) { return e; }
    var B = build(), bx = B.box, pad = B.pad || 2;
    var x0 = bx[0] - pad, y0 = bx[1] - pad, bw = bx[2] - bx[0] + pad * 2, bh = bx[3] - bx[1] + pad * 2;
    var cw = Math.max(2, Math.ceil(bw * s) + 2), ch = Math.max(2, Math.ceil(bh * s) + 2);
    var c = mkCanvas(cw, ch), cg = c.getContext('2d');
    cg.setTransform(s, 0, 0, s, 1 - x0 * s, 1 - y0 * s);
    try { B.draw(cg); } catch (err) { /* blank */ }
    e = { c: c, s: s, ax: -x0 + 1 / s, ay: -y0 + 1 / s, w: cw / s, h: ch / s, px: cw * ch };
    sprPut(k, e);
    return e;
  }
  LIB._sprite = sprite; LIB._blit = blit; LIB._spriteFit = spriteFit;

  /* soft round sprites (glows, smoke puffs) */
  var SOFT = {};
  function soft(col, hard) {
    hard = clamp(num(hard, 0), 0, 0.95);
    var k = col + '|' + Math.round(hard * 20);
    var c = SOFT[k];
    if (c) { return c; }
    c = mkCanvas(64, 64);
    var cg = c.getContext('2d');
    var gr = cg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(col, 1));
    gr.addColorStop(hard, rgba(col, hard > 0 ? 0.92 : 1));
    gr.addColorStop(Math.min(1, hard + (1 - hard) * 0.55), rgba(col, 0.35));
    gr.addColorStop(1, rgba(col, 0));
    cg.fillStyle = gr; cg.fillRect(0, 0, 64, 64);
    SOFT[k] = c;
    return c;
  }
  LIB.soft = soft;
  function blob(g, col, x, y, rx, ry, a, hard) {
    if (a <= 0.003 || rx <= 0) { return; }
    var ga = g.globalAlpha;
    g.globalAlpha = ga * Math.min(1, a);
    g.drawImage(soft(col, hard), x - rx, y - (ry || rx), rx * 2, (ry || rx) * 2);
    g.globalAlpha = ga;
  }
  LIB.blob = blob;

  /* --------------------------------------------------------------- moods --- */
  function P(o) { return o; }
  var MOODS = {
    night: P({ sky: ['#070a12', '#0f182a', '#1b2a44'], ground: ['#161d2b', '#0a0d14'], key: '#f3c77a', rim: '#8fb8d8', accent: '#8fb8d8', haze: '#26375a', amb: '#1b2a44', dark: '#06080e', mid: '#2c3c58', ink: '#efe3c6', glow: '#f3c77a', water: ['#050a13', '#1b2a44'] }),
    fire: P({ sky: ['#120605', '#5a1409', '#c2461a'], ground: ['#2c0e07', '#0f0504'], key: '#ffb347', rim: '#ff8a3d', accent: '#ff8a3d', haze: '#6e2812', amb: '#3a0f08', dark: '#0b0403', mid: '#5a1409', ink: '#ffe6c0', glow: '#ffb347', water: ['#0e0504', '#5a1409'] }),
    dawn: P({ sky: ['#1a1b2e', '#6b3a4f', '#e0875a'], ground: ['#3a2a38', '#141220'], key: '#ffd9a0', rim: '#f5b27a', accent: '#f5b27a', haze: '#8c5c64', amb: '#3a2c48', dark: '#0d0c16', mid: '#6b3a4f', ink: '#fff0da', glow: '#ffd9a0', water: ['#131a2c', '#8a5060'] }),
    dusk: P({ sky: ['#12142a', '#3d2a4e', '#b8643c'], ground: ['#2a2230', '#100e18'], key: '#ffb070', rim: '#8e96cc', accent: '#ffb070', haze: '#6a4a5c', amb: '#2e2a48', dark: '#0a0912', mid: '#3d2a4e', ink: '#fbe8d2', glow: '#ffb070', water: ['#0e1224', '#6a4050'] }),
    red: P({ sky: ['#1a0508', '#62110f', '#d24a22'], ground: ['#2a0a08', '#0e0404'], key: '#ff9a4a', rim: '#ffcf8a', accent: '#ff6a3a', haze: '#7a2416', amb: '#3a0a0a', dark: '#0a0303', mid: '#62110f', ink: '#ffe0c4', glow: '#ff9a4a', water: ['#100404', '#62110f'] }),
    day: P({ sky: ['#3b4a57', '#62727f', '#8a9aa3'], ground: ['#5e625a', '#2e3230'], key: '#e8e0cc', rim: '#cfd8dc', accent: '#cfd8dc', haze: '#8a9aa3', amb: '#3b4a57', dark: '#161a1e', mid: '#5b6b76', ink: '#f4efe2', glow: '#fff6dc', water: ['#24323d', '#6c7c88'] }),
    snow: P({ sky: ['#2b3848', '#627587', '#9fb1c2'], ground: ['#a9bacb', '#d7e1ea'], key: '#f2f5f7', rim: '#a9c6dd', accent: '#a9c6dd', haze: '#b4c3d2', amb: '#4a5d72', dark: '#131b25', mid: '#627587', ink: '#f7fafc', glow: '#ffffff', water: ['#1d2834', '#627587'] }),
    desert: P({ sky: ['#b98a58', '#d9b27a', '#f1d7a6'], ground: ['#d1a468', '#b8864b'], key: '#fff1d0', rim: '#ffd89a', accent: '#e0a05a', haze: '#ecd0a0', amb: '#8a5a34', dark: '#2a180c', mid: '#b8864b', ink: '#2a1a0e', glow: '#fff1d0', water: ['#2f5566', '#8ab0b8'] }),
    jungle: P({ sky: ['#0f1f14', '#1d3420', '#2f4a2a'], ground: ['#16281b', '#08120b'], key: '#d7e38f', rim: '#9cc47a', accent: '#9cc47a', haze: '#34502e', amb: '#1d3420', dark: '#040a06', mid: '#2f4a2a', ink: '#eef2d0', glow: '#d7e38f', water: ['#0a1510', '#2f4a2a'] }),
    sea: P({ sky: ['#0b1622', '#152a3c', '#1f3b52'], ground: ['#1f3b52', '#0b1622'], key: '#cfe3ef', rim: '#e6eef2', accent: '#e6eef2', haze: '#2c4c66', amb: '#1f3b52', dark: '#040910', mid: '#1f3b52', ink: '#eef4f7', glow: '#cfe3ef', water: ['#06101a', '#1f3b52'] }),
    deco: P({ sky: ['#0f0d0a', '#17140f', '#201b14'], ground: ['#17140f', '#0f0d0a'], key: '#efe6d2', rim: '#c9a352', accent: '#6d1f1a', haze: '#2c251b', amb: '#201b14', dark: '#080706', mid: '#3a3122', ink: '#efe6d2', glow: '#c9a352', water: ['#0b0a08', '#201b14'], gilt: '#c9a352', oxblood: '#6d1f1a' }),
    memorial: P({ sky: ['#0b0b0c', '#1a1918', '#2a2724'], ground: ['#1f1d1b', '#0e0d0d'], key: '#ffcf7a', rim: '#6b6660', accent: '#ffcf7a', haze: '#2c2926', amb: '#1a1918', dark: '#060606', mid: '#3a3632', ink: '#e6e0d6', glow: '#ffcf7a', water: ['#0b0b0c', '#2a2724'] }),
    ash: P({ sky: ['#8e8e8a', '#b4b4ae', '#d8d8d2'], ground: ['#8a8a86', '#66665f'], key: '#ecece6', rim: '#d8d8d2', accent: '#111111', haze: '#c4c4be', amb: '#7a7a76', dark: '#2a2a28', mid: '#9a9a96', ink: '#111111', glow: '#ffffff', water: ['#6a6a66', '#b4b4ae'], rain: '#111111' }),
    warroom: P({ sky: ['#0f2a33', '#133440', '#173e48'], ground: ['#6b5a3a', '#8a7447'], key: '#ffe2a8', rim: '#d4b35e', accent: '#d4b35e', haze: '#173e48', amb: '#0f2a33', dark: '#061318', mid: '#173e48', ink: '#f3e6c4', glow: '#ffe2a8', water: ['#0f2a33', '#173e48'], gilt: '#d4b35e', land: ['#6b5a3a', '#8a7447'] }),
    noir: P({ sky: ['#090a0e', '#12151c', '#1e232d'], ground: ['#171a21', '#0a0b0e'], key: '#ffd89a', rim: '#7f95a4', accent: '#8c2b22', haze: '#262b36', amb: '#1a2030', dark: '#050507', mid: '#2a303c', ink: '#ece3cf', glow: '#ffd89a', water: ['#07080b', '#1e232d'] })
  };
  var mk;
  for (mk in MOODS) { if (MOODS.hasOwnProperty(mk)) { MOODS[mk].name = mk; } }
  LIB.moods = MOODS;
  LIB.pal = function (name) { return MOODS[name] || MOODS.night; };

  /* --------------------------------------------------------------- light --- */
  var LID = 0;
  function makeLight(pal, o) {
    pal = pal || MOODS.night; o = o || {};
    var x = num(o.x, -0.6), y = num(o.y, -0.55), l = Math.sqrt(x * x + y * y) || 1;
    var key = o.key || pal.key || '#f3c77a';
    var L = {
      x: x / l, y: y / l,
      key: key,
      rim: o.rim || mix(key, '#ffffff', 0.18),
      back: o.back || pal.rim || '#8fb8d8',
      bk: clamp(num(o.bk, 0.45), 0, 1),
      k: clamp(num(o.k, 0.5), 0, 1),
      amb: o.amb || pal.amb || '#1b2a44',
      dark: o.dark || pal.dark || '#06080e',
      haze: clamp(num(o.haze, 0), 0, 1),
      hazeCol: o.hazeCol || pal.haze || '#26375a',
      rimW: num(o.rimW, 1),
      flat: !!o.flat,
      pal: pal
    };
    L.id = [Math.round(L.x * 8), Math.round(L.y * 8), L.key, L.rim, L.back, Math.round(L.bk * 10), Math.round(L.k * 20), L.amb, L.dark, Math.round(L.haze * 20), L.hazeCol, Math.round(L.rimW * 4), L.flat ? 1 : 0].join(',');
    return L;
  }
  LIB.light = makeLight;
  LIB.hazed = function (L, h) {
    L = L || DEFL(); var c = {}, k;
    for (k in L) { if (L.hasOwnProperty(k)) { c[k] = L[k]; } }
    c.haze = clamp(num(h, 0), 0, 1);
    c.id = L.id.replace(/,[^,]*,[^,]*,[^,]*,[^,]*$/, '') + ',' + Math.round(c.haze * 20) + ',' + c.hazeCol + ',' + Math.round(c.rimW * 4) + ',' + (c.flat ? 1 : 0);
    return c;
  };
  var _defL = null;
  function DEFL() { if (!_defL) { _defL = makeLight(MOODS.night, {}); } return _defL; }

  var TONES = {}, TONEN = 0;
  function tones(c, L) {
    var k = c + L.id, v = TONES[k];
    if (v) { return v; }
    var sh = mix(mix(L.dark, c, 0.36), L.amb, 0.2);
    var lt = mix(sh, mix(c, L.key, 0.3), 0.1 + 0.64 * L.k);
    var rm = L.rim, bk = mix(sh, L.back, 0.72);
    if (L.haze > 0) {
      sh = mix(sh, L.hazeCol, L.haze); lt = mix(lt, L.hazeCol, L.haze * 0.92);
      rm = mix(rm, L.hazeCol, L.haze * 0.75); bk = mix(bk, L.hazeCol, L.haze);
    }
    v = { s: sh, l: lt, r: rm, b: bk };
    if (++TONEN > 6000) { TONES = {}; TONEN = 0; }
    TONES[k] = v;
    return v;
  }
  LIB.tones = function (c, L) { return tones(c, L || DEFL()); };

  /* The two-tone painter.
     parts: [{ p: Path2D, c: material, s: lit-band px, flat, glow (literal colour),
               fill (literal colour), a (alpha) }]  in local coords.
     flip: the local frame is mirrored (face -1) → light x is mirrored. */
  function paintParts(g, parts, L, rimPx, flip) {
    var lx = flip ? -L.x : L.x, ly = L.y;
    var rw = Math.max(0.5, rimPx) * L.rimW, bw = rw * 0.85;
    var useBack = L.bk > 0.02;
    for (var i = 0; i < parts.length; i++) {
      var Pp = parts[i];
      if (!Pp || !Pp.p) { continue; }
      var ga = g.globalAlpha;
      if (Pp.a !== undefined) { g.globalAlpha = ga * Pp.a; }
      if (Pp.glow) { g.fillStyle = Pp.glow; g.fill(Pp.p); g.globalAlpha = ga; continue; }
      if (Pp.fill) { g.fillStyle = Pp.fill; g.fill(Pp.p); g.globalAlpha = ga; continue; }
      var T = tones(Pp.c || '#444444', L);
      if (Pp.stroke) {
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.lineWidth = Pp.stroke; g.strokeStyle = T.s; g.stroke(Pp.p);
        g.lineWidth = Math.max(0.6, Pp.stroke * 0.45); g.strokeStyle = T.l;
        g.save(); g.translate(lx * Pp.stroke * 0.25, ly * Pp.stroke * 0.25); g.stroke(Pp.p); g.restore();
        g.globalAlpha = ga; continue;
      }
      g.fillStyle = T.r; g.fill(Pp.p);
      g.save();
      g.clip(Pp.p);
      if (L.flat || Pp.flat) {
        g.fillStyle = useBack ? T.b : T.s; g.translate(-lx * rw, -ly * rw); g.fill(Pp.p);
        if (useBack) { g.translate(lx * rw, ly * rw); g.translate(lx * bw, ly * bw); g.fillStyle = T.s; g.translate(-lx * rw, -ly * rw); g.fill(Pp.p); }
        g.restore(); g.globalAlpha = ga; continue;
      }
      if (useBack) {
        g.fillStyle = T.b; g.translate(-lx * rw, -ly * rw); g.fill(Pp.p); g.translate(lx * rw, ly * rw);
        g.translate(lx * bw, ly * bw); g.clip(Pp.p); g.translate(-lx * bw, -ly * bw);
      }
      var sw = num(Pp.s, rw * 3);
      g.fillStyle = T.l; g.translate(-lx * rw, -ly * rw); g.fill(Pp.p);
      g.fillStyle = T.s; g.translate(-lx * sw, -ly * sw); g.fill(Pp.p);
      g.restore();
      g.globalAlpha = ga;
    }
  }
  LIB._paint = paintParts;

  /* two-tone WITHOUT per-part rims (sprites get one silhouette rim afterwards) */
  function paintTwoTone(g, parts, L, flip) {
    var lx = flip ? -L.x : L.x, ly = L.y, flat = L.flat;
    for (var i = 0; i < parts.length; i++) {
      var Pp = parts[i];
      if (!Pp || !Pp.p) { continue; }
      var ga = g.globalAlpha;
      if (Pp.a !== undefined) { g.globalAlpha = ga * Pp.a; }
      if (Pp.glow) { g.fillStyle = Pp.glow; g.fill(Pp.p); g.globalAlpha = ga; continue; }
      if (Pp.fill) { g.fillStyle = Pp.fill; g.fill(Pp.p); g.globalAlpha = ga; continue; }
      var T = tones(Pp.c || '#444444', L);
      if (Pp.stroke) { g.lineCap = 'round'; g.lineWidth = Pp.stroke; g.strokeStyle = flat ? T.s : T.l; g.stroke(Pp.p); g.globalAlpha = ga; continue; }
      if (flat || Pp.flat) { g.fillStyle = T.s; g.fill(Pp.p); g.globalAlpha = ga; continue; }
      var sw = num(Pp.s, 3);
      g.fillStyle = T.l; g.fill(Pp.p);
      g.save(); g.clip(Pp.p); g.translate(-lx * sw, -ly * sw); g.fillStyle = T.s; g.fill(Pp.p); g.restore();
      g.globalAlpha = ga;
    }
  }
  /* one crisp rim around the whole silhouette (+ a cool back-rim), via a mask */
  var MK = null, RK = null;
  function scratchC(c, w, h) {
    if (!c) { c = mkCanvas(w, h); }
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
    return c;
  }
  function rimPass(cg, parts, L, rimPx) {
    var cv = cg.canvas, w = cv.width, h = cv.height, m = cg.getTransform();
    MK = scratchC(MK, w, h); RK = scratchC(RK, w, h);
    var mg = MK.getContext('2d');
    mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, w, h);
    mg.setTransform(m); mg.fillStyle = '#000000';
    for (var i = 0; i < parts.length; i++) { var Pp = parts[i]; if (Pp && Pp.p && !Pp.fill && !Pp.glow && !Pp.norim) { mg.fill(Pp.p); } }
    mg.setTransform(1, 0, 0, 1, 0, 0);
    var sc = Math.sqrt(m.a * m.a + m.b * m.b), rw = Math.max(0.8, rimPx * sc * L.rimW);
    var rg = RK.getContext('2d');
    function pass(dx, dy, col, a) {
      rg.setTransform(1, 0, 0, 1, 0, 0); rg.globalCompositeOperation = 'source-over'; rg.globalAlpha = 1;
      rg.clearRect(0, 0, w, h);
      rg.drawImage(MK, 0, 0, w, h, 0, 0, w, h);
      rg.globalCompositeOperation = 'destination-out';
      rg.drawImage(MK, 0, 0, w, h, dx, dy, w, h);
      rg.globalCompositeOperation = 'source-in';
      rg.fillStyle = col; rg.fillRect(0, 0, w, h);
      rg.globalCompositeOperation = 'source-over';
      cg.save(); cg.setTransform(1, 0, 0, 1, 0, 0); cg.globalAlpha = a; cg.drawImage(RK, 0, 0, w, h, 0, 0, w, h); cg.restore();
    }
    var rc = L.haze > 0 ? mix(L.rim, L.hazeCol, L.haze * 0.75) : L.rim;
    if (L.bk > 0.02) { pass(L.x * rw * 0.9, L.y * rw * 0.9, L.haze > 0 ? mix(L.back, L.hazeCol, L.haze) : L.back, L.bk * 0.85); }
    pass(-L.x * rw, -L.y * rw, rc, 1);
  }
  function paintSprite(cg, parts, L, rimPx, flip) {
    paintTwoTone(cg, parts, L, flip);
    rimPass(cg, parts, L, rimPx);
  }
  LIB._paintSprite = paintSprite;

  /* LIB.shape(g, trace, o): a caller's own silhouette in the library look */
  LIB.shape = function (g, trace, o) {
    o = o || {};
    var L = o.light || DEFL();
    var p = new Path2D();
    try { trace(p); } catch (e) { return; }
    g.save();
    paintParts(g, [{ p: p, c: o.col || '#3a3a3a', s: num(o.depth, 6), flat: !!o.flat }], L, num(o.rim, 1.2), false);
    g.restore();
  };

  /* Path helpers (Path2D, local coords) */
  function limb(p, x0, y0, w0, x1, y1, w1) {
    var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 0.001;
    var nx = -dy / l, ny = dx / l, a = Math.atan2(dy, dx);
    p.moveTo(x0 + nx * w0, y0 + ny * w0);
    p.lineTo(x1 + nx * w1, y1 + ny * w1);
    p.arc(x1, y1, w1, a + PI / 2, a - PI / 2, true);
    p.lineTo(x0 - nx * w0, y0 - ny * w0);
    p.arc(x0, y0, w0, a - PI / 2, a + PI / 2, true);
    p.closePath();
  }
  /* a two-segment limb (hip-knee-ankle / shoulder-elbow-wrist) as one outline */
  function chain(p, x0, y0, w0, x1, y1, w1, x2, y2, w2) {
    var ax = x1 - x0, ay = y1 - y0, al = Math.sqrt(ax * ax + ay * ay) || 0.001;
    var bx = x2 - x1, by = y2 - y1, bl = Math.sqrt(bx * bx + by * by) || 0.001;
    var n1x = -ay / al, n1y = ax / al, n2x = -by / bl, n2y = bx / bl;
    var jx = n1x + n2x, jy = n1y + n2y, jl = Math.sqrt(jx * jx + jy * jy) || 1;
    jx /= jl; jy /= jl;
    var dot = Math.max(0.55, jx * n1x + jy * n1y), m = w1 / dot;
    var a2 = Math.atan2(by, bx), a0 = Math.atan2(ay, ax);
    p.moveTo(x0 + n1x * w0, y0 + n1y * w0);
    p.quadraticCurveTo(x1 + jx * m, y1 + jy * m, x2 + n2x * w2, y2 + n2y * w2);
    p.arc(x2, y2, w2, a2 + PI / 2, a2 - PI / 2, true);
    p.quadraticCurveTo(x1 - jx * m, y1 - jy * m, x0 - n1x * w0, y0 - n1y * w0);
    p.arc(x0, y0, w0, a0 - PI / 2, a0 + PI / 2, true);
    p.closePath();
  }
  function poly(p, pts, closed) {
    if (!pts || pts.length < 4) { return; }
    p.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) { p.lineTo(pts[i], pts[i + 1]); }
    if (closed !== false) { p.closePath(); }
  }
  /* smooth closed polygon through midpoints (quadratic) */
  function smooth(p, pts) {
    var n = pts.length / 2;
    if (n < 3) { return; }
    var mx = (pts[0] + pts[2 * (n - 1)]) / 2, my = (pts[1] + pts[2 * (n - 1) + 1]) / 2;
    p.moveTo(mx, my);
    for (var i = 0; i < n; i++) {
      var x = pts[2 * i], y = pts[2 * i + 1], j = (i + 1) % n;
      p.quadraticCurveTo(x, y, (x + pts[2 * j]) / 2, (y + pts[2 * j + 1]) / 2);
    }
    p.closePath();
  }
  function ell(p, cx, cy, rx, ry, rot) { p.moveTo(cx + rx * Math.cos(rot || 0), cy + rx * Math.sin(rot || 0)); p.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot || 0, 0, TAU); p.closePath(); }
  function rect(p, x, y, w, h) { p.rect(x, y, w, h); }
  function rrect(p, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.arcTo(x + w, y, x + w, y + r, r);
    p.lineTo(x + w, y + h - r); p.arcTo(x + w, y + h, x + w - r, y + h, r);
    p.lineTo(x + r, y + h); p.arcTo(x, y + h, x, y + h - r, r);
    p.lineTo(x, y + r); p.arcTo(x, y, x + r, y, r); p.closePath();
  }
  LIB._path = { limb: limb, chain: chain, poly: poly, smooth: smooth, ell: ell, rect: rect, rrect: rrect };
  function NP() { return new Path2D(); }

  /* ----------------------------------------------------------- type, deco --- */
  var FONTS = {
    display: ['400', '"WW Display", "Limelight", Georgia, serif'],
    caps: ['400', '"WW Caps", "Josefin Sans", "Gill Sans", "Trebuchet MS", sans-serif'],
    capsB: ['700', '"WW Caps", "Josefin Sans", "Gill Sans", "Trebuchet MS", sans-serif'],
    capsS: ['600', '"WW Caps", "Josefin Sans", "Gill Sans", "Trebuchet MS", sans-serif'],
    capsL: ['300', '"WW Caps", "Josefin Sans", "Gill Sans", "Trebuchet MS", sans-serif'],
    serif: ['400', '"WW Serif", "Crimson Pro", Georgia, serif'],
    serifI: ['italic 400', '"WW Serif", "Crimson Pro", Georgia, serif'],
    serifB: ['600', '"WW Serif", "Crimson Pro", Georgia, serif'],
    mono: ['400', '"WW Mono", "Courier Prime", "Courier New", monospace'],
    monoB: ['700', '"WW Mono", "Courier Prime", "Courier New", monospace']
  };
  function font(role, px) {
    var f = FONTS[role] || FONTS[String(role).replace(/-(.)/, function (a, b) { return b.toUpperCase(); })] || FONTS.serif;
    return f[0] + ' ' + Math.max(1, Math.round(num(px, 16) * 10) / 10) + 'px ' + f[1];
  }
  LIB.font = font;
  var HAS_LS = null;
  function trackedWidth(g, s, track) {
    return g.measureText(s).width + Math.max(0, s.length - 1) * track;
  }
  /* draw letter-spaced text; returns its width */
  function text(g, s, x, y, o) {
    o = o || {};
    s = String(s == null ? '' : s);
    g.save();
    if (o.font) { g.font = o.font; }
    var tr = num(o.track, 0), al = o.align || 'left';
    if (o.a !== undefined) { g.globalAlpha *= o.a; }
    g.textBaseline = o.base || 'alphabetic';
    if (HAS_LS === null) { HAS_LS = ('letterSpacing' in g); }
    var w;
    if (tr && HAS_LS) {
      g.letterSpacing = tr + 'px';
      w = g.measureText(s).width - tr;
      var x0 = al === 'center' ? x - w / 2 : (al === 'right' ? x - w : x);
      g.textAlign = 'left';
      if (o.shadow) { g.fillStyle = o.shadow; g.fillText(s, x0 + 1.5, y + 2); }
      g.fillStyle = o.col || '#efe3c6';
      if (o.stroke) { g.lineWidth = o.lw || 2; g.strokeStyle = o.stroke; g.strokeText(s, x0, y); }
      g.fillText(s, x0, y);
      g.letterSpacing = '0px';
    } else if (tr) {
      w = trackedWidth(g, s, tr);
      var cx = al === 'center' ? x - w / 2 : (al === 'right' ? x - w : x);
      g.textAlign = 'left';
      for (var i = 0; i < s.length; i++) {
        var ch = s.charAt(i);
        if (o.shadow) { g.fillStyle = o.shadow; g.fillText(ch, cx + 1.5, y + 2); }
        g.fillStyle = o.col || '#efe3c6';
        if (o.stroke) { g.lineWidth = o.lw || 2; g.strokeStyle = o.stroke; g.strokeText(ch, cx, y); }
        g.fillText(ch, cx, y);
        cx += g.measureText(ch).width + tr;
      }
    } else {
      g.textAlign = al;
      w = g.measureText(s).width;
      if (o.shadow) { g.fillStyle = o.shadow; g.fillText(s, x + 1.5, y + 2); }
      g.fillStyle = o.col || '#efe3c6';
      if (o.stroke) { g.lineWidth = o.lw || 2; g.strokeStyle = o.stroke; g.strokeText(s, x, y); }
      g.fillText(s, x, y);
    }
    g.restore();
    return w;
  }
  LIB.text = text;
  LIB.measure = function (g, s, fnt, track) {
    g.save(); if (fnt) { g.font = fnt; }
    var w = g.measureText(String(s)).width + Math.max(0, String(s).length - 1) * num(track, 0);
    g.restore(); return w;
  };

  /* gilt lettering: vertical gold gradient, dark bevel, drop shadow, glint */
  LIB.gilt = function (g, s, x, y, px, o) {
    o = o || {};
    s = String(s == null ? '' : s);
    var f = font(o.font || 'display', px), tr = num(o.track, px * 0.06), al = o.align || 'center';
    g.save();
    g.font = f;
    var w = LIB.measure(g, s, f, tr);
    var x0 = al === 'center' ? x - w / 2 : (al === 'right' ? x - w : x);
    var gr = g.createLinearGradient(0, y - px * 0.85, 0, y + px * 0.1);
    var gc = o.col || '#c9a352';
    gr.addColorStop(0, mix(gc, '#fff4d2', 0.55));
    gr.addColorStop(0.42, mix(gc, '#fff0c8', 0.18));
    gr.addColorStop(0.52, mix(gc, '#4a3614', 0.35));
    gr.addColorStop(0.78, gc);
    gr.addColorStop(1, mix(gc, '#fff0c8', 0.3));
    text(g, s, x0, y + px * 0.05, { font: f, track: tr, col: 'rgba(0,0,0,0.55)' });
    text(g, s, x0 - px * 0.012, y - px * 0.012, { font: f, track: tr, col: mix(gc, '#2a1c08', 0.6) });
    text(g, s, x0, y, { font: f, track: tr, col: gr });
    if (!o.flat) {
      var ph = ((num(o.t, 0) * 0.16) % 1.6) - 0.3;
      var gx = x0 + w * ph;
      if (gx > x0 - px && gx < x0 + w + px) {
        var band = g.createLinearGradient(gx - px * 0.9, 0, gx + px * 0.9, 0);
        band.addColorStop(0, 'rgba(255,248,225,0)');
        band.addColorStop(0.5, 'rgba(255,250,232,0.8)');
        band.addColorStop(1, 'rgba(255,248,225,0)');
        text(g, s, x0, y, { font: f, track: tr, col: band });
      }
    }
    g.restore();
    return w;
  };

  LIB.decoFrame = function (g, x, y, w, h, o) {
    o = o || {};
    var c = o.col || '#c9a352', st = num(o.step, 10), lw = num(o.lw, 1.5);
    g.save();
    g.globalAlpha *= num(o.a, 1);
    g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = 'miter';
    function stepped(inset, s) {
      var x0 = x + inset, y0 = y + inset, x1 = x + w - inset, y1 = y + h - inset;
      g.beginPath();
      g.moveTo(x0 + s * 2, y0); g.lineTo(x1 - s * 2, y0); g.lineTo(x1 - s * 2, y0 + s); g.lineTo(x1 - s, y0 + s);
      g.lineTo(x1 - s, y0 + s * 2); g.lineTo(x1, y0 + s * 2); g.lineTo(x1, y1 - s * 2); g.lineTo(x1 - s, y1 - s * 2);
      g.lineTo(x1 - s, y1 - s); g.lineTo(x1 - s * 2, y1 - s); g.lineTo(x1 - s * 2, y1); g.lineTo(x0 + s * 2, y1);
      g.lineTo(x0 + s * 2, y1 - s); g.lineTo(x0 + s, y1 - s); g.lineTo(x0 + s, y1 - s * 2); g.lineTo(x0, y1 - s * 2);
      g.lineTo(x0, y0 + s * 2); g.lineTo(x0 + s, y0 + s * 2); g.lineTo(x0 + s, y0 + s); g.lineTo(x0 + s * 2, y0 + s);
      g.closePath(); g.stroke();
    }
    stepped(0, st);
    if (o.double !== false) { g.lineWidth = lw * 0.6; g.globalAlpha *= 0.7; stepped(st * 0.55, st * 0.75); }
    g.restore();
  };

  LIB.sunburst = function (g, x, y, r, o) {
    o = o || {};
    var n = Math.max(4, num(o.n, 24)), r0 = num(o.r0, r * 0.12), rot = num(o.rot, 0), c = o.col || '#c9a352';
    var a0 = num(o.from, 0), a1 = num(o.to, TAU);
    g.save();
    g.globalAlpha *= num(o.a, 0.25);
    g.fillStyle = c;
    var span = (a1 - a0) / n;
    g.beginPath();
    for (var i = 0; i < n; i++) {
      var a = a0 + rot + span * i, hw = span * num(o.w, 0.28);
      var rr = r * (i % 2 ? num(o.alt, 0.82) : 1);
      g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      g.lineTo(x + Math.cos(a - hw) * rr, y + Math.sin(a - hw) * rr);
      g.lineTo(x + Math.cos(a + hw) * rr, y + Math.sin(a + hw) * rr);
      g.closePath();
    }
    g.fill();
    g.restore();
  };
  LIB.fan = function (g, x, y, r, o) {
    o = o || {};
    var open = clamp(num(o.open, 1), 0, 1), n = num(o.n, 13), c = o.col || '#c9a352';
    var span = PI * open, a0 = -PI / 2 - span / 2;
    g.save();
    g.globalAlpha *= num(o.a, 0.5);
    g.strokeStyle = c; g.lineWidth = num(o.lw, 1.2);
    for (var i = 0; i <= n; i++) {
      var a = a0 + span * i / n;
      g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.16, y + Math.sin(a) * r * 0.16); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke();
    }
    for (var k = 1; k <= 3; k++) {
      g.beginPath(); g.arc(x, y, r * (0.16 + k * 0.28), a0, a0 + span); g.stroke();
    }
    g.restore();
  };
  LIB.plate = function (g, x, y, w, h, o) {
    o = o || {};
    var gc = o.gilt || '#c9a352', s = Math.min(num(o.step, 7), h / 4);
    g.save();
    g.globalAlpha *= num(o.a, 1);
    var gr = g.createLinearGradient(0, y, 0, y + h);
    var base = o.col || '#17140f';
    gr.addColorStop(0, mix(base, '#3a3024', 0.5)); gr.addColorStop(0.5, base); gr.addColorStop(1, mix(base, '#000000', 0.4));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x + s, y); g.lineTo(x + w - s, y); g.lineTo(x + w - s, y + s); g.lineTo(x + w, y + s);
    g.lineTo(x + w, y + h - s); g.lineTo(x + w - s, y + h - s); g.lineTo(x + w - s, y + h); g.lineTo(x + s, y + h);
    g.lineTo(x + s, y + h - s); g.lineTo(x, y + h - s); g.lineTo(x, y + s); g.lineTo(x + s, y + s); g.closePath();
    g.fill();
    g.strokeStyle = gc; g.lineWidth = 1.2; g.stroke();
    g.globalAlpha *= 0.55; g.lineWidth = 0.8;
    g.strokeRect(x + s + 3, y + 3.5, w - 2 * s - 6, h - 7);
    g.restore();
  };

  /* additive halo */
  function glow(g, x, y, r, col, a) {
    if (r <= 0) { return; }
    g.save();
    g.globalCompositeOperation = 'lighter';
    blob(g, col || '#ffd9a0', x, y, r, r, num(a, 0.5), 0);
    g.restore();
  }
  LIB.glow = glow;
  LIB.spark = function (g, x, y, s, col, a) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha *= num(a, 1);
    g.fillStyle = col || '#fff6dc';
    g.beginPath();
    g.moveTo(x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y);
    g.fill();
    g.restore();
  };
  LIB.shadow = function (g, x, y, w, a) {
    g.save();
    blob(g, '#000000', x, y, w * 0.5, Math.max(1.5, w * 0.09), num(a, 0.5), 0.35);
    g.restore();
  };
  LIB.haze = function (g, y0, y1, col, a) {
    g.save();
    var gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, rgba(col || '#26375a', 0));
    gr.addColorStop(0.5, rgba(col || '#26375a', num(a, 0.5)));
    gr.addColorStop(1, rgba(col || '#26375a', 0));
    g.fillStyle = gr;
    g.fillRect(-200, y0, 1680, y1 - y0);
    g.restore();
  };

  /* ================================================================ PEOPLE === */
  var NATION = {
    uk: { col: '#6d6142', col2: '#665b3e', hat: 'brodie', legs: 'puttee', gun: 'rifle', helm: '#4f4a36' },
    us: { col: '#5f5d3c', col2: '#6b6247', hat: 'm1', legs: 'legging', gun: 'rifle', helm: '#4c4d34' },
    de: { col: '#566052', col2: '#4f574b', hat: 'stahl', legs: 'jackboot', gun: 'rifle', helm: '#454b43' },
    su: { col: '#74694a', col2: '#5f5a40', hat: 'pilotka', legs: 'jackboot', gun: 'smg', helm: '#4d5a3c' },
    jp: { col: '#7c6b3c', col2: '#726238', hat: 'jpcap', legs: 'puttee', gun: 'rifle', helm: '#5e5634', bayonet: 1 },
    fr: { col: '#73684a', col2: '#6a6044', hat: 'adrian', legs: 'puttee', gun: 'rifle', helm: '#555843', coat: 1 },
    pl: { col: '#5f6344', col2: '#595c40', hat: 'rogatywka', legs: 'jackboot', gun: 'rifle', helm: '#4f5540' },
    tr: { col: '#6a6444', col2: '#625c3f', hat: 'softcap', legs: 'puttee', gun: 'rifle', helm: '#555640', coat: 1 },
    it: { col: '#6b6c58', col2: '#63644f', hat: 'm33', legs: 'puttee', gun: 'rifle', helm: '#555a4a' },
    'in': { col: '#7a6b4a', col2: '#6d6044', hat: 'turban', legs: 'puttee', gun: 'rifle', helm: '#8e8268' },
    au: { col: '#716547', col2: '#675d41', hat: 'slouch', legs: 'puttee', gun: 'rifle', helm: '#5f5640' },
    cn: { col: '#5b6252', col2: '#555b4b', hat: 'softcap', legs: 'puttee', gun: 'rifle', helm: '#4f5548' },
    gr: { col: '#6f6848', col2: '#665f42', hat: 'adrian', legs: 'puttee', gun: 'rifle', helm: '#565a46' },
    yu: { col: '#626046', col2: '#5b5941', hat: 'side', legs: 'jackboot', gun: 'rifle', helm: '#555640' },
    fi: { col: '#646a5a', col2: '#5c6254', hat: 'side', legs: 'jackboot', gun: 'smg', helm: '#5a6052' },
    civ: { col: '#2e2e34', col2: '#2e2e34', hat: 'fedora', legs: 'shoe', gun: 'none', helm: '#2a2a2e' }
  };
  var DRESS = {
    suit: { col: '#2f2f36', hat: 'fedora' }, coat: { col: '#3b342c', hat: 'fedora', coat: 1 },
    worker: { col: '#39414e', col2: '#39414e', hat: 'flatcap' }, woman: { col: '#5a3a3a', col2: '#5a3a3a', hat: 'none', skirt: 1, fem: 1 },
    child: { col: '#4a4038', hat: 'none', child: 1 }, nurse: { col: '#c9c5b8', col2: '#c9c5b8', hat: 'scarf', skirt: 1, fem: 1, scarfCol: '#e6e2d6' },
    robe: { col: '#3a3440', col2: '#3a3440', hat: 'none', robe: 1 }, morning: { col: '#1c1c20', col2: '#3a3a3e', hat: 'top', tails: 1 }
  };
  var HAIR = '#1c1712', SKIN = ['#c9a283', '#b98f6c', '#d8b494', '#a67a58', '#c29a78'];

  /* --- poses: joint table (degrees; 0 = straight down, + = toward the face) --- */
  function poseAt(name, t, talk, phase, carry) {
    var J = { lean: 0, head: 0, hipF: 3, kneeF: 3, hipB: -3, kneeB: 3, footF: 0, footB: 0,
      shF: -3, elF: 12, shB: 6, elB: 14, handF: 'fist', handB: 'fist', seat: 0, pad: 0, anchor: 'feet', carry: carry || null };
    t = num(t, 0);
    var w1 = 0, w2 = 0;
    if (talk) { var kp = Math.floor(t * 5 + num(phase, 0) * 6) % 6; w1 = [0.2, 0.85, 1, 0.45, -0.35, -0.1][kp]; w2 = [0, 0.65, 0.25, -0.45, 0.35, 0.85][kp]; }
    switch (name) {
      case 'walk': case 'march': case 'run': {
        var rate = name === 'run' ? 1.35 : (name === 'march' ? 0.95 : 0.8);
        var ph = ((t * rate + num(phase, 0)) % 1 + 1) % 1;
        ph = Math.floor(ph * 8) / 8;
        var a = Math.sin(ph * TAU), sw = Math.cos((ph + 0.07) * TAU), sw2 = Math.cos((ph + 0.57) * TAU);
        var amp = name === 'run' ? 33 : (name === 'march' ? 21 : 17);
        var kn = name === 'run' ? 88 : (name === 'march' ? 42 : 36);
        J.hipF = amp * a; J.hipB = -amp * a;
        J.kneeF = 5 + kn * Math.pow(Math.max(0, sw), 1.5); J.kneeB = 5 + kn * Math.pow(Math.max(0, sw2), 1.5);
        J.footF = -J.kneeF * 0.25; J.footB = -J.kneeB * 0.25;
        var arm = name === 'run' ? 40 : (name === 'march' ? 26 : 15);
        J.shF = -arm * a; J.shB = arm * a;
        if (name === 'run') { J.lean = 13; J.head = -6; J.elF = 88; J.elB = 88; }
        else { J.elF = 12 + Math.max(0, -a) * 22; J.elB = 12 + Math.max(0, a) * 22; J.lean = name === 'march' ? 1 : 3; }
        if (!J.carry) { J.carry = name === 'run' ? 'port' : 'slung'; }
        if (J.carry === 'port') { J.shF = 34; J.elF = 70; J.shB = 42; J.elB = 102; }
        if (J.carry === 'shoulder') { J.shF = 18; J.elF = 128; }
        break;
      }
      case 'kneel':
        J.hipF = 90; J.kneeF = 90; J.hipB = -2; J.kneeB = 96; J.footB = 55; J.lean = 6; J.shF = 14; J.elF = 40; J.shB = 20; J.elB = 50;
        if (!J.carry) { J.carry = 'hold'; }
        break;
      case 'kneelaim':
        J.hipF = 90; J.kneeF = 88; J.hipB = -4; J.kneeB = 96; J.footB = 55; J.lean = 10; J.head = 12;
        J.shF = 40; J.elF = 96; J.shB = 78; J.elB = 10; J.carry = 'aim';
        break;
      case 'aim':
        J.hipF = 15; J.kneeF = 9; J.hipB = -17; J.kneeB = 4; J.lean = 7; J.head = 11;
        J.shF = 40; J.elF = 96; J.shB = 78; J.elB = 10; J.carry = 'aim';
        break;
      case 'prone':
        J.lean = 80; J.head = -62; J.hipF = -80; J.kneeF = 6; J.hipB = -86; J.kneeB = 16; J.footF = -70; J.footB = -70;
        J.shF = -46; J.elF = 118; J.shB = -34; J.elB = 100; J.carry = 'aim'; J.pad = 0.05; J.anchor = 'hip';
        break;
      case 'salute':
        J.shF = 100; J.elF = 132; J.head = -3; J.handF = 'flat';
        break;
      case 'sit': case 'write':
        J.hipF = 86; J.kneeF = 86; J.hipB = 82; J.kneeB = 78; J.anchor = 'hip'; J.seat = 1;
        J.shF = 22; J.elF = 62; J.shB = 18; J.elB = 58;
        if (name === 'write') { J.lean = 16; J.head = 16; J.shF = 34 + Math.sin(t * 9) * 3; J.elF = 60 + Math.sin(t * 13) * 5; }
        if (talk) { J.shF += 10 + 12 * w1; J.elF += 34 + 22 * w2; J.head -= 4 + 3 * w2; J.handF = 'open'; }
        break;
      case 'speak': case 'mic':
        J.shF = 26 + 18 * (talk ? w1 : 0.2); J.elF = 72 + 26 * (talk ? w2 : 0); J.head = -5 + 3 * w2; J.lean = 3 + 2 * w1; J.handF = 'open';
        J.shB = 8; J.elB = 20;
        if (name === 'mic') { J.lean = 11 + 2 * w1; J.head = 2 + 3 * w2; J.shF = 16 + 16 * (talk ? w1 : 0); J.elF = 64 + 20 * (talk ? w2 : 0); J.shB = 24; J.elB = 70; }
        break;
      case 'grieve':
        J.head = 30; J.lean = 9; J.shF = 16; J.elF = 76; J.shB = 18; J.elB = 72; J.hipF = 2; J.hipB = -2;
        break;
      case 'point':
        J.shF = 84 + (talk ? 4 * w1 : 0); J.elF = 4; J.head = -2; J.handF = 'point';
        break;
      case 'wave': {
        var wv = Math.sin(t * 9);
        J.shF = 158; J.elF = 14 + 26 * wv; J.handF = 'open'; J.head = -8;
        break;
      }
      case 'cheer': {
        var bo = Math.sin(t * 8.4 + num(phase, 0) * TAU);
        J.shF = 155 + 10 * bo; J.elF = 12; J.shB = 150 - 8 * bo; J.elB = 14; J.head = -12; J.lean = -3; J.handF = 'open'; J.handB = 'open';
        J.hipF = 4; J.kneeF = 6 + 6 * Math.max(0, bo); J.hipB = -4; J.kneeB = 6 + 6 * Math.max(0, bo);
        break;
      }
      case 'vsign':
        J.shF = 148; J.elF = 22; J.handF = 'v'; J.head = -6;
        break;
      case 'carry':
        J.shF = 38; J.elF = 62; J.shB = 36; J.elB = 66; J.lean = -3;
        break;
      case 'lean':
        J.lean = 36; J.head = -4 + (talk ? 3 * w2 : 0); J.shF = 30 + (talk ? 16 * w1 : 0); J.elF = 16 + (talk ? 50 * Math.max(0, w2) : 0); J.shB = 24; J.elB = 20; J.hipB = -10;
        break;
      case 'hands':
        J.shF = -26; J.elF = 64; J.shB = -22; J.elB = 68; J.head = -3;
        break;
      case 'binoc':
        J.shF = 60; J.elF = 118; J.shB = 70; J.elB = 112; J.head = -8; J.handF = 'binoc';
        break;
      case 'hold':
        J.shF = 20; J.elF = 88; J.shB = 24; J.elB = 86; J.head = 14;
        break;
      case 'dig': {
        var dg = Math.sin(t * 5);
        J.lean = 28 + 10 * dg; J.shF = 40 + 20 * dg; J.elF = 20; J.shB = 60 + 20 * dg; J.elB = 30; J.hipF = 18; J.hipB = -14; J.kneeF = 20;
        break;
      }
      case 'throw':
        J.shF = 150; J.elF = 60; J.shB = 70; J.elB = 20; J.lean = -8; J.hipF = 20; J.hipB = -20; J.kneeF = 10;
        break;
      default: /* stand */
        if (talk) { J.shF = 14 + 14 * w1; J.elF = 40 + 30 * Math.max(0, w2); J.head = -3 + 2 * w2; J.handF = 'open'; }
        if (J.carry === 'hold' || J.carry === null) { /* keep */ }
    }
    return J;
  }

  /* --- resolve a figure spec from options --- */
  function hasProp(o, p) { var a = o.props; if (!a) { return false; } for (var i = 0; i < a.length; i++) { if (a[i] === p) { return true; } } return false; }
  function resolveFig(h, o) {
    var nat = NATION[o.nation] ? o.nation : 'civ';
    var N = NATION[nat], civ = nat === 'civ';
    var dress = o.dress || (civ ? 'suit' : 'field');
    var Dd = DRESS[dress] || {};
    var F = {
      h: h, nat: nat, dress: dress, civ: civ,
      heads: Dd.child ? 5.4 : 7.5,
      col: o.col || Dd.col || N.col, col2: o.col2 || Dd.col2 || (civ ? (o.col || Dd.col || N.col) : N.col2),
      hat: o.hat || (Dd.hat && (civ || dress === 'morning') ? Dd.hat : N.hat),
      hatCol: o.hatCol || null,
      legs: civ ? 'shoe' : N.legs,
      gun: o.gun || (civ ? 'none' : N.gun),
      coat: Dd.coat || (N.coat && dress === 'field' ? 1 : 0),
      skirt: Dd.skirt || 0, fem: Dd.fem || 0, child: Dd.child || 0, robe: Dd.robe || 0, tails: Dd.tails || 0,
      build: num(o.build, Dd.fem ? 0.86 : 1), belly: num(o.belly, 0),
      skin: o.skin || SKIN[Math.floor(rnd(num(o.seed, 3), 11) * SKIN.length)],
      hair: o.hairCol || (hasProp(o, 'grey') ? '#8a8680' : HAIR),
      props: o.props || [], bayonet: N.bayonet || 0, flag: o.flag || null,
      pack: !civ && (dress === 'field' || dress === 'winter') && o.pack !== false,
      boot: '#1f1b17', belt: '#3a3122', flat: !!o.flat
    };
    if (dress === 'coat' && !civ) { F.coat = 1; F.col = o.col || shadeC(N.col, 0.92); }
    if (dress === 'winter') { F.col = o.col || '#d9dee2'; F.col2 = o.col2 || '#cfd5da'; F.hat = o.hat || 'hood'; F.hatCol = F.hatCol || '#e2e6e9'; F.coat = 1; }
    if (dress === 'officer') { F.gun = o.gun || 'none'; F.hat = o.hat || 'cap'; F.pack = false; F.legs = (nat === 'us' || nat === 'uk' || nat === 'au' || nat === 'in') ? 'shoe' : 'jackboot'; F.officer = 1; }
    if (dress === 'tanker') { F.col = o.col || '#2b2b2c'; F.col2 = F.col; F.hat = o.hat || (nat === 'uk' ? 'beret' : (nat === 'su' ? 'pilot' : 'side')); F.gun = o.gun || 'none'; F.pack = false; F.legs = 'shoe'; }
    if (dress === 'sailor') {
      F.col = o.col || (nat === 'us' ? '#1d2740' : '#171d30'); F.col2 = F.col; F.hat = o.hat || (nat === 'us' ? 'sailor' : 'rncap');
      F.hatCol = F.hatCol || (F.hat === 'sailor' ? '#e8e6e0' : (nat === 'jp' ? '#1a1a22' : '#1a2034')); F.gun = o.gun || 'none'; F.pack = false; F.legs = 'shoe'; F.sailor = nat === 'us' ? 1 : 2;
    }
    if (dress === 'pilot') { F.col = o.col || '#4a3526'; F.col2 = o.col2 || '#3b3a35'; F.hat = o.hat || 'pilot'; F.gun = o.gun || 'none'; F.pack = false; F.legs = 'jackboot'; F.vest = nat === 'uk' || nat === 'us'; }
    if (dress === 'partisan') { F.col = o.col || '#3e3830'; F.col2 = o.col2 || '#35322c'; F.hat = o.hat || (nat === 'yu' ? 'side' : 'flatcap'); F.gun = o.gun || 'rifle'; F.pack = false; F.coat = 1; F.legs = 'jackboot'; }
    if (civ && dress === 'suit' && !o.hat && rnd(num(o.seed, 3), 5) < 0.25) { F.hat = 'none'; }
    if (F.fem && !o.hat) { F.hat = rnd(num(o.seed, 5), 7) < 0.45 ? 'scarf' : 'none'; }
    if (dress === 'nurse') { F.hat = o.hat || 'scarf'; }
    if (dress === 'child') { F.hat = o.hat || (rnd(num(o.seed, 2), 9) < 0.5 ? 'flatcap' : 'none'); }
    if (!F.hatCol) {
      if (F.hat === 'brodie' || F.hat === 'm1' || F.hat === 'stahl' || F.hat === 'ssh40' || F.hat === 'adrian' || F.hat === 'm33' || F.hat === 'jphelmet') { F.hatCol = N.helm; }
      else if (F.hat === 'fedora' || F.hat === 'homburg' || F.hat === 'bowler' || F.hat === 'top') { F.hatCol = civ ? mix('#23201c', F.col, 0.3) : '#2a2622'; }
      else if (F.hat === 'scarf') { F.hatCol = DRESS[dress] && DRESS[dress].scarfCol ? DRESS[dress].scarfCol : mix('#6a4a3a', F.col, 0.4); }
      else if (F.hat === 'turban') { F.hatCol = '#b8ad94'; }
      else if (F.hat === 'ushanka' || F.hat === 'kalpak') { F.hatCol = '#3a3129'; }
      else if (F.hat === 'beret') { F.hatCol = '#1c1c20'; }
      else { F.hatCol = shadeC(F.col, 0.95); }
    }
    return F;
  }

  function isHelmet(h) { return h === 'brodie' || h === 'm1' || h === 'stahl' || h === 'ssh40' || h === 'adrian' || h === 'm33' || h === 'jphelmet'; }

  /* --- head + hat outline, head-local coords (x forward, y down, unit u) --- */
  function headPath(p, u, cx, cy, rot, F, tier) {
    var c = Math.cos(rot), s = Math.sin(rot);
    function X(x, y) { return cx + (x * c - y * s) * u; }
    function Y(x, y) { return cy + (x * s + y * c) * u; }
    var pts = [0.02, -0.56, -0.3, -0.48, -0.46, -0.16, -0.4, 0.2, -0.18, 0.4, 0.14, 0.5, 0.36, 0.54, 0.43, 0.4, 0.42, 0.3, 0.5, 0.2, 0.55, 0.08, 0.44, -0.08, 0.46, -0.2, 0.38, -0.42];
    if (F.fem || F.child) { pts[11] = 0.46; pts[13] = 0.48; pts[12] = 0.3; pts[21] = 0.12; }
    var out = [];
    for (var i = 0; i < pts.length; i += 2) { out.push(X(pts[i], pts[i + 1]), Y(pts[i], pts[i + 1])); }
    poly(p, out);
  }
  function hatPaths(u, cx, cy, rot, hat, F) {
    var c = Math.cos(rot), s = Math.sin(rot);
    function T(arr) { var o = []; for (var i = 0; i < arr.length; i += 2) { o.push(cx + (arr[i] * c - arr[i + 1] * s) * u, cy + (arr[i] * s + arr[i + 1] * c) * u); } return o; }
    function E(p, x, y, rx, ry, r2) { var X = cx + (x * c - y * s) * u, Y = cy + (x * s + y * c) * u; ell(p, X, Y, rx * u, ry * u, rot + (r2 || 0)); }
    var p = NP(), p2 = null;
    switch (hat) {
      case 'brodie':
        E(p, 0.02, -0.4, 0.5, 0.26); E(p, 0.03, -0.3, 0.98, 0.09); break;
      case 'm1':
        poly(p, T([-0.58, 0.14, -0.6, -0.14, -0.46, -0.46, -0.18, -0.64, 0.18, -0.64, 0.46, -0.46, 0.6, -0.16, 0.62, 0.02, 0.5, 0.0, -0.3, 0.1])); break;
      case 'ssh40':
        poly(p, T([-0.6, 0.16, -0.58, -0.18, -0.44, -0.5, -0.14, -0.68, 0.2, -0.66, 0.46, -0.48, 0.6, -0.16, 0.66, 0.06, 0.52, 0.02, -0.34, 0.12])); break;
      case 'stahl':
        poly(p, T([0.6, -0.02, 0.52, -0.14, 0.46, -0.4, 0.22, -0.62, -0.14, -0.64, -0.44, -0.48, -0.56, -0.2, -0.6, 0.02, -0.76, 0.24, -0.46, 0.2, -0.18, 0.12, 0.1, 0.02, 0.4, -0.02])); break;
      case 'm33': case 'jphelmet':
        poly(p, T([-0.56, 0.08, -0.54, -0.2, -0.4, -0.5, -0.1, -0.64, 0.2, -0.62, 0.44, -0.46, 0.56, -0.18, 0.62, 0.02, 0.4, -0.02, -0.3, 0.06])); break;
      case 'adrian':
        E(p, 0.0, -0.36, 0.5, 0.3);
        poly(p, T([0.28, -0.6, -0.34, -0.6, -0.3, -0.72, 0.22, -0.72]));
        poly(p, T([0.24, -0.16, 0.74, -0.06, 0.72, 0.0, 0.2, -0.08]));
        poly(p, T([-0.24, -0.16, -0.7, -0.04, -0.7, 0.02, -0.22, -0.08])); break;
      case 'pilotka': case 'side':
        poly(p, T([0.46, -0.3, 0.34, -0.5, 0.02, -0.64, -0.36, -0.6, -0.5, -0.34, -0.2, -0.4, 0.2, -0.38])); break;
      case 'ushanka':
        smooth(p, T([-0.58, -0.2, -0.56, -0.66, -0.2, -0.82, 0.26, -0.8, 0.56, -0.6, 0.58, -0.22, 0.2, -0.3, -0.2, -0.3]));
        poly(p, T([-0.5, -0.3, -0.18, -0.3, -0.12, 0.3, -0.42, 0.26])); break;
      case 'hood':
        smooth(p, T([-0.58, 0.46, -0.64, -0.2, -0.36, -0.66, 0.1, -0.74, 0.46, -0.56, 0.56, -0.22, 0.36, -0.3, 0.22, 0.3, 0.3, 0.6, -0.2, 0.62])); break;
      case 'jpcap':
        E(p, -0.02, -0.38, 0.48, 0.26);
        poly(p, T([0.34, -0.24, 0.72, -0.14, 0.7, -0.08, 0.3, -0.16]));
        poly(p, T([-0.52, -0.28, -0.14, -0.3, 0.02, 0.18, -0.12, 0.5, -0.62, 0.46])); break;
      case 'rogatywka':
        poly(p, T([-0.44, -0.24, -0.46, -0.44, -0.66, -0.66, -0.2, -0.62, 0.2, -0.66, 0.62, -0.7, 0.44, -0.44, 0.44, -0.24]));
        poly(p, T([0.38, -0.28, 0.74, -0.16, 0.72, -0.1, 0.34, -0.2])); break;
      case 'kalpak':
        poly(p, T([-0.46, -0.24, -0.5, -0.94, -0.2, -1.02, 0.2, -1.02, 0.48, -0.94, 0.46, -0.24])); break;
      case 'softcap': case 'tcap':
        poly(p, T([-0.48, -0.24, -0.5, -0.56, -0.2, -0.68, 0.34, -0.66, 0.48, -0.4, 0.46, -0.24]));
        poly(p, T([0.38, -0.3, 0.74, -0.2, 0.72, -0.14, 0.34, -0.22])); break;
      case 'cap':
        poly(p, T([-0.44, -0.26, -0.46, -0.44, -0.64, -0.6, -0.3, -0.7, 0.2, -0.74, 0.66, -0.76, 0.46, -0.46, 0.44, -0.26]));
        poly(p, T([0.36, -0.3, 0.76, -0.14, 0.72, -0.08, 0.3, -0.2])); break;
      case 'kepi':
        poly(p, T([-0.44, -0.24, -0.4, -0.96, 0.32, -0.9, 0.44, -0.24]));
        poly(p, T([0.36, -0.3, 0.78, -0.26, 0.76, -0.2, 0.34, -0.22])); break;
      case 'beret':
        smooth(p, T([-0.46, -0.3, -0.62, -0.52, -0.3, -0.72, 0.2, -0.7, 0.56, -0.54, 0.46, -0.34])); break;
      case 'fedora': case 'slouch':
        poly(p, T([-0.42, -0.3, -0.36, -0.72, -0.1, -0.66, 0.08, -0.74, 0.34, -0.72, 0.42, -0.3]));
        poly(p, T([-0.82, -0.26, -0.5, -0.36, 0.5, -0.36, (hat === 'slouch' ? 0.95 : 0.84), -0.24, 0.6, -0.2, -0.6, -0.22])); break;
      case 'homburg':
        poly(p, T([-0.42, -0.3, -0.4, -0.72, -0.1, -0.8, 0.0, -0.7, 0.1, -0.8, 0.4, -0.72, 0.42, -0.3]));
        poly(p, T([-0.78, -0.4, -0.66, -0.3, 0.66, -0.3, 0.8, -0.4, 0.72, -0.22, -0.72, -0.22])); break;
      case 'bowler':
        E(p, 0.0, -0.48, 0.46, 0.34);
        poly(p, T([-0.66, -0.36, -0.5, -0.3, 0.5, -0.3, 0.68, -0.36, 0.6, -0.24, -0.6, -0.24])); break;
      case 'top':
        poly(p, T([-0.4, -0.3, -0.44, -1.26, 0.44, -1.26, 0.4, -0.3]));
        poly(p, T([-0.7, -0.36, -0.52, -0.28, 0.52, -0.28, 0.7, -0.36, 0.62, -0.22, -0.62, -0.22])); break;
      case 'flatcap':
        smooth(p, T([-0.46, -0.28, -0.5, -0.5, -0.1, -0.64, 0.46, -0.56, 0.6, -0.4, 0.4, -0.32]));
        poly(p, T([0.36, -0.36, 0.74, -0.28, 0.7, -0.22, 0.34, -0.26])); break;
      case 'scarf':
        smooth(p, T([-0.56, 0.3, -0.6, -0.2, -0.36, -0.64, 0.12, -0.7, 0.46, -0.5, 0.52, -0.2, 0.36, -0.26, 0.24, 0.22, 0.2, 0.46, -0.3, 0.5])); break;
      case 'sailor':
        poly(p, T([-0.44, -0.3, -0.5, -0.66, 0.46, -0.68, 0.44, -0.3])); break;
      case 'rncap':
        smooth(p, T([-0.44, -0.28, -0.62, -0.5, -0.5, -0.66, 0.0, -0.72, 0.54, -0.66, 0.66, -0.5, 0.46, -0.28]));
        p2 = NP(); poly(p2, T([-0.47, -0.27, 0.48, -0.27, 0.5, -0.38, -0.49, -0.38])); break;
      case 'pilot':
        smooth(p, T([-0.52, 0.36, -0.56, -0.2, -0.36, -0.62, 0.1, -0.7, 0.46, -0.5, 0.5, -0.28, 0.36, -0.2, 0.1, 0.1, -0.1, 0.4]));
        p2 = NP(); E(p2, 0.3, -0.5, 0.18, 0.12); break;
      case 'turban':
        smooth(p, T([-0.5, -0.2, -0.56, -0.56, -0.2, -0.8, 0.26, -0.8, 0.56, -0.56, 0.5, -0.2, 0.1, -0.3])); break;
      default:
        return null;
    }
    return { p: p, p2: p2 };
  }
  function hairPath(u, cx, cy, rot, style) {
    var c = Math.cos(rot), s = Math.sin(rot);
    function T(arr) { var o = []; for (var i = 0; i < arr.length; i += 2) { o.push(cx + (arr[i] * c - arr[i + 1] * s) * u, cy + (arr[i] * s + arr[i + 1] * c) * u); } return o; }
    var p = NP();
    if (style === 'bald') { poly(p, T([-0.44, -0.06, -0.48, 0.18, -0.3, 0.2, -0.36, -0.04])); return p; }
    if (style === 'fem') { smooth(p, T([0.36, -0.44, 0.0, -0.64, -0.4, -0.52, -0.56, -0.16, -0.6, 0.24, -0.4, 0.34, -0.3, 0.0, 0.1, -0.36])); return p; }
    if (style === 'swept') { smooth(p, T([0.4, -0.4, 0.2, -0.66, -0.3, -0.66, -0.54, -0.3, -0.5, 0.1, -0.34, 0.02, -0.2, -0.3, 0.2, -0.4])); return p; }
    smooth(p, T([0.4, -0.38, 0.16, -0.62, -0.28, -0.6, -0.5, -0.3, -0.46, 0.08, -0.34, 0.0, -0.18, -0.3, 0.2, -0.36]));
    return p;
  }

  /* --- build all parts of a figure (local coords: feet at 0,0; facing +x) --- */
  function figParts(F, J, tier, t) {
    var h = F.h, u = h / F.heads, parts = [], pts = {}, BB = [1e9, 1e9, -1e9, -1e9];
    function bb(x, y, r) { if (x - r < BB[0]) { BB[0] = x - r; } if (y - r < BB[1]) { BB[1] = y - r; } if (x + r > BB[2]) { BB[2] = x + r; } if (y + r > BB[3]) { BB[3] = y + r; } }
    var ch = F.child ? 0.72 : 1;
    var TH = 1.86 * ch, SH = 1.8 * ch, FT = 0.24, UA = 1.4 * ch, FA = 1.18 * ch, TL = (F.child ? 2.0 : 2.45);
    var lean = J.lean, B = F.build;
    function leg(a, k) {
      var kx = sd(a) * TH, ky = cd(a) * TH, b = a - k;
      return { kx: kx, ky: ky, ax: kx + sd(b) * SH, ay: ky + cd(b) * SH, b: b };
    }
    var lf = leg(J.hipF, J.kneeF), lb = leg(J.hipB, J.kneeB);
    var low = Math.max(lf.ay + FT, lb.ay + FT, lf.ky + 0.22, lb.ky + 0.22) + J.pad;
    var ax = J.anchor === 'hip' ? 0 : (lf.ax + lb.ax) / 2;
    if (J.anchor === 'hip' && J.lean > 60) { ax = -0.6; }
    var hx = -ax * u, hy = -low * u;
    var ux = sd(lean), uy = -cd(lean), fx = cd(lean), fy = sd(lean);
    function PT(a, b) { return [hx + (ux * a + fx * b) * u, hy + (uy * a + fy * b) * u]; }
    function jn(a) { return [sd(a), cd(a)]; }
    /* arms */
    var shF = PT(TL - 0.32, -0.06), shB = PT(TL - 0.34, -0.2);
    var aF = J.shF + lean, aB = J.shB + lean;
    var dF = jn(aF), eF = [shF[0] + dF[0] * UA * u, shF[1] + dF[1] * UA * u];
    var dF2 = jn(aF + J.elF), wF = [eF[0] + dF2[0] * FA * u, eF[1] + dF2[1] * FA * u];
    var dB = jn(aB), eB = [shB[0] + dB[0] * UA * u, shB[1] + dB[1] * UA * u];
    var dB2 = jn(aB + J.elB), wB = [eB[0] + dB2[0] * FA * u, eB[1] + dB2[1] * FA * u];
    var hF = [wF[0] + dF2[0] * 0.26 * u, wF[1] + dF2[1] * 0.26 * u], hB = [wB[0] + dB2[0] * 0.26 * u, wB[1] + dB2[1] * 0.26 * u];
    /* head */
    var neck = PT(TL, 0.08), hr = (lean + J.head) * D2R;
    var hdir = [Math.sin(hr), -Math.cos(hr)];
    var hc = [neck[0] + hdir[0] * 0.62 * u + Math.cos(hr) * 0.06 * u, neck[1] + hdir[1] * 0.62 * u + Math.sin(hr) * 0.06 * u];
    pts.head = hc; pts.handF = hF; pts.handB = hB; pts.u = u;
    bb(hc[0], hc[1], u * 1.45); bb(hc[0], hc[1] - u * 0.7, u * 0.9); bb(neck[0], neck[1], u * 1.1);
    bb(hx, hy, u * 1.0); bb(shF[0], shF[1], u * 0.8); bb(shB[0], shB[1], u * 0.8);
    bb(eF[0], eF[1], u * 0.5); bb(eB[0], eB[1], u * 0.5); bb(hF[0], hF[1], u * 0.6); bb(hB[0], hB[1], u * 0.6);
    bb(hx + lf.kx * u, hy + lf.ky * u, u * 0.7); bb(hx + lb.kx * u, hy + lb.ky * u, u * 0.7);
    bb(hx + lf.ax * u, hy + lf.ay * u, u * 1.1); bb(hx + lb.ax * u, hy + lb.ay * u, u * 1.1);
    bb(0, 0, u * 0.3);
    pts.mouth = [hc[0] + (0.46 * Math.cos(hr) - 0.33 * Math.sin(hr)) * u, hc[1] + (0.46 * Math.sin(hr) + 0.33 * Math.cos(hr)) * u];
    pts.eye = [hc[0] + (0.32 * Math.cos(hr) + 0.02 * Math.sin(hr)) * u, hc[1] + (0.32 * Math.sin(hr) - 0.02 * Math.cos(hr)) * u];
    pts.top = [hc[0], hc[1] - 0.6 * u];
    var col = F.col, col2 = F.col2, skin = F.skin, boot = F.boot;
    var small = tier === 0;
    function addLimb(x0, y0, w0, x1, y1, w1, c, s) { var p = NP(); limb(p, x0, y0, w0 * u, x1, y1, w1 * u); parts.push({ p: p, c: c, s: (s || 0.22) * u }); }
    function hand(pt, d, kind, c) {
      if (small) { return; }
      var p = NP();
      var ang = Math.atan2(d[1], d[0]);
      if (kind === 'open' || kind === 'flat') { ell(p, pt[0], pt[1], 0.27 * u, 0.12 * u, ang); }
      else if (kind === 'point') { ell(p, pt[0] + d[0] * 0.08 * u, pt[1] + d[1] * 0.08 * u, 0.3 * u, 0.09 * u, ang); ell(p, pt[0], pt[1], 0.17 * u, 0.14 * u, ang); }
      else if (kind === 'v') { limb(p, pt[0], pt[1], 0.09 * u, pt[0] + Math.cos(ang - 0.3) * 0.42 * u, pt[1] + Math.sin(ang - 0.3) * 0.42 * u, 0.05 * u); limb(p, pt[0], pt[1], 0.09 * u, pt[0] + Math.cos(ang + 0.3) * 0.42 * u, pt[1] + Math.sin(ang + 0.3) * 0.42 * u, 0.05 * u); ell(p, pt[0] - d[0] * 0.05 * u, pt[1] - d[1] * 0.05 * u, 0.16 * u, 0.13 * u, ang); }
      else { ell(p, pt[0], pt[1], 0.17 * u, 0.14 * u, ang); }
      parts.push({ p: p, c: c || skin, s: 0.1 * u });
    }
    function armParts(sh, el, wr, hd, d2, handKind, far) {
      var sc = F.cape ? F.capeCol : col, ap = NP();
      chain(ap, sh[0], sh[1], 0.27 * B * u, el[0], el[1], 0.2 * u, wr[0], wr[1], 0.135 * u);
      parts.push({ p: ap, c: sc, s: 0.19 * u });
      hand(hd, d2, handKind, far ? mix(skin, '#000000', 0.1) : skin);
    }
    function legParts(L0, far) {
      var hp = [hx + fx * (far ? -0.08 : 0.06) * u, hy + fy * (far ? -0.08 : 0.06) * u];
      var kx = hx + L0.kx * u, ky = hy + L0.ky * u, axx = hx + L0.ax * u, ayy = hy + L0.ay * u;
      var tc = F.skirt ? mix(F.skin, '#3a3030', 0.35) : col2;
      var lp = NP();
      chain(lp, hp[0], hp[1], 0.43 * (F.fem ? 0.86 : 1) * u, kx, ky, 0.28 * u, axx, ayy, 0.17 * u);
      parts.push({ p: lp, c: tc, s: 0.27 * u });
      var lg = F.legs;
      if (!small && (lg === 'jackboot' || lg === 'puttee' || lg === 'legging')) {
        var fr = lg === 'jackboot' ? 0.78 : (lg === 'puttee' ? 0.45 : 0.4);
        var bx = kx + (axx - kx) * (1 - fr), by = ky + (ayy - ky) * (1 - fr);
        var bc = lg === 'jackboot' ? boot : (lg === 'puttee' ? mix(col2, '#8a7a58', 0.25) : mix(col2, '#a09474', 0.4));
        addLimb(bx, by, lg === 'jackboot' ? 0.235 : 0.21, axx, ayy, 0.175, bc, 0.18);
      }
      var fa = (L0.b * 0.0) + (far ? J.footB : J.footF);
      var fp = NP(), fc = Math.cos(fa * D2R), fs = Math.sin(fa * D2R);
      var fl = F.child ? 0.62 : 0.78, fh = 0.26;
      var fpts = [-0.2, -0.12, 0.12, -0.2, fl * 0.7, -0.12, fl, 0.02, fl, fh * 0.5, -0.24, fh * 0.5];
      var tp = [];
      for (var i = 0; i < fpts.length; i += 2) { tp.push(axx + (fpts[i] * fc - fpts[i + 1] * fs) * u, ayy + (fpts[i] * fs + fpts[i + 1] * fc) * u + 0.02 * u); }
      poly(fp, tp);
      parts.push({ p: fp, c: F.legs === 'shoe' && F.fem ? '#2a1a18' : boot, s: 0.12 * u });
    }
    /* weapon geometry */
    var carry = J.carry || (F.gun === 'none' ? null : 'hold');
    if (F.gun === 'none') { carry = null; }
    var gunLen = F.gun === 'smg' ? 3.0 : (F.gun === 'pistol' ? 0.9 : 5.3);
    var gunPts = null;
    if (carry && F.gun !== 'none') {
      var bx0, by0, dx, dy, l;
      if (carry === 'aim' || carry === 'port') {
        dx = hB[0] - hF[0]; dy = hB[1] - hF[1]; l = Math.sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l;
        if (carry === 'port' && F.gun === 'smg') { dx = 0.92; dy = -0.38; }
        bx0 = hF[0] - dx * 0.9 * u; by0 = hF[1] - dy * 0.9 * u;
      } else if (carry === 'shoulder') {
        dx = shF[0] - hF[0] - 0.2 * u; dy = shF[1] - hF[1] - 0.9 * u; l = Math.sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l;
        bx0 = hF[0] - dx * 0.5 * u; by0 = hF[1] - dy * 0.5 * u;
      } else if (carry === 'slung') {
        var b0 = PT(-0.2, -0.78), b1 = PT(TL + 0.6, -1.25);
        dx = b1[0] - b0[0]; dy = b1[1] - b0[1]; l = Math.sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l;
        bx0 = b0[0]; by0 = b0[1];
      } else { /* hold: vertical by the near hand, butt on the ground */
        dx = 0.03; dy = -1; bx0 = hF[0] + 0.12 * u; by0 = F.gun === 'smg' ? hF[1] + 0.8 * u : 0;
        if (F.gun === 'smg') { dx = 0.35; dy = -0.94; }
      }
      gunPts = { x: bx0, y: by0, dx: dx, dy: dy, len: gunLen * u, back: carry === 'slung' };
    }
    function gunParts() {
      if (!gunPts) { return; }
      var G = gunPts, L2 = G.len, x0 = G.x, y0 = G.y, dx = G.dx, dy = G.dy, nx = -dy, ny = dx;
      bb(x0, y0, u * 0.4); bb(x0 + dx * (L2 + 1.2 * u), y0 + dy * (L2 + 1.2 * u), u * 0.5);
      if (F.gun === 'rifle') {
        var p = NP();
        poly(p, [x0 + nx * 0.16 * u, y0 + ny * 0.16 * u, x0 + dx * L2 * 0.3 + nx * 0.1 * u, y0 + dy * L2 * 0.3 + ny * 0.1 * u,
          x0 + dx * L2 * 0.72 + nx * 0.07 * u, y0 + dy * L2 * 0.72 + ny * 0.07 * u, x0 + dx * L2 * 0.72 - nx * 0.05 * u, y0 + dy * L2 * 0.72 - ny * 0.05 * u,
          x0 + dx * L2 * 0.3 - nx * 0.06 * u, y0 + dy * L2 * 0.3 - ny * 0.06 * u, x0 - nx * 0.14 * u, y0 - ny * 0.14 * u]);
        parts.push({ p: p, c: '#4a3222', s: 0.06 * u });
        var p2 = NP(); limb(p2, x0 + dx * L2 * 0.5, y0 + dy * L2 * 0.5, 0.045 * u, x0 + dx * L2, y0 + dy * L2, 0.035 * u);
        parts.push({ p: p2, c: '#2b2b2e', s: 0.03 * u });
        if (F.bayonet || F.nat === 'su') {
          var p3 = NP(); limb(p3, x0 + dx * L2, y0 + dy * L2, 0.03 * u, x0 + dx * (L2 + 1.1 * u), y0 + dy * (L2 + 1.1 * u), 0.008 * u);
          parts.push({ p: p3, c: '#9aa0a4', s: 0.02 * u });
        }
        pts.muzzle = [x0 + dx * L2, y0 + dy * L2];
      } else if (F.gun === 'smg') {
        var q = NP(); limb(q, x0, y0, 0.12 * u, x0 + dx * L2 * 0.45, y0 + dy * L2 * 0.45, 0.1 * u); parts.push({ p: q, c: '#4a3222', s: 0.06 * u });
        var q2 = NP(); limb(q2, x0 + dx * L2 * 0.4, y0 + dy * L2 * 0.4, 0.09 * u, x0 + dx * L2, y0 + dy * L2, 0.06 * u); parts.push({ p: q2, c: '#2e2e30', s: 0.04 * u });
        if (F.nat === 'su') { var q3 = NP(); ell(q3, x0 + dx * L2 * 0.5 - nx * 0.25 * u, y0 + dy * L2 * 0.5 - ny * 0.25 * u, 0.3 * u, 0.3 * u, 0); parts.push({ p: q3, c: '#2e2e30', s: 0.1 * u }); }
        pts.muzzle = [x0 + dx * L2, y0 + dy * L2];
      } else if (F.gun === 'pistol') {
        var r = NP(); limb(r, hF[0], hF[1], 0.08 * u, hF[0] + dF2[0] * 0.7 * u, hF[1] + dF2[1] * 0.7 * u, 0.06 * u); parts.push({ p: r, c: '#2a2a2c', s: 0.03 * u });
        pts.muzzle = [hF[0] + dF2[0] * 0.7 * u, hF[1] + dF2[1] * 0.7 * u];
      }
    }
    /* ---- draw order ---- */
    var hasCape = hasProp(F, 'cape');
    F.cape = hasCape; F.capeCol = F.capeC || mix(col, '#101218', 0.35);
    /* far arm */
    if (!hasCape) { armParts(shB, eB, wB, hB, dB2, J.handB, true); }
    /* slung rifle behind */
    if (gunPts && gunPts.back) { gunParts(); }
    /* far leg, near leg */
    legParts(lb, true);
    legParts(lf, false);
    /* pack */
    if (F.pack && !small) { var pk = NP(); var a1 = PT(TL - 0.25, -0.5), a2 = PT(TL - 0.3, -1.05), a3 = PT(1.05, -1.0), a4 = PT(1.0, -0.45); smooth(pk, [a1[0], a1[1], a2[0], a2[1], a3[0], a3[1], a4[0], a4[1]]); parts.push({ p: pk, c: mix(col, '#5a5238', 0.4), s: 0.2 * u }); }
    /* coat skirt / dress / robe */
    var kmx = Math.max(lf.kx, lb.kx), kmn = Math.min(lf.kx, lb.kx), kmy = Math.max(lf.ky, lb.ky);
    if (F.coat || F.skirt || F.robe || F.tails) {
      var hemY = F.robe ? Math.max(lf.ay, lb.ay) - 0.1 : (F.skirt ? kmy + 0.75 : (F.tails ? kmy - 0.1 : kmy + 0.42));
      var w0 = PT(0.95, -0.5 * B), w1 = PT(0.95, 0.46 * B);
      var sk = NP();
      var hbx = (kmn - 0.62) * u + hx, hfx = (kmx + 0.44) * u + hx;
      if (J.seat) { hbx = hx + (kmn - 0.3) * u; hfx = hx + (kmx + 0.3) * u; }
      if (F.tails) { hfx = hx + 0.2 * u; }
      poly(sk, [w0[0], w0[1], hbx, hy + hemY * u, hfx, hy + (hemY - (F.tails ? 0 : 0.08)) * u, w1[0], w1[1]]);
      bb(hbx, hy + hemY * u, u * 0.3); bb(hfx, hy + hemY * u, u * 0.3);
      parts.push({ p: sk, c: F.skirt ? col2 : col, s: 0.34 * u });
    }
    /* torso */
    var bl = F.belly * 0.35, fe = F.fem ? 1 : 0;
    var tb = [[-0.24, -0.6, 0.46 + bl * 0.4], [0.3, -0.62, 0.5 + bl], [0.98, -0.5 * (fe ? 0.86 : 1), 0.48 * (fe ? 0.84 : 1) + bl * 1.1],
      [1.6, -0.56, 0.74 + fe * 0.08 + bl * 0.6], [2.1, -0.66, 0.62], [TL - 0.05, -0.46, 0.4], [TL + 0.04, -0.26, 0.2]];
    var tpts = [], i2;
    for (i2 = 0; i2 < tb.length; i2++) { var q1 = PT(tb[i2][0], tb[i2][1] * B); tpts.push(q1[0], q1[1]); }
    for (i2 = tb.length - 1; i2 >= 0; i2--) { var q2p = PT(tb[i2][0], tb[i2][2] * B); tpts.push(q2p[0], q2p[1]); }
    var tp = NP(); poly(tp, tpts);
    parts.push({ p: tp, c: col, s: 0.42 * u * B });
    if (!small && (F.officer || !F.civ) && !F.sailor && F.dress !== 'winter') {
      var bp = NP(); var b1p = PT(0.92, -0.47 * B), b2p = PT(0.92, 0.44 * B), b3p = PT(1.08, 0.45 * B), b4p = PT(1.08, -0.48 * B);
      poly(bp, [b1p[0], b1p[1], b2p[0], b2p[1], b3p[0], b3p[1], b4p[0], b4p[1]]); parts.push({ p: bp, c: F.belt, s: 0.05 * u });
    }
    if (!small && F.vest) { var vp = NP(); var v1 = PT(1.1, 0.3), v2 = PT(1.9, 0.5), v3 = PT(2.1, 0.1), v4 = PT(1.2, -0.1); smooth(vp, [v1[0], v1[1], v2[0], v2[1], v3[0], v3[1], v4[0], v4[1]]); parts.push({ p: vp, c: '#b39a3a', s: 0.15 * u }); }
    if (!small && F.sailor) {
      var cp = NP(); var c1 = PT(2.25, -0.3), c2 = PT(1.55, -0.66), c3 = PT(1.7, -0.18); poly(cp, [c1[0], c1[1], c2[0], c2[1], c3[0], c3[1]]); parts.push({ p: cp, c: F.sailor === 2 ? '#2f4470' : '#2a3a5c', s: 0.08 * u });
      if (tier >= 1) { var cs = NP(); cs.moveTo(c2[0] + 0.08 * u, c2[1] - 0.02 * u); cs.lineTo(c3[0] + 0.05 * u, c3[1] - 0.05 * u); parts.push({ p: cs, fill: null, glow: null, c: '#e8e6e0', stroke: Math.max(0.6, 0.045 * u), norim: true }); }
      if (F.sailor === 2) { var vn = NP(); var v1 = PT(2.3, 0.18), v2 = PT(1.75, 0.5), v3 = PT(2.3, 0.42); poly(vn, [v1[0], v1[1], v2[0], v2[1], v3[0], v3[1]]); parts.push({ p: vn, c: '#e8e6e0', s: 0.02 * u }); }
    }
    /* neck + head */
    var nk = NP(); limb(nk, neck[0], neck[1], 0.17 * u, hc[0] - hdir[0] * 0.25 * u, hc[1] - hdir[1] * 0.25 * u, 0.16 * u);
    parts.push({ p: nk, c: skin, s: 0.1 * u });
    var hp2 = NP(); headPath(hp2, u, hc[0], hc[1], hr, F, tier);
    parts.push({ p: hp2, c: skin, s: 0.3 * u });
    /* hair / hat */
    var hat = F.hat;
    if (hat === 'none' || !hat) {
      var hs = hasProp(F, 'bald') ? 'bald' : (F.fem ? 'fem' : (F.swept ? 'swept' : 'm'));
      parts.push({ p: hairPath(u, hc[0], hc[1], hr, hs), c: F.hair, s: 0.12 * u });
    } else {
      var HP = hatPaths(u, hc[0], hc[1], hr, hat, F);
      if (HP) {
        parts.push({ p: HP.p, c: F.hatCol, s: 0.3 * u });
        if (HP.p2 && !small) { parts.push({ p: HP.p2, c: hat === 'rncap' ? '#0c0c10' : '#8a7a5a', s: 0.06 * u }); }
      }
    }
    /* face suggestion */
    if (tier >= 2) {
      var ep = NP(); ell(ep, pts.eye[0] - 0.02 * u, pts.eye[1] + 0.02 * u, 0.11 * u, 0.065 * u, hr);
      parts.push({ p: ep, fill: 'rgba(0,0,0,0.38)' });
      if (hasProp(F, 'moustache')) { var mp = NP(); ell(mp, hc[0] + (0.43 * Math.cos(hr) - 0.25 * Math.sin(hr)) * u, hc[1] + (0.43 * Math.sin(hr) + 0.25 * Math.cos(hr)) * u, 0.1 * u, 0.045 * u, hr); parts.push({ p: mp, c: F.hair === HAIR ? '#1a1510' : F.hair, s: 0.02 * u }); }
      if (hasProp(F, 'beard')) { var bd = NP(); ell(bd, hc[0] + (0.26 * Math.cos(hr) - 0.42 * Math.sin(hr)) * u, hc[1] + (0.26 * Math.sin(hr) + 0.42 * Math.cos(hr)) * u, 0.24 * u, 0.16 * u, hr); parts.push({ p: bd, c: F.hair, s: 0.06 * u }); }
    }
    /* cape over the shoulders (arms hidden) */
    if (hasCape) {
      var cpp = NP(), hem = J.seat ? 0.5 : 0.1;
      var cq = [PT(TL + 0.1, -0.18), PT(TL - 0.22, -0.92), PT(1.2, -1.02), PT(hem, -0.86), PT(hem - 0.05, 0.1), PT(hem + 0.1, 0.98), PT(TL - 0.45, 1.02), PT(TL - 0.05, 0.4)], cqa = [];
      for (var cqi = 0; cqi < cq.length; cqi++) { cqa.push(cq[cqi][0], cq[cqi][1]); }
      smooth(cpp, cqa);
      for (var cqj = 0; cqj < cqa.length; cqj += 2) { bb(cqa[cqj], cqa[cqj + 1], u * 0.3); }
      parts.push({ p: cpp, c: F.capeCol, s: 0.45 * u });
    }
    /* weapon in front, near arm, held props */
    if (gunPts && !gunPts.back) { gunParts(); }
    if (!hasCape) { armParts(shF, eF, wF, hF, dF2, J.handF, false); }
    else if (J.handF === 'open') { hand(hF, dF2, 'open'); }
    /* props */
    if (!small) {
      var pr = F.props;
      for (var k = 0; k < pr.length; k++) {
        var pp = NP(), nm = pr[k];
        if (nm === 'cigar') { var m0 = pts.mouth; limb(pp, m0[0], m0[1], 0.055 * u, m0[0] + 0.42 * u, m0[1] - 0.04 * u, 0.05 * u); parts.push({ p: pp, c: '#5a3a24', s: 0.02 * u }); pts.smoke = [m0[0] + 0.44 * u, m0[1] - 0.05 * u]; var gl = NP(); ell(gl, m0[0] + 0.44 * u, m0[1] - 0.04 * u, 0.05 * u, 0.05 * u, 0); parts.push({ p: gl, glow: '#ff9a4a' }); }
        else if (nm === 'holder') { var m1 = pts.mouth; limb(pp, m1[0], m1[1], 0.025 * u, m1[0] + 0.62 * u, m1[1] - 0.36 * u, 0.02 * u); parts.push({ p: pp, c: '#2a2a2a', s: 0.01 * u }); pts.smoke = [m1[0] + 0.64 * u, m1[1] - 0.38 * u]; }
        else if (nm === 'pipe') { var m2 = pts.mouth; limb(pp, m2[0], m2[1], 0.035 * u, m2[0] + 0.34 * u, m2[1] + 0.12 * u, 0.03 * u); ell(pp, m2[0] + 0.38 * u, m2[1] + 0.02 * u, 0.09 * u, 0.13 * u, 0); parts.push({ p: pp, c: F.corncob ? '#a88a58' : '#3a2618', s: 0.03 * u }); pts.smoke = [m2[0] + 0.38 * u, m2[1] - 0.12 * u]; }
        else if (nm === 'glasses' || nm === 'sunglasses') { ell(pp, pts.eye[0] + 0.02 * u, pts.eye[1], 0.11 * u, (nm === 'sunglasses' ? 0.09 : 0.1) * u, hr); if (nm === 'sunglasses') { parts.push({ p: pp, fill: '#0c0c0e' }); } parts.push({ p: pp, glow: 'rgba(255,240,210,0.0)' }); pts.glasses = [pts.eye[0] + 0.02 * u, pts.eye[1]]; }
        else if (nm === 'cane' || nm === 'umbrella') { bb(hF[0] + 0.5 * u, 0, u * 0.3); limb(pp, hF[0], hF[1], (nm === 'umbrella' ? 0.1 : 0.05) * u, hF[0] + 0.5 * u, 0, (nm === 'umbrella' ? 0.03 : 0.04) * u); parts.push({ p: pp, c: nm === 'umbrella' ? '#1a1a1c' : '#3a2a1c', s: 0.03 * u }); }
        else if (nm === 'papers') { var pa = hB; poly(pp, [pa[0] - 0.1 * u, pa[1] - 0.5 * u, pa[0] + 0.55 * u, pa[1] - 0.62 * u, pa[0] + 0.62 * u, pa[1] + 0.2 * u, pa[0] - 0.02 * u, pa[1] + 0.3 * u]); parts.push({ p: pp, c: '#e8e2d0', s: 0.2 * u }); }
        else if (nm === 'briefcase' || nm === 'bag') { rrect(pp, hF[0] - 0.55 * u, hF[1] + 0.05 * u, 1.1 * u, 0.8 * u, 0.1 * u); parts.push({ p: pp, c: nm === 'bag' ? '#5a4632' : '#3a2616', s: 0.2 * u }); }
        else if (nm === 'candle') { var cx0 = (hF[0] + hB[0]) / 2, cy0 = (hF[1] + hB[1]) / 2; rect(pp, cx0 - 0.07 * u, cy0 - 0.62 * u, 0.14 * u, 0.62 * u); parts.push({ p: pp, fill: '#e8dcc0' }); pts.flame = [cx0, cy0 - 0.75 * u]; }
        else if (nm === 'bowtie') { var nb = PT(TL - 0.05, 0.3); ell(pp, nb[0], nb[1], 0.1 * u, 0.05 * u, 0); parts.push({ p: pp, c: '#1a1a22', s: 0.02 * u }); }
      }
      if (J.handF === 'binoc') { var bn = NP(); rrect(bn, pts.eye[0] - 0.05 * u, pts.eye[1] - 0.12 * u, 0.5 * u, 0.3 * u, 0.06 * u); parts.push({ p: bn, c: '#1e1e20', s: 0.08 * u }); }
      if (F.flag) { bb(hF[0], hF[1] - 1.7 * u, u * 0.3); pts.flagAt = [hF[0], hF[1]]; var st = NP(); limb(st, hF[0], hF[1] + 0.2 * u, 0.03 * u, hF[0] + 0.02 * u, hF[1] - 1.6 * u, 0.025 * u); parts.push({ p: st, c: '#3a2a1c', s: 0.01 * u }); }
    }
    pts.gunTip = pts.muzzle || null;
    if (pts.smoke) { bb(pts.smoke[0], pts.smoke[1], u * 0.3); }
    return { parts: parts, pts: pts, u: u, box: BB };
  }

  var LEADERS = {
    churchill: { dress: 'coat', hat: 'homburg', build: 1.3, belly: 1, props: ['cigar', 'cane', 'bald', 'bowtie'], col: '#26262c', hs: 0.93 },
    roosevelt: { dress: 'suit', hat: 'none', pose: 'sit', props: ['cape', 'holder', 'glasses', 'grey'], col: '#2f3038', capeC: '#1b2030', hs: 1.02 },
    stalin: { dress: 'suit', hat: 'none', col: '#8f8a6c', col2: '#8a856a', props: ['pipe', 'moustache'], swept: 1, legs: 'jackboot', hs: 0.92, build: 1.05 },
    degaulle: { nation: 'fr', dress: 'coat', hat: 'kepi', gun: 'none', col: '#5f5a44', hs: 1.1, build: 0.94, pack: false },
    inonu: { dress: 'coat', hat: 'homburg', col: '#232327', hs: 0.9, build: 0.9, props: ['grey'] },
    truman: { dress: 'suit', hat: 'fedora', col: '#3a3a42', props: ['glasses', 'bowtie'] },
    eisenhower: { nation: 'us', dress: 'officer', hat: 'cap', col: '#5a563a', col2: '#6e6a50', hs: 1.0 },
    macarthur: { nation: 'us', dress: 'officer', hat: 'cap', col: '#a39064', col2: '#9a875e', props: ['sunglasses', 'pipe'], corncob: 1, hs: 1.02 },
    hirohito: { nation: 'jp', dress: 'officer', hat: 'cap', props: ['glasses', 'moustache'], hs: 0.92, build: 0.9 },
    chamberlain: { dress: 'coat', hat: 'homburg', props: ['umbrella', 'moustache', 'grey'], build: 0.88, col: '#2b2b31', hs: 1.02 },
    molotov: { dress: 'suit', hat: 'fedora', props: ['glasses', 'moustache'], col: '#2e2e34', hs: 0.94 },
    zhukov: { nation: 'su', dress: 'officer', hat: 'cap', build: 1.12, hs: 0.95 },
    montgomery: { nation: 'uk', dress: 'field', hat: 'beret', gun: 'none', build: 0.86, pack: false },
    tojo: { nation: 'jp', dress: 'officer', hat: 'cap', props: ['glasses', 'moustache'] },
    chiang: { nation: 'cn', dress: 'officer', hat: 'cap', props: ['cape'], capeC: '#3a4034', build: 0.9 },
    nimitz: { nation: 'us', dress: 'officer', hat: 'cap', col: '#8a7d5a', col2: '#8a7d5a', props: ['grey'] },
    yamamoto: { nation: 'jp', dress: 'officer', hat: 'cap', col: '#1f2334', col2: '#1f2334' },
    petain: { nation: 'fr', dress: 'coat', hat: 'kepi', gun: 'none', props: ['moustache', 'grey'], pack: false },
    attlee: { dress: 'suit', hat: 'none', props: ['moustache', 'pipe', 'bald'] },
    metaxas: { dress: 'suit', hat: 'none', props: ['glasses', 'bald'], build: 1.08, hs: 0.92 },
    mannerheim: { nation: 'fi', dress: 'coat', hat: 'kalpak', gun: 'none', hs: 1.06, pack: false },
    anders: { nation: 'pl', dress: 'officer', hat: 'rogatywka' },
    tito: { nation: 'yu', dress: 'officer', hat: 'side' },
    hitler: { dress: 'coat', hat: 'cap', props: ['moustache'], col: '#3a3a36', sil: 1 },
    mussolini: { dress: 'officer', nation: 'it', hat: 'cap', build: 1.18, col: '#2a2a2a', sil: 1 }
  };
  var LEADER_KEYS = [['CHURCHILL', 'churchill'], ['ROOSEVELT', 'roosevelt'], ['STALIN', 'stalin'], ['GAULLE', 'degaulle'], ['INONU', 'inonu'],
    ['TRUMAN', 'truman'], ['EISENHOWER', 'eisenhower'], ['MACARTHUR', 'macarthur'], ['HIROHITO', 'hirohito'], ['CHAMBERLAIN', 'chamberlain'],
    ['MOLOTOV', 'molotov'], ['ZHUKOV', 'zhukov'], ['MONTGOMERY', 'montgomery'], ['TOJO', 'tojo'], ['CHIANG', 'chiang'], ['NIMITZ', 'nimitz'],
    ['YAMAMOTO', 'yamamoto'], ['PETAIN', 'petain'], ['ATTLEE', 'attlee'], ['METAXAS', 'metaxas'], ['MANNERHEIM', 'mannerheim'], ['ANDERS', 'anders'],
    ['TITO', 'tito'], ['HITLER', 'hitler'], ['MUSSOLINI', 'mussolini'], ['EMPEROR', 'hirohito'], ['IMPARATOR', 'hirohito']];
  function fold(s) {
    return String(s || '').toUpperCase().replace(/[İI]/g, 'I').replace(/Ö/g, 'O').replace(/Ü/g, 'U').replace(/Ş/g, 'S').replace(/Ç/g, 'C').replace(/Ğ/g, 'G').replace(/[ÂÀÁ]/g, 'A').replace(/[ÉÈÊ]/g, 'E').replace(/[ÎÏ]/g, 'I').replace(/Û/g, 'U').replace(/ı/g, 'I');
  }
  LIB.leaderFor = function (text) {
    var s = fold(text);
    for (var i = 0; i < LEADER_KEYS.length; i++) { if (s.indexOf(LEADER_KEYS[i][0]) >= 0) { return LEADER_KEYS[i][1]; } }
    return null;
  };
  LIB.leaders = LEADERS;
  /* crews for decks and harbours: 'us' | 'rn' | 'mixed' | 'jp' → figure-option mixes */
  LIB.crew = function (kind, officers) {
    var us = { nation: 'us', dress: 'sailor' }, rn = { nation: 'uk', dress: 'sailor' }, jp = { nation: 'jp', dress: 'sailor' };
    var uo = { nation: 'us', dress: 'officer', col: '#8a7d5a' }, ro = { nation: 'uk', dress: 'officer', col: '#1d2236', col2: '#1d2236', hatCol: '#1d2236' }, jo = { nation: 'jp', dress: 'officer', col: '#1f2334', col2: '#1f2334' };
    if (kind === 'rn') { return officers ? [rn, rn, ro] : [rn]; }
    if (kind === 'mixed') { return officers ? [rn, us, ro, uo] : [rn, us]; }
    if (kind === 'jp') { return officers ? [jp, jp, jo] : [jp]; }
    return officers ? [us, us, uo] : [us];
  };

  function sizeTier(px) { return px < 40 ? 0 : (px < 120 ? 1 : 2); }

  /* draw a figure: cached sprite when small, vectors when large */
  function drawFigure(g, x, y, h, o) {
    o = o || {};
    if (!(h > 1)) { return null; }
    var L = o.light || DEFL();
    var F = resolveFig(h, o);
    if (o.swept) { F.swept = 1; }
    if (o.capeC) { F.capeC = o.capeC; }
    if (o.corncob) { F.corncob = 1; }
    if (o.legs) { F.legs = o.legs; }
    if (o.pack === false) { F.pack = false; }
    if (o.belly) { F.belly = o.belly; }
    var pose = o.pose || 'stand';
    var J = poseAt(pose, o.t, !!o.talk, o.phase, o.carry || null);
    if (pose === 'stand' && !o.carry && F.gun !== 'none') { J.carry = 'hold'; J.shF = 6; J.elF = 22; }
    if (pose === 'salute' || pose === 'wave' || pose === 'cheer' || pose === 'vsign' || pose === 'point' || pose === 'binoc' || pose === 'speak' || pose === 'grieve' || pose === 'hold' || pose === 'sit' || pose === 'write' || pose === 'lean' || pose === 'hands' || pose === 'mic' || pose === 'carry' || pose === 'dig' || pose === 'throw') { if (F.gun === 'rifle' || F.gun === 'smg') { J.carry = 'slung'; } }
    if (pose === 'hold' && !o.props) { F.props = F.props.concat(['papers']); }
    var face = o.face === -1 ? -1 : 1;
    var s = bucket(), px = h * s, tier = sizeTier(px);
    if (o.flat) { tier = Math.min(tier, 1); }
    var Lf = L;
    if (o.flat && !L.flat) { Lf = LIB.hazed(L, L.haze); Lf.flat = true; Lf.id += ',F'; }
    var jsig = [pose, Math.round(J.lean), Math.round(J.head / 2), Math.round(J.hipF / 2), Math.round(J.kneeF / 3), Math.round(J.hipB / 2), Math.round(J.kneeB / 3), Math.round(J.shF / 3), Math.round(J.elF / 3), Math.round(J.shB / 3), Math.round(J.elB / 3), J.carry, J.handF].join(':');
    var fsig = [F.nat, F.dress, F.hat, F.col, F.col2, F.hatCol, F.skin, F.gun, F.build, F.belly, F.props.join('+'), F.flag, F.coat, F.pack ? 1 : 0, F.swept ? 1 : 0, F.legs, F.capeC || ''].join(':');
    var built = null;
    function build() { if (!built) { built = figParts(F, J, tier, o.t); } return built; }
    var res;
    var e = spriteFit('fig|' + fsig + '|' + jsig + '|' + face + '|' + Math.round(h * 2) / 2 + '|' + tier + '|' + Lf.id, function () {
      var B0 = build(), b0 = B0.box, rimP = Math.max(0.6, h * 0.0105) * 2 + 2;
      var box = face < 0 ? [-b0[2], b0[1], -b0[0], b0[3]] : [b0[0], b0[1], b0[2], b0[3]];
      return { box: box, pad: rimP, draw: function (cg) { if (face < 0) { cg.scale(-1, 1); } paintSprite(cg, B0.parts, Lf, Math.max(0.6, h * 0.0105), face < 0); } };
    });
    blit(g, e, x, y, o.a);
    /* live details (not cached): smoke wisps, candle flames, glints, hand flags */
    if (tier > 0 && (hasProp(F, 'cigar') || hasProp(F, 'pipe') || hasProp(F, 'holder') || hasProp(F, 'candle') || F.flag || hasProp(F, 'glasses'))) {
      var B2 = build(), P2 = B2.pts, u = B2.u;
      function W(pt) { return [x + pt[0] * face, y + pt[1]]; }
      if (P2.smoke) { var sp = W(P2.smoke); wisp(g, sp[0], sp[1], u * 1.15, num(o.t, 0), L); }
      if (P2.flame) { var fp2 = W(P2.flame); candleFlame(g, fp2[0], fp2[1], u * 0.5, num(o.t, 0)); }
      if (P2.glasses && tier >= 2) { var gp = W(P2.glasses); LIB.spark(g, gp[0] + L.x * u * 0.05, gp[1] - u * 0.03, u * 0.12, L.rim, 0.55); }
      if (P2.flagAt) { var fa = W(P2.flagAt); LIB.flag(g, fa[0] + face * u * 0.02, fa[1] - u * 1.55, u * 1.1, F.flag, { t: num(o.t, 0) + num(o.phase, 0) * 3, face: face, wind: 0.7, pole: 0, light: L }); }
    }
    return res;
  }
  function wisp(g, x, y, s, t, L) {
    g.save();
    g.strokeStyle = rgba(mix('#c8c4bc', L.key, 0.3), 0.22);
    g.lineWidth = Math.max(0.6, s * 0.06); g.lineCap = 'round';
    var q = Math.floor(t * 6) / 6;
    g.beginPath(); g.moveTo(x, y);
    for (var i = 1; i <= 6; i++) { var k = i / 6; g.lineTo(x + Math.sin(q * 2.1 + k * 4) * s * 0.22 * k, y - s * k); }
    g.stroke();
    g.restore();
  }
  function candleFlame(g, x, y, s, t) {
    var f = 0.85 + 0.15 * Math.sin(Math.floor(t * 12) * 1.7);
    glow(g, x, y, s * 7, '#ffcf7a', 0.28);
    g.save();
    g.fillStyle = '#fff2c8';
    g.beginPath(); g.moveTo(x, y - s * 1.3 * f); g.quadraticCurveTo(x + s * 0.5, y, x, y + s * 0.35); g.quadraticCurveTo(x - s * 0.5, y, x, y - s * 1.3 * f); g.fill();
    g.restore();
  }
  LIB.candle = function (g, x, y, h, o) {
    o = o || {};
    g.save();
    g.fillStyle = o.col || '#e6dcc2';
    g.fillRect(x - h * 0.09, y - h, h * 0.18, h);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + h * 0.02, y - h, h * 0.07, h);
    g.restore();
    candleFlame(g, x, y - h - h * 0.12, h * 0.16, num(o.t, 0) + num(o.seed, 0));
  };

  LIB.figure = function (g, x, y, h, o) {
    try { drawFigure(g, x, y, h, o); } catch (e) { /* never break a scene */ }
    if (o && o.chair && (o.pose === 'sit' || o.pose === 'write')) { /* chair drawn behind is the scene's job when occluded; simple chair here */ }
  };
  LIB.soldier = function (g, x, y, h, nation, pose, o) {
    var q = {}, k; o = o || {};
    for (k in o) { if (o.hasOwnProperty(k)) { q[k] = o[k]; } }
    q.nation = nation || q.nation || 'uk'; q.pose = pose || q.pose || 'stand';
    LIB.figure(g, x, y, h, q);
  };
  LIB.civilian = function (g, x, y, h, dress, pose, o) {
    var q = {}, k; o = o || {};
    for (k in o) { if (o.hasOwnProperty(k)) { q[k] = o[k]; } }
    q.nation = 'civ'; q.dress = dress || q.dress || 'suit'; q.pose = pose || q.pose || 'stand';
    LIB.figure(g, x, y, h, q);
  };
  LIB.chair = function (g, x, y, h, o) {
    o = o || {};
    var face = o.face === -1 ? -1 : 1, u = h / 7.5;
    LIB.shape(g, function (p) {
      var bx = x - face * 0.9 * u, sy = y - 2.05 * u;
      rect(p, Math.min(bx, bx + face * 2.2 * u), sy - 0.2 * u, 2.2 * u, 0.28 * u);
      rect(p, face > 0 ? bx - 0.3 * u : bx, sy - 3.2 * u, 0.3 * u, 3.2 * u);
      rect(p, bx + face * 1.9 * u - (face > 0 ? 0 : 0.22 * u), sy, 0.22 * u, 2.05 * u);
      rect(p, face > 0 ? bx - 0.3 * u : bx, sy, 0.22 * u, 2.05 * u);
    }, { col: o.col || '#3a2a1e', light: o.light, depth: u * 0.3 });
  };
  LIB.leader = function (g, x, y, h, who, o) {
    o = o || {};
    var D = LEADERS[who];
    if (!D) { LIB.figure(g, x, y, h, o); return; }
    var q = {}, k;
    for (k in D) { if (D.hasOwnProperty(k)) { q[k] = D[k]; } }
    for (k in o) { if (o.hasOwnProperty(k) && k !== 'props') { q[k] = o[k]; } }
    q.props = (D.props || []).concat(o.props || []);
    if (who === 'hirohito' && o.dress === 'civil') { q.nation = 'civ'; q.dress = 'morning'; q.hat = 'top'; q.col = '#1c1c20'; }
    else if (who === 'hirohito') { q.dress = 'officer'; }
    if (who === 'roosevelt' && !o.pose) { q.pose = 'sit'; }
    if (q.nation === undefined) { q.nation = 'civ'; }
    var hh = h * num(D.hs, 1);
    if (D.sil) { hh = Math.min(hh, 110); q.flat = true; q.props = D.props ? D.props.slice() : []; q.talk = false; }
    q.seed = num(o.seed, who.length * 7);
    q.skin = o.skin || '#c29a7c';
    LIB.figure(g, x, y, hh, q);
  };

  /* a crowd band */
  LIB.crowd = function (g, x0, x1, y, h, o) {
    o = o || {};
    var L = o.light || DEFL(), rows = clamp(num(o.rows, 3), 1, 6), seed = num(o.seed, 7);
    var dep = num(o.depth, 0.5), pose = o.pose || 'stand', face = o.face === undefined ? 0 : o.face;
    var span = Math.abs(x1 - x0);
    for (var r = rows - 1; r >= 0; r--) {
      var sc = 1 - r * 0.1 * dep * 2, hh = h * sc, yy = y - r * h * 0.16 * dep * 2;
      var Lr = r ? LIB.hazed(L, clamp(L.haze + r * 0.14, 0, 0.9)) : L;
      var n = o.n ? Math.max(1, Math.round(o.n / rows)) : Math.max(1, Math.round(span / (hh * 0.3)));
      for (var i = 0; i < n; i++) {
        var id = r * 131 + i;
        var jx = (rnd(seed, id) - 0.5) * hh * 0.18;
        var xx = x0 + (x1 - x0) * ((i + 0.5 + (r % 2) * 0.5) / n) + jx;
        var base = o.mix ? o.mix[Math.floor(rnd(seed, id + 3) * o.mix.length)] : null;
        var q = {}, k;
        if (base) { for (k in base) { if (base.hasOwnProperty(k)) { q[k] = base[k]; } } }
        q.nation = q.nation || o.nation || 'civ';
        if (!q.dress && o.dress) { q.dress = o.dress; }
        if (!q.dress && q.nation === 'civ') { var rr = rnd(seed, id + 5); q.dress = rr < 0.34 ? 'woman' : (rr < 0.62 ? 'coat' : (rr < 0.8 ? 'suit' : (rr < 0.92 ? 'worker' : 'child'))); }
        var ps = pose;
        if (pose === 'mixed' || pose === 'cheer') { var pr = rnd(seed, id + 9); ps = pose === 'mixed' ? (pr < 0.3 ? 'cheer' : (pr < 0.55 ? 'wave' : 'stand')) : (pr < 0.55 ? 'cheer' : (pr < 0.8 ? 'wave' : 'stand')); }
        q.pose = q.pose || ps;
        q.t = o.t; q.phase = rnd(seed, id + 11);
        q.face = face === 0 ? (rnd(seed, id + 13) < 0.5 ? -1 : 1) : face;
        q.light = Lr; q.seed = seed + id;
        if (o.flags && o.flags.length && rnd(seed, id + 17) < 0.35 && q.pose !== 'grieve') { q.flag = o.flags[Math.floor(rnd(seed, id + 19) * o.flags.length)]; q.pose = 'wave'; }
        if (o.talk === id) { q.talk = true; }
        if (q.nation !== 'civ' && !q.gun) { q.gun = o.gun || undefined; }
        var hv = Math.round(hh * [0.94, 1, 1.05][Math.floor(rnd(seed, id + 23) * 3)] * (q.dress === 'child' ? 0.62 : 1));
        LIB.figure(g, xx, yy, hv, q);
      }
    }
  };

  /* ============================================================== VEHICLES === */
  var VLEN = { panzer4: 5.9, tiger: 6.3, t34: 6.1, sherman: 5.8, truck: 6.0, jeep: 3.4, halftrack: 6.2, staffcar: 5.0, fieldgun: 4.0 };
  var VCOL = { panzer4: '#4b504b', tiger: '#86784e', t34: '#4c5a39', sherman: '#575b39', truck: '#4f5236', jeep: '#575b3a', halftrack: '#4d524c', staffcar: '#2c2c2e', fieldgun: '#4f5236' };
  function vehParts(kind, o, t) {
    var parts = [], pts = {}, L = 1;
    var col = o.col || VCOL[kind] || '#4f5236';
    if (o.wreck) { col = mix(col, '#2a1d16', 0.6); }
    var trk = '#262422', whl = mix(col, '#1c1c1a', 0.45);
    var ph = Math.floor(num(t, 0) * (o.move ? 12 : 0)) % 4;
    function P(pp, c, s) { parts.push({ p: pp, c: c, s: s }); return pp; }
    function wheel(x, y, r, c) {
      var p = NP(); ell(p, x, y, r, r, 0); P(p, c || whl, r * 0.5);
      if (r > 0.02) { var hb = NP(); ell(hb, x, y, r * 0.42, r * 0.42, 0); parts.push({ p: hb, c: mix(c || whl, '#8a8a80', 0.18), s: r * 0.2, norim: true });
        var a = ph * PI / 8, sp = NP(); ell(sp, x + Math.cos(a) * r * 0.24, y + Math.sin(a) * r * 0.24, r * 0.07, r * 0.07, 0); ell(sp, x - Math.cos(a) * r * 0.24, y - Math.sin(a) * r * 0.24, r * 0.07, r * 0.07, 0);
        parts.push({ p: sp, fill: 'rgba(0,0,0,0.35)', norim: true }); }
    }
    function track(x0, x1, top, fr, rr) {
      var p = NP();
      p.moveTo(x0 + rr, 0); p.lineTo(x1 - fr, 0);
      p.arc(x1 - fr, -fr, fr, PI / 2, -PI / 2, true);
      p.lineTo(x0 + rr, -top); p.arc(x0 + rr, -rr, rr, -PI / 2, PI / 2, true); p.closePath();
      P(p, trk, 0.02);
      /* running links */
      var lk = NP(), n = 26, sx = (x1 - x0) / n, off = ph * sx / 4;
      for (var i = 0; i < n; i++) { var xx = x0 + rr + i * sx + off; if (xx < x1 - fr) { lk.moveTo(xx, -0.004); lk.lineTo(xx + sx * 0.4, -0.004); lk.moveTo(xx, -top + 0.004); lk.lineTo(xx + sx * 0.4, -top + 0.004); } }
      parts.push({ p: lk, c: '#5a5650', stroke: 0.006, norim: true });
    }
    function gun(x, y, len, w, brake) {
      var el = num(o.gun, 0) - (o.wreck ? 9 : 0), c0 = Math.cos(-el * D2R), s0 = Math.sin(-el * D2R);
      var p = NP(); limb(p, x, y, w, x + c0 * len, y + s0 * len, w * 0.8); P(p, col, w * 0.8);
      if (brake) { var b = NP(); limb(b, x + c0 * (len - 0.04), y + s0 * (len - 0.04), w * 1.6, x + c0 * len, y + s0 * len, w * 1.6); P(b, col, w); }
      pts.muzzle = [x + c0 * len, y + s0 * len]; pts.gunAng = -el;
    }
    var tr = o.wreck ? -8 * D2R : 0;
    function turret(arr, cx, cy) {
      var p = NP();
      if (tr) { var r = []; for (var i = 0; i < arr.length; i += 2) { var dx = arr[i] - cx, dy = arr[i + 1] - cy; r.push(cx + dx * Math.cos(tr) - dy * Math.sin(tr), cy + dx * Math.sin(tr) + dy * Math.cos(tr)); } arr = r; }
      poly(p, arr); P(p, col, 0.05);
    }
    switch (kind) {
      case 'tiger':
        track(-0.5, 0.52, 0.16, 0.075, 0.07);
        for (var i1 = 0; i1 < 8; i1++) { wheel(-0.37 + i1 * 0.105, -0.075, 0.068, mix(whl, '#000000', 0.25)); }
        for (var i2 = 0; i2 < 8; i2++) { wheel(-0.42 + i2 * 0.105, -0.07, 0.068); }
        (function () { var p = NP(); poly(p, [-0.52, -0.14, 0.5, -0.14, 0.53, -0.22, 0.48, -0.34, -0.52, -0.34]); P(p, col, 0.06); })();
        turret([-0.27, -0.34, 0.19, -0.34, 0.2, -0.49, -0.2, -0.5, -0.29, -0.45], 0, -0.4);
        (function () { var p = NP(); rect(p, 0.18, -0.47, 0.07, 0.12); P(p, col, 0.02); })();
        gun(0.24, -0.415, 0.78, 0.018, true);
        pts.top = -0.5; pts.deck = [[-0.44, -0.34], [-0.33, -0.34]]; break;
      case 't34':
        track(-0.5, 0.52, 0.14, 0.07, 0.07);
        for (var i3 = 0; i3 < 5; i3++) { wheel(-0.37 + i3 * 0.183, -0.075, 0.078); }
        (function () { var p = NP(); poly(p, [-0.52, -0.11, -0.44, -0.26, 0.26, -0.27, 0.54, -0.11]); P(p, col, 0.06); })();
        turret([-0.1, -0.27, 0.25, -0.27, 0.21, -0.39, -0.05, -0.41, -0.14, -0.36], 0.06, -0.33);
        gun(0.23, -0.33, 0.52, 0.016, false);
        pts.top = -0.41; pts.deck = [[-0.4, -0.25], [-0.28, -0.265], [-0.17, -0.27]]; break;
      case 'sherman':
        track(-0.48, 0.5, 0.13, 0.06, 0.06);
        for (var b = 0; b < 3; b++) { var bx = -0.3 + b * 0.3; wheel(bx - 0.075, -0.05, 0.05); wheel(bx + 0.075, -0.05, 0.05); var br = NP(); rect(br, bx - 0.05, -0.12, 0.1, 0.05); P(br, whl, 0.01); wheel(bx + 0.02, -0.135, 0.022); }
        (function () { var p = NP(); poly(p, [-0.49, -0.1, 0.44, -0.1, 0.52, -0.15, 0.53, -0.2, 0.38, -0.38, -0.46, -0.38, -0.5, -0.2]); P(p, col, 0.07); })();
        (function () { var p = NP(); smooth(p, [-0.22, -0.37, 0.19, -0.37, 0.22, -0.46, 0.05, -0.54, -0.18, -0.53, -0.26, -0.44]); P(p, col, 0.06); })();
        gun(0.2, -0.44, 0.44, 0.016, false);
        pts.top = -0.54; pts.deck = [[-0.42, -0.38], [-0.3, -0.38]]; break;
      case 'truck':
        (function () { var p = NP(); rect(p, -0.49, -0.2, 0.96, 0.06); P(p, mix(col, '#111111', 0.4), 0.01); })();
        (function () { var p = NP(); poly(p, [0.1, -0.2, 0.1, -0.52, 0.27, -0.52, 0.3, -0.37, 0.47, -0.35, 0.5, -0.2]); P(p, col, 0.06); })();
        (function () { var p = NP(); poly(p, [0.13, -0.49, 0.25, -0.49, 0.27, -0.39, 0.13, -0.39]); parts.push({ p: p, fill: '#0c0d0f', norim: true }); })();
        (function () { var p = NP(); rect(p, -0.5, -0.36, 0.58, 0.16); P(p, mix(col, '#2a2418', 0.2), 0.05); })();
        (function () { var p = NP(); p.moveTo(-0.5, -0.36); p.lineTo(-0.5, -0.5); p.quadraticCurveTo(-0.21, -0.66, 0.08, -0.5); p.lineTo(0.08, -0.36); p.closePath(); P(p, mix(col, '#6a6040', 0.35), 0.12); })();
        wheel(0.33, -0.085, 0.085); wheel(-0.24, -0.085, 0.085); wheel(-0.4, -0.085, 0.085);
        pts.top = -0.62; pts.seats = [[0.19, -0.3]]; break;
      case 'jeep':
        (function () { var p = NP(); poly(p, [-0.5, -0.17, 0.5, -0.17, 0.5, -0.31, 0.22, -0.33, 0.13, -0.35, -0.46, -0.35, -0.5, -0.3]); P(p, col, 0.06); })();
        (function () { var p = NP(); limb(p, 0.12, -0.35, 0.012, 0.07, -0.6, 0.012); limb(p, 0.07, -0.6, 0.012, 0.12, -0.6, 0.01); P(p, col, 0.01); })();
        wheel(-0.54, -0.33, 0.12);
        wheel(0.32, -0.15, 0.15); wheel(-0.32, -0.15, 0.15);
        pts.top = -0.6; pts.seats = [[0.0, -0.3], [-0.26, -0.3]]; break;
      case 'halftrack':
        track(-0.48, 0.06, 0.12, 0.06, 0.06);
        for (var i4 = 0; i4 < 4; i4++) { wheel(-0.38 + i4 * 0.12, -0.06, 0.055); }
        wheel(0.36, -0.1, 0.1);
        (function () { var p = NP(); poly(p, [-0.5, -0.13, 0.2, -0.13, 0.46, -0.2, 0.52, -0.3, 0.32, -0.37, -0.5, -0.41]); P(p, col, 0.07); })();
        pts.top = -0.41; pts.seats = [[-0.1, -0.33], [-0.3, -0.33], [0.1, -0.31]]; break;
      case 'staffcar':
        (function () { var p = NP(); poly(p, [-0.5, -0.15, 0.5, -0.15, 0.51, -0.29, 0.06, -0.31, -0.42, -0.33, -0.5, -0.28]); P(p, col, 0.06); })();
        (function () { var p = NP(); limb(p, 0.06, -0.31, 0.008, 0.02, -0.45, 0.008); P(p, col, 0.005); })();
        (function () { var p = NP(); smooth(p, [0.18, -0.14, 0.34, -0.26, 0.48, -0.14]); smooth(p, [-0.46, -0.14, -0.33, -0.26, -0.18, -0.14]); P(p, mix(col, '#000000', 0.2), 0.03); })();
        wheel(0.33, -0.1, 0.1); wheel(-0.33, -0.1, 0.1);
        pts.top = -0.44; pts.seats = [[-0.08, -0.27], [-0.3, -0.27]]; break;
      case 'fieldgun':
        (function () { var p = NP(); poly(p, [-0.1, -0.12, -0.52, -0.01, -0.5, 0.0, -0.05, -0.08]); P(p, col, 0.02); })();
        (function () { var p = NP(); rect(p, 0.03, -0.46, 0.05, 0.36); P(p, col, 0.02); })();
        gun(0.02, -0.3, 0.6, 0.02, false);
        wheel(0.0, -0.13, 0.13);
        pts.top = -0.46; break;
      default: /* panzer4 */
        track(-0.5, 0.52, 0.2, 0.075, 0.06);
        for (var i5 = 0; i5 < 8; i5++) { wheel(-0.37 + i5 * 0.1, -0.052, 0.048); }
        for (var i6 = 0; i6 < 4; i6++) { wheel(-0.3 + i6 * 0.2, -0.18, 0.018); }
        (function () { var p = NP(); poly(p, [-0.5, -0.13, 0.5, -0.13, 0.53, -0.2, 0.45, -0.27, 0.37, -0.27, 0.35, -0.34, -0.47, -0.34, -0.51, -0.26]); P(p, col, 0.06); })();
        turret([-0.21, -0.34, 0.19, -0.34, 0.16, -0.45, -0.16, -0.47, -0.25, -0.44], 0, -0.4);
        (function () { var p = NP(); ell(p, -0.13, -0.475, 0.055, 0.025, 0); P(p, col, 0.02); })();
        gun(0.18, -0.405, 0.58, 0.014, true);
        if (o.skirts) { var sk = NP(); rect(sk, -0.45, -0.31, 0.78, 0.13); P(sk, col, 0.04); }
        pts.top = -0.48; pts.deck = [[-0.44, -0.34], [-0.33, -0.34]];
    }
    if (o.snow) {
      var sn = NP(), tp = pts.top;
      rect(sn, -0.46, tp + 0.0, 0.5, 0.025); rect(sn, -0.48, -0.36, 0.9, 0.022);
      parts.push({ p: sn, c: '#dfe6ec', s: 0.01 });
    }
    return { parts: parts, pts: pts };
  }
  LIB.vehicle = function (g, x, y, len, o) {
    o = o || {};
    if (!(len > 2)) { return; }
    try {
      var kind = o.kind || 'panzer4', L = o.light || DEFL(), face = o.face === -1 ? -1 : 1;
      var ph = o.move ? Math.floor(num(o.t, 0) * 12) % 4 : 0;
      var key = 'veh|' + kind + '|' + (o.col || '') + '|' + (o.wreck ? 1 : 0) + (o.snow ? 1 : 0) + (o.skirts ? 1 : 0) + '|' + Math.round(num(o.gun, 0)) + '|' + ph + '|' + face + '|' + Math.round(len) + '|' + L.id;
      var built = null;
      var e = sprite(key, len * 2.2, len * 1.0, len * 1.1, len * 0.88, function (cg) {
        built = vehParts(kind, o, o.t);
        if (face < 0) { cg.scale(-1, 1); }
        cg.scale(len, len);
        paintSprite(cg, built.parts, L, Math.max(0.6, len * 0.006) / len, face < 0);
      });
      if (o.men && !o.riders) {
        var B9 = built || vehParts(kind, o, o.t), mh9 = len * 1.75 / (VLEN[kind] || 6), st9 = B9.pts.seats || [];
        for (var i9 = 0; i9 < st9.length; i9++) { LIB.figure(g, x + st9[i9][0] * len * face, y + st9[i9][1] * len + mh9 * 0.02, mh9, { nation: o.men, pose: 'sit', face: face, light: L, t: o.t, gun: 'none', seed: i9 + 3 }); }
      }
      blit(g, e, x, y, o.a);
      if (o.fire > 0 || o.riders) {
        var B = built || vehParts(kind, o, o.t), P2 = B.pts;
        if (o.fire > 0 && P2.muzzle) { LIB.muzzle(g, x + P2.muzzle[0] * len * face, y + P2.muzzle[1] * len, len * 0.16 * o.fire, { ang: face > 0 ? P2.gunAng : 180 - P2.gunAng, t: o.t }); }
        var nat = o.riders, mh = len * 1.75 / (VLEN[kind] || 6), seats = P2.deck;
        if (nat && seats) {
          for (var i = 0; i < seats.length; i++) { var sp = seats[i]; LIB.figure(g, x + sp[0] * len * face, y + sp[1] * len + mh * 0.02, mh, { nation: nat, pose: 'sit', face: face, light: L, t: o.t, gun: o.riders && i === 1 ? 'smg' : 'none', seed: i + 3 }); }
        }
      }
    } catch (err) { /* never break a scene */ }
  };
  LIB.tank = function (g, x, y, len, kind, o) {
    var q = {}, k; o = o || {};
    for (k in o) { if (o.hasOwnProperty(k)) { q[k] = o[k]; } }
    q.kind = kind || q.kind || 'panzer4';
    LIB.vehicle(g, x, y, len, q);
  };

  /* ============================================================== AIRCRAFT === */
  var AC = {
    spitfire: { span: 11.2, len: 9.1, fr: 0.62, root: 2.5, tip: 0.7, ell: 1, pos: 0.3, dih: 6, fin: 1.7, finC: 1.3, tp: 3.2, tpC: 1.0, canopy: 'bubble', cpos: 0.44, eng: [0], prop: 3.3, col: '#4b5439', bot: '#8a9a8e', marks: 'uk', wingY: 0.55 },
    hurricane: { span: 12.2, len: 9.8, fr: 0.72, root: 2.5, tip: 1.2, ell: 0.35, pos: 0.29, dih: 4.5, fin: 1.8, finC: 1.4, tp: 3.3, tpC: 1.1, canopy: 'hump', cpos: 0.45, eng: [0], prop: 3.4, col: '#4f5238', bot: '#8a9a8e', marks: 'uk', wingY: 0.6 },
    bf109: { span: 9.9, len: 8.9, fr: 0.58, root: 2.1, tip: 0.9, ell: 0.15, pos: 0.27, dih: 6.5, fin: 1.6, finC: 1.1, tp: 3.0, tpC: 0.9, canopy: 'angular', cpos: 0.4, eng: [0], prop: 3.0, col: '#58604f', bot: '#7a8c9a', marks: null, wingY: 0.6 },
    ju87: { span: 13.8, len: 11.1, fr: 0.72, root: 2.9, tip: 1.3, ell: 0.2, pos: 0.29, dih: 0, gull: 1, fin: 1.9, finC: 1.5, tp: 4.0, tpC: 1.2, canopy: 'long', cpos: 0.38, eng: [0], prop: 3.4, col: '#58604f', bot: '#7a8c9a', marks: null, spats: 1, wingY: 0.7 },
    he111: { span: 22.6, len: 16.4, fr: 0.95, root: 5.2, tip: 1.8, ell: 0.5, pos: 0.28, dih: 4, fin: 2.6, finC: 2.2, tp: 7.0, tpC: 1.8, canopy: 'glazed', cpos: 0.02, eng: [3.4], prop: 3.5, col: '#58604f', bot: '#7a8c9a', marks: null, wingY: 0.35 },
    lancaster: { span: 31.1, len: 21.1, fr: 1.1, root: 5.4, tip: 2.0, ell: 0.1, pos: 0.3, dih: 3, fin: 2.4, finC: 2.4, tp: 10.0, tpC: 2.2, twin: 1, canopy: 'turret', cpos: 0.16, eng: [3.6, 7.7], prop: 4.0, col: '#2b2d26', bot: '#101112', marks: 'uk', wingY: 0.1 },
    b17: { span: 31.6, len: 22.7, fr: 1.12, root: 5.9, tip: 1.9, ell: 0.2, pos: 0.3, dih: 4.5, fin: 3.6, finC: 4.5, fillet: 1, tp: 13.0, tpC: 3.0, canopy: 'glazed', cpos: 0.15, eng: [3.4, 7.2], prop: 3.5, col: '#5a5a3e', bot: '#8a8e8a', marks: 'us', wingY: 0.3 },
    b29: { span: 43.1, len: 30.2, fr: 1.45, root: 5.6, tip: 1.9, ell: 0.1, pos: 0.36, dih: 4.5, fin: 4.2, finC: 4.8, tp: 13.4, tpC: 2.8, canopy: 'round', cpos: 0.0, eng: [5.6, 11.2], prop: 5.0, col: '#a7adb1', bot: '#9aa0a4', marks: 'us', wingY: 0.2 },
    b25: { span: 20.6, len: 16.1, fr: 0.9, root: 4.3, tip: 1.6, ell: 0.1, pos: 0.33, dih: 4, fin: 2.0, finC: 1.6, twin: 1, tp: 6.5, tpC: 1.6, canopy: 'glazed', cpos: 0.1, eng: [3.3], prop: 3.8, col: '#5a5a3e', bot: '#8a8e8a', marks: 'us', wingY: 0.1 },
    zero: { span: 12.0, len: 9.06, fr: 0.62, root: 2.7, tip: 1.0, ell: 0.6, pos: 0.3, dih: 6, fin: 1.6, finC: 1.3, tp: 3.6, tpC: 1.0, canopy: 'long', cpos: 0.42, eng: [0], prop: 2.9, col: '#9a9c86', bot: '#a8aa94', marks: 'jp', wingY: 0.6 },
    c47: { span: 29.0, len: 19.4, fr: 1.25, root: 5.0, tip: 1.6, ell: 0.3, pos: 0.3, dih: 5, fin: 3.2, finC: 3.4, fillet: 1, tp: 8.0, tpC: 2.2, canopy: 'airliner', cpos: 0.08, eng: [2.9], prop: 3.5, col: '#5a5a3e', bot: '#6a6a50', marks: 'us', wingY: 0.6, windows: 1 },
    ju52: { span: 29.3, len: 18.9, fr: 1.15, root: 5.4, tip: 2.4, ell: 0.0, pos: 0.26, dih: 3, fin: 2.8, finC: 2.4, tp: 8.0, tpC: 2.0, canopy: 'airliner', cpos: 0.1, eng: [0, 4.8], prop: 3.0, col: '#5a6150', bot: '#7a8c9a', marks: null, wingY: 0.7, fixed: 1, corr: 1, windows: 1 },
    swordfish: { span: 13.9, len: 10.9, fr: 0.65, root: 1.9, tip: 1.9, ell: 0, pos: 0.26, dih: 2, fin: 1.9, finC: 1.3, tp: 4.0, tpC: 1.1, canopy: 'open', cpos: 0.42, eng: [0], prop: 3.2, col: '#5a6a5a', bot: '#b8bcb4', marks: 'uk', wingY: 0.8, bi: 1, fixed: 1 },
    p51: { span: 11.3, len: 9.8, fr: 0.64, root: 2.7, tip: 1.2, ell: 0.05, pos: 0.32, dih: 5, fin: 1.7, finC: 1.3, tp: 4.0, tpC: 1.0, canopy: 'bubble', cpos: 0.42, eng: [0], prop: 3.4, col: '#a7adb1', bot: '#9aa0a4', marks: 'us', wingY: 0.6, scoop: 1 }
  };
  LIB.aircraft = AC;
  function markParts(parts, kind, x, y, r) {
    if (!kind) { return; }
    var a = NP(), b = NP(), c = NP();
    if (kind === 'uk') { ell(a, x, y, r, r, 0); parts.push({ p: a, c: '#2a3a6a', s: r * 0.3, norim: true }); ell(b, x, y, r * 0.62, r * 0.62, 0); parts.push({ p: b, fill: 'rgba(210,205,195,0.85)', norim: true }); ell(c, x, y, r * 0.32, r * 0.32, 0); parts.push({ p: c, fill: '#8a2a22', norim: true }); }
    else if (kind === 'us') { ell(a, x, y, r, r, 0); parts.push({ p: a, c: '#2a3458', s: r * 0.3, norim: true }); starPath(b, x, y, r * 0.92, r * 0.37, -PI / 2); parts.push({ p: b, fill: 'rgba(222,220,210,0.9)', norim: true }); }
    else if (kind === 'jp') { ell(a, x, y, r, r, 0); parts.push({ p: a, fill: '#9a2a22', norim: true }); }
    else if (kind === 'su') { starPath(a, x, y, r, r * 0.4, -PI / 2); parts.push({ p: a, fill: '#9a2a22', norim: true }); }
  }
  function starPath(p, x, y, R, r, rot) {
    for (var i = 0; i < 10; i++) { var rr = i % 2 ? r : R, a = rot + i * PI / 5; if (i === 0) { p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } else { p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } }
    p.closePath();
  }
  LIB._star = starPath;
  /* side view in metres (a slight three-quarter view from above: the near wing
     shows its planform below the fuselage, the far wing peeks out behind it).
     Nose at +x (x from -len/2 … +len/2), y down. */
  var SIDE = {
    spitfire: { nose: 'spin', fh: 1.05, nl: 0.24, top: '#4a5236', bot: '#9aa596', fin: 'ell', canopy: 'bubble', cpos: 0.42, cl: 0.13, ch: 0.42, rad: 'wing', tailUp: 0.15 },
    hurricane: { nose: 'spin', fh: 1.3, nl: 0.2, top: '#4d5236', bot: '#9aa596', fin: 'round', canopy: 'hump', cpos: 0.4, cl: 0.15, ch: 0.5, rad: 'belly', tailUp: 0.2 },
    bf109: { nose: 'spin', fh: 1.0, nl: 0.2, top: '#4c5446', bot: '#8a9cab', fin: 'angular', canopy: 'angular', cpos: 0.37, cl: 0.15, ch: 0.38, rad: 'wing', tailUp: 0.18 },
    ju87: { nose: 'spin', fh: 1.35, nl: 0.16, top: '#4a5244', bot: '#8a9cab', fin: 'square', canopy: 'long', cpos: 0.3, cl: 0.3, ch: 0.45, tailUp: 0.1 },
    he111: { nose: 'glazed', fh: 1.9, nl: 0.13, top: '#4a5244', bot: '#8a9cab', fin: 'round', canopy: 'none', gondola: 1, dorsal: 0.46, tailUp: 0.35 },
    lancaster: { nose: 'lanc', fh: 2.2, nl: 0.1, top: '#3e4230', bot: '#161616', fin: 'twin', canopy: 'lanc', cpos: 0.16, cl: 0.12, ch: 0.55, turret: 0.55, tailGun: 1, tailUp: 0.25 },
    b17: { nose: 'b17', fh: 2.3, nl: 0.1, top: '#5a5a3e', bot: '#8a8e8a', fin: 'b17', canopy: 'step', cpos: 0.15, cl: 0.08, ch: 0.45, turret: 0.24, ball: 0.5, tailGun: 1, tailUp: 0.25 },
    b29: { nose: 'b29', fh: 2.9, nl: 0.1, top: '#a9afb3', bot: '#a9afb3', fin: 'b29', canopy: 'none', blisters: 1, tailGun: 1, tailUp: 0.3 },
    b25: { nose: 'b25', fh: 1.75, nl: 0.1, top: '#5a5a3e', bot: '#8a8e8a', fin: 'twin2', canopy: 'step', cpos: 0.2, cl: 0.1, ch: 0.4, turret: 0.42, tailUp: 0.2 },
    zero: { nose: 'radial', fh: 1.15, nl: 0.16, top: '#a3a58e', bot: '#a3a58e', fin: 'round', canopy: 'long', cpos: 0.38, cl: 0.26, ch: 0.42, tailUp: 0.15 },
    c47: { nose: 'dc3', fh: 2.4, nl: 0.12, top: '#5a5a3e', bot: '#8a8e8a', fin: 'dc3', canopy: 'airliner', tailUp: 0.35, windows: 1, tailWheel: 1 },
    ju52: { nose: 'radial', fh: 2.3, nl: 0.09, top: '#4c5446', bot: '#8a9cab', fin: 'square', canopy: 'airliner', tailUp: 0.2, windows: 1, corr: 1, fixed: 1 },
    swordfish: { nose: 'radial', fh: 1.3, nl: 0.13, top: '#56604e', bot: '#b8bcb4', fin: 'round', canopy: 'open', cpos: 0.4, tailUp: 0.15, fixed: 1, bi: 1 },
    p51: { nose: 'spin', fh: 1.15, nl: 0.22, top: '#a9afb3', bot: '#a9afb3', fin: 'angular', canopy: 'bubble', cpos: 0.42, cl: 0.14, ch: 0.45, rad: 'scoop', tailUp: 0.15 }
  };
  function planeSide(A, o, parts, pts, kind) {
    var D = SIDE[kind] || SIDE.spitfire, ln = A.len, S = A.span / 2, x0 = ln / 2, fh = D.fh;
    var top = o.col || D.top, bot = o.col || D.bot, dk = mix(top, '#000000', 0.25);
    var el = 7 * D2R, se = Math.sin(el), glass = '#6f8796', i;
    /* fuselage half-height profile */
    function hh(f) {
      var nl = D.nl, h;
      if (f < nl) {
        var k = f / nl;
        if (D.nose === 'spin') { h = 0.18 + 0.82 * Math.sin(k * PI / 2); }
        else if (D.nose === 'radial' || D.nose === 'dc3') { h = 0.62 + 0.38 * Math.sin(k * PI / 2); }
        else { h = 0.5 + 0.5 * Math.sqrt(Math.sin(k * PI / 2)); }
      } else if (f < 0.55) { h = 1; }
      else { h = 1 - (f - 0.55) / 0.45 * 0.74; }
      return h * fh / 2;
    }
    function cl(f) { return f < 0.45 ? 0 : -(f - 0.45) / 0.55 * D.tailUp * fh; }
    var N = 24, tp = [], bt = [], mid = [];
    for (i = 0; i <= N; i++) {
      var f = i / N, x = x0 - f * ln, h = hh(f), c = cl(f);
      tp.push(x, c - h * (D.corr ? 1 : 0.98)); bt.push(x, c + h); mid.push(x, c + h * 0.12);
    }
    function outline(a, b) { var arr = a.slice(); for (var k = b.length - 2; k >= 0; k -= 2) { arr.push(b[k], b[k + 1]); } return arr; }
    /* wing geometry */
    var xr = x0 - A.pos * ln, wy = fh * (A.wingY - 0.5) * 0.95;
    var cr = A.root, ct = A.tip, sw = cr * 0.18;
    function chord(sv) { return A.ell > 0.5 ? cr * Math.sqrt(Math.max(0, 1 - sv * sv)) : cr + (ct - cr) * sv; }
    function lex(sv) { return A.ell > 0.5 ? (xr - cr * 0.25) + chord(sv) * 0.25 : xr - sw * sv; }
    function zz(sv) {
      if (A.gull) { return sv < 0.3 ? -Math.tan(15 * D2R) * sv * S : -Math.tan(15 * D2R) * 0.3 * S + Math.tan(9 * D2R) * (sv - 0.3) * S; }
      return Math.tan(A.dih * D2R) * sv * S;
    }
    function wingPoly(sgn, y0, scale) {
      var arr = [], n = 12, k, sv;
      for (k = 0; k <= n; k++) { sv = Math.min(0.995, k / n); arr.push(lex(sv), y0 - zz(sv) + sgn * sv * S * se * scale); }
      for (k = n; k >= 0; k--) { sv = Math.min(0.995, k / n); var tipR = A.ell > 0.1 && A.ell <= 0.5 && k === n ? 0.3 : 0; arr.push(lex(sv) - chord(sv) + tipR, y0 - zz(sv) + sgn * sv * S * se * scale); }
      var p = NP(); smooth(p, arr); return p;
    }
    function wingAt(sv, sgn, y0) { return [lex(sv) - chord(sv) * 0.3, y0 - zz(sv) + sgn * sv * S * se]; }
    function nacelle(sgn, e, y0, far) {
      var sv = e / S, cx = lex(sv), cy = y0 - zz(sv) + sgn * sv * S * se, r = Math.max(0.42, fh * 0.2);
      var np2 = NP(); limb(np2, cx + 1.2, cy + r * 0.15, r, cx - chord(sv) * 0.8, cy + r * 0.25, r * 0.45);
      parts.push({ p: np2, c: far ? mix(top, '#000000', 0.25) : top, s: r * 0.6 });
      pts.props.push([cx + 1.35, cy + r * 0.15, A.prop * 0.5, 0]);
    }
    var twin = D.fin === 'twin' || D.fin === 'twin2';
    var tx = -ln / 2, ty = cl(1);
    /* far wing + far engines + far tailplane (behind) */
    parts.push({ p: wingPoly(-1, wy, 0.8), c: mix(top, '#000000', 0.3), s: 0.3 });
    for (i = 0; i < A.eng.length; i++) { if (A.eng[i] > 0) { nacelle(-1, A.eng[i], wy, true); } }
    if (A.bi) { var ub = NP(); poly(ub, [xr + 0.3, -fh * 1.35, xr + 0.3, -fh * 1.35 - S * se * 0.8, xr + 0.3 - cr, -fh * 1.35 - S * se * 0.8, xr + 0.3 - cr, -fh * 1.35]); parts.push({ p: ub, c: mix(top, '#000000', 0.3), s: 0.2 }); }
    var tS = A.tp / 2, tpc = A.tpC;
    var ftp = NP(); poly(ftp, [tx + tpc * 1.1, ty, tx + tpc * 0.8, ty - tS * se * 0.8, tx + 0.1, ty - tS * se * 0.8, tx - 0.1, ty]); parts.push({ p: ftp, c: mix(top, '#000000', 0.3), s: 0.1 });
    if (twin) { var ff = NP(); var fy = ty - tS * se * 0.8; if (D.fin === 'twin') { ell(ff, tx + tpc * 0.35, fy - A.fin * 0.25, tpc * 0.55, A.fin * 0.55, 0); } else { poly(ff, [tx + tpc * 0.8, fy, tx + tpc * 0.5, fy - A.fin * 0.8, tx - 0.1, fy - A.fin * 0.8, tx - 0.15, fy + A.fin * 0.2, tx + tpc * 0.7, fy + A.fin * 0.2]); } parts.push({ p: ff, c: mix(top, '#000000', 0.2), s: 0.15 }); }
    /* fin (single) */
    if (!twin) {
      var fn = NP(), fH = A.fin * 1.05, fC = A.finC;
      switch (D.fin) {
        case 'ell': p0(fn, [tx + fC * 0.95, ty - fh * 0.12, tx + fC * 0.55, ty - fH * 0.8, tx + fC * 0.1, ty - fH, tx - 0.35, ty - fH * 0.6, tx - 0.3, ty + fh * 0.05]); break;
        case 'angular': poly(fn, [tx + fC * 1.0, ty - fh * 0.1, tx + fC * 0.45, ty - fH * 0.95, tx - 0.05, ty - fH, tx - 0.25, ty - fH * 0.3, tx - 0.2, ty + fh * 0.05]); break;
        case 'square': poly(fn, [tx + fC * 0.9, ty - fh * 0.1, tx + fC * 0.55, ty - fH, tx - 0.15, ty - fH, tx - 0.3, ty - fH * 0.2, tx - 0.2, ty + fh * 0.05]); break;
        case 'b17': poly(fn, [tx + fC * 1.9, ty - fh * 0.3, tx + fC * 0.9, ty - fH * 0.55, tx + fC * 0.45, ty - fH, tx - 0.1, ty - fH * 0.98, tx - 0.35, ty - fH * 0.4, tx - 0.25, ty + fh * 0.05]); break;
        case 'b29': poly(fn, [tx + fC * 1.2, ty - fh * 0.2, tx + fC * 0.5, ty - fH * 0.95, tx + fC * 0.2, ty - fH * 1.05, tx - 0.2, ty - fH * 0.95, tx - 0.4, ty - fH * 0.3, tx - 0.2, ty + fh * 0.05]); break;
        case 'dc3': p0(fn, [tx + fC * 1.6, ty - fh * 0.3, tx + fC * 0.7, ty - fH * 0.6, tx + fC * 0.3, ty - fH, tx - 0.2, ty - fH * 0.95, tx - 0.4, ty - fH * 0.3, tx - 0.2, ty + fh * 0.05]); break;
        default: p0(fn, [tx + fC * 0.95, ty - fh * 0.12, tx + fC * 0.5, ty - fH * 0.9, tx + fC * 0.05, ty - fH, tx - 0.3, ty - fH * 0.7, tx - 0.35, ty - fH * 0.1, tx - 0.2, ty + fh * 0.05]);
      }
      parts.push({ p: fn, c: top, s: 0.2 });
    }
    function p0(p, arr) { smooth(p, arr); }
    /* fuselage + belly colour */
    var fp = NP(); smooth(fp, outline(tp, bt)); parts.push({ p: fp, c: top, s: fh * 0.35 });
    if (bot !== top) { var bp = NP(); smooth(bp, outline(mid, bt)); parts.push({ p: bp, c: bot, s: fh * 0.2 }); }
    if (D.corr) { var cr2 = NP(); for (i = 0; i < 26; i++) { var cx2 = x0 - ln * 0.12 - i * ln * 0.032; cr2.moveTo(cx2, cl((x0 - cx2) / ln) - hh((x0 - cx2) / ln) * 0.9); cr2.lineTo(cx2, cl((x0 - cx2) / ln) + hh((x0 - cx2) / ln) * 0.9); } parts.push({ p: cr2, c: dk, stroke: 0.035, norim: true }); }
    /* glazing, cockpits and turrets */
    function glassPart(arr, sm) { var gp = NP(); if (sm) { smooth(gp, arr); } else { poly(gp, arr); } parts.push({ p: gp, c: glass, s: 0.15 }); return gp; }
    var nh = hh(0.04);
    if (D.nose === 'glazed') { glassPart([x0 + 0.05, 0, x0 - 0.4, -fh * 0.42, x0 - ln * 0.13, -fh * 0.5, x0 - ln * 0.13, fh * 0.1, x0 - 0.6, fh * 0.42], true); pts.glass = [x0 - 0.8, -fh * 0.2]; }
    if (D.nose === 'b17' || D.nose === 'b25') { glassPart([x0 + 0.05, 0, x0 - 0.2, -nh * 0.9, x0 - ln * 0.08, -hh(0.08) * 0.95, x0 - ln * 0.08, hh(0.08) * 0.6, x0 - 0.3, nh * 0.8], true); }
    if (D.nose === 'b29') { glassPart([x0 + 0.05, 0, x0 - 0.3, -nh * 0.95, x0 - ln * 0.07, -hh(0.07), x0 - ln * 0.075, -hh(0.07) * 0.1, x0 - 0.4, nh * 0.5], true); pts.glass = [x0 - 0.9, -fh * 0.3]; }
    if (D.nose === 'lanc') { glassPart([x0 + 0.2, -fh * 0.05, x0 - 0.3, -fh * 0.5, x0 - 1.2, -fh * 0.45, x0 - 1.1, fh * 0.05], true); glassPart([x0 - 0.2, fh * 0.25, x0 - 0.5, fh * 0.6, x0 - 1.4, fh * 0.55, x0 - 1.3, fh * 0.2], true); }
    if (D.nose === 'dc3') { glassPart([x0 - 0.7, -fh * 0.25, x0 - 1.2, -fh * 0.42, x0 - 1.9, -fh * 0.42, x0 - 1.85, -fh * 0.2], false); }
    if (D.canopy === 'bubble' || D.canopy === 'hump' || D.canopy === 'long' || D.canopy === 'angular' || D.canopy === 'step' || D.canopy === 'lanc') {
      var cx = x0 - D.cpos * ln, cln = D.cl * ln, cH = D.ch, cy = cl(D.cpos) - hh(D.cpos) * 0.9;
      if (D.canopy === 'angular') { glassPart([cx + cln * 0.15, cy + 0.08, cx - cln * 0.2, cy - cH, cx - cln * 0.95, cy - cH * 0.92, cx - cln * 1.05, cy + 0.08], false); }
      else if (D.canopy === 'step') { glassPart([cx + cln * 0.3, cy + 0.15, cx - cln * 0.15, cy - cH, cx - cln * 1.1, cy - cH * 0.9, cx - cln * 1.2, cy + 0.1], true); }
      else { glassPart([cx + cln * 0.18, cy + 0.08, cx - cln * 0.25, cy - cH, cx - cln * 0.75, cy - cH * 0.95, cx - cln * 1.2, cy + 0.02], true); }
      if (D.canopy === 'long' || D.canopy === 'angular') { var fr2 = NP(); for (i = 1; i < 4; i++) { var fx = cx - cln * i / 4; fr2.moveTo(fx, cy + 0.05); fr2.lineTo(fx, cy - cH * 0.95); } parts.push({ p: fr2, c: dk, stroke: 0.05, norim: true }); }
      pts.glass = [cx - cln * 0.4, cy - cH * 0.7];
    }
    if (D.turret) { var tux = x0 - D.turret * ln, tuy = cl(D.turret) - hh(D.turret); glassPart([tux + 0.7, tuy + 0.1, tux + 0.4, tuy - 0.5, tux - 0.4, tuy - 0.5, tux - 0.7, tuy + 0.1], true); }
    if (D.tailGun) { glassPart([tx + 0.9, ty - 0.35, tx - 0.25, ty - 0.2, tx - 0.35, ty + 0.2, tx + 0.8, ty + 0.35], true); }
    if (D.ball) { var bx = x0 - D.ball * ln, by = cl(D.ball) + hh(D.ball); var bb = NP(); ell(bb, bx, by + 0.25, 0.55, 0.5, 0); parts.push({ p: bb, c: '#3a3a36', s: 0.2 }); }
    if (D.gondola) { var gd = NP(); smooth(gd, [x0 - ln * 0.24, fh * 0.45, x0 - ln * 0.28, fh * 0.75, x0 - ln * 0.42, fh * 0.7, x0 - ln * 0.46, fh * 0.45]); parts.push({ p: gd, c: bot, s: 0.2 }); }
    if (D.dorsal) { glassPart([x0 - D.dorsal * ln + 0.5, -fh * 0.45, x0 - D.dorsal * ln, -fh * 0.72, x0 - D.dorsal * ln - 0.9, -fh * 0.5], true); }
    if (D.blisters) { glassPart([x0 - ln * 0.62, -fh * 0.1, x0 - ln * 0.64, -fh * 0.3, x0 - ln * 0.67, -fh * 0.1, x0 - ln * 0.64, fh * 0.05], true); }
    if (D.windows) { var wn = NP(); for (i = 0; i < 7; i++) { var wx = x0 - ln * 0.24 - i * ln * 0.052; ell(wn, wx, -fh * 0.12, ln * 0.009, fh * 0.1, 0); } parts.push({ p: wn, fill: 'rgba(0,0,0,0.4)', norim: true }); pts.windows = 1; }
    if (D.canopy === 'open') { var oc = NP(); ell(oc, x0 - 0.38 * ln, -fh * 0.5, 0.3, 0.14, 0); ell(oc, x0 - 0.5 * ln, -fh * 0.48, 0.3, 0.14, 0); parts.push({ p: oc, fill: 'rgba(0,0,0,0.6)', norim: true }); }
    /* exhaust stubs on inline noses */
    if (D.nose === 'spin' && ln < 12) { var ex = NP(); for (i = 0; i < 6; i++) { rect(ex, x0 - ln * 0.08 - i * ln * 0.022, -fh * 0.18, ln * 0.012, fh * 0.07); } parts.push({ p: ex, fill: 'rgba(0,0,0,0.5)', norim: true }); pts.exh = [x0 - ln * 0.12, -fh * 0.15]; }
    if (A.marks && o.marks !== false) { markParts(parts, A.marks, x0 - ln * (twin ? 0.6 : 0.64), cl(0.64) - fh * 0.02, Math.min(fh * 0.34, 1.0)); }
    /* spinner / nose engine */
    if (A.eng[0] === 0) { var sp = NP(); if (D.nose === 'spin') { ell(sp, x0 + 0.08, 0, 0.32, hh(0.02) + 0.05, 0); } else { ell(sp, x0 + 0.02, 0, 0.14, nh * 0.95, 0); } parts.push({ p: sp, c: dk, s: 0.1 }); pts.props.push([x0 + 0.12, 0, A.prop * 0.5, 0]); }
    /* near tailplane (in front) and near twin fin */
    var ntp = NP(); poly(ntp, [tx + tpc * 1.1, ty + fh * 0.05, tx + tpc * 0.8, ty + tS * se + fh * 0.05, tx + 0.1, ty + tS * se + fh * 0.05, tx - 0.15, ty + fh * 0.05]); parts.push({ p: ntp, c: top, s: 0.15 });
    if (twin) { var nf = NP(), nfy = ty + tS * se; if (D.fin === 'twin') { ell(nf, tx + tpc * 0.35, nfy - A.fin * 0.2, tpc * 0.6, A.fin * 0.62, 0); } else { poly(nf, [tx + tpc * 0.85, nfy + 0.1, tx + tpc * 0.5, nfy - A.fin * 0.85, tx - 0.15, nfy - A.fin * 0.85, tx - 0.2, nfy + A.fin * 0.25, tx + tpc * 0.75, nfy + A.fin * 0.25]); } parts.push({ p: nf, c: top, s: 0.2 }); }
    /* near wing (in front) with radiators and engines */
    parts.push({ p: wingPoly(1, wy, 1), c: top, s: 0.35 });
    if (A.gull) { var kk = wingAt(0.3, 1, wy); var spt = NP(); limb(spt, kk[0] + 0.4, kk[1] + 0.2, 0.2, kk[0] + 0.5, kk[1] + 1.25, 0.3); ell(spt, kk[0] + 0.5, kk[1] + 1.35, 0.55, 0.32, 0); parts.push({ p: spt, c: top, s: 0.15 }); }
    if (D.fixed) { var gk = wingAt(D.bi ? 0.12 : 0.2, 1, wy); var gp2 = NP(); limb(gp2, gk[0] + 0.5, gk[1], 0.07, gk[0] + 0.7, gk[1] + fh * 0.9, 0.07); ell(gp2, gk[0] + 0.7, gk[1] + fh * 0.95, 0.42, 0.42, 0); parts.push({ p: gp2, c: '#252523', s: 0.12 }); }
    if (D.tailWheel) { var tw = NP(); ell(tw, tx + 1.2, ty + fh * 0.62, 0.22, 0.22, 0); parts.push({ p: tw, c: '#252523', s: 0.08 }); }
    if (D.rad === 'wing') { var rk = wingAt(0.28, 1, wy); var rd = NP(); rrect(rd, rk[0] - 0.2, rk[1] + 0.05, 1.1, 0.28, 0.1); parts.push({ p: rd, c: bot, s: 0.08 }); }
    if (D.rad === 'belly') { var rb = NP(); smooth(rb, [xr - cr * 0.2, fh * 0.45, xr - cr * 0.4, fh * 0.72, xr - cr * 0.9, fh * 0.68, xr - cr * 1.05, fh * 0.45]); parts.push({ p: rb, c: bot, s: 0.1 }); }
    if (D.rad === 'scoop') { var sc = NP(); smooth(sc, [x0 - ln * 0.44, fh * 0.45, x0 - ln * 0.5, fh * 0.85, x0 - ln * 0.64, fh * 0.8, x0 - ln * 0.7, fh * 0.45]); parts.push({ p: sc, c: bot, s: 0.1 }); }
    for (i = 0; i < A.eng.length; i++) { if (A.eng[i] > 0) { nacelle(1, A.eng[i], wy, false); } }
    if (A.bi) {
      var uy = -fh * 1.35, un = NP(); poly(un, [xr + 0.3, uy, xr + 0.3, uy + S * se * 0.95, xr + 0.3 - cr, uy + S * se * 0.95, xr + 0.3 - cr, uy]); parts.push({ p: un, c: top, s: 0.2 });
      var st = NP(); limb(st, xr - 0.2, uy + 0.1, 0.05, xr - 0.2, -fh * 0.4, 0.05); limb(st, xr - cr + 0.6, uy + 0.1, 0.05, xr - cr + 0.6, -fh * 0.4, 0.05);
      var sv6 = 0.62; limb(st, lex(sv6) - 0.3, uy + sv6 * S * se * 0.95, 0.05, lex(sv6) - 0.3, wy - zz(sv6) + sv6 * S * se, 0.05); limb(st, lex(sv6) - cr + 0.5, uy + sv6 * S * se * 0.95, 0.05, lex(sv6) - cr + 0.5, wy - zz(sv6) + sv6 * S * se, 0.05);
      parts.push({ p: st, c: dk, s: 0.03 });
    }
    pts.nose = [x0, 0]; pts.tail = [tx, ty];
    if (!pts.exh) { pts.exh = [x0 - ln * 0.2, -fh * 0.2]; }
  }
  /* plan view in metres: nose toward +x, span along y (from below) */
  function planePlan(A, o, parts, pts) {
    var ln = A.len, fr = A.fr, sp = A.span / 2, x0 = ln / 2, col = o.col || A.bot || A.col;
    var wx = x0 - A.pos * ln;
    function wing(sgn) {
      var p = NP();
      if (A.ell > 0.5) {
        p.moveTo(wx, sgn * fr * 0.8);
        p.bezierCurveTo(wx + 0.05, sgn * sp * 0.7, wx - A.root * 0.25, sgn * sp * 1.02, wx - A.root * 0.55, sgn * sp);
        p.bezierCurveTo(wx - A.root * 0.9, sgn * sp * 0.95, wx - A.root * 1.05, sgn * sp * 0.5, wx - A.root, sgn * fr * 0.8);
        p.closePath();
      } else {
        var sweep = A.root * 0.18, tipx = wx - sweep;
        var rt = A.tip * 0.5 * A.ell;
        poly(p, [wx, sgn * fr * 0.8, tipx, sgn * (sp - rt), tipx - A.tip * 0.5, sgn * sp, tipx - A.tip, sgn * (sp - rt * 0.8), wx - A.root, sgn * fr * 0.8]);
      }
      parts.push({ p: p, c: col, s: 0.4 });
      if (A.bi) { var q = NP(); poly(q, [wx + 0.5, sgn * fr, wx + 0.5, sgn * sp * 1.02, wx + 0.5 - A.root, sgn * sp * 1.02, wx + 0.5 - A.root, sgn * fr]); parts.push({ p: q, c: mix(col, '#000000', 0.15), s: 0.2, a: 0.8 }); }
    }
    wing(-1); wing(1);
    /* tailplane */
    var tx = -ln / 2 + A.tpC * 0.3, tpp = NP();
    poly(tpp, [tx + A.tpC * 0.7, -A.tp / 2 + 0.3, tx + A.tpC * 0.5, -A.tp / 2, tx - A.tpC * 0.3, -A.tp / 2, tx - A.tpC * 0.3, A.tp / 2, tx + A.tpC * 0.5, A.tp / 2, tx + A.tpC * 0.7, A.tp / 2 - 0.3]);
    parts.push({ p: tpp, c: col, s: 0.2 });
    if (A.twin) { var fn2 = NP(); rect(fn2, tx - A.tpC * 0.4, -A.tp / 2 - 0.2, A.tpC * 1.1, 0.4); rect(fn2, tx - A.tpC * 0.4, A.tp / 2 - 0.2, A.tpC * 1.1, 0.4); parts.push({ p: fn2, c: col, s: 0.1 }); }
    /* nacelles */
    for (var i = 0; i < A.eng.length; i++) {
      var ey = A.eng[i];
      if (ey === 0) { pts.props.push([x0 + 0.1, 0, A.prop * 0.5, 1]); continue; }
      for (var sg = -1; sg <= 1; sg += 2) {
        var np2 = NP(); limb(np2, wx + 1.0, sg * ey, fr * 0.45, wx - A.root * 0.7, sg * ey, fr * 0.3); parts.push({ p: np2, c: mix(col, '#000000', 0.12), s: 0.2 });
        pts.props.push([wx + 1.1, sg * ey, A.prop * 0.5, 1]);
      }
    }
    /* fuselage */
    var fp = NP();
    smooth(fp, [x0, 0, x0 - ln * 0.08, -fr * 0.95, x0 - ln * 0.45, -fr, x0 - ln * 0.9, -fr * 0.35, -ln / 2, 0, x0 - ln * 0.9, fr * 0.35, x0 - ln * 0.45, fr, x0 - ln * 0.08, fr * 0.95]);
    parts.push({ p: fp, c: col, s: 0.35 });
    if (o.marks !== false && A.marks) { markParts(parts, A.marks, wx - A.root * 0.45, -sp * 0.66, Math.min(A.root * 0.3, sp * 0.12)); markParts(parts, A.marks, wx - A.root * 0.45, sp * 0.66, Math.min(A.root * 0.3, sp * 0.12)); }
    pts.nose = [x0, 0]; pts.tail = [-ln / 2, 0];
  }
  /* front view in metres: centre at 0, span along x, y down */
  function planeFront(A, o, parts, pts) {
    var sp = A.span / 2, fr = A.fr, col = o.col || A.col, wy = fr * (A.wingY - 0.5) * 1.6, dh = A.dih * D2R;
    function wing(sg) {
      var p = NP(), th = A.root * 0.12;
      if (A.gull) {
        var kx = sg * sp * 0.3, ky = wy + sp * 0.3 * Math.tan(12 * D2R);
        var tx = sg * sp, ty = ky - (sp * 0.7) * Math.tan(10 * D2R);
        poly(p, [0, wy - th, kx, ky - th, tx, ty - th * 0.4, tx, ty + th * 0.4, kx, ky + th, 0, wy + th]);
        pts.gull = 1;
      } else {
        var ty2 = wy - sp * Math.tan(dh);
        poly(p, [0, wy - th, sg * sp, ty2 - th * 0.4, sg * sp, ty2 + th * 0.3, 0, wy + th]);
      }
      parts.push({ p: p, c: col, s: 0.12 });
      if (A.bi) { var q = NP(); poly(q, [0, -fr * 2.1 - th, sg * sp, -fr * 2.2 - th, sg * sp, -fr * 2.2 + th, 0, -fr * 2.1 + th]); parts.push({ p: q, c: col, s: 0.1 }); }
    }
    var tp = NP(); poly(tp, [-A.tp / 2, -fr * 0.5, A.tp / 2, -fr * 0.5, A.tp / 2, -fr * 0.38, -A.tp / 2, -fr * 0.38]); parts.push({ p: tp, c: mix(col, '#000000', 0.2), s: 0.05 });
    var fn = NP(); poly(fn, [-0.12, -fr * 0.5, -0.06, -fr * 0.5 - A.fin, 0.06, -fr * 0.5 - A.fin, 0.12, -fr * 0.5]); parts.push({ p: fn, c: mix(col, '#000000', 0.2), s: 0.04 });
    wing(-1); wing(1);
    var fp = NP(); ell(fp, 0, 0, fr, fr * 1.05, 0); parts.push({ p: fp, c: col, s: fr * 0.6 });
    for (var i = 0; i < A.eng.length; i++) {
      var ex = A.eng[i];
      if (ex === 0) { pts.props.push([0, 0, A.prop * 0.5, 2]); continue; }
      for (var sg = -1; sg <= 1; sg += 2) {
        var ey = A.gull ? wy : wy - ex * Math.tan(dh);
        var np2 = NP(); ell(np2, sg * ex, ey + fr * 0.2, fr * 0.45, fr * 0.5, 0); parts.push({ p: np2, c: col, s: 0.2 });
        pts.props.push([sg * ex, ey + fr * 0.2, A.prop * 0.5, 2]);
      }
    }
    if (A.spats) { var gp = NP(); limb(gp, -sp * 0.28, wy + 0.3, 0.2, -sp * 0.28, wy + 1.6, 0.25); limb(gp, sp * 0.28, wy + 0.3, 0.2, sp * 0.28, wy + 1.6, 0.25); parts.push({ p: gp, c: col, s: 0.1 }); }
    if (A.canopy !== 'glazed' && A.canopy !== 'round' && A.canopy !== 'airliner') { var cp = NP(); ell(cp, 0, -fr * 1.1, fr * 0.45, fr * 0.4, 0); parts.push({ p: cp, c: '#6d8494', s: 0.1 }); }
  }
  function planeParts(kind, view, o) {
    var A = AC[kind] || AC.spitfire, parts = [], pts = { props: [] };
    if (view === 'plan') { planePlan(A, o, parts, pts); }
    else if (view === 'front') { planeFront(A, o, parts, pts); }
    else { planeSide(A, o, parts, pts, kind); }
    return { parts: parts, pts: pts, A: A };
  }
  LIB.plane = function (g, x, y, span, o) {
    o = o || {};
    if (!(span > 1)) { return; }
    try {
      var kind = AC[o.kind] ? o.kind : 'spitfire', view = o.view || 'side', A = AC[kind], L = o.light || DEFL();
      var face = o.face === -1 ? -1 : 1;
      var m = span / A.span; /* px per metre */
      var rot = view === 'side' ? -num(o.pitch, 0) * D2R : (view === 'plan' ? num(o.heading, face > 0 ? 0 : 180) * D2R : num(o.bank, 0) * D2R);
      var flipX = view === 'side' ? face < 0 : false;
      if (view === 'plan') { flipX = false; }
      var Lu = L;
      if (o.lit > 0) { Lu = makeLight(L.pal, { x: L.x, y: L.y, key: mix(L.key, '#ffffff', 0.4), k: clamp(L.k + o.lit * 0.5, 0, 1), rim: '#ffffff', back: L.back, bk: L.bk, haze: L.haze, hazeCol: L.hazeCol }); }
      var ext = Math.max(A.span, A.len) * m * 1.25;
      var rq = Math.round(rot / D2R / 3) * 3;
      var key = 'ac|' + kind + '|' + view + '|' + (o.col || '') + '|' + (o.marks === false ? 0 : 1) + '|' + rq + '|' + face + '|' + Math.round(span) + '|' + Lu.id;
      var built = null;
      var e = sprite(key, ext * 2, ext * 2, ext, ext, function (cg) {
        built = planeParts(kind, view, o);
        cg.rotate(rq * D2R);
        if (flipX) { cg.scale(-1, 1); }
        cg.scale(m, m);
        var lxs = Lu;
        paintSprite(cg, built.parts, lxs, Math.max(0.55, span * 0.004) / m, flipX);
      });
      if (o.smoke > 0) { var B0 = built || planeParts(kind, view, o), tl = B0.pts.tail; var tx = x + (view === 'side' ? tl[0] * m * face : tl[0] * m * Math.cos(rot)), ty = y + (view === 'side' ? tl[1] * m : tl[0] * m * Math.sin(rot)); LIB.smoke(g, tx, ty, span * 0.2, span * 0.9, { t: num(o.t, 0), wind: -face * 1.6, a: 0.55 * o.smoke, seed: 3, n: 7, col: '#1a1a1c' }); }
      blit(g, e, x, y, o.a);
      /* live parts: propeller discs, exhaust glow, searchlight sheen */
      var B = built || planeParts(kind, view, o), pr = B.pts.props, cr = Math.cos(rot), sr = Math.sin(rot);
      g.save();
      for (var i = 0; i < pr.length; i++) {
        var px = pr[i][0] * m * (flipX ? -1 : 1), py = pr[i][1] * m, rr = pr[i][2] * m;
        var X = x + px * cr - py * sr, Y = y + px * sr + py * cr;
        g.globalAlpha = 0.16 + 0.06 * Math.sin(num(o.t, 0) * 40 + i);
        g.fillStyle = mix(L.key, '#c8c8c8', 0.5);
        g.beginPath();
        if (pr[i][3] === 2) { g.arc(X, Y, rr, 0, TAU); }
        else if (pr[i][3] === 1) { g.ellipse(X, Y, rr * 0.12, rr, rot, 0, TAU); }
        else { g.ellipse(X, Y, rr * 0.2, rr, rot, 0, TAU); }
        g.fill();
      }
      g.restore();
      if (o.exhaust > 0) { glow(g, x, y, span * 0.12, '#ff9a4a', 0.25 * o.exhaust); }
    } catch (err) { /* never break a scene */ }
  };

  /* ================================================================= SHIPS === */
  var SCOL = { battleship: '#5d666c', carrier: '#56606a', cruiser: '#5f686e', destroyer: '#59636a', uboat: '#4f5558', liberty: '#5a5e5c', liner: '#1d1d20', small: '#4a4034', lcvp: '#56603f', mtb: '#4f585c', tanker: '#4c4f4e' };
  function shipParts(kind, o) {
    var parts = [], pts = { funnels: [], decks: [], men: [] }, col = o.col || SCOL[kind] || '#5a6268';
    var dk = mix(col, '#000000', 0.25), lt = mix(col, '#c8c8c0', 0.25);
    function P(pp, c, s) { parts.push({ p: pp, c: c || col, s: s || 0.004 }); return pp; }
    function hull(pts2) { var p = NP(); poly(p, pts2); P(p, col, 0.006); }
    function box(x, y, w, h, c) { var p = NP(); rect(p, x, y - h, w, h); P(p, c || col, Math.min(w, h) * 0.3); }
    function turret(x, y, w, dir, n, c) {
      var p = NP(); poly(p, [x - w / 2, y, x + w / 2, y, x + w * 0.38, y - w * 0.36, x - w * 0.38, y - w * 0.36]); P(p, c || col, w * 0.1);
      var b = NP(); for (var i = 0; i < (n || 2); i++) { var yy = y - w * 0.16 - i * w * 0.07; b.moveTo(x + dir * w * 0.3, yy); b.lineTo(x + dir * (w * 0.3 + w * 1.1), yy - w * 0.02); }
      parts.push({ p: b, c: c || col, stroke: w * 0.06, norim: false });
      pts.guns = pts.guns || []; pts.guns.push([x + dir * w * 1.4, y - w * 0.2, dir]);
    }
    function funnel(x, y, w, h, rake, c) { var p = NP(); poly(p, [x - w / 2, y, x + w / 2, y, x + w / 2 - rake, y - h, x - w / 2 - rake, y - h]); P(p, c || col, w * 0.3); pts.funnels.push([x - rake, y - h]); }
    function mast(x, y, h, tri) {
      var p = NP();
      if (tri) { limb(p, x - h * 0.12, y, 0.002, x, y - h, 0.002); limb(p, x + h * 0.1, y, 0.002, x, y - h, 0.002); limb(p, x, y, 0.0025, x, y - h * 1.15, 0.0015); }
      else { limb(p, x, y, 0.0025, x, y - h, 0.0015); limb(p, x - h * 0.15, y - h * 0.75, 0.0012, x + h * 0.15, y - h * 0.75, 0.0012); }
      P(p, dk, 0.001);
      if (tri) { box(x - 0.012, y - h * 0.82, 0.024, 0.016, col); }
    }
    switch (kind) {
      case 'carrier':
        hull([-0.47, 0.01, -0.48, -0.05, 0.46, -0.05, 0.5, -0.07, 0.47, 0.01]);
        box(-0.52, -0.05, 1.04, 0.012, mix(col, '#3a3a36', 0.3));
        box(0.06, -0.062, 0.1, 0.05, col); box(0.08, -0.112, 0.05, 0.03, col); funnel(0.12, -0.112, 0.035, 0.04, 0.005, dk); mast(0.1, -0.142, 0.05, false);
        pts.deck = -0.062;
        if (o.planes > 0) { var pp2 = NP(), n = Math.round(12 * o.planes); for (var i = 0; i < n; i++) { var px = -0.46 + i * 0.042; if (px > 0.02 && px < 0.18) { continue; } poly(pp2, [px, -0.062, px + 0.03, -0.062, px + 0.022, -0.074, px + 0.004, -0.074]); } P(pp2, '#3a3e40', 0.002); }
        break;
      case 'cruiser':
        hull([-0.5, 0.01, -0.5, -0.035, -0.2, -0.04, 0.3, -0.045, 0.5, -0.07, 0.47, 0.01]);
        turret(0.3, -0.045, 0.045, 1, 2); turret(0.21, -0.062, 0.045, 1, 2); turret(-0.3, -0.04, 0.045, -1, 2); turret(-0.22, -0.055, 0.045, -1, 2);
        box(0.02, -0.045, 0.14, 0.035); box(0.08, -0.08, 0.06, 0.03); mast(0.1, -0.11, 0.1, true);
        funnel(0.0, -0.045, 0.03, 0.07, 0.008); funnel(-0.07, -0.045, 0.03, 0.065, 0.008); box(-0.16, -0.045, 0.08, 0.025); mast(-0.14, -0.07, 0.08, false);
        break;
      case 'destroyer':
        hull([-0.5, 0.01, -0.5, -0.04, 0.0, -0.045, 0.2, -0.05, 0.3, -0.075, 0.5, -0.085, 0.47, 0.01]);
        turret(0.38, -0.078, 0.05, 1, 1); turret(0.26, -0.075, 0.05, 1, 1); turret(-0.38, -0.042, 0.05, -1, 1); turret(-0.28, -0.042, 0.05, -1, 1);
        box(0.14, -0.075, 0.1, 0.05); box(0.17, -0.125, 0.05, 0.03); mast(0.12, -0.075, 0.16, false);
        funnel(0.04, -0.05, 0.04, 0.08, 0.012); funnel(-0.06, -0.047, 0.04, 0.075, 0.012);
        box(-0.2, -0.045, 0.08, 0.018, dk);
        break;
      case 'uboat':
        hull([-0.5, 0.012, -0.46, -0.012, 0.44, -0.016, 0.5, -0.006, 0.47, 0.012]);
        (function () { var p = NP(); poly(p, [-0.03, -0.014, 0.1, -0.014, 0.085, -0.075, 0.01, -0.08, -0.02, -0.06]); P(p, col, 0.01); })();
        (function () { var p = NP(); limb(p, 0.04, -0.08, 0.002, 0.045, -0.13, 0.0015); limb(p, 0.06, -0.08, 0.0015, 0.062, -0.115, 0.001); P(p, dk, 0.001); })();
        turret(0.18, -0.016, 0.025, 1, 1);
        (function () { var p = NP(); p.moveTo(0.5, -0.006); p.lineTo(0.36, -0.06); P(p, dk, 0.001); parts[parts.length - 1].stroke = 0.002; })();
        pts.tower = [0.045, -0.08];
        break;
      case 'liberty': case 'tanker':
        hull([-0.5, 0.01, -0.5, -0.06, -0.3, -0.055, 0.35, -0.06, 0.5, -0.08, 0.47, 0.01]);
        if (kind === 'liberty') {
          box(-0.06, -0.058, 0.14, 0.06, lt); box(-0.03, -0.118, 0.08, 0.03, lt); funnel(0.0, -0.118, 0.035, 0.05, 0.004, dk);
          mast(0.28, -0.06, 0.14, false); mast(0.16, -0.06, 0.12, false); mast(-0.2, -0.057, 0.12, false); mast(-0.34, -0.056, 0.1, false);
          box(0.2, -0.06, 0.06, 0.012, dk); box(-0.27, -0.056, 0.06, 0.012, dk);
        } else {
          box(0.26, -0.06, 0.1, 0.05, lt); box(-0.46, -0.056, 0.12, 0.06, lt); funnel(-0.42, -0.116, 0.035, 0.05, 0.004, dk);
          (function () { var p = NP(); p.moveTo(-0.34, -0.07); p.lineTo(0.26, -0.075); parts.push({ p: p, c: dk, stroke: 0.004 }); })();
        }
        break;
      case 'liner':
        hull([-0.5, 0.01, -0.5, -0.1, 0.4, -0.1, 0.5, -0.12, 0.47, 0.01]);
        box(-0.36, -0.1, 0.66, 0.035, '#d6d2c6'); box(-0.3, -0.135, 0.52, 0.03, '#d6d2c6'); box(-0.18, -0.165, 0.28, 0.025, '#d6d2c6');
        funnel(0.08, -0.165, 0.05, 0.1, 0.018, '#8a3a26'); funnel(-0.06, -0.165, 0.05, 0.1, 0.018, '#8a3a26'); funnel(-0.2, -0.16, 0.05, 0.095, 0.018, '#8a3a26');
        mast(0.34, -0.1, 0.16, false); mast(-0.42, -0.1, 0.12, false);
        pts.ports = 1;
        break;
      case 'small':
        hull([-0.48, 0.02, -0.5, -0.12, 0.2, -0.11, 0.5, -0.2, 0.42, 0.02]);
        box(-0.12, -0.11, 0.28, 0.16, mix(col, '#8a7a5a', 0.4)); box(-0.1, -0.27, 0.22, 0.03, dk); mast(0.26, -0.13, 0.5, false);
        pts.men = [[-0.3, -0.11], [0.3, -0.12]];
        break;
      case 'lcvp': {
        var rp = clamp(num(o.ramp, 0), 0, 1), ra = rp * 70 * D2R;
        hull([-0.5, 0.02, -0.5, -0.2, 0.42, -0.2, 0.44, 0.03]);
        var rp2 = NP(), rx = 0.43, ry = 0.03, rl = 0.24;
        poly(rp2, [rx, ry, rx + Math.sin(ra) * rl, ry - Math.cos(ra) * rl, rx + Math.sin(ra) * rl + 0.03 * Math.cos(ra), ry - Math.cos(ra) * rl + 0.03 * Math.sin(ra), rx + 0.03, ry + 0.01]);
        P(rp2, mix(col, '#000000', 0.15), 0.01);
        box(-0.48, -0.2, 0.1, 0.1, col);
        pts.helmets = 1; pts.cox = [-0.43, -0.3];
        break;
      }
      case 'mtb':
        hull([-0.5, 0.01, -0.5, -0.04, 0.3, -0.05, 0.5, -0.06, 0.45, 0.01]);
        box(0.02, -0.05, 0.16, 0.05); box(0.06, -0.1, 0.07, 0.03, dk); mast(0.1, -0.1, 0.12, false);
        box(-0.3, -0.045, 0.2, 0.02, dk);
        break;
      default: /* battleship */
        hull([-0.5, 0.012, -0.5, -0.042, -0.25, -0.046, 0.25, -0.05, 0.42, -0.06, 0.5, -0.075, 0.47, 0.012]);
        turret(0.32, -0.05, 0.06, 1, 3); turret(0.22, -0.068, 0.06, 1, 3); turret(-0.33, -0.044, 0.06, -1, 3); turret(-0.23, -0.06, 0.06, -1, 2);
        box(0.02, -0.05, 0.15, 0.04); box(0.05, -0.09, 0.09, 0.035); box(0.07, -0.125, 0.05, 0.03);
        mast(0.095, -0.155, 0.12, true);
        funnel(-0.03, -0.05, 0.05, 0.085, 0.006); box(-0.16, -0.047, 0.1, 0.03); mast(-0.13, -0.077, 0.1, false);
        box(-0.12, -0.05, 0.03, 0.012, dk); box(0.18, -0.05, 0.02, 0.01, dk);
    }
    return { parts: parts, pts: pts };
  }
  LIB.ship = function (g, x, y, len, o) {
    o = o || {};
    if (!(len > 2)) { return; }
    try {
      var kind = o.kind === 'sub' ? 'uboat' : (SCOL[o.kind] ? o.kind : 'battleship'), L = o.light || DEFL(), face = o.face === -1 ? -1 : 1;
      var sink = clamp(num(o.sink, 0), 0, 1), t = num(o.t, 0);
      var key = 'ship|' + kind + '|' + (o.col || '') + '|' + Math.round(num(o.planes, 0) * 10) + '|' + Math.round(num(o.ramp, 0) * 8) + '|' + face + '|' + Math.round(len) + '|' + L.id;
      var built = null;
      var e = sprite(key, len * 1.3, len * 0.72, len * 0.65, len * 0.62, function (cg) {
        built = shipParts(kind, o);
        if (face < 0) { cg.scale(-1, 1); }
        cg.scale(len, len);
        paintSprite(cg, built.parts, L, Math.max(0.6, len * 0.0025) / len, face < 0);
      });
      var B = built || shipParts(kind, o), P2 = B.pts;
      function W(px, py) { return [x + px * len * face, y + py * len]; }
      /* reflection */
      if (o.reflect) { g.save(); g.globalAlpha *= 0.16; g.translate(x, y); g.scale(1, -0.45); g.drawImage(e.c, -e.ax, -e.ay, e.w, e.h); g.restore(); }
      /* funnel smoke behind the ship */
      if (o.smoke > 0 && sink < 0.6) { for (var i = 0; i < P2.funnels.length; i++) { var fp = W(P2.funnels[i][0], P2.funnels[i][1]); LIB.smoke(g, fp[0], fp[1], len * 0.08, len * 0.45, { t: t, wind: -face * 1.2, a: 0.5 * o.smoke, seed: i * 7 + 3, n: 6, col: '#26262a' }); } }
      g.save();
      if (sink > 0) {
        g.beginPath(); g.rect(x - len, y - len * 2, len * 2, len * 2 + len * 0.004); g.clip();
        g.translate(x, y + sink * len * 0.09); g.rotate(-face * sink * 14 * D2R); g.translate(-x, -y);
      }
      blit(g, e, x, y, o.a);
      /* LCVP helmets and coxswain */
      if (P2.helmets) {
        var nat = o.men || 'us', hc = (NATION[nat] || NATION.us).helm, Tn = tones(hc, L);
        g.fillStyle = Tn.s;
        for (var j = 0; j < 7; j++) { var hp = W(-0.34 + j * 0.1, -0.2); g.beginPath(); g.ellipse(hp[0], hp[1], len * 0.042, len * 0.036, 0, PI, TAU); g.fill(); g.fillStyle = Tn.r; g.fillRect(hp[0] - len * 0.04 * face * (L.x < 0 ? 1 : -1) - len * 0.004, hp[1] - len * 0.03, len * 0.008, len * 0.02); g.fillStyle = Tn.s; }
        LIB.figure(g, W(P2.cox[0], 0)[0], y - len * 0.02, len * 0.42, { nation: nat, pose: 'stand', face: face, light: L, gun: 'none' });
      }
      if (P2.men && o.men && kind === 'small') { for (var m = 0; m < P2.men.length; m++) { var mp = W(P2.men[m][0], P2.men[m][1]); LIB.figure(g, mp[0], mp[1], len * 0.28, { nation: o.men, pose: 'stand', face: face, light: L, gun: 'none', seed: m }); } }
      /* portholes */
      if ((P2.ports || o.lights > 0) && num(o.lights, P2.ports ? 0.6 : 0) > 0) {
        var lv = num(o.lights, 0.6);
        g.fillStyle = rgba('#ffd78a', 0.85 * lv);
        for (var q = 0; q < 34; q++) { if (hash(q * 13 + 5) < 0.35) { continue; } var pp = W(-0.44 + q * 0.026, kind === 'liner' ? -0.06 : -0.035); g.fillRect(pp[0] - len * 0.003, pp[1], len * 0.006, len * 0.006); }
      }
      /* gun flashes */
      if (o.fire > 0 && P2.guns) { var fi = Math.floor(t * 6) % P2.guns.length; var gp = P2.guns[fi]; var gw = W(gp[0], gp[1]); LIB.muzzle(g, gw[0], gw[1], len * 0.07 * o.fire, { ang: (gp[2] * face > 0 ? 0 : 180) - 8, t: t }); LIB.smoke(g, gw[0], gw[1], len * 0.05, len * 0.12, { t: t, a: 0.35, n: 4, seed: fi, col: '#6a6a6a' }); }
      g.restore();
      /* fires aboard */
      if (o.burn > 0) { var nb = 1 + Math.round(o.burn * 3); for (var k = 0; k < nb; k++) { var bx = W(-0.3 + k * 0.22, -0.05 - sink * 0.02); LIB.fire(g, bx[0], bx[1], len * 0.08, len * 0.14 * o.burn, { t: t, seed: k * 5 + 1 }); LIB.smoke(g, bx[0], bx[1] - len * 0.08, len * 0.1, len * 0.5, { t: t, seed: k * 3 + 2, a: 0.6, wind: -0.6, col: '#1c1614', lit: '#ff8a3d' }); } }
      /* bow wave and wake */
      if (o.wake > 0 && sink < 0.5) {
        var wv = o.wake, bw = W(0.48, 0);
        g.save();
        g.fillStyle = rgba('#e6eef2', 0.55 * wv);
        g.beginPath(); g.moveTo(bw[0] + face * len * 0.02, y); g.quadraticCurveTo(bw[0] - face * len * 0.04, y - len * 0.02 * wv, bw[0] - face * len * 0.12, y + len * 0.004); g.lineTo(bw[0] - face * len * 0.08, y + len * 0.008); g.closePath(); g.fill();
        g.strokeStyle = rgba('#e6eef2', 0.35 * wv); g.lineWidth = Math.max(1, len * 0.004);
        for (var wl = 0; wl < 3; wl++) { var ph = (t * 0.6 + wl / 3) % 1; g.globalAlpha = (1 - ph) * 0.8; var sx = x - face * len * (0.5 + ph * 0.6); g.beginPath(); g.moveTo(x - face * len * 0.45, y + len * 0.004); g.quadraticCurveTo(sx, y + len * (0.008 + ph * 0.02), sx - face * len * 0.2, y + len * (0.01 + ph * 0.03)); g.stroke(); }
        g.restore();
      }
    } catch (err) { /* never break a scene */ }
  };

  /* the sea: horizon y → below the frame */
  LIB.sea = function (g, y, o) {
    o = o || {};
    var pal = o.pal || MOODS.sea, L = o.light || null, t = num(o.t, 0), sw = num(o.swell, 0.5);
    var c0 = (o.col && o.col[0]) || pal.water[0], c1 = (o.col && o.col[1]) || pal.water[1];
    var x0 = num(o.x0, -140), x1 = num(o.x1, 1420), yb = 544 + 70;
    g.save();
    var gr = g.createLinearGradient(0, y, 0, yb);
    gr.addColorStop(0, c1); gr.addColorStop(0.35, mix(c1, c0, 0.6)); gr.addColorStop(1, c0);
    g.fillStyle = gr; g.fillRect(x0, y, x1 - x0, yb - y);
    /* swell bands: darker troughs, lit crests (perspective: denser near horizon) */
    var key = L ? L.key : pal.key;
    g.lineCap = 'round';
    for (var i = 0; i < 26; i++) {
      var f = i / 26, yy = y + Math.pow(f, 1.8) * (yb - y);
      var amp = (1 + f * 7) * sw, len2 = 60 + f * 240;
      g.strokeStyle = rgba(mix(c0, '#000000', 0.3), 0.25 + f * 0.2); g.lineWidth = 0.6 + f * 2.2;
      g.beginPath();
      for (var xx = x0; xx <= x1; xx += 24) { var yv = yy + Math.sin(xx / len2 * 6 + t * (0.6 + f) + i * 1.7) * amp; if (xx === x0) { g.moveTo(xx, yv); } else { g.lineTo(xx, yv); } }
      g.stroke();
      g.strokeStyle = rgba(mix(c1, key, 0.35), 0.1 + f * 0.1); g.lineWidth = 0.5 + f;
      g.beginPath();
      for (var x2 = x0; x2 <= x1; x2 += 24) { var yv2 = yy - amp * 0.7 + Math.sin(x2 / len2 * 6 + t * (0.6 + f) + i * 1.7 + 0.8) * amp; if (x2 === x0) { g.moveTo(x2, yv2); } else { g.lineTo(x2, yv2); } }
      g.stroke();
    }
    /* glitter path under the moon / sun */
    if (o.glint) {
      var gx = num(o.glint.x, 640), gw = num(o.glint.w, 90);
      g.globalCompositeOperation = 'lighter';
      for (var k = 0; k < 90; k++) {
        var fy = hash(k * 7 + 1), yy2 = y + Math.pow(fy, 1.6) * (yb - y), spread = gw * (0.3 + fy * 1.6);
        var xg = gx + (hash(k * 13 + Math.floor(t * 4)) - 0.5) * spread;
        g.fillStyle = rgba(key, 0.1 + 0.4 * (1 - fy) * hash(k * 3 + Math.floor(t * 6)));
        g.fillRect(xg - 6 - fy * 16, yy2, 12 + fy * 32, 1 + fy * 2);
      }
      g.globalCompositeOperation = 'source-over';
    }
    if (o.foam > 0) {
      g.fillStyle = rgba('#e6eef2', 0.25 * o.foam);
      for (var q = 0; q < 60; q++) { var fy2 = hash(q * 17 + 3), yy3 = y + Math.pow(fy2, 1.3) * (yb - y); g.fillRect(x0 + hash(q * 5 + 9) * (x1 - x0) + Math.sin(t + q) * 6, yy3, 10 + fy2 * 30, 1 + fy2 * 2); }
    }
    g.restore();
  };

  /* ================================================================= FLAGS === */
  var FLAGR = { us: 10 / 19, uk: 0.5, su: 0.5, fr: 2 / 3, fr_free: 2 / 3, pl: 5 / 8, tr: 2 / 3, cn: 2 / 3, nl: 2 / 3, be: 13 / 15, no: 16 / 22, gr: 2 / 3, it: 2 / 3, jp: 2 / 3, yu: 0.5, cz: 2 / 3, dk: 28 / 37, fi: 11 / 18, ca: 0.5, au: 0.5, eg: 2 / 3, hu: 2 / 3, ro: 2 / 3, bg: 3 / 5, red: 2 / 3, white: 2 / 3, gen: 2 / 3, dark: 3 / 5 };
  LIB.flagCodes = ['us', 'uk', 'su', 'fr', 'fr_free', 'pl', 'tr', 'cn', 'nl', 'be', 'no', 'gr', 'it', 'jp', 'yu', 'cz', 'dk', 'fi', 'ca', 'au', 'eg', 'hu', 'ro', 'bg', 'red', 'white', 'gen', 'dark'];
  function bands(g, x, y, w, h, cols, vert) {
    var n = cols.length;
    for (var i = 0; i < n; i++) { g.fillStyle = cols[i]; if (vert) { g.fillRect(x + w * i / n, y, w / n + 0.6, h); } else { g.fillRect(x, y + h * i / n, w, h / n + 0.6); } }
  }
  function nordic(g, x, y, w, h, bg, fg, inner) {
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    var cx = x + w * 0.36;
    g.fillStyle = fg; g.fillRect(cx - h * 0.125, y, h * 0.25, h); g.fillRect(x, y + h * 0.375, w, h * 0.25);
    if (inner) { g.fillStyle = inner; g.fillRect(cx - h * 0.0625, y, h * 0.125, h); g.fillRect(x, y + h * 0.4375, w, h * 0.125); }
  }
  function unionJack(g, x, y, w, h) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = '#1f2f66'; g.fillRect(x, y, w, h);
    g.lineCap = 'butt';
    g.strokeStyle = '#ecebe4'; g.lineWidth = h * 0.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.moveTo(x + w, y); g.lineTo(x, y + h); g.stroke();
    g.strokeStyle = '#b3232a'; g.lineWidth = h * 0.066;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.moveTo(x + w, y); g.lineTo(x, y + h); g.stroke();
    g.fillStyle = '#ecebe4'; g.fillRect(x + w / 2 - h * 0.167, y, h * 0.333, h); g.fillRect(x, y + h / 2 - h * 0.167, w, h * 0.333);
    g.fillStyle = '#b3232a'; g.fillRect(x + w / 2 - h * 0.1, y, h * 0.2, h); g.fillRect(x, y + h / 2 - h * 0.1, w, h * 0.2);
    g.restore();
  }
  function star(g, x, y, R, r, rot, col) { g.fillStyle = col; g.beginPath(); starPath(g, x, y, R, r, rot === undefined ? -PI / 2 : rot); g.fill(); }
  function flagFlat(g, code, x, y, w, h) {
    g.save();
    switch (code) {
      case 'us': {
        for (var i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#ecebe4' : '#b22234'; g.fillRect(x, y + h * i / 13, w, h / 13 + 0.5); }
        var cw = w * 0.4, chh = h * 7 / 13; g.fillStyle = '#2b3470'; g.fillRect(x, y, cw, chh);
        g.fillStyle = '#ecebe4';
        for (var r = 0; r < 6; r++) { for (var c = 0; c < 8; c++) { g.beginPath(); g.arc(x + cw * (c + 0.5) / 8, y + chh * (r + 0.5) / 6, Math.max(0.35, h * 0.018), 0, TAU); g.fill(); } }
        break;
      }
      case 'uk': unionJack(g, x, y, w, h); break;
      case 'su':
        g.fillStyle = '#b0231c'; g.fillRect(x, y, w, h);
        g.strokeStyle = '#e6c25a'; g.lineWidth = Math.max(0.5, h * 0.025);
        g.beginPath(); starPath(g, x + w * 0.13, y + h * 0.1, h * 0.06, h * 0.024, -PI / 2); g.stroke();
        g.beginPath(); g.arc(x + w * 0.13, y + h * 0.25, h * 0.085, -2.4, 1.3); g.stroke();
        g.beginPath(); g.moveTo(x + w * 0.09, y + h * 0.32); g.lineTo(x + w * 0.17, y + h * 0.19); g.stroke();
        break;
      case 'fr': bands(g, x, y, w, h, ['#23408e', '#ecebe4', '#c1272d'], true); break;
      case 'fr_free':
        bands(g, x, y, w, h, ['#23408e', '#ecebe4', '#c1272d'], true);
        g.fillStyle = '#c1272d'; var lx = x + w / 2;
        g.fillRect(lx - w * 0.02, y + h * 0.18, w * 0.04, h * 0.64); g.fillRect(lx - w * 0.07, y + h * 0.3, w * 0.14, h * 0.05); g.fillRect(lx - w * 0.1, y + h * 0.42, w * 0.2, h * 0.05);
        break;
      case 'pl': bands(g, x, y, w, h, ['#ecebe4', '#c8102e'], false); break;
      case 'tr': {
        g.fillStyle = '#d0102a'; g.fillRect(x, y, w, h);
        var cx0 = x + h * 0.5, cy0 = y + h / 2;
        g.fillStyle = '#f2f0ea'; g.beginPath(); g.arc(cx0, cy0, h * 0.25, 0, TAU); g.fill();
        g.fillStyle = '#d0102a'; g.beginPath(); g.arc(cx0 + h * 0.0625, cy0, h * 0.2, 0, TAU); g.fill();
        star(g, cx0 + h * 0.36, cy0, h * 0.125, h * 0.05, PI, '#f2f0ea');
        break;
      }
      case 'cn': {
        g.fillStyle = '#c4161c'; g.fillRect(x, y, w, h);
        g.fillStyle = '#1c2e7a'; g.fillRect(x, y, w / 2, h / 2);
        var sx = x + w / 4, sy = y + h / 4, R = h * 0.19;
        g.fillStyle = '#f2f0ea'; g.beginPath();
        for (var k = 0; k < 12; k++) { var a = k * TAU / 12 - PI / 2; g.moveTo(sx + Math.cos(a) * R, sy + Math.sin(a) * R); g.lineTo(sx + Math.cos(a + 0.26) * R * 0.5, sy + Math.sin(a + 0.26) * R * 0.5); g.lineTo(sx + Math.cos(a - 0.26) * R * 0.5, sy + Math.sin(a - 0.26) * R * 0.5); }
        g.fill();
        g.fillStyle = '#1c2e7a'; g.beginPath(); g.arc(sx, sy, R * 0.53, 0, TAU); g.fill();
        g.fillStyle = '#f2f0ea'; g.beginPath(); g.arc(sx, sy, R * 0.45, 0, TAU); g.fill();
        break;
      }
      case 'nl': bands(g, x, y, w, h, ['#ae1c28', '#ecebe4', '#21468b'], false); break;
      case 'be': bands(g, x, y, w, h, ['#141414', '#f2cf3a', '#e0303a'], true); break;
      case 'no': nordic(g, x, y, w, h, '#ba0c2f', '#ecebe4', '#00205b'); break;
      case 'gr': {
        for (var s2 = 0; s2 < 9; s2++) { g.fillStyle = s2 % 2 ? '#ecebe4' : '#1d5aa6'; g.fillRect(x, y + h * s2 / 9, w, h / 9 + 0.5); }
        var cs = h * 5 / 9; g.fillStyle = '#1d5aa6'; g.fillRect(x, y, cs, cs);
        g.fillStyle = '#ecebe4'; g.fillRect(x + cs * 0.4, y, cs * 0.2, cs); g.fillRect(x, y + cs * 0.4, cs, cs * 0.2);
        break;
      }
      case 'it': {
        bands(g, x, y, w, h, ['#1f8a4c', '#ecebe4', '#c8252c'], true);
        var ix = x + w / 2, iy = y + h / 2, iw = w * 0.1;
        g.fillStyle = '#2a4a9a'; g.fillRect(ix - iw * 0.6, iy - iw * 0.75, iw * 1.2, iw * 1.4);
        g.fillStyle = '#c8252c'; g.fillRect(ix - iw * 0.48, iy - iw * 0.63, iw * 0.96, iw * 1.16);
        g.fillStyle = '#ecebe4'; g.fillRect(ix - iw * 0.1, iy - iw * 0.63, iw * 0.2, iw * 1.16); g.fillRect(ix - iw * 0.48, iy - iw * 0.12, iw * 0.96, iw * 0.2);
        break;
      }
      case 'jp': g.fillStyle = '#efebe0'; g.fillRect(x, y, w, h); g.fillStyle = '#bc102d'; g.beginPath(); g.arc(x + w / 2, y + h / 2, h * 0.3, 0, TAU); g.fill(); break;
      case 'yu': bands(g, x, y, w, h, ['#1c4f8a', '#ecebe4', '#c6363c'], false); break;
      case 'cz': bands(g, x, y, w, h, ['#ecebe4', '#d7141a'], false); g.fillStyle = '#11457e'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w / 2, y + h / 2); g.lineTo(x, y + h); g.fill(); break;
      case 'dk': nordic(g, x, y, w, h, '#c8102e', '#ecebe4', null); break;
      case 'fi': nordic(g, x, y, w, h, '#ecebe4', '#1d4a8a', null); break;
      case 'ca': g.fillStyle = '#c8102e'; g.fillRect(x, y, w, h); unionJack(g, x, y, w / 2, h / 2); g.fillStyle = '#d8c89a'; g.beginPath(); g.moveTo(x + w * 0.7, y + h * 0.36); g.lineTo(x + w * 0.8, y + h * 0.36); g.lineTo(x + w * 0.8, y + h * 0.56); g.quadraticCurveTo(x + w * 0.75, y + h * 0.7, x + w * 0.7, y + h * 0.56); g.fill(); break;
      case 'au':
        g.fillStyle = '#1b2a6a'; g.fillRect(x, y, w, h); unionJack(g, x, y, w / 2, h / 2);
        star(g, x + w * 0.25, y + h * 0.75, h * 0.14, h * 0.06, -PI / 2, '#f2f0ea');
        star(g, x + w * 0.75, y + h * 0.83, h * 0.07, h * 0.03, -PI / 2, '#f2f0ea'); star(g, x + w * 0.63, y + h * 0.45, h * 0.07, h * 0.03, -PI / 2, '#f2f0ea');
        star(g, x + w * 0.75, y + h * 0.17, h * 0.07, h * 0.03, -PI / 2, '#f2f0ea'); star(g, x + w * 0.86, y + h * 0.4, h * 0.07, h * 0.03, -PI / 2, '#f2f0ea');
        break;
      case 'eg':
        g.fillStyle = '#1f6b3c'; g.fillRect(x, y, w, h);
        g.fillStyle = '#f2f0ea'; g.beginPath(); g.arc(x + w * 0.45, y + h / 2, h * 0.26, 0, TAU); g.fill();
        g.fillStyle = '#1f6b3c'; g.beginPath(); g.arc(x + w * 0.5, y + h / 2, h * 0.23, 0, TAU); g.fill();
        star(g, x + w * 0.58, y + h * 0.33, h * 0.05, h * 0.02, -PI / 2, '#f2f0ea'); star(g, x + w * 0.62, y + h * 0.5, h * 0.05, h * 0.02, -PI / 2, '#f2f0ea'); star(g, x + w * 0.58, y + h * 0.67, h * 0.05, h * 0.02, -PI / 2, '#f2f0ea');
        break;
      case 'hu': bands(g, x, y, w, h, ['#ce2939', '#ecebe4', '#3f704a'], false); break;
      case 'ro': bands(g, x, y, w, h, ['#1a3a86', '#f1c830', '#ce1126'], true); break;
      case 'bg': bands(g, x, y, w, h, ['#ecebe4', '#1f8a62', '#cc2a1a'], false); break;
      case 'red': g.fillStyle = '#a8201a'; g.fillRect(x, y, w, h); break;
      case 'white': g.fillStyle = '#e8e4d8'; g.fillRect(x, y, w, h); break;
      case 'dark': g.fillStyle = '#231818'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(80,40,36,0.25)'; g.fillRect(x, y + h * 0.1, w, h * 0.8); break;
      default: /* gen */
        g.fillStyle = '#3a4452'; g.fillRect(x, y, w, h); g.strokeStyle = '#8a95a0'; g.lineWidth = Math.max(0.6, h * 0.05); g.strokeRect(x + h * 0.08, y + h * 0.08, w - h * 0.16, h - h * 0.16);
    }
    g.restore();
  }
  LIB.flagFlat = function (g, code, x, y, w, h) { flagFlat(g, FLAGR[code] ? code : 'gen', x, y, w, h); };
  var FLAGC = {};
  function flagCanvas(code, w, h) {
    var s = bucket(), cw = Math.max(4, Math.round(w * s)), ch = Math.max(3, Math.round(h * s)), k = code + '|' + cw + 'x' + ch, c = FLAGC[k];
    if (c) { return c; }
    c = mkCanvas(cw, ch);
    flagFlat(c.getContext('2d'), code, 0, 0, cw, ch);
    FLAGC[k] = c;
    return c;
  }
  LIB.flag = function (g, x, y, w, code, o) {
    o = o || {};
    if (!(w > 1)) { return; }
    try {
      code = FLAGR[code] ? code : 'gen';
      var h = w * FLAGR[code], t = num(o.t, 0), wind = clamp(num(o.wind, 0.7), 0, 1), face = o.face === -1 ? -1 : 1;
      var L = o.light || null, pole = num(o.pole, 0);
      if (pole > 0) {
        LIB.shape(g, function (p) { rect(p, x - Math.max(1, w * 0.018), y - w * 0.02, Math.max(2, w * 0.036), pole + w * 0.02); ell(p, x, y - w * 0.035, w * 0.03, w * 0.03, 0); }, { col: '#5a4a32', light: L || DEFL(), depth: w * 0.02 });
      }
      var fc = flagCanvas(code, w, h), n = Math.max(6, Math.min(22, Math.round(w / 5)));
      var dark = L ? L.dark : '#06080e', k = L ? L.k : 0.5, hz = L ? L.haze : 0, hc = L ? L.hazeCol : '#26375a';
      var lx = L ? L.x * face : -0.5;
      var sw = fc.width / n;
      for (var i = 0; i < n; i++) {
        var f = i / n, f2 = (i + 1) / n;
        var ph = t * (2.2 + wind * 3) - f * 7;
        var amp = h * 0.1 * (0.35 + wind) * f;
        var droop = (1 - wind) * h * 0.85 * Math.pow(f, 1.3);
        var yy = y + Math.sin(ph) * amp + droop;
        var slope = Math.cos(ph);
        var shorten = 0.78 + 0.22 * wind;
        var xa = x + face * w * f * shorten, xb = x + face * w * f2 * shorten;
        var dx = Math.min(xa, xb), dw = Math.abs(xb - xa) + 0.6;
        g.save();
        if (face < 0) { g.translate(dx + dw, 0); g.scale(-1, 1); g.drawImage(fc, i * sw, 0, sw, fc.height, 0, yy, dw, h); g.restore(); g.save(); }
        else { g.drawImage(fc, i * sw, 0, sw, fc.height, dx, yy, dw, h); }
        var sh = clamp(0.5 - k * 0.45, 0.08, 0.6) + slope * lx * -0.16;
        g.fillStyle = rgba(dark, clamp(sh, 0, 0.8)); g.fillRect(dx, yy, dw, h);
        if (slope * lx < -0.3) { g.fillStyle = rgba(L ? L.key : '#ffffff', 0.12 * (-slope * lx)); g.fillRect(dx, yy, dw, h); }
        if (hz > 0) { g.fillStyle = rgba(hc, hz * 0.8); g.fillRect(dx, yy, dw, h); }
        g.restore();
      }
    } catch (err) { /* never break a scene */ }
  };
  LIB.banner = function (g, x, y, w, h, code, o) {
    o = o || {};
    try {
      code = FLAGR[code] ? code : 'gen';
      var L = o.light || DEFL(), t = num(o.t, 0), sway = Math.sin(t * 0.9) * w * 0.02;
      g.save();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w + sway, y + h); g.lineTo(x + w * 0.5 + sway, y + h + w * 0.18); g.lineTo(x + sway, y + h); g.closePath(); g.clip();
      if (o.vertical || code === 'dark' || code === 'red' || code === 'white' || code === 'gen') { flagFlat(g, code, x - 2, y, w + 4 + Math.abs(sway), h + w * 0.2); }
      else { g.translate(x + w, y); g.rotate(PI / 2); flagFlat(g, code, 0, 0, h + w * 0.2, w + Math.abs(sway)); g.setTransform(g.getTransform()); }
      g.restore();
      g.save();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w + sway, y + h); g.lineTo(x + w * 0.5 + sway, y + h + w * 0.18); g.lineTo(x + sway, y + h); g.closePath(); g.clip();
      var n = 5;
      for (var i = 0; i < n; i++) {
        var gx = x + w * i / n, gr = g.createLinearGradient(gx, 0, gx + w / n, 0);
        var lt = L.x > 0 ? 1 : 0;
        gr.addColorStop(0, rgba(L.dark, 0.1 + 0.25 * (1 - lt))); gr.addColorStop(0.5, rgba(L.key, 0.1 * L.k)); gr.addColorStop(1, rgba(L.dark, 0.1 + 0.25 * lt));
        g.fillStyle = gr; g.fillRect(gx, y, w / n + 1, h + w * 0.25);
      }
      g.fillStyle = rgba(L.dark, clamp(0.45 - L.k * 0.4, 0.05, 0.6)); g.fillRect(x - 2, y, w + 4, h + w * 0.25);
      if (L.haze > 0) { g.fillStyle = rgba(L.hazeCol, L.haze * 0.8); g.fillRect(x - 2, y, w + 4, h + w * 0.25); }
      g.restore();
      g.save(); g.fillStyle = tones('#6a5a3a', L).l; g.fillRect(x - w * 0.06, y - w * 0.03, w * 1.12, w * 0.05); g.restore();
    } catch (err) { /* never break a scene */ }
  };

  /* =============================================================== EFFECTS === */
  /* flame tongues, animated on twos */
  LIB.fire = function (g, x, y, w, h, o) {
    o = o || {};
    if (!(w > 0) || !(h > 0)) { return; }
    var t = num(o.t, 0), seed = num(o.seed, 1), it = clamp(num(o.i, 1), 0, 1.5), f = Math.floor(t * 12);
    g.save();
    if (o.glow !== false) { glow(g, x, y - h * 0.3, Math.max(w, h) * 1.5, '#ff8a3d', 0.22 * it); }
    g.globalCompositeOperation = 'lighter';
    var n = Math.max(3, Math.round(w / Math.max(4, h * 0.22)) + 2);
    var layers = [['#b8321a', 1.0, 0.85], ['#ff7a2a', 0.78, 0.8], ['#ffc85a', 0.52, 0.75], ['#fff2c8', 0.26, 0.9]];
    for (var L2 = 0; L2 < layers.length; L2++) {
      var col = layers[L2][0], sc = layers[L2][1];
      g.fillStyle = rgba(col, layers[L2][2] * Math.min(1, it));
      g.beginPath();
      for (var i = 0; i < n; i++) {
        var r1 = rnd(seed + i, f), r2 = rnd(seed + i * 3, f + 7);
        var bx = x + (i / (n - 1) - 0.5) * w * 0.9 * sc + (r1 - 0.5) * w * 0.08;
        var th = h * sc * (0.45 + 0.55 * rnd(seed + i * 7, Math.floor(f / 2))) * (0.7 + 0.3 * it) * (1 - Math.abs(i / (n - 1) - 0.5) * 0.9);
        var bw = w / n * 1.25 * sc + 1;
        var lean = (r2 - 0.5) * bw * 1.6;
        g.moveTo(bx - bw, y);
        g.quadraticCurveTo(bx - bw * 0.7, y - th * 0.55, bx + lean, y - th);
        g.quadraticCurveTo(bx + bw * 0.7, y - th * 0.5, bx + bw, y);
        g.closePath();
      }
      g.fill();
    }
    g.restore();
  };
  LIB.embers = function (g, x, y, w, h, o) {
    o = o || {};
    var t = num(o.t, 0), n = num(o.n, 24), seed = num(o.seed, 5);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < n; i++) {
      var sp = 0.25 + rnd(seed, i) * 0.5, ph = (t * sp + rnd(seed, i + 99)) % 1;
      var ex = x + (rnd(seed, i + 7) - 0.5) * w + Math.sin(t * 2 + i) * w * 0.08 * ph + num(o.wind, 0) * ph * h * 0.4;
      var ey = y - ph * h;
      var a = (1 - ph) * (0.5 + 0.5 * rnd(seed, i + Math.floor(t * 12)));
      g.fillStyle = rgba(o.col || '#ffb347', a);
      var s = 1 + rnd(seed, i + 3) * 1.6;
      g.fillRect(ex, ey, s, s);
    }
    g.restore();
  };
  /* billowing smoke column */
  LIB.smoke = function (g, x, y, w, h, o) {
    o = o || {};
    var t = num(o.t, 0), seed = num(o.seed, 3), n = num(o.n, 9), a = num(o.a, 0.6), wind = num(o.wind, 0.3);
    var col = o.col || '#2a2624', lit = o.lit || null, spread = num(o.spread, 2.2);
    g.save();
    for (var i = 0; i < n; i++) {
      var sp = 0.07 + rnd(seed, i) * 0.05, ph = (t * sp + rnd(seed, i + 50)) % 1;
      var r = w * 0.5 * (0.6 + ph * spread) * (0.8 + rnd(seed, i + 3) * 0.4);
      var px = x + wind * ph * h * 0.7 + Math.sin(ph * 5 + i) * w * 0.15;
      var py = y - ph * h;
      var al = a * Math.sin(Math.min(1, ph * 1.3) * PI) * 0.9;
      blob(g, col, px, py, r * 1.15, r, al, 0.35);
      if (lit) { blob(g, lit, px - r * 0.2, py + r * 0.35, r * 0.7, r * 0.45, al * 0.35, 0.2); }
    }
    g.restore();
  };
  LIB.searchlight = function (g, x, y, ang, len, o) {
    o = o || {};
    var col = o.col || '#dfe8f0', a = num(o.a, 0.28), w1 = num(o.w, len * 0.12), w0 = num(o.w0, 3);
    var r = ang * D2R, dx = Math.sin(r), dy = -Math.cos(r), nx = -dy, ny = dx;
    g.save();
    g.globalCompositeOperation = 'lighter';
    var gr = g.createLinearGradient(x, y, x + dx * len, y + dy * len);
    gr.addColorStop(0, rgba(col, a)); gr.addColorStop(0.6, rgba(col, a * 0.45)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x + nx * w0, y + ny * w0); g.lineTo(x + dx * len + nx * w1, y + dy * len + ny * w1);
    g.lineTo(x + dx * len - nx * w1, y + dy * len - ny * w1); g.lineTo(x - nx * w0, y - ny * w0);
    g.closePath(); g.fill();
    g.fillStyle = gr; g.globalAlpha = 0.6;
    g.beginPath();
    g.moveTo(x + nx * w0 * 0.4, y + ny * w0 * 0.4); g.lineTo(x + dx * len * 0.8 + nx * w1 * 0.3, y + dy * len * 0.8 + ny * w1 * 0.3);
    g.lineTo(x + dx * len * 0.8 - nx * w1 * 0.3, y + dy * len * 0.8 - ny * w1 * 0.3); g.lineTo(x - nx * w0 * 0.4, y - ny * w0 * 0.4);
    g.closePath(); g.fill();
    g.restore();
    glow(g, x, y, w0 * 6 + 8, col, a * 1.6);
  };
  LIB.flak = function (g, x, y, r, o) {
    o = o || {};
    var age = clamp(num(o.age, 0.5), 0, 1), seed = num(o.seed, 1);
    if (age < 0.18) { var f = 1 - age / 0.18; glow(g, x, y, r * 2.4, '#ffd08a', 0.9 * f); g.save(); g.globalCompositeOperation = 'lighter'; blob(g, '#fff2c8', x, y, r * 0.6 * (1 + age * 3), r * 0.6 * (1 + age * 3), f, 0.5); g.restore(); }
    var rr = r * (0.5 + age * 0.9), al = (age < 0.15 ? age / 0.15 : 1 - (age - 0.15) / 0.85) * 0.85;
    g.save();
    for (var i = 0; i < 4; i++) { blob(g, '#1a1716', x + (rnd(seed, i) - 0.5) * r * 0.8, y + (rnd(seed, i + 5) - 0.5) * r * 0.6 + age * r * 0.3, rr * (0.7 + rnd(seed, i + 9) * 0.4), rr * 0.8, al * 0.7, 0.45); }
    g.restore();
  };
  LIB.tracers = function (g, x0, y0, x1, y1, o) {
    o = o || {};
    var t = num(o.t, 0), n = num(o.n, 5), sp = num(o.speed, 1.6), col = o.col || '#ffcf6a';
    var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, seg = Math.min(0.12, 26 / l);
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      var ph = (t * sp + i / n) % 1, a = ph, b = Math.min(1, ph + seg);
      g.strokeStyle = rgba(col, 0.9); g.lineWidth = num(o.w, 2);
      g.beginPath(); g.moveTo(x0 + dx * a, y0 + dy * a); g.lineTo(x0 + dx * b, y0 + dy * b); g.stroke();
      g.strokeStyle = rgba(col, 0.25); g.lineWidth = num(o.w, 2) * 3;
      g.beginPath(); g.moveTo(x0 + dx * a, y0 + dy * a); g.lineTo(x0 + dx * b, y0 + dy * b); g.stroke();
    }
    g.restore();
  };
  LIB.muzzle = function (g, x, y, s, o) {
    o = o || {};
    var a = num(o.ang, 0) * D2R, col = o.col || '#ffd27a', f = 0.7 + 0.3 * hash(Math.floor(num(o.t, 0) * 12) + 3);
    glow(g, x, y, s * 2.4, col, 0.45);
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(x, y); g.rotate(a);
    g.fillStyle = rgba('#fff4d8', 0.95);
    g.beginPath(); g.moveTo(0, -s * 0.18); g.lineTo(s * 1.4 * f, 0); g.lineTo(0, s * 0.18); g.lineTo(s * 0.3, s * 0.55 * f); g.lineTo(-s * 0.1, 0); g.lineTo(s * 0.3, -s * 0.55 * f); g.closePath(); g.fill();
    g.restore();
  };
  LIB.explosion = function (g, x, y, r, o) {
    o = o || {};
    var age = clamp(num(o.age, 0.3), 0, 1), seed = num(o.seed, 2);
    if (age < 0.25) { var f = 1 - age / 0.25; glow(g, x, y, r * 3.2, '#ffe0a0', 0.9 * f); }
    g.save();
    var fb = age < 0.5 ? 1 - age / 0.5 : 0;
    if (fb > 0) {
      g.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 7; i++) { var ang = rnd(seed, i) * TAU, d = r * 0.5 * rnd(seed, i + 3) * (0.4 + age * 1.8); blob(g, i % 2 ? '#ff8a3d' : '#ffc85a', x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.7 - age * r * 0.6, r * (0.45 + age), r * (0.4 + age * 0.9), fb, 0.3); }
      g.globalCompositeOperation = 'source-over';
    }
    var sm = age > 0.12 ? Math.min(1, (age - 0.12) * 3) * (1 - Math.max(0, age - 0.7) / 0.3) : 0;
    for (var k = 0; k < 8; k++) { var a2 = rnd(seed, k + 20) * TAU, d2 = r * (0.3 + age * 1.3) * rnd(seed, k + 30); blob(g, '#221c1a', x + Math.cos(a2) * d2, y + Math.sin(a2) * d2 * 0.6 - age * r * 1.1, r * (0.5 + age * 1.1), r * (0.45 + age), sm * 0.75, 0.4); }
    /* dark debris (stone, earth) */
    if (age < 0.7) {
      g.fillStyle = '#141110';
      for (var j = 0; j < 12; j++) { var a3 = -PI * rnd(seed, j + 40), v = r * (1 + rnd(seed, j + 50) * 2.2), px = x + Math.cos(a3) * v * age * 1.6, py = y + Math.sin(a3) * v * age * 1.6 + age * age * r * 2.2; var s2 = 1 + rnd(seed, j + 60) * r * 0.06; g.fillRect(px, py, s2, s2); }
    }
    g.restore();
  };
  function rectOf(o) { return o.rect || [-130, -60, 1540, 664]; }
  LIB.rain = function (g, o) {
    o = o || {};
    var R = rectOf(o), t = num(o.t, 0), n = num(o.n, 180), ang = num(o.ang, 12) * D2R, len = num(o.len, 26), seed = num(o.seed, 9);
    var dx = Math.sin(ang) * len, dy = Math.cos(ang) * len, sp = num(o.speed, 1.6);
    g.save();
    g.strokeStyle = rgba(o.col || '#b8c8d8', num(o.a, 0.35)); g.lineWidth = num(o.w, 1);
    g.beginPath();
    for (var i = 0; i < n; i++) {
      var ph = (t * sp * (0.8 + rnd(seed, i) * 0.4) + rnd(seed, i + 300)) % 1;
      var px = R[0] + rnd(seed, i + 600) * R[2] + ph * Math.tan(ang) * R[3], py = R[1] + ph * (R[3] + len) - len;
      px = R[0] + ((px - R[0]) % R[2] + R[2]) % R[2];
      g.moveTo(px, py); g.lineTo(px + dx, py + dy);
    }
    g.stroke();
    g.restore();
  };
  LIB.snow = function (g, o) {
    o = o || {};
    var R = rectOf(o), t = num(o.t, 0), n = num(o.n, 160), sz = num(o.size, 2.2), seed = num(o.seed, 4), wind = num(o.wind, 0.3);
    g.save();
    g.fillStyle = rgba(o.col || '#eef3f7', num(o.a, 0.8));
    g.beginPath();
    for (var i = 0; i < n; i++) {
      var dp = 0.4 + rnd(seed, i) * 0.6, sp = 0.05 + dp * 0.07;
      var ph = (t * sp + rnd(seed, i + 200)) % 1;
      var px = R[0] + ((rnd(seed, i + 400) * R[2] + wind * ph * 260 + Math.sin(t * 0.9 + i) * 10 * dp) % R[2] + R[2]) % R[2];
      var py = R[1] + ph * R[3];
      var s = sz * dp;
      g.moveTo(px + s, py); g.arc(px, py, s, 0, TAU);
    }
    g.fill();
    g.restore();
  };
  LIB.fog = function (g, y, h, o) {
    o = o || {};
    var t = num(o.t, 0), col = o.col || '#8a9aa8', a = num(o.a, 0.35), seed = num(o.seed, 6), n = num(o.n, 9);
    g.save();
    for (var i = 0; i < n; i++) {
      var sp = 6 + rnd(seed, i) * 10, xx = ((rnd(seed, i + 9) * 1700 + t * sp) % 1700) - 210;
      blob(g, col, xx, y + (rnd(seed, i + 3) - 0.5) * h * 0.6, 260 + rnd(seed, i + 5) * 240, h * (0.5 + rnd(seed, i + 7) * 0.4), a, 0.2);
    }
    g.restore();
  };
  LIB.godrays = function (g, x, y, o) {
    o = o || {};
    var ang = num(o.ang, 90) * D2R, spread = num(o.spread, 30) * D2R, n = num(o.n, 6), len = num(o.len, 600), col = o.col || '#ffe2a8', a = num(o.a, 0.12), t = num(o.t, 0), sw = num(o.w, 0.06);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < n; i++) {
      var aa = ang + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0) + Math.sin(t * 0.3 + i * 1.7) * 0.01;
      var wv = sw * (0.6 + hash(i * 17 + 3) * 0.8), al = a * (0.5 + 0.5 * Math.sin(t * 0.5 + i * 2.1) * 0.5 + 0.5 * hash(i * 5));
      var ex = x + Math.cos(aa) * len, ey = y + Math.sin(aa) * len;
      var gr = g.createLinearGradient(x, y, ex, ey);
      gr.addColorStop(0, rgba(col, al)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + Math.cos(aa - wv) * len, y + Math.sin(aa - wv) * len);
      g.lineTo(x + Math.cos(aa + wv) * len, y + Math.sin(aa + wv) * len);
      g.closePath(); g.fill();
    }
    g.restore();
  };
  LIB.dust = function (g, x, y, w, h, o) {
    o = o || {};
    var t = num(o.t, 0), n = num(o.n, 40), seed = num(o.seed, 8), col = o.col || '#ffe2a8', a = num(o.a, 0.5);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < n; i++) {
      var px = x + ((rnd(seed, i) * w + Math.sin(t * 0.3 + i) * 12 + t * 3) % w), py = y + ((rnd(seed, i + 50) * h - t * (2 + rnd(seed, i + 9) * 4)) % h + h) % h;
      g.fillStyle = rgba(col, a * (0.3 + 0.7 * rnd(seed, i + 70)) * (0.6 + 0.4 * Math.sin(t * 2 + i)));
      var s = 0.8 + rnd(seed, i + 30) * 1.4;
      g.fillRect(px, py, s, s);
    }
    g.restore();
  };

  /* =============================================================== SETTING === */
  LIB.sky = function (g, pal, o) {
    o = o || {}; pal = pal || MOODS.night;
    var st = o.stops || pal.sky, hy = num(o.hy, 340), y0 = num(o.y0, -80);
    g.save();
    var gr = g.createLinearGradient(0, y0, 0, hy);
    for (var i = 0; i < st.length; i++) { gr.addColorStop(i / (st.length - 1), st[i]); }
    g.fillStyle = gr; g.fillRect(-140, y0, 1560, hy - y0 + 2);
    g.fillStyle = st[st.length - 1]; g.fillRect(-140, hy, 1560, 700 - hy);
    g.restore();
  };
  LIB.stars = function (g, o) {
    o = o || {};
    var n = num(o.n, 90), seed = num(o.seed, 12), y1 = num(o.y1, 300), a = num(o.a, 0.8), t = num(o.t, 0);
    g.save();
    for (var i = 0; i < n; i++) {
      var sx = -120 + rnd(seed, i) * 1520, sy = -50 + Math.pow(rnd(seed, i + 500), 1.4) * (y1 + 50);
      var tw = 0.55 + 0.45 * Math.sin(t * (1 + rnd(seed, i + 9) * 2) + i);
      var s = rnd(seed, i + 77) < 0.08 ? 1.8 : 1;
      g.fillStyle = rgba('#e8eef8', a * tw * (0.35 + 0.65 * rnd(seed, i + 33)));
      g.fillRect(sx, sy, s, s);
    }
    g.restore();
  };
  LIB.moon = function (g, x, y, r, o) {
    o = o || {};
    var col = o.col || '#f2ead2', halo = num(o.halo, 0.6);
    glow(g, x, y, r * 7, mix(col, '#8fb8d8', 0.4), 0.22 * halo);
    glow(g, x, y, r * 2.6, col, 0.3 * halo);
    g.save();
    g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = rgba('#b8b2a0', 0.35);
    g.beginPath(); g.arc(x - r * 0.3, y - r * 0.2, r * 0.22, 0, TAU); g.arc(x + r * 0.25, y + r * 0.3, r * 0.16, 0, TAU); g.arc(x + r * 0.35, y - r * 0.35, r * 0.1, 0, TAU); g.fill();
    if (num(o.phase, 0) > 0) { g.fillStyle = o.shadowCol || '#0b1020'; g.beginPath(); g.arc(x + r * (2 - o.phase * 2.6), y - r * 0.1, r * 1.05, 0, TAU); g.fill(); }
    g.restore();
  };
  LIB.clouds = function (g, o) {
    o = o || {};
    var y = num(o.y, 140), h = num(o.h, 90), n = num(o.n, 7), t = num(o.t, 0), seed = num(o.seed, 21), a = num(o.a, 0.85);
    var col = o.col || '#1a2436', lit = o.lit || (o.light ? o.light.key : '#8fb8d8'), L = o.light || null;
    var lx = L ? L.x : -0.5, ly = L ? L.y : -0.6;
    g.save();
    for (var i = 0; i < n; i++) {
      var cx = ((rnd(seed, i) * 1800 + t * (3 + rnd(seed, i + 2) * 4)) % 1800) - 260, cy = y + (rnd(seed, i + 4) - 0.5) * h;
      var cw = 150 + rnd(seed, i + 6) * 260, chh = h * (0.35 + rnd(seed, i + 8) * 0.35);
      for (var k = 0; k < 5; k++) {
        var bx = cx + (k - 2) * cw * 0.2 + (rnd(seed, i * 9 + k) - 0.5) * cw * 0.1, by = cy - Math.sin((k + 0.5) / 5 * PI) * chh * 0.45;
        var br = cw * (0.18 + rnd(seed, i * 7 + k) * 0.1);
        blob(g, lit, bx + lx * br * 0.25, by + ly * br * 0.25, br * 1.05, br * 0.72, a * 0.35, 0.55);
        blob(g, col, bx, by, br, br * 0.7, a, 0.6);
      }
    }
    g.restore();
  };
  LIB.ground = function (g, y, pal, o) {
    o = o || {}; pal = pal || MOODS.night;
    var c = o.col || pal.ground;
    g.save();
    var gr = g.createLinearGradient(0, y, 0, 620);
    gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]);
    g.fillStyle = gr; g.fillRect(-140, y, 1560, 620 - y);
    g.restore();
  };
  LIB.ridge = function (g, y, amp, o) {
    o = o || {};
    var seed = num(o.seed, 31), rough = clamp(num(o.rough, 0.4), 0, 1), x0 = num(o.x0, -140), x1 = num(o.x1, 1420);
    var L = o.light || DEFL(), col = o.col || '#1c2230', step = num(o.step, 24);
    var pts = [], i = 0;
    for (var x = x0; x <= x1 + step; x += step, i++) {
      var v = Math.sin(x * 0.004 + seed) * 0.5 + Math.sin(x * 0.011 + seed * 2.1) * 0.3 + (rnd(seed, i) - 0.5) * rough * 0.9;
      pts.push(x, y - amp * (0.5 + v * 0.6));
    }
    var T = tones(col, L);
    g.save();
    g.beginPath(); g.moveTo(x0, 700);
    for (var k = 0; k < pts.length; k += 2) { g.lineTo(pts[k], pts[k + 1]); }
    g.lineTo(x1 + step, 700); g.closePath();
    g.fillStyle = T.s; g.fill();
    /* lit slopes facing the key light + rim on crests */
    g.fillStyle = T.l; g.strokeStyle = T.r; g.lineWidth = num(o.rimW, 1.4);
    for (var j = 2; j < pts.length; j += 2) {
      var dx = pts[j] - pts[j - 2], dy = pts[j + 1] - pts[j - 1];
      var nx = dy, ny = -dx, nl = Math.sqrt(nx * nx + ny * ny) || 1;
      var facing = (nx / nl) * L.x + (ny / nl) * L.y;
      if (facing > 0.05) {
        g.globalAlpha = clamp(facing * 0.9, 0, 0.8);
        g.beginPath(); g.moveTo(pts[j - 2], pts[j - 1]); g.lineTo(pts[j], pts[j + 1]); g.lineTo(pts[j] - L.x * amp * 0.25, pts[j + 1] - L.y * amp * 0.25 + amp * 0.3); g.lineTo(pts[j - 2] - L.x * amp * 0.25, pts[j - 1] - L.y * amp * 0.25 + amp * 0.3); g.closePath(); g.fill();
        g.globalAlpha = clamp(facing, 0, 1);
        g.beginPath(); g.moveTo(pts[j - 2], pts[j - 1]); g.lineTo(pts[j], pts[j + 1]); g.stroke();
      }
    }
    if (o.snow) { g.globalAlpha = 0.85; g.fillStyle = '#dfe7ee'; for (var q = 2; q < pts.length; q += 2) { if (pts[q + 1] < y - amp * 0.55) { g.beginPath(); g.moveTo(pts[q - 2], pts[q - 1]); g.lineTo(pts[q], pts[q + 1]); g.lineTo(pts[q], pts[q + 1] + amp * 0.1); g.lineTo(pts[q - 2], pts[q - 1] + amp * 0.1); g.fill(); } } }
    g.restore();
    return pts;
  };
  LIB.building = function (g, x, y, w, h, o) {
    o = o || {};
    try {
      var L = o.light || DEFL(), seed = num(o.seed, 5), style = o.style || 'deco', col = o.col || '#2a2e38', win = clamp(num(o.win, 0.2), 0, 1);
      var x0 = x - w / 2;
      LIB.shape(g, function (p) {
        if (style === 'deco' || style === 'tower') {
          var st = style === 'tower' ? 4 : 2;
          p.moveTo(x0, y); p.lineTo(x0, y - h * 0.72);
          for (var i = 1; i <= st; i++) { var ins = w * 0.12 * i, yy = y - h * (0.72 + 0.28 * i / st); p.lineTo(x0 + ins - w * 0.12, y - h * (0.72 + 0.28 * (i - 1) / st)); p.lineTo(x0 + ins, y - h * (0.72 + 0.28 * (i - 1) / st)); p.lineTo(x0 + ins, yy); }
          p.lineTo(x0 + w - w * 0.12 * st, y - h); 
          for (var j = st; j >= 1; j--) { var ins2 = w * 0.12 * j; p.lineTo(x0 + w - ins2, y - h * (0.72 + 0.28 * (j - 1) / st)); p.lineTo(x0 + w - ins2 + w * 0.12, y - h * (0.72 + 0.28 * (j - 1) / st)); }
          p.lineTo(x0 + w, y - h * 0.72); p.lineTo(x0 + w, y); p.closePath();
          if (style === 'tower') { rect(p, x - w * 0.02, y - h * 1.18, w * 0.04, h * 0.2); }
        } else if (style === 'house') {
          poly(p, [x0, y, x0, y - h * 0.62, x, y - h, x0 + w, y - h * 0.62, x0 + w, y]);
          rect(p, x0 + w * 0.7, y - h * 0.98, w * 0.1, h * 0.25);
        } else if (style === 'church') {
          poly(p, [x0, y, x0, y - h * 0.5, x0 + w * 0.35, y - h * 0.62, x0 + w * 0.35, y - h * 0.8, x0 + w * 0.45, y - h, x0 + w * 0.55, y - h * 0.8, x0 + w * 0.55, y - h * 0.62, x0 + w, y - h * 0.5, x0 + w, y]);
        } else if (style === 'ruin') {
          var pts = [x0, y], n = 7;
          for (var k = 0; k <= n; k++) { pts.push(x0 + w * k / n, y - h * (0.35 + rnd(seed, k) * 0.65)); }
          pts.push(x0 + w, y); poly(p, pts);
        } else { rect(p, x0, y - h, w, h); rect(p, x0 + w * 0.1, y - h - h * 0.05, w * 0.8, h * 0.05); }
      }, { col: col, light: L, depth: w * 0.18 });
      if (win > 0 || style === 'ruin') {
        g.save();
        var cols = Math.max(2, Math.round(w / 16)), rows = Math.max(2, Math.round(h * 0.7 / 22)), cw = w * 0.8 / cols, rh = h * 0.62 / rows;
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) {
            var lit = rnd(seed, r * 37 + c) < win;
            var wx = x0 + w * 0.1 + c * cw + cw * 0.25, wy = y - h * 0.08 - (r + 1) * rh + rh * 0.3;
            if (style === 'ruin') { g.fillStyle = rnd(seed, r * 11 + c) < 0.5 ? rgba(L.pal ? L.pal.sky[1] : '#1b2a44', 0.9) : rgba('#000000', 0.35); g.fillRect(wx, wy, cw * 0.5, rh * 0.55); continue; }
            g.fillStyle = lit ? rgba('#ffcf7a', 0.85) : rgba('#000000', 0.28);
            g.fillRect(wx, wy, cw * 0.5, rh * 0.5);
          }
        }
        g.restore();
      }
    } catch (err) { /* never break a scene */ }
  };
  LIB.tree = function (g, x, y, h, o) {
    o = o || {};
    try {
      var L = o.light || DEFL(), kind = o.kind || 'pine', seed = num(o.seed, 3), sway = Math.sin(num(o.t, 0) * 1.3 + seed) * h * 0.012;
      var col = o.col || (kind === 'palm' ? '#24301c' : (kind === 'bare' ? '#2a2420' : '#1c2a1e'));
      LIB.shape(g, function (p) {
        if (kind === 'pine') {
          rect(p, x - h * 0.03, y - h * 0.25, h * 0.06, h * 0.25);
          for (var i = 0; i < 4; i++) { var yy = y - h * (0.18 + i * 0.2), ww = h * (0.34 - i * 0.07); poly(p, [x - ww, yy, x + sway * (i + 1) * 0.5, yy - h * 0.34, x + ww, yy]); }
        } else if (kind === 'palm') {
          p.moveTo(x - h * 0.03, y); p.quadraticCurveTo(x + h * 0.12, y - h * 0.5, x + h * 0.08 + sway, y - h); p.lineTo(x + h * 0.11 + sway, y - h); p.quadraticCurveTo(x + h * 0.15, y - h * 0.5, x + h * 0.03, y); p.closePath();
          for (var f = 0; f < 7; f++) { var a = -PI + f * PI / 6 + Math.sin(num(o.t, 0) + f) * 0.05, tx = x + h * 0.1 + sway, ty = y - h; p.moveTo(tx, ty); p.quadraticCurveTo(tx + Math.cos(a) * h * 0.25, ty + Math.sin(a) * h * 0.25 - h * 0.08, tx + Math.cos(a) * h * 0.42, ty + Math.sin(a) * h * 0.3 + h * 0.08); p.quadraticCurveTo(tx + Math.cos(a) * h * 0.2, ty + Math.sin(a) * h * 0.18, tx, ty + h * 0.02); }
        } else if (kind === 'bare') {
          limb(p, x, y, h * 0.035, x + sway, y - h * 0.7, h * 0.012);
          for (var b = 0; b < 6; b++) { var by = y - h * (0.35 + b * 0.09), bl = h * (0.3 - b * 0.03), sg = b % 2 ? 1 : -1; limb(p, x, by, h * 0.012, x + sg * bl * 0.8 + sway, by - bl * 0.6, h * 0.004); }
        } else {
          rect(p, x - h * 0.04, y - h * 0.4, h * 0.08, h * 0.4);
          for (var k = 0; k < 6; k++) { var ka = k / 6 * TAU; ell(p, x + Math.cos(ka) * h * 0.18 + sway, y - h * 0.62 + Math.sin(ka) * h * 0.14, h * (0.2 + rnd(seed, k) * 0.08), h * 0.17, 0); }
        }
      }, { col: col, light: L, depth: h * 0.08 });
      if (o.snow && kind === 'pine') { g.save(); g.fillStyle = rgba('#e8eef3', 0.85); for (var s = 0; s < 4; s++) { var sy = y - h * (0.18 + s * 0.2) - h * 0.2, sw = h * (0.2 - s * 0.04); g.beginPath(); g.moveTo(x - sw, sy + h * 0.12); g.lineTo(x, sy - h * 0.12); g.lineTo(x + sw * 0.4, sy); g.closePath(); g.fill(); } g.restore(); }
    } catch (err) { /* never break a scene */ }
  };
  LIB.wire = function (g, x0, x1, y, o) {
    o = o || {};
    var L = o.light || DEFL(), h = num(o.h, 60), n = Math.max(2, Math.round(Math.abs(x1 - x0) / (h * 1.4)));
    var T = tones('#3a3430', L);
    g.save();
    for (var i = 0; i <= n; i++) { var px = x0 + (x1 - x0) * i / n; g.fillStyle = T.s; g.fillRect(px - h * 0.035, y - h, h * 0.07, h); g.fillStyle = T.r; g.fillRect(px - h * 0.035 - L.x * 1.2, y - h, 1.2, h); }
    g.strokeStyle = rgba(mix(T.s, L.key, 0.35), 0.9); g.lineWidth = Math.max(0.6, h * 0.012);
    for (var k = 0; k < 4; k++) {
      var yy = y - h * (0.2 + k * 0.24);
      g.beginPath(); g.moveTo(x0, yy);
      for (var j = 0; j <= n; j++) { var px2 = x0 + (x1 - x0) * j / n; g.quadraticCurveTo(px2 - (x1 - x0) / n / 2, yy + h * 0.05, px2, yy); }
      g.stroke();
      for (var b = 0; b < n * 6; b++) { var bx = x0 + (x1 - x0) * (b + 0.5) / (n * 6); g.beginPath(); g.moveTo(bx - 2, yy - 2); g.lineTo(bx + 2, yy + 2); g.moveTo(bx + 2, yy - 2); g.lineTo(bx - 2, yy + 2); g.stroke(); }
    }
    g.restore();
  };
  LIB.rubble = function (g, x, y, w, h, o) {
    o = o || {};
    var L = o.light || DEFL(), seed = num(o.seed, 13);
    LIB.shape(g, function (p) {
      var pts = [x - w / 2, y], n = 9;
      for (var i = 0; i <= n; i++) { var f = i / n; pts.push(x - w / 2 + w * f, y - h * Math.sin(f * PI) * (0.5 + rnd(seed, i) * 0.6)); }
      pts.push(x + w / 2, y); poly(p, pts);
      for (var k = 0; k < 4; k++) { var bx = x + (rnd(seed, k + 20) - 0.5) * w * 0.8, by = y - h * (0.3 + rnd(seed, k + 30) * 0.5); poly(p, [bx, by, bx + w * 0.08, by - h * 0.3, bx + w * 0.1, by - h * 0.26, bx + w * 0.03, by + h * 0.05]); }
    }, { col: o.col || '#3a3430', light: L, depth: h * 0.2 });
  };

  LIB.ready = true;
})();
