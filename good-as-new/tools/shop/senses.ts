/**
 * What a test shows, in words: `describe` of the game says the same in one fixed sentence each, for
 * machines; here it is told, and never twice in a row alike. Whatever way of testing isn't in here yet
 * is told in the game's own words, so new ones work at once.
 */
import type { Cranking, Dash, Mood, Observation, PlaceKind, Sign, Smells, Smoke, Stain } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import { Ears, grade } from './ears.ts';
import { lowerName, theName } from './names.ts';
import { cap, count, list, many, together } from './vary.ts';

type Seen<T extends Observation['test']> = Extract<Observation, { test: T }>;

/** Just showing, and plain to see. With the name of the part in front. */
const SIGNS: Record<Sign, readonly [string, string]> = {
  glazed: ['is starting to shine', 'is polished as shiny as glass'],
  frayed: ['has a few loose threads at the edge', 'is frayed, with threads hanging off'],
  perished: ['has gone hard, with fine cracks', 'is brittle with age and cracked all over'],
  split: ['has a small split in it', 'is split wide open'],
  cracked: ['has a hairline crack', 'is cracked right through'],
  furred: ['has a little green-white fur on it', 'is thick with green-white fur'],
  sooty: ['wears a thin coat of soot', 'is black with soot'],
  corroded: ['has spots of corrosion', 'is eaten away by corrosion'],
  worn: ['is a little worn', 'is worn down'],
  burnt: ['is burnt at the edge', 'is burnt through'],
  holed: ['has a pinhole in it', 'has a hole in it'],
  clogged: ['has dust and flies in it', 'is clogged solid'],
  gone: ['has a piece missing from its rubber ring', 'has nothing left of its rubber ring'],
  torn: ['has a tear in it', 'is torn in two'],
  bent: ['is a little bent', 'is badly bent'],
  bulged: ['bulges a little', 'bulges like a cushion'],
  greasy: ['has a smear of old grease on it', 'has a thick ring of old grease on it'],
  rusty: ['has a bloom of rust', 'is rusty all over'],
};
const STAINS: Record<Stain['of'], string> = { water: 'water', crust: 'white crust', oil: 'oil', soot: 'black dust', dust: 'dust' };
const SMELLS: Record<keyof Smells, string> = { rubber: 'hot rubber', petrol: 'petrol', sweet: 'something sweet', oil: 'burnt oil', exhaust: 'exhaust gas' };
export const PLACES: Record<PlaceKind, string> = {
  tube: 'round it', hole: 'over the hole', link: 'to hold it together', joint: 'in the joint', gap: 'in the gap', contact: 'on the contact',
};

export class Senses {
  readonly ears: Ears;
  private readonly bench: Bench;
  private readonly words: { [T in Observation['test']]?: (seen: Seen<T>) => string };

  constructor(bench: Bench) {
    this.bench = bench;
    this.ears = new Ears(bench);
    this.words = this.table();
  }

  tell(seen: Observation): string {
    const own = this.words[seen.test] as ((seen: Observation) => string) | undefined;
    if (own === undefined) return this.bench.game.content.describe(seen);
    return own(seen);
  }

  private say(key: string, ...shapes: readonly string[]): string { return this.bench.say(key, ...shapes); }

  /** The most striking ones, place by place. */
  stains(all: readonly Stain[], most = 3): string {
    const places = new Map<string, string[]>();
    for (const { of, where, much } of all.slice(0, most)) {
      places.set(where, [...(places.get(where) ?? []), `${grade(much, 'plenty of ', [0.3, 'a little '], [0.75, ''])}${STAINS[of] ?? of}`]);
    }
    return list([...places].map(([where, what]) => `${list(what)} ${where}`));
  }

  /** Only what has run out, for a lamp that is after nothing else. */
  wet({ name, stains, signs, fitted }: Seen<'look'>): string {
    if (stains.length === 0 || !fitted) return '';
    const marks = signs.map(({ sign, much }) => SIGNS[sign]?.[much < 0.5 ? 0 : 1] ?? `is ${sign}`);
    return `${cap(this.stains(stains))}.${marks.length === 0 ? '' : ` ${cap(theName(name))} ${list(marks)}.`}`;
  }

  smells(all: Smells): string {
    const there = (Object.keys(all) as (keyof Smells)[]).filter((one) => all[one] > 0.1).sort((a, b) => all[b] - all[a]);
    if (there.length === 0) return '';
    const what = list(there.map((one) => `${grade(all[one], 'strongly of', [0.25, 'faintly of'], [0.6, 'of'])} ${SMELLS[one] ?? one}`));
    return this.say('smells', `It smells ${what}.`, `The air smells ${what}.`, `Your nose says: ${what.replace(/^(strongly |faintly )?of /, '$1')}.`);
  }

