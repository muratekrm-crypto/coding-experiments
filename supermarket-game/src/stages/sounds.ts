/**
 * Every sound at the press of a button, and short scenes that show how they go together: ?stage=sounds.
 * Best heard with headphones, at the volume at which one listens to music while working.
 */
import type { Ctx, Module, Stage } from '../app';
import { createSound } from '../audio/module';
import { createMelody, HOME, run } from '../audio/notes';
import type { Loop, SoundOptions } from '../audio/rules';
import { createMusic } from '../audio/music';
import type { Spot } from '../audio/space';
import { stingKinds, type StingFile } from '../audio/stings';
import { soundIds, sounds, type Kind, type SoundId } from '../audio/table';
import { rangeOf } from '../audio/takes';
import { palette } from '../data';
import { PIANO } from '../audio/upstairs';
import { allSongs } from '../data/songs';
import { createRng } from '../shared/rng';

/** We stand in the middle of the shop and look at the back wall. */
const EAR = { x: 4, y: 1.62, z: -3, heading: Math.PI };
const PLACES: Readonly<Record<string, Spot | undefined>> = {
  'in our hands': undefined,
  'on the left': { x: 0.6, y: 1, z: -4 },
  'on the right': { x: 7.4, y: 1, z: -4 },
  'behind us': { x: 4, y: 1, z: -0.4 },
  'in the back room': { x: 3, y: 1, z: -8.5 },
  'in the street': { x: 4, y: 1, z: 3 },
};
const SONGS = new Map(allSongs.map(({ id, title }) => [title, id]));
const KINDS: Readonly<Record<Kind, string>> = { hands: 'Hands and goods', till: 'The till', room: 'The shop', steps: 'Feet', people: 'What others do', interface: 'Paper and buttons', ambience: 'In the air' };

const humming = new Set<SoundId>();
let place: Spot | undefined;

interface Step {
  sound: SoundId;
  delay: number;
  options?: SoundOptions;
}

const row = (sound: SoundId, count: number, every: number, options?: SoundOptions): Step[] => Array.from({ length: count }, (_, i) => ({ sound, delay: i * every, ...(options && { options }) }));

