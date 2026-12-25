import { DEBUT } from '../core/data/text.ts';
import { DOUGH_DEBUT } from '../core/data/text2.ts';
import type { DoughKindId, Game, GameEvent } from '../core/index.ts';
import type { Kind, Mood } from '../render/people.ts';
import { PAPER, SUNFLOWER } from '../render/palette.ts';
import { LANE } from '../render/scene.ts';
import type { Bean } from '../squeeze/index.ts';
import type { Hud } from '../ui/index.ts';
import { widthOf } from '../ui/prints.ts';
import { JOINT, SCALE } from './camera.ts';
import type { Person } from './crowd.ts';
import { FLOOR } from './shape.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import type { Stage } from './stage.ts';

/** What an entrance has to play with. Places are in the room of the squeeze engine; the street is y = 0. */
interface Cast {
  readonly stage: Stage;
  readonly sound: Sound;
  readonly hud: Hud;
  readonly who: Person;
  readonly b: Bean;
  /** Their place in the line, and the height of their middle when they stand there. */
  readonly place: number;
  readonly stand: number;
  /** Seconds since they set out. */
  t: number;
  /** Things that happen once. */
  once(id: string): boolean;
  /** Seconds since a thing that has happened, or -1. */
  since(id: string): number;
  /** The others in the line hop. */
  hop(speed: number, reach?: number): void;
  /** Their place on the screen, for the ear. */
  readonly ear: number;
}

type Star = Kind | DoughKindId;
/** Groups are bundles of ordinary people: what they are together counts. */
const starOf = (p: Person): Star => (p.gang && p.gang.kind !== 'bundle' ? p.gang.kind : p.kind);

interface Entrance {
  /** Where they wait for their moment, seen from their place in the line. */
  from: { x: number; y: number };
  own: Mood;
  others: Mood | null;
  /** They set out. */
  begin?(c: Cast): void;
  /** With every step of the clock. True = here they are. */
  step(c: Cast): boolean;
  /** With every picture. */
  show?(c: Cast): void;
  arrived?(c: Cast): void;
}

const walks = (c: Cast, pace: number, past = 0): boolean => {
  c.stage.crowd.world.walk(c.b.id, c.place + past, pace);
  return Math.abs(c.b.x - c.place - past) < 26;
};
const falls = (c: Cast): boolean => c.b.grounded && c.t > 0.1;
const NOTES: Readonly<Record<string, string>> = { ...DEBUT, ...DOUGH_DEBUT };
const dustAt = (c: Cast, angle: number, power: number, dx = 0): void => c.stage.fx.dust((c.b.x + dx) * SCALE + JOINT, LANE + 2, angle, power);

