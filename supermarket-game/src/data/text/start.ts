/** The title, and the page behind Escape. */
export const startWords = {
  title: 'Small Change',
  under: 'A shop, a street, and where you put the tea.',
  /** For whoever has to wait until it is known which shops there are. */
  looking: 'One moment. I had the keys just now.',
  fresh: 'New game',
  goOn: 'Continue',
  /** "Wednesday, ƒ124.60 in the till" */
  shop: (day: string, money: string) => `${day}, ${money} in the till`,
  others: 'Another shop',
  sound: 'Sound',
  full: {
    title: 'Five shops are kept',
    text: (day: number) => `The one that has slept longest is on day ${day}. It would make room.`,
    yes: 'Let it go',
    no: 'Keep them all',
  },
  menu: 'The door is open',
  back: 'Back to the shop',
  leave: 'Save and leave',
  done: 'Done',
  loud: { volume: 'All of it', volumeMusic: 'Music', volumeEffects: 'Things', volumeVoices: 'Voices', volumeAmbience: 'Street and sea' },
  captions: 'Sounds in words',
} as const;
