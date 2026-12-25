import type { GameEvent } from '../core/index.ts';
import type { StampId } from '../core/data/stamps.ts';
import { Album, ALBUM_KEY } from '../ui/album.ts';
import type { OnTheRoad } from './index.ts';

/** Milliseconds of painting in a frame in which nobody holds anybody, and in any other. */
const CALM = 4;
const BUSY = 1;

/**
 * ATTACH: the one place where the game and the stamp album (src/ui/album.ts) meet. A booklet in the lower left corner, B opens it, and as long as it is open the
 * street waits, as behind the visor. A new stamp comes on a slip over the booklet; it asks for nothing, and the hand is never taken out of the game for it.
 */
export class Stamps {
  private album: Album | null = null;
  /** Won before there was an album. */
  private readonly early: StampId[] = [];
  /** Whether the book lies before everything else in the picture. */
  private front = false;
  private was = false;

  constructor(private readonly play: OnTheRoad) {}

  get isOpen(): boolean {
    return this.album?.isOpen ?? false;
  }
  /** Order its pictures; `update` paints them bit by bit while the game runs. */
  prepare(): void {
    if (this.album) return;
    const { play } = this;
    this.album = new Album(play.app, { sound: (what) => void play.sound.play('album', { what, n: play.game.album.found }) });
    play.city.last.book = this;
    const { hud } = play.app;
    // Over signs and map, under the hand.
    hud.addChildAt(this.album.view, hud.getChildIndex(play.stage.front));
    for (const id of this.early.splice(0)) this.album.won(id);
  }
  /** Paint for so many milliseconds: behind a curtain. Returns how much is done, 0..1. */
  paint(ms: number): number {
    return this.album?.paint(ms) ?? 1;
  }

  note(e: GameEvent): void {
    if (e.type !== 'stamp') return;
    if (this.album) this.album.won(e.id as StampId);
    else this.early.push(e.id as StampId);
  }

  /** Nothing hangs in the picture now: the title, the way into another act, the end. What is won meanwhile waits. */
  private get hidden(): boolean {
    const { play } = this;
    return play.lessons.still || play.leap.t >= 0 || play.city.entry.on || play.plunge.on || (play.city.last.active && !play.city.last.still) || play.night.covers;
  }

  /** In every frame, by its own clock: also while the game waits for it. */
  update(real: number): void {
    const { album, play } = this;
    if (!album) return;
    const { hand } = play;
    album.pace = hand.held || play.game.bus.phase === 'pull' ? BUSY : CALM;
    // Where the board with the parts begins at the very edge, the slip lies over it and not on it.
    const { shelf } = play.hud;
    const v = play.app.visible;
    album.lift = play.lessons.board && shelf.rect.x < v.x + 345 ? Math.max(0, v.y + v.height - shelf.rect.y - 4) : 0;
    album.update(real, () => play.game.album, { hand: hand.at, hidden: this.hidden || play.pause.isOpen });
    if (album.isOpen !== this.was) {
      this.was = album.isOpen;
      play.sound.pause(this.was);
      if (this.was) play.app.input.releaseAll();
    }
    if (album.isVisible === this.front) return;
    this.front = album.isVisible;
    const { hud } = play.app;
    // The book before everything, and the hand before the book. In the game what flies about comes before the hand.
    if (this.front) hud.addChild(album.view, play.stage.front);
    else hud.addChild(play.stage.front, play.stage.fx.over);
  }

  // Input, after the visor and before everybody else. True = it was for the album.
  move(x: number, y: number): boolean {
    return !this.play.hand.held && (this.album?.move(x, y) ?? false);
  }
  down(x: number, y: number): boolean {
    return !this.play.hand.held && (this.album?.down(x, y) ?? false);
  }
  up(): boolean {
    return this.album?.up() ?? false;
  }
  wheel(delta: number): boolean {
    return this.album?.wheel(delta) ?? false;
  }
  key(code: string): boolean {
    // B while somebody hangs in the hand: not now.
    if (code === ALBUM_KEY && this.play.hand.held) return true;
    return this.album?.key(code) ?? false;
  }
  leave(): void {
    this.album?.leave();
  }

  state(): Record<string, unknown> | null {
    return this.album?.state() ?? null;
  }
}
