/**
 * What paper, chalk and the shutter sound like when the interface moves them. Made by the same
 * voices as the hands of the game, but on the bus of the interface, so a pause doesn't silence it.
 */
import { Foley } from '../audio/foley.ts';
import type { AudioGraph, Spot } from '../audio/graph.ts';
import type { PaperSound, SoundName } from '../ui/desk.ts';

type Stroke = (foley: Foley, at: Spot, weight: number, t: number) => void;
/** Seconds it goes on, and what is said in every frame of it. `at` 0 is said once. */
interface Recipe {
  readonly once?: Stroke;
  readonly long?: number;
  readonly on?: Stroke;
  readonly end?: Stroke;
}

const swish: Recipe = { once: (foley, at, weight) => foley.cloth(0.12 + 0.3 * weight, at) };
const snap: Recipe = { once: (foley, at) => foley.paper.snap(at) };
const scratch = (long: number, press: number): Recipe => ({ long, on: (foley, at, weight, t) => foley.chalk.draw(0.35 + 0.5 * Math.sin(t * Math.PI), press * (0.5 + weight), at) });

const RECIPES: Readonly<Record<SoundName, Recipe>> = {
  'paper.lay': snap, 'paper.slide': swish, 'page.turn': swish, 'folder.lift': swish, 'string.swing': swish,
  'paper.tear': { long: 0.16, on: (foley, at) => foley.paper.tear(0.8, at) },
  'paper.crumple': { long: 0.2, on: (foley, at, _w, t) => foley.cardboard(0.7 * (1 - t), at) },
  'card.lay': { once: (foley, at) => foley.part.set('bench', 0.08, 'wood', at) },
  'card.slide': swish,
  'folder.drop': { once: (foley, at) => foley.part.set('bench', 0.14, 'wood', at) },
  'stamp.down': { once: (foley, at, weight) => foley.knock('wood', 0.3 + 0.4 * weight, at) },
  'pencil.mark': scratch(0.07, 0.25), 'pencil.write': scratch(0.22, 0.2), 'marker.mark': scratch(0.09, 0.3), 'needle.draw': scratch(0.1, 0.12),
  'chalk.draw': { ...scratch(0.13, 0.6), once: (foley, at) => foley.chalk.tap(at) },
  'tape.stick': { once: (foley, at) => foley.tape.press(at) },
  'tape.peel': { long: 0.14, on: (foley, at) => foley.tape.pull(0.7, at) },
  'shutter.down': { long: 0.42, on: (foley, at, _w, t) => foley.shutter.move(1 - t, at), end: (foley, at) => foley.shutter.land(0.35, at) },
  'shutter.up': { long: 0.62, on: (foley, at, _w, t) => foley.shutter.move(t * (2 - t), at), end: (foley, at) => foley.shutter.stop(0.4, at) },
  'drawer.open': { long: 0.2, on: (foley, at, _w, t) => foley.drawer.slide(1 - t, 0.5, at) },
  'drawer.shut': { long: 0.12, on: (foley, at) => foley.drawer.slide(0.9, 0.5, at), end: (foley, at) => foley.drawer.shut(0.4, 0.5, at) },
  'drawer.stuck': { once: (foley, at) => foley.knock('wood', 0.5, at) },
  'coin.drop': { once: (foley, at) => foley.drop('brass', 0.02, 'tray', at) },
};

/** Everything a `Foley` asks of the way to the loudspeakers, with its voices on another bus. */
function onTheDesk(graph: AudioGraph): AudioGraph {
  const desk: Pick<AudioGraph, 'voice' | 'state'> = {
    voice: (kind, options) => graph.voice(kind, { ...options, bus: 'interface' }),
    get state() { return graph.state; },
  };
  return desk as AudioGraph;
}

export class PaperSounds {
  readonly #foley: Foley;
  readonly #ear: () => { at: Spot; ahead: Spot };
  #going: { recipe: Recipe; at: Spot; weight: number; t: number }[] = [];

  /** `ear`: where the listener is and looks, because paper lies in front of them wherever they are. */
  constructor(graph: AudioGraph, ear: () => { at: Spot; ahead: Spot }) {
    this.#foley = new Foley(onTheDesk(graph));
    this.#ear = ear;
  }

  play({ name, pan, weight }: PaperSound): void {
    const { at: [x, y, z], ahead: [ax, ay, az] } = this.#ear();
    const flat = Math.hypot(ax, az) || 1;
    // To the right of whoever looks along (ax, az).
    const [rx, rz] = [-az / flat, ax / flat];
    const at: Spot = [x + ax * 0.8 + rx * pan * 0.6, y + ay * 0.8, z + az * 0.8 + rz * pan * 0.6];
    const recipe = RECIPES[name];
    recipe.once?.(this.#foley, at, weight, 0);
    if (recipe.long !== undefined) this.#going.push({ recipe, at, weight, t: 0 });
  }

  frame(dt: number): void {
    this.#going = this.#going.filter((one) => {
      const { recipe, at, weight } = one;
      one.t = Math.min(1, one.t + dt / recipe.long!);
      recipe.on?.(this.#foley, at, weight, one.t);
      if (one.t < 1) return true;
      recipe.end?.(this.#foley, at, weight, 1);
      return false;
    });
  }
}
