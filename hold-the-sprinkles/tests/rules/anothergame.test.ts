// Another game put on screen (a new shift, a save loaded, a Second Helping: src/app/game.ts setSim) starts as on a
// page just opened: nothing the last one set off is seen or heard in it (job M7-18). The real game runs here on a
// stub page (stubpage.ts), with nothing drawn. A shift is left with all it can have under way, and then the same
// game is put on screen there and on a page just opened: the two must show, sound and keep the same. What a page
// does keep of the game before is listed (KEPT), with why it neither shows nor sounds in the next one; so what a
// part keeps from frame to frame from now on is let go of there too, or added to that list.

import { beforeAll, describe, expect, it } from 'vitest';
import { ENGINE_IDLE_AFTER, dripGain, engineLevel, zipLevel } from '../../src/audio/sfx.ts';
import { TOOL_BRUSH, TOOL_FAN, TOOL_RIDE, TOOL_VAC } from '../../src/content/tools.ts';
import { PLATES } from '../../src/content/plates.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { cellPieces, pieceColours } from '../../src/render/worldtex.ts';
import { cellAt, ringAt, surfDist, tileAt, tileCenterU, tileCenterV } from '../../src/sim/geom.ts';
import { BTN_FORK, BTN_GUST, BTN_POUR, BTN_USE, SRC_ANTS, SRC_BOTS, SRC_BRUSH, SRC_FLIES, applyCommand, blockOfTile, neutralInput, syncBots, type InputFrame, type Sim, type SimEvent } from '../../src/sim/index.ts';
import { aimAtNearest, goodSpot, newSim, own, run } from './helpers.ts';
import { StubElement, openGame, openStubPage, type Loop, type OpenGame } from './stubpage.ts';

const FRAME = 1 / 60;
/** Out over the first zone from the Pass, looking at the glaze two metres on. */
const AHEAD: Partial<InputFrame> = { yaw: 0.3, aimYaw: 0.3, aimPitch: -0.7 };

/** Play on for `secs`, with this input on every tick. */
function hold(g: OpenGame, secs: number, inp: Partial<InputFrame> = {}): void {
  g.game.autopilot = (out) => void Object.assign(out, neutralInput(), AHEAD, inp);
  for (let n = Math.round(secs / FRAME); n > 0; n--) g.game.frame(FRAME);
  g.game.autopilot = null;
}

/** Events of the rules, handed to the view, the sound and the display with the next tick's. */
function say(g: OpenGame, ...events: SimEvent[]): void {
  g.game.sim.ev.push(...events);
}

/** A shift with every tool and all of the crew, its colony, fan post and swarm flag `from` metres from the Pass, a busbot sweeping there. */
function crewed(from: number): Sim {
  const sim = newSim();
  own(sim, { 'paper.cert': 1, 'brush.unlock': 1, 'scraper.unlock': 1, 'vac.unlock': 1, 'ride.unlock': 1, 'fan.unlock': 1, 'fork.unlock': 1, 'crew.ants': 1, 'crew.colonies': 1, 'crew.bots': 1, 'crew.fleet': 2, 'crew.planner': 1, 'crew.flies': 1, 'crew.flag': 1, 'crew.posts': 1, 'carry.apron': 4 });
  syncBots(sim);
  for (const kind of ['colony', 'post', 'flag'] as const) {
    const at = goodSpot(sim, kind, from);
    expect(applyCommand(sim, { t: 'place', kind, u: at.u, v: at.v }), kind).toBe(true);
    if (kind === 'colony') expect(applyCommand(sim, { t: 'assign', bot: 0, block: blockOfTile(tileAt(at.u, at.v)) })).toBe(true);
  }
  return sim;
}

