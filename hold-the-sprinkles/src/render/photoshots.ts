// What the photo booth (photos.ts) photographs, and how each thing is posed: every item of the Supply Locker, every find
// on the Lost & Found shelf and what the Employee Handbook's pages are about, from the models the game itself draws and
// from those that only the pictures show (shopmodels.ts, pagemodels.ts). x is ahead (toward the camera at turn 0), y to its left, z up; what is read lies with its lines
// along y and its top toward -x.

import { MeshBuilder, linearRgb, rect } from './build.ts';
import { antModel, antPiece, botBrush, botModel, colonyModel, domeGlass, flagModel, flyModel, inletModel, postModel, tubeGlass } from './crewmodel.ts';
import { FIND_MODELS, specimenCard } from './findmodels.ts';
import { bodyModel, brushModel as deckBrush, candyModel, deckModel, glassModel, jimmy, lampModel, BRUSH } from './glaziermodel.ts';
import { ARM, bladeModel, brushModel, dGripModel, forkModel, poleModel, remoteLights, remoteModel, tweezerArm, tweezerHeel, vacLamp, vacModel, VAC_LEN } from './handtools.ts';
import { flyWings } from './momentmodel.ts';
import { backSoon, clockPicture, goldStars, houseflyPicture, lockerPicture, magnifier, mugPicture, poppingCandy, railPicture, spindle } from './pagemodels.ts';
import type { Photo } from './photos.ts';
import {
  JIMMIES,
  apron,
  backpack,
  busTub,
  ceilingFan,
  certificate,
  clampedHose,
  cloche,
  compass,
  deskFan,
  engine,
  funnel,
  happyTile,
  hoop,
  hoseCoil,
  longNozzle,
  lunchPail,
  magnet,
  meter,
  mixer,
  motor,
  oilCan,
  pager,
  payPacket,
  peas,
  permit,
  pocketWatch,
  routeMap,
  shaker,
  shoes,
  skate,
  softTip,
  sweatband,
  tapeMeasure,
  tipJar,
  trolley,
  trophy,
  tubePass,
  waxTin,
  wideMouth,
  windUpKey,
} from './shopmodels.ts';
import { PLATES, PLATE_DONUT } from '../content/plates.ts';
import { TOOL_TUNING } from '../content/tools.ts';
import { kindOn, laid, served } from './bits.ts';

/** Put `other` into `b`, moved, turned about the upright and made larger. */
function put(b: MeshBuilder, other: MeshBuilder, x = 0, y = 0, z = 0, turn = 0, size = 1): MeshBuilder {
  return b.push().translate(x, y, z).rotate(2, turn).scale(size, size, size).place(other).pop();
}

/** A hand tool, whose own x runs along it and whose y looks up at the eye, laid on the counter: its tip away from the camera and to the right. */
function lying(b: MeshBuilder, height: number, tool: (b: MeshBuilder) => void, tip = 0): MeshBuilder {
  b.push().translate(0, 0, height).rotate(1, tip).rotate(0, Math.PI / 2);
  tool(b);
  return b.pop();
}

/** A paper napkin folded long, a cream line down each side: what a fork lies on. `from` and `to` along x, `wide` across. */
function napkin(b: MeshBuilder, from: number, to: number, wide: number): MeshBuilder {
  const [mid, half] = [(from + to) / 2, (to - from) / 2];
  // three layers, the uppermost a little shorter: a cut edge shows under it
  for (const [k, less] of [0, 0.0015, 0.004].entries()) b.mat('paper', '#C22A2C').push().translate(mid, 0, k * 0.0009).plate(rect(half * 2 - less * 2, wide - less, 0.004), [[0, 0], [0, 0.0009]]).pop();
  for (const s of [-1, 1]) b.mat('paper', '#FBF2DF').push().translate(mid, s * wide * 0.38, 0.0028).plate(rect(half * 2 - 0.0082, wide * 0.055, 0), [[0, 0], [0, 0.0002]]).pop();
  return b;
}

/** The tweezers with their arms spread `open` radians each, on their edge, so that the V is seen from above. */
function tweezers(b: MeshBuilder, open: number, soft = false): MeshBuilder {
  for (const s of [1, -1] as const) {
    b.push().rotate(2, s * open).place(tweezerArm(s));
    if (soft) softTip(b, ARM, 0, s);
    b.pop();
  }
  return b.place(tweezerHeel());
}

