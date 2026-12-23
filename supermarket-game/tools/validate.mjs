/** Checks all content of the game and prints every problem at once. Part of `npm run check`. */
import { importGame } from './lib/sim.mjs';

const { content, validate } = await importGame('src/data/content.ts', 'src/data/validate.ts');
const problems = validate(content);

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} ${problems.length === 1 ? 'problem' : 'problems'} in src/data`);
  process.exit(1);
}

const count = (table) => Object.keys(table).length;
const pieces = Object.values(content.furniture).reduce((sum, kinds) => sum + count(kinds), 0);
console.log(
  `Content is fine: ${count(content.products)} products, ${count(content.packages)} package shapes, ${pieces} pieces of furniture, ` +
    `${count(content.materials)} materials, ${count(content.rooms)} rooms.`,
);
