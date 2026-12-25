import { GUEST_BARKS, SAID } from '../core/data/stops.ts';
import { FEEL } from '../core/data/feel.ts';
import { AIR_TALK, DOUGH_BARKS, DOUGH_SAID, DOUGH_WHY_TIP, PFFT } from '../core/data/text2.ts';
import { INSIDE_SAID, INSIDE_WHY_TIP } from '../core/data/text3.ts';
import { CITY_WHY_TIP } from '../core/data/text4.ts';
import { BARKS, DRIVER, FOUND, HAGGLE, KIND_BARKS, NO, NO_SALE, NOPE, ROOMY, SOLD, TIRED, WHY, WHY_TIP, WIDE } from '../core/data/text.ts';
import type { Game, GameEvent, MoodId, Refusal } from '../core/index.ts';
import { Rng } from '../engine/rng.ts';
import type { Hud } from '../ui/index.ts';
import type { Person } from './crowd.ts';
import { SCALE } from './camera.ts';
import type { Ground, Spot, Stage } from './stage.ts';

/** Lines in a shuffled order: nothing is said twice before everything has been said. */
class Deck {
  private left: string[] = [];
  private last = '';
  constructor(private readonly lines: readonly string[], private readonly rng: Rng) {}
  draw(): string {
    if (this.left.length === 0) {
      this.left = [...this.lines];
      for (let i = this.left.length - 1; i > 0; i--) {
        const j = this.rng.int(i + 1);
        [this.left[i], this.left[j]] = [this.left[j]!, this.left[i]!];
      }
      // Not the same one twice in a row, either.
      if (this.left.at(-1) === this.last) this.left.unshift(this.left.pop()!);
    }
    return (this.last = this.left.pop()!);
  }
}

/** Two bubbles never lie on each other: where a new one finds no other place, the one that was there first has been read long enough. */
function oneByOne(hud: Hud, dt: number): void {
  const list = hud.bubbles['list'];
  for (let i = 1; i < list.length; i++) for (let j = 0; j < i; j++) {
    const [b, a] = [list[i]!, list[j]!];
    const wide = Math.abs(a.x - b.x) < (a.w * a.s + b.w * b.s) / 2 + 6;
    const high = Math.abs(a.y - b.y) < (a.h * a.s + b.h * b.s) / 2 + 6;
    // Nor does one hang in the way from the other to its mouth.
    if ((wide && high) || crosses(a, b) || crosses(b, a)) {
      if (a.age >= a.hold || b.age >= b.hold) {
        // Whoever is on the way out hurries, so that the new words stand alone.
        const out = a.age >= a.hold ? a : b;
        out.age += 2 * dt;
        continue;
      }
      // But nobody talks the driver down.
      const goes = a.who === 'driver' && b.who !== 'driver' ? b : a;
      goes.age = goes.hold;
    }
  }
}
/** Does the tail of `a` run through `b`? */
function crosses(a: { x: number; y: number; mx: number; my: number }, b: { x: number; y: number; w: number; h: number; s: number }): boolean {
  for (let i = 1; i <= 6; i++) {
    const u = i / 7;
    if (Math.abs(a.x + (a.mx - a.x) * u - b.x) < (b.w * b.s) / 2 && Math.abs(a.y + (a.my - a.y) * u - b.y) < (b.h * b.s) / 2) return true;
  }
  return false;
}

type Level = 'easy' | 'tight' | 'alarm';
/** What only they say, in the queue. */
const OWN: Readonly<Record<string, readonly string[]>> = { ...KIND_BARKS, ...GUEST_BARKS, ...DOUGH_BARKS };
const WHYS: Readonly<Record<string, readonly string[]>> = { ...WHY_TIP, ...DOUGH_WHY_TIP, ...INSIDE_WHY_TIP, ...CITY_WHY_TIP };
const STOPS: Readonly<Record<string, { driver: readonly string[]; won: readonly string[]; missed: readonly string[] }>> = { ...SAID, ...DOUGH_SAID, ...INSIDE_SAID };

/**
 * Who says what, and above all when not: a bubble is a small thing that happens now and then, never a wall of text. The driver speaks at
 * the turning points of a trip; of the crowd, one at a time, and with a pause.
 */
