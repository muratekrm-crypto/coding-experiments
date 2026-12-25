import type { RuleId } from '../../core/acts/cityrules.ts';
import { CITY_BARKS, DISTRICT_TALK, GESTURES, JAMMED, PACKED, RULE_KEYS, RULE_PROMPT, SPAT } from '../../core/data/text4.ts';
import type { CityKindId, DistrictId, Game, GameEvent } from '../../core/index.ts';
import type { Hud } from '../../ui/index.ts';
import { widthOf } from '../../ui/prints.ts';
import type { Speech } from '../speech.ts';
import type { Spot, Stage } from '../stage.ts';
import type { Colossus } from './giant.ts';

/** Bad ones in a row, or seconds of doing nothing, until somebody writes it down. Where the hand has to do something new, it is said at once. */
const PATIENCE: Readonly<Record<RuleId, { bad: number; idle: number }>> = {
  slosh: { bad: 2, idle: 10 }, carpet: { bad: 3, idle: 10 }, wave: { bad: 1, idle: 5 }, asleep: { bad: 2, idle: 8 }, band: { bad: 2, idle: 10 },
  soap: { bad: 2, idle: 9 }, whistle: { bad: 2, idle: 10 }, stamps: { bad: 1, idle: 3.5 }, jetlag: { bad: 1, idle: 6 }, floors: { bad: 1, idle: 3.5 },
};
/** And good ones until it is known. */
const KNOWN = 2;
/** Whoever does this has not understood yet. */
const WRONG = new Set<string>(['rolls', 'rug', 'breaks', 'wakes', 'stumbles', 'slipped', 'crowded', 'unstamped', 'springs']);
/** And whoever does this has. */
const TRICK: Readonly<Record<string, RuleId | undefined>> = { glides: 'carpet', nearer: 'jetlag' };
/** Where on the giant the line points: 0..1 from the face to the door, and from the roof to the street. */
const POINTS: Readonly<Record<RuleId, readonly [number, number]>> = {
  slosh: [0.5, 0.2], carpet: [0.94, 0.86], wave: [0.36, -0.02], asleep: [0.2, 0.3], band: [0.5, 0.1], soap: [0.2, 0.3], whistle: [0.6, 0.02], stamps: [0.56, 0.36], jetlag: [0.16, 0.42], floors: [0.5, 0.04],
};
/** How likely something that happens all the time is spoken about. */
const CHANCE: Readonly<Record<string, number>> = { sways: 0.3, glides: 0.35, held: 0.4, slipped: 0.5, whistle: 0.6, clerk: 0.25, nearer: 0.3, later: 0.5, faster: 0.6, lifts: 0.2, knocks: 0.2, winds: 0.15, slides: 0.35, opens: 0.4, unstamped: 0.7 };

