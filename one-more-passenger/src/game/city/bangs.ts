import { EVERYBODY } from '../../core/data/act4.ts';
import { STREAK } from '../../core/data/text.ts';
import { CITY_SHOUT, SLIP_OUT } from '../../core/data/text4.ts';
import type { RuleId } from '../../core/acts/cityrules.ts';
import type { Game, GameEvent } from '../../core/index.ts';
import type { PropKind } from '../../render/fx/index.ts';
import { INK, mix, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { LANE } from '../../render/scene.ts';
import type { Hud } from '../../ui/index.ts';
import { SCALE } from '../camera.ts';
import { type Plates, type Row, sizeOf } from '../plates.ts';
import type { Sound } from '../sound.ts';
import type { Spot, Stage } from '../stage.ts';
import type { Feel } from './feel.ts';
import type { Colossus } from './giant.ts';
import type { Lead } from './lead.ts';
import type { Shots } from './shots.ts';
import { HITS, type Tools } from './tools.ts';

/** What rolls out of each of them when it is spat out. */
const SPILLS: Readonly<Record<string, readonly PropKind[]>> = {
  ferry: ['simit', 'cap', 'simit', 'strawhat', 'bag', 'simit', 'suitcase', 'cap', 'simit'],
  market: ['bag', 'shoe', 'heel', 'melon', 'shoe', 'bag', 'heel', 'melon', 'shoe', 'bag'],
  wedding: ['heel', 'cap', 'heel', 'strawhat', 'shoe', 'heel', 'shoe', 'bag'],
  campus: ['cap', 'bag', 'shoe', 'cap', 'suitcase', 'cap', 'simit', 'bag'],
  hamam: ['shoe', 'shoe', 'shoe', 'shoe', 'heel', 'shoe', 'bag'],
  stadium: ['cap', 'shoe', 'cap', 'cap', 'simit', 'cap', 'shoe', 'cap', 'cap', 'strawhat', 'cap'],
  factory: ['cap', 'spring', 'hubcap', 'cap', 'spring', 'cap', 'hubcap', 'spring', 'cap'],
  ministry: ['suitcase', 'bag', 'suitcase', 'cap', 'suitcase', 'shoe', 'suitcase', 'bag'],
  airliner: ['suitcase', 'suitcase', 'suitcase', 'bag', 'suitcase', 'strawhat', 'suitcase', 'suitcase'],
  tower: ['seat', 'shoe', 'seat', 'melon', 'bag', 'seat', 'heel', 'seat', 'suitcase'],
};

/** Where nothing else says how many a good one was: there `gesture` does it. */
const COUNTS: ReadonlySet<string> = new Set<RuleId>(['slosh', 'carpet', 'soap', 'stamps', 'jetlag', 'floors', 'asleep']);

/** What happens in Act IV, for the eye: what `Show` is for the acts before. The words stand in the sky over the giant, never on its face. */
export class Bangs {
  private readonly later: { at: number; fn: () => void }[] = [];
  private time = 0;
  /** Seconds that the camera still stays away: see `City.before`. */
  sigh = 0;

  constructor(
    private readonly stage: Stage,
    private readonly hud: Hud,
    private readonly sound: Sound,
    private readonly giant: Colossus,
    private readonly feel: Feel,
    private readonly shots: Shots,
    private readonly tools: Tools,
    private readonly lead: Lead,
    private readonly plates: Plates,
    private game: Game,
  ) {}

  reset(game: Game): void {
    this.game = game;
    this.later.length = 0;
    this.sigh = 0;
    this.slip = null;
  }
  after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }

  /** The quarter is empty, and its windows are dark. */
  private nobody(): void {
    const { stage, sound } = this;
    const here = this.game.city?.map.find((p) => p.state === 'here');
    if (!here) return;
    this.after(0.75, () => {
      const v = stage.app.visible;
      const x = Math.max(v.x + v.width * 0.24, v.x + 380);
      stage.fx.stamp(CITY_SHOUT.emptied, x, v.y + v.height * 0.47, { grade: 3, size: 0.6, hold: 1.5, tilt: -0.08, sub: here.name });
      stage.shake.add(0.3);
      sound.play('fanfare', { tier: 2, gain: -2 });
    });
  }

  /** The lips, on the lane; `angle` points out of them. */
  private get door(): { x: number; y: number; angle: number; half: number } {
    const { crowd } = this.stage;
    const o = crowd.opening('door')!;
    const l = this.stage.lane(o.cx, o.cy);
    return { x: l.x, y: l.y, angle: Math.atan2(o.ny, o.nx), half: (o.gap / 2) * SCALE };
  }
  /** In the sky before the lips, on the screen: for praise. */
  sky(wide: number): Spot {
    const { stage, giant, hud, shots } = this;
    const v = stage.app.visible;
    const h = this.door;
    const at = stage.toScreen(h.x, h.y);
    const top = giant.top;
    const x = Math.max(v.x + wide / 2 + 40, Math.min(at.x - 250, shots.fit.door + (v.width - 1920) * 0.15 - 250));
    const least = v.y + 340 * hud.scale;
    return { x, y: Math.max(least, Math.min(at.y - 250, top - 40)) };
  }

  /** Air comes out of the lips: clouds. The curls that a small bus breathes would be snakes at this size. */
  private poof(k: number): void {
    const h = this.door;
    const { fx } = this.stage;
    for (let i = 0; i < 6; i++) {
      const s = (i / 5) * 2 - 1;
      fx.dust(h.x - Math.sin(h.angle) * h.half * 0.7 * s, h.y + Math.cos(h.angle) * h.half * 0.7 * s, h.angle + 0.7 * s, k * (1.2 - 0.3 * Math.abs(s)));
    }
  }

  // -------------------------------------------------------------------------------------------------------------- the core says

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    const { stage, hud, giant, feel, sound } = this;
    const { fx, camera, warp, rig, street, dough } = stage;
    const h = this.door;
    this.lead.note(e);
    switch (e.type) {
      case 'took':
        giant.view?.shove(0.16);
        break;
      case 'putBack':
        giant.view?.shove(-0.2);
        break;
      case 'shoved': {
        const { shove } = e;
        const you = shove.by === 'you';
        const perfect = shove.grade === 'perfect';
        const n = shove.streak;
        const rough = 1 - shove.quality;
        const f = Math.min(1.1, this.game.live().fill);
        const none = shove.parties.length === 0;
        rig.sway.kick(60 * (0.6 + rough + f));
        rig.sag.kick(90 * (0.4 + rough * f));
        rig.tilt.kick(0.05 * (0.5 + 1.6 * rough) * (0.5 + f));
        dough.shove('door', (you ? 1 : 0.6) * (0.6 + 0.9 * rough + 0.3 * f));
        street.pop();
        giant.bitten(you ? shove.charge * (perfect ? 1 : 0.7) : 0.4);
        const { still } = this;
        const word = perfect && you && !none && !still ? (n < 2 ? 'POP!' : n <= STREAK.length + 1 || n % 3 === 0 ? STREAK[Math.min(STREAK.length - 1, n - 2)] : undefined) : undefined;
        const size = 0.8 + 0.02 * Math.min(8, n);
        const at = this.sky(word ? fx.wordSize(word).w * size : 100);
        if (still) this.poof(1.2);
        else fx.pop(h.x, h.y, shove.grade, { angle: h.angle, word, size: perfect ? 0.72 : 1, wordSize: size, at });
        if (!you) break;
        camera.kick(perfect ? 1.5 : shove.grade === 'good' ? 0.7 : -0.6, h.x, h.y);
        if (still) break;
        if (perfect) warp.hitStop(0.035);
        else if (shove.grade === 'dull') warp.hitStop(0.045);
        hud.shake(shove.grade === 'dull' ? 0.55 : 0.3);
        if (shove.grade === 'dull') {
          // It was the wrong moment: it says so with all of its face.
          giant.view?.shove(-0.55);
          const p = giant.mouth;
          if (p) fx.drops(...stage.laneOf(p.x, p.y - 90), 7, -Math.PI / 2, 1.6, 520, 1);
        }
        // One sees what the trick of the place is good for: so many. At the wedding with every shove, for there it grows; elsewhere if it was worth it.
        const people = shove.parties.reduce((sum, p) => sum + p.people, 0);
        const rule = this.game.city?.rules[0];
        const times = people / this.game.live().unit;
        if (rule === 'band' ? people > 0 : COUNTS.has(rule ?? '') && times > 1.5) {
          const lips = stage.toScreen(h.x, h.y);
          fx.fareNumber(lips.x - 130, lips.y - 210, people, { size: 0.46 + 0.14 * Math.min(3.4, times), coin: false, hold: 0.7 });
        }
        if (shove.applause > 0) this.after(0.09, () => fx.fareNumber(at.x + 20, at.y + 78, shove.applause, { size: 0.5, hold: 0.55 }));
        break;
      }
      case 'swallowed': {
        const { whole, coins, go, goes } = e;
        const { still } = this;
        warp.hitStop(still ? 0.16 : whole ? 0.07 : 0.03);
        if (still) this.after(0.05, () => warp.slow(0.4, 0.9));
        camera.kick(whole ? 2.4 : 1.2, h.x, h.y);
        stage.shake.add(whole ? 0.5 : 0.25);
        dough.jolt(0.9, 0.2, 1);
        dough.belly!.bump(whole ? 420 : 200);
        this.poof(1.5);
        // The cannon has been waiting for this.
        if (whole && !still && this.game.state.parts['confetti']) this.after(0.1, () => {
          hud.bolted.hop('confetti', 3);
          fx.confetti(150);
          sound.play('fanfare', { tier: 1, gain: -4 });
        });
        if (coins > 0) {
          const { purse } = hud;
          purse.expect(coins);
          this.after(0.55, () => {
            purse.land(coins);
            purse.settle();
          });
        }
        if (!still) this.after(0.06, () => {
          const v = stage.app.visible;
          const [x, y] = [v.x + v.width * 0.36, v.y + v.height * 0.5];
          fx.stamp(CITY_SHOUT.swallowed, x, y, { grade: e.last ? 3 : 2, size: whole ? 0.86 : 0.56, sub: goes > 1 ? `${go}/${goes}` : undefined, hold: 0.62, tilt: -0.05 });
          if (coins > 0) fx.fareNumber(x + 40, y + 150, coins, { size: 0.62, hold: 0.7 });
        });
        break;
      }
      case 'packed': {
        // Now there is room: the whole bus lets go of its breath, and one should see all of it.
        this.sigh = 1.2;
        if (this.game.city?.giant === null && !this.game.night) this.nobody();
        this.shots.quick = false;
        rig.sag.kick(-300);
        dough.sigh(1);
        this.poof(1.8);
        break;
      }
      case 'jam': {
        stage.shake.add(0.5);
        hud.shake(1);
        rig.sag.kick(260);
        const v = stage.app.visible;
        this.after(1.05, () => fx.stamp(CITY_SHOUT.jam, v.x + v.width * 0.36, v.y + v.height * 0.42, { grade: 2, size: 0.8, hold: 0.9, tilt: 0.05 }));
        break;
      }
      case 'burst': {
        const kind = giant.kind ?? 'ferry';
        warp.hitStop(0.07);
        this.after(0.16, () => warp.slow(0.5, 0.35));
        fx.burst(h.x - 60 / stage.zoom, h.y, {
          rx: h.half * 1.6, ry: h.half * 1.3, ground: LANE, depth: 74, props: SPILLS[kind] ?? 9, power: 1,
          onLand: (p, speed) => speed > 200 && sound.play('step', { x: stage.toScreen(p.x, 0).x, gain: -5 }),
        });
        camera.kick(-4, h.x, h.y);
        stage.shake.add(1);
        rig.sway.kick(520);
        rig.sag.kick(-300);
        dough.belly!.bump(-500);
        dough.jolt(0.8, 0.4, -1.4);
        hud.burst();
        if (e.coins > 0) {
          const { purse } = hud;
          purse.expect(e.coins);
          this.after(2.4, () => {
            purse.land(e.coins);
            purse.settle();
          });
        }
        street.burst(stage.real(h.x).x);
        break;
      }
      case 'spatOut':
        if (e.people > 0) this.slip = { t: 0, people: e.people, back: e.back, again: false };
        break;
      case 'walkedBack':
        if (this.slip) Object.assign(this.slip, { t: 0, again: true });
        break;
      case 'stamped':
        feel.stamp(e.u, e.v, true);
        this.after(0.07, () => {
          giant.view?.thump(e.u, e.v, e.on ? 1 : 0.6);
          stage.shake.add(e.on ? 0.12 : 0.05);
          if (e.on) {
            const p = giant.on(e.u, e.v);
            if (p) fx.tick(...stage.laneOf(p.x, p.y - 30), -Math.PI / 2, 50 / stage.zoom, 1);
          }
        });
        break;
      case 'gesture':
        this.gesture(e.what, e.n, e.people);
        break;
      case 'cue': {
        if (e.cue !== 'shout') break;
        // "Everybody breathe out!" The whole bus does, and so does whoever is stuck in the door.
        const { at } = hud.horn;
        hud.horn.blow();
        fx.shout(...stage.laneOf(at.x - 100 * at.scale, at.y), Math.PI, 760 / stage.zoom, 6);
        stage.shake.add(0.35);
        camera.kick(1.2, h.x, h.y);
        this.after(0.2, () => {
          dough.sigh(1);
          rig.sag.kick(-180);
          this.poof(1.7);
          giant.view?.shove(-0.3);
        });
        break;
      }
      default:
    }
  }

  /** What the last burst has cost in people: thrown out, back in, and to be shoved in once more. Beside the slip over the purse, which says it in money. */
  private slip: { t: number; people: number; back: number; again: boolean } | null = null;
  private account(dt: number): void {
    const { slip, hud, plates, stage } = this;
    if (!slip) return;
    slip.t += dt;
    // Once they are back there is time to read it, unless the hand is at work again.
    if (slip.again && slip.t > (this.game.bus.hand ? 2.6 : 4.5)) {
      this.slip = null;
      return plates.hide('burst');
    }
    if (!slip.again && slip.t < 0.7) return;
    const s = hud.scale;
    const n = (x: number): string => x.toLocaleString('en-US');
    const rows: Row[] = [{ text: SLIP_OUT.out, size: 27, right: n(slip.people), struck: true, rightColor: TOMATO }];
    if (slip.again) {
      rows.push({ text: SLIP_OUT.back, size: 27, right: `+${n(slip.back)}`, rightColor: mix(TURQUOISE, INK, 0.35) });
      if (slip.people > slip.back) rows.push({ text: SLIP_OUT.gone, size: 34, right: n(slip.people - slip.back), rightColor: TOMATO });
    }
    const wide = sizeOf({ rows, least: 360 }).w * s;
    const { x, y, height } = hud.count.rect;
    plates.show('burst', { rows, least: 360, x: Math.max(stage.app.visible.x, x + hud.count.rect.width / 2 - wide / 2), y: y + height + 30 * s, rot: 0.012 });
  }

  /** Everybody but one: this number stands alone. No praise, no coins, no shouting; for a moment the whole picture holds its breath with it. */
  private get still(): boolean {
    return !this.game.night && this.game.live().people >= EVERYBODY - 1;
  }

  private gesture(what: string, n: number, people?: number): void {
    const { stage, hud, giant, feel } = this;
    const { fx, rig } = stage;
    const { view } = giant;
    const h = this.door;
    const face = giant.mouth;
    const drops = (count: number): void => {
      if (face) fx.drops(...stage.laneOf(face.x, face.y - 80), count, -Math.PI / 2, 1.7, 560, 1.1);
    };
    // Something has got a few more in without the hand.
    const more = (part: string, late = 0): void => {
      if (late > 0) return this.after(late, () => more(part));
      hud.bolted.hop(part, 2.4);
      giant.bitten(0.45);
      fx.pop(h.x, h.y, 'good', { angle: h.angle, size: 0.7 });
      if (people) {
        const at = stage.toScreen(h.x, h.y);
        fx.fareNumber(at.x - 130, at.y - 210, people, { size: 0.5, coin: false, hold: 0.5 });
      }
    };
    switch (what) {
      case 'rolls':
        view?.shove(-1.3);
        drops(10);
        stage.shake.add(0.25);
        break;
      case 'rug':
        view?.shove(-0.9);
        drops(8);
        break;
      case 'crest':
        view?.shove(1.4);
        stage.shake.add(0.3);
        break;
      case 'lap':
        // One counts along: every round is worth more than the last.
        rig.sag.kick(50 + 30 * n);
        stage.shake.add(0.1 * n);
        view?.shove(0.3 * n);
        {
          // So many would go in if one let go on the next beat.
          const worth = Math.round(this.game.city?.bite ?? 0);
          const lips = stage.toScreen(h.x, h.y);
          if (worth > 0) this.after(0.12, () => fx.fareNumber(lips.x - 200, lips.y - 200, worth, { size: 0.45 + 0.17 * Math.min(4, n), coin: false, hold: 0.9 }));
          const at = giant.on(0.55, -0.1);
          if (at) fx.stamp(CITY_SHOUT.laps[Math.min(n, CITY_SHOUT.laps.length) - 1]!, at.x, at.y - 70 * hud.scale, { grade: n > 2 ? 3 : 2, size: 0.66 + 0.06 * Math.min(4, n), hold: 0.5, tilt: n % 2 ? -0.05 : 0.05 });
        }
        break;
      case 'breaks':
        view?.shove(-0.8);
        drops(12);
        break;
      case 'wakes':
        view?.shove(-1);
        stage.shake.add(0.3);
        drops(12);
        if (face) fx.shout(...stage.laneOf(face.x, face.y), -Math.PI / 2, 420 / stage.zoom, 4);
        break;
      case 'faster':
        if (face) for (let i = 0; i < 3 + n; i++) fx.note(...stage.laneOf(face.x + 90 * i - 60, face.y - 170 - 40 * (i % 2)), 1.1, 0.1 * i);
        break;
      case 'stumbles':
        view?.shove(-0.7);
        drops(8);
        break;
      case 'slipped':
        view?.shove(-1.2);
        fx.drops(h.x, h.y + h.half * 0.6, 12, h.angle, 1, 700, 1.2);
        break;
      case 'crowded':
        // Two loads fall out again, and one sees that they are many.
        view?.shove(-0.9);
        stage.shake.add(0.3);
        drops(10);
        fx.dust(h.x, h.y + h.half, Math.PI - 0.5, 1.4);
        if (people) {
          const at = stage.toScreen(h.x, h.y);
          fx.fareNumber(at.x - 230, at.y + 60, -people, { size: 0.6, coin: false, hold: 0.7 });
        }
        break;
      case 'unstamped':
        // Nobody gets in without, and it says where they are wanted.
        this.lead.refuse();
        view?.shove(-1.3);
        stage.shake.add(0.3);
        drops(6);
        break;
      case 'stacks': {
        // They are in the door, but not in yet: so many wait there.
        fx.dust(h.x, h.y + h.half, h.angle + 0.4, 1);
        const at = stage.toScreen(h.x, h.y);
        if (people) fx.fareNumber(at.x - 190, at.y - 120, people, { size: 0.55 + 0.25 * n, coin: false, hold: 0.7 });
        break;
      }
      case 'whistle':
        feel.blow();
        if (!people && n <= 0) break;
        giant.bitten(1.5);
        stage.shake.add(0.5);
        stage.camera.kick(2, h.x, h.y);
        fx.pop(h.x, h.y, 'perfect', { angle: h.angle, size: 0.9 });
        if (people) {
          const at = this.sky(300);
          fx.fareNumber(at.x, at.y, people, { size: 0.9, coin: false, hold: 0.8 });
        }
        break;
      case 'clerk': {
        const at = feel.clerk();
        this.after(0.07, () => view?.thump(at.u, at.v, 0.5));
        break;
      }
      case 'folds':
        view?.kick(giant.pose.x, giant.pose.y - 500, 0, 500);
        rig.sag.kick(40);
        stage.shake.add(0.1);
        break;
      case 'puffs':
        view?.kick(giant.pose.x, giant.pose.y - 500, 0, -400);
        break;
      case 'springs':
        feel.spring();
        stage.shake.add(0.6);
        stage.camera.kick(-2, h.x, h.y);
        drops(14);
        break;
      case 'lifts':
        this.tools.work('crane');
        more('crane', HITS.crane);
        break;
      case 'knocks':
        this.tools.work('ball');
        more('wrecking-ball', HITS.ball);
        this.after(HITS.ball, () => stage.shake.add(0.2));
        break;
      case 'winds':
        more('windmill');
        break;
      case 'slides':
        more('soap-bucket');
        break;
      case 'tows':
        more('tow-rope');
        break;
      case 'pops':
        hud.bolted.hop('air-bag', 3);
        view?.shove(-1.5);
        stage.shake.add(0.6);
        rig.sag.kick(-260);
        break;
      default:
    }
  }

  /** It has come down on the street. */
  land(force: number): void {
    const { stage, giant, sound } = this;
    const { view, pose } = giant;
    if (!view) return;
    const [l, , r] = view.art.box;
    const at = giant.see({ x: pose.x + (l + r) / 2, y: 0 });
    for (const [k, a] of [[-0.4, Math.PI + 0.3], [0.4, -0.3]] as const) fxDust(stage, at.x + k * (r - l) * giant.unit, a, force);
    stage.shake.add(0.16 * force);
    sound.play('thud', { force: 0.35 + 0.4 * force, size: 3, x: at.x, oof: false, gain: -3 });
  }

  /** The long beat, seen: the lips let go of a cloud. */
  private breathe(): void {
    const { breath, bus, city } = this.game;
    // Jet-lagged ones have a night of their own, and then it is theirs that counts at the door: bus and giant blow together.
    const theirs = city?.rules.includes('jetlag') ? city.rule.phase : undefined;
    const eighth = Math.floor((theirs ?? breath.phase) * 9);
    if (eighth !== this.beat && eighth === 6 && bus.phase === 'board' && bus.scream === null) {
      this.poof(0.45 + 0.5 * Math.min(1, this.game.live().fill));
      const { mouth, state } = this.giant;
      if (theirs !== undefined && mouth && state === 'stands') for (let i = 0; i < 4; i++) this.stage.fx.dust(...this.stage.laneOf(mouth.x - 20, mouth.y + 10), Math.PI - 0.6 + 0.4 * i, 1.7);
    }
    this.beat = eighth;
  }
  private beat = 0;

  frame(dt: number): void {
    this.breathe();
    this.time += dt;
    this.sigh = Math.max(0, this.sigh - dt);
    this.account(dt);
    for (let i = this.later.length - 1; i >= 0; i--) if (this.time >= this.later[i]!.at) this.later.splice(i, 1)[0]!.fn();
  }
}

/** Dust at a place of the screen's street. */
function fxDust(stage: Stage, x: number, angle: number, force: number): void {
  const [lx] = stage.laneOf(x, 900);
  for (let i = 0; i < 3; i++) stage.fx.dust(lx, LANE - 6, angle + 0.12 * i, 0.8 + force);
}
