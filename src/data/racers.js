// Piston Cup roster for the Los Angeles International Speedway tie-breaker (Cars, 2006) + Doc Hudson.
//
// PROVENANCE / HONESTY NOTE
// I cannot watch or "scan" the film, and the wiki hosts are blocked in this sandbox, so this table is built from
// (a) my own knowledge of the film and (b) web-search result summaries (which sometimes contradicted each other).
//   confidence.id     -> is this racer/number/sponsor combination solid?     'high' | 'medium' | 'low'
//   confidence.colors -> is the colourway faithful to the film?               'high' | 'medium' | 'low'
// The three headline cars (McQueen, The King, Chick) and Doc are 'high'. Colourways of many background cars are
// approximations (sponsor-appropriate palettes) — they are the first thing to correct if you know the film better.
//
// Body archetypes (see src/cars/*):
//   mcqueen  custom Piston Cup racer: C6-Corvette face, Viper tail, Le-Mans proportions
//   king     1970 Plymouth Superbird (nose cone, tall wing)
//   chick    1980s Buick Regal / Grand National (boxy, "moustache" grille)
//   doc      1951 Hudson Hornet "step-down" (Fabulous Hudson Hornet)
//   monte | gprix | taurus | intrepid   generic Gen-4 style stock cars (Monte Carlo / Grand Prix / Taurus / Intrepid-like)
//
// livery.pattern vocabulary (implemented by the car livery painter):
//   'mcqueen' | 'king' | 'chick' | 'doc'      bespoke hero liveries
//   'solid'    base colour + sponsor on hood/doors
//   'hband'    one horizontal band along the beltline in c2
//   'twostripe' two long racing stripes over hood/roof/deck in c2 (+ thin c3 pin-stripes)
//   'sidesweep' a swoosh sweeping up the doors and rear quarter in c2
//   'chevron'  chevrons pointing forward on the hood and doors in c2
//   'diag'     diagonal slashes on the doors in c2
//   'split'    lower body c2 / upper body c1 (two-tone split at the beltline)
//   'fade'     c1 fading into c2 toward the rear
//   'checks'   checker band in c2/c3 on the lower rocker + rear quarter
//   'dots'     big circular accents in c2 (e.g. Shiny Wax)
//   'roofcap'  roof in c2 (e.g. Vinyl Toupee "vinyl top"), body c1