export class Speech {
  private readonly rng: Rng;
  private readonly decks = new Map<string, Deck>();
  /** Seconds until the crowd, and the driver, may speak again. */
  private crowdRest = 7;
  private driverRest = 2;
  private level: Level = 'easy';
  private readonly later: { at: number; fn: () => void }[] = [];
  private time = 0;
  /** Nobody speaks: in the first moments, and in the finale. */
  quiet = false;
  /** The player is on another level: whatever is said here, nobody hears it. */
  far = false;
  said = 0;
  /** The last words of the driver. */
  words = '';
  /** How often each cause of a burst has been told: the plain words first, then others. */
  private readonly reasons = new Map<readonly string[], number>();

  /** The prices have come down since the last part was sold. */
  private soft = false;
  /** They have come down at least once in this game, and the last trip has ended in a burst. */
  private haggled = false;
  private fell = false;
  /** This trip it has been said that these are big people. */
  private sized = false;
  private windy = 0;
  /** The most people that the driver has seen aboard, and how wide those are who are aboard now: 1 = nobody but regular ones. */
  private most = 0;
  private wide = 1;
  /** Coins that lie in the street since the last burst. */
  private lying = 0;
  /** How often each of the things that only a beginner has to hear has been said. */
  private readonly told = new Map<readonly string[], number>();

  /** What the seller has yet to say: they wait for the bus to stand still. */
  private offer: string | null = null;

  constructor(private readonly stage: Stage<Ground>, private readonly hud: Hud, private game: Game, seed = 11) {
    this.rng = new Rng(seed);
  }

  reset(game: Game): void {
    this.game = game;
    this.later.length = 0;
    this.level = 'easy';
    this.crowdRest = 5;
    this.driverRest = 2;
    // Whoever comes back later does not begin with the same words.
    for (let i = Math.floor(game.state.time) % 17; i > 0; i--) this.rng.next();
  }

  /** The next of these lines, each of them once in a game; then nothing. */
  private once(lines: readonly string[]): string {
    const n = this.told.get(lines) ?? 0;
    this.told.set(lines, n + 1);
    return lines[n] ?? '';
  }

  /** Nobody has said anything for a while, and somebody may. */
  get bored(): boolean {
    return !this.quiet && !this.far && this.crowdRest <= 0;
  }
  private deck(id: string, lines: readonly string[]): string {
    let d = this.decks.get(id);
    if (!d) this.decks.set(id, (d = new Deck(lines, this.rng)));
    return d.draw();
  }

  /** The next of these lines, for somebody who has a bubble of their own. */
  line(id: string, lines: readonly string[]): string {
    return this.deck(id, lines);
  }

  /** All words go through here: they keep off the air that somebody may want to push, and off its way there. */
  private put(text: string, x: number, y: number, o: Parameters<Hud['say']>[3]): void {
    const { hud, stage } = this;
    if (this.far) return;
    const { keepOff } = hud;
    const before = keepOff.length;
    // Those who are speaking already come first: whoever interrupts them looks for another place, if there is one.
    for (const b of hud.bubbles['list']) if (b.age < b.hold && b.who !== o?.who) keepOff.push({ x: b.x - (b.w * b.s) / 2, y: b.y - (b.h * b.s) / 2, width: b.w * b.s, height: b.h * b.s });
    if (stage.dough.on) for (const p of stage.dough.pockets) {
      const at = stage.dough.see(p);
      const r = p.r * SCALE * stage.camera.now.zoom;
      if (r > 14) keepOff.push({ x: at.x - r, y: at.y - r, width: 2 * r, height: 2 * r });
    }
    hud.say(text, x, y, o);
    keepOff.length = before;
  }

  driver(text: string, o: { loud?: boolean; hold?: number } = {}): void {
    if (!text) return;
    this.words = text;
    const { x, y } = this.hud.places.driver;
    this.put(text, x - 34, y - 4, { who: 'driver', head: 66 * this.stage.scale, ...o });
    this.driverRest = 4.5;
    this.said++;
  }

  /** `p` opens their mouth. */
  private speak(p: Person, text: string, o: { loud?: boolean; hold?: number } = {}): void {
    const b = p.bean;
    const s = p.role === 'aboard' ? this.stage.see(b.x, b.y - b.a * 0.25) : this.stage.seeStreet(b.x, b.y - b.a * 0.35);
    const v = this.stage.app.visible;
    if (s.x < v.x + 50 || s.x > v.x + v.width - 50) return;
    this.put(text, s.x, s.y, { who: `p${p.id}`, head: b.a * 0.95 * this.stage.scale, lean: p.role === 'queue' ? -1 : 0, ...o });
    this.crowdRest = 4.5 + 4 * this.rng.next();
    this.said++;
  }