/** One sprinkle on the counter. */
function sprinkle(b: MeshBuilder, k: number, x: number, y: number, turn: number, len = 0.07, r = 0.0135): MeshBuilder {
  b.mat('plastic', JIMMIES[k], 0.65).push().translate(x, y, r).rotate(2, turn);
  if (!laid(b, k, len, r)) jimmy(b, len, r, 12);
  return b.pop();
}

/** A model of a topping's pieces, of the first kind on the plate. */
function plateful(model: (kind: number) => MeshBuilder): MeshBuilder {
  served.laid++;
  return model(kindOn(served.plate, 0));
}
/** The ants' box, with its crumbs. */
function box(): MeshBuilder {
  served.laid++;
  return colonyModel(true, served.plate);
}

/** An ant with a sprinkle of this colour over its head. */
function ant(k: number): MeshBuilder {
  const { b } = antModel(true);
  const from = b.col.length / 4;
  served.laid++;
  if (served.plate !== PLATE_DONUT) return b.place(antPiece(kindOn(served.plate, 0), true, 0, linearRgb(PLATES[served.plate].toppings[0].variants[k].color)));
  b.place(antPiece(0, true));
  const c = linearRgb(JIMMIES[k]);
  for (let i = from; i < b.col.length / 4; i++) for (let d = 0; d < 3; d++) b.col[i * 4 + d] *= c[d];
  return b;
}

/** A trained fly holding still: its wings spread, where the swarm draws them as a blur. */
function fly(b: MeshBuilder): MeshBuilder {
  const it = flyModel();
  // (a corner of that blur carries how much it shows, less than nothing, in the place of its gloss: those go)
  for (let i = 0; i * 3 < it.pos.length; i++) if (it.col[i * 4 + 3] < 0) for (let d = 0; d < 3; d++) it.pos[i * 3 + d] = 0;
  b.place(it);
  for (const s of [-1, 1]) {
    const wing = (over: number, from: number, to: number) => (a: number, q: number): readonly number[] => {
      const t = 1.9 + 0.95 * (from + (to - from) * a);
      const r = 0.006 + 0.07 * q * (0.62 + 0.38 * Math.sin((from + (to - from) * a) * Math.PI));
      return [0.006 + Math.cos(t) * r, (0.006 + Math.sin(t) * r) * s, 0.017 + 0.022 * q + over];
    };
    b.mat('plastic', '#BFD8E2', 0.8).sheet(8, 3, wing(0, 0, 1), { both: true });
    // two veins in each
    for (const v of [0.3, 0.66]) b.mat('plastic', '#6E8792', 0.5).sheet(1, 3, wing(0.0007, v - 0.03, v + 0.03), { both: true });
  }
  return b;
}
/** Flies at these places: x, y, z, heading, nose up, size. */
type Flight = readonly (readonly [number, number, number, number, number, number])[];
function flight(b: MeshBuilder, at: Flight): void {
  for (const [x, y, z, turn, up, size] of at) {
    b.push().translate(x, y, z).rotate(2, turn).rotate(1, -up).scale(size, size, size);
    fly(b).pop();
  }
}
const SHOW: Flight = [[0.0, 0, 0.196, 0, 0.12, 0.9], [-0.09, 0.15, 0.05, -0.5, 0, 0.9], [0.03, -0.2, 0.045, 0.7, 0, 0.9]];
const SWARM: Flight = [[0.1, 0.0, 0.2, 0.1, 0.1, 1.15], [0, -0.13, 0.25, 0.3, 0.2, 1], [-0.02, 0.14, 0.24, -0.2, 0, 1], [0.05, -0.12, 0.1, -0.1, -0.1, 1], [0.04, 0.13, 0.11, 0.5, 0.2, 1], [-0.12, 0.01, 0.32, 0, 0.1, 0.9], [-0.14, -0.2, 0.17, 0.5, 0, 0.85], [-0.15, 0.21, 0.32, -0.4, 0.1, 0.85], [-0.02, 0.0, 0.05, 0.2, 0, 0.9]];
const CAMPED: Flight = [[0.42, -0.2, 0.42, -0.3, 0.1, 2.5], [-0.26, -0.1, 0.86, 0.2, 0.15, 2.3], [0.62, 0.05, 1.12, 2.7, 0, 2.2], [-0.3, 0.1, 0.36, -0.5, 0.1, 2.2]];

