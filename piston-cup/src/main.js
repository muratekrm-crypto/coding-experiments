import { Game } from './game/Game.js';

const root = document.getElementById('app') || (() => { const d = document.createElement('div'); d.id = 'app'; d.style.cssText = 'position:fixed;inset:0;overflow:hidden;background:#000'; document.body.appendChild(d); return d; })();
const game = new Game(root);
game.boot().catch((e) => {
  console.error(e);
  root.insertAdjacentHTML('beforeend', `<pre style="position:absolute;left:12px;top:12px;color:#ff8080;font:13px monospace;white-space:pre-wrap;z-index:99">Failed to start: ${String(e && e.stack || e)}</pre>`);
});
