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
  settings: 'Settings',
  fullScreen: 'Full screen',
  full: {
    title: 'Five shops are kept',
    text: (day: number) => `The one that has slept longest is on day ${day}. It would make room.`,
    yes: 'Let it go',
    no: 'Keep them all',
  },
  /** True at any hour, open or shut. */
  menu: 'Time stands still',
  back: 'Back to the shop',
  leave: 'Save and leave',
  /** Then nobody leaves. */
  notKept: 'This shop could not be saved, so it stays open.',
  /** Beside the buttons: what one forgets, or never finds. The first one stands alone, and large. */
  keys: {
    glasses: { name: 'Opera glasses', about: 'See where people look, what they pass by, and what they want.', how: 'Tap, or hold. Both hands have to be empty.', press: 'Try them now' },
    clipboard: { name: 'Clipboard', about: 'Order goods for tomorrow' },
    crouch: { name: 'Crouch', about: 'For the lowest shelf' },
    hurry: { name: 'Hurry', about: 'Hold it while you walk' },
    put_down: { name: 'Put down', about: 'Hold it longer to throw' },
    cursor: { name: 'Free cursor', about: 'Point without turning your head' },
    all: 'All keys',
  },
  /** Why not now. */
  busy: { hands: 'Put down what you carry first', till: 'Not while somebody waits at the till' },
} as const;
