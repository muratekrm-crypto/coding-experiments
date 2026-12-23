import { pack, packCarton, slotSpace } from '../../shared/packing';
import type { Content } from '../content';
import { flag, nullOr, oneOf, optional, rows, steps, text, type Report } from '../rules';
import { STORAGE } from '../types';

/** Departments, groups, brands, lines and products, and whether the products fit what they are put into. */
export function checkGoods(content: Content, report: Report): void {
  const ids = (list: { id: string }[]) => list.map(({ id }) => id);
  const named = { name: text(28) };
  rows({ ...named, sign: text(14) })(content.departments, 'departments', report);
  rows(named)(content.groups, 'groups', report);
  rows(named)(content.brands, 'brands', report);
  rows({
    ...named,
    department: oneOf(ids(content.departments), 'department'),
    fee: steps(5, 0, 100_000),
    from: nullOr(steps(1, 1, 56)),
  })(content.lines, 'lines', report);
  rows({
    name: text(24),
    brand: oneOf(ids(content.brands), 'brand'),
    line: oneOf(ids(content.lines), 'supplier line'),
    group: oneOf(ids(content.groups), 'product group'),
    tier: oneOf(['basic', 'standard', 'fine']),
    package: oneOf(Object.keys(content.packages), 'package'),
    size: text(12),
    storage: oneOf(STORAGE.filter((type) => type !== 'carton'), 'storage'),
    carton: steps(1, 1, 60),
    cost: steps(1, 1, 100_000),
    price: steps(5, 5, 100_000),
    keeps: nullOr(steps(1, 1, 60)),
    loose: optional(flag),
  })(content.products, 'products', report);

  for (const { id } of content.lines) {
    if (!content.products.some((product) => product.line === id)) report(`lines.${id}`, 'has no products');
  }

  const pieces = Object.values(content.furniture).flatMap((kinds) => Object.values(kinds));
  const boards = (storage: string) => pieces.filter((piece) => piece.storage === storage).flatMap((piece) => piece.levels ?? []);
  for (const product of content.products) {
    const at = `products.${product.id}`;
    const margin = (product.price - product.cost) / product.price;
    if (margin < 0.2 || margin > 0.5) report(`${at}.cost`, `leaves a margin of ${Math.round(margin * 100)} %, but should leave 20 to 50 %`);

    const shape = content.packages[product.package];
    if (!shape) continue;
    const { w, d, h } = packCarton(shape, product.carton);
    const racks = boards('carton');
    if (!racks.some((level) => w <= level.w / (level.cartons ?? 1) && d <= level.d && h <= level.h)) {
      report(`${at}.carton`, `makes a carton of ${[w, d, h].map((side) => side.toFixed(2)).join(' × ')} m, too big for every rack`);
    }
    const shelves = boards(product.storage);
    const small = shelves.filter((level) => pack(slotSpace(level), shape).capacity === 0);
    if (small.length > 0) report(`${at}.package`, `does not fit into ${small.length} of ${shelves.length} levels with storage ${product.storage}`);
  }
}
