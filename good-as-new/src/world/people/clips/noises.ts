/**
 * Doing the noise of a car with all one has. The voice says when: it knows every beat of what it is
 * about to do, so the body can be there a little earlier.
 *
 * The mouth is the middle of the picture. It opens as far as it goes, wider than anybody would do it
 * in company, for as long as something is heard, and nothing comes near it: hands stay a forearm
 * away, or go to the ears. Everything is told twice over, once by the face (what it sounds like) and
 * once by the hands (what does it): a wheel to hold on to, a key to turn, a thread that is pulled out
 * of the thing.
 *
 * And it is done for somebody. He looks at you, does it, stops as if for a photograph, and looks at
 * you again: did you hear that?
 */
import { Vector3 } from 'three';
import { POSES } from '../puppet-poses.ts';
import type { Mouth } from '../puppet-mesh.ts';
import type { Side } from '../puppet-rig.ts';
import { clip } from './actor.ts';
import type { Actor, Clip, Script } from './actor.ts';
import { clutched, other, to } from './basics.ts';
import type { Bend, Mien } from './frame.ts';
import type { HandShape, Out, Spot, Where } from './spots.ts';

/**
 * How somebody does it: as if there were an audience, ashamed and yet as well as he can, or with the
 * least that works. The mouth is the same in all three.
 */
type Style = 'show' | 'shy' | 'least';
const STYLES: Readonly<Record<string, Style>> = { sabri: 'least', hayri: 'shy', fikret: 'show', bride: 'show' };
/** Who has a picture of her own for a noise. */
const OWN: Readonly<Record<string, Readonly<Record<string, string>>>> = { bride: { rattle: 'tins' } };
const styleOf = ({ stage: { name }, manner: { show } }: Actor): Style => STYLES[name] ?? (show > 0.7 ? 'show' : show > 0.45 ? 'shy' : 'least');
/** How much of the rest of the body goes along. */
const BODY: Readonly<Record<Style, number>> = { show: 1, shy: 0.8, least: 0.38 };

/** Back and shoulders. `y` and `z` are towards the hand that works. */
type Back = Omit<Bend, 'heels'> & { readonly heels?: number };
interface Picture {
  readonly back: Back;
  readonly face: Mien;
}
/** Where a hand winds up, and where it is as long as something is heard. */
interface Hand {
  readonly ready: Spot;
  readonly key: Spot;
}
interface Hands {
  readonly main: Hand;
  /** The other hand: left out, it hangs, or stays behind his back, or has the hat. */
  readonly spare?: Hand;
}

/** This very pose. */
interface Now {
  readonly a: Actor;
  /** The hand that works, and the other one if it has anything to do. */
  readonly main: Side;
  readonly spare: Side | null;
  readonly works: Hand;
  /** His hat is the wheel. */
  readonly driven: boolean;
  readonly big: number;
  /** Poses since the first sound. */
  readonly t: number;
  /** 0 quiet, 1 as loud as it gets. */
  readonly up: number;
  /** Which beat this is, and how much it matters: 0 where one is missing. */
  readonly n: number;
  readonly much: number;
  /** It begins now. */
  readonly strikes: boolean;
  readonly pitch: number;
}

interface Doing {
  /** What the mouth is like while something is heard, and how many degrees the jaw hangs. Two of them take turns, a pose each: it trembles. */
  readonly mouth: readonly [Mouth, number] | readonly [Mouth, number, Mouth, number];
  /** Between two beats. */
  readonly shut?: Mouth;
  /** The body doesn't come down between two beats. */
  readonly stays?: true;
  readonly ready: Picture;
  readonly key: Picture;
  /** A steering wheel: whoever has a hat in his hands takes that. */
  readonly wheel?: true;
  readonly hands: Readonly<Record<Style, Hands>>;
  /** On top of it, in every pose from the first sound to the last. */
  goes?(now: Now): void;
}

const spot = (at: Out, fingers: Out, palm: Out, grip: HandShape, elbow: Out = [0.8, -0.9, -0.2]): Spot => ({ from: 'chest', at, fingers, palm, elbow, grip });
const stays = (at: Spot): Hand => ({ ready: at, key: at });

/** As far as this from the middle of the wheel, centimetres. */
const RIM = 17;
const WHEEL = stays(spot([RIM, 5, 30], [-0.25, 0.4, 0.88], [-1, 0.05, -0.15], 'fist', [1, -0.7, 0]));
/** An elbow as high as a shoulder, and the rest hangs down from it. */
const STRING = spot([31, -12, 16], [-0.1, -1, 0.15], [-0.75, 0, -0.6], 'soft', [0.9, 0.75, 0.1]);
/** The hat is the wheel, with the brim in both hands. */
const HAT_WHEEL = (side: Side): Spot => ({ ...POSES.brim[side], from: 'chest', at: [15.2, 1, 28] });
const PINCHED = (at: Out): Spot => spot(at, [-0.35, 0.55, 0.75], [-0.6, 0.1, -0.7], 'pinch');