export const RACERS = [
  // ───────────────────────────── the three title contenders ─────────────────────────────
  {
    id: 'mcqueen', num: '95', name: 'Lightning McQueen', short: 'McQueen', role: 'hero', archetype: 'mcqueen',
    sponsor: { name: 'Rust-eze Medicated Bumper Ointment', short: 'Rust-eze', brand: 'rusteze' },
    livery: { pattern: 'mcqueen', c1: '#d6202b', c2: '#ffc20e', c3: '#ffffff', c4: '#15110f', numFill: '#ffffff', numStroke: '#15110f', roof: '#d6202b' },
    face: { iris: '#4a86d6', mouth: 'grin', brow: 0.25 },
    perf: { power: 1.00, grip: 1.04, mass: 0.97, drag: 0.97, downforce: 1.03 },
    ai: { skill: 0.93, aggr: 0.55, consistency: 0.9 },
    bio: 'Hotshot rookie. Custom stock car with Corvette C6 face and Viper-style tail lights. Rust-eze Medicated Bumper Ointment, #95.',
    confidence: { id: 'high', colors: 'high' },
  },
  {
    id: 'king', num: '43', name: 'Strip “The King” Weathers', short: 'The King', role: 'rival', archetype: 'king',
    sponsor: { name: 'Dinoco', short: 'Dinoco', brand: 'dinoco' },
    livery: { pattern: 'king', c1: '#2b8ad4', c2: '#e4202c', c3: '#ffffff', c4: '#0d2f57', numFill: '#e4202c', numStroke: '#ffffff', roof: '#2b8ad4' },
    face: { iris: '#6aa0c8', mouth: 'calm', brow: 0.0 },
    perf: { power: 1.02, grip: 1.00, mass: 1.04, drag: 1.03, downforce: 1.10 },
    ai: { skill: 0.92, aggr: 0.15, consistency: 0.97 },
    bio: 'Seven-time Piston Cup champion in his final race. 1970 Plymouth Superbird in Dinoco blue, #43.',
    confidence: { id: 'high', colors: 'high' },
  },
  {
    id: 'chick', num: '86', name: 'Chick Hicks', short: 'Chick Hicks', role: 'rival', archetype: 'chick',
    sponsor: { name: 'Hostile Takeover Bank', short: 'HTB', brand: 'htb' },
    livery: { pattern: 'chick', c1: '#36a84b', c2: '#0f5a2b', c3: '#ffe14a', c4: '#111111', numFill: '#ffffff', numStroke: '#111111', roof: '#36a84b' },
    face: { iris: '#2f6f57', mouth: 'smirk', brow: 0.7 },
    perf: { power: 1.03, grip: 0.98, mass: 1.03, drag: 1.02, downforce: 0.98 },
    ai: { skill: 0.88, aggr: 0.97, consistency: 0.7 },
    bio: 'Perennial runner-up who will do anything to win. 1980s Buick Regal / Grand National with a moustache grille, HTB #86.',
    confidence: { id: 'high', colors: 'high' },
  },

  // ───────────────────────────── the Piston Cup field (A–Z by number) ─────────────────────────────
  r('rusty', '4', 'Rusty Cornfuel', 'Tow Cap', 'towcap', 'gprix', { pattern: 'hband', c1: '#f28c28', c2: '#ffffff', c3: '#1f3a93', c4: '#1b1b1b' }, '#d8892a', { skill: 0.62, aggr: 0.35 }, 'medium', 'low'),
  r('junior', '8', 'Dale Earnhardt Jr.', 'Dale Earnhardt Inc.', 'dei', 'monte', { pattern: 'solid', c1: '#8b1a1f', c2: '#ffffff', c3: '#111111', c4: '#111111', numFill: '#ffffff', numStroke: '#111111' }, '#5a7ca8', { skill: 0.9, aggr: 0.5 }, 'high', 'high', 'Dark red with a big white 8 (a cameo by the real driver in the film).'),
  r('axler', '28', 'Aiken Axler', 'Nitroade', 'nitroade', 'monte', { pattern: 'diag', c1: '#ff7a00', c2: '#1565c0', c3: '#ffffff', c4: '#1b1b1b' }, '#4a86d6', { skill: 0.7, aggr: 0.45 }, 'high', 'low'),
  r('armstrong', '33', 'Chuck Armstrong', 'Mood Springs', 'moodsprings', 'gprix', { pattern: 'twostripe', c1: '#ffd600', c2: '#2e7d32', c3: '#ffffff', c4: '#1b1b1b' }, '#3a8f4a', { skill: 0.66, aggr: 0.3 }, 'high', 'low'),
  r('dagostino', '34', 'Dirkson D’Agostino', 'Trunk Fresh', 'trunkfresh', 'monte', { pattern: 'sidesweep', c1: '#2e9ad6', c2: '#ffffff', c3: '#1b7a3a', c4: '#12202c' }, '#6a5acd', { skill: 0.72, aggr: 0.4 }, 'high', 'low'),
  r('racingtire', '35', 'Kevin Racingtire', 'Shifty Drug', 'shiftydrug', 'taurus', { pattern: 'hband', c1: '#00897b', c2: '#ffffff', c3: '#d32f2f', c4: '#12202c' }, '#4a86d6', { skill: 0.64, aggr: 0.5 }, 'high', 'low'),
  r('carbureski', '36', 'Eugene Carbureski', 'Tank Coat', 'tankcoat', 'taurus', { pattern: 'fade', c1: '#f48fb1', c2: '#ffffff', c3: '#c2185b', c4: '#4a1030' }, '#a24b6e', { skill: 0.6, aggr: 0.3 }, 'high', 'low'),
  r('shields', '39', 'Ryan Shields', 'View Zeen', 'viewzeen', 'intrepid', { pattern: 'twostripe', c1: '#1976d2', c2: '#ffffff', c3: '#81d4fa', c4: '#0b2a4a' }, '#2fb2c8', { skill: 0.74, aggr: 0.4 }, 'high', 'low'),
  r('oaks', '51', 'Ruby “Easy” Oaks', 'Easy Idle', 'easyidle', 'taurus', { pattern: 'sidesweep', c1: '#7e57c2', c2: '#d1c4e9', c3: '#ffffff', c4: '#241a3a' }, '#7e57c2', { skill: 0.6, aggr: 0.2 }, 'high', 'low'),
  r('scruggs', '52', 'Claude Scruggs', 'Leak Less', 'leakless', 'gprix', { pattern: 'split', c1: '#283593', c2: '#ffffff', c3: '#ffeb3b', c4: '#111633' }, '#4a86d6', { skill: 0.78, aggr: 0.35 }, 'high', 'low'),
  r('blamer', '54', 'Johnny Blamer', 'Faux Wheel Drive', 'fauxwheel', 'intrepid', { pattern: 'checks', c1: '#212121', c2: '#ff6d00', c3: '#ffffff', c4: '#000000' }, '#d98a2b', { skill: 0.68, aggr: 0.6 }, 'high', 'low'),
  r('curber', '56', 'Brush Curber', 'Fiber Fuel', 'fiberfuel', 'monte', { pattern: 'chevron', c1: '#558b2f', c2: '#ef6c00', c3: '#ffffff', c4: '#18260f' }, '#8bc34a', { skill: 0.7, aggr: 0.5 }, 'high', 'low'),
  r('oilchanger', '58', 'Billy Oilchanger', 'Octane Gain', 'octanegain', 'taurus', { pattern: 'diag', c1: '#ff6f00', c2: '#0d47a1', c3: '#ffffff', c4: '#1b1b1b' }, '#4a86d6', { skill: 0.72, aggr: 0.45 }, 'high', 'low'),
  r('cleanair', '61', 'James Cleanair', 'Vitoline', 'vitoline', 'gprix', { pattern: 'hband', c1: '#0288d1', c2: '#fdd835', c3: '#ffffff', c4: '#0a2a42' }, '#2fb2c8', { skill: 0.66, aggr: 0.3 }, 'high', 'low'),
  r('revkins', '63', 'Lee Revkins', 'Transberry Juice', 'transberry', 'intrepid', { pattern: 'fade', c1: '#b71c1c', c2: '#6a1b9a', c3: '#ffffff', c4: '#2a0a0a' }, '#a24b6e', { skill: 0.63, aggr: 0.4 }, 'high', 'low'),
  r('rutherford', '64', 'Winford Bradford Rutherford', 'RPM', 'rpm', 'intrepid', { pattern: 'twostripe', c1: '#263238', c2: '#e53935', c3: '#ffffff', c4: '#0b0f12' }, '#c75a3a', { skill: 0.76, aggr: 0.5 }, 'high', 'low'),
  r('flywheel', '68', 'Manny Flywheel', 'N2O Cola', 'n2ocola', 'gprix', { pattern: 'chevron', c1: '#0d47a1', c2: '#d50000', c3: '#ffffff', c4: '#071a3a' }, '#4a86d6', { skill: 0.69, aggr: 0.55 }, 'high', 'low'),
  r('mulvihill', '70', 'Floyd Mulvihill', 'Gasprin', 'gasprin', 'monte', { pattern: 'sidesweep', c1: '#fafafa', c2: '#d50000', c3: '#2e7d32', c4: '#1b1b1b' }, '#3a8f4a', { skill: 0.67, aggr: 0.3 }, 'high', 'low'),
  r('motorkrass', '73', 'Misti Motorkrass', 'Rev-N-Go', 'revngo', 'intrepid', { pattern: 'hband', c1: '#fdd835', c2: '#d50000', c3: '#111111', c4: '#111111' }, '#d98a2b', { skill: 0.71, aggr: 0.5 }, 'high', 'low'),
  r('petrolski', '74', 'Slider Petrolski', 'Sidewall Shine', 'sidewallshine', 'taurus', { pattern: 'split', c1: '#212121', c2: '#ffc107', c3: '#c0c0c0', c4: '#000000' }, '#d98a2b', { skill: 0.65, aggr: 0.45 }, 'high', 'low'),
  r('rotor', '76', 'Crusty Rotor', 'Vinyl Toupee', 'vinyltoupee', 'taurus', { pattern: 'roofcap', c1: '#6d4c41', c2: '#d7ccc8', c3: '#ef6c00', c4: '#2a1a14' }, '#8b6b4a', { skill: 0.58, aggr: 0.3 }, 'high', 'medium', 'Brown with a pale vinyl “toupee” roof.'),
  r('inngas', '79', 'Haul Inngas', 'Retread', 'retread', 'gprix', { pattern: 'hband', c1: '#b39ddb', c2: '#e53935', c3: '#ffffff', c4: '#2a2040' }, '#7e57c2', { skill: 0.8, aggr: 0.4 }, 'high', 'medium', 'Light purple with red lining.'),
  r('vanderspin', '80', 'Sage VanDerSpin', 'Gask-its', 'gaskits', 'taurus', { pattern: 'twostripe', c1: '#1e88e5', c2: '#fdd835', c3: '#e53935', c4: '#0a2a4a', numFill: '#0d47a1', numStroke: '#ffffff' }, '#4a86d6', { skill: 0.66, aggr: 0.35 }, 'high', 'medium', 'Blue with yellow and red stripes.'),
  r('leadfoot', '82', 'Darren Leadfoot', 'Shiny Wax', 'shinywax', 'monte', { pattern: 'dots', c1: '#9ccc24', c2: '#ffeb3b', c3: '#ffffff', c4: '#1d2a08' }, '#3a8f4a', { skill: 0.7, aggr: 0.5 }, 'high', 'medium', 'Lime green with yellow circular accents.'),
  r('apex', '83', 'Davey Apex', 'Re-Volting', 'revolting', 'intrepid', { pattern: 'chevron', c1: '#212121', c2: '#c77d2e', c3: '#ffffff', c4: '#000000' }, '#c75a3a', { skill: 0.68, aggr: 0.45 }, 'low', 'low', 'Number inferred (sources disagreed: #83/#84).'),
  r('icar', '84', 'Mac iCar', 'Apple', 'apple', 'monte', { pattern: 'solid', c1: '#f2f2f4', c2: '#8e8e93', c3: '#c0c0c8', c4: '#3a3a3c', numFill: '#8e8e93', numStroke: '#f2f2f4' }, '#6a5acd', { skill: 0.7, aggr: 0.25 }, 'high', 'medium', 'White, grey 84. (Generic fruit emblem used instead of the real logo.)'),
  r('wipeout', '90', 'Ponchy Wipeout', 'Bumper Save', 'bumpersave', 'gprix', { pattern: 'diag', c1: '#c62828', c2: '#ffffff', c3: '#111111', c4: '#111111' }, '#d98a2b', { skill: 0.61, aggr: 0.65 }, 'high', 'low'),
  r('clutchburn', '92', 'Murray Clutchburn', 'Sputter Stop', 'sputterstop', 'intrepid', { pattern: 'sidesweep', c1: '#00695c', c2: '#fb8c00', c3: '#ffffff', c4: '#00201c' }, '#2fb2c8', { skill: 0.66, aggr: 0.4 }, 'high', 'medium', 'Dark teal green with orange decorations.'),
  r('gearson', '93', 'Ernie Gearson', 'Spare Mint', 'sparemint', 'taurus', { pattern: 'hband', c1: '#81d4fa', c2: '#43a047', c3: '#ffffff', c4: '#0d2a3a' }, '#3a8f4a', { skill: 0.62, aggr: 0.35 }, 'high', 'medium', 'Light blue with a green stripe.'),
  r('candyman', '101', 'Greg Candyman', 'Tach-O-Mint', 'tachomint', 'gprix', { pattern: 'twostripe', c1: '#4db6ac', c2: '#ffffff', c3: '#d32f2f', c4: '#0d2a27' }, '#4a86d6', { skill: 0.67, aggr: 0.4 }, 'high', 'low'),
  r('carlow', '117', 'Ralph Carlow', 'Lil’ Torquey Pistons', 'torquey', 'gprix', { pattern: 'chevron', c1: '#1565c0', c2: '#e53935', c3: '#ffffff', c4: '#0a2a4a' }, '#4a86d6', { skill: 0.64, aggr: 0.4 }, 'high', 'medium', 'Blue with red and white.'),
  r('shiftright', '121', 'Kevin Shiftright', 'Clutch Aid', 'clutchaid', 'monte', { pattern: 'diag', c1: '#1e88e5', c2: '#ffffff', c3: '#43a047', c4: '#0a2a4a' }, '#4a86d6', { skill: 0.7, aggr: 0.45 }, 'high', 'medium', 'Blue, white and green.'),
  r('marcus', '123', 'Todd “The Shockster” Marcus', 'No Stall', 'nostall', 'monte', { pattern: 'checks', c1: '#d84315', c2: '#ffffff', c3: '#ffd600', c4: '#2a0f08' }, '#c75a3a', { skill: 0.69, aggr: 0.55 }, 'high', 'low'),

  // ───────────────────────────── the legend ─────────────────────────────
  {
    id: 'doc', num: '51', name: 'Doc Hudson — The Fabulous Hudson Hornet', short: 'Doc Hudson', role: 'legend', archetype: 'doc',
    sponsor: { name: 'Twin-H-Power', short: 'Hudson Hornet', brand: 'hudson' },
    livery: { pattern: 'doc', c1: '#1b4f9c', c2: '#f6c915', c3: '#ffffff', c4: '#0c1d3a', numFill: '#f6c915', numStroke: '#0c1d3a', roof: '#1b4f9c' },
    face: { iris: '#3a6fa8', mouth: 'calm', brow: 0.2 },
    perf: { power: 0.93, grip: 1.04, mass: 1.10, drag: 1.06, downforce: 0.55 },
    ai: { skill: 0.9, aggr: 0.3, consistency: 0.95 },
    bio: 'Three-time Piston Cup champion (1951 Hudson Hornet, #51) and Lightning’s crew chief at LAIS. Unlockable legend car.',
    confidence: { id: 'high', colors: 'high' },
  },
];

function r(id, num, name, sponsorName, brand, archetype, livery, iris, ai, idConf, colConf, bio) {
  return {
    id, num, name, short: name.split(' ').slice(-1)[0], role: 'field', archetype,
    sponsor: { name: sponsorName, short: sponsorName, brand },
    livery: { numFill: '#ffffff', numStroke: '#111111', roof: livery.roof || livery.c1, ...livery },
    face: { iris, mouth: ['grin', 'smirk', 'calm', 'grin'][(+num) % 4], brow: ((+num * 37) % 100) / 100 * 0.6 },
    perf: { power: 1, grip: 1, mass: 1, drag: 1, downforce: 1 },
    ai: { consistency: 0.75, ...ai },
    bio: bio || `${sponsorName} #${num}.`,
    confidence: { id: idConf, colors: colConf },
  };
}

export const RACER_BY_ID = Object.fromEntries(RACERS.map((x) => [x.id, x]));
export const PISTON_CUP_FIELD = RACERS.filter((x) => x.role !== 'legend'); // the 36 who ran the film's race
export const getRacer = (id) => RACER_BY_ID[id];
export const SPONSOR_BRANDS = [...new Set(RACERS.map((x) => x.sponsor.brand))];