  /** Somebody aboard says something: whoever has a body and passes the test, or in the belly of Act II one of the many. */
  private aboard(text: () => string, o: { loud?: boolean; hold?: number } = {}, test: (p: Person) => boolean = () => true): void {
    const { dough } = this.stage;
    if (dough.on) {
      // Whoever is far from the air: beside it there is something else to look at. And low enough for a bubble over them.
      let best = { x: 0, y: 0 };
      let most = -1;
      for (let i = 0; i < 4; i++) {
        const at = dough.spot(0.2 + 0.65 * this.rng.next(), 0.2 + 0.5 * this.rng.next());
        const far = Math.min(1e6, ...dough.pockets.map((p) => Math.hypot(p.x - at.x, p.y - at.y) - p.r));
        if (far <= most) continue;
        most = far;
        best = at;
      }
      return this.many(text(), best, o);
    }
    const p = this.anyone((q) => q.role === 'aboard' && !q.entry && test(q));
    if (p) this.speak(p, text(), o);
  }
  /** One of the many in the belly, near this place in its units. */
  many(text: string, at: Spot, o: { loud?: boolean; hold?: number } = {}): void {
    const { stage } = this;
    const c = stage.dough.someone(at.x, at.y);
    if (!c || !text) return;
    const s = stage.dough.see(c);
    this.put(text, s.x, s.y - 0.15 * c.r * stage.camera.now.zoom, { who: `c${c.id % 7}`, head: c.r * SCALE * stage.camera.now.zoom, ...o });
    this.crowdRest = 4.5 + 4 * this.rng.next();
    this.said++;
  }

  /** After a pfffft: a small one, a big one, one that went by itself. */
  pfft(size: number, mine: boolean, at: Spot, seconds: number): void {
    const kind = mine ? (size > 0.42 ? 'big' : 'small') : 'alone';
    if (this.quiet || this.rng.next() > { big: 0.8, small: 0.3, alone: 0.16 }[kind] || this.time - this.puffed < 4) return;
    this.puffed = this.time;
    this.hush(seconds + 2);
    this.after(seconds * 0.8 + 0.1, () => this.many(this.deck(`pfft ${kind}`, PFFT[kind]), at, { hold: 1.4, loud: kind === 'big' && this.rng.next() < 0.3 }));
  }
  private puffed = -9;
  /** A hand lies still on the air. */
  still(): void {
    const line = this.once(AIR_TALK.still);
    if (line) this.driver(line, { hold: 2.4 });
  }
  wrongWay(): void {
    this.driver(this.deck('wrong way', AIR_TALK.wrongWay), { hold: 1.7 });
  }

