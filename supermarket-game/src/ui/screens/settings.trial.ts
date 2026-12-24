/**
 * What the page with the settings does to the shop beside it, so that one can judge by it: a drag turns the view at the
 * speed of the mouse, each volume is heard by a sound of its own, and a hand is there to look at. When the page goes,
 * everything is as it was: the simulation hears of none of this.
 */
import type { Ctx } from '../../app';
import { settingsWords as words } from '../../data/text/settings';
import { turnByMouse } from '../../game/input/look';
import { LEVELS, type Level } from '../../render/quality';
import type { SettingValues } from '../../settings';
import type { Part } from './settings.parts';

/** The example pages have no shop, and some scripts no picture. */
export type Some = Pick<Ctx, 'ui' | 'settings'> & Partial<Ctx>;
export type VolumeName = keyof typeof words.sound;

const WHY = 'a slider was let go';

const SAMPLES: Readonly<Record<VolumeName, (ctx: Some) => void>> = {
  volume: ({ audio }) => audio?.play('bell_glad', { bell: 89 }, WHY),
  // What plays anyway needs no example.
  volumeMusic: ({ music }) => void (music?.now.audible || music?.sting('lamp')),
  volumeEffects: ({ audio }) => audio?.play('carton_put', {}, WHY),
  volumeVoices: ({ voices }) => void voices?.say(0, words.greeting, 'glad', WHY),
  volumeAmbience: ({ audio }) => audio?.play('gull', { db: 6 }, WHY),
};

export interface Trial {
  /** Another part of the page is open; null: the page is gone. */
  open(part: Part | null): void;
  letGo(volume: VolumeName): void;
  /** Sounds in words were switched on: where they stand. */
  showWords(): void;
  /** Pixels the shop was pulled by. */
  turn(right: number, down: number): void;
  hold(isHeld: boolean): void;
  /** What the picture is drawn with, whoever has chosen that. */
  readonly level: Level | null;
}

export function createTrial(ctx: Some, isVeiled: boolean): Trial {
  const taste = <K extends keyof SettingValues>(name: K) => ctx.settings.get(name);
  return {
    open(part) {
      // One hears the shop as it is, and not as from under a sheet of paper.
      if (isVeiled) ctx.audio?.veiled(part !== 'sound');
      ctx.view?.hands?.show(part === 'comfort');
      if (part === null && ctx.view) ctx.view.camera.aside.isHeld = false;
    },
    letGo: (volume) => SAMPLES[volume](ctx),
    showWords: () => ctx.audio?.tell({ text: words.example, weight: 1, pan: -0.7, distance: 3, seconds: 2 }),
    turn(right, down) {
      const aside = ctx.view?.camera.aside;
      if (aside) turnByMouse(aside, right, down, { speed: taste('mouseSpeed'), isInverted: taste('invertLook') });
    },
    hold(isHeld) {
      const aside = ctx.view?.camera.aside;
      if (aside && isHeld) aside.isHeld = true;
    },
    get level() {
      const { quality } = ctx.view ?? {};
      return (Object.keys(LEVELS) as Level[]).find((level) => LEVELS[level] === quality) ?? null;
    },
  };
}