/** What happens at once in the game, made of the same sounds with the same rules for notes. */
function scenes({ audio }: Ctx): Record<string, () => Step[]> {
  const chord = () => audio.song.now?.chord ?? HOME;
  const pour = (sound: SoundId, count: number) => () => [
    ...run(chord(), rangeOf(sound), count).map((note, i) => ({ sound, delay: i / 12, options: { note } })),
    { sound: 'row_full' as const, delay: count / 12 + 0.05 },
  ];
  return {
    'Open a carton': () => [
      { sound: 'carton_take', delay: 0 },
      { sound: 'carton_put', delay: 0.9 },
      { sound: 'carton_open', delay: 1.6 },
      { sound: 'carton_flap', delay: 1.94 },
      { sound: 'carton_flap', delay: 2.11 },
    ],
    'Pour 24 tins': pour('pour_tin', 24),
    'Pour 12 jars': pour('pour_glass', 12),
    'Pour 16 boxes': pour('pour_card', 16),
    'Pour 16 bags': pour('pour_bag', 16),
    'Fold it flat': () => [
      { sound: 'carton_flat', delay: 0 },
      { sound: 'carton_tuck', delay: 0.7 },
    ],
    'Sell a full basket': () => {
      const melody = createMelody(createRng(Math.floor(performance.now()), 'basket'));
      const notes = Array.from({ length: 14 }, (_, i) => melody.next(chord(), rangeOf('scan'), i * 0.42, i === 13));
      return [
        ...notes.flatMap((note, i): Step[] => [
          { sound: 'scan', delay: i * 0.42, options: { note } },
          { sound: 'into_bag', delay: i * 0.42 + 0.2, options: { db: -5 } },
        ]),
        { sound: 'note', delay: 6.6 },
        { sound: 'drawer_open', delay: 7.1 },
        ...run(chord(), rangeOf('coin_tray'), 5).map((note, i): Step => ({ sound: 'coin_tray', delay: 7.9 + i * 0.16, options: { note } })),
        { sound: 'drawer_close', delay: 9.2 },
      ];
    },
    'Pay by card': () => [
      { sound: 'imprint_there', delay: 0 },
      { sound: 'imprint_back', delay: 0.5 },
      { sound: 'slip_torn', delay: 1.3 },
    ],
    'Open in the morning': () => [
      { sound: 'key_turn', delay: 0, options: { at: { x: 6.5, y: 1, z: 0 } } },
      { sound: 'lights_on', delay: 1.1 },
      { sound: 'sign_flip', delay: 2.6, options: { at: { x: 6.5, y: 1.4, z: 0 } } },
      { sound: 'door_open', delay: 3.8, options: { at: { x: 6.5, y: 1.2, z: 0 } } },
      { sound: 'bell_glad', delay: 3.9, options: { at: { x: 6.5, y: 2.4, z: 0 }, bell: 89 } },
      { sound: 'door_close', delay: 4.9, options: { at: { x: 6.5, y: 1.2, z: 0 } } },
    ],
    'Walk on wood': () => row('step_wood', 8, 0.5),
    'Walk on terrazzo': () => row('step_terrazzo', 8, 0.5),
    'Walk on the pavement': () => row('step_pavement', 8, 0.5),
    'An old man with a cane': () => [...row('tread_leather_wood', 9, 0.62), ...row('cane', 5, 1.24)],
    'Boots on the pavement': () => row('tread_boot_pavement', 9, 0.58),
    'Clogs on terrazzo': () => row('tread_clog_terrazzo', 9, 0.52),
    'Children run in': () => [...row('tread_sneaker_wood', 14, 0.27), ...row('tread_sneaker_wood', 12, 0.29, { pitch: 1.5 })],
    'Tins into a basket': () => [
      { sound: 'basket_take', delay: 0 },
      { sound: 'take_tin', delay: 1.4, options: { db: -8 } },
      { sound: 'lay_tin', delay: 1.8 },
      { sound: 'take_tin', delay: 3.4, options: { db: -8 } },
      { sound: 'lay_tin', delay: 3.8 },
      { sound: 'knock_tin', delay: 3.88 },
      { sound: 'basket_creak', delay: 4.9 },
      { sound: 'basket_down', delay: 6 },
    ],
    'The board by the counter': () => [...row('step_wood', 6, 0.5), { sound: 'board_creak', delay: 1.53 }],
    'A bicycle goes by': () => [
      { sound: 'bicycle', delay: 0, options: { at: { x: -8, y: 0.6, z: 5 }, to: { x: 16, y: 0.6, z: 5 }, db: 15 } },
      { sound: 'bicycle_bell', delay: 1.6, options: { at: { x: 4, y: 1, z: 5 }, db: 14 } },
    ],
    'Print a receipt': () => [...row('ui_print', 9, 0.13), { sound: 'ui_tear', delay: 1.4 }],
  };
}

