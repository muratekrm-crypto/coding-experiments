import type { VobLabel } from '../brands/vob';

export const labels: Record<string, VobLabel> = {
  vob_garden_peas: {
    inks: ['mint', 'bottle', 'leaf'],
    picture: 'peas',
    lines: ['garden', 'peas'],
    contents: 'Garden peas, water, a little sugar, a little salt.',
    use: 'Warm gently. Peas do not like to be boiled twice.',
    aside: 'About 540 peas. We stopped counting in 1962.',
    number: 'No. 1',
  },
  vob_sweetcorn: {
    inks: ['lamp', 'bottle', 'leaf'],
    picture: 'corn',
    lines: ['sweet', 'corn'],
    contents: 'Sweetcorn, water, salt.',
    use: 'Good hot. Good cold. Good straight from the tin.',
    aside: 'Two cobs gave everything for this tin.',
    number: 'No. 2',
  },
  vob_chopped_tomatoes: {
    inks: ['blush', 'bottle', 'tomato'],
    picture: 'tomato',
    lines: ['chopped', 'tomatoes'],
    contents: 'Tomatoes, tomato juice.',
    use: 'Simmer for twenty minutes. Thirty is better.',
    aside: 'We chop them so that you can do something else.',
    number: 'No. 3',
  },
  vob_butter_beans: {
    inks: ['sky', 'bottle', 'butter'],
    picture: 'beans',
    lines: ['butter', 'beans'],
    contents: 'Butter beans, water, salt.',
    use: 'Rinse, warm, add more butter than you meant to.',
    aside: 'Contains no butter. The bean does it all by itself.',
    number: 'No. 4',
  },
};