/** Turns the wheel to the side of the hand that works, by so many degrees. */
function steer({ a, main, spare, driven }: Now, degrees: number, shakes: Out = [0, 0, 0]): void {
  const [x, y, z] = shakes;
  const turn = (degrees / 180) * Math.PI;
  const rim = driven ? 15.2 : RIM;
  const [out, up] = [rim * (Math.cos(turn) - 1), rim * Math.sin(turn)];
  if (driven) {
    // The hat hangs on the right hand and turns with it, and these two are what the front is to a hand on a brim.
    const [twist, tip] = [-0.42 * degrees, 0.87 * degrees];
    a.follow({ hand_r: [out + x, y - up, z, twist, tip, 0], hand_l: [out - x, y + up, z, -twist, -tip, 0] });
    return;
  }
  a.follow({ [`hand_${main}`]: [out + x, y - up, z, -degrees, 0, 0], ...(spare !== null && { [`hand_${spare}`]: [out - x, y + up, z, degrees, 0, 0] }) });
}
/** Past you, to the side: whoever is ashamed does it for the wall. */
const aside = (a: Actor) => (): Vector3 => {
  const { root, yaw } = a.puppet.moves;
  return new Vector3(-0.8, 1.5, -2).applyAxisAngle(new Vector3(0, 1, 0), (yaw * Math.PI) / 180).add(root);
};
const nudged = (a: Actor, side: Side | null, [out, up, front]: Out, twist = 0, tip = 0, sway = 0): void => {
  if (side !== null) a.follow({ [`hand_${side}`]: [out, up, front, twist, tip, sway] });
};

const CALM: Mien = { brows: [0.5, 0.5], knit: [0, 0], lids: [0.1, 0.1], under: [0, 0], cheeks: [0, 0] };
const SCREWED: Mien = { brows: [-0.9, -0.9], knit: [1, 1], lids: [-1.2, -1.2], under: [1, 1], cheeks: [1.3, 1.3] };
const POPPING: Mien = { brows: [1.2, 1.2], knit: [-0.2, -0.2], lids: [0.5, 0.5], under: [0, 0], cheeks: [0, 0] };
const GLARING: Mien = { brows: [-1, -1], knit: [1, 1], lids: [0.25, 0.25], under: [0.5, 0.5], cheeks: [1, 1] };

