import { cssBase } from './css-base.js';
import { cssMenus } from './css-menus.js';
import { cssHud } from './css-hud.js';

let installed = false;
/** inject the stylesheet once per document */
export function installStyles() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const st = document.createElement('style');
  st.setAttribute('data-pc-ui', '');
  st.textContent = cssBase + cssMenus + cssHud;
  document.head.appendChild(st);
}
