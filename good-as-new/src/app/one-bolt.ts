/**
 * The first build as a scene of the frame, with what only it wants from the papers: two slips, and a
 * car that is given back behind the shutter. All of it goes when the game itself is switched over.
 */
import { FAREWELL, NOTICE, ONCE, hour } from '../content/ui.ts';
import { hex } from '../ui/look/colours.ts';
import type { FarewellScreen } from '../ui/screens/farewell.ts';
import { OneBolt } from '../world/scenes/onebolt.ts';
import type { Stand } from '../world/scenes/onebolt.ts';
import type { Farewell } from '../world/scenes/onebolt/leaving.ts';
import { breath } from './app.ts';
import type { App } from './app.ts';
import { handle } from './one-bolt-handle.ts';
import type { Errands, Kind } from './scene.ts';

/** Seconds before a slip says that the bonnet is still up, by how the car runs, and until something is offered once more. */
const OFFERS = { up: { well: 8, nearly: 14, badly: 40 }, again: 40 } as const;

class Slips implements Errands {
  readonly #app: App;
  /** What lies there on a slip, and seconds until it is offered once more. */
  #offers: { how: Stand | null; up: number; give: number } = { how: null, up: 0, give: 0 };
  /** How often each kind of farewell has been told: the next time there is another line for it. */
  readonly #farewells = new Map<Farewell, number>();
  /** The car that is on its way, as somebody hears it who has pulled the shutter down. */
  #parting: { readonly screen: FarewellScreen; hurried: boolean; told: boolean; tea: number } | null = null;

  constructor(app: App) {
    this.#app = app;
  }

  get #scene(): OneBolt {
    return this.#app.picture!.scene as OneBolt;
  }

  get away(): boolean {
    return this.#parting !== null;
  }

  play(): void {
    this.#parting = null;
    this.#offers = { how: null, up: 0, give: 0 };
    for (const slip of ['up', 'give']) this.#app.ui.notices.take(slip);
  }

  /**
   * Two slips of paper. Whoever hasn't seen what Sabri does with his hand can read that the bonnet is
   * up, and once it is down the car can be given back, mended or not. Nobody has to.
   */
  step(dt: number): void {
    const scene = this.#scene;
    const { notices } = this.#app.ui;
    const offers = this.#offers;
    const lies = (code: string): boolean => notices.shown.some((slip) => slip.code === code);
    const { waits } = scene;
    if (waits === null || waits.how !== offers.how) {
      Object.assign(offers, { how: waits?.how ?? null, up: 0 });
      if (lies('up')) notices.take('up');
    }
    if (waits !== null && waits.long > offers.up + OFFERS.up[waits.how]) {
      offers.up = waits.long + OFFERS.again;
      notices.tell({ code: 'up', level: 'warn', text: ONCE.up[waits.how] }, [{ text: ONCE.down, do: () => scene.swing(true) }], NOTICE.later);
    }
    if (!scene.shut) {
      offers.give = 0;
      if (!scene.lid.shut && lies('give')) notices.take('give');
    } else if (!lies('give')) {
      offers.give -= dt;
      if (offers.give > 0) return;
      offers.give = OFFERS.again;
      notices.tell({ code: 'give', level: 'warn', text: ONCE.give }, [{ text: ONCE.hand, do: () => this.#give() }], NOTICE.later);
    }
  }

  /** Down with the shutter, and off goes the car. The next one stands there when it goes up again, or the same one. */
  #give(): void {
    const app = this.#app;
    const scene = this.#scene;
    const { nth, again, hour: left, caller: { plate, paint } } = scene;
    const after = async (goesOn: boolean): Promise<void> => {
      if (this.#parting === null) return;
      this.#parting = null;
      if (scene.outcome!.back === null) scene.begin(nth + 1, left);
      else scene.comesBack(goesOn);
      scene.stand(undefined);
      app.saves.begin();
      if (goesOn) {
        // The picture may just be getting simpler: that is done behind this very shutter. Nobody sees the last car again.
        while (app.picture!.stage.changing) await breath(30);
        app.play();
        void app.ui.parted('goes on');
        scene.greet();
        return;
      }
      // What is there tomorrow is the next car, or the one that has come back, and not the one that has just gone.
      await app.rest();
      await app.ui.parted('ends');
    };
    const screen = app.ui.farewell({
      plate, out: hour(left.minute), paint: hex(paint), seed: nth * 7 + again,
      hurry: () => void (this.#parting!.hurried = true), next: () => void after(true), enough: () => void after(false),
    });
    if (screen === null) return;
    app.diary.note('given back');
    scene.leave();
    this.#parting = { screen, hurried: false, told: false, tea: 0 };
  }

  behind(dt: number): void {
    const parting = this.#parting!;
    const scene = this.#scene;
    const car = scene.away(dt, (going) => parting.screen.moves(going), parting.hurried);
    const { outcome } = scene;
    if (car === null || outcome === null) return;
    if (!parting.told) {
      parting.told = true;
      const { how, paid, words, back } = outcome;
      const [lines, before] = [FAREWELL.heard[how], this.#farewells.get(how) ?? 0];
      this.#farewells.set(how, before + 1);
      if (how === 'bolt') parting.screen.stayed();
      parting.screen.ends({
        line: lines[before % lines.length]!,
        ...(paid > 0 && { thanks: { paid, words } }),
        ...(back !== null && { back: hour(back.minute) }),
      });
      this.#app.diary.note(`went ${how}`);
    }
    // Whoever hears nothing any more hears that somebody pours a second glass.
    if (!car.gone || car.told !== 'quiet') return;
    parting.tea += dt;
    scene.tea(parting.tea);
  }
}

export const oneBolt: Kind = { build: (kit) => OneBolt.build(kit), errands: (app) => new Slips(app), handle };
