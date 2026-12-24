/**
 * Forty-two pictures of the engine for somebody who has never seen it: which part is it, and what is
 * wrong with it? One in six is healthy. What each picture shows stands in `engine.json`; whoever reads
 * the pictures gets only the pictures and the letter in `README.md`.
 *
 *     node tools/play.mjs bench/blind/engine.play.mjs --out <folder>        all of them
 *     ONLY=14,30 LIGHT=morning node tools/play.mjs …                        some, at another hour
 */
import { readFileSync } from 'node:fs';

export const options = { page: 'bench/car.html', size: '960x640', timeout: 170 };

const LOOKS = JSON.parse(readFileSync(new URL('engine.json', import.meta.url), 'utf8'));
/** Faces that the bench would otherwise keep from the picture before. */
const NONE = ['plug_2', 'plug_3', 'air_box', 'oil_cap'].map((slot) => [slot, null]);

export default async ({ gan, step, shot }) => {
  const only = (process.env.ONLY ?? '').split(',').filter(Boolean);
  await gan('light', process.env.LIGHT ?? 'noon');
  for (const one of LOOKS) {
    if (only.length > 0 && !only.includes(one.n)) continue;
    await gan('send', { face: NONE, more: true });
    for (const message of one.send) await gan('send', { ...message, more: true });
    await gan('cam', one.cam);
    await step(0.1);
    await gan('send', {});
    await shot(one.n);
    if (one.back) await gan('send', { on: one.back, more: true });
  }
};