const NOISES: Readonly<Record<string, Doing>> = {
  /** *Tak tak tak*: a finger that goes like a pointer, and a head that pecks. Small, dry, quick. */
  tick: {
    mouth: ['wide', 15],
    ready: { back: { waist: [-3, 0, 0], neck: [-3, 0, 0], head: [2, 0, 0], shoulders: [1.5, 1.5, 0] }, face: CALM },
    key: { back: { waist: [-4, 0, 0], neck: [-6, 0, 0], head: [-9, 0, 0], shoulders: [2.5, 2.5, 0] }, face: { ...POPPING, cheeks: [0.6, 0.6] } },
    hands: {
      show: { main: stays(spot([26, 9, 22], [0.05, 1, 0.15], [-0.5, -0.1, 0.85], 'point')), spare: stays(spot([24, -20, 20], [0.4, 0.2, 0.9], [-0.1, 1, 0.1], 'open')) },
      shy: { main: stays(spot([26, -2, 24], [0.05, 1, 0.15], [-0.5, -0.1, 0.85], 'point')) },
      least: { main: stays(spot([20, -9, 24], [0, 0.9, 0.4], [-0.6, -0.2, 0.75], 'point')) },
    },
    goes: ({ a, main, n, up }) => {
      const way = n % 2 === 0 ? 1 : -1;
      nudged(a, main, [6 * way, -2 * up, 0], 0, 0, 34 * way);
      a.hit({ head: [0, 0, 5 * way * up] });
    },
  },
  /** *Tok. Tok.* From deep down: something hits the lid from below, and it goes through both knees each time. */
  knock: {
    mouth: ['round', 30],
    ready: { back: { waist: [2, 0, 0], chest: [2, 0, 0], shift: [0, 1, 0], head: [4, 0, 0], shoulders: [3, 3, 0] }, face: CALM },
    key: { back: { waist: [-3, 0, 0], chest: [-3, 0, 0], shift: [0, -7, -2], head: [3, 0, 0], neck: [-2, 0, 0], shoulders: [5, 5, 2] }, face: POPPING },
    hands: {
      show: {
        main: { ready: spot([5, -17, 24], [-0.35, 0.55, 0.75], [-0.9, 0.3, -0.2], 'fist'), key: spot([4, 1, 28], [-0.3, 0.9, 0.35], [-0.9, 0.1, -0.3], 'fist') },
        spare: { ready: spot([6, 8, 29], [-0.8, 0, 0.6], [0, -1, 0], 'flat'), key: spot([6, 14, 29], [-0.8, 0.1, 0.6], [0, -1, 0], 'flat') },
      },
      shy: { main: { ready: spot([12, 3, 22], [-0.3, 0.6, 0.7], [-0.6, -0.7, 0.2], 'fist'), key: spot([4, -10, 22], [-0.5, -0.3, 0.8], [-0.4, -0.9, 0.1], 'fist') } },
      least: { main: { ready: spot([18, 4, 22], [-0.1, 0.85, 0.5], [-1, 0, 0], 'fist'), key: spot([16, -7, 31], [-0.15, 0.1, 1], [-1, 0, 0], 'fist') } },
    },
  },
  /**
   * *Cıyk*: high and thin, so nothing about it is big. Lips pulled wide over shut teeth, a thread drawn out between
   * two fingers, a little further with every beat, and he is up on his toes and stays there.
   */
  squeal: {
    mouth: ['ciyk', 9],
    stays: true,
    ready: { back: { waist: [-5, -2, 0], chest: [-4, 0, 0], neck: [-3, 0, 0], head: [2, 0, 0], shift: [0, -4, 0], shoulders: [1, 1, 1] }, face: CALM },
    key: { back: { waist: [2, 0, -1], chest: [4, 0, -2], neck: [3, 0, 0], head: [-3, 0, 8], shift: [0, 5, 0], shoulders: [9, 9, 1], heels: 26 }, face: SCREWED },
    hands: {
      show: { main: { ready: PINCHED([3, -9, 25]), key: PINCHED([31, 1, 21]) }, spare: { ready: PINCHED([3, -10, 26]), key: PINCHED([9, -13, 25]) } },
      shy: { main: { ready: PINCHED([3, -14, 22]), key: PINCHED([27, 0, 21]) }, spare: { ready: PINCHED([3, -14, 23]), key: PINCHED([5, -15, 23]) } },
      least: { main: { ready: PINCHED([4, -16, 23]), key: PINCHED([22, -8, 24]) } },
    },
    // It never springs back: a thread that is drawn out stays drawn out, and trembles.
    goes: ({ a, main, n, t, up, works }) => {
      const left = 0.62 ** (n + up);
      const [x, y, z] = [0, 1, 2].map((i) => ((works.ready.at[i] as number) - (works.key.at[i] as number)) * left) as unknown as Out;
      nudged(a, main, [x, y + (t % 2 === 0 ? 0.5 : -0.5) * up, z]);
    },
  },
  /** *Hırrr*: somebody holds on to a wheel, and the whole car growls under him. */
  growl: {
    mouth: ['teeth', 34, 'teeth', 25],
    wheel: true,
    ready: { back: { waist: [-3, 0, 0], chest: [-3, 0, 0], neck: [-3, 0, 0], shoulders: [3, 3, 1] }, face: CALM },
    key: { back: { waist: [-3, 0, 0], chest: [-4, 0, 0], neck: [-7, 0, 0], head: [9, 0, 0], shoulders: [8, 8, 2], shift: [0, -6, -3] }, face: { ...POPPING, cheeks: [1.2, 1.2] } },
    hands: { show: { main: WHEEL, spare: WHEEL }, shy: { main: WHEEL, spare: WHEEL }, least: { main: WHEEL } },
    goes: (now) => {
      const s = (now.t % 2 === 0 ? 1 : -1) * now.up;
      // A wheel that is only held could be anything. One that is turned is a car.
      const leans = Math.sin((now.t / 16) * Math.PI * 2) * Math.min(1, now.t / 4);
      steer(now, 5 * s + 32 * leans * now.big ** 0.4, [0.4 * s, 1.1 * s, 0]);
      const z = -to(now.main) * leans * now.big;
      now.a.hit({ waist: [0, 0, 3 * z], chest: [1.2 * s, 0, 1.6 * s * now.big + 4 * z], head: [0, 3 * s, 2 * s + 4 * z], shoulders: [0.7 * s, -0.7 * s, 0] });
    },
  },
  /** *Fssss*: it goes up out of the thing, and one's own head goes away from it. */
  hiss: {
    mouth: ['teeth', 13, 'teeth', 10],
    ready: { back: { waist: [-7, 0, 0], chest: [-5, 0, 0], head: [-4, 0, 0], shift: [0, -2, 0], shoulders: [1, 1, 1] }, face: CALM },
    key: { back: { waist: [7, -5, -3], chest: [7, -9, -3], neck: [4, -4, 0], head: [2, -8, -9], shift: [0, 1, -4], shoulders: [6, 6, -1], heels: 6 }, face: { brows: [-0.4, -0.4], knit: [0.8, 0.8], lids: [-0.62, -0.62], under: [0.9, 0.9], cheeks: [1.3, 1.3] } },
    hands: {
      show: { main: { ready: spot([7, -22, 26], [-0.4, 0.4, 0.8], [-0.2, 1, -0.2], 'bunch'), key: spot([36, 12, 20], [0.35, 0.95, 0.1], [-0.9, 0.1, -0.3], 'burst') }, spare: { ready: spot([7, -22, 26], [-0.4, 0.4, 0.8], [-0.2, 1, -0.2], 'bunch'), key: spot([36, 8, 22], [0.35, 0.95, 0.1], [-0.9, 0.1, -0.3], 'burst') } },
      shy: { main: { ready: spot([4, -16, 24], [-0.4, 0.5, 0.8], [-0.2, 1, -0.2], 'bunch'), key: spot([33, 8, 20], [0.35, 0.95, 0.1], [-0.9, 0.1, -0.3], 'burst') } },
      least: { main: { ready: spot([10, -20, 24], [-0.2, 0.3, 0.9], [-0.2, 1, -0.2], 'bunch'), key: spot([25, -4, 24], [0.2, 0.9, 0.4], [-0.9, 0.2, -0.2], 'burst') } },
    },
    goes: ({ a, main, spare, t, up }) => {
      for (const side of [main, spare]) nudged(a, side, [(t % 2 === 0 ? 1.6 : -1.6) * up, Math.min(9, t * 0.6) * up - 3, 0], (t % 3) * 8 - 8);
    },
  },
  /** *Vuuu*: a wheel that turns and turns, and he leans into the curve with it. */
  hum: {
    mouth: ['round', 15],
    wheel: true,
    ready: { back: { neck: [-2, 0, 0], head: [2, 0, 0], shoulders: [1, 1, 0] }, face: CALM },
    key: { back: { waist: [-3, 0, 0], neck: [-4, 0, 0], head: [6, 0, 0], shoulders: [3, 3, 1] }, face: { brows: [1, 1], knit: [-0.3, -0.3], lids: [-0.25, -0.25], under: [0, 0], cheeks: [-0.6, -0.6] } },
    hands: { show: { main: WHEEL, spare: WHEEL }, shy: { main: WHEEL, spare: WHEEL }, least: { main: WHEEL } },
    goes: (now) => {
      const { a, main, t, big } = now;
      const leans = Math.sin((t / 22) * Math.PI * 2) * Math.min(1, t / 5);
      steer(now, 46 * leans * big ** 0.4);
      const z = -to(main) * leans * big;
      a.hit({ waist: [0, 0, 8 * z], chest: [0, 0, 8 * z], head: [0, 0, 8 * z], shift: [-3 * z, 0, 0] });
    },
  },
  /** *Vııı*: a finger draws the note into the air, away from him and higher and higher, and he goes up with it. */
  whine: {
    mouth: ['wide', 10],
    ready: { back: { waist: [-4, 0, 0], neck: [-3, 0, 0], shift: [0, -3, 0] }, face: CALM },
    key: { back: { waist: [2, 0, 0], chest: [4, 0, 0], neck: [6, 0, 0], head: [6, 0, 0], shift: [0, 4, 0], shoulders: [7, 7, 0], heels: 22 }, face: { ...POPPING, cheeks: [1.1, 1.1] } },
    hands: {
      show: { main: stays(spot([30, -18, 28], [0.1, 0.8, 0.6], [-0.75, -0.3, 0.3], 'point')) },
      shy: { main: stays(spot([28, -18, 26], [0.1, 0.8, 0.6], [-0.75, -0.3, 0.3], 'point')) },
      least: { main: stays(spot([24, -20, 26], [0.1, 0.7, 0.7], [-0.75, -0.3, 0.3], 'point')) },
    },
    goes: ({ a, main, t, pitch, big }) => {
      const high = Math.min(1, t / 14) * 0.7 + Math.min(1, pitch / 14) * 0.3;
      nudged(a, main, [6 * high + Math.cos(t * 1.1) * 5, (22 + 30 * big) * high, Math.sin(t * 1.1) * 5], 0, -14 * high);
      a.follow({ jaw: [8 + 18 * high] });
    },
  },
  /** *Tonk.* Once. Something heavy has dropped out of his hands, and so does he. Then all look at the floor. */
  clunk: {
    mouth: ['open', 36],
    ready: { back: { chest: [4, 0, 0], shoulders: [4, 4, 0], head: [3, 0, 0], shift: [0, 2, 0], heels: 12 }, face: CALM },
    key: { back: { waist: [-9, 0, 5], chest: [-7, 0, 3], shoulders: [-2, -2, 1], head: [6, 0, 5], shift: [2, -13, 0] }, face: POPPING },
    hands: {
      show: { main: { ready: spot([13, 1, 26], [-0.1, 0.2, 1], [-0.9, 0.5, 0], 'hold'), key: spot([17, -28, 24], [0.1, -0.5, 0.9], [-0.4, -0.9, 0], 'burst') }, spare: { ready: spot([13, 1, 26], [-0.1, 0.2, 1], [-0.9, 0.5, 0], 'hold'), key: spot([17, -28, 24], [0.1, -0.5, 0.9], [-0.4, -0.9, 0], 'burst') } },
      shy: { main: { ready: spot([14, -4, 24], [-0.1, 0.2, 1], [-0.7, 0.7, 0], 'hold'), key: spot([18, -28, 24], [0.1, -0.5, 0.9], [-0.4, -0.9, 0], 'burst') } },
      least: { main: { ready: spot([15, -8, 24], [-0.1, 0.2, 1], [0, -1, 0], 'flat'), key: spot([16, -24, 24], [0, -0.1, 1], [0, -1, 0], 'flat') } },
    },
  },
  /** *Zangır zangır*: a wheel that nobody can hold any more, and everything on him is loose. */
  rattle: {
    mouth: ['wide', 38, 'teeth', 26],
    wheel: true,
    ready: { back: { waist: [-3, 0, 0], shoulders: [3, 3, 1], shift: [0, -3, 0] }, face: CALM },
    key: { back: { waist: [-4, 0, 0], neck: [-3, 0, 0], head: [5, 0, 0], shoulders: [6, 6, 1], shift: [0, -4, 0] }, face: { ...POPPING, cheeks: [0.8, 0.8] } },
    hands: { show: { main: WHEEL, spare: WHEEL }, shy: { main: WHEEL, spare: WHEEL }, least: { main: WHEEL } },
    goes: (now) => {
      const s = now.t % 2 === 0 ? 1 : -1;
      const { a, big } = now;
      steer(now, 20 * s, [0, 2.4 * s, 0]);
      a.hit({ head: [0, 6 * s, 11 * s], chest: [0, 3 * s * big, 3 * s * big], shoulders: [3 * s * big, -3 * s * big, 0], hips: [0, -5 * s * big, 0], shift: [1.6 * s * big, 0, 0], cheeks: [0.5 * s, -0.5 * s], brows: [0.3 * s, -0.3 * s] });
    },
  },
  /** *Dangır dungur*: five tins on five strings. The strings are her arms, elbows up, and what hangs on them jumps over the street behind her. */
  tins: {
    mouth: ['wide', 36, 'teeth', 22],
    ready: { back: { waist: [-3, 0, 0], shoulders: [5, 5, 0], head: [3, 0, 0], shift: [0, -2, 0] }, face: CALM },
    key: { back: { waist: [-8, 0, 0], chest: [-3, 0, 0], neck: [-3, 0, 0], head: [8, 0, 0], shoulders: [7, 7, 0], shift: [0, -5, 0] }, face: { ...POPPING, cheeks: [0.9, 0.9] } },
    hands: { show: { main: stays(STRING), spare: stays(STRING) }, shy: { main: stays(STRING), spare: stays(STRING) }, least: { main: stays(STRING) } },
    goes: ({ a, main, spare, t, n, strikes, up, big }) => {
      // No two of them jump together, and none as high as the last time.
      const jumps = (k: number): Out => {
        const high = Math.abs(Math.sin(t * 1.9 + k * 2.2)) * (0.6 + 0.4 * Math.sin(t * 0.7 + k));
        return [9 * Math.sin(t * 1.3 + k * 1.7) * up, 19 * high * up, 7 * Math.cos(t * 1.1 + k * 2.6) * up];
      };
      nudged(a, main, jumps(0), 50 * Math.sin(t * 1.7), 24 * Math.cos(t * 1.4));
      nudged(a, spare, jumps(1), 50 * Math.sin(t * 1.5 + 2), 24 * Math.cos(t * 1.6 + 1));
      const s = n % 2 === 0 ? 1 : -1;
      if (strikes) a.hit({ hips: [0, 7 * s * big, 0], shift: [2.5 * s * big, 3 * big, 0], head: [0, 5 * s, 9 * s], shoulders: [3 * s, -3 * s, 0] }, { long: 2 });
    },
  },
  /** *Gırç*: iron over tin, one hand grinds over the other, and it goes through all his teeth. */
  scrape: {
    mouth: ['teeth', 26],
    ready: { back: { waist: [-6, 0, 0], chest: [-4, 0, 0], shoulders: [3, 3, 1] }, face: CALM },
    key: { back: { waist: [-7, 5, 4], chest: [-5, 5, 4], neck: [-2, 0, 0], head: [6, 0, 12], shoulders: [7, 5, 2], shift: [0, -4, 0] }, face: { ...SCREWED, lids: [-1.2, -0.55], brows: [-1, 0.2] } },
    hands: {
      show: { main: { ready: spot([15, -13, 14], [-0.6, 0.1, 0.8], [0, -1, 0], 'claw'), key: spot([-4, -14, 34], [-0.4, 0, 0.9], [0, -1, 0], 'claw') }, spare: stays(spot([1, -20, 25], [-0.75, 0.05, 0.65], [0, 1, 0], 'flat')) },
      shy: { main: { ready: spot([16, -9, 14], [-0.6, 0.1, 0.8], [0, -1, 0], 'claw'), key: spot([-3, -11, 30], [-0.4, 0, 0.9], [0, -1, 0], 'claw') } },
      least: { main: { ready: spot([22, -14, 16], [-0.5, 0.1, 0.8], [0, -1, 0], 'claw'), key: spot([7, -16, 32], [-0.4, 0, 0.9], [0, -1, 0], 'claw') } },
    },
  },
  /** *Pat!* Two cheeks full of it, and then it bursts out of both fists, and he is the first who is frightened. */
  pop: {
    mouth: ['open', 38],
    shut: 'pressed',
    ready: { back: { waist: [-7, 0, 0], chest: [-6, 0, 0], neck: [-3, 0, 0], head: [2, 0, 0], shoulders: [5, 5, 2], shift: [0, -5, 0] }, face: { brows: [0.8, 0.8], knit: [0, 0], lids: [0.3, 0.3], under: [0, 0], cheeks: [1.4, 1.4] } },
    key: { back: { hips: [3, 0, 0], waist: [9, 0, 0], chest: [8, 0, 0], head: [3, 0, 0], shoulders: [4, 4, 0], shift: [0, 5, 5], heels: 18 }, face: POPPING },
    hands: {
      show: { main: { ready: spot([7, -17, 22], [-0.1, 0.35, 0.95], [-0.95, 0, -0.1], 'fist'), key: spot([42, 14, 16], [0.6, 0.8, 0.2], [-0.1, 0.1, 1], 'burst') }, spare: { ready: spot([7, -17, 22], [-0.1, 0.35, 0.95], [-0.95, 0, -0.1], 'fist'), key: spot([42, 10, 18], [0.6, 0.8, 0.2], [-0.1, 0.1, 1], 'burst') } },
      shy: { main: { ready: spot([11, -16, 22], [-0.1, 0.35, 0.95], [-0.95, 0, -0.1], 'fist'), key: spot([36, 6, 22], [0.5, 0.85, 0.2], [-0.1, 0.1, 1], 'burst') } },
      least: { main: { ready: spot([15, -18, 22], [-0.1, 0.35, 0.95], [-0.95, 0, -0.1], 'fist'), key: spot([25, -5, 24], [0.2, 0.9, 0.4], [-0.2, 0.2, 0.95], 'burst') } },
    },
  },
  /** Three that work and one that doesn't: fists go up and down like pistons, and where one is missing everything hangs there, the mouth too. */
  miss: {
    mouth: ['open', 24],
    ready: { back: { waist: [-3, 0, 0], neck: [-2, 0, 0], head: [2, 0, 0], shoulders: [2, 2, 1] }, face: CALM },
    key: { back: { waist: [-5, 0, 0], neck: [-3, 0, 0], head: [-2, 0, 0], shift: [0, -5, 0], shoulders: [4, 4, 1] }, face: { ...GLARING, lids: [0.1, 0.1] } },
    hands: {
      show: { main: stays(spot([17, -10, 26], [-0.1, 0.5, 0.85], [-0.95, 0, -0.1], 'fist')), spare: stays(spot([17, -10, 26], [-0.1, 0.5, 0.85], [-0.95, 0, -0.1], 'fist')) },
      shy: { main: stays(spot([18, -10, 26], [-0.1, 0.5, 0.85], [-0.95, 0, -0.1], 'fist')) },
      least: { main: stays(spot([18, -14, 26], [-0.1, 0.5, 0.85], [-0.95, 0, -0.1], 'fist')) },
    },
    goes: ({ a, main, spare, n, much, strikes, big }) => {
      if (much > 0.05) {
        const way = n % 2 === 0 ? 1 : -1;
        nudged(a, main, [0, -9 * way, 2 * way]);
        nudged(a, spare, [0, 9 * way, -2 * way]);
        return;
      }
      nudged(a, main, [6, 14, 0], 0, -10);
      nudged(a, spare, [6, 14, 0], 0, -10);
      if (strikes) a.hit({ head: [4, 0, to(main) * 16], waist: [0, 0, to(main) * 8 * big], shoulders: [3, 3, 0], shift: [0, 6 * big, 0], brows: [1.6, 1.9], knit: [-1, -1], lids: [0.5, 0.5], cheeks: [-1, -1] }, { long: 2 });
    },
  },
  /** *Ih… ıh… ıh…* A key that is turned, and a starter that can't any more: it is in the knees, and each one is less than the one before. */
  starter: {
    mouth: ['teeth', 34],
    shut: 'small',
    ready: { back: { waist: [-4, 0, 0], neck: [-2, 0, 0], head: [2, 0, 0], shoulders: [2, 2, 1], shift: [0, -2, 0] }, face: CALM },
    key: { back: { waist: [-4, 0, 0], chest: [-5, 0, 0], neck: [-6, 0, 0], head: [9, 0, 0], shoulders: [8, 8, 2], shift: [0, -6, 0] }, face: { brows: [0.3, 0.3], knit: [-1, -1], lids: [-1.1, -1.1], under: [1, 1], cheeks: [0.9, 0.9] } },
    hands: {
      show: { main: stays(spot([15, 3, 33], [-0.1, 0.05, 1], [-1, 0, 0], 'key', [0.9, -0.8, -0.2])), spare: WHEEL },
      shy: { main: stays(spot([19, 0, 30], [-0.1, 0.05, 1], [-1, 0, 0], 'key', [0.9, -0.8, -0.2])), spare: WHEEL },
      least: { main: stays(spot([19, 0, 30], [-0.1, 0.05, 1], [-1, 0, 0], 'key', [0.9, -0.8, -0.2])) },
    },
    goes: ({ a, main, t, n, up, big }) => {
      nudged(a, main, [0, -2 * up, 0], 70 * up);
      a.follow({ jaw: [(34 * up) * 0.9 ** n] });
      a.hit({ head: [0, 0, (t % 2 === 0 ? 4 : -4) * up] });
      if (n > 0) a.hit({ shift: [0, -0.7 * n * big, 0], waist: [-0.6 * n * big, 0, 0], shoulders: [-0.5 * n, -0.5 * n, 0] });
    },
  },
};
/** Without a voice: six beats, half a second each. */
const SILENT = { seconds: 3.2, beats: Array.from({ length: 6 }, (_, i) => ({ at: 0.15 + i * 0.5, seconds: 0.3, stress: 1 })) };