  private smoke({ white, blue, black }: Smoke): string[] {
    const out = [[white, 'white vapour'], [blue, 'blue smoke'], [black, 'black smoke']] as const;
    return out.filter(([much]) => much > 0.2).map(([much, what]) => `${much > 0.65 ? 'thick ' : ''}${what} from the exhaust`);
  }

  dials({ temp, charge, lamps }: Dash, runs: boolean): string {
    const water = grade(temp, 'in the red', [0.05, 'at the bottom'], [0.35, 'low'], [0.65, 'in the middle'], [0.85, 'high']);
    const battery = grade(charge, 'high', [0.45, 'low'], [0.85, 'in the middle']);
    const lamp = (much: number, name: string) => (much < 0.12 ? [] : [`the ${name} lamp ${much < 0.7 ? 'glows' : 'is on'}`]);
    const lit = [...lamp(lamps.charge, 'red charge'), ...lamp(lamps.oil, 'oil')];
    return together(
      this.say('dials', `The water needle stands ${water}, the battery needle ${battery}.`, `Water: ${water}. Battery: ${battery}.`, `The needle for the water is ${water}, the one for the battery ${battery}.`),
      lit.length > 0 ? `${cap(list(lit))}.` : runs ? this.say('no lamps', 'No lamp is lit.', 'The lamps are dark.') : '',
    );
  }

  warmth(degrees: number): string {
    return grade(degrees, 'so hot that water dances on it', [16, 'cold'], [30, 'neither cold nor warm'], [44, 'hand-warm'],
      [58, 'hot, but a hand can stay on it'], [78, 'too hot to hold'], [115, 'too hot to touch']);
  }

  /** What the starter does on the key. */
  key({ seconds, rpm, clicks, dims }: Cranking, starts: boolean): string {
    const lights = grade(dims, 'the lights all but go out', [0.25, 'the lights stay bright'], [0.7, 'the lights go dim']);
    if (clicks > 0) return `it only clicks, rapid as a sewing machine, and ${lights}`;
    if (rpm < 15) return `there is one click at most, nothing turns, and ${lights}`;
    const turns = `the starter turns ${grade(rpm, 'briskly', [90, 'slowly, groaning'], [150, 'a little lazily'])}`;
    return starts
      ? `${turns}, ${lights}, and the engine catches ${grade(seconds, 'only after a long time', [0.8, 'at once'], [2.2, 'after a second or two'], [3.5, 'after some seconds'])}`
      : `${turns}, ${lights}, and the engine never catches`;
  }

  private keys(before: Cranking, after: Cranking): string {
    return this.key(before, before.starts) === this.key(after, after.starts)
      ? this.say('key same', `The key brings the same as before: ${this.key(after, after.starts)}.`, `No difference. On the key ${this.key(after, after.starts)}.`)
      : this.say('key other', `Before, ${this.key(before, before.starts)}. Now ${this.key(after, after.starts)}.`, `On the key it was: ${this.key(before, before.starts)}. Now: ${this.key(after, after.starts)}.`);
  }

  private wetness({ water, oil, crust }: { water: number; oil: number; crust: number }): string {
    return list([
      ...(water < 0.12 ? [] : [water < 0.5 ? 'damp' : 'dripping wet']), ...(oil < 0.12 ? [] : [oil < 0.5 ? 'a little oily' : 'thick with oil']),
      ...(crust < 0.12 ? [] : [crust < 0.5 ? 'crusted white here and there' : 'crusted white all over']),
    ]) || 'dry';
  }

