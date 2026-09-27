// UI stylesheet (injected once). Dark glass panels, International Orange accents, system fonts only.
// Everything is scoped under #ui-root. Layout of the canvas HUD pieces is computed in JS (hud/index.js);
// this file styles the DOM screens, controls, toasts, warnings, touch controls.

export const CSS = /* css */ `
#ui-root {
  --orange: #C0362C;
  --orange-hi: #E0493C;
  --orange-glow: rgba(192, 54, 44, 0.45);
  --orange-soft: rgba(192, 54, 44, 0.16);
  --glass: rgba(12, 16, 23, 0.66);
  --glass-strong: rgba(9, 12, 18, 0.88);
  --glass-hud: rgba(8, 11, 16, 0.52);
  --line: rgba(255, 255, 255, 0.09);
  --line-2: rgba(255, 255, 255, 0.16);
  --text: #eef2f7;
  --text-2: rgba(238, 242, 247, 0.72);
  --text-3: rgba(238, 242, 247, 0.48);
  --green: #3ee08b;
  --amber: #ffb547;
  --red: #ff5046;
  --cyan: #5fd3ff;
  --magenta: #e56bff;
  --gold: #ffc940;
  --radius: 16px;
  --font: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', 'Noto Sans', 'Liberation Sans', Arial, sans-serif;
  --mono: ui-monospace, 'SF Mono', 'Cascadia Mono', 'Roboto Mono', Menlo, Consolas, 'DejaVu Sans Mono', monospace;
  --blur: blur(18px) saturate(1.35);
  --blur-hud: blur(10px) saturate(1.2);
  font-family: var(--font);
  font-size: 14px;
  line-height: 1.35;
  color: var(--text);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
  z-index: 10;
}
#ui-root.no-blur { --blur: none; --blur-hud: none; --glass: rgba(12, 16, 23, 0.9); --glass-hud: rgba(8, 11, 16, 0.78); }
:where(#ui-root) *, :where(#ui-root) *::before, :where(#ui-root) *::after { box-sizing: border-box; }
:where(#ui-root) button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; }
:where(#ui-root) button:disabled { cursor: default; opacity: 0.45; }
:where(#ui-root) :focus { outline: none; }
#ui-root :focus-visible { outline: 2px solid #ff8a6c; outline-offset: 2px; }
:where(#ui-root) svg { display: block; }
.sf-layer { position: absolute; inset: 0; pointer-events: none; }
.sf-hidden { display: none !important; }
.sf-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

/* ---------- shared bits ---------- */
.sf-panel {
  background: var(--glass);
  -webkit-backdrop-filter: var(--blur);
  backdrop-filter: var(--blur);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.05);
}
.sf-eyebrow {
  font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--text-3);
  margin: 0 0 10px; display: flex; align-items: center; gap: 8px;
}
.sf-eyebrow::after { content: ''; flex: 1; height: 1px; background: var(--line); }
.sf-kbd {
  display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 22px; padding: 0 6px;
  border-radius: 6px; background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(255, 255, 255, 0.16);
  border-bottom-width: 2px; font: 700 11.5px/1 var(--font); color: #fff; white-space: nowrap; letter-spacing: 0;
}
.sf-chip {
  display: inline-flex; align-items: center; gap: 4px; padding: 3px 7px; border-radius: 6px;
  background: rgba(255, 255, 255, 0.07); color: var(--text-2); font-size: 11px; font-weight: 600;
  font-variant-numeric: tabular-nums; white-space: nowrap;
}
.sf-chip b { color: var(--text); font-weight: 700; }
.sf-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 10px; padding: 12px 18px; border-radius: 12px; white-space: nowrap;
  background: rgba(255, 255, 255, 0.08); border: 1px solid var(--line-2); font-weight: 650;
  transition: background 0.15s, transform 0.15s, border-color 0.15s; text-align: left;
}
.sf-btn:hover { background: rgba(255, 255, 255, 0.14); }
.sf-btn svg { width: 18px; height: 18px; flex: none; }
.sf-btn > span { white-space: nowrap; }
.sf-btn:active { transform: translateY(1px); }
.sf-btn.primary {
  background: linear-gradient(180deg, #d8463b, #b52f26); border-color: rgba(255, 255, 255, 0.18);
  box-shadow: 0 10px 28px var(--orange-glow), inset 0 1px 0 rgba(255, 255, 255, 0.22);
}
.sf-btn.primary:hover { filter: brightness(1.08); }
.sf-btn .sf-kbd { background: rgba(0, 0, 0, 0.22); border-color: rgba(255, 255, 255, 0.2); }
.sf-btn.wide { width: 100%; justify-content: space-between; }
.sf-diff { font-size: 11px; font-weight: 700; letter-spacing: 0.06em; }
.sf-diff.easy { color: var(--green); } .sf-diff.medium { color: var(--amber); } .sf-diff.hard { color: #ff7b6e; }

/* ---------- form controls ---------- */
.sf-field { margin: 0 0 13px; }
.sf-field:last-child { margin-bottom: 0; }
.sf-field-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin-bottom: 6px; }
.sf-field-label { font-size: 13px; font-weight: 650; }
.sf-field-value { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sf-field-value span { color: var(--text-2); font-weight: 550; margin-left: 6px; }
.sf-field-hint { font-size: 11.5px; color: var(--text-3); margin-top: 2px; }
.sf-range-wrap { position: relative; padding-bottom: 2px; }
.sf-range {
  -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 26px; margin: 0; background: transparent;
  cursor: pointer; --p: 50%; touch-action: pan-y;
}
.sf-range::-webkit-slider-runnable-track {
  height: 6px; border-radius: 3px;
  background: var(--track, linear-gradient(90deg, var(--orange) 0 var(--p), rgba(255, 255, 255, 0.15) var(--p) 100%));
}
.sf-range::-moz-range-track {
  height: 6px; border-radius: 3px;
  background: var(--track, linear-gradient(90deg, var(--orange) 0 var(--p), rgba(255, 255, 255, 0.15) var(--p) 100%));
}
.sf-range::-webkit-slider-thumb {
  -webkit-appearance: none; appearance: none; width: 18px; height: 18px; margin-top: -6px; border-radius: 50%; background: #fff;
  border: 0; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.55), 0 0 0 4px rgba(192, 54, 44, 0.32); transition: box-shadow 0.15s;
}
.sf-range::-moz-range-thumb {
  width: 18px; height: 18px; border-radius: 50%; background: #fff; border: 0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.55), 0 0 0 4px rgba(192, 54, 44, 0.32);
}
.sf-range:hover::-webkit-slider-thumb { box-shadow: 0 2px 8px rgba(0, 0, 0, 0.55), 0 0 0 6px rgba(192, 54, 44, 0.4); }
.sf-range:focus-visible { outline: none; }
.sf-range:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 3px #10141b, 0 0 0 6px #ff8a6c; }
.sf-range:focus-visible::-moz-range-thumb { box-shadow: 0 0 0 3px #10141b, 0 0 0 6px #ff8a6c; }
.sf-range.sky { --track: var(--sky); }
.sf-marks { position: relative; height: 16px; margin-top: 1px; font-size: 10.5px; color: var(--text-3); font-weight: 600; }
.sf-mark { position: absolute; top: 0; transform: translateX(-50%); display: flex; align-items: center; gap: 3px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.sf-mark::before { content: ''; position: absolute; left: 50%; top: -12px; width: 2px; height: 8px; margin-left: -1px; border-radius: 1px; background: rgba(255, 255, 255, 0.55); }
.sf-mark svg { width: 14px; height: 14px; color: var(--amber); }
.sf-seg { display: flex; padding: 3px; gap: 2px; border-radius: 11px; background: rgba(255, 255, 255, 0.065); border: 1px solid var(--line); }
.sf-seg button {
  flex: 1 1 0; min-width: 0; padding: 7px 8px; border-radius: 8px; font-size: 12.5px; font-weight: 650; color: var(--text-2);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: background 0.15s, color 0.15s;
}
.sf-seg button:hover { color: var(--text); background: rgba(255, 255, 255, 0.06); }
.sf-seg button[aria-checked='true'] { background: rgba(255, 255, 255, 0.94); color: #0f141b; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3); }
.sf-toggle { display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 14px; padding: 9px 0; text-align: left; }
.sf-toggle + .sf-toggle { border-top: 1px solid var(--line); }
.sf-toggle-text { display: grid; gap: 1px; min-width: 0; }
.sf-toggle-title { font-size: 13px; font-weight: 650; }
.sf-toggle-desc { font-size: 11.5px; color: var(--text-3); }
.sf-switch { position: relative; flex: none; width: 40px; height: 24px; border-radius: 12px; background: rgba(255, 255, 255, 0.17); transition: background 0.18s; }
.sf-switch::after {
  content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45); transition: transform 0.18s;
}
.sf-toggle[aria-checked='true'] .sf-switch { background: var(--orange); }
.sf-toggle[aria-checked='true'] .sf-switch::after { transform: translateX(16px); }

/* ---------- start menu ---------- */
.sf-menu {
  position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; pointer-events: auto; overscroll-behavior: contain;
  background:
    radial-gradient(120% 90% at 0% 0%, rgba(192, 54, 44, 0.13), transparent 55%),
    linear-gradient(90deg, rgba(5, 8, 12, 0.9) 0%, rgba(5, 8, 12, 0.74) 52%, rgba(5, 8, 12, 0.42) 100%);
  animation: sfFade 0.35s ease-out;
  z-index: 15;
}
.sf-menu-inner {
  display: grid; grid-template-columns: minmax(0, 1fr) 340px; grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 18px 22px; max-width: 1280px; height: 100%; min-height: 600px; margin: 0 auto;
  padding: max(22px, env(safe-area-inset-top)) max(28px, env(safe-area-inset-right)) 24px max(28px, env(safe-area-inset-left));
}
.sf-head { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.sf-brand { display: flex; align-items: center; gap: 14px; min-width: 0; }
.sf-mark-logo {
  flex: none; width: 46px; height: 46px; border-radius: 13px; display: grid; place-items: center;
  background: linear-gradient(160deg, #de4a3e, #a92a21); box-shadow: 0 10px 26px var(--orange-glow), inset 0 1px 0 rgba(255, 255, 255, 0.28);
}
.sf-mark-logo svg { width: 30px; height: 30px; }
.sf-title { margin: 0; font-size: 28px; line-height: 1; font-weight: 850; letter-spacing: 0.13em; white-space: nowrap; }
.sf-title span { color: #ff5a4c; }
.sf-subtitle { margin: 6px 0 0; font-size: 13px; color: var(--text-2); letter-spacing: 0.02em; }
.sf-head-tools { display: flex; gap: 10px; align-items: center; }
.sf-head-tools .sf-seg { width: 132px; }
.sf-iconbtn {
  width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center; background: rgba(255, 255, 255, 0.07);
  border: 1px solid var(--line); transition: background 0.15s;
}
.sf-iconbtn:hover { background: rgba(255, 255, 255, 0.14); }
.sf-iconbtn svg { width: 18px; height: 18px; }
.sf-main { display: flex; flex-direction: column; min-height: 0; padding: 0; overflow: hidden; }
.sf-tabs { display: flex; gap: 4px; padding: 14px 16px 0; border-bottom: 1px solid var(--line); }
.sf-tab {
  position: relative; display: flex; align-items: center; gap: 8px; padding: 10px 14px 13px; font-weight: 650; font-size: 14px;
  color: var(--text-2); border-radius: 10px 10px 0 0; transition: color 0.15s, background 0.15s;
}
.sf-tab svg { width: 17px; height: 17px; opacity: 0.85; }
.sf-tab:hover { color: var(--text); background: rgba(255, 255, 255, 0.04); }
.sf-tab[aria-selected='true'] { color: #fff; }
.sf-tab[aria-selected='true']::after { content: ''; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 3px; border-radius: 3px 3px 0 0; background: var(--orange); }
.sf-tab .sf-badge { font-size: 10.5px; padding: 1px 6px; border-radius: 6px; background: var(--orange); color: #fff; font-weight: 700; }
.sf-tabpanel { padding: 18px 18px 20px; overflow-y: auto; min-height: 0; flex: 1; }
.sf-section + .sf-section { margin-top: 22px; }

.sf-ac-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.sf-card {
  position: relative; display: flex; flex-direction: column; text-align: left; padding: 12px 14px 14px; border-radius: 14px;
  background: rgba(255, 255, 255, 0.035); border: 1px solid var(--line);
  transition: background 0.18s, border-color 0.18s, box-shadow 0.18s, transform 0.18s;
}
.sf-card:hover { background: rgba(255, 255, 255, 0.07); border-color: var(--line-2); transform: translateY(-1px); }
.sf-card[aria-checked='true'] {
  background: linear-gradient(180deg, rgba(192, 54, 44, 0.2), rgba(192, 54, 44, 0.05));
  border-color: rgba(224, 73, 60, 0.9); box-shadow: 0 14px 34px rgba(192, 54, 44, 0.2), inset 0 0 0 1px rgba(224, 73, 60, 0.5);
}
.sf-check {
  position: absolute; top: 10px; right: 10px; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center;
  background: var(--orange); box-shadow: 0 4px 10px var(--orange-glow); opacity: 0; transform: scale(0.6); transition: 0.18s;
}
.sf-check svg { width: 12px; height: 12px; }
[aria-checked='true'] > .sf-check { opacity: 1; transform: none; }
.sf-ac-art { height: 96px; margin: 0 -4px 8px; display: grid; place-items: center; }
.sf-ac-art svg { width: 100%; height: 100%; }
.sf-ac-name { font-size: 15px; font-weight: 750; display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.sf-ac-desc { margin-top: 5px; font-size: 12.5px; line-height: 1.42; color: var(--text-2); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.sf-ac-stats { display: flex; flex-wrap: wrap; gap: 5px; margin-top: auto; padding-top: 10px; }

.sf-spawns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.sf-spawn {
  display: flex; align-items: center; gap: 12px; padding: 9px 12px 9px 10px; border-radius: 12px; text-align: left; min-width: 0;
  background: rgba(255, 255, 255, 0.03); border: 1px solid transparent; transition: background 0.15s, border-color 0.15s;
}
.sf-spawn:hover { background: rgba(255, 255, 255, 0.07); }
.sf-spawn[aria-checked='true'] { background: rgba(192, 54, 44, 0.14); border-color: rgba(224, 73, 60, 0.85); }
.sf-spawn-ico { flex: none; width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: rgba(255, 255, 255, 0.07); transition: background 0.15s; }
.sf-spawn-ico svg { width: 20px; height: 20px; }
.sf-spawn[aria-checked='true'] .sf-spawn-ico { background: var(--orange); }
.sf-spawn-text { min-width: 0; display: grid; gap: 1px; }
.sf-spawn-name { font-size: 13.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sf-spawn-desc { font-size: 12px; color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sf-spawn-kind { font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-3); }

.sf-intro { margin: 0 0 14px; font-size: 13px; color: var(--text-2); }
.sf-missions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.sf-mission { flex-direction: row; gap: 14px; align-items: flex-start; padding: 12px; }
.sf-mission-art { flex: none; width: 64px; height: 64px; border-radius: 12px; overflow: hidden; background: #16202c; }
.sf-mission-art svg { width: 100%; height: 100%; }
.sf-mission-body { min-width: 0; flex: 1; display: grid; gap: 3px; }
.sf-mission-name { font-size: 14px; font-weight: 750; padding-right: 22px; }
.sf-mission-desc { font-size: 12px; line-height: 1.4; color: var(--text-2); }
.sf-mission-meta { display: flex; align-items: center; gap: 10px; margin-top: 4px; font-size: 11.5px; color: var(--text-3); flex-wrap: wrap; }
.sf-stars { display: inline-flex; gap: 2px; }
.sf-stars svg { width: 14px; height: 14px; }
.sf-best { font-variant-numeric: tabular-nums; color: var(--text-2); font-weight: 600; }

.sf-settings-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 22px; }
.sf-settings-col { min-width: 0; }

.sf-side { display: flex; flex-direction: column; gap: 14px; min-height: 0; }
.sf-cond { padding: 14px 18px 16px; }
.sf-hintcard { padding: 12px 16px 13px; border-left: 3px solid var(--orange); }
.sf-hint-title { font-size: 13px; font-weight: 750; margin: 0 0 8px; display: flex; align-items: center; gap: 8px; }
.sf-hint-title svg { width: 16px; height: 16px; color: var(--orange-hi); }
.sf-hint-steps { display: grid; gap: 5px; font-size: 12.5px; color: var(--text-2); margin: 0; padding: 0; list-style: none; }
.sf-hint-steps li { display: flex; align-items: center; gap: 8px; }
.sf-hint-steps .sf-kbd { flex: none; }
.sf-flywrap { margin-top: auto; display: grid; gap: 8px; }
.sf-fly {
  width: 100%; display: flex; align-items: center; justify-content: center; gap: 14px; padding: 17px 20px; border-radius: 15px;
  font-size: 18px; font-weight: 850; letter-spacing: 0.12em; color: #fff;
  background: linear-gradient(180deg, #db4a3e 0%, #b8302a 100%);
  box-shadow: 0 14px 36px var(--orange-glow), inset 0 1px 0 rgba(255, 255, 255, 0.28), inset 0 -2px 0 rgba(0, 0, 0, 0.18);
  transition: transform 0.15s, filter 0.15s, box-shadow 0.15s;
}
.sf-fly:hover { filter: brightness(1.08); transform: translateY(-1px); box-shadow: 0 18px 44px rgba(192, 54, 44, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.28); }
.sf-fly:active { transform: translateY(1px); }
.sf-fly svg { width: 22px; height: 22px; }
.sf-fly .sf-kbd { background: rgba(0, 0, 0, 0.22); border-color: rgba(255, 255, 255, 0.22); letter-spacing: 0.02em; }
.sf-credits { grid-column: 1 / -1; margin-top: -6px; pointer-events: none; font-size: 10.5px; line-height: 1.4; color: rgba(238, 242, 247, 0.38); text-align: center; }
.sf-credits span { font-weight: 700; color: rgba(238, 242, 247, 0.5); }
.sf-flynote { text-align: center; font-size: 12px; color: var(--text-3); min-height: 16px; }
.sf-summary { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.sf-summary .sf-chip { padding: 5px 9px; font-size: 11.5px; background: rgba(255, 255, 255, 0.06); border: 1px solid var(--line); }
.sf-summary .sf-chip svg { width: 13px; height: 13px; opacity: 0.8; }

/* ---------- overlays (pause, help, crash, results) ---------- */
.sf-overlay {
  position: absolute; inset: 0; display: grid; place-items: center; pointer-events: auto; overflow-y: auto;
  padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
  background: radial-gradient(ellipse at center, rgba(5, 7, 11, 0.45), rgba(5, 7, 11, 0.8));
  animation: sfFade 0.25s ease-out;
  z-index: 20;
}
.sf-dialog { width: min(760px, 100%); padding: 24px; animation: sfPop 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.15); }
.sf-dialog-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
.sf-dialog-title { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: 0.04em; }
.sf-dialog-sub { margin: 4px 0 0; font-size: 13px; color: var(--text-2); }
.sf-pause { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 22px; width: min(860px, 100%); }
.sf-pause-actions { display: grid; gap: 8px; align-content: start; }
.sf-pause-actions .sf-btn { justify-content: space-between; }
.sf-pause-mission { padding: 10px 12px; border-radius: 12px; background: var(--orange-soft); border: 1px solid rgba(224, 73, 60, 0.4); font-size: 12.5px; }
.sf-pause-mission b { display: block; font-size: 13.5px; margin-top: 2px; }
.sf-pause-body { min-width: 0; max-height: min(64vh, 560px); overflow-y: auto; padding-right: 4px; }

.sf-help { width: min(1200px, 100%); }
.sf-help-grid { columns: 4 230px; column-gap: 24px; }
.sf-help-group { break-inside: avoid; margin-bottom: 18px; }
.sf-help-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: 13px; }
.sf-help-row:last-child { border-bottom: 0; }
.sf-help-keys { display: flex; flex-wrap: wrap; gap: 4px; justify-content: flex-end; align-items: center; flex: none; max-width: 55%; }
.sf-help-keys .sf-or { font-size: 11px; color: var(--text-3); margin: 0 2px; }
.sf-kbd.pad { border-radius: 999px; padding: 0 9px; background: rgba(95, 211, 255, 0.14); border-color: rgba(95, 211, 255, 0.35); }
.sf-help-foot { display: flex; flex-wrap: wrap; gap: 8px 18px; margin-top: 8px; font-size: 12.5px; color: var(--text-2); }
.sf-help-foot span { display: inline-flex; align-items: center; gap: 6px; }
.sf-help-foot svg { width: 16px; height: 16px; opacity: 0.8; }

.sf-crash .sf-dialog { width: min(560px, 100%); text-align: center; border-color: rgba(255, 80, 70, 0.35); box-shadow: 0 30px 80px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 80, 70, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.05); }
.sf-crash-icon { width: 58px; height: 58px; margin: 2px auto 12px; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 80, 70, 0.14); color: var(--red); box-shadow: 0 0 0 8px rgba(255, 80, 70, 0.06); }
.sf-crash-icon svg { width: 30px; height: 30px; }
.sf-crash-title { margin: 0; font-size: 40px; line-height: 1; font-weight: 900; letter-spacing: 0.32em; color: var(--red); text-indent: 0.32em; }
.sf-crash-reason { margin: 12px 0 0; font-size: 18px; font-weight: 650; }
.sf-crash-mission { margin-top: 6px; font-size: 13px; color: var(--amber); font-weight: 650; }
.sf-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 20px 0; }
.sf-stat { padding: 10px 8px; border-radius: 12px; background: rgba(255, 255, 255, 0.05); }
.sf-stat-k { font-size: 11px; color: var(--text-3); font-weight: 650; }
.sf-stat-v { margin-top: 3px; font-size: 17px; font-weight: 800; font-variant-numeric: tabular-nums; }
.sf-stat-v small { font-size: 11px; font-weight: 650; color: var(--text-2); margin-left: 3px; }
.sf-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
.sf-actions .sf-btn { min-width: 150px; justify-content: center; }
.sf-replay-banner {
  position: absolute; top: 18px; left: 50%; transform: translateX(-50%); padding: 8px 16px; border-radius: 999px; pointer-events: none;
  background: rgba(10, 13, 19, 0.75); border: 1px solid var(--line); font-weight: 650; font-size: 13px; display: flex; gap: 8px; align-items: center;
}
.sf-replay-banner i { width: 9px; height: 9px; border-radius: 50%; background: var(--red); animation: sfBlink 1s steps(1) infinite; }

.sf-results .sf-dialog { width: min(600px, 100%); text-align: center; }
.sf-res-kicker { font-size: 12px; font-weight: 750; letter-spacing: 0.16em; text-transform: uppercase; color: var(--text-3); }
.sf-res-title { margin: 6px 0 0; font-size: 28px; font-weight: 850; }
.sf-res-title.fail { color: var(--red); }
.sf-res-stars { display: flex; justify-content: center; gap: 10px; margin: 18px 0 6px; }
.sf-res-stars svg { width: 54px; height: 54px; }
.sf-res-stars .on { animation: sfStar 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.4) both; filter: drop-shadow(0 6px 18px rgba(255, 201, 64, 0.45)); }
.sf-res-stars .on:nth-child(2) { animation-delay: 0.15s; } .sf-res-stars .on:nth-child(3) { animation-delay: 0.3s; }
.sf-res-score { display: flex; align-items: baseline; justify-content: center; gap: 14px; }
.sf-res-grade { font-size: 44px; font-weight: 900; line-height: 1; }
.sf-res-points { font-size: 15px; color: var(--text-2); font-weight: 650; font-variant-numeric: tabular-nums; }
.sf-res-badge { display: inline-block; margin-top: 10px; padding: 4px 12px; border-radius: 999px; background: var(--gold); color: #2a1d00; font-weight: 800; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; }
.sf-res-prev { margin-top: 8px; font-size: 12px; color: var(--text-3); }
.sf-res-table { margin: 18px 0 20px; display: grid; gap: 6px; text-align: left; }
.sf-res-row { display: grid; grid-template-columns: minmax(0, 1fr) auto 90px; align-items: center; gap: 12px; padding: 9px 12px; border-radius: 10px; background: rgba(255, 255, 255, 0.045); font-size: 13px; }
.sf-res-row b { font-variant-numeric: tabular-nums; font-size: 14px; }
.sf-res-bar { height: 6px; border-radius: 3px; background: rgba(255, 255, 255, 0.1); overflow: hidden; }
.sf-res-bar i { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, var(--orange), var(--gold)); }

/* ---------- HUD ---------- */
.sf-hud { position: absolute; inset: 0; pointer-events: none; isolation: isolate; }
.sf-hud canvas { position: absolute; display: block; }
.sf-glass {
  position: absolute; border-radius: 14px; background: var(--glass-hud); border: 1px solid rgba(255, 255, 255, 0.08);
  -webkit-backdrop-filter: var(--blur-hud); backdrop-filter: var(--blur-hud); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28);
}
.sf-fps {
  position: absolute; top: max(10px, env(safe-area-inset-top)); right: max(12px, env(safe-area-inset-right)); padding: 3px 8px; border-radius: 7px;
  background: rgba(8, 11, 16, 0.5); font: 700 11px var(--mono); color: var(--text-2); letter-spacing: 0.04em; font-variant-numeric: tabular-nums;
}
.sf-fps.ok { color: var(--green); } .sf-fps.meh { color: var(--amber); } .sf-fps.bad { color: var(--red); }
.sf-keyhint {
  position: absolute; top: max(12px, env(safe-area-inset-top)); left: max(14px, env(safe-area-inset-left)); display: flex; gap: 12px; align-items: center;
  padding: 6px 10px; border-radius: 10px; background: rgba(8, 11, 16, 0.45); font-size: 12px; color: var(--text-2);
  transition: opacity 1.2s;
}
.sf-keyhint span { display: inline-flex; gap: 5px; align-items: center; }
.sf-keyhint .sf-kbd { height: 19px; min-width: 19px; font-size: 10.5px; }
.sf-keyhint.faded { opacity: 0; }
.sf-warnings { position: absolute; left: 50%; top: 19%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 8px; }
.sf-warn {
  display: flex; flex-direction: column; align-items: center; padding: 7px 22px 8px; border-radius: 10px; border: 2px solid currentColor;
  font: 850 26px/1.1 var(--font); letter-spacing: 0.14em; white-space: nowrap; text-indent: 0.14em;
}
.sf-warn small { font: 650 12.5px/1.2 var(--font); letter-spacing: 0.01em; text-indent: 0; margin-top: 3px; color: #fff; opacity: 0.92; }
.sf-warn.warning { color: #ff5a50; background: rgba(48, 6, 6, 0.74); box-shadow: 0 0 30px rgba(255, 70, 60, 0.35); animation: sfWarn 0.9s steps(1) infinite; }
.sf-warn.caution { color: var(--amber); background: rgba(44, 28, 4, 0.72); font-size: 20px; }
.sf-warn.caution small { font-size: 12px; }

.sf-mhud {
  position: absolute; top: max(12px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); display: flex; align-items: stretch;
  border-radius: 14px; overflow: hidden; background: var(--glass-hud); border: 1px solid rgba(255, 255, 255, 0.1);
  -webkit-backdrop-filter: var(--blur-hud); backdrop-filter: var(--blur-hud); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
}
.sf-mhud-cell { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 7px 14px; min-width: 64px; }
.sf-mhud-cell + .sf-mhud-cell { border-left: 1px solid rgba(255, 255, 255, 0.08); }
.sf-mhud-k { font-size: 9.5px; font-weight: 750; letter-spacing: 0.14em; color: var(--text-3); }
.sf-mhud-v { font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1.15; white-space: nowrap; }
.sf-mhud-v small { font-size: 11px; color: var(--text-2); font-weight: 650; margin-left: 2px; }
.sf-mhud-name { padding: 7px 14px 7px 12px; display: flex; align-items: center; gap: 8px; max-width: 280px; background: rgba(192, 54, 44, 0.24); font-size: 12.5px; font-weight: 700; }
.sf-mhud-name svg { width: 18px; height: 18px; flex: none; color: #ff8a6c; }
.sf-mhud-name span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sf-mhud-arrow { width: 30px; height: 30px; transition: transform 0.1s linear; }
.sf-mhud.compact .sf-mhud-name { display: none; }
.sf-mhud.compact .sf-mhud-cell { padding: 5px 10px; min-width: 54px; }
.sf-mhud.compact .sf-mhud-v { font-size: 15px; }
.sf-mhud.compact .sf-mhud-arrow { width: 24px; height: 24px; }
.sf-target { position: absolute; left: 0; top: 0; width: 0; height: 0; will-change: transform; }
.sf-target svg { position: absolute; left: -26px; top: -26px; width: 52px; height: 52px; overflow: visible; }
.sf-target-label {
  position: absolute; top: 30px; left: 0; transform: translateX(-50%); padding: 2px 7px; border-radius: 6px; white-space: nowrap;
  background: rgba(8, 11, 16, 0.6); font: 750 11.5px var(--font); color: #ffd2c7; font-variant-numeric: tabular-nums;
}
.sf-target .edge { display: none; }
.sf-target.at-edge .bracket { display: none; }
.sf-target.at-edge .edge { display: block; }

.sf-toasts {
  position: absolute; left: 50%; transform: translateX(-50%); bottom: var(--toast-bottom, 290px); top: auto;
  display: flex; flex-direction: column; align-items: center; gap: 8px; width: max-content; max-width: calc(100vw - 32px);
}
.sf-toast {
  display: flex; align-items: center; gap: 10px; padding: 8px 16px 8px 9px; border-radius: 999px; max-width: 100%;
  background: rgba(10, 13, 19, 0.8); border: 1px solid var(--line); -webkit-backdrop-filter: var(--blur-hud); backdrop-filter: var(--blur-hud);
  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.35); font-size: 14px; font-weight: 650; white-space: nowrap;
  animation: sfToastIn 0.26s cubic-bezier(0.2, 0.9, 0.3, 1.2); transition: opacity 0.35s, transform 0.35s;
}
.sf-toast.out { opacity: 0; transform: translateY(8px) scale(0.97); }
.sf-toast-ico { flex: none; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, 0.12); }
.sf-toast-ico svg { width: 14px; height: 14px; }
.sf-toast.good .sf-toast-ico { background: var(--green); color: #05301a; }
.sf-toast.warn .sf-toast-ico { background: var(--amber); color: #3a2400; }
.sf-toast.bad .sf-toast-ico { background: var(--red); color: #fff; }
.sf-toast.accent .sf-toast-ico { background: var(--orange); color: #fff; }
.sf-toast-sub { color: var(--text-2); font-weight: 550; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; }
.sf-toast.big { padding: 11px 22px 11px 11px; font-size: 16.5px; }
.sf-toast.big .sf-toast-ico { width: 30px; height: 30px; }
.sf-toast.big .sf-toast-ico svg { width: 17px; height: 17px; }

/* moving map */
.sf-map { position: absolute; overflow: hidden; border-radius: 16px; border: 1px solid rgba(255, 255, 255, 0.12); background: #0c131b; box-shadow: 0 12px 34px rgba(0, 0, 0, 0.4); }
.sf-map canvas { position: absolute; left: 0; top: 0; }
.sf-map.large { pointer-events: auto; cursor: grab; border-radius: 18px; }
.sf-map.large:active { cursor: grabbing; }
.sf-map-bar {
  position: absolute; left: 12px; right: 12px; top: 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; pointer-events: none;
}
.sf-map-bar > * { pointer-events: auto; }
.sf-map-title { padding: 7px 12px; border-radius: 10px; background: rgba(8, 11, 16, 0.72); font-weight: 750; font-size: 14px; display: flex; gap: 10px; align-items: center; }
.sf-map-title small { color: var(--text-3); font-weight: 650; font-size: 11.5px; }
.sf-map-tools { display: flex; gap: 6px; }
.sf-map-tools button { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: rgba(8, 11, 16, 0.72); border: 1px solid var(--line); }
.sf-map-tools button:hover { background: rgba(30, 36, 46, 0.9); }
.sf-map-tools svg { width: 18px; height: 18px; }
.sf-map-legend {
  position: absolute; left: 12px; bottom: 12px; display: flex; flex-wrap: wrap; gap: 6px 14px; padding: 8px 12px; border-radius: 10px;
  background: rgba(8, 11, 16, 0.72); font-size: 12px; color: var(--text-2); pointer-events: none; max-width: calc(100% - 24px);
}
.sf-map-legend span { display: inline-flex; align-items: center; gap: 6px; }
.sf-map-legend i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
@media (max-width: 560px) { .sf-map-legend span:last-child { display: none; } .sf-map-legend { gap: 4px 10px; font-size: 11px; } }

/* touch controls */
.sf-touch { position: absolute; inset: 0; pointer-events: none; isolation: isolate; }
#ui-root.is-touch .sf-btn .sf-kbd, #ui-root.is-touch .sf-fly .sf-kbd, #ui-root.is-touch .sf-keyhint { display: none; }
.sf-stick {
  position: absolute; width: 156px; height: 156px; border-radius: 50%; pointer-events: auto; touch-action: none;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.07) 0 40%, rgba(255, 255, 255, 0.03) 41% 100%);
  border: 1.5px solid rgba(255, 255, 255, 0.2); box-shadow: inset 0 0 30px rgba(0, 0, 0, 0.25);
}
.sf-stick::before, .sf-stick::after { content: ''; position: absolute; background: rgba(255, 255, 255, 0.12); }
.sf-stick::before { left: 50%; top: 14px; bottom: 14px; width: 1px; }
.sf-stick::after { top: 50%; left: 14px; right: 14px; height: 1px; }
.sf-knob {
  position: absolute; left: 50%; top: 50%; width: 62px; height: 62px; margin: -31px 0 0 -31px; border-radius: 50%; z-index: 1;
  background: radial-gradient(circle at 35% 30%, #fff, #c9d1dc); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5), 0 0 0 5px rgba(192, 54, 44, 0.35);
  will-change: transform;
}
.sf-throttle {
  position: absolute; width: 64px; border-radius: 18px; pointer-events: auto; touch-action: none; overflow: hidden;
  background: rgba(8, 11, 16, 0.5); border: 1.5px solid rgba(255, 255, 255, 0.18);
}
.sf-throttle-fill { position: absolute; left: 0; right: 0; bottom: 0; background: linear-gradient(0deg, rgba(192, 54, 44, 0.85), rgba(255, 110, 80, 0.65)); }
.sf-throttle-handle { position: absolute; left: 6px; right: 6px; height: 12px; margin-top: -6px; border-radius: 6px; background: #fff; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5); }
.sf-throttle-label { position: absolute; left: 0; right: 0; top: 8px; text-align: center; font-size: 10px; font-weight: 800; letter-spacing: 0.1em; color: var(--text-2); }
.sf-throttle-val { position: absolute; left: 0; right: 0; bottom: 8px; text-align: center; font: 800 14px var(--font); font-variant-numeric: tabular-nums; }
.sf-tbtns { position: absolute; display: grid; gap: 8px; pointer-events: none; }
.sf-tbtn {
  width: 54px; height: 54px; border-radius: 16px; pointer-events: auto; touch-action: none; display: grid; place-items: center; align-content: center; gap: 2px;
  background: rgba(8, 11, 16, 0.58); border: 1.5px solid rgba(255, 255, 255, 0.16); -webkit-backdrop-filter: var(--blur-hud); backdrop-filter: var(--blur-hud);
  font-size: 9.5px; font-weight: 800; letter-spacing: 0.04em; color: var(--text);
}
.sf-tbtn svg { width: 22px; height: 22px; }
.sf-tbtn.on { background: var(--orange); border-color: rgba(255, 255, 255, 0.35); }
.sf-tbtn.pressed { transform: scale(0.94); background: rgba(40, 46, 58, 0.85); }
.sf-tbtn.small { width: 44px; height: 44px; border-radius: 13px; }

@keyframes sfFade { from { opacity: 0; } }
@keyframes sfPop { from { opacity: 0; transform: translateY(10px) scale(0.98); } }
@keyframes sfToastIn { from { opacity: 0; transform: translateY(10px) scale(0.96); } }
@keyframes sfWarn { 50% { color: #fff; background: rgba(200, 30, 24, 0.85); } }
@keyframes sfBlink { 50% { opacity: 0.2; } }
@keyframes sfStar { from { opacity: 0; transform: scale(0.3) rotate(-30deg); } }

/* ---------- responsive ---------- */
@media (max-width: 1100px) {
  .sf-menu-inner { grid-template-columns: minmax(0, 1fr) 300px; }
  .sf-ac-desc { -webkit-line-clamp: 2; }
}
@media (max-width: 860px), (max-height: 520px) {
  .sf-menu-inner { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; height: auto; min-height: 100%; padding: max(16px, env(safe-area-inset-top)) 16px 0; gap: 14px; }
  .sf-title { font-size: 22px; letter-spacing: 0.1em; }
  .sf-mark-logo { width: 40px; height: 40px; border-radius: 11px; }
  .sf-subtitle { font-size: 12px; }
  .sf-main { overflow: visible; }
  .sf-tabpanel { overflow: visible; padding: 14px 12px 16px; }
  .sf-tabs { padding: 10px 8px 0; overflow-x: auto; scrollbar-width: none; }
  .sf-tab { padding: 9px 11px 12px; font-size: 13.5px; white-space: nowrap; }
  .sf-ac-grid, .sf-spawns, .sf-missions, .sf-settings-grid { grid-template-columns: minmax(0, 1fr); }
  .sf-card.sf-ac { display: grid; grid-template-columns: 92px minmax(0, 1fr); column-gap: 12px; align-items: center; padding: 10px 12px; }
  .sf-card.sf-ac .sf-ac-art { grid-row: 1 / span 3; height: 76px; margin: 0; }
  .sf-card.sf-ac .sf-ac-stats { padding-top: 6px; }
  .sf-ac-desc { -webkit-line-clamp: 2; }
  .sf-side { gap: 12px; }
  .sf-flywrap {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 3; margin: 0; gap: 8px;
    padding: 18px max(16px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
    background: linear-gradient(180deg, rgba(5, 8, 12, 0), rgba(5, 8, 12, 0.94) 28%);
  }
  .sf-menu-inner { padding-bottom: 150px; }
  .sf-fly { padding: 15px 18px; }
  .sf-fly .sf-kbd { display: none; }
  .sf-pause { grid-template-columns: minmax(0, 1fr); }
  .sf-pause-body { max-height: none; }
  .sf-dialog { padding: 18px; }
  .sf-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .sf-crash-title { font-size: 32px; }
  .sf-warn { font-size: 21px; padding: 6px 16px 7px; }
  .sf-warn.caution { font-size: 17px; }
}
@media (max-width: 860px), (max-height: 520px) {
  .sf-menu .sf-panel { -webkit-backdrop-filter: none; backdrop-filter: none; background: rgba(14, 18, 25, 0.92); }
  .sf-ac-name { padding-right: 26px; }
  .sf-tab { padding: 9px 9px 12px; gap: 6px; font-size: 13px; }
  .sf-tab svg { width: 15px; height: 15px; }
}
@media (max-height: 520px) {
  .sf-flywrap { display: flex; align-items: center; gap: 12px; padding-top: 22px; }
  .sf-flywrap .sf-summary { flex: 1; justify-content: flex-start; }
  .sf-flywrap .sf-fly { width: auto; min-width: 240px; padding: 13px 22px; font-size: 16px; }
  .sf-flywrap .sf-btn.wide { width: auto; }
  .sf-menu-inner { padding-bottom: 90px; }
}
@media (max-width: 420px) {
  .sf-head { align-items: flex-start; }
  .sf-head-tools .sf-seg { width: 88px; }
  .sf-head-tools .sf-iconbtn { display: none; }
  .sf-brand { gap: 10px; }
  .sf-mark-logo { width: 36px; height: 36px; }
  .sf-mark-logo svg { width: 24px; height: 24px; }
  .sf-title { font-size: 18px; letter-spacing: 0.06em; }
  .sf-subtitle { font-size: 11.5px; margin-top: 4px; }
  .sf-ac-stats .sf-chip:nth-child(n + 3) { display: none; }
  .sf-actions .sf-btn { min-width: 0; flex: 1 1 140px; }
  .sf-res-row { grid-template-columns: minmax(0, 1fr) auto 60px; }
}
@media (prefers-reduced-motion: reduce) {
  #ui-root *, #ui-root *::before, #ui-root *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; }
}
#ui-root.no-anim *, #ui-root.no-anim *::before, #ui-root.no-anim *::after { animation: none !important; transition: none !important; }
`;

let injected = false;

/** Injects the stylesheet once. */
export function injectStyles(doc = document) {
  if (injected || doc.getElementById('sf-ui-style')) return;
  const el = doc.createElement('style');
  el.id = 'sf-ui-style';
  el.textContent = CSS;
  doc.head.appendChild(el);
  injected = true;
}
