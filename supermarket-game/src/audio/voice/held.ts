/** One vowel, held: to measure the voices, and to compare them with real ones. */
import { throatOf, type Voice } from './bases';
import { fourthOf, hollowsOf, type Vowel } from './mouth';
import { render } from './synth';
import { createTracks, draw } from './tracks';
import { finish, SPOKEN, type Utterance } from './utter';

export function hold(vowel: Vowel, voice: Voice, seed: number, seconds = 0.5): Utterance {
  const [f1, f2, f3] = hollowsOf(vowel, voice.size);
  const tracks = createTracks(seconds, { pitch: voice.pitch, slack: voice.slack, f1, f2, f3, f4: fourthOf(voice.size), open: 0.8 });
  draw(tracks.voice, [[0, 0], [0.05, 1], [seconds - 0.08, 0.9], [seconds, 0]]);
  return { samples: finish(render(tracks, throatOf(voice), seed), SPOKEN), level: tracks.open, beats: [0] };
}