/** What somebody does after it. First of all nothing: he stands there, looks at you, and has it in his face that it was him. */
function* after(a: Actor, style: Style, main: Side, spare: Side | null): Script {
  a.look('you');
  const parts = ['hips', 'waist', 'chest', 'heels', 'shoulders', 'shift'] as const;
  if (style === 'shy') {
    // As small as he can be, the hat before him, and eyes that ask whether that has to be known.
    a.ease(['hips', 'waist', 'chest', 'heels'], 4);
    a.bend({ shoulders: [5, 5, 1], shift: [0, -2, 0], neck: [-5, 0, 0], head: [-5, 0, to(main) * -4] }, { over: 4, lead: 'all' });
    a.mien({ brows: [0.7, 0.8], knit: [-0.9, -0.9], lids: [0.15, 0.15], under: [0.2, 0.2], cheeks: [0.4, 0.4], jaw: [0] }, { over: 3 });
    const holds = a.has('hat');
    // The hand that only helps keeps to the edge of it.
    if (holds === 'r' || holds === 'l') for (const side of ['r', 'l'] as const) a.hand(side, side === holds ? clutched(side) : { ...clutched(side), at: [17.5, -11, 5] }, { over: 5 });
    else {
      a.hand(main, 'heart', { over: 5 });
      // The wheel is gone.
      if (spare !== null) a.hand(spare, null, { over: 6 });
    }
    a.mouth('tucked');
    yield* a.hold(17);
    // Then a small nod to where it came from: that.
    a.ease([...parts, 'neck', 'head'], 9);
    a.mien({ brows: [0.5, 0.6], knit: [-0.4, -0.4], lids: [0.05, 0.05], under: [0, 0], cheeks: [0, 0] }, { over: 6 });
    a.look('car.bonnet');
    yield 6;
    a.look('you');
    a.hit({ head: [-9, 0, 0] }, { long: 1.8 });
    yield* a.hold(10);
  } else if (style === 'show') {
    // Both arms: you heard it, and nobody does it better.
    a.ease(['hips', 'neck', 'heels', 'shift'], 4);
    a.bend({ waist: [5, 0, 0], chest: [7, 0, 0], shoulders: [3, 3, -1], head: [5, 0, to(main) * 9] }, { over: 5, how: 'wind', lead: 'all' });
    a.mien({ brows: [0.5, 1.2], lids: [0.05, 0.2], knit: [0, 0], under: [0.3, 0], cheeks: [0.5, 1], jaw: [0] }, { over: 3 });
    a.hand('both', a.at('wide_open', { by: [0, -8, 4] }), { over: 5, how: 'wind' });
    a.mouth('half');
    yield* a.hold(18);
    a.hit({ head: [9, 0, 0], brows: [0.4, 0.4] }, { long: 1.8 });
    yield* a.hold(8);
  } else {
    // Nothing. Only one brow.
    a.ease([...parts, 'neck', 'head'], 4);
    a.mien({ brows: [0, 1], knit: [0, -0.2], lids: [0, 0.2], under: [0, 0], cheeks: [0, 0], jaw: [0] }, { over: 3 });
    a.hand(main, 'show', { over: 5 });
    a.mouth('closed');
    yield* a.hold(18);
    a.hit({ head: [-7, 0, 0] }, { long: 2 });
    yield* a.hold(7);
  }
}

