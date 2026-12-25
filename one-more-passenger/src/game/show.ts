import { ACT4 } from '../core/data/act4.ts';
import { BEAT, CRAM, FILLS, SHOUT, SLICK, STREAK } from '../core/data/text.ts';
import { INSIDE_SHOUT } from '../core/data/text3.ts';
import type { Game, GameEvent, Receipt, Shove } from '../core/index.ts';
import { Rng } from '../engine/rng.ts';
import type { PropKind, Vent } from '../render/fx/index.ts';
import { PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { LANE } from '../render/scene.ts';
import { Chalk } from '../ui/chalk.ts';
import type { Hud } from '../ui/index.ts';
import { commas } from '../ui/model.ts';
import { hash } from '../ui/kit.ts';
import { JOINT, SCALE } from './camera.ts';
import { coachOf } from './coach.ts';
import type { Person } from './crowd.ts';
import { FLOOR } from './shape.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import { beat, type Ground, type Spot, type Stage } from './stage.ts';

/** What flies out of a burst, and what goes wrong on top. No two in a row are alike. */
interface Mishap {
  props: readonly PropKind[];
  /** Slow motion for the first moment. */
  slow?: number;
  power?: number;
}
const MISHAPS: readonly Mishap[] = [
  { props: ['cap', 'strawhat', 'shoe', 'suitcase', 'simit', 'simit', 'melon', 'cap', 'heel', 'hubcap', 'spring', 'bag'] },
  { props: ['strawhat', 'cap', 'cap', 'strawhat', 'cap', 'strawhat', 'cap', 'strawhat', 'cap', 'cap', 'spring', 'strawhat', 'cap'], slow: 0.35 },
  { props: ['melon', 'melon', 'melon', 'melon', 'melon', 'shoe', 'cap', 'hubcap', 'spring', 'melon'], power: 1.15 },
  { props: ['simit', 'simit', 'simit', 'simit', 'simit', 'simit', 'simit', 'simit', 'cap', 'heel', 'spring', 'simit', 'simit'] },
  { props: ['seat', 'spring', 'spring', 'spring', 'hubcap', 'hubcap', 'seat', 'cap', 'shoe', 'spring', 'spring'], power: 1.2 },
  { props: ['suitcase', 'suitcase', 'bag', 'bag', 'suitcase', 'shoe', 'heel', 'cap', 'bag', 'hubcap', 'suitcase'], slow: 0.4 },
  { props: ['shoe', 'heel', 'shoe', 'heel', 'shoe', 'heel', 'shoe', 'heel', 'shoe', 'cap', 'spring', 'shoe'] },
];

const ATTIC = /^(door|rear|skirt)/;
const OF_THE_CITY = new Set<string>(ACT4.parts.map((p) => p.id));

/** The fares walk along this many heads at most. */
const HEADS = 26;

/** What happens, for the eye: it hears the core and tells effects, signs, camera and springs. Everything that goes on is in `frame`. */
export class Show {
  private readonly rng: Rng;
  private mishaps: number[] = [];
  /** Of the hands that pass coins on: those in the dough, by number. */
  private cells: number[] = [];
  private readonly path = new Float32Array((HEADS + 1) * 2);
  private chain: Person[] = [];
  private paying = false;
  private vents: Vent[] = [];
  private beat = -1;
  private time = 0;
  private bolts: (() => void)[] = [];
  private readonly later: { at: number; fn: () => void }[] = [];
  /** The step of the coins, for their notes. */
  private hop = 0;
  /** Money that lies in the street after a burst. */
  private spilt = 0;
  private roll = 0;
  /** Seconds since the picture was built. */
  private settled = 0;
  /** Where the bought hand waits. */
  helper: () => Spot = () => ({ x: 90, y: 620 });

  constructor(
    private readonly stage: Stage<Ground>,
    private readonly hud: Hud,
    private readonly sound: Sound,
    private readonly speech: Speech,
    private game: Game,
    seed = 21,
  ) {
    this.rng = new Rng(seed);
    // Words lie over the hand and over what flies about.
    if (stage.level === 0) stage.fx.over.addChild(hud.words);
  }

  /** Bolt on what is there already. */
  reset(game: Game): void {
    this.game = game;
    this.fit();
    this.later.length = 0;
    this.chain = [];
    this.paying = false;
    this.spilt = 0;
    this.settled = 0;
    this.stage.fx.clear();
  }

  /** Everything that is owned in its place. Also when an act wants to have it otherwise. */
  fit(): void {
    for (const off of this.bolts) off();
    this.bolts = [];
    for (const [id, level] of Object.entries(this.game.state.parts)) if (level > 0) this.bolt(id);
  }

  /** Somebody else shouts already. */
  loud: () => boolean = () => false;

  private bolt(id: string): void {
    const slot = this.game.book.parts.get(id)?.slot ?? 'belly.mid';
    // In Act IV whole buildings go in at the door. What used to hang about there is in the attic.
    if (this.game.city && ATTIC.test(slot) && !OF_THE_CITY.has(id)) return;
    // The welder's patch is the same one however often it is widened.
    const off = this.hud.bolted.bolt(this.stage.rig.bus, id, slot);
    if (off) this.bolts.push(off);
  }

  /** Thrown on in passing: it was on the house. */
  gift(id: string): void {
    const { stage, hud } = this;
    this.bolt(id);
    const slot = this.game.book.parts.get(id)?.slot ?? 'belly.mid';
    const s = hud.bolted.spot(stage.rig.bus, id, slot);
    if (!s) return;
    const l = stage.onBus(s.x, s.y);
    const at = stage.toScreen(l.x, l.y);
    stage.fx.pop(l.x, l.y, 'good', { angle: -Math.PI / 2 });
    stage.fx.sparkle(at.x, at.y, 60);
    stage.rig.sag.kick(60);
    this.sound.play('rivet', { x: at.x, gain: -3 });
    this.sound.play('press', { x: at.x, gain: 2 });
  }

  after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }

  /** A curl of breath out of every hole. At the size of the city they would be snakes: there it comes out in clouds, see `Bangs`. */
  private puff(strength: number): void {
    if (!this.game.city) this.stage.fx.huffs(this.vents, strength);
  }
  private hole(id: string): { x: number; y: number; angle: number; half: number; nx: number; ny: number } {
    const { crowd } = this.stage;
    const o = crowd.opening(id) ?? crowd.opening('door')!;
    const l = this.stage.lane(o.cx, o.cy);
    return { x: l.x, y: l.y, angle: Math.atan2(o.ny, o.nx), half: (o.gap / 2) * SCALE, nx: o.nx, ny: o.ny };
  }
  private get middle(): { x: number; y: number } {
    const { body } = this.stage.crowd;
    return this.stage.lane(-body.w / 2, FLOOR - body.h / 2);
  }

  /** A shove went in: the bus rocks, faces turn, and you see whether it was a cork or a mattress. */
  private thump(hole: string, quality: number, weight = 1): void {
    const { crowd, rig } = this.stage;
    const o = crowd.opening(hole) ?? crowd.opening('door')!;
    const f = Math.min(1.1, this.game.live().fill);
    const rough = (1 - quality) * weight;
    const [x, y] = [o.cx - 20 * o.nx, o.cy - 20 * o.ny];
    rig.sway.kick(130 * -o.nx * (0.6 + rough + f));
    rig.sag.kick(120 * (0.4 + Math.max(0, -o.ny) + rough * f));
    rig.tilt.kick(0.16 * (0.5 + 1.6 * rough) * (0.5 + f));
    crowd.world.impulse(x, y, 260 + 260 * f, (150 + 330 * rough) * (0.4 + f), 0);
    this.stage.dough.shove(hole, weight * (0.5 + 0.9 * rough + 0.3 * f));
    crowd.acting.happen(crowd.inside, x, y, 150 + 430 * rough * f + 90 * f, rough > 0.5 ? 'shocked' : 'squeezed', 0.3 + 0.5 * rough);
  }

  // -------------------------------------------------------------------------------------------------------------- the core says

  note(e: GameEvent): void {
    if (('level' in e ? e.level : 0) !== this.stage.level) return;
    // In the city whole buildings go in and out: `city/bangs.ts`.
    if (this.game.city && (e.type === 'shoved' || e.type === 'burst')) return;
    const { stage, hud } = this;
    const { fx, camera, warp, rig, street, crowd } = stage;
    switch (e.type) {
      case 'shoved': {
        const { shove } = e;
        const h = this.hole(shove.opening);
        const you = shove.by === 'you';
        const perfect = shove.grade === 'perfect';
        const n = shove.streak;
        this.thump(shove.opening, shove.quality, you ? 1 : 0.6);
        street.pop();
        let word: string | undefined;
        if (perfect && you) word = n < 2 ? SHOUT.perfect : n <= STREAK.length + 1 || n % 3 === 0 ? STREAK[Math.min(STREAK.length - 1, n - 2)] : undefined;
        const air = this.air(h, word, 0.74 + 0.03 * Math.min(8, n));
        fx.pop(h.x, h.y, shove.grade, { angle: h.angle, word, size: perfect ? 1 + 0.03 * Math.min(8, n) : 1, wordSize: air.size, at: air.word });
        if (you) {
          camera.kick(perfect ? 1.1 : shove.grade === 'good' ? 0.5 : -0.5, h.x, h.y);
          if (perfect) warp.hitStop(0.035);
          else if (shove.grade === 'dull' && shove.shock > 0.12) warp.hitStop(0.05);
          hud.shake(shove.grade === 'dull' ? 0.55 : 0.3);
        }
        if (word) {
          const { w, h: high } = fx.wordSize(word);
          // It hangs askew, and swings a little.
          const tilt = 12 + w * air.size * 0.09;
          this.praise = { at: this.time, box: { x: air.word.x - (w * air.size) / 2 - 10, y: air.word.y - (high * air.size) / 2 - tilt, width: w * air.size + 20, height: high * air.size + 2 * tilt } };
        }
        if (you) this.tell(shove, n);
        if (shove.applause > 0) this.applaud(n, shove.applause, shove.opening, air.coins);
        break;
      }
      case 'cue':
        this.cue(e.cue, e.from, e.party?.id);
        break;
      case 'scream':
        hud.shake(0.8);
        // The last moment is a long one: time for a hand to get from the door to the cord.
        warp.slow(0.7, 0.62, 0.2);
        break;
      case 'rescued': {
        const c = this.middle;
        const eye = rig.bus.spot('cab.mirror');
        const at = stage.toScreen((eye.x + rig.x) * SCALE + JOINT, eye.y * SCALE + LANE);
        const mid = stage.toScreen(c.x, c.y);
        warp.hitStop(0.12);
        if (e.part === 'inside') {
          // It was no charm, it was a parcel. Whoever has made it is in there, and reads it there.
          const v = stage.app.visible;
          const far = this.speech.far;
          this.after(far ? 1.25 : 0.3, () => this.game.bus.phase !== 'burst' && fx.stamp(INSIDE_SHOUT.inTime, far ? v.x + v.width * 0.56 : mid.x, far ? v.y + 330 * hud.scale : mid.y - 60, { grade: 3, size: 0.64, hold: 0.9, tilt: -0.05 }));
        } else {
          fx.sparkle(at.x, at.y, 120);
          // First the eye, then the word under it.
          // Unless it has given way after all in the meantime.
          this.after(0.3, () => this.game.bus.phase !== 'burst' && fx.stamp(SHOUT.saved, mid.x, mid.y + 210 * stage.zoom, { grade: 2, size: 0.6, hold: 0.75, tilt: -0.04 }));
        }
        // The belly lets go of its breath and drops back on its springs.
        rig.sag.kick(-380);
        rig.sway.kick(160);
        crowd.world.impulse(-crowd.body.w / 2, FLOOR - crowd.body.h / 2, crowd.body.w, -260, 0);
        this.puff(1.6);
        hud.shake(1.2);
        break;
      }
      case 'burst':
        this.burst(e.people, e.coins);
        break;
      case 'paid':
        this.pay(e.receipt);
        break;
      case 'folding':
        this.wrap(e.receipt);
        break;
      case 'folded':
        this.unwrap(e.parcel.people, e.size, e.coins);
        break;
      case 'phase':
        this.phase(e.phase);
        break;
      case 'bought':
        this.bought(e.part, e.owned);
        break;
      case 'haggled': {
        hud.shelf.shake(1);
        for (let i = 0; i < 4; i++) fx.clap(this.middle.x - 180 + 120 * i, this.middle.y - 60 + 40 * hash(i), 0.9, 0.1 * i);
        break;
      }
      case 'record':
        break;
      default:
    }
  }

  /**
   * Where praise stands, on the screen: in the free air before an opening, the money next to the word. Neither lies on a face, nor on the
   * number, which is just changing, nor on the cord: rather on the hand, which has nothing to do for a moment.
   */
  private air(h: { x: number; y: number; angle: number }, word: string | undefined, most: number): { word: Spot; coins: Spot; size: number } {
    const { stage } = this;
    const v = stage.app.visible;
    const at = stage.toScreen(h.x, h.y);
    const up = Math.sin(h.angle) < -0.5;
    const { w, h: high } = word ? stage.fx.wordSize(word) : { w: 1, h: 60 };
    // A long word before a door near the edge of the window is written smaller.
    const size = up ? most : Math.min(most, Math.max(0.46, (at.x - v.x - 60) / w));
    const half = (w * size) / 2;
    const tall = word ? (high * size) / 2 : 0;
    // What hangs above: the board and the signpost are never near.
    // Nor on what is written there for somebody to read.
    const above = [...this.hud.fixed().filter((r) => r.y < 400), ...this.hud.chalk.boxes().map((r) => ({ x: r.x - 14, y: r.y, width: r.width + 28, height: r.height + 16 }))].sort((a, b) => a.y - b.y);
    const under = (x: number, y: number, dx: number, dy: number): number =>
      above.reduce((y, r) => (x + dx > r.x && x - dx < r.x + r.width && y - dy < r.y + r.height ? r.y + r.height + dy : y), y);
    const x = Math.max(v.x + half + 20, at.x + Math.cos(h.angle) * (half + 40));
    let y = Math.max(v.y + 120, at.y - (up ? 130 : 190) * Math.max(0.75, stage.zoom));
    // It is written uphill: its end is higher than its middle.
    if (word && !up) y = under(x, y, half, tall + half * 0.1 + 8);
    // The money stands on its foot, and rises a little.
    const coins = (x: number, y: number): number => under(x, y - 46, 70, 50) + 46;
    if (!word) return { size, word: { x, y }, coins: { x: x - 40, y: coins(x - 40, y) } };
    if (up) return { size, word: { x, y }, coins: { x: x + half + 84, y: y + 6 } };
    const over = { x: x - 6, y: y - tall - 16 };
    // No room above the word: then under it, next to the hand.
    return { size, word: { x, y }, coins: coins(over.x, over.y) === over.y ? over : { x: x - half * 0.38, y: y + tall + 92 } };
  }

  /**
   * To whoever is new: a shove that missed the moment says by which side, and somebody who needs the room of two says that. Each a few times and never one right
   * after the other; whoever has the beat, or does not want it, is left alone.
   */
  private tell(shove: Shove, n: number): void {
    const { stage, hud, game } = this;
    if (stage.level !== 0 || game.belly || game.night) return;
    const s = hud.scale;
    const { misses } = this;
    if (shove.grade === 'dull') {
      const { exhale } = game.breath;
      const side = shove.phase > 0.2 && shove.phase < exhale ? 'early' : 'late';
      const often = misses[side];
      misses.since++;
      if (often < 5 && game.state.stats.trips < 12 && (often < 2 ? misses.since > 1 || often === 0 : misses.since > 3)) {
        misses[side]++;
        misses.since = 0;
        this.slip(BEAT[side][often < 2 ? 0 : 1], this.hole(shove.opening), side === 'early' ? PINK : TOMATO, often < 2 ? 1.7 : 1);
      }
    } else {
      if (n > 0) misses.since = Math.max(misses.since, 1);
      if (this.eased && this.eases <= 6) this.slip(SLICK.now, this.hole(shove.opening), TURQUOISE, 0.9);
    }
    if (this.eased) stage.fx.drops(this.hole(shove.opening).x, this.hole(shove.opening).y, 12, Math.PI, 1.3, 520, 1.1);
    this.eased = false;
    const big = shove.parties.find((p) => p.load / p.people > 1.6);
    if (!big || !hud.count.rect.width) return;
    const told = this.bigs.get(big.kind) ?? 0;
    if (told >= 3) return;
    this.bigs.set(big.kind, told + 1);
    const { at } = hud.count;
    hud.chalk.write('fills', FILLS(Math.round(big.load)), at.x - 40 * s, at.y + 108 * s, { size: 33 * s, plate: SUNFLOWER, pop: true, rot: -0.02 });
    this.after(1.9, () => hud.chalk.wipe('fills'));
  }
  /** A few words on a strip of paper beside the door, for so many seconds: where nothing else hangs, and not on the bus. */
  private slip(words: string, h: { x: number; y: number }, plate: number, hold: number): void {
    const { stage, hud } = this;
    const s = hud.scale;
    const at = stage.toScreen(h.x, h.y);
    const size = 40 * s;
    const wide = Chalk.width(words, size) + 40 * s;
    hud.chalk.wipe('beat');
    const praised = this.time - this.praise.at < 0.7;
    if (praised) hud.keepOff.push(this.praise.box);
    const spot = hud.free(wide, size * 1.7, { x: at.x - wide * 0.5 - 40 * s, y: at.y - 190 * s }, [{ x: at.x - 10 * s, y: at.y - 500, width: 1100, height: 1000 }]);
    if (praised) hud.keepOff.pop();
    hud.chalk.write('beat', words, spot.x + wide / 2, spot.y + size * 1.2, { size, plate, pop: true, rot: -0.04 });
    const n = ++this.notes;
    this.after(hold, () => n === this.notes && hud.chalk.wipe('beat'));
  }
  private notes = 0;
  /** Where the last word of praise stands. */
  private praise = { at: -9, box: { x: 0, y: 0, width: 0, height: 0 } };
  /** The shoehorn has made the next shove easy; and how often it has done so. */
  private eased = false;
  private eases = 0;
  private readonly misses = { early: 0, late: 0, since: 9 };
  /** How often it has been said of each kind that they are big. */
  private readonly bigs = new Map<string, number>();

  /** They clap: hands here and there, and coins that somebody throws. */
  private applaud(streak: number, coins: number, hole: string, at: Spot): void {
    const { stage } = this;
    const { fx, crowd } = stage;
    const list = [...crowd.people.values()].filter((p) => p.role === 'aboard' && !p.entry && p.kind !== 'cat' && p.kind !== 'sleeper');
    // Of the many in the dough anybody may, and more of them do.
    const many = stage.dough.drawn > 20;
    const n = many ? Math.min(22, 3 + 2 * streak) : Math.min(list.length, 1 + streak);
    for (let i = 0; i < n; i++) {
      const p = many ? null : list[this.rng.int(list.length)]!;
      const c = p ? { x: p.bean.x, y: p.bean.y + p.bean.a * 0.55 } : crowd.one(this.rng.int(9999));
      if (!c) continue;
      const at = stage.lane(c.x, c.y);
      const delay = 0.08 + 0.32 * this.rng.next();
      fx.clap(at.x, at.y, 0.95, delay);
      fx.clap(at.x, at.y, 0.95, delay + 0.17);
      if (streak > 4) fx.clap(at.x, at.y, 0.95, delay + 0.34);
    }
    // Those next to the door laugh; from there it spreads with the streak.
    const o = crowd.opening(hole) ?? crowd.opening('door')!;
    crowd.acting.happen(crowd.inside, o.cx, o.cy, streak < 3 ? 1 : 90 + 60 * Math.min(9, streak), streak < 3 ? null : 'paying', 0.55);
    this.after(0.09, () => fx.fareNumber(at.x, at.y, coins, { size: 0.5 + 0.02 * Math.min(10, streak), hold: 0.55 }));
  }

  private cue(cue: string, from: string, party?: number): void {
    const { stage } = this;
    const { fx, rig, crowd } = stage;
    const spot = (a: Parameters<typeof rig.bus.spot>[0]): { x: number; y: number } => {
      const s = rig.bus.spot(a);
      return { x: (s.x + rig.x) * SCALE + JOINT, y: s.y * SCALE + LANE };
    };
    const door = this.hole('door');
    const who = crowd.person(party);
    // (In the city the horn is at the edge of the picture: see `Bangs`.)
    if (cue === 'shout' && this.game.city) return;
    if (cue === 'soothe') {
      if (from === 'tea') {
        const s = spot('cab.nose');
        fx.huffs([{ x: s.x, y: s.y - 60, angle: -1.9, size: 1 }, { x: s.x - 40, y: s.y - 60, angle: -1.3, size: 0.8 }], 1);
      }
      // Quiet runs through them like a wave.
      const at = who?.bean ?? { x: -crowd.body.w / 2, y: FLOOR - crowd.body.h / 2 };
      crowd.acting.happen(crowd.inside, at.x, at.y, 2000, 'calm', 0.8);
      if (who && from !== 'tea' && this.rng.next() < 0.6) this.after(0.4, () => who.role === 'aboard' && this.speech.greet(who));
    } else if (cue === 'sigh') {
      const at = from === 'cologne' ? { x: -crowd.body.w, y: FLOOR - 60 } : (who?.bean ?? { x: -crowd.body.w, y: FLOOR - 100 });
      crowd.acting.happen(crowd.inside, at.x, at.y, 2400, 'exhale', 1.1);
      this.puff(1.35);
      if (from === 'cologne') {
        const s = spot('exhaust');
        fx.drops(s.x, s.y - 60, 14, -1.1, 1.1, 1100, 1.1);
      }
    } else if (cue === 'slick') {
      fx.drops(door.x, door.y + door.half, from === 'sill' ? 5 : 10, Math.PI * 0.75, 1.2, 420, 1);
      if (from === 'shoehorn' && !this.game.belly) {
        // It bows to the door: the next one is for it.
        this.hud.bolted.hop('shoehorn', 2.4);
        this.sound.play('press', { x: stage.toScreen(door.x, door.y).x, gain: 1 });
        this.eased = true;
        if (this.eases++ < 6) this.slip(SLICK.next, door, TURQUOISE, 1.6);
      }
    }
    else if (cue === 'hiccup') {
      rig.sag.kick(-190);
      rig.sway.kick(70);
      const hic = [...crowd.people.values()].find((p) => p.kind === 'hiccupper' && p.role === 'aboard');
      if (hic) {
        crowd.world.impulse(hic.bean.x, hic.bean.y, 220, 240, 0);
        crowd.world.kick(hic.bean.id, 0, -260, 0);
        const at = stage.lane(hic.bean.x, hic.bean.y - hic.bean.a);
        fx.tick(at.x, at.y, -Math.PI / 2, 26, 0.6);
      }
      this.stage.shake.add(0.1);
    } else if (cue === 'shout') {
      const m = this.hud.bolted.middle('megaphone');
      const s = m ? { x: (m.x + rig.x) * SCALE + JOINT, y: m.y * SCALE + LANE } : spot('cab.window');
      fx.shout(s.x - 30, s.y - 6, Math.PI + 0.22, 620);
      crowd.acting.happen(crowd.inside, 0, FLOOR - 200, 2400, 'exhale', 1.3, 2600);
      this.stage.shake.add(0.3);
      this.after(0.2, () => this.puff(1.7));
    } else if (cue === 'tip') {
      const s = from === 'change-tray' ? spot('cab.hood') : spot('bumper');
      const at = stage.toScreen(s.x, s.y - 40);
      const shove = this.game.bus.trip.last;
      fx.fareNumber(at.x, at.y, Math.max(1, Math.round((from === 'change-tray' ? 2 : 4) * this.game.live().sheet.fare * (shove?.parties.length ?? 1))), { size: 0.5 });
      fx.sparkle(at.x, at.y, 40);
    }
  }

  // ------------------------------------------------------------------------------------------------------------------ the trip

  /** The last thing that happened was a burst: what flew off lies in the street. */
  private torn = false;
  private phase(phase: string): void {
    const { stage } = this;
    const { rig, fx, crowd, warp } = stage;
    if (phase === 'pull') warp.slow(1, 0);
    else if (phase === 'ride') {
      rig.tilt.kick(-0.35);
      rig.sway.kick(-160);
      const w = rig.bus.spot('wheel.rear');
      for (let i = 0; i < 6; i++) fx.dust((w.x - 30) * SCALE + JOINT, LANE - 6, Math.PI + 0.2, 1);
    } else if (phase === 'arrive') {
      rig.tilt.kick(0.28);
      rig.sway.kick(120);
      this.chain = [];
    } else if (phase === 'recover' || (phase === 'change' && this.torn)) {
      const { body } = crowd;
      for (let i = 0; i < 5; i++) fx.pop((-body.w * (0.1 + 0.2 * i)) * SCALE + JOINT, (FLOOR - body.h * (0.25 + 0.5 * hash(i))) * SCALE + LANE, 'dull', { angle: -Math.PI / 2 + 0.6 * (i - 2) });
      rig.sag.kick(-420);
      // What was torn off is bolted on again, piece by piece.
      this.hud.bolted.gather((x, y) => {
        rig.sag.kick(40);
        const at = stage.see(x, y);
        fx.sparkle(at.x, at.y, 44);
        this.sound.play('rivet', { x: at.x, gain: -3 });
      });
      const s = stage.see(-body.w * 0.6, FLOOR - body.h * 0.9);
      fx.sparkle(s.x, s.y, 80);
      this.collect();
    }
    this.torn = phase === 'burst';
  }

  private pay(r: Extract<GameEvent, { type: 'paid' }>['receipt']): void {
    const { stage, hud, sound } = this;
    const { fx, crowd, street, rig } = stage;
    rig.sag.kick(160);
    street.pay();
    hud.purse.expect(r.total);
    // What the driver has dreamt of comes true: it falls into the crowd, and there everybody takes out their money.
    const falls = hud.dream.drop(() => {
      const c = this.middle;
      return stage.toScreen(c.x, c.y - 30);
    });
    // From hand to hand, the ones in the middle of the crowd first in reach.
    const riders = [...crowd.people.values()].filter((p) => p.role === 'aboard').sort((a, b) => a.bean.x - b.bean.x);
    const step = Math.max(1, riders.length / HEADS);
    this.chain = [];
    this.cells = [];
    const { dough } = stage;
    if (dough.on) {
      // Through the whole belly, up and down, from the last at the back to the driver.
      for (let i = 0; i < HEADS; i++) {
        const u = 0.96 - (0.92 * i) / (HEADS - 1);
        const at = dough.spot(u, 0.36 + 0.2 * Math.sin(u * 9.5));
        const c = dough.someone(at.x, at.y);
        if (c && c.id !== this.cells.at(-1)) this.cells.push(c.id);
      }
      riders.length = 0;
    }
    for (let i = 0; i < riders.length && this.chain.length < HEADS; i += step) this.chain.push(riders[Math.floor(i)]!);
    this.paying = true;
    this.heads();
    const n = this.chain.length + this.cells.length + 1;
    this.hop = 0;
    let land = 0;
    fx.pay({
      path: this.path.subarray(0, n * 2), count: Math.max(1, r.people), total: r.total, to: hud.purse.mouth,
      onHop: (_, pitch) => {
        if (this.hop++ % 3 === 0) sound.play('coin', { step: Math.floor(pitch * 12), value: 0, gain: -11, x: 700 + 600 * pitch });
      },
      onArrive: (amount, _soFar, pitch) => {
        hud.purse.land(amount);
        sound.play('coin', { step: land++, value: Math.min(1, amount / 200), x: 1600, gain: -1 + 2 * pitch });
      },
      onDone: () => {
        hud.purse.settle();
        sound.play('total', { cram: r.cram, x: 1600 });
        this.paying = false;
      },
    });
    if (r.grade > 0) {
      const words = CRAM[r.grade as 1 | 2 | 3];
      const word = words[this.roll++ % words.length]!;
      const c = this.middle;
      const at = stage.toScreen(c.x, c.y);
      this.after(falls ? 0.44 : 0.16, () => fx.stamp(word, at.x, at.y - 60, { grade: r.grade as 1 | 2 | 3, sub: `×${(r.cram + r.flair).toFixed(1)}`, size: 0.84, hold: 0.7 + 0.12 * r.grade }));
    }
  }

  /** In there nobody pays at the wheel: the load is laced up, and the fares go with it. What was thrown in for good shoves is there at once. */
  private wrap(r: Receipt): void {
    const { stage, hud } = this;
    if (r.people === 0) return;
    stage.rig.sag.kick(120);
    stage.street.pay();
    if (r.tips <= 0) return;
    hud.purse.expect(r.tips);
    hud.purse.land(r.tips);
    hud.purse.settle();
  }
  /** A parcel. It says how many are in it. */
  private unwrap(people: number, size: number, coins: number): void {
    const { stage } = this;
    const { fx, warp } = stage;
    const c = this.middle;
    const at = stage.toScreen(c.x, c.y);
    if (people === 0) return;
    if (coins > 0) this.after(0.5, () => {
      const { purse } = this.hud;
      fx.fareNumber(at.x + 210 * stage.zoom, at.y + 60, coins, { size: 0.6 });
      purse.expect(coins);
      purse.land(coins);
      purse.settle();
    });
    warp.hitStop(0.06);
    stage.shake.add(0.16 + 0.3 * size);
    // First one sees it, then one reads it: under the parcel, which is on its way by then.
    // Two shouts at once are none.
    const stamp = (): void => {
      if (this.loud()) this.after(0.3, stamp);
      else fx.stamp(INSIDE_SHOUT.folded, at.x, at.y + 84 * stage.zoom, { grade: size > 0.7 ? 3 : 2, sub: commas(people), size: 0.56 + 0.16 * size, hold: 0.7 });
    };
    this.after(0.34, stamp);
  }

  /** Where the hands are that pass the coins on, on the screen. */
  private heads(): void {
    const { stage, path } = this;
    let i = 0;
    for (const id of this.cells) {
      const p = stage.dough.cells?.place(id);
      if (p && stage.dough.on) {
        const s = stage.dough.see(p);
        path[i] = s.x;
        path[i + 1] = s.y;
      }
      i += 2;
    }
    for (const p of this.chain) {
      if (p.role === 'aboard' || p.role === 'leaving') {
        const s = stage.see(p.bean.x, p.bean.y);
        path[i] = s.x;
        path[i + 1] = s.y;
      }
      i += 2;
    }
    const d = stage.rig.bus.spot('cab.window');
    const s = stage.toScreen((d.x + stage.rig.x) * SCALE + JOINT, d.y * SCALE + LANE);
    path[i] = s.x - 60;
    path[i + 1] = s.y + 40;
  }

  // ----------------------------------------------------------------------------------------------------------------- the burst

  private burst(people: number, coins: number): void {
    const { stage, hud } = this;
    const { fx, camera, warp, street, rig, crowd } = stage;
    if (this.mishaps.length === 0) {
      this.mishaps = MISHAPS.map((_, i) => i);
      for (let i = this.mishaps.length - 1; i > 0; i--) {
        const j = this.rng.int(i + 1);
        [this.mishaps[i], this.mishaps[j]] = [this.mishaps[j]!, this.mishaps[i]!];
      }
    }
    const m = MISHAPS[this.mishaps.pop()!]!;
    const c = this.middle;
    const { body } = crowd;
    const count = Math.min(m.props.length, 5 + Math.round(people / 5));
    warp.hitStop(0.06);
    // First the flash at full speed, then everybody hangs in the air for a moment.
    this.after(0.17, () => warp.slow(m.slow ?? 0.55, 0.3));
    hud.bolted.scatter(-body.w / 2, FLOOR - body.h / 2);
    fx.burst(c.x, c.y, {
      rx: (body.w / 2) * SCALE * 1.05, ry: (body.h / 2) * SCALE * 1.1, ground: LANE, depth: 74, props: m.props.slice(0, count), power: m.power ?? 1,
      onLand: (p, v) => v > 200 && this.sound.play(p.kind === 'hubcap' ? 'rivet' : 'step', { x: stage.toScreen(p.x, 0).x, gain: -5 }),
    });
    camera.kick(-5, c.x, c.y);
    rig.tilt.kick(0.5);
    hud.burst();
    street.burst(stage.real(c.x).x);
    this.spilt = coins;
    if (coins > 0) hud.purse.expect(coins);
    this.paying = false;
    this.chain = [];
    this.cells = [];
  }

  /** The neighbours bring what has rolled away. */
  private collect(): void {
    const { fx } = this.stage;
    const { purse } = this.hud;
    if (this.spilt <= 0) return void fx.sweep({ to: purse.mouth, total: 0 });
    let step = 0;
    const n = fx.sweep({
      to: purse.mouth, total: this.spilt,
      onArrive: (v) => {
        purse.land(v);
        this.sound.play('coin', { step: step++, value: 0.2, x: 1600, gain: -2 });
      },
    });
    if (n === 0) purse.settle();
    else this.after(1.5, () => purse.settle());
    this.spilt = 0;
  }

  // ---------------------------------------------------------------------------------------------------------------- the garage

  private bought(part: string, owned: number): void {
    const { stage, hud } = this;
    const { rig, fx, crowd } = stage;
    const slot = this.game.book.parts.get(part)?.slot ?? 'belly.mid';
    const to = (): { x: number; y: number; scale: number } => {
      const s = hud.bolted.spot(rig.bus, part, slot);
      if (!s) {
        // The second hand has a place of its own at the edge of the picture.
        if (part === 'second-hand') return { ...this.helper(), scale: 1 };
        const m = stage.toScreen(this.middle.x, this.middle.y);
        return { x: m.x, y: m.y, scale: 1.2 };
      }
      const l = stage.toScreen((s.x + rig.x) * SCALE + JOINT, s.y * SCALE + LANE);
      return { x: l.x, y: l.y, scale: stage.scale };
    };
    hud.purchase(part, to, () => {
      if (owned === 1) this.bolt(part);
      if (part === 'benches') this.clearOut();
      rig.sag.kick(140);
      rig.tilt.kick(0.1);
      const at = to();
      fx.sparkle(at.x, at.y, 80);
      crowd.acting.happen(crowd.inside, -crowd.body.w / 2, FLOOR - crowd.body.h / 2, 900, 'shocked', 0.35);
      stage.shake.add(0.16);
    });
  }

  /** Out of the door with the benches, one after another. They lie in the street until the bus leaves. */
  private clearOut(): void {
    const { fx, shake, rig } = this.stage;
    const h = this.hole('door');
    for (let i = 0; i < 4; i++) {
      this.after(0.12 + 0.13 * i, () => {
        fx.loose.throw('seat', h.x - 30, h.y - 30, -430 - 190 * i - 60 * hash(i), -620 - 170 * hash(i + 5), LANE + 26 + 12 * (i % 3), 0, 1.1);
        fx.pop(h.x, h.y, 'dull', { angle: h.angle, size: 0.8 });
        rig.sway.kick(70);
        shake.add(0.12);
        this.sound.play('thud', { force: 0.5, size: 1.4, x: this.stage.toScreen(h.x, h.y).x, oof: false, gain: -2 });
      });
    }
  }

  /** The belly tells what it has lost: laces, a belt, the old roof of the bus hopping on top. */
  private clothes(board: boolean): void {
    const { stage, sound } = this;
    for (const e of stage.dough.news()) {
      const l = stage.dough.lane(e);
      const at = stage.toScreen(l.x, l.y);
      if (e.what === 'landed') {
        stage.shake.add(0.5);
        stage.fx.dust(l.x - 260, LANE - 6, Math.PI + 0.3, 1.6);
        stage.fx.dust(l.x + 260, LANE - 6, -0.3, 1.6);
        sound.play('wobble', { size: 1, force: 1, x: at.x });
        continue;
      }
      if (!board || this.settled < 0.6) continue;
      if (e.what === 'hat') sound.play('rivet', { x: at.x, gain: -7 });
      else {
        stage.fx.tick(l.x, l.y, -Math.PI / 2, e.what === 'belt' ? 70 : 34, 1);
        sound.play('press', { x: at.x, down: false, gain: 1 });
        sound.play('rubber', { strain: 0.8, x: at.x });
        if (e.what === 'belt') {
          stage.shake.add(0.2);
          stage.rig.sag.kick(-120);
        }
      }
    }
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  frame(dt: number): void {
    this.time += dt;
    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i]!;
      if (this.time < l.at) continue;
      this.later.splice(i, 1);
      l.fn();
    }
    const { stage, game } = this;
    const { fx, rig, crowd, street } = stage;
    const { bus } = game;
    const board = bus.phase === 'board';
    if (this.paying) this.heads();

    // The breath, seen: air goes in and out of every hole at once.
    this.vents = crowd.world.container!.openings.filter((o) => o.open > 0.3).flatMap((o) => {
      const h = this.hole(o.id);
      const [x, y] = [h.x + Math.cos(h.angle) * 14, h.y + Math.sin(h.angle) * 14];
      if (o.id !== 'door') return [{ x, y, angle: h.angle, size: 0.85 }];
      if (!crowd.guest) return [{ x, y, angle: h.angle, size: 1 }];
      // Past whoever hangs there, over their hat and under their feet: the face stays free.
      return [{ x, y: y - h.half * 1.05, angle: h.angle + 0.42, size: 0.74 }, { x, y: y + h.half * 1.02, angle: h.angle - 0.3, size: 0.6 }];
    });
    const { phase } = game.breath;
    const fill = Math.min(1, game.live().fill);
    const eighth = Math.floor(phase * 9);
    if (board && bus.scream === null) {
      const flow = phase > 6 / 9 ? Math.max(0, 1 - (phase - 6 / 9) / 0.16) : phase < 4 / 9 ? -0.7 * Math.sin((phase / (4 / 9)) * Math.PI) : 0;
      // At the size of the city it comes out in clouds: see `Bangs`.
      if (!game.city) fx.breathe(this.vents, flow * (0.35 + 0.65 * fill));
      const coach = coachOf(game);
      // The lips say it, too: for whoever is new they stay lit as long as there is room, not only on the beat.
      if (!game.city) stage.light = coach > 0 ? Math.max(coach * game.moment.quality * 0.9, beat(phase, game.state.options.window) * (0.45 + 0.55 * Math.min(1, fill * 2))) : null;
      if (eighth !== this.beat && eighth === 6 && !game.city) {
        // From the door, and from the windows as they fill up: the less one sees of the faces, the more of this.
        for (const v of this.vents) fx.haa(v.x, v.y, v.angle, (v.size ?? 1) * Math.max(0.95 * coach, 0.34 + 0.4 * fill));
        // One sees it in the crowd as well, all at once.
        if (coach > 0.3) crowd.acting.happen(crowd.inside, -crowd.body.w / 2, FLOOR - crowd.body.h / 2, 2600, 'exhale', 0.62);
      }
      if (eighth !== this.beat && (eighth === 6 || eighth === 8)) {
        const strong = eighth === 6 ? 1 : 0.7;
        this.puff((0.55 + 0.45 * fill) * strong);
        const h = this.hole('door');
        fx.tick(h.x, h.y, h.angle, h.half, strong);
      }
    }
    this.beat = eighth;

    // Strain, seen: steam, sweat, rivets.
    const s = stage.shown;
    const whistle = rig.bus.spot('whistle');
    if (board && s > 0.58) {
      const k = Math.min(1, (s - 0.58) / 0.4);
      fx.steam((whistle.x + rig.x) * SCALE + JOINT, whistle.y * SCALE + LANE, -Math.PI / 2 + 0.25, k);
    }
    this.settled += dt;
    for (const r of rig.bus.takeRivets()) {
      // A bus that comes out of the drawer has lost its rivets long ago.
      if (!board || this.settled < 0.6) continue;
      const x = (r.x + rig.x) * SCALE + JOINT;
      const y = r.y * SCALE + LANE;
      fx.rivet(x, y, Math.atan2(y - this.middle.y, x - this.middle.x), { ground: LANE + 10 });
      this.sound.play('rivet', { x: stage.toScreen(x, y).x });
    }
    this.clothes(board);
    if (street.trip.speed > 0.3) {
      const w = rig.bus.spot('wheel.rear');
      fx.dust((w.x + rig.x - 40) * SCALE + JOINT, LANE - 4, Math.PI + 0.15, street.trip.speed * 0.8);
      const m = this.middle;
      fx.speedLines(m.x - 80, m.y + 40, 1500, 620, Math.PI, Math.max(0, street.trip.speed - 0.55) * 0.9);
    }
    // Whoever lies in the street sees stars.
    if (bus.phase === 'burst') {
      let n = 0;
      for (const p of crowd.people.values()) {
        if (n >= 9) break;
        if (p.role !== 'loose' || p.mood !== 'dazed' || p.id % 3 !== 0) continue;
        n++;
        fx.dizzy(p.bean.x * SCALE + JOINT, (p.bean.y - p.bean.a) * SCALE + LANE, p.bean.a * 0.9, 1);
      }
    }
  }
}
