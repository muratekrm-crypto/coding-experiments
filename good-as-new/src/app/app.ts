/**
 * The frame the whole game lives in: letters and paper, loading, title and pause, settings that are
 * kept, sound that waits for the first click, saves, and a picture that may be lost and come back.
 * What is played inside it is a scene (`src/world/scenes/`), and nothing in here knows a bolt.
 *
 *     const app = new App(view, papers, loop);
 *     await app.open();                      // from the first letter to the title
 */
import { Vector3, setConsoleFunction } from 'three';
import { AudioGraph } from '../audio/graph.ts';
import type { BusId, Spot } from '../audio/graph.ts';
import { Foley } from '../audio/foley.ts';
import type { FoleyEvent } from '../audio/foley.ts';
import { FAREWELL, NOTICE, ONCE, TITLE, hour } from '../content/ui.ts';
import { Bindings } from '../input/bindings.ts';
import { Input } from '../input/input.ts';
import { DEFAULT_SETTINGS, readSettings } from '../input/settings.ts';
import type { ControlSettings } from '../input/settings.ts';
import { testing } from '../test/api.ts';
import { Ui } from '../ui/index.ts';
import { hex } from '../ui/look/colours.ts';
import type { FarewellScreen } from '../ui/screens/farewell.ts';
import type { GameSettings } from '../ui/settings.ts';
import { QUALITIES } from '../world/render/quality.ts';
import type { QualityName } from '../world/render/quality.ts';
import { Stage } from '../world/render/stage.ts';
import { OneBolt } from '../world/scenes/onebolt.ts';
import type { Stand } from '../world/scenes/onebolt.ts';
import type { Hour } from '../world/scenes/onebolt/car.ts';
import type { Farewell } from '../world/scenes/onebolt/leaving.ts';
import { Computer, withoutCard } from './computer.ts';
import { HandCursor } from './hand-cursor.ts';
import { Diary } from './diary.ts';
import type { Look } from './diary.ts';
import type { Loop } from './loop.ts';
import { noPicture } from './no-picture.ts';
import { Photo } from './photo.ts';
import { PaperSounds } from './paper-sounds.ts';
import { Saves } from './save.ts';
import { Slate } from './slate.ts';
import { Settings } from './storage.ts';

/** What three.js asks of a canvas. Asked here first, because it would complain aloud. */
const WISHES: WebGLContextAttributes = {
  alpha: true, depth: false, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false,
  powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false,
};
/** Seconds before a slip says that the bonnet is still up, by how the car runs, and until something is offered once more. */
const OFFERS = { up: { well: 8, nearly: 14, badly: 40 }, again: 40 } as const;
const WORLD: readonly Exclude<BusId, 'rod' | 'interface'>[] = ['engine', 'hands', 'street', 'voices', 'music'];

/** The picture and everything in it. Lost and made anew as one. */
interface Picture {
  readonly canvas: HTMLCanvasElement;
  readonly stage: Stage;
  readonly scene: OneBolt;
}

export interface Heard {
  readonly t: number;
  readonly event: FoleyEvent;
  readonly args: readonly unknown[];
}