/** One for each kind: a second or so that says who this is and what they will do to the bus. */
const ENTRANCES: Partial<Record<Star, Entrance>> = {
  // Four of them, one basket, and one who is already tired.
  family: {
    from: { x: -720, y: 0 }, own: 'paying', others: 'paying',
    begin: (c) => void c.sound.play('boards', { group: 'family', x: c.ear }),
    step(c) {
      const n = Math.floor(c.t / 0.3);
      if (c.b.grounded && c.once(`hop${n}`)) c.stage.crowd.world.kick(c.b.id, 60, -260, n % 2 ? 0.7 : -0.7);
      return walks(c, 540);
    },
    arrived: (c) => void c.sound.play('giggle', { who: 'cocuk', x: c.ear }),
  },
  // At the double, in step, and they do not brake in time.
  team: {
    from: { x: -1150, y: 0 }, own: 'hold', others: 'shocked',
    begin: (c) => void c.sound.play('boards', { group: 'team', x: c.ear }),
    step(c) {
      if (c.since('there') < 0) {
        const n = Math.floor(c.t / 0.17);
        if (c.once(`step${n}`)) {
          c.stage.rig.sag.kick(24);
          c.stage.shake.add(0.04);
          dustAt(c, Math.PI + 0.2, 0.9, -40);
        }
        if (!walks(c, 1150, 46)) return false;
        c.once('there');
        c.b.tilt = 0.22;
        c.hop(380);
        c.stage.shake.add(0.3);
        c.stage.rig.tilt.kick(-0.1);
        c.sound.play('landing', { size: 1.4, x: c.ear, who: 'usta' });
      }
      walks(c, 260);
      return c.since('there') > 0.35;
    },
    show(c) {
      if (c.since('there') < 0) c.stage.fx.speedLines(c.b.x * SCALE + JOINT - 220, c.b.y * SCALE + LANE, 300, 220, Math.PI, 0.6);
    },
  },
  // They have been dancing since Tuesday.
  party: {
    from: { x: -760, y: 0 }, own: 'paying', others: 'paying',
    begin: (c) => void c.sound.play('boards', { group: 'wedding', x: c.ear }),
    step(c) {
      const there = walks(c, 470);
      const n = Math.floor(c.t / 0.33);
      if (c.once(`hop${n}`)) {
        c.stage.crowd.world.kick(c.b.id, 0, -190, n % 2 ? 1.1 : -1.1);
        if (n % 2 === 0) c.hop(210);
      }
      return there && c.t > 1.3;
    },
    show(c) {
      const n = Math.floor(c.t / 0.2);
      if (c.once(`rice${n}`)) c.stage.fx.sparkle(c.stage.seeStreet(c.b.x + 40 * Math.sin(n * 2.4), 0).x, c.stage.seeStreet(0, c.b.y - c.b.a).y, 60);
    },
    arrived: (c) => c.stage.fx.confetti(46),
  },
  // Forty abreast. One hears them a street away, and the street gives.
  brass: {
    from: { x: -900, y: 0 }, own: 'hold', others: 'paying',
    begin: (c) => void c.sound.play('boards', { group: 'brass', x: c.ear }),
    step(c) {
      const there = walks(c, 480);
      const n = Math.floor(c.t / 0.42);
      if (c.once(`step${n}`)) {
        c.stage.crowd.world.kick(c.b.id, 0, -150, n % 2 ? 0.5 : -0.5);
        c.stage.shake.add(0.12);
        c.stage.rig.sag.kick(60);
        c.hop(160);
        c.sound.play('thud', { force: 0.4, size: 1.7, x: c.ear, oof: false, gain: -4 });
      }
      return there && c.t > 1.7;
    },
    show(c) {
      const n = Math.floor(c.t / 0.14);
      if (!c.once(`n${n}`)) return;
      const { x, y, a } = c.b;
      c.stage.fx.note((x + a * 0.8 * Math.sin(n * 2.4)) * SCALE + JOINT, (y - a * 1.1) * SCALE + LANE, 0.9 + 0.3 * (n % 2));
    },
  },
  // Late, of course: runs past the place, and slides back.
  student: {
    from: { x: -980, y: 0 }, own: 'flying', others: null,
    step(c) {
      if (c.since('there') < 0) {
        if (!walks(c, 1500, 54)) return false;
        c.once('there');
        c.sound.play('slideWhistle', { x: c.ear, gain: -12 });
        c.b.tilt = 0.3;
      }
      walks(c, 300);
      return c.since('there') > 0.4;
    },
    show(c) {
      dustAt(c, Math.PI + 0.3, c.since('there') < 0 ? 0.7 : 1.4);
      if (c.since('there') < 0) c.stage.fx.speedLines(c.b.x * SCALE + JOINT - 150, c.b.y * SCALE + LANE, 260, 130, Math.PI, 0.5);
    },
  },
  // Everybody makes room, or gets a bag in the ribs.
  auntie: {
    from: { x: -700, y: 0 }, own: 'annoyed', others: 'shocked',
    step(c) {
      const there = walks(c, 520);
      for (const p of c.stage.crowd.people.values()) {
        if (p.role !== 'queue' || p === c.who || Math.abs(p.bean.x - c.b.x) > 70 || !c.once(`p${p.id}`)) continue;
        c.stage.crowd.world.kick(p.bean.id, p.bean.x > c.b.x ? 210 : -210, -330, 1.5);
        c.sound.play('ay', { x: c.ear, gain: -4 });
      }
      return there;
    },
    arrived(c) {
      c.hop(300);
      c.sound.play('scold', { who: 'teyze', x: c.ear });
    },
  },
  // Walks in their sleep.
  sleeper: {
    from: { x: -330, y: 0 }, own: 'asleep', others: 'calm',
    step: (c) => walks(c, 250),
    show(c) {
      const beat = Math.floor(c.t / 0.45);
      const { x, y, a } = c.b;
      if (c.once(`z${beat}`)) c.stage.fx.note((x - a * 0.2) * SCALE + JOINT, (y - a) * SCALE + LANE, 0.6 + 0.16 * (beat % 3), 0, 'zed');
      if (c.t > 0.2 && c.once('snore')) c.sound.play('snore', { x: c.ear });
    },
    arrived: (c) => void c.stage.crowd.world.kick(c.b.id, 60, 0, 2.4),
  },
  // First comes the smell. All heads turn.
  baker: {
    from: { x: -640, y: 0 }, own: 'calm', others: 'exhale',
    begin: (c) => void c.stage.crowd.acting.happen(c.stage.crowd.inside, c.place, c.stand, 3000, 'exhale', 1.4),
    step: (c) => walks(c, 460),
    show(c) {
      const { x, y, a } = c.b;
      c.stage.fx.steam((x + a * 0.5) * SCALE + JOINT, (y - a * 0.1) * SCALE + LANE, -Math.PI / 2 - 0.35, 0.55);
      if (c.t > 0.35 && c.once('aah')) for (const [i, w] of (['abla', 'dede', 'usta'] as const).entries()) c.sound.play('sigh', { x: c.ear + 160 * i, who: w, delay: 0.12 * i, gain: -2 });
    },
  },
  // Nobody saw where they came from. The street felt it.
  wrestler: {
    from: { x: 0, y: -1500 }, own: 'flying', others: 'shocked',
    begin(c) {
      c.b.vy = 1500;
      c.sound.play('slideWhistle', { x: c.ear, gain: -5 });
    },
    step: falls,
    arrived(c) {
      const { stage } = c;
      const x = c.b.x * SCALE + JOINT;
      c.hop(560);
      stage.shake.add(0.5);
      stage.rig.sag.kick(-300);
      stage.rig.tilt.kick(-0.22);
      stage.crowd.world.impulse(-stage.crowd.body.w / 2, FLOOR, stage.crowd.body.w, 160, 0);
      stage.crowd.acting.happen(stage.crowd.inside, c.b.x, c.b.y, 3000, 'shocked', 0.6);
      stage.street.pop();
      stage.fx.pop(x, LANE - 14, 'dull', { angle: -Math.PI / 2, size: 1.5 });
      stage.fx.drops(x, (c.b.y - c.b.a) * SCALE + LANE, 9, -Math.PI / 2, 1.4, 620, 1);
      c.hud.shake(0.7);
      c.sound.play('landing', { size: 1.6, x: c.ear, who: 'usta' });
      c.sound.play('glass', { force: 0.6, x: c.ear + 300, delay: 0.05 });
    },
  },
  // On the beat, and nobody stands still.
  musician: {
    from: { x: -640, y: 0 }, own: 'paying', others: 'paying',
    step(c) {
      const there = walks(c, 420);
      const eighth = Math.floor(c.t / 0.24);
      if (eighth % 2 === 0 && c.once(`hop${eighth}`)) c.hop(230);
      return there && c.t > 1.1;
    },
    show(c) {
      const beat = Math.floor(c.t / 0.24);
      if (!c.once(`n${beat}`)) return;
      const { x, y, a } = c.b;
      c.stage.fx.note((x + a * (beat % 2 ? 0.7 : -0.5)) * SCALE + JOINT, (y - a) * SCALE + LANE, 0.8);
      if (beat % 2 === 0) c.sound.play('coin', { step: [0, 4, 2, 7, 5, 9][(beat / 2) % 6]!, value: 0, x: c.ear, gain: -8 });
    },
  },
  // Hic. Hic. Hic.
  hiccupper: {
    from: { x: -560, y: 0 }, own: 'waiting', others: 'shocked',
    step(c) {
      const { b } = c;
      const n = Math.min(3, Math.floor(c.t / 0.5));
      if (n < 3 && c.once(`hic${n}`)) {
        c.stage.crowd.world.kick(b.id, 0, -560, -0.6);
        c.stage.fx.tick(b.x * SCALE + JOINT, (b.y - b.a) * SCALE + LANE, -Math.PI / 2, 26, 0.7);
        c.sound.play('hiccup', { x: c.ear });
        if (n === 2) c.hop(200);
      }
      c.stage.crowd.world.walk(b.id, c.place - (560 * (2 - n)) / 3, 900);
      // In the air nobody walks: a hop goes as far as it has to.
      if (!b.grounded) b.vx = Math.max(b.vx, Math.min(420, (c.place - (560 * (2 - n)) / 3 - b.x) * 6));
      return n >= 3;
    },
  },
  // Comes down like a feather, on tiptoe.
  balloons: {
    from: { x: -90, y: -960 }, own: 'calm', others: 'paying',
    step(c) {
      const u = Math.min(1, c.t / 1.5);
      const down = 1 - (1 - u) * (1 - u) * (1 + 0.6 * u);
      c.stage.crowd.world.grab(c.b.id, c.place - 90 * (1 - down) + 26 * Math.sin(c.t * 3.4) * (1 - u), c.stand - 960 * (1 - down), 5);
      return u >= 1;
    },
    arrived(c) {
      c.stage.fx.sparkle(c.ear, c.stage.seeStreet(0, c.stand).y, 90);
      c.sound.play('glass', { force: 0.9, x: c.ear });
    },
  },
  // Out of nowhere. Everybody has to look, and nobody minds.
  cat: {
    from: { x: 0, y: -900 }, own: 'calm', others: 'paying',
    begin: (c) => void (c.b.vy = 500),
    step: falls,
    arrived(c) {
      const { stage } = c;
      stage.fx.tick(c.b.x * SCALE + JOINT, LANE - 8, -Math.PI / 2, 40, 0.5);
      stage.crowd.acting.happen(stage.crowd.inside, c.b.x, c.b.y, 3000, 'paying', 1.1);
      c.sound.play('meow', { x: c.ear, delay: 0.25 });
    },
  },
};

