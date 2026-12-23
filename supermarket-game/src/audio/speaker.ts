/**
 * Music from files, streamed by audio elements. In the shop it comes from a small radio: no bass, no brilliance, a
 * little hoarse, and from its place on the counter. On the title page it has the full range.
 */
import { glide, type Mixer } from './mixer';
import type { Heard } from './space';

export interface PlaySong {
  /** Seconds in which the last song goes and this one comes. */
  fade?: number;
  /** Seconds from its beginning. */
  from?: number;
  /** Its last note has faded. Not called if another song took its place. */
  onEnd?: () => void;
  /** The file is missing or broken, at once or on the way. Not called if the browser only waits for a click. */
  onFail?: (error: unknown) => void;
}

/** From the songs to the desk, on any context: straight, or through the little radio at its place in the room. */
export interface Chain {
  input: GainNode;
  /** true: the little radio. false: straight into the ears. */
  radio(on: boolean): void;
  /** Where the radio stands, as the ear hears it. */
  hear(heard: Heard): void;
  /** Factor for all songs, for the knob of the radio and for what is said over it. `seconds` it takes, about. */
  level(gain: number, seconds?: number): void;
}

export interface Speaker extends Omit<Chain, 'input'> {
  readonly mixer: Mixer;
  /** `url` relative to the page. Resolves to false if it does not play. */
  play(url: string, options?: PlaySong): Promise<boolean>;
  /** Loads the beginning, so that play() can start at once. */
  prepare(url: string): void;
  stop(fade?: number): void;
  /** Seconds into the song, or null if none is playing. */
  readonly time: number | null;
}

interface Deck {
  element: HTMLAudioElement;
  volume: GainNode;
  /** What it has loaded, or is loading. */
  url: string | null;
  /** The whole file, if it had to be fetched to get to a place in it. */
  whole: string | null;
  end: (() => void) | null;
  fail: ((error: unknown) => void) | null;
}

export function createChain({ context: live, buses, rooms }: Mixer): Chain {
  const input = new GainNode(live);
  const plain = new GainNode(live, { gain: 0 });
  input.connect(plain).connect(buses.music);

  // A paper cone in a wooden box: one resonance, one bright spot, nothing at the ends.
  const mono = new GainNode(live, { channelCount: 1, channelCountMode: 'explicit' });
  const filters = [
    new BiquadFilterNode(live, { type: 'highpass', frequency: 210, Q: 0.9 }),
    new BiquadFilterNode(live, { type: 'peaking', frequency: 420, Q: 1.1, gain: 3 }),
    new BiquadFilterNode(live, { type: 'peaking', frequency: 2100, Q: 0.9, gain: 4 }),
    new BiquadFilterNode(live, { type: 'lowpass', frequency: 4600, Q: 0.8 }),
  ];
  const warm = new WaveShaperNode(live, { curve: hoarse(), oversample: '2x' });
  // What the filters take away in loudness, so that a song is as loud on the counter as in its file.
  const radio = new GainNode(live, { gain: 1.3 });
  const muffle = new BiquadFilterNode(live, { type: 'lowpass', frequency: 20000, Q: 0.3 });
  const place = new GainNode(live);
  const pan = new StereoPannerNode(live);
  const send = new GainNode(live, { gain: 0.15 });
  let last: AudioNode = input.connect(mono);
  for (const filter of filters) last = last.connect(filter);
  last.connect(warm).connect(radio).connect(muffle);
  muffle.connect(place).connect(pan).connect(buses.music);
  muffle.connect(send);
  send.connect(rooms.inside.input);

  return {
    input,
    radio(on) {
      glide(plain.gain, on ? 0 : 1, live, 0.15);
      glide(radio.gain, on ? 1.3 : 0, live, 0.15);
    },
    hear(heard) {
      glide(place.gain, heard.gain, live);
      glide(send.gain, heard.gain * heard.wet, live);
      glide(pan.pan, heard.pan, live);
      glide(muffle.frequency, Math.min(20000, heard.cutoff), live);
    },
    level(gain, seconds = 0.2) {
      glide(input.gain, gain, live, seconds / 3);
    },
  };
}