/** Poses that the voice may come after the body. */
const WAITS = 10;
/** Something is heard that is as loud as this. */
const HEARD = 0.12;
/** Seconds that a mouth stays as it is, however short the noise was: nobody sees anything shorter. */
const SHORTEST = 0.24;

/** On the way from one picture to the other. */
function mixed(from: Back & Mien, goes: Back & Mien, share: number, big: number, main: Side): Bend & Mien {
  const parts: Record<string, readonly number[]> = {};
  for (const part of new Set([...Object.keys(from), ...Object.keys(goes)])) {
    const read = (of: Back & Mien): readonly number[] => {
      const now = (of as Record<string, number | readonly number[] | undefined>)[part] ?? [];
      return typeof now === 'number' ? [now, now] : now;
    };
    const [a, b] = [read(from), read(goes)];
    const length = Math.max(a.length, b.length);
    const now = Array.from({ length }, (_, i) => ((a[i] ?? 0) * (1 - share) + (b[i] ?? 0) * share) * big);
    // Whatever is turned or leans does so towards the hand that works.
    if (length === 3 && part !== 'shoulders' && part !== 'shift') { now[1] = (now[1] as number) * -to(main); now[2] = (now[2] as number) * -to(main); }
    if (part === 'shift') now[0] = (now[0] as number) * to(main);
    if (part === 'shoulders' && main === 'l') [now[0], now[1]] = [now[1] as number, now[0] as number];
    parts[part] = now;
  }
  return parts;
}

