/**
 * What the frame asks of whatever is played in it, and what it gives for that. The frame (`app.ts`)
 * owns the window, the papers, the saves, the sound and the picture; a scene owns a game and all one sees and
 * hears of it. Which scenes there are stands in `scenes.ts`. How a frame goes stands in `docs/app.md`.
 */
import type { Vector3 } from 'three';
import type { AudioGraph } from '../audio/graph.ts';
import type { Foley } from '../audio/foley.ts';
import type { Input } from '../input/input.ts';
import type { ControlSettings } from '../input/settings.ts';
import type { FreeCam } from '../test/api.ts';
import type { Player } from '../world/camera/player.ts';
import type { How } from '../world/fx/paper.ts';
import type { Stage } from '../world/render/stage.ts';
import type { Subtitles } from '../ui/papers/subtitles.ts';
import type { Papers } from '../world/scenes/shop/visit/papers.ts';
import type { App } from './app.ts';

/** What a scene is built with. */
export interface SceneKit {
  readonly stage: Stage;
  readonly input: Input;
  readonly controls: ControlSettings;
  readonly sound: AudioGraph;
  readonly foley: Foley;
  /** The strips of paper that say what somebody says. */
  readonly subtitles: Subtitles;
  /** What a visit lays before you. */
  readonly papers: Papers;
  /** Where the folder `assets` is. */
  readonly base: string;
  /** Told a share from 0 to 1 while things arrive. */
  arrived(share: number): void;
}

/** Where somebody is in it. A scene may keep more of its own in there. */
export interface Whereabouts {
  readonly dock: string | null;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface Scene {
  readonly player: Player;
  /** What lies under the cursor that a click does something with. */
  readonly under: string | null;
  /** Which of its beginnings this is. 0 is the first, and the title shows the last one again. */
  readonly nth: number;
  /** What stands behind the title is what a new game begins with. If it isn't, the shutter comes down in between. */
  readonly fresh: boolean;
  /** A tool sits on a bolt and nobody pulls, or somebody does. */
  readonly pull: 'waits' | 'pulls' | null;
  /** How bright the player wants it, 1 as it was lit. */
  set brightness(much: number);
  /** No shakes and no swinging about. */
  set calm(on: boolean);
  /** Which sounds one sees as bits of paper, and how large. */
  sounds: How;

  // Set by the frame, called by the scene.
  /** Something has been finished, so it is worth a save. */
  done: () => void;
  /** A line for the diary. */
  note: (text: string) => void;

  // ---- Beginnings and saves
  /** Everything from the start, as it is before anybody has come. */
  begin(nth: number): void;
  /** Somebody has pushed up the shutter and begins. */
  greet(): void;
  /** The game, at any moment. What only the view knows is in `place`. */
  save(): string;
  /** Throws when it can't be read, and then everything is as it was. `stand` follows. */
  open(state: string): void;
  /** What a folder in the drawer says about it. */
  glance(): { day: number; minute: number; money: number | null };
  /** What the view keeps of itself in a save. */
  place(): Whereabouts;
  /** Puts the player and everything around them where `place` said, or to the beginning with `undefined`. */
  stand(kept: unknown): void;

  // ---- Every frame, in this order
  /** Hands and eyes ask for something. `dt` is 0 behind a screen. */
  frame(dt: number): void;
  /** Time passes: the rules, and everything that moves. */
  step(dt: number): void;
  /** The same behind the title, where nobody plays. */
  idle(dt: number): void;
  /** Before it is drawn. `bent`: from 0 to 1, how far one bends down to look in under the shutter. */
  view(dt: number, bent: number): void;

  /** The browser has let something be heard. */
  wake(): void;
  /** For good: another one is about to be built. */
  stop(): void;
}

/** What a scene has to say on paper beyond the game's own screens. The frame calls it. */
export interface Errands {
  /** Somebody begins, or goes on with a save. */
  play(): void;
  /** Every frame that somebody plays. */
  step(dt: number): void;
  /** A screen of its own hangs in front, and behind it something goes on: `behind` is called instead of `step`. */
  readonly away: boolean;
  behind(dt: number): void;
}

/** What scripts hold a scene by, see `src/test/api.ts`. */
export interface Handle {
  /** Views by name, for pictures and the budget. */
  readonly views: Readonly<Record<string, FreeCam>>;
  state(): Record<string, unknown>;
  text(): string;
  send(command: Record<string, unknown>): void;
  point(name: string): Vector3 | null;
}

/** A scene one can open. Errands and handle are made once, and outlive a picture that gets lost. */
export interface Kind {
  build(kit: SceneKit): Promise<Scene>;
  errands?(app: App): Errands;
  handle(app: App): Handle;
}