/** Play the shift on `g` to where it is left, with all it can have under way: the tools' and the crew's work, the big moments, the notes and the cards. */
function busyShift(g: OpenGame): void {
  const { s } = g.game.sim;
  for (let tool = 0; tool <= TOOL_VAC; tool++) {
    g.controls.queue({ t: 'tool', tool });
    hold(g, 0.8, { buttons: BTN_USE, mf: 1 });
    hold(g, 0.2, { buttons: BTN_FORK, mf: 0.5 });
  }
  g.controls.queue({ t: 'tool', tool: TOOL_FAN });
  hold(g, 0.2, { buttons: BTN_USE });
  g.controls.queue({ t: 'tool', tool: TOOL_RIDE });
  s.pouchN = Math.floor(0.9 * g.game.sim.d.pouchCap);
  s.debt = 1e6;
  hold(g, 0.6, { mf: 1, ms: 1 });
  const tile = tileAt(s.p.u, s.p.v);
  const pluck: SimEvent = { t: 'pluck', cell: cellAt(s.p.u, s.p.v), slot: 0, u: s.p.u, v: s.p.v, zone: 1, variant: 0, index: 0, toPouch: true };
  for (let k = 0; k < 6; k++) say(g, { t: 'tileDone', tile, src: SRC_BRUSH, n: 0, bonus: 0 });
  for (let k = 0; k < 20; k++) say(g, { t: 'pop', cell: pluck.cell, chain: 0, n: 1 });
  say(
    g,
    pluck,
    pluck,
    { t: 'zoneDone', zone: 1, bonus: 100_000 },
    { t: 'zoneDone', zone: 2, bonus: 100_000 },
    // (the wave over the zone underfoot rolls; the one over a zone that is not in sight waits)
    { t: 'cert', zone: 1, credit: false, mc: 0 },
    { t: 'cert', zone: 2, credit: false, mc: 0 },
    { t: 'milestone', index: 3, stars: 2 },
    { t: 'stars', from: 0, n: 2 },
    { t: 'find', find: 3, stars: 1, mc: 200_000 },
    { t: 'achievement', index: 1 },
    { t: 'achievement', index: 2 },
    { t: 'buy', item: 'brush.unlock', level: 1, mc: 0 },
    { t: 'botDone', bot: 0, block: 0 },
    { t: 'edge' },
  );
  // the end of a ride on the zipline, a housefly on its way in, a piece blown off by candy, and the swarm taking
  Object.assign(s.p, { travelT: 2, travelKind: 1, travelU: s.p.u, travelV: s.p.v });
  Object.assign(s, { fly: 1, flyU: s.p.u + 5 / ringAt(s.p.v), flyV: s.p.v });
  say(g, { t: 'flyLanded', u: s.flyU, v: s.flyV, mc: 0 });
  g.renderer.fx.blast(0, pluck.cell << 4, 0);
  for (let k = 0; k < 6; k++) {
    s.removedBy[SRC_FLIES] += 100;
    hold(g, FRAME, { mf: 1, ms: 1 });
  }
  // a hopper unloading; a whole pouch down in one tick, its register still to ring; and, in a frame not drawn yet,
  // the last tile of a zone
  say(g, { t: 'unloadStart', inlet: 0 }, { t: 'pourStart', inlet: 0 }, { t: 'pourEnd', inlet: 0, n: 100, mc: 200_000 });
  hold(g, FRAME, { mf: 1, ms: 1 });
  g.game.skipDraw = true;
  say(g, { t: 'tileDone', tile, src: SRC_BRUSH, n: 0, bonus: 0 }, { t: 'zoneDone', zone: 3, bonus: 100_000 });
  hold(g, FRAME, { mf: 1, ms: 1 });
  g.game.skipDraw = false;
  g.game.interact.start('colony');
  g.renderer.setGhost('colony', s.p.u, s.p.v, true, 3);
  g.game.waypoint = { u: s.p.u, v: s.p.v };
  g.hud.counter.flourish(true);
}

/** The game put on screen next: a longer shift than the one before, its crew at work elsewhere, its pouch nearly full, the tweezers in hand. */
function nextGame(): Sim {
  const sim = crewed(14);
  const { s, d } = sim;
  s.p.u += 9 / ringAt(s.p.v);
  run(sim, 180);
  s.pouchN = Math.floor(0.85 * d.pouchCap);
  for (const [src, n] of [[SRC_BRUSH, 40_000], [SRC_FLIES, 40_000], [SRC_ANTS, 400_000]]) s.removedBy[src] += n;
  sim.ev.length = 0;
  return sim;
}

/** The display's piece with this class, and whether it is up. */
function piece(g: OpenGame, cls: string): StubElement {
  const find = (e: StubElement): StubElement | null => {
    if (e.classList.contains(cls)) return e;
    for (const c of e.childNodes) {
      const hit = typeof c === 'string' ? null : find(c);
      if (hit) return hit;
    }
    return null;
  };
  const e = find(g.hud.root as unknown as StubElement);
  if (!e) throw new Error(`no .${cls} on the display`);
  return e;
}
const up = (g: OpenGame, cls: string): boolean => piece(g, cls).classList.contains('show');