/**
 * `how` is the kind of noise. The body comes first: `person.do('noise', { how: kind })`, and a third
 * of a second later `speaker.noise(impression)`. If the voice is there already he has to hurry, and
 * without any he does it as in a silent film.
 */
const noise: Clip = clip(['body', 'hands', 'face', 'eyes'], function* (a, { how = 'squeal' }) {
  a.strict = true;
  a.mouths = true;
  const { voice } = a.stage;
  const doing = NOISES[OWN[a.stage.name]?.[how] ?? how] ?? NOISES.squeal as Doing;
  const style = styleOf(a);
  const big = BODY[style];
  const hat = a.has('hat') === 'r' || a.has('hat') === 'l';
  const driven = doing.wheel === true && hat;
  // One can knock on a hat, and one can steer it. For anything else it is held before the belly.
  if (hat && !driven && a.has('hat') === 'r') a.take('hat', 'l');
  const main = driven ? 'r' : a.right;
  const { main: works, spare: helps } = doing.hands[style];
  const full = a.stage.things.in(other(main)) !== null;
  const spare = driven || (helps !== undefined && !full) ? other(main) : null;
  if (driven) for (const side of ['r', 'l'] as const) a.hand(side, HAT_WHEEL(side), { over: 5 });
  else {
    a.hand(main, works.ready, { over: 5, how: 'wind' });
    if (spare !== null) a.hand(spare, (helps as Hand).ready, { over: 5.5, how: 'wind' });
    else if (hat) a.hand(other(main), HAT, { over: 5 });
    // An arm that nobody sees is one that somebody misses.
    else a.hand(other(main), a.sits ? 'knee' : 'hip', { over: 6 });
  }
  const picture = (share: number): void => {
    a.follow(mixed(doing.ready.back, doing.key.back, share, big, main));
    const { cheeks = [0, 0], under = [0, 0], ...eyes } = doing.key.face;
    a.follow(mixed(style === 'least' ? {} : doing.ready.face, eyes, share, style === 'least' ? 0.35 : 1, main));
    a.follow({ cheeks: cheeks.map((x) => x * share) as unknown as readonly [number, number], under: under.map((x) => x * share) as unknown as readonly [number, number] });
  };
  // He looks at you, takes a breath, and you know that something is coming.
  a.look('you');
  a.bend(mixed(doing.ready.back, {}, 0, big, main), { over: 5, lead: 'all' });
  a.mien(doing.ready.face, { over: 4 });
  yield* a.until(() => voice !== null && voice.now !== null, voice === null ? 6 : WAITS);
  const line = voice?.now ?? null;
  const { beats, seconds } = line ?? SILENT;
  const began = a.now;
  const clock = () => (line === null || voice === null ? a.now - began : voice.clock * 12);
  const last = beats.at(-1);
  const [first, ends] = [(beats[0]?.at ?? 0.1) * 12, Math.min(seconds, last === undefined ? seconds : last.at + last.seconds + 0.45) * 12];
  const beatAt = (t: number): number => beats.findLastIndex(({ at }) => at * 12 <= t);
  /** Is anything to be heard in this pose? */
  const heard = (t: number): boolean => {
    if (t < first || t >= ends) return false;
    const beat = beats[beatAt(t)];
    if (beat !== undefined && beat.stress > 0.05 && t < (beat.at + Math.max(beat.seconds, SHORTEST)) * 12) return true;
    const look = line?.at(t / 12);
    return look !== undefined && look.shape !== 'closed' && look.shape !== 'pressed' && Math.max(look.loud, look.open - 0.1) > HEARD;
  };
  const [one, jaw, two = one, falls = jaw] = doing.mouth;
  let [up, was, sounded] = [0, -1, false];
  while (a.on && (line === null || voice?.now === line) && clock() < ends) {
    const t = clock();
    // The body is a pose ahead of the voice, the mouth isn't.
    const soon = t + 1;
    if (soon >= first) {
      const n = Math.max(0, beatAt(soon));
      const now = line?.at(soon / 12);
      const strikes = n !== was;
      const goes = heard(soon);
      up = goes ? Math.max(up, 0.3) + (1 - Math.max(up, 0.3)) * 0.7 : up * 0.55;
      if (!sounded) {
        sounded = true;
        if (!driven) {
          a.hand(main, works.key, { over: 2, how: 'quick' });
          if (spare !== null) a.hand(spare, (helps as Hand).key, { over: 2.4, how: 'quick' });
        }
        if (style === 'shy') a.look(aside(a));
      }
      picture(doing.stays === true && n > 0 ? Math.max(up, 0.85) : up);
      // Between two beats a hand goes back towards where it came from, by half.
      const back = (hand: Hand): Out => [0, 1, 2].map((i) => ((hand.ready.at[i] as number) - (hand.key.at[i] as number)) * (1 - up) * 0.55) as unknown as Out;
      if (doing.goes === undefined) {
        nudged(a, main, back(works));
        if (spare !== null) nudged(a, spare, back(helps as Hand));
      }
      doing.goes?.({ a, main, spare, works, driven, big, t: Math.floor(soon - first), up, n, much: beats[n]?.stress ?? 1, strikes, pitch: now?.pitch ?? 8 });
      was = n;
    }
    const odd = Math.floor(t) % 2 === 1;
    if (heard(t)) {
      a.mouth(odd ? two : one);
      if (how !== 'whine' && how !== 'starter') a.follow({ jaw: [odd ? falls : jaw] });
    } else {
      // Whoever takes a breath first does that with his own mouth.
      a.mouth(t < first ? null : doing.shut ?? 'closed');
      a.follow({ jaw: [0] });
    }
    yield 1;
  }
  a.strict = false;
  // At once: a hand sets off from where it is seen, and that has this in it already.
  a.follow({ hand_r: [0, 0, 0, 0, 0, 0], hand_l: [0, 0, 0, 0, 0, 0] });
  a.follow({ jaw: [0] });
  yield* after(a, style, main, spare);
  a.mouth(null);
  if (hat && !driven) {
    a.calm(8);
    yield 5;
    a.take('hat', 'r');
  }
});

/** The hat isn't part of it: in one hand, crown up, close enough to knock on it. */
const HAT: Where = { from: 'chest', at: [9, -21, 15], fingers: [-0.75, -0.1, 0.65], palm: [-0.6, 0.2, -0.75], elbow: [1, -0.5, -0.5], grip: 'brim' };

export const NOISE = { noise } as const satisfies Readonly<Record<string, Clip>>;
export const NOISE_NAMES = Object.keys(NOISES);
