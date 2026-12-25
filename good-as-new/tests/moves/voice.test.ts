/** What is seen and what is heard are one thing: the body follows the voice, a little ahead of it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { Person } from '../../src/world/people/act.ts';
import { NOISE_NAMES } from '../../src/world/people/clips/noises.ts';
import type { Lead } from '../../src/world/people/puppet.ts';
import { boneAt } from '../puppet/people.ts';
import { Corner, EVERYBODY, POSE, THREE } from './cast.ts';

/** A voice that says so many syllables at these times, in seconds. */
class Voice {
  clock = 0;
  now: { seconds: number; beats: { at: number; seconds: number; stress: number }[]; at(seconds: number): { open: number; shape: string; loud: number; pitch: number; stress: number } } | null = null;

  says(times: readonly number[]): void {
    const beats = times.map((at) => ({ at, seconds: 0.16, stress: 1 }));
    this.clock = 0;
    this.now = {
      seconds: (times.at(-1) as number) + 0.5, beats,
      at: (t) => {
        const open = beats.some((beat) => t >= beat.at && t < beat.at + beat.seconds) ? 1 : 0;
        return { open, shape: open === 1 ? 'open' : 'closed', loud: open, pitch: 0, stress: open };
      },
    };
  }

  update(dt: number): void {
    if (this.now === null) return;
    this.clock += dt;
    if (this.clock > this.now.seconds) this.now = null;
  }
}

const TIMES = [0.42, 1.08, 1.5, 2.5, 3.42];

/** A thread drawn out between two fingers sounds like it: all teeth and tendons, and the jaw stays where it is. */
const DRAWN = ['ciyk', 'teeth'];

/** Metres that the parts of him that count go in each pose, what his mouth is like in it, and how far his jaw hangs. */
async function performs(name: string, begin: (person: Person, voice: Voice) => void, parts: readonly string[], speaksAfter: number): Promise<{ goes: number[]; mouths: string[]; jaws: number[]; hands: number[]; began: number }> {
  const corner = await Corner.open();
  const person = await corner.comes(name);
  person.place(new Vector3(0, 0, 3), 0);
  const voice = new Voice();
  person.speaks(voice);
  for (let i = 0; i < 40; i++) corner.pass();
  begin(person, voice);
  const goes: number[] = [];
  const mouths: string[] = [];
  const jaws: number[] = [];
  /** How far the nearer hand is from the middle of his head. */
  const hands: number[] = [];
  // Only while a picture is made does the face have what the voice adds to it.
  const { puppet } = person;
  const lead = puppet.lead as Lead;
  let [mouth, jaw] = ['', 0];
  puppet.lead = {
    ...lead,
    looks: (now) => {
      lead.looks(now);
      ({ mouth, jaw } = now);
    },
  };
  let was = parts.map((part) => boneAt(person.puppet, part));
  for (let i = 0; i < 70; i++) {
    if (i === speaksAfter) voice.says(TIMES);
    voice.update(POSE);
    corner.pass();
    const now = parts.map((part) => boneAt(person.puppet, part));
    goes.push(Math.max(...now.map((at, k) => at.distanceTo(was[k] as Vector3))));
    mouths.push(mouth);
    jaws.push(jaw);
    hands.push(Math.min(...['hand_r', 'hand_l'].map((hand) => boneAt(puppet, hand).distanceTo(boneAt(puppet, 'head')))));
    was = now;
  }
  return { goes, mouths, jaws, hands, began: speaksAfter };
}

test('whoever does the noise of a car is at it before it is heard, and every beat goes through all of him', async () => {
  for (const name of EVERYBODY) {
    for (const how of ['squeal', 'knock']) {
      const { goes, mouths, began } = await performs(name, (person) => person.do('noise', { how }), ['head', 'hips', 'hand_r', 'hand_l'], 5);
      assert.ok(Math.max(...goes.slice(0, began)) > 0.02, `${name}, ${how}: he stands there until the voice comes`);
      for (const at of TIMES) {
        const pose = began + Math.round(at * 12);
        const beat = Math.max(...goes.slice(pose - 2, pose + 2));
        assert.ok(beat > 0.03, `${name}, ${how}: nothing moves at the beat after ${at} s, only ${(beat * 100).toFixed(1)} cm`);
      }
      // In between there is a second without a sound: he doesn't go on on his own.
      const [quiet, loud] = [goes.slice(began + 23, began + 27), goes.slice(began + 28, began + 32)].map((some) => Math.max(...some)) as [number, number];
      assert.ok(quiet < loud * 0.7, `${name}, ${how}: he moves ${(quiet * 100).toFixed(1)} cm where nothing is heard, and ${(loud * 100).toFixed(1)} cm on the beat`);
      for (const at of TIMES) {
        const pose = began + Math.round(at * 12);
        assert.ok(['wide', 'round', 'open', ...(how === 'squeal' ? DRAWN : [])].includes(mouths[pose] as string), `${name}, ${how}: ${mouths[pose]} at ${at} s, where he is heard`);
      }
      for (let pose = began + 22; pose < began + 28; pose++) assert.equal(mouths[pose], 'closed', `${name}, ${how}: his mouth is open where nothing is heard`);
    }
  }
});

test('the mouth is the middle of every noise: it opens as far as nobody would in company, and no hand comes near it', async () => {
  for (const name of THREE) {
    for (const how of NOISE_NAMES) {
      const { mouths, jaws, hands, began } = await performs(name, (person) => person.do('noise', { how }), ['head'], 5);
      const heard = jaws.map((jaw, pose) => ({ jaw, pose, mouth: mouths[pose] })).slice(began, began + 44);
      if (how === 'squeal') assert.ok(heard.filter(({ mouth }) => DRAWN.includes(mouth as string)).length > 8, `${name}, ${how}: nobody sees his teeth`);
      else {
        // Whatever only hisses goes through the teeth.
        const least = how === 'hiss' ? 9 : 14;
        assert.ok(Math.max(...heard.map(({ jaw }) => jaw)) > least, `${name}, ${how}: his jaw only goes down by ${Math.max(...jaws).toFixed(0)} degrees`);
      }
      const near = Math.min(...hands.slice(0, began + 44));
      assert.ok(near > 0.24, `${name}, ${how}: a hand is ${(near * 100).toFixed(0)} cm from his head in pose ${hands.indexOf(near)}`);
    }
  }
});

test('the head knows the word before the mouth has it', async () => {
  for (const name of EVERYBODY) {
    const { goes, began } = await performs(name, () => {}, ['head'], 2);
    let ahead = 0;
    for (const at of TIMES) {
      const pose = began + at * 12;
      const around = goes.slice(Math.floor(pose) - 3, Math.floor(pose) + 3);
      const peak = Math.floor(pose) - 3 + around.indexOf(Math.max(...around));
      if (peak <= pose + 0.5) ahead++;
    }
    assert.ok(ahead >= 3, `${name}: only ${ahead} of ${TIMES.length} nods come in time`);
  }
});
