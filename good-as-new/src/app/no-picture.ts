/**
 * The sheet for a computer that can't draw the shop, or has just stopped doing it. Plain HTML in the
 * letters of the game, because everything else needs what is missing here.
 */
import { NO_PICTURE } from '../content/ui.ts';
import { loadFonts } from '../ui/look/fonts.ts';

export type Missing = keyof typeof NO_PICTURE;

const SHEET = `position:fixed;inset:0;display:grid;place-items:center;overflow:auto;pointer-events:auto;cursor:default;z-index:20;
background:#1c2f3b repeating-linear-gradient(#0000 0 26px,#0f1a21 27px 28px,#ffffff0a 29px 31px);color:#24303f`;
const PAPER = `box-sizing:border-box;width:min(560px,92vw);margin:4vh 0;padding:34px 38px 30px;background:#e9dfc6;rotate:-.6deg;box-shadow:0 14px 34px #0009,0 1px 2px #0006;
font:500 19px/1.42 "Print",Georgia,serif`;

/** Shows it. The function takes it away again. */
export function noPicture(root: HTMLElement, missing: Missing, again?: () => void): () => void {
  void loadFonts();
  const { title, text, helps } = NO_PICTURE[missing];
  const make = (tag: string, style: string, ...children: (string | Node)[]): HTMLElement => {
    const element = document.createElement(tag);
    element.style.cssText = style;
    element.append(...children);
    return element;
  };
  const list = make('ul', 'margin:14px 0 0;padding:0 0 0 22px', ...helps.map((line) => make('li', 'margin:0 0 7px;padding-left:4px', line)));
  const paper = make('div', PAPER,
    make('h1', 'margin:0 0 14px;font:400 40px/1.05 "Shutter Sign",Impact,sans-serif;color:#a3301f;letter-spacing:.01em', title),
    make('p', 'margin:0', text), list);
  if (again !== undefined) {
    const button = make('button', 'margin:20px 0 0;padding:7px 18px 9px;border:2px solid #24303f;border-radius:3px;background:none;color:inherit;font:400 27px/1.1 "Marker",cursive;cursor:pointer', NO_PICTURE.lost.again);
    button.addEventListener('click', again);
    paper.append(button);
  }
  const sheet = make('div', SHEET, paper);
  sheet.setAttribute('role', 'alert');
  root.append(sheet);
  return () => sheet.remove();
}
