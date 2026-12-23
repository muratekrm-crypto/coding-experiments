/** Checks all content and reports every problem at once. Runs in `npm run content` and in the tests. */
import { checkFurniture } from './checks/furniture';
import { checkGoods } from './checks/goods';
import { checkHouse } from './checks/house';
import { checkLook } from './checks/look';
import { checkStarts } from './checks/starts';
import { checkStreet } from './checks/street';
import type { Content } from './content';
import type { Report } from './rules';

/** One line per kind of content. Each may use what those above it have checked. */
const CHECKS: ((content: Content, report: Report) => void)[] = [
  checkLook,
  checkHouse,
  checkStreet,
  checkFurniture,
  checkGoods,
  checkStarts,
];

/** One line of text per problem, starting with its place: "products.vob_garden_peas.price is 82, …". */
export function validate(content: Content): string[] {
  const problems: string[] = [];
  for (const check of CHECKS) {
    try {
      check(content, (at, problem) => problems.push(`${at} ${problem}`));
    } catch (error) {
      // Data of the wrong type, reported above, can trip whoever works with it. That is no news.
      if (problems.length === 0) throw error;
    }
  }
  return problems;
}