/** What a shift can have under way: how much of it is seen or heard now. */
const UNDER_WAY: Record<string, (g: OpenGame) => number | boolean> = {
  'gloss wipes over finished tiles': (g) => g.renderer.juice.sheens.active().rect,
  'gloss wipes over finished zones': (g) => g.renderer.juice.sheens.active().zone,
  'colour waves over certified zones': (g) => g.renderer.juice.sheens.active().wave,
  'a colour wave waiting for its zone to come into sight': (g) => g.renderer.juice.sheens.active().toRoll,
  'a tile whose stragglers are to leap': (g) => g.renderer.juice['nTiles'],
  'a zone whose confetti is to fall': (g) => g.renderer.juice['confettiZones'],
  'confetti still owed': (g) => g.renderer.juice['confettiOwed'],
  'kinds of pieces, papers, dust and wind in the air': (g) => g.renderer.fx.group.children.filter((m) => m.visible).length,
  'glaze wet behind a tool': (g) => g.renderer.juice.trail.uTrailK.value.z,
  'shakes of the view': (g) => g.renderer.shake.active,
  'the ceiling fan spun up by a gust': (g) => g.renderer.fanSpin > 1,
  'a thing being put down': (g) => g.game.interact.placing !== null,
  'the ring round it': (g) => (g.renderer['donut'].uRing2.value as { w: number }).w,
  'a waypoint': (g) => g.game.waypoint !== null,
  'the camera behind the Glazier': (g) => g.renderer.camAway,
  'the lean of the figure at its wheel': (g) => Math.abs(g.renderer.glazier['turn']),
  "the last tool chosen, as the hand has it": (g) => g.renderer.hand['shown'],
  'the rattle of a pour, and its register to ring': (g) => g.sfx['pour'].loop !== null && g.sfx['pour'].ring > 0,
  'the rattle of an unload': (g) => g.sfx['unload'].loop !== null,
  'the rattles as they are heard': (g) => g.heard.sounding.filter((x) => x === 'rattle').length,
  'the engine': (g) => g.heard.sounding.includes('engine'),
  'the deck at work': (g) => g.heard.sounding.includes('deck'),
  'the crew at work': (g) => g.heard.sounding.includes('crew'),
  'the swarm at work': (g) => g.heard.sounding.includes('swarm'),
  'a housefly on the wing': (g) => g.heard.sounding.includes('buzz'),
  "the zipline's pulley, as it stops": (g) => g.sfx['pulley'].loop !== null,
  'the shimmer of tiles finished': (g) => g.heard.sounding.includes('shimmer'),
  'the crackle of candy': (g) => g.heard.sounding.includes('crackle'),
  "a milestone's banner": (g) => up(g, 'hud-banner'),
  "a find's tag": (g) => up(g, 'find-card'),
  'a plaque': (g) => up(g, 'plaque-card'),
  'plaques waiting': (g) => g.hud.plaqueCard['queue'].length,
  'money that popped': (g) => up(g, 'money-pop'),
  'stars that popped': (g) => up(g, 'stars-pop'),
  'a stat that flashed': (g) => up(g, 'stat-flash'),
  'a sales slip': (g) => up(g, 'hud-slip'),
  'a hint on the line': (g) => up(g, 'hint'),
  'hints waiting': (g) => g.hud['line'].queue.length,
  'the word at the edge': (g) => up(g, 'hud-prompt') && piece(g, 'hud-prompt').textContent.startsWith('End of frosting'),
  "the counter's wheels flipped by a milestone": (g) => g.hud.counter['motion']['flips'].length,
  'and its glow, with reduced motion': (g) => piece(g, 'wheels').classList.contains('glow'),
  'sprinkles the counter has yet to roll': (g) => Math.abs(Number(g.hud.counter.text) - g.hud.counter['motion'].shown),
};
const underWay = (g: OpenGame): Record<string, number | boolean> => Object.fromEntries(Object.entries(UNDER_WAY).map(([what, of]) => [what, of(g)]));

