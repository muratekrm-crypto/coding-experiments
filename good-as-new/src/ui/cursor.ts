/**
 * The cursor over paper: a carpenter's pencil, sharpened with a knife. While the mouse is locked the
 * interface draws it; otherwise the browser does, with the same picture.
 */
import { hex, mix } from './look/colours.ts';

/** The tip of the lead is at 2, 2. */
function picture(): string {
  const wood = hex('pine');
  const paint = hex('red');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34">
<g stroke="${hex('soot')}" stroke-width="1" stroke-linejoin="round">
<path d="M2 2 9.600 5.200 5.200 9.600Z" fill="${wood}"/>
<path d="M9.600 5.200 12.200 6.400 30.400 24.600 24.600 30.400 6.400 12.200 5.200 9.600 7 9 7.800 7.200Z" fill="${paint}"/>
<path d="M27.200 21.400 31.200 25.400Q32 29 28.600 31.600L21.400 27.200Z" fill="${mix(wood, hex('walnut'), 0.25)}"/>
</g>
<path d="M2 2 5 3.300 3.300 5Z" fill="${hex('black')}"/>
<path d="M10.600 8.400 26 23.800" stroke="${mix(paint, hex('white'), 0.45)}" stroke-width="1.300" fill="none"/>
<path d="M8.300 10.700 23.400 25.800" stroke="${mix(paint, hex('soot'), 0.4)}" stroke-width="1.300" fill="none"/>
</svg>`;
}

/** For `cursor:` in the style sheet. */
export const cursorAddress = (): string => `url("data:image/svg+xml,${encodeURIComponent(picture())}") 2 2, auto`;

export class Cursor {
  readonly element = document.createElement('div');

  constructor(layer: HTMLElement) {
    this.element.className = 'pencil-cursor';
    this.element.setAttribute('aria-hidden', 'true');
    this.element.innerHTML = picture();
    this.element.hidden = true;
    layer.append(this.element);
  }

  show(at: { x: number; y: number } | null): void {
    this.element.hidden = at === null;
    if (at !== null) this.element.style.transform = `translate(${at.x - 2}px, ${at.y - 2}px)`;
  }
}
