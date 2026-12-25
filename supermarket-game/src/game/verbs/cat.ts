/**
 * What hands can do with the cat of Lantern Street: stroke it where they reach it, and tap on the glass where a pane is between.
 * Nobody gets anything for it. No rule hears of it, and nothing of it is kept.
 */
import type { Ctx, Module } from '../../app';
import { walls } from '../../data/index';
import type { Cat } from '../../render/cat/module';
import type { Playing, Side } from '../../render/hands/types';
import { areHandsFree } from '../../sim/systems/cartons';
import type { AimBox, Thing } from '../interact/things';
import type { Verb } from '../interact/verbs';
import { partly } from '../player';

declare module '../interact/things' {
  interface Targets {
    /** The cat. `isBehindGlass`: seen through our window, from wherever it does not sit. */
    cat: { isBehindGlass: boolean };
  }
}

const FRONT = walls.get('front');
/** Where the pane is, half as thick as a finger away from it: this side one touches. */
const PANE = { z: 0.345, half: 0.004 } as const;
/** Metres: from where on its place is of interest, from where a finger reaches the pane, and from where on nobody strokes any more. */
const NEAR = 3.4;
const TAPS = 1.7;
const LEAVES = 1.9;
/** One bends down to it until the eyes are so near to its back, by so much at most, within so many seconds. */
const LEAN = { near: 0.74, most: 0.6, seconds: 0.45 } as const;
/** Seconds for which neither card nor outline is in front of it, after a stroke and after a tap: one wants to see what it says to that. */
const QUIET = { stroke: 1.2, tap: 4.2 } as const;

const catOf = (ctx: Ctx): Cat | null => partly(ctx).view?.cat ?? null;
const far = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const soft = (t: number): number => t * t * (3 - 2 * t);

const isInside = ({ z }: { z: number }): boolean => z < PANE.z;

/** Where it is seen in the opening of the window. The house hides what is behind its walls and in its windows, so one points at the front of them. */
function inWindow(eye: { x: number; y: number; z: number }, { now, size }: Cat, isBehindGlass: boolean): AimBox | null {
  const z = FRONT.z[isInside(eye) ? 0 : 1];
  const share = (z - eye.z) / (now.z - eye.z);
  if (share <= 0 || share > 1) return null;
  const x = eye.x + share * (now.x - eye.x);
  const y = eye.y + share * (now.y + size.halfH - eye.y);
  if (!FRONT.openings.some(({ from, to, sill, top }) => x > from && x < to && y > sill && y < top)) return null;
  const [sin, cos] = [Math.abs(Math.sin(now.heading)), Math.abs(Math.cos(now.heading))];
  return { target: { kind: 'cat', isBehindGlass }, x, y, z, heading: 0, halfW: share * (size.halfW * cos + size.halfD * sin), halfH: share * size.halfH, halfD: 0.01, margin: 0.02, isThin: true };
}

const things: Thing<'cat'> = {
  kind: 'cat',
  asked: 'frame',
  *boxes(ctx) {
    const cat = catOf(ctx);
    if (!cat || cat.now.y < -5) return;
    const { now, size } = cat;
    const { eye } = ctx.player;
    if (Math.hypot(now.x - eye.x, now.z - eye.z) > NEAR) return;
    const isBehindGlass = isInside(eye) !== isInside(now);
    if (isBehindGlass && Math.abs(eye.z - PANE.z) > TAPS) return;
    if (isBehindGlass || (now.z > FRONT.z[0] && now.z < FRONT.z[1])) {
      const box = inWindow(eye, cat, isBehindGlass);
      if (box) yield box;
    } else yield { target: { kind: 'cat', isBehindGlass: false }, x: now.x, y: now.y + size.halfH, z: now.z, heading: now.heading, ...size, margin: 0.03 };
  },
  describe: () => ({ title: 'The cat' }),
};