/** What a page keeps of the game before, by where it is kept, and why it neither shows nor sounds in the next. */
const KEPT: readonly (readonly [why: string, ...where: RegExp[]])[] = [
  ['the run log, and how soon the next autosave comes', /^game\.(ticks|saveIn|commandLog\.\d+)$/],
  [
    "the page's own clocks: what glows, sways and turns by them does so in every game",
    /^game\.(frameAt|frameMs)$/,
    /^renderer\.(time|glowPhase|glowSwell|shared\.uTime\.value|finds\.time|swarm\.uTime\.value|hand\.clock|hand\.walk|glazier\.lastTime|backdrop\.uFanAngle\.value|placed\.ants\.time)$/,
    /^renderer\.highlight\.shells\.\d+\.uniforms(Shell|Glow)\./,
  ],
  ['chance: where a random stream has got to, and how long a spark lives by it', /^renderer\.(seed|fx\.seed|juice\.seed|shake\.turn|fx\.sparks\.until)$/],
  ['hints given once a sitting, whatever the shift', /^hud\.\w+Hinted$/],
  [
    "the tests' counts since the page opened",
    /^renderer\.(fx\.fired|juice\.seen|juice\.sheens\.fired)\.\w+$/,
    /^renderer\.(juice\.trail\.laid|hand\.jabs|hand\.dulls|shake\.kicked|field\.rebuilds)$/,
    /^game\.fly\.counts\.\w+$/,
  ],
  [
    'models and buffers, made once and used again: drawn only as far as this game fills them',
    /^renderer\.field\.(pool\.[12]\.\d+$|active\.\d+$|chunkDraws\.)/,
    /^renderer\.fx\.((flyers|blasts|gusts)\.\d+|(\w+\.)+head)$/,
    /^renderer\.(finds\.((geos|tops|meshes|pieces|from|links|shown)\.\d+|made|shelfMesh)|hand\.unmade\.\d+)$/,
    // (what waits for its turn to be made is in `making`, which every view has: it stands here once, under the first)
    /^renderer\.\w+(\.\w+)?\.making\.waiting\.\d+$/,
    /^renderer\.placed\.(inlets|posts|boxes)\.(room|corners|links|(at|shown)\.\d+)$/,
    // (the candy in the nearest inlet and post is made anew where the next one stands in another zone)
    /^renderer\.placed\.((inlet|post)\.(topping|safe)|(inlets|posts)\.(painted(\.\d+)?|safe))$/,
    // (who is on the way, how many there may be and how far out they are finest are settled anew in every frame there is a trail)
    /^renderer\.placed\.ants\.((fine|plain|far)\.((at|ahead|up|from)\.\d+|n)|count\.\d+|gap|uMore\.value|fineTo|plainTo)$/,
    // (a layer in the tank, and the heap on it, are made anew when the candy rises to them in another zone)
    /^renderer\.glazier\.(tank\.(of|upTo|links\.\d+)\.\d+|heaped|safe|wide\.halves\.(split|count))$/,
    /^renderer\.party\.((solids|cloths)\.(ends\.\d+|up)|platesOld)$/,
  ],
  [
    'what a plate that was on screen before is drawn with (renderer.ts serve): made once, and off the screen until that plate is back',
    /^renderer\.plateAssets\.bagel$/,
    /^renderer\.(highlight\.made|fx\.airs)\.\[object Object\]/,
    /^renderer\.(tunnel\.platefuls|placed\.(boxesOn|ants\.(materials|(fine|plain|far)\.platefuls)))\.1$/,
  ],
  ["how much spray a blast of candy may set off at once: a tenth of a second's worth at most, as after any pause", /^renderer\.blastRate\.tokens$/],
  [
    "what a frame hands to its parts and the ants' trails, made once: filled before they are read, and read only as far as they are filled",
    /^renderer\.(glazierPose|momentsFrame|eyeBack)\./,
    /^renderer\.placed\.(trailPos|trailAt|trailIdx)\.\d+$/,
  ],
  ['lists read only as far as they are filled anew', /^renderer\.field\.dirtyList\.\d+$/, /^renderer\.juice\.(tiles|srcs|near|restId|trail\.(pts|way)|sheens\.(pending|members))\.\d+$/],
  ['a wipe over the glaze: read only while it runs, and set as it starts', /^renderer\.juice\.sheens\.slots\.\d+\./],
  [
    'a gust and where it lands, a pour, a stroke, a ride between two places: read only while there is one, and set as it starts',
    /^renderer\.(gustYaw|gustLeg\.\w+|gustFoot\.(u|v|yaw|len|fill)|fx\.streamWidth|hand\.(jabDur|dabDur|linger)|seePoint\.\w+)$/,
    /^game\.(fanPlan\.\w+|view\.trip[UV])$/,
  ],
  ['a housefly: set as it comes in, and one found sitting may face any way', /^game\.fly\.(pose\.(u|v|h|heading|tilt)|f\.\w+|au|av|seed)$/],
  ["the fork's ticks: they start again when it comes out, and it is put away", /^game\.forkTicks\.(phase|count)$/, /^hud\.forkGauge\.(segs|shown|needle|word|dist)\./],
  ['the busbots the line under the counter spoke for: counted anew once it is off it', /^hud\.botLine\.bots\.\d+$/],
  [
    'words and lines of a card, a slip or a note that is down, and its place among the others: written again before it is up',
    /^hud\.(findCard\.shown\.\d+|popOpen|cardOrder|root\.style\.--banner-h)$/,
    /^hud\.(moneyPop|starsPop|banner\w+|slip\w+|findCard\.\w+)\.words$/,
    /^hud\.(findCard|plaqueCard)\.el\.style\.order$/,
  ],
  ['the marks of the compass strip: laid out again in every frame, as many as there are', /^hud\.((compassMarks|compassLabels|marksShown)\.\d+\.|(labelOrder|labelSpans|spanOwner|spanIcon)\.\d+$)/],
];