function build(ctx: Ctx): void {
  const { audio, root } = ctx;
  const page = document.createElement('div');
  page.style.cssText = `position:absolute;inset:0;overflow:auto;padding:24px 28px;background:${palette.paper};color:${palette.ink};font:15px/1.5 system-ui,sans-serif`;
  root.append(page);

  const group = (title: string) => {
    const heading = document.createElement('h2');
    heading.textContent = title;
    heading.style.cssText = 'margin:18px 0 6px;font-size:16px';
    const buttons = document.createElement('div');
    buttons.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
    page.append(heading, buttons);
    return buttons;
  };
  const button = (to: HTMLElement, text: string, press: () => boolean | void) => {
    const made = document.createElement('button');
    made.textContent = text;
    made.style.cssText = `padding:6px 12px;border:1px solid ${palette.ink};border-radius:6px;background:transparent;color:inherit;font:inherit;cursor:pointer`;
    made.addEventListener('click', () => {
      const on = press();
      made.style.background = on === true ? palette.ink : 'transparent';
      made.style.color = on === true ? palette.paper : 'inherit';
    });
    to.append(made);
  };
  /** One of them is chosen; its button is the dark one. */
  const choice = (to: HTMLElement, names: readonly string[], choose: (name: string) => void) => {
    const mark = (name: string) => {
      choose(name);
      for (const [i, made] of [...to.querySelectorAll('button')].entries()) {
        made.style.background = names[i] === name ? palette.ink : 'transparent';
        made.style.color = names[i] === name ? palette.paper : 'inherit';
      }
    };
    for (const name of names) button(to, name, () => queueMicrotask(() => mark(name)));
    mark(names[0] as string);
  };
  const flip = (to: HTMLElement, text: string, change: (on: boolean) => void) => {
    let on = false;
    button(to, text, () => {
      on = !on;
      change(on);
      return on;
    });
  };

  const together = group('Together');
  for (const [name, steps] of Object.entries(scenes(ctx))) {
    button(together, name, () => {
      for (const { sound, delay, options } of steps()) audio.play(sound, { gap: 0, delay, ...(place && { at: place }), ...options }, name);
    });
  }

  choice(group('Where it is heard'), Object.keys(PLACES), (name) => {
    place = PLACES[name];
  });

  const music = group('Music');
  choice(music, ['no music', ...SONGS.keys()], (name) => ctx.music.play(SONGS.get(name) ?? null));
  const from = group('In the song');
  for (const [text, seconds] of [['from the beginning', 0], ['half a minute in', 30], ['the last ten seconds', -10]] as const) button(from, text, () => void ctx.music.jump(seconds));
  const over = group('Over it');
  flip(over, 'from the radio on the counter', (on) => audio.radioAt(on ? { x: 6.6, y: 1.1, z: -1.4 } : null));
  flip(over, 'from the piano upstairs', (on) => audio.radioAt(on ? PIANO : null, 'upstairs'));
  flip(over, 'somebody talks to us', (on) => audio.dialogue(on));
  flip(over, 'through opera glasses', (on) => audio.glasses(on));
  const notes = group('Five notes, in the key of the song and on its beat');
  for (const kind of stingKinds) button(notes, kind, () => ctx.music.sting(kind));
  const alone = group('Five notes in every key, alone, and from the radio if that is where music comes from');
  void listStings(ctx, (text, press) => button(alone, text, press));

  for (const [kind, title] of Object.entries(KINDS)) {
    const buttons = group(title);
    for (const id of soundIds.filter((each) => sounds[each].kind === kind)) {
      const text = id.replace(/^ui_/, '').replaceAll('_', ' ');
      if (sounds[id].loop) flip(buttons, `${text} (without end)`, (on) => void (on ? humming.add(id) : humming.delete(id)));
      else button(buttons, text, () => audio.play(id, { gap: 0, ...(place && { at: place }) }, 'button'));
    }
  }
}

async function listStings({ audio, log }: Ctx, add: (text: string, press: () => void) => void): Promise<void> {
  try {
    const { stings } = (await (await fetch('./audio/music/stings.json')).json()) as { stings: StingFile[] };
    for (const { kind, key, file } of stings) add(`${kind} ${key}`, () => void audio.speaker?.play(`./audio/music/${file}`, { fade: 0.1 }));
  } catch (error) {
    log.error('sounds.stings', error);
  }
}

const table: Module = {
  id: 'sound_table',
  init(ctx) {
    ctx.audio.listenFrom(() => EAR);
    build(ctx);
  },
};

const loops = (): Loop[] => [...humming].map((sound) => ({ key: sound, sound, ...(place && { at: place }) }));

export const stage: Stage = { preset: 'slice', modules: [createSound({ maps: [{ loops }] }), createMusic({ programme: false }), table] };
