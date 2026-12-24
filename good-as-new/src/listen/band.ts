/** The band, its instruments one by one, and the radio on the shelf. */
import type { AudioGraph, Spot } from '../audio/graph.ts';
import { Music, TUNES, seats } from '../audio/music/music.ts';
import { RadioSet } from '../audio/music/radio.ts';
import type { Deed, Move } from '../audio/music/take.ts';
import { OLD_SONG } from '../content/music/old-song.ts';
import { STATIONS } from '../content/music/stations.ts';
import type { Source } from './play.ts';

const EAR: Spot = [0, 1.6, 0];
const AHEAD: Spot = [0, 0, -1];
const SEATS = seats([0, 1.25, 0], AHEAD);
const SHELF: Spot = [1.15, 1.75, -0.75];

const bands = new WeakMap<AudioGraph, Music>();
function bandOf(graph: AudioGraph): Music {
  graph.listen(EAR, AHEAD);
  graph.place('shop');
  let music = bands.get(graph);
  if (!music) bands.set(graph, (music = new Music(graph)));
  return music;
}

const lasts = (seconds: number, music: Music): ReturnType<Source> => {
  let left = seconds;
  return { tick: (dt) => (left -= dt) > 0, stop: () => music.stop() };
};
const piece = (score: string): Source => (graph) => {
  const music = bandOf(graph);
  return lasts(music.play(score, { seed: 1, spots: SEATS }).take.seconds, music);
};
const solo = (seconds: number, mix: Record<string, number>, deeds: Deed[]): Source => (graph) => {
  const music = bandOf(graph);
  music.take({ deeds, seconds, mix }, SEATS);
  return lasts(seconds, music);
};

const LA = 246.9;
const RE = LA * 2 ** (-702 / 1200);
const SOL = LA * 2 ** (-204 / 1200);
const at = (time: number, move: Move): Deed => ({ at: time, ...move });
const pluck = (time: number, course: number, hz: number, force = 0.75): Deed =>
  at(time, { do: 'pluck', who: 'saz', course, hz, force, place: 0.13, up: false });
const fret = (time: number, cents: number): Deed => at(time, { do: 'fret', who: 'saz', course: 0, hz: LA * 2 ** (cents / 1200), seconds: 0.007, force: 0 });
const blow = (time: number, hz: number, slide: number, scoop: number, force: number, swell: number): Deed =>
  at(time, { do: 'blow', hz, force, slide, scoop, shake: 30, swell });
/** So many beats of a second drum or spanner, each a little harder than the last. */
const beats = (from: number, strokes: readonly string[], every: number): Deed[] =>
  strokes.map((stroke, i) => at(from + i * every, { do: 'strike', stroke, force: 0.55 + 0.25 * ((i + 1) % 3 === 0 ? 1 : 0) } as Move));

/** On the station, and in the middle of a piece: the silence between two of them lasts for minutes. */
function radio(station: number | null): Source {
  return (graph, setting) => {
    bandOf(graph);
    const speaker = graph.voice('radio', { spots: { radio: SHELF } });
    const set = new RadioSet({ seed: 7, dial: STATIONS[station ?? 0]!.dial, volume: 0.6, send: (params) => speaker.set(params) });
    const plays = (): boolean => STATIONS.every(({ dial }, i) => {
      if (station !== null && i !== station) return true;
      set.tune(dial);
      return (set.onAir?.piece ?? null) !== null && set.onAir!.left > 20;
    });
    for (let k = 0; k < 600 && !plays(); k++) set.tick(5);
    let dial = station === null ? setting.dial : STATIONS[station]!.dial;
    let t = 0;
    set.tune(dial);
    set.catchUp();
    return {
      get dial() { return dial; },
      tick(dt, now) {
        t += dt;
        // Until somebody takes the knob it wanders from one station past the other and back.
        if (station === null) set.tune((dial = now.touched ? now.dial : 0.45 - 0.25 * Math.cos((2 * Math.PI * t) / 16)));
        set.tick(dt);
        return true;
      },
      stop: () => speaker.stop(),
    };
  };
}

export const BAND = {
  music_title: piece(TUNES.title),
  music_theme: piece(TUNES.theme),
  music_slow: piece(TUNES.slow),
  music_song: piece(OLD_SONG),
  clarinet: solo(8.5, { reed: 1.3 }, [blow(0, 330, 0.02, 60, 0.35, 1), at(2.6, { do: 'breathe' }), blow(3.6, 247, 0.02, 60, 0.5, 0.6), blow(4.6, 494, 0.45, 0, 0.75, 0.4), at(6.8, { do: 'breathe' })]),
  baglama: solo(9, { saz: 1.6 }, [
    pluck(0, 1, RE), pluck(0.9, 2, SOL), pluck(1.8, 0, LA), pluck(3.2, 1, RE, 0.5), pluck(3.2075, 2, SOL, 0.5), pluck(3.215, 0, LA, 0.85),
    pluck(5, 0, LA * 2 ** (608 / 1200)), ...[702, 792, 854, 884].map((cents, i) => fret(5.14 + 0.03 * i, cents)),
  ]),
  drums: solo(6, { drum: 1.6 }, [...beats(0, ['dum', 'tek', 'ka'], 0.6), ...beats(2.2, ['dum', 'tek', 'tek', 'dum', 'tek', 'ka', 'dum', 'slap'], 0.3)]),
  spanners: solo(6.5, { metal: 1.8 }, [...beats(0, ['small', 'big', 'tray', 'spoon', 'glass'], 0.65), ...beats(3.6, ['big', 'small', 'small', 'big', 'spoon', 'spoon', 'tray'], 0.27)]),
  radio_old: radio(0),
  radio_strings: radio(1),
  radio_dial: radio(null),
} satisfies Record<string, Source>;
