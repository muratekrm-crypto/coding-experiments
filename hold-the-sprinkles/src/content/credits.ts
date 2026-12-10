// The credits page: the libraries, typefaces and tools the game is made with,
// each with its licence. Names are proper names and are not translated. The
// maker's name is a placeholder string ('credits.maker'), clearly marked, for
// whoever ships the game to fill in. A content test checks that every package
// in package.json is named here.

export type CreditGroup = 'code' | 'type' | 'tools';

export interface Credit {
  group: CreditGroup;
  name: string;
  /** SPDX identifier, as the package declares it. */
  licence: string;
  /** The npm packages this line stands for. */
  packages: readonly string[];
}

export const CREDITS: readonly Credit[] = [
  { group: 'code', name: 'three.js', licence: 'MIT', packages: ['three', '@types/three'] },
  { group: 'code', name: 'TypeScript', licence: 'Apache-2.0', packages: ['typescript', '@types/node'] },
  { group: 'code', name: 'Vite', licence: 'MIT', packages: ['vite'] },
  { group: 'type', name: 'Barlow Condensed', licence: 'OFL-1.1', packages: ['@fontsource/barlow-condensed'] },
  { group: 'type', name: 'Atkinson Hyperlegible Next', licence: 'OFL-1.1', packages: ['@fontsource/atkinson-hyperlegible-next'] },
  { group: 'type', name: 'IBM Plex Mono', licence: 'OFL-1.1', packages: ['@fontsource/ibm-plex-mono'] },
  { group: 'tools', name: 'Vitest', licence: 'MIT', packages: ['vitest'] },
  { group: 'tools', name: 'Playwright', licence: 'Apache-2.0', packages: ['@playwright/test'] },
  { group: 'tools', name: 'oxlint', licence: 'MIT', packages: ['oxlint'] },
  { group: 'tools', name: 'fontkit', licence: 'MIT', packages: ['fontkit'] },
];

export const CREDIT_GROUPS: readonly CreditGroup[] = ['code', 'type', 'tools'];
