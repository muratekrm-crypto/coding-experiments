/** The band and the radio: every piece, every instrument alone, and a hand on the dial. */
import { perform } from '../../src/audio/music/player.ts';
import { RadioSet } from '../../src/audio/music/radio.ts';
import type { RadioParams } from '../../src/audio/music/radio-voice.ts';
import { readScore } from '../../src/audio/music/score.ts';
import type { Deed, Take } from '../../src/audio/music/take.ts';
import { OLD_SONG } from '../../src/content/music/old-song.ts';
import { SKETCHES } from '../../src/content/music/sketches.ts';
import { THEME_SLOW } from '../../src/content/music/theme-slow.ts';
import { THEME } from '../../src/content/music/theme.ts';
import { TITLE } from '../../src/content/music/title.ts';
import { STROKES } from '../../src/audio/dsp/drums-bodies.ts';
import type { StrokeId } from '../../src/audio/dsp/drums-bodies.ts';
import type { Scene } from './scenes.ts';

function piece(name: string, about: string, score: string, seed = 1): Scene {
  const { take } = perform(readScore(score), { seed });
  return { name, about, seconds: Math.ceil(take.seconds), start: () => () => ({ band: { take: { id: 1, ...take }, from: 0 } }) };
}

/** The same through the radio on the shelf, from its first second. */
function aired(name: string, about: string, score: string, worn: number, seconds?: number): Scene {
  const { take } = perform(readScore(score), { seed: 1 });
  return {
    name, about, seconds: seconds ?? Math.ceil(take.seconds),
    start: () => () => ({ radio: { take: { id: 1, ...take }, from: 0, volume: 0.6, worn } }),
  };
}

function deeds(name: string, about: string, seconds: number, list: Deed[]): Scene {
  const take: Take = { id: 1, deeds: list, seconds, mix: {} };
  return { name, about, seconds, start: () => () => ({ band: { take, from: 0 } }) };
}

const pluck = (at: number, course: number, hz: number, force = 0.7, up = false): Deed =>
  ({ at, do: 'pluck', who: 'saz', course, hz, force, place: 0.13, up });

const LA = 246.9;
const DIAL = { from: 0.05, first: 0.27, second: 0.64 };

export const MUSIC_SCENES: readonly Scene[] = [
  piece('title', 'Four seconds for the shutter', TITLE),
  piece('theme', 'Good as New, the whole band', THEME),
  piece('theme-again', 'The same on another evening', THEME, 2),
  piece('theme-slow', 'The theme for one bağlama, late', THEME_SLOW),
  piece('old-song-clean', 'The old song as it was in the studio', OLD_SONG),
  aired('old-song', 'The old song out of the radio in the shop', OLD_SONG, 1),
  ...SKETCHES.map(({ name, score }, i) => piece(`sketch-${i + 1}`, `First idea for the theme: ${name}`, score)),
  deeds('saz-notes', 'Bağlama: three open courses, soft to hard, a stroke over all, a hammered note, a slide', 16, [
    pluck(0.2, 1, LA * 2 ** (-702 / 1200)), pluck(2.7, 2, LA * 2 ** (-204 / 1200)), pluck(5.2, 0, LA),
    ...[0.15, 0.4, 0.7, 1].map((force, i) => pluck(7.7 + i * 0.6, 0, LA * 4 / 3, force)),
    pluck(10.3, 2, LA * 2 ** (-204 / 1200), 0.5), pluck(10.3075, 1, LA * 2 ** (-702 / 1200), 0.5), pluck(10.315, 0, LA, 0.8),
    pluck(12.5, 0, LA, 0.8), { at: 12.8, do: 'fret', who: 'saz', course: 0, hz: LA * 2 ** (152 / 1200), seconds: 0.002, force: 0.6 },
    { at: 13, do: 'fret', who: 'saz', course: 0, hz: LA, seconds: 0.002, force: 0.5 },
    pluck(14, 0, LA * 2 ** (608 / 1200), 0.8), { at: 14.1, do: 'fret', who: 'saz', course: 0, hz: LA * 2 ** (884 / 1200), seconds: 0.05, force: 0 },
  ]),
  deeds('strokes', 'Every stroke of the drum and every spanner, twice', 14, (Object.keys(STROKES) as StrokeId[]).flatMap((stroke, i): Deed[] =>
    [{ at: 0.2 + i * 1.2, do: 'strike', stroke, force: 0.5 }, { at: 0.7 + i * 1.2, do: 'strike', stroke, force: 0.9 }])),
  {
    name: 'radio-dial', about: 'Noise, a station, noise, the other one; the rod at 40 s, away again at 44 s', seconds: 56,
    start() {
      let sent: Partial<RadioParams> = {};
      const radio = new RadioSet({ seed: 11, dial: DIAL.from, volume: 0.6, send: (params) => { sent = { ...sent, ...params }; } });
      const glide = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
      return (t, dt) => {
        radio.tick(dt);
        if (t < 24) radio.tune(DIAL.from + (DIAL.first - DIAL.from) * glide(t, 2, 9));
        else radio.tune(DIAL.first + (DIAL.second - DIAL.first) * glide(t, 24, 32));
        radio.hush(t > 40 && t < 44);
        const now = sent;
        sent = {};
        return { radio: now };
      };
    },
  },
];
