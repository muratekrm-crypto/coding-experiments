import type { PerlmanLabel } from '../brands/perlman';

export const labels: Record<string, PerlmanLabel> = {
  perlman_milk_chocolate: {
    inks: ['berry', 'lamp', 'coral'],
    sky: 'sun',
    lines: ['Milk', 'chocolate'],
    contents: 'Milk, cocoa, sugar.',
    use: 'Break. Share, if seen.',
    aside: 'Nobody stops at six squares.',
    number: 'No. 1',
  },
  perlman_dark_chocolate: {
    inks: ['ink', 'mustard', 'clay'],
    sky: 'moon',
    lines: ['Dark', 'chocolate'],
    contents: 'Cocoa, a little sugar.',
    use: 'After the children are in bed.',
    aside: 'The moon had no say in this.',
    number: 'No. 2',
  },
};
