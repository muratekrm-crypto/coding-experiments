/** Twenty-two people who say something, one of them in ten moods, and three who do the noise of a car with the mouth. */
import { Speaker } from '../audio/voice.ts';
import type { Mood } from '../audio/voice.ts';
import { QUEUE } from '../audio/machine.ts';
import { SAYS } from '../content/listen.ts';
import { voices } from '../content/voices.ts';
import type { VoiceId } from '../content/voices.ts';
import type { NoiseKind } from '../sim/index.ts';
import { Original } from '../../tools/audio/cars.ts';
import type { Playing, Source } from './play.ts';

/** Seconds before somebody says it again. */
const PAUSE = 1.1;

function person(who: VoiceId): Source {
  return (graph) => {
    graph.place('shop');
    const speaker = new Speaker(graph, voices[who]);
    // First the sentence, and then what they do when they have nothing to say.
    let step = 0;
    let wait = 0;
    return {
      tick(dt) {
        speaker.update(dt);
        if (speaker.now) return true;
        wait -= dt;
        if (wait > 0) return true;
        if (step === 0) speaker.say(SAYS[who], { mood: 'neutral', habit: 'none' });
        else if (step === 1) speaker.habit();
        else return false;
        step++;
        wait = 0.35;
        return true;
      },
      stop: () => speaker.stop(),
    };
  };
}

const moods: Source = (graph, { choice }) => {
  graph.place('shop');
  const speaker = new Speaker(graph, voices.fikret);
  let said = false;
  return {
    tick(dt, now) {
      speaker.update(dt);
      if (speaker.now) return true;
      if (said) return false;
      said = true;
      speaker.say(SAYS.fikret, { mood: choice as Mood, din: now.touched ? now.dial : 0 });
      return true;
    },
    stop: () => speaker.stop(),
  };
};

/**
 * Somebody does what a car does, and the car does it itself. Which of the two can be heard is up to
 * whoever listens. What the person tries to hit is what somebody with good ears would tell of that car.
 */
const impression = (kind: NoiseKind): Source => (graph, { choice, side: first }) => {
  graph.place('shop');
  graph.listen([0, 1.6, 0], [0, 0, -1]);
  const speaker = new Speaker(graph, voices[choice as VoiceId]);
  const noise = graph.voice('noise');
  const engine = graph.voice('engine');
  const car = new Original(kind);
  // Loose tin and doors are only there at moments, so what is told has to be asked for right away.
  const { rhythm, rate, loud } = car.told;
  let side = first;
  let wait = 0;
  const hush = (): void => {
    noise.set({ notes: [] });
    engine.set({ rpm: 0 });
  };
  return {
    tick(dt, now) {
      if (now.side !== side) {
        side = now.side;
        wait = 0;
        speaker.hush();
        hush();
      }
      speaker.update(dt);
      if (side === 1) {
        const heard = car.next(dt, graph.latency + QUEUE);
        noise.set(heard.noise);
        if (heard.engine) engine.set(heard.engine);
        return true;
      }
      if (speaker.now) return true;
      wait -= dt;
      if (wait > 0) return true;
      wait = PAUSE;
      speaker.noise({ kind, rhythm, rate, loud: Math.max(0.5, loud), sure: 0.9 });
      return true;
    },
    stop() {
      hush();
      speaker.stop();
      noise.stop();
      engine.stop();
    },
  } satisfies Playing;
};

export const PEOPLE = {
  voice_sabri: person('sabri'), voice_melek: person('melek'), voice_zeyno: person('zeyno'), voice_cengiz: person('cengiz'), voice_seref: person('seref'),
  voice_nurten: person('nurten'), voice_riza: person('riza'), voice_vahit: person('vahit'), voice_hayri: person('hayri'), voice_fikret: person('fikret'),
  voice_bayram: person('bayram'), voice_perihan: person('perihan'), voice_rustu: person('rustu'), voice_gulizar: person('gulizar'), voice_anahit: person('anahit'),
  voice_onur: person('onur'), voice_adem: person('adem'), voice_nevzat: person('nevzat'), voice_salih: person('salih'), voice_zeki: person('zeki'), voice_bride: person('bride'), voice_bride_father: person('bride_father'),
  moods,
  mouth_tick: impression('tick'), mouth_knock: impression('knock'), mouth_squeal: impression('squeal'), mouth_growl: impression('growl'),
  mouth_hiss: impression('hiss'), mouth_hum: impression('hum'), mouth_whine: impression('whine'), mouth_clunk: impression('clunk'),
  mouth_rattle: impression('rattle'), mouth_scrape: impression('scrape'), mouth_pop: impression('pop'), mouth_miss: impression('miss'),
} satisfies Record<string, Source>;