/** Plain state (numbers, words, lists, how an element is dressed) that is not the same in `a` and `b`, by where it is; three.js's own objects are its business. */
function differences(a: unknown, b: unknown, at: string, out: string[], seen = new Set<unknown>()): string[] {
  const word = (x: unknown): string => (typeof x === 'object' && x !== null ? x.constructor.name : String(x));
  if (Object.is(a, b) || typeof a === 'function') return out;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    out.push(`${at}: ${word(a)}, not ${word(b)}`);
    return out;
  }
  const three = 'uuid' in a || 'isBufferAttribute' in a || `is${a.constructor.name}` in a;
  if (seen.has(a) || three) return out;
  seen.add(a);
  if (a instanceof StubElement) {
    const dress = (e: StubElement) => ({ class: e.className, hidden: e.hidden, words: e.words, style: e.style });
    return differences(dress(a), dress(b as StubElement), at, out, seen);
  }
  if (ArrayBuffer.isView(a)) {
    const [x, y] = [a, b] as unknown as ArrayLike<number>[];
    for (let i = 0; i < x.length; i++) if (!Object.is(x[i], y[i])) return differences(x[i], y[i], `${at}.${i}`, out);
    return out;
  }
  const [x, y] = [a, b].map((m) => (m instanceof Map ? Object.fromEntries(m) : m)) as Record<string, unknown>[];
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (!ELSEWHERE.has(k)) differences(x[k], y[k], at === '' ? k : `${at}.${k}`, out, seen);
  return out;
}
/** Not looked into: the parts by another way, the rules' own state, and the page's canvas, context and input devices. */
const ELSEWHERE = new Set(['parts', 'sim', 'seenSim', 'world', 'audio', 'input', 'gl', 'canvas', 'stats']);

/** What is seen and heard over the next `secs`, frame by frame: what loops and how loud, what is played, and the pieces set off. */
function watch(g: OpenGame, secs: number, inp: Partial<InputFrame>): string[] {
  const out: string[] = [];
  const fired = g.renderer.fx.fired as Record<string, number>;
  for (let n = Math.round(secs / FRAME); n > 0; n--) {
    const from = g.heard.played.length;
    const was = { ...fired };
    hold(g, FRAME, inp);
    const loops = g.heard.loops.filter((l) => !l.stopped && l.gain > 0).map((l) => `${l.name} ${l.gain.toFixed(3)} at ${l.rate.toFixed(3)}`);
    const played = g.heard.played.slice(from).map((p) => JSON.stringify(p));
    const pieces = Object.keys(fired).filter((k) => fired[k] !== was[k]).map((k) => `${fired[k] - was[k]} ${k}`);
    out.push([...loops.sort(), ...played, ...pieces].join(', '));
  }
  return out;
}

interface Change {
  used: OpenGame;
  /** What the last game had under way as it was left. */
  left: Record<string, number | boolean>;
  /** Of the next game, on the page used and on the fresh one: what is under way after its first frame, where the stragglers of the tiles finished in it go, and what is seen and heard from it on. */
  begun: Record<string, number | boolean>[];
  leapTo: number[][][];
  went: string[][];
  /** What the used page keeps besides, after that first frame. */
  kept: string[];
}

