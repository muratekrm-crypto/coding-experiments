import { ERROR } from '../core/data/text.ts';
import { Game } from '../core/index.ts';
import { printShop } from '../render/ink.ts';
import { Menu } from '../ui/menu/index.ts';
import type { OnTheRoad } from './index.ts';
import type { Settings } from './settings.ts';

/**
 * ATTACH: the one place where the game and its pause menu (src/ui/menu) meet. Open it with the disc on the sign or with Esc. As long as
 * it is open nothing happens in the street, and it hears everything first.
 */
export class Pause {
  private menu: Menu | null = null;
  /** Whether the menu hangs before everything else in the picture. */
  private front = false;

  constructor(private readonly play: OnTheRoad) {}

  get isOpen(): boolean {
    return this.menu?.isOpen ?? false;
  }

  /** Draw the menu while the game is running already, a little in each frame: at the start nobody needs it. */
  prepare(): void {
    if (this.menu) return;
    const { play } = this;
    printShop.patient = true;
    this.menu = new Menu(play.app, {
      resume: () => play.sound.pause(false),
      change: (key, value) => play.settings.set(key, value as Settings[typeof key]),
      // Whatever is written down is the story: a night is for tonight only.
      exportSave: () => play.story.save(),
      night: () => (play.night.on ? play.night.leave() : play.night.start()),
      checkSave: (text) => {
        const got = Game.load(text.trim());
        return got.ok ? null : ERROR[got.why];
      },
      loadSave: (text) => play.load(text.trim()),
      bringBack: () => play.bringBack(),
      startOver: () => play.startOver(),
      sound: (what, k) => void play.sound.play('visor', { what, k }),
    }, play.hud.art);
    printShop.patient = false;
    this.play.app.hud.addChildAt(this.menu.view, 0);
  }

  open(): void {
    this.prepare();
    while (!printShop.work(1000));
    const { play } = this;
    const { stats, time, best, layers } = play.story.state;
    play.app.input.releaseAll();
    play.sound.pause(true);
    this.menu!.open({ settings: play.settings.now, trips: stats.trips, seconds: time, best, before: play.before(), night: play.night.on ? 'home' : play.night.offer, later: ['dough', 'inside', 'city'].filter((id) => id in layers).length });
  }

  update(dt: number): void {
    const { menu, play } = this;
    if (!menu) return;
    menu.update(dt);
    if (menu.view.visible === this.front) return;
    this.front = menu.view.visible;
    // The visor before everything, and the hand before the visor. In the game what flies about comes before the hand.
    if (this.front) play.app.hud.addChild(menu.view, play.stage.front);
    else play.app.hud.addChild(play.stage.fx.over);
  }

  // Input, before everybody else. True = it was for the menu.
  move(x: number, y: number): boolean {
    this.menu?.move(x, y);
    return this.isOpen;
  }
  down(x: number, y: number): boolean {
    return this.menu?.down(x, y) ?? false;
  }
  up(cancelled: boolean): boolean {
    return this.menu?.up(cancelled) ?? false;
  }
  wheel(x: number, y: number, delta: number): boolean {
    return this.menu?.wheel(x, y, delta) ?? false;
  }
  key(code: string): boolean {
    if (this.menu?.key(code)) return true;
    if (code !== 'Escape' && code !== 'KeyP') return false;
    this.open();
    return true;
  }
  keyup(code: string): boolean {
    return this.menu?.keyup(code) ?? false;
  }
  leave(): void {
    this.menu?.leave();
  }

  state(): Record<string, unknown> | null {
    return this.menu?.state() ?? null;
  }
}