/** The scraper: a blade so wide on a pole so long, leaning back as it is pushed. */
function scraper(b: MeshBuilder, wide: number, long: number, lean: number): MeshBuilder {
  b.append(bladeModel().mapVertices((p) => void (p[1] *= wide)));
  b.push().translate(-0.004, 0, 0.122).rotate(1, Math.PI + lean);
  // (only its bare wood is shorter)
  b.place(poleModel().mapVertices((p) => void (p[0] = p[0] <= 0.2 ? p[0] : p[0] >= 0.92 ? p[0] - 1 + long : 0.2 + ((p[0] - 0.2) * (long - 0.28)) / 0.72)));
  b.translate(long, 0, 0).place(dGripModel());
  return b.pop();
}

/** The deck of the Glazier by itself, its middle at the origin, its lamps lit. */
function deck(b: MeshBuilder, width: number): MeshBuilder {
  const x = TOOL_TUNING.deckAhead;
  b.push().translate(-x, 0, 0).place(deckModel(width)).push().translate(x + BRUSH.ahead, 0, BRUSH.z).place(deckBrush(width)).pop();
  // (its lamps alone: the two on the machine's wings stand far behind)
  const lamps = lampModel(width).b;
  lamps.mapVertices((p) => {
    if (p[0] < 0) p[0] = p[1] = p[2] = 0;
  });
  for (let i = 0; i < lamps.pos.length; i += 3) if (lamps.pos[i] === 0 && lamps.pos[i + 2] === 0) lamps.pos[i] = x;
  return b.place(lamps).pop();
}

const TIP = VAC_LEN - 0.004;
const NOZZLE = 0.0136;