export function createSpeaker(mixer: Mixer): Speaker {
  const { context } = mixer;
  if (!(context instanceof AudioContext)) throw new TypeError('Music needs a live context');
  const live = context;
  const { input, ...chain } = createChain(mixer);
  const decks: Deck[] = [];
  let playing: Deck | null = null;
  let prepared: Deck | null = null;

  /** One that has this song already, or one that is free, or a new one. There are never more than three. */
  function deckFor(url: string): Deck {
    const free = decks.filter((deck) => deck !== playing && deck.element.paused);
    const deck = free.find((each) => each.url === url) ?? free.find((each) => each !== prepared) ?? newDeck();
    if (deck.url !== url) {
      if (deck.whole) URL.revokeObjectURL(deck.whole);
      deck.whole = null;
      deck.url = url;
      deck.element.src = url;
    }
    return deck;
  }

  /** Some servers send a file only from its beginning. Then all of it is fetched, and the element finds its way. */
  async function enter(deck: Deck, url: string, from: number): Promise<void> {
    if (deck.element.currentTime > from - 1) return;
    const answer = await fetch(url);
    if (!answer.ok || playing !== deck) return;
    deck.whole = URL.createObjectURL(await answer.blob());
    deck.element.src = deck.whole;
    deck.element.currentTime = from;
    await deck.element.play();
  }

  function newDeck(): Deck {
    const element = new Audio();
    element.preload = 'auto';
    const volume = new GainNode(live, { gain: 0 });
    new MediaElementAudioSourceNode(live, { mediaElement: element }).connect(volume).connect(input);
    const deck: Deck = { element, volume, url: null, whole: null, end: null, fail: null };
    element.addEventListener('ended', () => {
      if (playing !== deck) return;
      playing = null;
      deck.end?.();
    });
    element.addEventListener('error', () => {
      deck.url = null;
      if (playing !== deck) return;
      playing = null;
      deck.fail?.(element.error);
    });
    decks.push(deck);
    return deck;
  }

  function leave(deck: Deck, fade: number): void {
    glide(deck.volume.gain, 0, live, fade / 4);
    setTimeout(() => {
      if (playing !== deck) deck.element.pause();
    }, fade * 1200);
  }

  return {
    ...chain,
    mixer,
    async play(url, { fade = 1.5, from = 0, onEnd, onFail } = {}) {
      const before = playing;
      const deck = deckFor(url);
      if (prepared === deck) prepared = null;
      playing = deck;
      deck.end = onEnd ?? null;
      deck.fail = onFail ?? null;
      if (before) leave(before, fade);
      try {
        if (deck.element.currentTime !== from) deck.element.currentTime = from;
        await deck.element.play();
        await enter(deck, url, from);
      } catch (error) {
        // If the file is to blame, the element has told it already; otherwise it was the browser, or somebody else's turn.
        if (playing !== deck) return false;
        playing = null;
        const isForbidden = error instanceof DOMException && ['NotAllowedError', 'AbortError'].includes(error.name);
        if (!isForbidden) deck.fail?.(error);
        return false;
      }
      // A song that begins comes as it was played. One that is entered on its way must not click.
      if (playing === deck) glide(deck.volume.gain, 1, live, before || from > 0 ? fade / 4 : 0.02);
      return true;
    },
    prepare(url) {
      const deck = deckFor(url);
      if (deck.element.currentTime > 0) deck.element.currentTime = 0;
      prepared = deck;
    },
    stop(fade = 1.5) {
      const before = playing;
      playing = null;
      if (before) leave(before, fade);
    },
    get time() {
      return playing && !playing.element.paused ? playing.element.currentTime : null;
    },
  };
}

/** Peaks are pressed a little, and not the same on both sides: that gives the even harmonics of an old valve. */
function hoarse(): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length: 2049 }, (_, i) => {
    const x = i / 1024 - 1;
    return (Math.tanh(1.7 * x + 0.12) - Math.tanh(0.12)) / 1.7;
  });
}