/** From a busy shift on this plate (content/plates.ts) to another one, on a donut; and that one on a page just opened. */
async function change(plate: number): Promise<Change> {
  const last = crewed(5);
  last.s.plate = plate;
  const used = await openGame(last);
  const fresh = await openGame(newSim());
  const both = [used, fresh];
  // (the pieces' colours are laid out as the settings are applied, which a stub page leaves out, and as another plate comes)
  for (const g of both) g.renderer['applyToppingLook']();
  busyShift(used);
  const left = underWay(used);
  for (const g of both) {
    g.game.setSim(nextGame(), 0, -0.5);
    // a purchase, a plaque, a colony's move and a far piece of candy in its first tick, each heard by what came before
    // it, and tiles finished by the flies, a busbot and the player, each seen by where they are
    const { p } = g.game.sim.s;
    say(g, { t: 'buy', item: 'brush.unlock', level: 1, mc: 0 }, { t: 'achievement', index: 4 }, { t: 'colonyMoved', index: 0 }, { t: 'pop', cell: cellAt(p.u + 30 / ringAt(p.v), p.v), chain: 0, n: 1 });
    for (const src of [SRC_FLIES, SRC_BOTS, SRC_BRUSH]) say(g, { t: 'tileDone', tile: tileAt(p.u, p.v), src, n: 0, bonus: 0 });
  }
  const went = both.map((g) => watch(g, FRAME, {}));
  const begun = both.map(underWay);
  const leapTo = both.map((g) => g.renderer.fx.uLeapTo.value.map((at) => at.toArray()));
  const parts = both.map((g) => ({ game: g.game, renderer: g.renderer, sfx: g.sfx, hud: g.hud, controls: g.controls }));
  const kept = differences(parts[0], parts[1], '', []);
  both.forEach((g, i) => {
    went[i].push(...watch(g, 0.2, { buttons: BTN_USE }));
    g.controls.queue({ t: 'tool', tool: TOOL_BRUSH });
    went[i].push(...watch(g, 1, { buttons: BTN_USE, mf: 1 }));
  });
  return { used, left, begun, leapTo, went, kept };
}

/** The page used, its last game a donut. */
let used: OpenGame;
const changes: Change[] = [];

beforeAll(async () => {
  openStubPage();
  for (let plate = 0; plate < PLATES.length; plate++) changes.push(await change(plate));
  used = changes[0].used;
}, 240_000);

describe.each(PLATES.map((p, i) => [p.id, i] as const))('another game on screen after a %s', (_, last) => {
  it('starts with none of what the last one had under way', () => {
    const { left, begun, leapTo } = changes[last];
    expect(Object.keys(left).filter((k) => !left[k]), 'not under way in the last game, so not looked at here').toEqual([]);
    expect(begun[0]).toEqual(begun[1]);
    expect(leapTo[0]).toEqual(leapTo[1]);
  });

  it('is seen and heard as on a page just opened', () => {
    const { went } = changes[last];
    const all = went[1].join(', ');
    for (const sound of ['room', 'crew', 'brush', '"tick0"', '"stamp"', '"plaque"', '"tile"', '"pickup"', '"pop0"', '"fill"', 'pull', 'skitter']) expect(all).toContain(sound);
    expect(went[0]).toEqual(went[1]);
  });

  it('finds nothing else kept on the page but what need not go', () => {
    const fine = KEPT.flatMap(([, ...where]) => where);
    const more = changes[last].kept.filter((x) => !fine.some((r) => r.test(x.slice(0, x.indexOf(':')))));
    expect(more, 'kept from the last game: let it go in setSim (renderer.ts settle, sfx.ts reset, hud.ts newShift), or add it to KEPT with why it need not').toEqual([]);
  });

});

describe('another game on screen', () => {
  it('shows its own sprinkles in the far field, though only the cells that differ from the last one on the same world were filled again (job M7-10)', () => {
    const was = newSim();
    used.game.setSim(was, 0, -0.5);
    const sim = nextGame();
    expect(sim.world, 'the same world').toBe(was.world);
    expect(sim.s.remaining).toBeLessThan(was.s.remaining);
    for (const next of [sim, newSim()]) {
      used.game.setSim(next, 0, -0.5);
      const { cols, n } = pieceColours(false, false);
      const one = new Uint8Array(4);
      const bytes = used.renderer['tex']['pieceBytes'];
      let wrong = 0;
      for (let c = 0; c < next.s.rem.length; c++) {
        cellPieces(next.world, next.s.rem, c, cols, n, one, 0);
        for (let k = 0; k < 4; k++) if (one[k] !== bytes[c * 4 + k]) wrong++;
      }
      expect(wrong).toBe(0);
    }
  });

  it('says its own count, to those the display is read out to, from the first frame of its cold open: the wheels roll up to it', () => {
    const said = (): string => piece(used, 'sr-only').textContent;
    expect(said()).not.toBe('31,415,926');
    used.game.setSim(newSim(), 0, -0.5);
    used.game.coldOpen.start(false, false);
    hold(used, FRAME);
    expect([used.hud.counter.text, said()]).toEqual(['00000000', '31,415,926']);
  });

  it('comes up with its prompt and with the name of the piece under the reticle, though the last one showed the same, or had just plucked', () => {
    const says = (): string[] => ['hud-prompt', 'reticle-name'].map((c) => (up(used, c) ? piece(used, c).textContent : ''));
    const at = aimAtNearest(newSim())!;
    const look: InputFrame = { ...at, buttons: 0 };
    open(newSim(), look);
    const [prompt, name] = says();
    expect(prompt).toMatch(/^Aim at the sprinkles/);
    expect(name).not.toBe('');
    open(newSim(), look);
    expect(says()).toEqual([prompt, name]);
    hold(used, 0.1, at);
    expect(used.game.sim.s.pouchN).toBeGreaterThan(0);
    open(newSim(), look);
    expect(says()).toEqual([prompt, name]);
  });
});

