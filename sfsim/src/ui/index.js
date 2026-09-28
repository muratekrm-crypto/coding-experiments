// UI module (agent H). create() returns the UI system: { loading, showMainMenu(defaults), toast(text), openPause(),
// resume(), openSheet('settings'|'controls'|'credits'|'newflight'), ... } - see docs/agents/H.md.
import { UI } from './ui.js';

export async function create(engine, { onProgress } = {}) {
  let ui = null;
  try { ui = new UI(engine); } catch (err) { console.error('[ui] init failed', err); return null; }
  onProgress?.(1);
  return ui;
}