  private table(): Senses['words'] {
    const { ears } = this;
    const say = (key: string, ...shapes: readonly string[]) => this.say(key, ...shapes);
    const awake = <T extends { mood: Mood }>(tell: (seen: T) => string) => (seen: T): string =>
      (seen.mood.runs ? tell(seen) : say('needs engine', "The engine can't be got to run, so this shows nothing.", 'Without a running engine there is nothing to learn here.'));

    return {
      stand: ({ mood, heard, smells, stains, smoke, steam, dash }) => {
        const sights = [
          ...steam.map(({ name, much }) => `${much > 0.6 ? 'a jet of ' : ''}steam from ${theName(name)}`), ...this.smoke(smoke),
        ];
        const spots = stains.length === 0 ? '' : `${cap(this.stains(stains, 2))}.`;
        const air = this.smells(smells);
        return together(
          ears.listen(mood, heard.slice(0, 2)),
          sights.length > 0 ? say('sights', `You see ${list(sights)}.`, `There is ${list(sights)}.`, `What catches your eye: ${list(sights)}.`)
            : air + spots === '' ? say('no sights', 'There is nothing to see or smell that would catch you.', 'Nothing drips, nothing smokes, nothing smells.', 'Your eyes and your nose find nothing.') : '',
          spots, air, dash === null ? '' : this.dials(dash, mood.runs),
        );
      },
      listen: ({ mood, heard }) => ears.listen(mood, heard),
      rod: ({ where, mood, heard }) => ears.rod(where, mood, heard),
      strip: ({ where, mood, heard, dead }) => ears.strip(where, mood, heard, dead),
      tea: awake(({ ripples, pattern }) => {
        const deep = grade(ripples, 'deep', [0.35, 'very fine'], [0.7, 'clear']);
        const rings = pattern === 'in threes' ? 'three rings, then a gap, and three rings again'
          : pattern === 'wild' ? 'no order at all, it slops about' : `${deep} rings, one like the other`;
        return say('tea', `You stand a glass of tea on the engine and watch: ${rings}.`, `The tea on the rocker cover shows ${rings}.`, `A glass of tea on the engine. In it: ${rings}.`);
      }),
      heat: ({ name, degrees, puffs }) => together(
        say('heat', `${cap(theName(name))} is ${this.warmth(degrees)}.`, `Your hand says: ${this.warmth(degrees)}.`, `You hold your palm to ${theName(name)}. ${cap(this.warmth(degrees))}.`),
        puffs < 0.06 ? '' : puffs < 0.3 ? say('puffs', 'Small hot puffs brush your palm.', 'Something breathes on your palm, in small hot puffs.') : say('big puffs', 'Hot puffs hit your palm.', 'Against your palm, one hot puff after another.'),
      ),
      buzz: ({ name, buzz, gritty }) => {
        const it = gritty > 0.1 ? `buzzes under your hand, ${gritty > 0.45 ? 'as if it were full of gravel' : 'with some grit in it'}`
          : grade(buzz, 'shakes hard', [0.03, 'lies still'], [0.25, 'trembles a little with the engine'], [0.6, 'shakes with the engine']);
        return say('buzz', `${cap(theName(name))} ${it}.`, `You lay your hand on ${theName(name)}. It ${it}.`, `Under your palm, ${theName(name)} ${it}.`);
      },
      wet: (seen) => say('wet', `${cap(theName(seen.name))} feels ${this.wetness(seen)}.`, `You run your fingers over ${theName(seen.name)}. ${cap(this.wetness(seen))}.`, `Round ${theName(seen.name)} it is ${this.wetness(seen)}.`),
      play: ({ name, mm }) => {
        const it = grade(mm, 'rocks so far that you can see it', [0.25, 'sits firmly'], [1.3, 'gives by a hair'], [4, 'rocks, with a dull knock'], [8, 'rocks by half a finger']);
        return say('play', `You take hold of ${theName(name)} and rock it. It ${it}.`, `${cap(theName(name))} ${it}.`, `Back and forth: ${theName(name)} ${it}.`);
      },
      smell: ({ smells }) => this.smells(smells) || say('no smell', 'It smells of nothing in particular.', 'Iron, dust, tea. Nothing else.', 'Your nose finds nothing.'),
      look: (seen) => this.look(seen),
      wipe: awake(({ shows }) => {
        const start = say('wiped', 'You wipe everything dry, let it get hot, and watch.', 'A rag over everything, then the engine runs and you wait beside it with the lamp.');
        const [first, second] = shows.map(({ of, where, minutes }) => `after ${many(minutes, 'minute')}, ${STAINS[of] ?? of} ${where}`);
        if (first === undefined) return together(start, say('stays dry', 'Everything stays dry.', 'Not a drop anywhere.'));
        return together(start, `The first thing to show, ${first}.`, second === undefined ? '' : shows[0]!.minutes === shows[1]!.minutes ? `And hardly later, ${second.replace(/^[^,]*, /, '')}.` : `The next, ${second}.`);
      }),
      splash: awake(({ before, after }) => together(say('splash', 'You tip water on the running belt.', 'A splash of water on the belt.', 'You let water run over the belt.'), ears.changes(before, after))),
      mist: awake(({ mood, after, heard, sparks }) => together(
        say('mist', 'You turn off the light and spray a mist over the leads.', 'Light out. A fine mist over the leads.'),
        sparks.length === 0 ? say('no sparks', 'Not a spark to be seen.', 'It stays dark.')
          : say('sparks', `Blue sparks jump from ${list(sparks.map(({ name }) => theName(name)))}.`, `Along ${list(sparks.map(({ name }) => theName(name)))}, small blue sparks.`),
        after.uneven > mood.uneven + 0.2 || !after.runs ? (after.runs ? ears.engine(after) : 'The engine dies.')
          : heard.length === 0 ? say('mist nothing', "The engine doesn't mind.", 'The engine runs on as before.') : ears.noises(heard, 1),
      )),
      press: ({ mm }) => {
        if (mm >= 44) return say('no belt', 'The belt hangs loose, or there is none.', 'Your thumb finds no belt that would push back.');
        const much = grade(mm, 'by more than two fingers', [5, 'not at all, it is hard as a board'], [9, 'by less than a finger'], [14, "by about a finger's breadth"], [22, 'by nearly two fingers']);
        return say('press', `Under your thumb the belt gives ${much}.`, `You press the belt between the pulleys. It gives ${much}.`, `Thumb on the longest run of the belt: it gives ${much}.`);
      },
      beltoff: awake(({ before, after }) => ears.changes(before, after)),
      spin: ({ name, rough, coasts }) => {
        const turns = grade(rough, 'grinds as if it were full of gravel', [0.12, 'turns like silk'], [0.4, 'turns with a little grit in it']);
        const on = grade(coasts, `goes on by itself for ${count(coasts)} turns`, [0.75, 'stops at once'], [1.5, 'stops after one turn']);
        return say('spin', `You spin ${theName(name)} by hand. It ${turns}, and ${on}.`, `${cap(theName(name))} ${turns} and ${on}.`, `One flick with the finger: ${theName(name)} ${turns}, and ${on}.`);
      },
      squeeze: ({ name, hard, perished, degrees }) => {
        const inside = grade(hard, 'hard as a tyre', [0.2, 'soft, with nothing pressing from inside'], [0.7, 'half hard']);
        const rubber = grade(perished, 'sticky and swollen', [0.35, 'firm and springy'], [0.6, 'a little soft']);
        return say('squeeze', `You squeeze ${theName(name)}. It is ${this.warmth(degrees)}, and ${inside}. The rubber feels ${rubber}.`,
          `${cap(theName(name))} between your fingers: ${inside}, ${this.warmth(degrees)}. The rubber is ${rubber}.`);
      },
      twist: ({ name, moves, before, after }) => together(
        moves ? say('twists', `You take ${theName(name)} and turn it. It moves on its post, by hand.`, `${cap(theName(name))} turns on its post when you twist it.`) : say('no twist', `${cap(theName(name))} sits tight.`, `You can't twist ${theName(name)}. It sits tight.`),
        this.keys(before, after),
      ),
      jump: ({ over, before, after }) => together(
        { clamps: 'You bridge the battery clamps with the jump lead.', strap: 'A jump lead from the engine block to the battery.', battery: 'The jump lead goes to the battery on the bench.' }[over],
        this.keys(before, after),
      ),
      rev: awake(({ idle, blip, high, pops }) => {
        const fresh = blip.filter(({ kind, beat }) => !idle.some((one) => one.kind === kind && one.beat === beat));
        return together(
          say('rev', 'You bring the revs up and hold them there.', 'Foot down, and hold it.', 'You rev it up and keep it up.'),
          fresh.length === 0 ? '' : say('blip', `As the revs jump up, ${ears.noises(fresh, 1).replace(/^./, (first) => first.toLowerCase())}`, `The moment they rise: ${ears.noises(fresh, 1).replace(/^./, (first) => first.toLowerCase())}`),
          ears.changes(idle, high),
          pops > 0.15 ? say('pops', 'When the foot comes off, it pops in the exhaust.', 'Foot off: a pop in the exhaust.') : '',
        );
      }),
      overnight: ({ key, heard, smoke }) => together(
        `In the morning, stone cold, you turn the key: ${this.key(key, key.starts)}.`, ears.noises(heard, 1),
        this.smoke(smoke).length === 0 ? '' : `There is ${list(this.smoke(smoke))}.`,
      ),
      clutch: awake(({ after, heard }) => together(
        say('clutch', 'Handbrake on, second gear, and you let the clutch in until the engine has to work.', 'You make it pull against the handbrake.'), ears.engine(after), ears.noises(heard),
      )),
      key: ({ key }) => `${cap(this.key(key, key.starts))}.`,
      lights: awake(({ idle, high, lamp, heard }) => together(
        say('lights', `Lights on. At idle the headlamps are ${grade(idle, 'bright', [0.55, 'dim'], [0.85, 'a little dull'])}, and ${high > idle + 0.12 ? 'they brighten with the revs' : 'they stay so with the revs'}.`,
          `The headlamps are ${grade(idle, 'bright', [0.55, 'dim'], [0.85, 'a little dull'])} on the wall. ${high > idle + 0.12 ? 'With more revs they brighten.' : 'More revs change nothing about them.'}`),
        lamp > 0.12 ? 'The charge lamp glows.' : '', ears.noises(heard),
      )),
      feeler: ({ mood, gaps, widest, quieter }) => {
        const sorted = [...gaps].sort((a, b) => a - b);
        const [middle, most] = [sorted[Math.floor(gaps.length / 2)]!, sorted.at(-1)!];
        return together(
          most - middle < 0.12 ? say('gaps alike', `The blades go through all eight gaps: every one close to ${middle.toFixed(2)}.`, `Eight gaps, and all of them close to ${middle.toFixed(2)}.`)
            : say('gap wide', `At tappet ${widest} the blade falls straight through: ${most.toFixed(2)}. The others are close to ${middle.toFixed(2)}.`, `Seven gaps close to ${middle.toFixed(2)}, and one of ${most.toFixed(2)}, at tappet ${widest}.`),
          !mood.runs ? "The engine can't be got to run, so there is nothing to hear." : quieter > 0.08
            ? say('blade quiet', `With a blade in the gap at tappet ${widest} while it runs, the ticking goes away.`, `You slide a blade in at tappet ${widest} with the engine running, and the ticking stops.`)
            : say('blade same', 'A blade in the gap while it runs changes nothing to the ear.', 'With the engine running you slide a blade into the widest gap. It sounds the same.'),
        );
      },
      warm: awake(({ minutes, degrees, cold, hot }) => together(
        minutes === 0 ? 'It is warm already.' : degrees > 75 ? `After ${many(minutes, 'minute')} it is hot.` : `After ${many(minutes, 'minute')} it is no more than warm.`, ears.changes(cold, hot),
      )),
      dash: ({ mood, ...dash }) => together(ears.engine(mood), this.dials(dash, mood.runs)),
    };
  }

