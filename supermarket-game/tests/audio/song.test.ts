/** The clock of a song: it runs evenly although audio elements tell their time in steps. */
import { describe, expect, it } from 'vitest';
import { createSongClock, lastBefore } from '../../src/audio/song';
import song from '../../public/audio/music/low-tide-bossa.json';

/** An element that is asked at 60 pictures per second and moves on only every `step` seconds. */
function listen(step: number, from: number, seconds: number) {
  const clock = createSongClock();
  let real = from;
  clock.follow(song, () => Math.floor(real / step) * step);
  const places = [];
  for (let i = 0; i < seconds * 60; i++) {
    real = from + i / 60;
    clock.frame(i / 60);
    places.push({ real, ...clock.now! });
  }
  return places;
}

describe('the clock of a song', () => {
  it('stays close to the music and never runs backwards', () => {
    for (const step of [0.001, 0.023, 0.05]) {
      const places = listen(step, 10, 5);
      for (const [i, { real, time }] of places.entries()) {
        expect(Math.abs(time - real)).toBeLessThan(step + 0.02);
        if (i > 0) expect(time).toBeGreaterThanOrEqual(places[i - 1]!.time);
      }
    }
  });

  it('counts beats and finds the chord', () => {
    const [first] = listen(0.001, song.beats[40]! + 0.001, 0.02);
    expect(first!.beat).toBeCloseTo(40, 1);
    const chord = song.chords.findLast(({ t }) => t <= song.beats[40]! + 0.001)!;
    expect(first!.chord).toMatchObject({ root: chord.root, tones: chord.tones });
  });

  it('knows nothing before the song and after it', () => {
    const clock = createSongClock();
    clock.frame(0);
    expect(clock.now).toBeNull();
    clock.follow(song, () => song.duration);
    clock.frame(1);
    expect(clock.now!.chord).toBeNull();
    clock.follow(null);
    clock.frame(2);
    expect(clock.now).toBeNull();
  });
});

it('finds places in a list', () => {
  expect([0, 1, 1.5, 3, 9].map((time) => lastBefore([1, 2, 3], time))).toEqual([-1, 0, 0, 2, 2]);
});