  private anyone(test: (p: Person) => boolean): Person | undefined {
    const list = [...this.stage.crowd.people.values()].filter((p) => p.kind !== 'cat' && test(p));
    return list.length ? list[this.rng.int(list.length)] : undefined;
  }
  private after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }

  /** Something has gone wrong that the player should know of. */
  sorry(text: string): void {
    this.after(0.9, () => this.driver(text, { hold: 5 }));
  }

  /** The mechanic, the driver and the rules say no. */
  refuse(why: Refusal): void {
    const text = NO[why];
    if (text && this.driverRest < 3.4) this.driver(text, { hold: 1.5 });
  }

  /** There is no way in there. */
  nope(over: keyof typeof NOPE): void {
    this.driver(this.deck(`nope ${over}`, NOPE[over]), { hold: 1.5 });
  }
  /** Somebody is being pressed for ever. `step`: at first, after a while, and when they have gone in by themselves. */
  tired(p: Person, step: 0 | 1 | 2): void {
    this.hush(4);
    this.speak(p, this.deck(`tired ${step}`, TIRED[step]), { hold: 2 });
  }

  note(e: GameEvent): void {
    if (('level' in e ? e.level : 0) !== this.stage.level) return;
    if (this.quiet && e.type !== 'burst') return;
    const { bus } = this.game;
    const here = bus.trip.mood === null ? null : STOPS[bus.trip.mood as MoodId] ?? null;
    switch (e.type) {
      case 'shoved': {
        if (e.shove.by !== 'you' || this.crowdRest > 0 || this.game.bus.scream !== null) return;
        const who = this.stage.crowd.person(e.shove.parties[0]?.id);
        if (!who || who.kind === 'cat') return;
        if (this.rng.next() < 0.34) {
          this.crowdRest = 1.5;
          this.after(0.5, () => who.role === 'aboard' && this.speak(who, this.deck('popped', BARKS.popped), { hold: 1.5 }));
        }
        break;
      }
      case 'took':
        if (this.crowdRest > 0 || this.rng.next() > 0.12) return;
        this.after(0.05, () => {
          const who = this.stage.crowd.person(e.party.id);
          if (who?.role === 'hand') this.speak(who, this.deck('shoved', BARKS.shoved), { hold: 1.3 });
        });
        break;
      case 'scream':
        this.driver(this.deck('scream', DRIVER.scream), { loud: true, hold: 1 });
        break;
      case 'burst': {
        this.later.length = 0;
        const lines = WHYS[e.cause.tip] ?? WHY[e.cause.reason];
        const told = this.reasons.get(lines) ?? 0;
        this.reasons.set(lines, told + 1);
        // Fewer have fitted than before, and that is not the player's fault: some of them were wide.
        const fewer = e.cause.reason === 'full' && e.people < this.most && this.wide > 1.12;
        const why = (fewer && this.once(WIDE)) || lines[told % lines.length]!;
        this.most = Math.max(this.most, e.people);
        this.lying = e.coins;
        this.fell = true;
        // First it is quiet for a moment. Then the driver says why, and then those in the street have something to say.
        this.after(0.75, () => this.driver(why, { hold: 2.6 }));
        for (const [i, at] of [1.5, 1.95].entries()) {
          if (e.people > 6 + 10 * i) this.after(at, () => {
            // Only somebody who has landed: the words would hang in the air without them.
            const p = this.anyone((q) => q.role === 'loose' && Math.hypot(q.bean.vx, q.bean.vy) < 90 && q.bean.y > -q.bean.a * 1.8 && Math.abs(this.stage.seeStreet(q.bean.x, 0).x - 760 - i * 340) < 420);
            if (p) this.speak(p, this.deck('burst', BARKS.burst), { hold: 1.5 });
          });
        }
        break;
      }
      case 'paid':
        this.level = 'easy';
        this.most = Math.max(this.most, e.receipt.people);
        // Nobody has lost anything by what went on there: the driver only has something to say about it, and not every time.
        if (this.rng.next() < (e.receipt.mood > 0 ? 1 : 0.5)) {
          const own = here ? (e.receipt.mood > 0 ? here.won : here.missed) : [];
          const [id, lines] = own.length ? [`${bus.trip.mood} ${e.receipt.mood > 0}`, own] : ['away', DRIVER.away];
          this.after(0.5, () => this.driver(this.deck(id, lines), { hold: own.length ? 1.9 : 1.4 }));
        }
        if (e.receipt.people > 8 && this.rng.next() < 0.45) this.after(0.9, () => this.aboard(() => this.deck('paying', BARKS.paying), { hold: 1.3 }, (q) => q.mood === 'paying'));
        break;
      case 'haggled':
        // One line for each step down: they give in a little, and at the last one they say that it is the last.
        this.soft = this.haggled = true;
        this.offer = HAGGLE[Math.min(HAGGLE.length, Math.round((1 - e.share) / FEEL.haggle.off)) - 1]!;
        this.after(0.6, () => this.sell());
        break;
      case 'bought':
        if (this.soft) {
          this.offer = SOLD;
          this.after(0.7, () => this.sell());
        }
        this.soft = false;
        // The same people pay less in a larger bus: better that the driver says what it wants than that the cloud shrinks and nobody says why.
        if (this.game.book.parts.get(e.part)?.effects.some((f) => f.type === 'mod' && f.stat === 'room')) {
          const line = this.once(ROOMY);
          if (line) this.after(1.1, () => this.driver(line, { hold: 2.6 }));
        }
        break;
      case 'phase':
        if (e.phase === 'recover' && this.lying > 0) {
          this.lying = 0;
          const line = this.once(FOUND);
          if (line) this.after(0.7, () => {
            const p = this.anyone((q) => q.role === 'queue');
            if (p) this.speak(p, line, { hold: 2.2 });
          });
        }
        if (e.phase === 'board') {
          this.level = 'easy';
          this.sized = false;
          // The last burst has brought a sale, and this one none: only because there is money for something. Said once or twice, or it looks like a mistake.
          if (this.fell && !this.offer && this.haggled && this.game.wall.offers.some((o) => o.affordable) && this.game.wall.offers.every((o) => o.price >= o.full)) this.offer = this.once(NO_SALE) || null;
          this.fell = false;
          this.after(0.9, () => this.sell());
          if (here && this.game.mood?.id !== 'wrong-bus') this.after(0.35, () => this.driver(this.deck(bus.trip.mood!, here.driver), { hold: 1.9 }));
        }
        break;
      case 'antic':
        // There the stop looks like any other until somebody speaks up.
        if (e.what === 'asks' && here) this.after(0.8, () => this.driver(this.deck(bus.trip.mood!, here.driver), { hold: 2.2 }));
        break;
      default:
    }
  }

  private sell(): void {
    if (!this.offer || this.far || this.game.bus.phase !== 'board') return;
    this.hud.sell(this.offer);
    this.offer = null;
  }

  /** The crowd holds its tongue for a while: somebody else has the stage. */
  hush(seconds: number): void {
    this.crowdRest = Math.max(this.crowdRest, seconds);
  }

  /** The debut of a kind: they say something at once. */
  greet(p: Person, delay = 0): void {
    this.after(delay, () => {
      if (p.role !== 'loose' && p.role !== 'leaving') this.speak(p, this.deck(p.kind, OWN[p.kind]!), { hold: 2 });
    });
  }

  frame(dt: number): void {
    this.time += dt;
    if (this.stage.level === 0) oneByOne(this.hud, dt);
    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i]!;
      if (this.time < l.at) continue;
      this.later.splice(i, 1);
      l.fn();
    }
    this.crowdRest -= dt;
    this.driverRest -= dt;
    const { bus } = this.game;
    if (bus.phase === 'board' && bus.riders.length) this.wide = bus.riders.reduce((n, q) => n + q.load, 0) / Math.max(1, bus.riders.reduce((n, q) => n + q.people, 0));
    if (this.quiet || bus.phase !== 'board' || bus.scream !== null) return;
    const strain = this.game.strain();
    const level: Level = strain < 0.6 ? 'easy' : strain < 0.85 ? 'tight' : 'alarm';
    if (level !== this.level && this.driverRest <= 0) {
      const up = ['easy', 'tight', 'alarm'].indexOf(level) > ['easy', 'tight', 'alarm'].indexOf(this.level);
      this.level = level;
      if (up) this.driver(this.deck(level, DRIVER[level]), { hold: 1.7 });
    }
    // Full, and with fewer than there have been: the number alone would be a riddle.
    if (!this.game.belly && this.game.live().fill > 0.97 && !this.sized && this.wide > 1.12 && this.game.live().people < 0.92 * this.most && this.driverRest <= 1.5) {
      this.sized = true;
      const line = this.once(WIDE);
      if (line) return this.driver(line, { hold: 2.4 });
    }
    // Much air, and nobody presses: the driver has heard it.
    const { belly } = this.game;
    if (belly && belly.air > 0.13 && !belly.hand && this.driverRest <= 0 && (this.windy += dt) > 5) {
      this.windy = -25;
      return this.driver(this.deck('much', AIR_TALK.much), { hold: 1.8 });
    }
    if (this.crowdRest > 0) return;
    const { phase, exhale } = this.game.breath;
    if (strain > 0.35 && phase > exhale && phase < exhale + 0.05 && this.rng.next() < 0.3) {
      return this.aboard(() => this.deck('exhale', BARKS.exhale), { hold: 1.2 });
    }
    if (strain > 0.8) this.aboard(() => this.deck('crushed', BARKS.crushed), { hold: 1.5 }, (q) => q.bean.squeeze > 0.4);
    else if (strain > 0.45) this.aboard(() => this.deck('squeezed', BARKS.squeezed), { hold: 1.7 });
    else {
      const p = this.anyone((q) => q.role === 'queue' && q !== this.stage.crowd.guest);
      const own = p && OWN[p.kind];
      if (p && own) return this.speak(p, this.rng.next() < 0.6 ? this.deck(p.kind, own) : this.deck('waiting', BARKS.waiting), { hold: 2 });
    }
  }
}