/** Put `sim` on the page used, as a save made just now would be, and play its first frame. */
function open(sim: Sim, inp: Partial<InputFrame> = {}): void {
  sim.ev.length = 0;
  used.game.setSim(sim, 0, -0.5);
  hold(used, FRAME, inp);
}

/** This loop as it is heard now on the page used. */
const sounds = (name: string): Loop | undefined => used.heard.loops.find((l) => l.name === name && !l.stopped && l.gain > 0);

describe('photo mode', () => {
  /** Open, its camera flown up and off, turned and zoomed in, and seen so for a few frames. */
  const flown = (g: OpenGame): void => {
    g.game.openPhoto();
    const cam = g.game.photo!;
    cam.look(1, 0.3);
    cam.zoom(0.4);
    for (let k = 0; k < 6; k++) {
      cam.fly(1, 0.5, 1, 1, 0.5);
      g.game.running = false;
      g.game.frame(FRAME);
    }
    g.game.running = true;
    expect(cam.away).toBeGreaterThan(5);
    expect(g.renderer.camera.fov).toBeLessThan(30);
  };
  /** What the camera sees by and where, and what is seen of the shift in the frames that follow. */
  const view = (g: OpenGame): unknown => {
    const c = g.renderer.camera;
    return [c.fov, g.controls.viewTanH, g.controls.viewTanV, ...g.renderer.eyeOf(g.game['view']).at.toArray(), ...g.renderer['fwd'].toArray(), g.renderer.handDrawn, g.renderer.camAway];
  };

  it('left, or left open by another game, keeps nothing of its camera: the view, the field of view and the hand are the player\'s from the first frame', async () => {
    const [one, other] = [await openGame(crewed(5)), await openGame(crewed(5))];
    for (const g of [one, other]) hold(g, 0.5, {});
    flown(one);
    // (the other stands still for as many frames)
    other.game.running = false;
    hold(other, 6 * FRAME, {});
    other.game.running = true;
    one.game.closePhoto();
    for (const g of [one, other]) hold(g, FRAME, {});
    expect(view(one)).toEqual(view(other));
    flown(one);
    other.game.running = false;
    hold(other, 6 * FRAME, {});
    other.game.running = true;
    for (const g of [one, other]) {
      g.game.setSim(nextGame(), 0, -0.5);
      hold(g, FRAME, {});
    }
    expect(one.game.photo).toBeNull();
    expect(view(one)).toEqual(view(other));
    // (its camera's own numbers stay, and are all set anew as it opens)
    const parts = [one, other].map((g) => ({ game: g.game, renderer: g.renderer, sfx: g.sfx, hud: g.hud, controls: g.controls }));
    const fine = KEPT.flatMap(([, ...where]) => where);
    expect(differences(parts[0], parts[1], '', []).filter((x) => !/^game\.photo(Cam|Turn)\./.test(x) && !fine.some((r) => r.test(x.slice(0, x.indexOf(':')))))).toEqual([]);
  });
});

