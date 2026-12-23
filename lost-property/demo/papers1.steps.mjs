/**
 * Pictures and checks of the papers of the office and the first day. Results: shots/papers1/*.png, transcripts in shots/papers1/transcripts.txt.
 * ONLY=room.rules,c02.letter some of them · SCALE=2 twice as large · LAMP=high only one lamp
 */
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), only = process.env.ONLY?.split(','), scale = Number(process.env.SCALE ?? 1), lamps = process.env.LAMP?.split(',') ?? ['high', 'low'];
/** Curly or straight, italic or bold, over one line or two: the words count. */
const flat = t => t.replace(/[*_^>\u00ad]/g, '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
/** What the story bible (b) and the list of things (t) say, letter by letter, and the paper that has to say it. */
const QUOTES = {
  'letter.appointment': ['Dear Ninth, You are appointed to the Lost Property Office, Ferry Hill, from Monday 1 November, 8 a.m., on the recommendation of Miss W. Askew. Coal is included, when there is any.'],
  'letter.askew': ['The bell sticks. The lamp wants a firm hand. High for colours, low for scratches. Hear them out. Write down two things. One is an opinion. Then stamp it. The cat is entered as an umbrella. Kindly leave it so. Your plate is on order. Morrow 214 if you must. W. Askew'],
  'letter.envelope': ['Ninth. Lost Property.'],
  'c02.letter': ["Sunday. Dear Tom, I don't know if this is still the address. Your mother's chair is where it was. What I said at the church I should not have said. I have looked at it every way and I"],
  'room.rules': ['CORPORATION TRAMWAYS', 'LOST PROPERTY OFFICE, FERRY HILL', 'RULES', '1. An article goes back to the hand that lost it. If more than one hand has lost it, the first counts.', '2. Nothing is released or refused without two grounds.', '3. What you tell a claimant, the claimant knows.', '4. An owner, or the hand it was issued to, may surrender an article on Form 9. It is then ours.', '5. What has lain here ninety days may be given where the clerk sees need.', '6. On the second Friday of the month surrendered articles, and those unclaimed that the Registry lists, go across to the Eastern Depot by the last car. Forty pieces or more reserve the car. A reserved car carries no passengers.', '7. Every article is tagged. This knot:'],
  'room.ninth': [...['Tue 14 Sept | Hat pin, jet | Mrs Cobb | ditto | Wed 15 Sept | Harbour', "Sat 2 Oct | Umbrella handle, duck | Col. Avery | ditto | Mon 4 Oct | Second Steps", "Mon 18 Oct | Dog's collar, BOB | Bob | ditto | Tue 19 Oct | First Steps", 'Thu 28 Oct', '1 pr spectacles, steel, left arm mended with']],
  'room.top.card': ['1901. Not to go across. W.A.'],
  'courier.1030': ["FOUND, Line 2, Tuesday: lady's gold ring, engr. N. & I. 14.6.84. Teeth, 1 set. Umbrellas, var."],
  'find.case.card': ['LIONEL TARRANT', 'BUTTONS & TRIMMINGS', 'Terminus Hotel, room 9'],
  'find.case.ticket': ['LINE 9', 'RETURN 4d', 'OUT', 'BACK TO MORROW', 'FRI 12 NOV', 'Not valid unless punched', 'No. 0 4417'],
  'form9:pad': ['One article to an owner.', 'Goes across by the last car. Clerk accompanies, unless reserved.'],
  'room.sample': ['Col. J. Avery', 'Handle of umbrella', 'In the river, Second Steps', 'Monday 4 October, about noon', 'Duck. One eye only.'],
};
/** Spots the cases rely on: docs/things/day-1.md, last section. */
const NAMES = {
  'c02.letter': 'day dear end empty blot back fold', 'c02.mints': 'print inside', 'courier.1030': 'ring initials date teeth umbrellas fares lanterns', 'find.case.card': 'name trade address', 'find.case.ticket': 'line fare date out return valid number small',
  'room.rules': 'r1 r2 r3 r4 r5 r6 r7 knot', 'room.calendar': 'date month maker chart', 'room.fares': 'from single return', 'room.certificate': 'text date signature number', 'room.numbers': 'n214 n31', 'room.sample': 'name article where when marks frame1 frame2 stamp date strip', 'room.ninth': 'pin duck bob spectacles duck.found', 'letter.appointment': 'p1', 'letter.askew': 'p1',
};
export default async (page, shot) => {
  const bad = [], out = []; await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }); const ids = await page.evaluate(() => demo.ids), file = t => t.replace(/[:.]/g, '-');
  const snap = async f => { const b = await page.evaluate(() => { const c = document.querySelector('canvas'); return { width: c.width, height: c.height }; }); await page.setViewportSize({ width: Math.max(200, b.width), height: Math.max(200, b.height) }); await shot(`shots/papers1/${f}.png`, { fullPage: false }); };
  for (const id of ids) {
    if (only && !only.includes(id)) continue; const sides = await page.evaluate(id => demo.sides(id), id);
    for (const [n, name] of sides.entries()) {
      const r = await page.evaluate(([i, s, sc]) => demo.show(i, s, 1, sc), [id, n, scale]), f = file(id) + (n ? `-${name.replace(' ', '')}` : '') + (scale === 1 ? '' : `-x${scale}`);
      for (const b of await page.evaluate(() => demo.plateHits())) bad.push(`${f}: ${b} not in the map of the plate`);
      for (const l of lamps) { await page.evaluate(l => demo.lamp(l), l); await snap(`${f}-${l}`); } void r;
    }
    const t = await page.evaluate(id => demo.tests(id), id); bad.push(...t.fails.map(x => `${id} ${x}`)); console.log(`${id}: ${t.hits} regions hit, ${t.fails.length} faults`);
    out.push(`═══ ${id} ═══\n${await page.evaluate(id => demo.script(id), id)}\n`);
    const script = flat(t.script), said = id === 'find.case.ticket' ? script : script, books = flat(['docs/story-bible.md', 'docs/things/day-1.md', 'docs/engine/first-morning.md'].map(p => fs.readFileSync(path.join(root, p), 'utf8')).join(' ')).replace(/ > /g, ' ');
    for (const q of QUOTES[id] ?? []) { if (!books.includes(flat(q).replace(/\. /g, '. ')) && !/form9|envelope/.test(id)) { const parts = flat(q).split(/ \| /); if (parts.some(p => !books.includes(p))) bad.push(`${id}: not in the books: ${q}`); } if (!said.includes(flat(q))) bad.push(`${id}: paper does not say: ${q}`); }
    const all = await page.evaluate(id => demo.regionsOf(id), id); for (const n of NAMES[id]?.split(' ') ?? []) { if (!all.includes(n)) bad.push(`${id}: no region ${n}`); }
  }
  for (const [id, names] of Object.entries(NAMES)) for (const n of names.split(' ')) if (!await page.evaluate(([id, n]) => demo.spot(id, n), [id, n])) bad.push(`${id}: no string for ${n}`);
  if (!only) fs.writeFileSync(path.join(root, 'shots/papers1/transcripts.txt'), out.join('\n'));
  if (bad.length) { console.log('FAILED\n  ' + bad.join('\n  ')); throw new Error(`${bad.length} faults`); } console.log('all checks passed');
};
