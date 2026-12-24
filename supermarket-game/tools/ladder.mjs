/**
 * What an average player can buy in the first year, and when, if the takings are those of design.md 9:
 *
 *   node tools/ladder.mjs            the days of the average player, and when four others get the big things
 *   node tools/ladder.mjs --skill 0.7
 *
 * It is arithmetic on the plan in tools/lib/ladder.mjs, no simulation: tools/bots.mjs says what really happens.
 */
import { parseArgs } from 'node:util';
import { importGame } from './lib/sim.mjs';
import { longestWait, playYear, wares } from './lib/ladder.mjs';

const { values } = parseArgs({ options: { skill: { type: 'string', default: '1' } } });
const { economy, rooms } = await importGame('src/data/index.ts', 'src/data/economy.ts');
const list = wares(Object.fromEntries(rooms.all.map((room) => [room.id, room])), economy.weeklyRentCentsPerSquareMetre);

const { rows, spent, have } = playYear(list, { skill: Number(values.skill) });
for (const { day, takings, cash, rent, wages, inReach, bought } of rows) {
  const numbers = [String(day).padStart(2), `ƒ${takings.toFixed(0)}`.padStart(6), `ƒ${cash.toFixed(0)}`.padStart(6), `ƒ${rent.toFixed(0)}`.padStart(5), `ƒ${wages.toFixed(0)}`.padStart(5), String(inReach.length).padStart(3)];
  console.log(numbers.join('  '), ' ', bought.map(({ name, price, more }) => `${name} ƒ${price}${more ? ` + ${more.toFixed(0)}` : ''}`).join(', '));
}
console.log('day takings  cash   rent  wages  in reach   bought (fee + shelves)');
const total = list.reduce((sum, { price, more }) => sum + price + more, 0);
console.log(`\nBought for ƒ${spent.toFixed(0)} of ƒ${total.toFixed(0)}: ${have.size} of ${list.length} things. Longest without anything new: ${longestWait(rows)} days.\n`);

const skills = [0.55, 0.7, 0.85, 1, 1.3];
const years = skills.map((skill) => playYear(list, { skill }));
console.log(`${'big things, and when one has them at'.padEnd(38)}${skills.map((skill) => `${Math.round(skill * 100)} %`.padStart(7)).join('')}`);
for (const { id, name, day } of list.filter(({ isBig }) => isBig).toSorted((a, b) => a.day - b.day)) {
  console.log(`day ${String(day).padStart(2)}  ${name.padEnd(30)}${years.map((year) => String(year.have.get(id) ?? '-').padStart(7)).join('')}`);
}
console.log(`${'part of everything'.padEnd(38)}${years.map((year) => `${Math.round((100 * year.spent) / total)} %`.padStart(7)).join('')}`);
console.log(`${'longest without anything new, days'.padEnd(38)}${years.map((year) => String(longestWait(year.rows)).padStart(7)).join('')}`);
