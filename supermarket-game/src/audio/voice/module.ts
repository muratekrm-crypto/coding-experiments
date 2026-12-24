/**
 * Lets people speak: `ctx.voices.say(id, "Forty for jam?", 'asks')`. What one hears is no language, only the melody of
 * the sentence in the voice of this person; the mouth on the screen moves along, also where there is no sound.
 * tune.ts knows what somebody could whistle. art/sound/voices/README.md tells how the voices are made.
 */
import { Matrix4 } from 'three';
import type { Ctx, Module } from '../../app';
import type { Feeling } from '../../data/text/remarks';
import { hashText } from '../../shared/hash';
import type { Spot } from '../space';
import type { Voice } from './bases';
import { browsFor } from './brows';
import { pulseOf } from './glottis';
import { VOICE_RATE } from './synth';
import { barOf } from './tune';
import { levelAt, utterSound, utterText, type Utterance } from './utter';
import { own, small, voiceOf } from './who';
import type { Note, SoundName } from './wordless';

/**
 * Who speaks: the number of a body, or 0 for the player. Minus that number is the child in the pram of a body: see
 * `mouthOf`.
 */
export type SpeakerId = number;

export interface Voices {
  /** Somebody says a sentence. Returns the seconds it takes, 0 if there is no such person. Whoever still speaks breaks off. */
  say(id: SpeakerId, text: string, feeling: Feeling, why?: string): number;
  /** Somebody lets out a sound without words; 0 is the player. */
  let(id: SpeakerId, sound: SoundName, why?: string): number;
  isSpeaking(id: SpeakerId): boolean;
  /** What somebody has said is over: the brows go back to where they were. Without this they do so by themselves, later. */
  rest(id: SpeakerId): void;
  /** Where the mouth is: for the ear, and for whoever hangs something beside it. null if there is no such person. */
  mouthOf(id: SpeakerId): Spot | null;
}

declare module '../../app' {
  interface Ctx {
    voices: Voices;
  }
}

interface Speaking {
  utterance: Utterance;
  /** Seconds since it began. */
  time: number;
  stop: (() => void) | null;
}

/** For those who do not hear them. Words need none: they are on a slip of paper. */
const CAPTIONS: Readonly<Partial<Record<SoundName, string>>> = { tut: 'Somebody tuts', sigh: 'A sigh', chuckle: 'A chuckle', cough: 'A cough', whistle: 'Somebody whistles along' };
/** Metres from the eyes down to the mouth, and up to the top of the hair. */
const [MOUTH, CROWN] = [0.08, 0.13];
/** Seconds for which brows stay as they are, if nobody says that the words are gone: longer than any slip of paper hangs. */
const BROWS = 7;
/** Where the child in a pram has its mouth. */
const PRAM = { ahead: 0.6, y: 0.75 };

export function createVoicesOfPeople(): Module {
  const speaking = new Map<SpeakerId, Speaking>();
  const crown = new Matrix4();
  const throats = new Map<number, Voice>();
  /** Whose brows are up or drawn together, and for how many seconds more. */
  const brows = new Map<number, number>();
  /** Counts what everybody has said, so that the same words never sound the same twice. */
  let said = 0;

  function throatOf(ctx: Ctx, id: number): Voice | null {
    if (id <= 0) return id === 0 ? own : small;
    const known = throats.get(id);
    if (known) return known;
    const body = ctx.sim.state.bodies[id];
    if (!body) return null;
    const voice = voiceOf(body);
    throats.set(id, voice);
    return voice;
  }

  function hush(ctx: Ctx, id: number): void {
    speaking.get(id)?.stop?.();
    speaking.delete(id);
    if (id > 0) ctx.view?.people?.voice(id, null);
  }

  function setBrows(ctx: Ctx, id: number, how: ReturnType<typeof browsFor>): void {
    if (id <= 0 || (!how && !brows.has(id))) return;
    ctx.view?.people?.brows(id, how);
    if (how) brows.set(id, BROWS);
    else brows.delete(id);
  }

  function mouthOf(ctx: Ctx, id: number): Spot | null {
    const body = ctx.sim.state.bodies[Math.abs(id)];
    if (!body) return null;
    const { x, z, heading } = ctx.view?.people?.place(body.id) ?? body;
    if (id < 0) return { x: x + PRAM.ahead * Math.sin(heading), y: PRAM.y, z: z + PRAM.ahead * Math.cos(heading) };
    // Who kneels or bends down takes the voice along.
    const hair = ctx.view?.people?.socket(id, 'crown', crown) ? (crown.elements[13] as number) - CROWN : body.eye;
    return { x, y: Math.min(hair, body.eye) - MOUTH, z };
  }

  function begin(ctx: Ctx, id: number, utterance: Utterance, name: string, why: string, caption?: string): number {
    hush(ctx, id);
    const { samples } = utterance;
    const voice = ctx.audio.speak(samples, VOICE_RATE, { name, ...(id !== 0 && { at: () => mouthOf(ctx, id) }), ...(caption && { caption }) }, why);
    const speaks: Speaking = { utterance, time: 0, stop: voice && (() => voice.stop(0.05)) };
    speaking.set(id, speaks);
    if (id > 0) ctx.view?.people?.voice(id, () => levelAt(utterance, speaks.time));
    return samples.length / VOICE_RATE;
  }

  const seedOf = (ctx: Ctx, id: number) => hashText(`${ctx.sim.state.tick} ${id} ${++said}`)[0];

  return {
    id: 'voices',
    init(ctx) {
      // Worked out now, not in the picture in which the first one speaks.
      pulseOf(1);
      ctx.voices = {
        say(id, text, feeling, why = 'asked') {
          const voice = throatOf(ctx, id);
          if (!voice) return 0;
          setBrows(ctx, id, browsFor(text, feeling, why));
          return begin(ctx, id, utterText(text, voice, feeling, seedOf(ctx, id)), 'words', why);
        },
        let(id, sound, why = 'asked') {
          const voice = throatOf(ctx, id);
          const notes: Note[] = sound === 'whistle' ? barOf(ctx.audio.song.now) : [];
          if (!voice || (sound === 'whistle' && notes.length === 0)) return 0;
          return begin(ctx, id, utterSound(sound, voice, seedOf(ctx, id), notes), sound, why, CAPTIONS[sound]);
        },
        isSpeaking: (id) => speaking.has(id),
        rest: (id) => setBrows(ctx, id, null),
        mouthOf: (id) => mouthOf(ctx, id),
      };
    },
    reset(ctx) {
      for (const id of speaking.keys()) hush(ctx, id);
      for (const id of brows.keys()) setBrows(ctx, id, null);
      throats.clear();
      said = 0;
    },
    frame(ctx, dt) {
      for (const [id, speaks] of speaking) {
        speaks.time += dt;
        if (speaks.time > speaks.utterance.samples.length / VOICE_RATE) hush(ctx, id);
      }
      for (const [id, left] of brows) {
        if (left > dt) brows.set(id, left - dt);
        else setBrows(ctx, id, null);
      }
    },
    tick({ sim }) {
      if (sim.state.tick % 600 === 0) for (const id of throats.keys()) if (!sim.state.bodies[id]) throats.delete(id);
    },
  };
}
