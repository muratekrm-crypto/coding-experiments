/** The rubber stamp of the shop. It has lost a bit of its rim and never takes on the right side. */
import { caps } from '../desk.ts';
import { SVG } from '../look/strokes.ts';

export function stamp(lines: readonly string[]): HTMLElement {
  const element = document.createElement('div');
  element.className = 'stamp';
  element.setAttribute('aria-hidden', 'true');
  const [name = '', street = '', town = ''] = lines;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 200 116');
  svg.innerHTML = `
    <g fill="none" stroke="currentColor">
      <path d="M12 9 188 7q5 0 5 6l1 88q0 6-6 6L13 109q-6 0-6-6L6 16q0-7 6-7Z" stroke-width="4.5"/>
      <path d="M18 17 182 15l1 83-165 2Z" stroke-width="1.6"/>
      <path d="M30 72 171 70" stroke-width="1.4"/>
    </g>
    <g fill="currentColor" text-anchor="middle">
      <text x="100" y="59" font-family="Shutter Sign" font-size="39" textLength="150" lengthAdjust="spacingAndGlyphs"></text>
      <text x="100" y="33" font-family="Print" font-weight="800" font-size="13" letter-spacing="2.4"></text>
      <text x="100" y="90" font-family="Print" font-weight="800" font-size="16" letter-spacing="3"></text>
    </g>`;
  const [big, above, below] = svg.querySelectorAll('text');
  big!.textContent = caps(name);
  above!.textContent = street;
  below!.textContent = caps(town);
  element.append(svg);
  return element;
}
