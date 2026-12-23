import type { Content } from '../content';
import { keyed, list, number, object, oneOf, optional, flag, rows, steps, text, type Report } from '../rules';

/** Inks, materials, package shapes and surfaces. */
export function checkLook(content: Content, report: Report): void {
  const ink = oneOf(Object.keys(content.palette), 'ink');
  const share = number(0, 1);

  for (const [name, colour] of Object.entries(content.palette)) {
    if (!/^#[0-9A-F]{6}$/.test(colour)) report(`palette.${name}`, `is "${colour}", but should look like #RRGGBB`);
  }
  if (Object.keys(content.palette).length !== 34) report('palette', 'should have the 34 inks of style.md 1.3, no more and no less');

  list(text(20), 1)(content.grains, 'grains', report);
  keyed(
    object({
      number: steps(1, 1, 255), ink, roughness: share, metal: share, coat: share,
      grain: oneOf(content.grains, 'grain'), grainSize: number(0.05, 4), grainStrength: share,
      grainReach: optional(number(1, 200)), second: optional(ink), glow: optional(number(0, 8)), opacity: optional(share), sheen: optional(share),
    }),
  )(content.materials, 'materials', report);
  const numbers = new Map<number, string>();
  for (const [name, { number: n }] of Object.entries(content.materials)) {
    if (numbers.has(n)) report(`materials.${name}`, `has the same number as ${numbers.get(n)}`);
    numbers.set(n, name);
  }

  const size = number(0.02, 0.4);
  keyed(
    object({
      name: text(24), w: size, h: size, d: size, round: flag, stack: steps(1, 1, 8),
      lean: optional(number(1, 20)), apart: optional(number(0.001, 0.1)), shoulder: optional(size),
      label: object({ map: oneOf(['wrap', 'panels', 'face']), around: number(0.03, 1), from: number(0, 0.4), to: number(0.02, 0.4) }),
    }),
  )(content.packages, 'packages', report);
  for (const [name, { w, h, d, round, stack, lean, shoulder = h, label }] of Object.entries(content.packages)) {
    const at = `packages.${name}`;
    const { map, around } = label;
    const room = map === 'face' ? w : map === 'panels' ? w + d : round ? Math.PI * w : 2 * (w + d);
    if (label.from >= label.to || label.to > h) report(`${at}.label`, 'does not lie between the bottom and the top of the package');
    if (around > room + 0.001) report(`${at}.label.around`, `is ${around}, but a label of this kind has only ${room.toFixed(3)} there`);
    if (map === 'panels' && (round || around < room - 0.001)) report(`${at}.label`, 'covers panels, so it needs corners and a width of w + d');
    if (lean && stack > 1) report(at, 'leans and can therefore not be stacked');
    if (round && w !== d) report(at, 'is round, but not as deep as it is wide');
    if (shoulder > h) report(`${at}.shoulder`, 'lies above the top of the package');
  }

  const surface = { name: text(30), material: oneOf(Object.keys(content.materials), 'material'), ink };
  const tint = optional(object({ ink, share }));
  rows({ ...surface, second: optional(ink) })(content.floors, 'floors', report);
  rows({ ...surface, tint, low: optional(ink), lowTint: tint })(content.finishes, 'finishes', report);
  rows(surface)(content.fronts, 'fronts', report);
}