const ITEMS: Record<string, Photo> = {
  // ---- hands ----
  'tweezers.speed': {
    turn: 2.2,
    high: 0.8,
    solid: (b) => {
      b.push().translate(0, 0, 0.0085);
      tweezers(b, 0.07).pop();
      b.append(peas([[ARM - 0.008, 0, 0.0128], [ARM + 0.006, 0.047, 0.0128], [ARM - 0.05, -0.05, 0.0128]], 0.0128));
    },
  },
  'tweezers.snap': {
    turn: 2.2,
    high: 0.8,
    solid: (b) => {
      b.push().translate(0, 0, 0.0095);
      tweezers(b, 0.075, true).pop();
      sprinkle(b, 4, ARM + 0.024, 0, 0.12, 0.078, 0.0125);
    },
  },
  'tweezers.multi': {
    turn: 2.36,
    high: 0.85,
    solid: (b) => {
      for (const [i, a] of [-0.42, 0, 0.42].entries()) {
        b.push().rotate(2, a).translate(0.03, 0, 0.0085 + (i % 2) * 0.004);
        tweezers(b, 0.07).pop();
        b.push().rotate(2, a);
        sprinkle(b, [0, 2, 3][i], 0.03 + ARM + 0.016, 0, 0.1, 0.06, 0.0115).pop();
      }
    },
  },
  'brush.unlock': { turn: 2.2, high: 0.7, solid: (b) => void lying(b, 0.011, (o) => o.place(brushModel())) },
  'brush.radius': {
    turn: 2.36,
    high: 0.75,
    solid: (b) =>
      void lying(b, 0.011, (o) =>
        o.place(
          brushModel().mapVertices((p) => {
            const k = Math.min(1, Math.max(0, (p[0] - 0.1) / 0.03));
            p[2] *= 1 + 1.35 * k * k * (3 - 2 * k);
          }),
        ),
      ),
  },
  'brush.rate': { turn: 2.2, high: 0.7, solid: (b) => void lying(b, 0.0125, (o) => put(o.place(brushModel()), sweatband(0.0082, 0.036), 0.052)) },
  'scraper.unlock': { turn: 0.55, high: 0.35, solid: (b) => void scraper(b, 0.5, 0.56, 1.0) },
  'scraper.width': {
    turn: 0.35,
    high: 0.5,
    solid: (b) => {
      b.append(bladeModel().mapVertices((p) => void (p[1] *= 0.68)));
      put(b, tapeMeasure(0.5), 0.085, 0.3);
    },
  },
  'scraper.push': { turn: 0.15, high: 0.6, solid: (b) => void b.place(waxTin()) },
  'vac.unlock': { turn: 2.2, high: 0.5, solid: (b) => void lying(b, 0.037, (o) => o.place(vacModel()).place(vacLamp(true))) },
  'vac.range': { turn: 2.3, high: 0.55, solid: (b) => void lying(b, 0.037, (o) => put(o.place(vacModel()).place(vacLamp(true)), longNozzle(0.24, NOZZLE), TIP)) },
  'vac.cone': {
    turn: 2.3,
    high: 0.55,
    solid: (b) => void lying(b, 0.037, (o) => o.place(vacModel()).place(vacLamp(true)).push().translate(TIP, 0, 0).rotate(0, Math.PI / 2).place(wideMouth(NOZZLE)).pop()),
  },
  'vac.suction': { turn: 0.75, high: 0.35, solid: (b) => void b.place(motor()) },
  'ride.unlock': {
    turn: 0.65,
    high: 0.4,
    solid: (b) => void b.place(bodyModel()).place(plateful(candyModel)).place(deckModel(1.4)),
    glass: (b) => void b.place(glassModel()),
  },
  'ride.deck': { turn: 0.55, high: 0.4, solid: (b) => void deck(b, 1.5) },
  'ride.speed': { turn: 0.6, high: 0.4, solid: (b) => void b.place(engine()) },
  'fan.unlock': { turn: 2.5, high: 0.95, solid: (b) => void lying(b, 0.012, (o) => o.rotate(0, -Math.PI / 2).rotate(0, Math.PI / 2).place(remoteModel()).place(remoteLights(true))) },
  'fan.length': { turn: 0.7, high: 0.2, solid: (b) => void b.place(deskFan()) },
  'fan.width': { turn: 0.2, high: -0.3, hangs: true, solid: (b) => void b.place(ceilingFan()) },
  'fan.cooldown': { turn: 1.15, high: 0.3, solid: (b) => void b.place(oilCan()) },
  // (both on a napkin: steel and mint by themselves are pale on the Locker's pale card)
  'fork.unlock': { turn: 2.2, high: 0.95, solid: (b) => void put(napkin(b, 0.024, 0.186, 0.062), forkModel(), 0, 0, 0.0085) },
  // (the other way round than the fork itself, one row above it)
  'fork.range': { turn: 4.08, high: 0.95, solid: (b) => void put(napkin(b, 0.04, 0.325, 0.085), forkModel().mapVertices((p) => void (p[0] = p[0] > 0.162 ? 0.162 + (p[0] - 0.162) * 4.6 : p[0])), 0, 0, 0.0085) },
  'fork.needle': { turn: 0.25, high: 0.85, solid: (b) => void b.place(compass()) },
  'fork.readout': { turn: 0.4, high: 0.25, solid: (b) => void b.place(meter()) },

  // ---- carrying ----
  'carry.apron': { turn: 0.35, high: 0.12, hangs: true, solid: (b) => void b.place(apron()) },
  'carry.tub': { turn: 0.5, high: 0.6, solid: (b) => void b.place(busTub()) },
  'carry.hopper': { turn: 0.75, high: 0.25, solid: (b) => void b.place(backpack()) },
  'carry.funnel': { turn: 0.7, high: 0.55, solid: (b) => void b.place(funnel()) },
  'carry.instant': { turn: 1.0, high: 0.5, solid: (b) => void b.place(shaker()), glass: (b) => void b.place(shaker(true)) },
  'carry.intake': {
    turn: 0.4,
    high: 0.6,
    solid: (b) =>
      void b.place(
        inletModel().mapVertices((p) => {
          const k = Math.min(1, Math.max(0, (p[2] - 0.62) / 0.28));
          const wide = 1 + 0.62 * k;
          p[0] *= wide;
          p[1] *= wide;
        }),
      ),
    glass: (b) => void b.place(tubeGlass()),
  },
  'carry.hookup': { turn: 0.8, high: 0.5, solid: (b) => void b.place(clampedHose()) },
  'carry.hookupRange': { turn: 0.5, high: 0.6, solid: (b) => void b.place(hoseCoil()) },
  'carry.rideHopper': { turn: 0.7, high: 0.3, solid: (b) => void b.place(mixer()) },

  // ---- legs ----
  'legs.walk': { turn: 0.75, high: 0.6, solid: (b) => void b.place(shoes()) },
  'legs.skates': { turn: 1.05, high: 0.25, solid: (b) => void b.place(skate()) },
  'legs.permits': {
    turn: 0.3,
    high: 0.6,
    solid: (b) => {
      put(b, inletModel(), -0.34, 0.16, 0, 0, 0.72);
      put(b, permit(), 0.12, -0.1, 0, 0, 1.15);
    },
    glass: (b) => void put(b, tubeGlass(), -0.34, 0.16, 0, 0, 0.72),
  },
  'legs.tubePass': { turn: 0.25, high: 0.1, hangs: true, solid: (b) => void b.place(tubePass()) },
  'legs.pager': { turn: 0.35, high: 0.85, solid: (b) => void b.place(pager()) },
  'legs.zipline': { turn: 0.55, high: 0.15, hangs: true, solid: (b) => void b.place(trolley()) },

  // ---- the crew ----
  'crew.ants': {
    turn: 0.55,
    high: 0.45,
    solid: (b) => {
      b.place(box());
      for (const [k, x, y, a] of [[0, 0.5, 0.02, 0.1], [2, 0.42, -0.3, 0.3], [4, 0.36, 0.38, 2.8]] as const) put(b, ant(k), x, y, 0, a, 3.2);
    },
  },
  'crew.colonies': {
    turn: 0.55,
    high: 0.45,
    solid: (b) => {
      put(b, box(), 0.12, -0.33);
      put(b, box(), -0.12, 0.42, 0, -0.35, 0.92);
      put(b, ant(3), 0.62, -0.1, 0, 0.2, 3);
    },
  },
  'crew.antRate': { turn: 0.62, high: 0.55, solid: (b) => [0, 2, 3, 4].forEach((k, i) => put(b, ant(k), 0.12 - i * 0.075, (i % 2) * 0.006, 0, 0, 1)) },
  'crew.antRange': {
    turn: 0.85,
    high: 0.4,
    solid: (b) => {
      put(b, ant(4), 0, 0, 0, 0, 1.25);
      put(b, lunchPail(), 0.005, 0.082, 0, 0.35, 0.95);
    },
  },
  'crew.bots': { turn: 0.6, solid: (b) => void put(b.place(botModel(1)), botBrush(1), 0.3, 0, 0.062) },
  'crew.fleet': {
    turn: 0.5,
    high: 0.5,
    solid: (b) => {
      for (const [x, y, a] of [[0.55, 0, 0], [-0.25, 0.52, 0.15], [-0.25, -0.52, -0.15]]) {
        b.push().translate(x, y, 0).rotate(2, a);
        put(b.place(botModel(1)), botBrush(1), 0.3, 0, 0.062).pop();
      }
    },
  },
  'crew.botWidth': {
    turn: 0.7,
    high: 0.5,
    solid: (b) => {
      put(b, botBrush(1.5), 0.0, 0, 0.066);
      put(b, botBrush(0.8), 0.24, 0.05, 0.066, 0.5);
    },
  },
  'crew.botSpeed': {
    turn: 2.55,
    high: 0.45,
    solid: (b) => {
      put(b.place(botModel(1)), botBrush(1), 0.3, 0, 0.062);
      put(b, windUpKey(), -0.3, 0, 0.36, 0, 1.45);
    },
  },
  'crew.planner': { turn: 0.35, high: 0.85, solid: (b) => void b.place(routeMap()) },
  'crew.posts': { turn: 0.5, high: 0.35, solid: (b) => void b.place(postModel()), glass: (b) => void b.place(domeGlass()) },
  'crew.postCount': {
    turn: 0.5,
    high: 0.45,
    solid: (b) => [[0.5, 0], [-0.25, 0.58], [-0.25, -0.58]].forEach(([x, y]) => put(b, postModel(), x, y)),
    glass: (b) => [[0.5, 0], [-0.25, 0.58], [-0.25, -0.58]].forEach(([x, y]) => put(b, domeGlass(), x, y)),
  },
  'crew.postRadius': {
    turn: 0.5,
    high: 0.5,
    solid: (b) =>
      void b.place(
        postModel().mapVertices((p) => {
          // its skirt goes out further and further
          const r = Math.hypot(p[0], p[1]);
          if (p[2] > 0.13 || r <= 0.206) return;
          const k = 1 + (0.8 * (r - 0.206)) / 0.25;
          p[0] *= k;
          p[1] *= k;
        }),
      ),
    glass: (b) => void b.place(domeGlass()),
  },
  'crew.postPull': { turn: 0.45, high: 0.2, solid: (b) => void b.place(magnet()) },
  'crew.flies': {
    turn: 0.85,
    high: 0.3,
    solid: (b) => {
      b.place(hoop());
      flight(b, SHOW);
    },
  },
  'crew.swarm': { turn: 0.6, high: 0.35, solid: (b) => flight(b, SWARM) },
  'crew.flag': {
    turn: -1.25,
    high: 0.15,
    solid: (b) => {
      // (most of its pick left out, or the pennant and the flies are too small to see)
      b.place(flagModel().mapVertices((p) => void (p[2] = p[2] <= 0.26 ? p[2] : p[2] >= 1.26 ? p[2] - 0.76 : 0.26 + (p[2] - 0.26) * 0.24)));
      flight(b, CAMPED);
    },
  },

  // ---- paperwork ----
  'paper.cert': { turn: 0.22, high: 0.95, solid: (b) => void b.place(certificate()) },
  'paper.raise': { turn: 0.3, high: 0.8, solid: (b) => void b.place(payPacket()) },
  'paper.seniority': { turn: 0.3, high: 0.9, solid: (b) => void b.place(pocketWatch()) },
  'paper.tileBonus': { turn: 0.35, high: 0.85, solid: (b) => void b.place(happyTile()) },
  'paper.zoneBonus': { turn: 0.35, high: 0.3, solid: (b) => void b.place(trophy()) },
  'paper.tips': { turn: 0.2, high: 0.3, solid: (b) => void b.place(tipJar()), glass: (b) => void b.place(tipJar(true)) },
  'paper.premium': { turn: 0.4, high: 0.3, solid: (b) => void b.place(cloche()), glass: (b) => void b.place(cloche(true)) },
};