export function createPetting(): Module {
  let isHeld = false;
  let playing: Playing | null = null;
  let isDown = false;
  /** One points at it. */
  let isMarked = false;
  /** Seconds for which there is still something to see. */
  let quiet = 0;
  /** How far one has bent down, 0 to 1. */
  let bent = 0;

  /** The hand on the side its tail is on: the other one would have to be twisted round. */
  function handFor(ctx: Ctx, cat: Cat): Side {
    const { heading } = ctx.player.pose;
    const [brow, tail] = [cat.back(0).at, cat.back(1).at];
    const right = -Math.cos(heading) * (tail[0] - brow[0]) + Math.sin(heading) * (tail[2] - brow[2]);
    return right < -0.04 && ctx.sim.state.player.hands.left === null ? 'left' : 'right';
  }

  function stroke(ctx: Ctx): void {
    const cat = catOf(ctx);
    isHeld = true;
    if (!cat || playing?.isOn) return;
    playing = partly(ctx).view?.hands?.play('stroke', {
      hand: handFor(ctx, cat),
      fur: {
        at: (along) => cat.back(along),
        lies(along) {
          if (along !== null && !isDown) {
            const at = { x: cat.now.x, y: cat.now.y + 0.2, z: cat.now.z };
            partly(ctx).audio?.play('cat_stroke', { at, gap: 0, ...(cat.purr > 0.3 && { caption: 'The cat purrs', weight: 0 }) }, 'a hand strokes the cat');
          }
          isDown = along !== null;
          cat.stroke(along);
        },
        goesOn: () => isHeld && !cat.now.isBusy,
      },
    }) ?? null;
  }

  function tap(ctx: Ctx): void {
    const cat = catOf(ctx);
    const { aim, eye } = ctx.player;
    if (!cat || !aim) return;
    // One points at the opening and touches the glass behind it.
    const own = isInside(eye) ? -1 : 1;
    const z = PANE.z + own * PANE.half;
    const on = (z - eye.z) / (aim.at.z - eye.z);
    quiet = QUIET.tap;
    const spot = { x: eye.x + (aim.at.x - eye.x) * on, y: eye.y + (aim.at.y - eye.y) * on, z };
    partly(ctx).view?.hands?.play('tap', {
      target: { ...spot, heading: own < 0 ? Math.PI : 0 },
      at() {
        partly(ctx).audio?.play('pane_tap', { at: spot, gap: 0 }, 'a finger on the window');
        cat.tap([spot.x, spot.y, spot.z]);
      },
    });
  }

  const empty = ({ sim: { state } }: Ctx) => areHandsFree(state.player.hands) || 'hands_full';
  /** Each of them twice: once with its words, and once without for as long as there is something to see. */
  const strokes = (by: 'take' | 'use', isQuiet: boolean): Verb<'cat'> => ({
    id: `cat.stroke.${by}${isQuiet ? '.on' : ''}`, on: 'cat', by, says: 'Stroke', ...((by === 'use' || isQuiet) && { shown: 'never' }),
    when: (ctx, { isBehindGlass }) => !isBehindGlass && quiet > 0 === isQuiet && catOf(ctx)?.now.isBusy === false && empty(ctx),
    press: stroke,
    // While it is held one stroke follows the other: see `goesOn`.
    hold: () => undefined,
    release: () => void (isHeld = false),
  });
  const taps = (by: 'take' | 'use', isQuiet: boolean): Verb<'cat'> => ({
    id: `cat.tap.${by}${isQuiet ? '.on' : ''}`, on: 'cat', by, says: 'Tap on the glass', ...((by === 'use' || isQuiet) && { shown: 'never' }),
    when: (ctx, { isBehindGlass }) => isBehindGlass && quiet > 0 === isQuiet && empty(ctx),
    press: tap,
  });

  function bend(ctx: Ctx, dt: number): void {
    const cat = catOf(ctx);
    const wants = playing?.isOn && !ctx.settings.get('lessMotion') ? 1 : 0;
    if (!cat || (wants === 0 && bent === 0)) return;
    const { eye, pose } = ctx.player;
    bent = Math.min(1, Math.max(0, bent + (wants ? dt : -dt) / LEAN.seconds));
    // From where the eyes would be: over the feet, as high as they are now without the bending.
    const own = { x: pose.x, y: eye.y - leaning.y, z: pose.z };
    const { at } = cat.back(0.5);
    const to = { x: at[0], y: at[1] + 0.1, z: at[2] };
    const away = far(own, to);
    const share = (soft(bent) * Math.min(LEAN.most, Math.max(0, away - LEAN.near))) / Math.max(away, 0.01);
    Object.assign(leaning, { x: (to.x - own.x) * share, y: (to.y - own.y) * share, z: (to.z - own.z) * share });
    ctx.player.lean(leaning);
  }
  const leaning = { x: 0, y: 0, z: 0 };

  return {
    id: 'petting',

    init({ player }) {
      player.things.add({ ...things, mark: (_, target) => void (isMarked = target !== null) });
      for (const by of ['take', 'use'] as const) {
        for (const isQuiet of [false, true]) {
          player.verbs.add(strokes(by, isQuiet));
          player.verbs.add(taps(by, isQuiet));
        }
      }
    },

    reset() {
      [isHeld, isDown, bent, playing, isMarked, quiet] = [false, false, 0, null, false, 0];
      Object.assign(leaning, { x: 0, y: 0, z: 0 });
    },

    frame(ctx, dt) {
      const cat = catOf(ctx);
      if (playing?.isOn && cat && Math.hypot(ctx.player.pose.x - cat.now.x, ctx.player.pose.z - cat.now.z) > LEAVES) {
        isHeld = false;
        playing.stop();
      }
      quiet = playing?.isOn ? QUIET.stroke : Math.max(0, quiet - dt);
      cat?.highlight(isMarked && quiet === 0);
      bend(ctx, dt);
    },
  };
}
