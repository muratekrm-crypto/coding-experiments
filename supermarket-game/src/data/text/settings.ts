/** The page with the settings, and the keys on it and behind Escape. Names are those that every game has; the half line below them is ours. */
export const settingsWords = {
  title: 'Settings',
  parts: { picture: 'Picture', sound: 'Sound', mouse: 'Mouse', keys: 'Keys', comfort: 'Comfort' },
  /** For whoever hears the page instead of seeing it. */
  label: 'Parts of the settings',
  back: 'Back',
  reset: 'Back to how it was',
  unchanged: 'Nothing here was changed',
  /** In place of `reset`, right after it. */
  undo: 'No, keep mine',

  picture: {
    fieldOfView: { name: 'Field of view', about: 'Wider shows more of the shop, and may help against dizziness.' },
    quality: {
      name: 'Graphics quality', about: 'Lower it if the shop stutters.',
      by: { auto: 'By itself', low: 'Low', medium: 'Medium', high: 'High' },
      /** What it has found out, while it is left alone. */
      found: { low: 'By itself it has chosen low.', medium: 'By itself it has chosen medium.', high: 'By itself it has chosen high.' },
    },
    headMovement: { name: 'Head movement', about: 'The view sways a little with every step.', unless: 'Less motion, under Comfort, has stopped it' },
    fullScreen: { name: 'Full screen', about: 'Escape leaves it again.' },
  },
  sound: {
    volume: { name: 'Everything', about: 'Counts for all the others.' },
    volumeMusic: { name: 'Music', about: 'The radio, and Dot at the piano.' },
    volumeEffects: { name: 'Sounds', about: 'Goods, coins, doors and steps.' },
    volumeVoices: { name: 'Voices', about: 'Everybody who has something to say.' },
    volumeAmbience: { name: 'Street and sea', about: 'Wind, gulls, the fridge at night.' },
  },
  /** Said by the player when the slider of the voices is let go. */
  greeting: 'Good morning, what will it be?',
  mouse: {
    mouseSpeed: { name: 'Mouse speed', about: 'Try it: press in the shop beside this page, and pull.' },
    invertLook: { name: 'Invert mouse', about: 'Push the mouse away to look down.' },
    invertWheel: { name: 'Invert wheel', about: 'Roll it towards you to make things dearer.' },
    freeCursor: { name: 'Free cursor', about: 'For trackpads. It stays in sight; the view turns near the edges.' },
    toggleHolds: { name: 'Press once instead of holding', about: 'One press begins to pour, the next one ends it.' },
  },
  comfort: {
    textSize: { name: 'Text size', about: 'Everything on paper grows with it.' },
    lessMotion: { name: 'Less motion', about: 'Paper fades in instead of sliding, and the view never sways.' },
    captions: { name: 'Sounds in words', about: 'Writes down what one would hear, and from which side.' },
    skin: { name: 'Your hands', about: 'One of them is over there.', by: { light: 'Light', medium: 'Medium', dark: 'Dark' } },
    build: { name: 'Your arms', by: { slim: 'Slender', broad: 'Broad' } },
  },
  /** Shown when sounds in words are switched on, so that one knows where they are. */
  example: 'The shop bell: somebody comes in',

  keys: {
    how: 'Choose a key, then press the new one. Mouse buttons count, too.',
    none: 'Press Delete instead to leave it without a key.',
    groups: { out: 'Things you take out', hands: 'Hands', feet: 'Feet', till: 'Behind the counter' },
    /** What cannot be changed. */
    menu: 'Menu, and back',
    /** Before the key that does the same as the wheel. */
    wheel: { up: 'up, or', down: 'down, or' },
    money: 'The digits lie as the money lies in the drawer. Where a price is typed, they are digits.',
    taken: (key: string, other: string) => `${key} is already: ${other}`,
    swap: 'Swap the two',
    /** The other one ends up without a key, because this one had none. */
    take: 'Take it anyway',
    leave: 'Leave it',
  },
} as const;