/** What the handbook's pages show and nobody sells (ui/handbook.ts says which page shows what). */
const PAGES: Record<string, Photo> = {
  'page.locker': { turn: 0.6, high: 0.22, solid: (b) => void b.place(lockerPicture()) },
  'page.tickets': { turn: 0.3, high: 0.08, hangs: true, solid: (b) => void b.place(railPicture()) },
  'page.clock': { turn: 0.5, high: 0.2, solid: (b) => void b.place(clockPicture()) },
  'page.stars': { turn: 0.25, high: 0.3, solid: (b) => void b.place(goldStars()) },
  'page.fly': { turn: 0.75, high: 0.5, solid: (b) => void b.place(houseflyPicture()), glass: (b) => void b.place(flyWings()) },
  'page.finds': { turn: 0.55, high: 0.75, solid: (b) => void b.place(magnifier()), glass: (b) => void b.place(magnifier(true)) },
  'page.away': { turn: 0.3, high: 0.05, hangs: true, solid: (b) => void b.place(backSoon()) },
  'page.mug': { turn: -0.85, high: 0.42, solid: (b) => void b.place(mugPicture(0.2)) },
  'page.rush': { turn: 0.3, high: 0.55, solid: (b) => void b.place(spindle()) },
  'page.candy': { turn: 0.4, high: 0.6, solid: (b) => void b.place(poppingCandy()) },
};

/** The finds that show what they are from another side than the rest: the earring's hook, the shell's fan and hinge, the cufflink's stone. */
const TURNED: Readonly<Record<string, number>> = { pearlEarring: 4.2, seashell: 2.1, cufflink: 4.2 };

/** Every picture there is to take, by the id of what it shows (a find's begins with `find.`). */
export function allPhotos(): Map<string, Photo> {
  const all = new Map<string, Photo>([...Object.entries(ITEMS), ...Object.entries(PAGES)]);
  for (const [id, model] of Object.entries(FIND_MODELS)) all.set(`find.${id}`, { turn: TURNED[id] ?? 0.5, high: 0.62, solid: model });
  // (a hair by itself is nearly nothing: on its white card, as it stands on the shelf)
  all.set('find.hair', { turn: 0.3, high: 0.25, solid: specimenCard });
  return all;
}