describe('a game saved in the middle of something goes on with its own', () => {
  it('a gust: its swath from where it has got to, to where it will stop, under a ceiling fan spun up', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 1, 'fan.unlock': 1 });
    run(sim, 21, { buttons: BTN_GUST, yaw: 0.3, aimPitch: -0.7 });
    const { u, v, yaw, left: len } = sim.s.gust!;
    open(sim);
    expect(used.renderer.gustFoot).toMatchObject({ shown: 2, u, v, yaw, len });
    expect(used.renderer.fanSpin).toBeGreaterThan(1);
  });

  it('a pour: it rattles on, what went down before is not poured again, and as it ends the register rings', () => {
    const pouring = (): Sim => {
      const sim = newSim();
      own(sim, { 'carry.apron': 4 });
      Object.assign(sim.s.p, { u: sim.s.inlets[0].u, v: sim.s.inlets[0].v });
      sim.s.pouchN = sim.d.pouchCap / 2;
      sim.s.pouchMc = 1000 * sim.s.pouchN;
      run(sim, 60, { buttons: BTN_POUR });
      return sim;
    };
    const heard = (): string[] => used.heard.played.splice(0).map((x) => x.name);
    const sim = pouring();
    const before = sim.s.pourRunN;
    const drawn = used.renderer.fx.fired.pourFor;
    open(sim, { buttons: BTN_POUR });
    hold(used, 0.5, { buttons: BTN_POUR });
    expect(before).toBeGreaterThan(5);
    expect(used.renderer.fx.fired.pourFor - drawn).toBe(sim.s.pourRunN - before);
    expect(used.heard.sounding).toEqual(['rattle', 'room']);
    heard();
    hold(used, FRAME, { buttons: 0 });
    expect(heard()).toEqual(['register']);
    expect(used.heard.sounding).toEqual(['room']);
    // let go of in its first tick, it was heard before it was saved: it is not heard out as a pour just begun
    used.hud.counter.flourish(false);
    open(pouring(), { buttons: 0 });
    expect(heard()).toEqual(['register']);
    expect(used.heard.sounding).toEqual(['room']);
    // and with the same count as the last game's, the counter's wheels stand still all the same
    expect(used.hud.counter['motion']['flips']).toEqual([]);
  });

  it('a drip on its way: its splash is heard from where it lands', () => {
    const sim = newSim();
    const { p } = sim.s;
    const tile = tileAt(p.u + 25 / ringAt(p.v), p.v);
    Object.assign(sim.s, { dripTiles: [tile], dripLeft: 1 });
    open(sim);
    expect(used.heard.played.at(-1)).toEqual({ name: 'splash', gain: dripGain(surfDist(p.u, p.v, tileCenterU(tile), tileCenterV(tile))) });
  });

  it('a ride on the zipline: its pulley sounds as far along as it is', () => {
    const sim = newSim();
    own(sim, { 'legs.tubePass': 1, 'legs.zipline': 1 });
    const { p } = sim.s;
    Object.assign(p, { travelT: TRAVEL.zipTicks / 2, travelKind: 1, travelU: p.u, travelV: p.v });
    open(sim);
    expect(sounds('zip')).toMatchObject(zipLevel(1 - p.travelT / TRAVEL.zipTicks));
    expect(sounds('zip')!.gain).toBeGreaterThan(2 * zipLevel(0).gain);
  });

  it('a ride: the camera is behind the Glazier from the first frame, its engine has not idled down, its hopper rattles on, and the figure sits straight at the wheel', () => {
    const riding = (): Sim => {
      const sim = newSim();
      own(sim, { 'vac.unlock': 1, 'ride.unlock': 1 });
      expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
      Object.assign(sim.s.p, { u: sim.s.inlets[0].u, v: sim.s.inlets[0].v });
      Object.assign(sim.s, { hopperN: 1000, hopperMc: 1e6 });
      run(sim, 6);
      return sim;
    };
    // after a while on foot
    for (let t = 0; t < ENGINE_IDLE_AFTER + 1; t += 0.25) used.game.frame(0.25);
    const sim = riding();
    open(sim);
    expect(used.renderer.camAway).toBeGreaterThan(6);
    expect(sounds('engine')).toMatchObject(engineLevel(0, sim.d.rideSpeed));
    expect(sounds('rattle')).toBeDefined();
    // round a bend, and another ride begun there
    hold(used, 1, { mf: 1, ms: 1 });
    expect(Math.abs(used.renderer.glazier['turn'])).toBeGreaterThan(0.3);
    open(riding());
    expect(used.renderer.glazier['turn']).toBeCloseTo(0, 5);
  });

  it('its time away: what the crew took meanwhile is not heard as taken now, on a display faster than the rules too', () => {
    const sim = crewed(8);
    used.game.setSim(sim, 0, -0.5);
    used.controls.queue({ t: 'away', ticks: 36_000 });
    // the first frame comes before the first tick, which credits the time away
    used.game.frame(FRAME / 4);
    const { remaining } = sim.s;
    hold(used, 2 * FRAME);
    expect(remaining - sim.s.remaining).toBeGreaterThan(10_000);
    expect(used.heard.sounding).toEqual(['room']);
  });
});
