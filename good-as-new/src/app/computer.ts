import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import type { Settings } from './storage.ts';

interface Known {
  build: string;
  /** What to begin with. */
  usual: QualityName;
  /** The simpler picture it came to last, and on how many starts in a row. */
  simpler: QualityName | null;
  times: number;
  /** On how many starts a simpler picture was no use. */
  vain: number;
}

/** Pictures it takes to tell how often a display shows one. */
const BEATS = 30;
/** No display is slower than 30 a second. */
const SLOWEST = 1.08 / 30;
/** So many starts have to say the same. */
const SURE = 2;

/** Whether the browser draws without the graphics card, which takes ten to a hundred times as long. */
export function withoutCard(gl: WebGL2RenderingContext): boolean {
  const names = gl.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(gl.getParameter(names?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)));
}

/**
 * What the game has found out about the computer it runs on, kept apart from what the player has
 * chosen. A new version finds out afresh, because it draws other things, and so does the second
 * start: the first time the computer may have been busy with something else.
 */
export class Computer {
  readonly #settings: Pick<Settings, 'read' | 'write'>;
  /** As it was when this start began, and as it is now. */
  readonly #before: Readonly<Known>;
  #known: Known;
  #beats: number[] = [];

  constructor(settings: Pick<Settings, 'read' | 'write'>, build: string) {
    this.#settings = settings;
    const kept = settings.read('computer') as Partial<Known> | null | undefined;
    const { usual, simpler, times, vain } = typeof kept === 'object' && kept !== null && kept.build === build ? kept : {};
    const known = (quality: unknown): QualityName | undefined => QUALITIES.find((name) => name === quality);
    this.#known = {
      build, usual: known(usual) ?? 'high', simpler: known(simpler) ?? null, times: Number(times) || 0, vain: Number(vain) || 0,
    };
    this.#before = this.#known;
  }

  /** What to begin with when the player leaves it to the game. */
  get quality(): QualityName {
    return this.#before.usual;
  }

  /** Simpler pictures were no use here, so nobody has to try them again. */
  get vain(): boolean {
    return this.#known.vain >= SURE;
  }

  /** The game had to draw something simpler. */
  simpler(quality: QualityName): void {
    // One start may go down two steps. Only where it ends is worth remembering.
    const { usual, simpler, times: before } = this.#before;
    const times = simpler === quality ? before + 1 : 1;
    this.#known = { ...this.#known, usual: times >= SURE ? quality : usual, simpler: quality, times };
    this.#settings.write('computer', this.#known);
  }

  /** It was no use, so the finer picture is back. */
  noUse(): void {
    const { usual, vain } = this.#before;
    this.#known = { ...this.#known, usual, simpler: null, times: 0, vain: vain + 1 };
    this.#settings.write('computer', this.#known);
  }

  /** A picture of the loading screen, which costs next to nothing, so the display alone says when the next one comes. */
  beat(dt: number): void {
    if (dt > 0) this.#beats.push(dt);
  }

  /**
   * Seconds between two pictures of this display, or 0 if that can't be told. Laptops that save their
   * battery show half as many as usual. A page that is busy with loading misses many, but never all of
   * them: so the shortest count, and what is slower than any display is only a slow computer.
   */
  get every(): number {
    const every = this.#beats.length < BEATS ? Infinity : this.#beats.sort((a, b) => a - b)[2]!;
    return every > SLOWEST ? 0 : every;
  }
}
