import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AudioEngine, type AudioFrame } from './engine.ts';
import type { Play } from './music/arrange.ts';
import { Band } from './music/band.ts';
import { ACT_1, ACT_2, ACT_3, ACT_4, Music } from './music/index.ts';
import { installFakes, type FakeContext, type FakeNode } from './music/fake.ts';
import { Kit } from './music/kit.ts';
import { Rng } from '../engine/rng.ts';
import { defaults, SOUNDS } from './sfx/catalogue.ts';
import { Sfx } from './sfx/index.ts';

// "Failed to execute 'cancelScheduledValues' on 'AudioParam': The provided double value is non-finite". Never again: neither from a note whose end is sent
// before its start, nor from any number the game may hand over by mistake. The fake sound card throws where the browser does.

installFakes();
const kit = new Kit(1);

function stage(): { ctx: FakeContext; audio: AudioEngine; band: Band } {
  while (!kit.prepare(1000));
  const ctx = installFakes(), audio = new AudioEngine({ context: ctx as unknown as BaseAudioContext }), band = new Band(audio, kit, new Rng(1));
  ctx.currentTime = 1;
  return { ctx, audio, band };
}

test('band: a short note whose end is sent before its start can be taken back, and does not ring for ever', () => {
  for (const chair of ['box', 'pad', 'lute', 'bass', 'tuba', 'mandolin'] as const) {
    const { ctx, band } = stage(), p: Play = { chair, at: 0, len: 0.1, late: 0.02, vel: 0.7, pitch: [700], upper: 900 } as Play;
    const [start, end] = band.cues(p, { eighth: 0.05, at: (e) => e / 9 }, Infinity, 0);
    end!.run(1.1);
    start!.run(1.12);
    const src = ctx.started[ctx.started.length - 1] as FakeNode;
    assert.ok(Number.isFinite(src.stop0) && src.stop0 < 2, `${chair}: ends`);
    // The tempo changes: both are taken back in the order in which they were sent, and sent again.
    end!.undo!();
    start!.undo!();
    assert.ok(src.revoked, chair);
    start!.run(1.2);
    end!.run(1.25);
    end!.undo!();
    end!.run(1.3);
    ctx.currentTime = 5;
    band.sweep(5);
    assert.equal(band.notes, 0, `${chair}: swept up`);
  }
});

test('band: a wild tempo, up and down through all scenes of all songs, throws nothing', () => {
  while (!kit.prepare(1000));
  for (const [k, song] of [ACT_2, ACT_1, ACT_3, ACT_4].entries()) {
    const ctx = installFakes(), audio = new AudioEngine({ context: ctx as unknown as BaseAudioContext }), music = new Music(audio, song, 1, kit), rng = new Rng(5 + k);
    let phase = 0, period = 2.6, time = 0;
    for (let i = 0; i < (k === 0 ? 12000 : 3000); i++) {
      if (rng.chance(0.03)) period = rng.pick([2.6, 1.6, 1.05, 0.6, 0.3, 3, 1.2, 0.9, 1.01, 0.03]);
      if (rng.chance(0.004)) music.set({ scene: rng.pick(['board', 'shop', 'ride', 'title']) });
      if (rng.chance(0.002)) music.payout();
      if (rng.chance(0.001)) music.burst();
      if (k === 3 && rng.chance(0.001)) (music.credits(), music.play(rng.pick([ACT_4, ACT_1])));
      music.set({ scene: music.mood.scene, fill: rng.next(), strain: 1, scream: rng.chance(0.003), ...(k === 3 && { district: rng.pick(Object.keys(ACT_4.colours!)), gone: rng.next() }), ...(k === 2 && { inside: [{ fill: 1, strain: 0.9 }, { fill: 1, strain: 0.5 }] }) });
      ctx.currentTime += 1 / 60;
      if (!rng.chance(0.01)) time += 1 / 60;
      phase = (phase + 1 / 60 / period) % 1;
      audio.update({ time, breath: { phase, period, exhale: 6 / 9 } });
    }
    assert.ok(ctx.started.length > 1000, 'it did play');
  }
});

/** What a bug in the game may hand over. */
const BAD = [NaN, Infinity, -Infinity, -1, 1e9] as const;

test('no number the game can hand over reaches the sound card as nonsense', () => {
  const ctx = installFakes(), audio = new AudioEngine({ context: ctx as unknown as BaseAudioContext }), sfx = new Sfx(audio), music = new Music(audio, ACT_3, 1, kit);
  let time = 0;
  const run = (frames: number, more: Partial<AudioFrame> = {}): void => {
    for (let i = 0; i < frames; i++) audio.update({ time: (time += 1 / 60), breath: { phase: ((time / 2.6) % 1) }, ...more }), (ctx.currentTime += 1 / 60);
  };
  music.set({ scene: 'board', fill: 1 });
  run(60);
  for (const s of SOUNDS) for (const bad of BAD) {
    const all = [...Object.entries(s.params).filter(([, p]) => p.kind === 'number').map(([k]) => k), 'x', 'delay', 'gain', 'level'];
    for (const key of [...all, null]) {
      const p = { ...defaults(s), ...(key ? { [key]: bad } : Object.fromEntries(all.map((k) => [k, bad]))) };
      try {
        const h = (sfx[s.id] as (p: unknown) => unknown).call(sfx, p) as { set?(p: unknown): void; stop?(fade: number): void; release?(through: boolean): void } | null | undefined;
        run(1);
        if (h && typeof h === 'object') (h.set?.(p), run(1), h.stop?.(bad), h.release?.(true));
        run(1);
        sfx.silence(bad);
      } catch (e) {
        throw new Error(`${s.id}, ${key ?? 'all'} = ${bad}: ${(e as Error).message}`, { cause: e });
      }
    }
  }
  for (const bad of BAD) {
    for (const breath of [{ phase: bad }, { period: bad }, { exhale: bad }, { phase: bad, period: bad, exhale: bad }]) run(20, { breath });
    run(20, { time: bad });
    run(20, { speed: bad });
    music.set({ fill: bad, strain: bad, streak: bad, inside: [{ fill: bad, strain: bad }], gone: bad, district: 'nowhere' });
    run(20);
    music.stumble(bad);
    music.end(bad);
    music.set({ scene: 'board' });
    audio.dive(bad);
    audio.muffle(bad);
    audio.duck('music', bad, bad);
    audio.setVolume('music', bad);
    audio.pause(true, bad);
    audio.pause(false);
    audio.hushAll(bad);
    assert.ok(Number.isFinite(audio.nextPhase(bad)));
    run(5);
  }
  const n = ctx.started.length;
  audio.dive(0);
  run(300);
  assert.ok(ctx.started.length > n + 20 && Number.isFinite(music.stats().bar), 'the band plays on');
});