  private look({ name, fitted, hiddenBy, signs, stains, missing, patch }: Seen<'look'>): string {
    const what = theName(name);
    if (hiddenBy.length > 0) return this.say('hidden', `You can't see ${what} from here. ${cap(list(hiddenBy.map(theName)))} ${hiddenBy.length > 1 ? 'hide' : 'hides'} it.`, `${cap(what)} sits behind ${list(hiddenBy.map(theName))}. Out of sight.`, `The lamp only finds ${list(hiddenBy.map(theName))}. ${cap(what)} is behind it.`);
    const marks = signs.map(({ sign, much }) => SIGNS[sign]?.[much < 0.5 ? 0 : 1] ?? `is ${sign}`);
    const plural = /s$/.test(name) && !/ss$/.test(name);
    const it = marks.length === 0 ? '' : plural ? list(marks).replace(/\bis\b/g, 'are').replace(/\bhas\b/g, 'have').replace(/\blooks\b/g, 'look') : list(marks);
    return together(
      fitted ? '' : this.say('on the cloth', 'It lies on the cloth.', 'You pick it up from the cloth.', 'It is in your hand.'),
      it !== '' ? this.say('signs', `${cap(what)} ${it}.`, `The lamp on ${what}: ${plural ? 'they' : 'it'} ${it}.`, `You bring the lamp close. ${cap(what)} ${it}.`)
        : this.say('no signs', `The lamp finds nothing wrong with ${what}.`, `${cap(what)} ${plural ? 'look as they' : 'looks as it'} should.`, `You go over ${what} with the lamp. Nothing to see.`, `${cap(lowerName(name))}: nothing that catches the light.`),
      missing === 0 ? '' : `${cap(many(missing, 'nut'))} or bolt${missing === 1 ? '' : 's'} that should hold it ${missing === 1 ? "isn't" : "aren't"} there.`,
      patch === null ? '' : `There is ${patch.name} ${PLACES[patch.place] ?? ''}, ${{ good: 'holding well', tired: 'near its end', gone: 'no longer holding' }[patch.state]}.`,
      stains.length === 0 ? '' : `There is ${this.stains(stains)}.`,
    );
  }
}