/** Who says what in the city, and the two lines of chalk: who is at the door; and what to do, for whoever has tried in vain. */
export class Talk {
  private readonly later: { at: number; fn: () => void }[] = [];
  private time = 0;
  /** Seconds until the giant may speak again. */
  private rest = 5;
  private bad = 0;
  private good = 0;
  private idle = 0;
  /** Of these the rule has been understood. */
  readonly known = new Set<RuleId>();
  private line: RuleId | null = null;
  private name = '';
  /** The last one was by key. */
  keys = false;
  /** Lines written so far. */
  written = 0;
  /** Where somebody behind the window speaks. */
  window: () => (Spot & { size: number }) | null = () => null;

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly speech: Speech, private readonly giant: Colossus, private game: Game) {}

  reset(game: Game): void {
    this.game = game;
    this.later.length = 0;
    this.known.clear();
    this.rest = 4;
    this.bad = this.good = this.idle = 0;
    this.wipe();
    this.hud.chalk.wipe('giant');
    this.name = '';
  }
  private after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }
  private wipe(): void {
    if (this.line) this.hud.chalk.wipe('rule');
    this.line = null;
  }

  /** What is at the door opens its mouth. */
  private say(id: string, lines: readonly string[], o: { hold?: number; loud?: boolean } = {}): void {
    const at = this.giant.brow;
    if (!at || this.speech.quiet || this.speech.far) return;
    this.hud.say(this.speech.line(id, lines), at.x, at.y, { who: 'giant', hold: 1.9, head: 40 * this.giant.unit, ...o });
    this.rest = 7;
    this.speech.hush(4);
  }
  private inside(id: string, lines: readonly string[]): void {
    const at = this.window();
    if (at) this.hud.say(this.speech.line(id, lines), at.x, at.y - 10, { who: 'window1', hold: 2.4, head: 200 * at.size });
  }

  note(e: GameEvent): void {
    const { city } = this.game;
    if (!city || ('level' in e && e.level !== 0)) return;
    const rule = city.rules[0];
    switch (e.type) {
      case 'district':
        this.bad = this.good = this.idle = 0;
        // On the way in from the old town there is a lot to be seen first.
        this.after(this.speech.quiet ? 5 : 1.3, () => this.speech.driver(this.speech.line(`hello ${e.district}`, DISTRICT_TALK[e.district as DistrictId].hello), { hold: 2.4 }));
        break;
      case 'emptied':
        this.wipe();
        this.after(0.4, () => this.speech.driver(this.speech.line(`empty ${e.district}`, DISTRICT_TALK[e.district as DistrictId].empty), { hold: 2.2 }));
        break;
      case 'shoved': {
        if (e.shove.by !== 'you' || !rule) break;
        this.idle = 0;
        const people = e.shove.parties.reduce((n, p) => n + p.people, 0);
        const fine = people > 0 && e.shove.grade !== 'dull';
        let well = people >= 0.8 * this.game.live().unit;
        if (rule === 'asleep') well = fine && e.shove.charge <= 0.5;
        else if (rule === 'band') well = fine;
        else if (rule === 'whistle') well = people > 0;
        // An ordinary one works here, too, and yet it is not the trick of the place: see `TRICK`.
        else if (rule === 'jetlag') well = (city.rule.lag ?? 0) < 1;
        else if (rule === 'carpet') well = false;
        if (well) this.well();
        else this.bad++;
        break;
      }
      case 'gesture': {
        if (TRICK[e.what] === rule && rule) this.well();
        if (WRONG.has(e.what)) [this.bad, this.good] = [this.bad + (e.what === 'crowded' ? 0 : 1), 0];
        const lines = (GESTURES as Readonly<Record<string, readonly string[]>>)[e.what];
        if (lines && this.rest < 4.5 && this.chance(CHANCE[e.what] ?? 0.8)) this.after(0.25, () => this.say(e.what, lines, { hold: 1.5 }));
        break;
      }
      case 'swallowed':
        this.later.length = 0;
        if (e.whole) this.rest = Math.max(this.rest, 2.5);
        break;
      case 'packed':
        if (this.chance(0.4) && !this.speech.quiet) this.after(0.5, () => this.speech.many(this.speech.line('packed', PACKED), this.stage.dough.spot(0.62, 0.45), { hold: 1.5 }));
        break;
      case 'jam':
        this.after(1, () => this.inside(e.crooked ? 'jam crooked' : 'jam', e.crooked ? JAMMED.crooked : JAMMED.calls));
        break;
      case 'unjammed':
        if (e.by !== 'road') this.after(0.2, () => this.inside(`jam ${e.by}`, e.by === 'bang' ? JAMMED.bang : JAMMED.done));
        else this.after(0.8, () => this.speech.driver(this.speech.line('jam left', JAMMED.left), { hold: 2 }));
        break;
      case 'spatOut':
        this.later.length = 0;
        this.after(1.9, () => this.say('spat out', SPAT.out, { hold: 1.8 }));
        break;
      case 'walkedBack':
        this.after(0.5, () => this.say('spat back', SPAT.back, { hold: 1.8 }));
        break;
      case 'phase':
        if (e.phase === 'board') this.idle = 0;
        else this.wipe();
        if (e.phase === 'burst') this.bad = 0;
        break;
      default:
    }
  }
  private dice = 11;
  private chance(p: number): boolean {
    this.dice = (Math.imul(this.dice, 1103515245) + 12345) & 0x7fffffff;
    return (this.dice >> 8) % 1000 < p * 1000;
  }
  private well(): void {
    this.bad = Math.max(0, this.bad - 2);
    const rule = this.game.city?.rules[0];
    if (++this.good >= KNOWN && rule) {
      this.known.add(rule);
      this.wipe();
    }
  }

  frame(dt: number, held: boolean): void {
    this.time += dt;
    this.rest -= dt;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.time >= this.later[i]!.at) this.later.splice(i, 1)[0]!.fn();
    const { game, giant, hud, speech, stage } = this;
    const { city, bus } = game;
    if (!city) return;
    const board = bus.phase === 'board' && !speech.far;
    const s = hud.scale;
    const v = stage.app.visible;

    // Who it is: under the plate that says how many are left.
    const at = city.giant;
    const name = at && board && giant.there ? `${at.name}${at.of > 1 ? `  ${at.index + 1}/${at.of}` : ''}${at.goes > 1 ? `  ${at.gone}/${at.goes} folded` : ''}` : '';
    if (name !== this.name) hud.chalk.wipe('giant');
    this.name = name;
    // At night there is a sign for that.
    const { night } = game;
    // In a narrow window the great number comes close: a long name is written smaller there.
    const room = hud.count.rect.x - v.x - 46 * s;
    const size = Math.min(36 * s, Math.floor((36 * s * room) / Math.max(1, widthOf(name, 36 * s, 'Tabela Display'))));
    if (name && !night && hud.count.rect.width > 0) hud.chalk.write('giant', name, v.x + 30 * s, v.y + 176 * s, { size: Math.max(30 * s, size), align: 'left', rot: -0.012 });

    // What to do, once somebody has had the time to find out.
    const rule = city.rules[0];
    if (board && bus.scream === null) this.idle = held ? 0 : this.idle + dt;
    const wants = board && !!rule && giant.there && !this.known.has(rule) && !city.jam && (this.bad >= PATIENCE[rule].bad || this.idle > PATIENCE[rule].idle || this.line === rule);
    if (wants && giant.view) {
      if (this.line !== rule) {
        this.wipe();
        this.line = rule;
        this.written++;
      }
      const [u, w] = POINTS[rule];
      const to = (rule === 'floors' ? giant.roof() : giant.on(u, w)) ?? { x: v.x + 600, y: v.y + 600 };
      const words = (this.keys && RULE_KEYS[rule]) || RULE_PROMPT[rule];
      // In the sky over it, under its name. One that is as high as the picture has free sky beside it, whether it stands or lies.
      const tall = city.giant?.kind === 'tower';
      const size = 54 * s;
      const half = widthOf(words, size, 'Tabela Display') / 2;
      const x = Math.max(v.x + 30 * s + half, v.x + (night ? 640 : tall ? 0 : 400) * s);
      const y = tall ? v.y + 330 * s : Math.max(v.y + 262 * s, Math.min(v.y + 330 * s, giant.top - 90 * s));
      hud.chalk.write('rule', words, x, y, { size, to: { x: Math.max(v.x + 160 * s, to.x), y: to.y - 12 * s }, bow: tall ? -0.16 : 0.22 });
    } else if (this.line) this.wipe();

    // Small talk.
    if (board && !held && at && giant.state === 'stands' && speech.bored && this.rest <= 0 && !this.line) this.say(`bark ${at.kind}`, CITY_BARKS[at.kind as CityKindId]);
  }

  /** What one does here has been understood. */
  get knows(): boolean {
    const rule = this.game.city?.rules[0];
    return rule !== undefined && this.known.has(rule);
  }
  /** Who is at the door, by name. */
  get who(): string | null {
    return this.name || null;
  }
  state(): Record<string, unknown> {
    return { line: this.line, written: this.written, bad: this.bad, good: this.good, known: [...this.known], name: this.name };
  }
}