export class App {
  readonly loop: Loop;
  readonly ui: Ui;
  readonly input: Input;
  readonly controls: ControlSettings;
  readonly sound = new AudioGraph();
  readonly saves: Saves;
  /** Counts what the form for complaints has on its back. */
  readonly diary = new Diary({ look: () => this.#look(), here: () => this.#here(), works: () => ({ sound: this.sound.state, trouble: this.saves.trouble?.code ?? null }) });
  picture: Picture | null = null;
  /** For scripts: what the hands could be heard doing. */
  readonly heard: Heard[] = [];
  readonly #view: HTMLElement;
  readonly #papers: HTMLElement;
  readonly #desk: PaperSounds;
  readonly #cursor: HandCursor;
  readonly #slate: Slate;
  readonly #ahead = new Vector3();
  readonly #settings = new Settings();
  readonly #computer: Computer;
  readonly #photo = new Photo();
  /** The game has been saved before there was a photo of it. */
  #plain = false;
  /** What the settings said about the quality when somebody last looked. */
  #chosen: GameSettings['quality'] = 'auto';
  /** The browser has no graphics card to draw with. */
  #bare = false;
  /** The quality of a picture that was lost. */
  #again: QualityName | null = null;
  #playing = false;
  /** Something hangs in front of all of it, so nothing has to be drawn. */
  #veiled = true;
  /** How far down one bends to look under the half open shutter. */
  #bent = 1;
  #level = -1;
  #muted = false;
  /** The browser has let something be heard. */
  #awake = false;
  /** What lies there on a slip, and seconds until it is offered once more. */
  #offers: { how: Stand | null; up: number; give: number } = { how: null, up: 0, give: 0 };
  /** How often each kind of farewell has been told: the next time there is another line for it. */
  readonly #farewells = new Map<Farewell, number>();
  /** The car that is on its way, as somebody hears it who has pulled the shutter down. */
  #parting: { readonly screen: FarewellScreen; hurried: boolean; told: boolean; tea: number } | null = null;
  /** Set by a script that has put the camera somewhere else. */
  watching = false;
  /** Nobody looks at these frames. Only a script says so. */
  unseen = false;
  /** Draws a frame that somebody keeps a photo of. A script that has drawing switched off allows this one. */
  keeps: (draw: () => void) => void = (draw) => draw();

  constructor(view: HTMLElement, papers: HTMLElement, loop: Loop) {
    // It mentions a lost context there, which the player is told on paper. What it warns of still gets through.
    setConsoleFunction((type, message, ...more) => {
      if (type !== 'log') console[type](message, ...more);
    });
    this.#view = view;
    this.#papers = papers;
    this.loop = loop;
    this.diary.watch(window);
    const settings = this.#settings;
    // Every build has files of other names, so this is one of its own.
    this.#computer = new Computer(settings, import.meta.url.replace(/.*\//, ''));
    this.controls = readSettings(settings.read('controls') ?? DEFAULT_SETTINGS);
    const bindings = new Bindings({ load: () => settings.read('keys'), save: (keys) => settings.write('keys', keys) });
    this.input = new Input({ canvas: view, window, document }, bindings);
    this.saves = new Saves({
      take: () => (this.#playing ? this.picture?.scene.save() ?? null : null),
      give: (state) => this.picture!.scene.open(state),
      glance: () => this.picture!.scene.glance(),
      picture: () => this.#photo.last,
    });
    this.#photo.developed = () => {
      if (this.#plain && this.#playing) this.saves.autosave();
      this.#plain = false;
    };
    this.saves.on('saved', () => settings.write('car', this.picture?.scene.nth ?? 0));
    this.saves.registerView('place', () => this.picture?.scene.place(), (kept) => this.picture?.scene.stand(kept));
    this.#desk = new PaperSounds(this.sound, () => this.#ear());
    this.#cursor = new HandCursor(papers);
    this.ui = new Ui({
      root: papers, saves: this.saves, settings, controls: this.controls, input: this.input,
      cursor: () => this.picture?.scene.player.pointer ?? null,
      sound: (sound) => this.#desk.play(sound),
      changed: (game) => this.#changed(game),
      diary: () => this.diary.page(),
      more: LISTEN ? { text: TITLE.listen, do: () => location.assign('listen.html') } : null,
      game: {
        begin: () => {
          this.#begin(0);
          this.#play();
          this.picture!.scene.greet();
        },
        opened: () => this.#play(),
        resumed: () => {},
        left: () => {
          this.#playing = false;
          const scene = this.picture?.scene;
          // The morning before anybody comes, with the car that was left there.
          scene?.begin(scene.nth);
          scene?.stand(undefined);
        },
        otherCar: () => this.picture?.scene.nth !== 0,
      },
    });
    this.#slate = new Slate(this.ui.hints, bindings);
    this.saves.watch(document, window);
    for (const event of ['pointerdown', 'keydown'] as const) addEventListener(event, () => void this.#unlock(), { capture: true });
    document.addEventListener('visibilitychange', () => {
      this.sound.pause(document.visibilityState === 'hidden');
      this.picture?.stage.pace.away();
    });
    addEventListener('resize', () => this.#fit());

    loop.on('input', (dt) => this.#input(dt));
    loop.on('sim', (dt) => this.#sim(dt));
    loop.on('view', (dt) => this.#show(dt));
    loop.on('render', (dt) => {
      if (this.#veiled) {
        this.#computer.beat(dt);
        return;
      }
      this.#follow();
      if (this.picture === null) return;
      const { stage, canvas } = this.picture;
      // What nobody looks at isn't drawn, but there is a photo on the folder all the same.
      const kept = this.#playing && this.#photo.due(dt);
      const drawn = kept || !this.unseen;
      if (kept) this.keeps(() => stage.draw(dt));
      else if (drawn) stage.draw(dt);
      else stage.pass(dt);
      if (this.#playing) this.#photo.frame(dt, drawn ? canvas : null);
    });
  }

  // ---- From the first letter to the title ----------------------------------------------------------

  async open(): Promise<void> {
    if (!this.#canDraw()) return;
    await this.ui.ready;
    this.diary.arrived('letters');
    await this.#load();
    await this.ui.title();
    this.ui.loaded();
    this.#veiled = false;
    if (this.#bare) this.ui.notices.tell({ code: 'card', level: 'warn', text: ONCE.card });
    this.diary.arrived('title');
  }

  /** A fresh canvas that can draw, or a sheet that says why not. */
  #canDraw(): HTMLCanvasElement | null {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    const gl = canvas.getContext('webgl2', WISHES);
    if (gl === null) {
      noPicture(this.#papers, 'missing');
      return null;
    }
    // Tools take their time, and want to see it at its best.
    this.#bare = !testing && withoutCard(gl);
    this.#view.replaceChildren(canvas);
    return canvas;
  }

  /** Builds the shop behind the shutter. A file that doesn't come can be asked for again. */
  async #load(): Promise<void> {
    const strip = this.ui.loading();
    for (;;) {
      try {
        await this.#build((share) => strip.progress(share));
        return;
      } catch (error) {
        if (!(error instanceof TypeError || (error as Error).name === 'NetworkError')) console.error(error);
        else this.diary.error(error);
        await new Promise<void>((again) => strip.failed(again));
      }
    }
  }

  async #build(arrived: (share: number) => void): Promise<void> {
    const canvas = this.#view.firstElementChild as HTMLCanvasElement;
    const { settings } = this.ui;
    // A script that only plays and doesn't look says `?quality=low` and is done in half the time.
    const wanted = testing ? new URLSearchParams(location.search).get('quality') as QualityName | null : null;
    const stage = new Stage(canvas, { quality: wanted ?? this.#again ?? this.#wanted(settings.quality), autoScale: !testing });
    this.#chosen = settings.quality;
    if (this.#bare) stage.pace.scale = 0.5;
    const base = import.meta.env.DEV ? '/' : new URL(/* @vite-ignore */ '..', import.meta.url).href;
    const foley = new Foley(this.sound, testing ? { heard: (event, args) => void this.heard.push({ t: this.loop.time, event, args }) } : {});
    const scene = await OneBolt.build({
      stage, input: this.input, controls: this.controls, sound: this.sound, foley, base,
      arrived: (share) => arrived(share * 0.86),
    });
    scene.done = () => {
      if (!this.#playing) return;
      this.#plain ||= this.#photo.last === null;
      this.saves.autosave();
      this.#photo.done();
    };
    scene.note = (text) => this.diary.note(text);
    scene.hands.belting.calm = settings.calm;
    this.picture = { canvas, stage, scene };
    this.#fit();
    // Programs are translated and the first picture is drawn while the shutter is still down.
    await breath();
    const began = performance.now();
    // Under the title stands whatever stood there last.
    const last = this.#settings.read('car');
    if (typeof last === 'number' && Number.isInteger(last) && last > 0) scene.begin(last);
    scene.stand(undefined);
    scene.view(0);
    await stage.prepare((share) => arrived(0.86 + 0.08 * share));
    stage.settle();
    arrived(0.95);
    await breath();
    stage.draw(0);
    const gl = stage.renderer.getContext() as WebGL2RenderingContext;
    await drawn(gl);
    this.diary.shaders(performance.now() - began);
    this.diary.card(gl);
    stage.pace.shows(this.#computer.every);
    if (this.#computer.vain) stage.pace.giveUp();
    arrived(1);
    canvas.addEventListener('webglcontextlost', () => this.#lost());
  }

  #fit(): void {
    const { stage } = this.picture ?? {};
    stage?.resize(window.innerWidth, window.innerHeight, (window.devicePixelRatio || 1) * this.ui.settings.sharpness);
  }

  // ---- The picture is gone ------------------------------------------------------------------------------

  #lost(): void {
    this.diary.lost();
    const { scene, stage } = this.picture!;
    this.#again = stage.quality;
    this.#veiled = true;
    const kept = { state: scene.save(), place: scene.place() };
    this.saves.autosave();
    this.picture = null;
    let gone = false;
    const again = (): void => {
      if (gone) return;
      gone = true;
      const canvas = this.#canDraw();
      away();
      if (canvas === null) return;
      void this.#load().then(() => {
        const fresh = this.picture!.scene;
        fresh.nth = kept.place.nth;
        fresh.open(kept.state);
        fresh.stand(kept.place);
        this.ui.loaded();
        this.#veiled = false;
      });
    };
    const away = noPicture(this.#papers, 'lost', again);
    this.#view.firstElementChild?.addEventListener('webglcontextrestored', again);
    scene.stop();
  }

  // ---- What the diary wants to know ------------------------------------------------------------------------

  #look(): Look | null {
    const { picture, ui } = this;
    if (picture === null || this.#veiled || (this.#playing && ui.covered)) return null;
    const { stage, scene, canvas } = picture;
    return { place: this.#playing ? scene.player.rig.dock?.id ?? 'standing' : 'title', quality: stage.quality, sharp: stage.lens.target.width / canvas.width };
  }

  #here(): ReturnType<Diary['page']>['here'] {
    if (this.picture === null) return null;
    const { scene } = this.picture;
    const { dock, x, z, yaw } = scene.place();
    const { day, minute } = scene.glance();
    return { place: dock ?? 'standing', x, z, yaw: yaw * 180 / Math.PI, day, minute };
  }

  // ---- What the papers want -------------------------------------------------------------------------------

  #begin(nth: number, after?: Hour): void {
    const { scene } = this.picture!;
    scene.begin(nth, after);
    scene.stand(undefined);
    this.saves.begin();
  }

  #play(): void {
    this.#playing = true;
    // At once: whoever closes the window before anything is saved finds this car under the title again.
    this.#settings.write('car', this.picture!.scene.nth);
    // Not before one stands upright in one's shop.
    this.#photo.forget();
    this.#plain = false;
    this.#photo.want(2.5);
    this.#parting = null;
    this.#offers = { how: null, up: 0, give: 0 };
    for (const slip of ['up', 'give']) this.ui.notices.take(slip);
  }

  /**
   * Two slips of paper. Whoever hasn't seen what Sabri does with his hand can read that the bonnet is
   * up, and once it is down the car can be given back, mended or not. Nobody has to.
   */
  #offer(dt: number): void {
    const { scene } = this.picture!;
    const { notices } = this.ui;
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
    const { scene } = this.picture!;
    const { nth, again, hour: left, caller: { plate, paint } } = scene;
    const after = async (goesOn: boolean): Promise<void> => {
      if (this.#parting === null) return;
      this.#parting = null;
      if (scene.outcome!.back === null) scene.begin(nth + 1, left);
      else scene.comesBack(goesOn);
      scene.stand(undefined);
      this.saves.begin();
      if (goesOn) {
        // The picture may just be getting simpler: that is done behind this very shutter. Nobody sees the last car again.
        while (this.picture!.stage.changing) await breath(30);
        this.#play();
        void this.ui.parted('goes on');
        scene.greet();
        return;
      }
      // What is there tomorrow is the next car, or the one that has come back, and not the one that has just gone.
      this.#photo.forget();
      await this.#photo.now();
      await this.saves.save('auto');
      this.#playing = false;
      await this.ui.parted('ends');
    };
    const screen = this.ui.farewell({
      plate, out: hour(left.minute), paint: hex(paint), seed: nth * 7 + again,
      hurry: () => void (this.#parting!.hurried = true), next: () => void after(true), enough: () => void after(false),
    });
    if (screen === null) return;
    this.diary.note('given back');
    scene.leave();
    this.#parting = { screen, hurried: false, told: false, tea: 0 };
  }

  #part(dt: number): void {
    const [parting, { scene }] = [this.#parting!, this.picture!];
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
      this.diary.note(`went ${how}`);
    }
    // Whoever hears nothing any more hears that somebody pours a second glass.
    if (!car.gone || car.told !== 'quiet') return;
    parting.tea += dt;
    scene.tea(parting.tea);
  }

  #changed(game: Readonly<GameSettings>): void {
    this.sound.volume(game.master);
    this.#level = -1;
    this.sound.level('interface', game.interface);
    const { picture } = this;
    if (picture === null) return;
    picture.scene.brightness = game.brightness;
    picture.scene.hands.belting.calm = game.calm;
    if (game.quality !== this.#chosen) {
      this.#chosen = game.quality;
      void picture.stage.setQuality(this.#wanted(game.quality));
    }
    this.#fit();
  }

  #wanted(quality: GameSettings['quality']): QualityName {
    if (quality !== 'auto') return quality;
    return this.#bare ? 'low' : this.#computer.quality;
  }

  /** The picture gets simpler when the computer can't keep up, at a moment nobody minds. A choice in the settings is left alone. */
  #follow(): void {
    const { picture, ui } = this;
    if (picture === null) return;
    const { stage } = picture;
    const { pace } = stage;
    pace.chosen = this.#chosen !== 'auto';
    pace.careful = !this.#playing;
    const { wish } = pace;
    if (wish === null || pace.chosen || stage.changing || !(ui.covered || pace.hopeless)) return;
    if (QUALITIES.indexOf(wish) > QUALITIES.indexOf(stage.quality)) this.#computer.noUse();
    else {
      this.#computer.simpler(wish);
      if (this.#playing) ui.notices.tell({ code: 'simpler', level: 'aside', text: ONCE.simpler });
    }
    void stage.setQuality(wish);
  }

  async #unlock(): Promise<void> {
    // Escape and Shift are keys, too, but no browser takes them for a wish to hear something.
    if (navigator.userActivation?.isActive === false) return;
    const worked = await this.sound.unlock();
    if (worked) {
      this.ui.notices.take('mute');
      if (!this.#awake) this.picture?.scene.radio.wake();
      this.#awake = true;
    }
    if (worked || this.#muted) return;
    this.#muted = true;
    this.ui.notices.tell({ code: 'mute', level: 'aside', text: ONCE.mute });
  }

  #ear(): { at: Spot; ahead: Spot } {
    const camera = this.picture?.stage.camera;
    if (camera === undefined) return { at: [0, 1.6, 0], ahead: [0, 0, -1] };
    return { at: camera.position.toArray(), ahead: camera.getWorldDirection(this.#ahead).toArray() };
  }

  // ---- Every frame -------------------------------------------------------------------------------------------

  #input(dt: number): void {
    const { picture, ui, input } = this;
    if (picture === null || this.watching) {
      input.frame(dt);
      return;
    }
    picture.scene.frame(ui.covered || picture.stage.changing ? 0 : dt);
    if (!input.pressed('pause')) return;
    ui.pause();
    this.#photo.want();
  }

  #sim(dt: number): void {
    this.#desk.frame(dt);
    const { picture, ui } = this;
    if (picture === null) return;
    // Behind the title the morning goes on without anybody. A pause stops it, and nothing happens unseen.
    // A car that has been given back is on its way behind the shutter, whatever the picture is waiting for.
    if (picture.stage.changing && this.#parting === null) {
      this.#hush(dt, ui.covered && !this.#playing ? 0.45 : 0);
      return;
    }
    if (!ui.covered) {
      picture.scene.step(dt);
      this.#slate.step(dt, picture.scene);
      this.#offer(dt);
    } else if (this.#parting !== null) this.#part(dt);
    else if (!this.#playing) picture.scene.idle(dt);
    // Under a half open shutter one hears the street a little, and a car that leaves is what one listens to.
    this.#hush(dt, !ui.covered || this.#parting !== null ? 1 : this.#playing ? 0 : 0.45);
  }

  /** The world goes quiet behind a screen, and comes back with the shutter. */
  #hush(dt: number, goal: number): void {
    if (this.#level === goal) return;
    const now = this.#level < 0 ? goal : this.#level + Math.sign(goal - this.#level) * dt / 0.25;
    this.#level = Math.abs(goal - now) < dt / 0.25 ? goal : now;
    for (const bus of WORLD) this.sound.level(bus, this.ui.settings[bus] * this.#level);
  }

  #show(dt: number): void {
    const { picture, ui } = this;
    if (picture !== null) {
      const { player } = picture.scene;
      const bent = this.#playing ? 0 : 1;
      this.#bent = this.ui.settings.calm ? bent : this.#bent + (bent - this.#bent) * (1 - Math.exp(-dt / 0.2));
      if (!this.watching) picture.scene.view(dt, this.#bent);
      const { pointer, gestures } = player;
      const hidden = ui.covered || ui.desk.finger.own !== null || this.watching || (!this.input.lock.held && this.input.cursor === null);
      this.#cursor.show(dt, hidden ? null : pointer.at, !hidden && picture.scene.under !== null, gestures.busy);
    }
    ui.frame(dt);
  }
}

/** The page with nothing but noises is made elsewhere and isn't in every build. */
const LISTEN = Object.keys(import.meta.glob('../../listen.html', { query: '?raw' })).length > 0;

/**
 * Resolves when the graphics card has done what it was told. The first picture takes longest, and
 * whoever goes on before that finds everything else in the browser waiting behind it, even the saves.
 */
async function drawn(gl: WebGL2RenderingContext): Promise<void> {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (fence === null) return;
  gl.flush();
  const began = performance.now();
  while (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost() && performance.now() - began < 30_000) {
    await new Promise((done) => setTimeout(done, 16));
  }
  gl.deleteSync(fence);
}

/** Lets the browser show what is there, also in a tab nobody looks at. */
const breath = (long = 0): Promise<void> => new Promise((done) => {
  setTimeout(done, long);
});