/** Seconds that the note stays, at least and at most. */
const NOTE = [4.2, 8] as const;
/** One line for each sentence, three at most; a long one by itself on two. */
function sentences(text: string): string[] {
  const out = text.match(/[^.!]+[.!]+/g)?.map((t) => t.trim()) ?? [text];
  while (out.length > 3) out.splice(1, 2, `${out[1]} ${out[2]}`);
  if (out.length === 1 && text.length > 24) {
    const cut = text.indexOf(' ', text.length / 2 - 2);
    return cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : out;
  }
  return out;
}

/**
 * Somebody of a new kind is in the line for the first time: they make an entrance, and a name with a
 * line or two of chalk, over their heads or wherever there is room, says what they do. It never holds
 * the game up: whoever takes them out of the act has them in the hand.
 */
export class Debut {
  /** The kind that is due. */
  private kind: Star | null = null;
  private act: Entrance | null = null;
  private cast: Cast | null = null;
  private on = false;
  private times = new Map<string, number>();
  private line: { kind: Star; who: Person; age: number; at?: { x: number; y: number }; lines?: string[] } | null = null;
  private time = 0;
  /** Entrances so far: for tests. */
  played = 0;

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly speech: Speech, private game: Game) {}

  reset(game: Game): void {
    this.game = game;
    this.kind = null;
    this.act = null;
    this.cast = null;
    this.on = false;
    this.line = null;
    this.wipe();
  }

  /** Somebody is on their way, or about to be. */
  get busy(): boolean {
    return this.kind !== null;
  }

  note(e: GameEvent): void {
    if (e.type === 'news' && e.what === 'kind') {
      this.finish();
      this.kind = e.id as Star;
    } else if ('level' in e && e.level !== 0) return;
    else if (e.type === 'phase' && (e.phase === 'pull' || e.phase === 'burst')) {
      this.finish();
      this.kind = null;
      this.line = null;
      this.wipe();
    }
  }

  private wipe(): void {
    this.hud.chalk.wipe('debut');
    this.hud.chalk.wipe('about');
    this.hud.chalk.wipe('about2');
    this.hud.chalk.wipe('about3');
  }
  private finish(): void {
    const { crowd } = this.stage;
    if (this.cast) {
      if (this.cast.who.role === 'queue') crowd.world.release(this.cast.b.id);
      this.cast.b.ghost = false;
    }
    if (crowd.star) crowd.exit();
    this.act = null;
    this.cast = null;
    this.on = false;
  }

  /** Off the stage with them, before anybody sees them. */
  private engage(): boolean {
    const { stage } = this;
    const { crowd } = stage;
    const who = [...crowd.people.values()].find((p) => p.role === 'queue' && starOf(p) === this.kind && p !== crowd.guest);
    if (!who) return false;
    const act = ENTRANCES[starOf(who)];
    if (!act) {
      this.kind = null;
      return false;
    }
    const b = who.bean;
    this.times.clear();
    this.act = act;
    this.on = false;
    const { times } = this;
    const cast: Cast = {
      stage, sound: this.sound, hud: this.hud, who, b, t: 0,
      get place() {
        return who.place;
      },
      stand: -b.legs - b.a * 0.98,
      once(id) {
        if (times.has(id)) return false;
        times.set(id, cast.t);
        return true;
      },
      since: (id) => (times.has(id) ? cast.t - times.get(id)! : -1),
      hop(speed, reach = 900) {
        for (const p of crowd.people.values()) {
          const d = Math.abs(p.bean.x - b.x);
          if (p.role === 'queue' && p !== who && d < reach) crowd.world.kick(p.bean.id, 0, -speed * (1 - (0.6 * d) / reach), p.id & 1 ? 0.8 : -0.8);
        }
      },
      get ear() {
        return Math.max(60, Math.min(1860, stage.seeStreet(b.x, 0).x));
      },
    };
    this.cast = cast;
    crowd.star = { who, own: act.own, others: act.others, on: false };
    this.hide();
    return true;
  }
  private hide(): void {
    const { b, place, stand } = this.cast!;
    const { from } = this.act!;
    b.ghost = true;
    b.x = place + from.x;
    b.y = stand + from.y;
    b.vx = b.vy = 0;
    this.stage.crowd.world.grab(b.id, b.x, b.y, 9);
  }

  /** With every step of the clock. */
  step(dt: number): void {
    if (!this.kind) return;
    const { game, stage } = this;
    const { bus } = game;
    if (!this.cast) {
      // Nobody of them in the line yet; or they are gone, by some way that we have not seen.
      if (!this.engage()) return;
    }
    const cast = this.cast!;
    const act = this.act!;
    if (cast.who.role !== 'queue' || stage.crowd.person(cast.who.id) !== cast.who) {
      const { who } = cast;
      this.kind = null;
      this.finish();
      if (who.role === 'hand' || who.role === 'aboard') this.label(who);
      return;
    }
    if (!this.on) {
      this.hide();
      // At the far end of a long line nobody would see it: they come when their place is in the picture.
      const seen = stage.seeStreet(cast.place, 0).x > stage.app.visible.x + 70;
      const now = seen && ((bus.phase === 'arrive' && bus.since > 0.4) || (bus.phase === 'recover' && bus.since > 0.7) || bus.phase === 'board');
      if (!now) return;
      this.on = true;
      stage.crowd.star!.on = true;
      stage.crowd.world.release(cast.b.id);
      act.begin?.(cast);
      this.speech.hush(4.5);
      this.label(cast.who);
    }
    cast.t += dt;
    if (!act.step(cast) && cast.t < 3) return;
    this.played++;
    this.kind = null;
    act.arrived?.(cast);
    const { who } = cast;
    this.finish();
    this.speech.greet(who, 0.25);
  }

  private label(who: Person): void {
    if (this.line?.who === who) return;
    this.line = { kind: starOf(who), who, age: 0 };
  }

  /** With every picture. `free` = nobody else writes on the road. */
  frame(dt: number, free: boolean): void {
    this.time += dt;
    if (this.on && this.cast) this.act!.show?.(this.cast);
    const n = this.line;
    if (!n) return;
    n.age += dt;
    const { stage, hud, game } = this;
    const gone = n.who.role !== 'queue' && n.age > NOTE[0];
    if (gone || n.age > NOTE[1]) {
      this.line = null;
      return this.wipe();
    }
    if (!free) return this.wipe();
    const s = hud.scale;
    const name = game.book.kinds.get(n.kind)!.name;
    const [big, small] = [40 * s, 29 * s];
    if (!n.at) {
      // Near them, where nothing else hangs or stands: over their heads, mostly. On as many lines as there are sentences.
      const lines = sentences(NOTES[n.kind] ?? '');
      const wide = Math.max(widthOf(name, big, 'Tabela Display'), ...lines.map((l) => widthOf(l, small, 'Tabela Display'))) + 44 * s;
      const high = big * 1.45 + lines.length * small * 1.36 + 14 * s;
      const face = stage.seeStreet(n.who.place, -150);
      const at = hud.free(wide, high, { x: face.x, y: face.y - 330 * s }, this.faces());
      n.at = { x: at.x + 20 * s, y: at.y + big * 1.12 };
      n.lines = lines;
    }
    const { x, y } = n.at;
    // To the crown of their head, as long as they stand in the line.
    const b = n.who.bean;
    const crown = n.who.role === 'queue' ? stage.seeStreet(b.x, b.y - b.a * 1.5) : undefined;
    const last = n.lines!.length;
    n.lines!.forEach((l, i) => hud.chalk.write(i ? `about${i + 1}` : 'about', l, x + 2 * s, y + big * 0.36 + small * (1.02 + 1.36 * i), { size: small, align: 'left', rot: -0.012, plate: PAPER, to: i === last - 1 && crown && crown.y > y ? crown : undefined, bow: 0.14 }));
    hud.chalk.write('debut', name, x, y, { size: big, align: 'left', rot: -0.012, plate: SUNFLOWER });
  }
  /** The heads in the line. */
  private faces(): { x: number; y: number; width: number; height: number }[] {
    const { stage } = this;
    return [...stage.crowd.people.values()].filter((p) => p.role === 'queue').map(({ bean: b }) => {
      const at = stage.seeStreet(b.x, b.y);
      const r = b.a * 1.2 * SCALE * stage.zoom;
      return { x: at.x - r, y: at.y - 1.3 * r, width: 2 * r, height: 2.3 * r };
    });
  }

  state(): Record<string, unknown> {
    return { kind: this.kind, on: this.on, t: this.cast?.t ?? null, played: this.played, note: this.line?.kind ?? null };
  }
}
