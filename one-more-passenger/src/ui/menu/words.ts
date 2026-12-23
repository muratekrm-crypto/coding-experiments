import { BUTTON, ERROR, MENU, SETTING, TITLE } from '../../core/data/text.ts';

/** The words on the visor. What the core has, it has; the rest is here. */
export const W = {
  title: 'PAUSED',
  note: MENU.paused === 'Paused' ? MENU.pausedNote : MENU.paused,
  resume: BUTTON.resume.toUpperCase(),
  music: SETTING.music, effects: 'Effects', shake: 'Shake',
  flash: SETTING.flashes, print: 'Print dots', wide: SETTING.window, full: SETTING.fullscreen,
  on: SETTING.on, off: SETTING.off, silent: 'Silent', still: 'Still',
  exportCard: BUTTON.exportSave, importCard: BUTTON.importSave, over: BUTTON.startOver,
  exportTitle: MENU.exportTitle, exportNote: MENU.exportNote, importTitle: MENU.importTitle, importNote: MENU.importNote,
  copy: BUTTON.copy, load: BUTTON.load, cancel: BUTTON.cancel, back: BUTTON.back, keep: BUTTON.keep,
  copied: MENU.copied, copyFailed: ERROR.copy, loaded: MENU.loaded,
  replaceTitle: 'Swap buses?',
  replaceNote: ['That is a good save.', 'It takes the place of the bus', 'you have now.'],
  noWayBack: 'There is no way back from that.',
  replace: 'Load it',
  failed: 'That did not work. Your bus is as it was.',
  noFull: 'The browser says no to fullscreen.',
  goOn: 'Drive on',
  trips: 'Trips', time: 'Time', best: 'Record',
  card: 'Greetings, the bus',
  photo: 'Day one. So roomy!',
  credits: `${TITLE}. Drawn, sung and sewn in code. Letters: Tabela. Engine: PixiJS.`,
} as const;

/** What the dial of the radio says about a thing. */
export const HELP = {
  music: 'Plucked lute, nine beats, no brakes.',
  effects: 'Squeaks, creaks and elbows.',
  shake: 'How hard the street jumps.',
  flash: 'Off: no sudden bright light.',
  print: 'Ink, paper and dots over everything.',
  wide: MENU.windowNote,
  full: 'The whole windscreen.',
  export: 'Your game as text, to keep or to move.',
  import: 'Carry on from a saved text.',
  over: 'Hold it for two seconds to tear it up.',
  resume: MENU.keys,
} as const;
