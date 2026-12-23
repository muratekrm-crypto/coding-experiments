import type { FennimoreLabel } from '../brands/fennimore';

export const labels: Record<string, FennimoreLabel> = {
  fennimore_breakfast_tea: {
    inks: ['teal', 'mustard', 'tomato'],
    paper: 'milk',
    lines: ['Breakfast', 'Tea'],
    stripes: 'sun',
    contents: 'Black tea.',
    use: 'One bag, boiling water, four minutes.',
    aside: 'Do not speak before the second cup.',
    number: 'No. 1',
  },
  fennimore_smoked_tea: {
    inks: ['teal', 'mustard', 'plum'],
    paper: 'milk',
    lines: ['Smoked', 'Tea'],
    stripes: 'smoke',
    contents: 'Black tea, dried over beech smoke.',
    use: 'One bag, boiling water, three minutes.',
    aside: 'Your kitchen is not on fire.',
    number: 'No. 7',
  },
  fennimore_green_tea: {
    inks: ['teal', 'mustard', 'leaf'],
    paper: 'milk',
    lines: ['Green', 'Tea'],
    stripes: 'leaf',
    contents: 'Green tea.',
    use: 'One bag, water off the boil, two minutes.',
    aside: 'If it is bitter, it was you.',
    number: 'No. 4',
  },
};
