// UI stylesheet (injected once into <head>). Dark glass + International Orange (#C0362C) accents,
// system font stacks only, responsive down to 360 px, keyboard focus rings, reduced-motion aware.
// Every class is prefixed `sfui-` so nothing leaks into (or from) other systems' DOM.

export const CSS = /* css */ `
.sfui {
  --io: #c0362c;
  --io-hi: #e0523f;
  --io-glow: rgba(224, 82, 63, 0.42);
  --glass: rgba(13, 18, 26, 0.72);
  --glass-2: rgba(20, 27, 37, 0.66);
  --glass-strong: rgba(9, 13, 19, 0.9);
  --edge: rgba(255, 255, 255, 0.1);
  --edge-2: rgba(255, 255, 255, 0.16);
  --text: #eef2f6;
  --muted: rgba(226, 234, 242, 0.66);
  --faint: rgba(226, 234, 242, 0.4);
  --green: #43e08b;
  --amber: #ffb42e;
  --red: #ff4636;
  --cyan: #53d6ff;
  --radius: 14px;
  --font: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif;
  --mono: ui-monospace, 'SF Mono', 'Cascadia Mono', 'Roboto Mono', Menlo, Consolas, monospace;
  position: fixed;
  inset: 0;
  pointer-events: none;
  font-family: var(--font);
  color: var(--text);
  font-size: 14px;
  line-height: 1.4;
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
  z-index: 10;
}
.sfui *, .sfui *::before, .sfui *::after { box-sizing: border-box; }
:where(.sfui) :where(button, input, select) { font: inherit; color: inherit; }
.sfui button { cursor: pointer; }
.sfui :focus { outline: none; }
.sfui :focus-visible { outline: 2px solid rgba(255, 226, 219, 0.9); outline-offset: 2px; }
.sfui .sfui-btn.primary:focus-visible { outline: 2px solid rgba(255, 255, 255, 0.75); outline-offset: 3px; }
.sfui kbd {
  display: inline-block; min-width: 1.7em; padding: 1px 6px; margin: 0 1px;
  border-radius: 6px; border: 1px solid var(--edge-2); border-bottom-width: 2px;
  background: rgba(255, 255, 255, 0.08); font: 700 11.5px/1.5 var(--font); text-align: center;
  color: var(--text); white-space: nowrap; vertical-align: 1px;
}
.sfui .num { font-variant-numeric: tabular-nums; }
.sfui .kgrp { white-space: nowrap; }

/* ------------------------------------------------------------------ HUD layers */
.sfui-hud { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.sfui-layer { position: absolute; inset: 0; pointer-events: none; }
.sfui-fps {
  position: absolute; left: 12px; top: 10px; font: 700 11px/1 var(--mono); color: var(--muted);
  padding: 5px 7px; border-radius: 7px; background: rgba(5, 8, 12, 0.42); letter-spacing: 0.02em;
}
.sfui-fps.low { color: var(--amber); }
.sfui-badge {
  position: absolute; left: 50%; transform: translateX(-50%); top: 14px;
  padding: 6px 14px; border-radius: 999px; font-weight: 800; letter-spacing: 0.16em; font-size: 12px;
  background: rgba(192, 54, 44, 0.86); box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35);
}

/* warnings (annunciators) */
.sfui-warn { position: absolute; display: flex; flex-direction: row; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px; transform: translateX(-50%); width: max-content; max-width: 92vw; }
.sfui-warn.up { transform: translate(-50%, -100%); }
.sfui-ann {
  min-width: 112px; padding: 6px 16px; border-radius: 8px; text-align: center;
  font: 900 15px/1.2 var(--font); letter-spacing: 0.14em;
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.35);
}
.sfui-ann.warning { background: #d4261c; color: #fff; border: 1px solid #ff7a6e; animation: sfui-flash 0.9s steps(1, end) infinite; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35); }
.sfui-ann.caution { background: rgba(14, 10, 2, 0.82); color: var(--amber); border: 1.5px solid var(--amber); }
@keyframes sfui-flash { 0% { background: #d4261c; } 62% { background: #6e1009; border-color: #b8322a; } }

/* mission HUD pill */
.sfui-mhud {
  position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 14px;
  padding: 7px 16px 7px 10px; border-radius: 999px; background: var(--glass); border: 1px solid var(--edge);
  backdrop-filter: blur(14px) saturate(1.3); -webkit-backdrop-filter: blur(14px) saturate(1.3);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.3); white-space: nowrap; max-width: calc(100vw - 24px);
}
.sfui-mhud .ic { width: 28px; height: 28px; border-radius: 50%; background: var(--io); display: grid; place-items: center; flex: none; }
.sfui-mhud .ic svg { width: 17px; height: 17px; }
/* the mission name gives way first (ellipsis); the progress label never shrinks — the UI switches
   to the short label / drops the distance instead (fitMissionPill), and only as a last resort
   ('squeeze') lets the short label ellipsize */
.sfui-mhud .name { font-weight: 700; font-size: 13px; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 0 1 auto; }
.sfui-mhud .sep { width: 1px; height: 18px; background: var(--edge-2); flex: none; }
.sfui-mhud .prog { font-weight: 800; font-size: 14px; color: #ffd0c6; flex: none; }
.sfui-mhud.squeeze .prog { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.sfui-mhud .timer { font: 800 15px/1 var(--mono); min-width: 58px; text-align: right; flex: none; }
.sfui-mhud .dist { font: 700 12px/1 var(--font); color: var(--muted); flex: none; }
.sfui-mhud.nodist .dist { display: none; }
.sfui-mhud.compact { gap: 10px; padding: 5px 12px 5px 6px; }
.sfui-mhud.compact .name, .sfui-mhud.compact .name + .sep { display: none; }
.sfui-mhud.compact .dist { font-size: 11.5px; margin-left: -4px; }
.sfui-mhud.compact .ic { width: 24px; height: 24px; }
.sfui.touch .sfui-toast { font-size: 12.5px; padding: 6px 13px; }

/* toasts */
.sfui-toasts { position: absolute; left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 6px; width: min(92vw, 520px); }
.sfui-toast {
  padding: 8px 16px; border-radius: 999px; background: var(--glass-strong); border: 1px solid var(--edge);
  font-weight: 650; font-size: 13.5px; box-shadow: 0 8px 26px rgba(0, 0, 0, 0.35); text-align: center;
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
  animation: sfui-toast-in 0.22s ease-out both; transition: opacity 0.35s, transform 0.35s;
}
.sfui-toast.good { border-color: rgba(67, 224, 139, 0.55); }
.sfui-toast.warn { border-color: rgba(255, 180, 46, 0.6); color: #ffe2ad; }
.sfui-toast.bad { border-color: rgba(255, 70, 54, 0.7); color: #ffd0cb; }
.sfui-toast.accent { border-color: rgba(224, 82, 63, 0.7); }
.sfui-toast.out { opacity: 0; transform: translateY(-6px); }
@keyframes sfui-toast-in { from { opacity: 0; transform: translateY(-8px) scale(0.97); } }

/* in-flight first-flight hint */
.sfui-fhint {
  position: absolute; left: 12px; width: 268px; padding: 12px 14px; border-radius: 12px;
  background: var(--glass); border: 1px solid var(--edge); font-size: 12.5px; color: var(--muted);
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); transition: opacity 0.6s;
}
.sfui-fhint b { display: block; color: var(--text); font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 6px; }
.sfui-fhint div { margin: 3px 0; }
.sfui-fhint.out { opacity: 0; }

/* ------------------------------------------------------------------ moving map */
.sfui-map {
  position: absolute; overflow: hidden; border-radius: 50%; pointer-events: auto;
  background: #0b1a28; border: 1px solid var(--edge-2);
  box-shadow: 0 10px 34px rgba(0, 0, 0, 0.42), inset 0 0 0 1px rgba(0, 0, 0, 0.4);
  transition: border-radius 0.2s;
}
.sfui-map.small { cursor: zoom-in; border-radius: 18px; }
.sfui-map.large { border-radius: 18px; z-index: 6; cursor: grab; }
.sfui-map.large:active { cursor: grabbing; }
.sfui-map.hidden { display: none; }
.sfui-map-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.sfui-map-ctrls { position: absolute; right: 6px; top: 6px; display: flex; flex-direction: column; gap: 4px; }
.sfui-map.small .sfui-map-ctrls .zin, .sfui-map.small .sfui-map-ctrls .zout, .sfui-map.small .sfui-map-ctrls .ctr { display: none; }
.sfui-map-btn {
  width: 28px; height: 28px; border-radius: 8px; border: 1px solid var(--edge-2); background: rgba(8, 12, 18, 0.78);
  display: grid; place-items: center; padding: 0;
}
.sfui-map-btn:hover { background: rgba(192, 54, 44, 0.85); }
.sfui-map-btn svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.sfui-map.large .sfui-map-btn { width: 36px; height: 36px; border-radius: 10px; }
.sfui-map.large .sfui-map-ctrls { right: 12px; top: 12px; gap: 6px; }
.sfui-map-legend { display: none; position: absolute; left: 12px; bottom: 12px; gap: 12px; padding: 7px 12px; border-radius: 10px; background: rgba(8, 12, 18, 0.8); font-size: 12px; font-weight: 600; }
.sfui-map.large .sfui-map-legend { display: flex; }
.sfui-map-legend .lg::before { content: ''; display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 3px; vertical-align: -1px; }
.sfui-map-legend .you::before { background: #ff5a3c; }
.sfui-map-legend .ai::before { background: #53d6ff; }
.sfui-map-legend .ring::before { background: transparent; border: 2px solid #ff8a6e; border-radius: 50%; }
.sfui-map-legend .lm::before { background: #ffd166; border-radius: 50%; }
.sfui-map-scale { position: absolute; left: 10px; bottom: 8px; display: flex; flex-direction: column; gap: 2px; font: 700 10px/1 var(--font); color: rgba(255, 255, 255, 0.85); text-shadow: 0 1px 2px #000; }
.sfui-map-scale .bar { height: 5px; border: 1.5px solid rgba(255, 255, 255, 0.85); border-top: 0; }
.sfui-map.large .sfui-map-scale { left: auto; right: 12px; bottom: 12px; font-size: 11px; }
.sfui-map-title { display: none; position: absolute; left: 12px; top: 12px; padding: 6px 12px; border-radius: 10px; background: rgba(8, 12, 18, 0.8); font-weight: 700; font-size: 13px; }
.sfui-map.large .sfui-map-title { display: block; }
.sfui-map-title .hint { color: var(--muted); font-weight: 500; margin-left: 8px; font-size: 12px; }

/* ------------------------------------------------------------------ overlays (menus, screens) */
.sfui-overlay {
  position: absolute; inset: 0; pointer-events: auto; display: grid; place-items: center;
  padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  background: radial-gradient(120% 100% at 50% 0%, rgba(3, 6, 10, 0.25) 0%, rgba(3, 6, 10, 0.62) 70%);
  animation: sfui-fade 0.22s ease-out both; z-index: 20; overflow: auto; overscroll-behavior: contain;
}
.sfui-overlay.dim { background: rgba(3, 6, 10, 0.55); }
.sfui-overlay.crash { background: radial-gradient(110% 90% at 50% 50%, rgba(60, 4, 0, 0.28) 0%, rgba(20, 0, 0, 0.72) 100%); }
@keyframes sfui-fade { from { opacity: 0; } }
.sfui-overlay > .sfui-card { margin: auto; } /* centred when it fits, scrolls from the top when it doesn't */
.sfui-card {
  position: relative; background: var(--glass); border: 1px solid var(--edge); border-radius: 20px;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(22px) saturate(1.35); -webkit-backdrop-filter: blur(22px) saturate(1.35);
  animation: sfui-pop 0.26s cubic-bezier(0.2, 0.9, 0.3, 1.1) both;
}
@keyframes sfui-pop { from { opacity: 0; transform: translateY(10px) scale(0.985); } }
.sfui-card h2 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: 0.01em; }
.sfui-card .sub { color: var(--muted); font-size: 13px; margin-top: 4px; }

.sfui-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 42px; padding: 0 18px; border-radius: 12px; border: 1px solid var(--edge-2);
  background: rgba(255, 255, 255, 0.06); font-weight: 650; font-size: 14px; white-space: nowrap;
  transition: background 0.15s, border-color 0.15s, transform 0.08s;
}
.sfui-btn:hover { background: rgba(255, 255, 255, 0.12); border-color: rgba(255, 255, 255, 0.26); }
.sfui-btn:active { transform: translateY(1px); }
.sfui-btn.primary {
  background: linear-gradient(180deg, #d4473b 0%, var(--io) 100%); border-color: #e86a5c; color: #fff;
  box-shadow: 0 8px 26px var(--io-glow), inset 0 1px 0 rgba(255, 255, 255, 0.22);
}
.sfui-btn.primary:hover { background: linear-gradient(180deg, #e0554a 0%, #cc3b30 100%); }
.sfui-btn.ghost { background: transparent; border-color: transparent; color: var(--muted); }
.sfui-btn.ghost:hover { color: var(--text); background: rgba(255, 255, 255, 0.06); }
.sfui-btn kbd { font-size: 10.5px; padding: 0 5px; background: rgba(0, 0, 0, 0.18); border-color: rgba(255, 255, 255, 0.28); }
.sfui-btn svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

/* ------------------------------------------------------------------ start menu */
.sfui-menu {
  width: min(1140px, 100%); max-height: 100%; display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto;
  overflow: hidden; padding: 0;
}
.sfui-menu-head { display: flex; align-items: center; gap: 14px; padding: 18px 22px 10px; }
.sfui-logo { width: 44px; height: 44px; border-radius: 12px; background: linear-gradient(160deg, #db4b3e, #9e2a22); display: grid; place-items: center; box-shadow: 0 6px 20px var(--io-glow); flex: none; }
.sfui-logo svg { width: 30px; height: 30px; }
.sfui-brand h1 { margin: 0; font-size: 21px; letter-spacing: 0.1em; font-weight: 850; line-height: 1.1; }
.sfui-brand h1 span { color: var(--io-hi); }
.sfui-brand p { margin: 2px 0 0; color: var(--muted); font-size: 12.5px; }
.sfui-menu-head .grow { flex: 1; }
.sfui-tabs { display: flex; gap: 4px; padding: 0 18px; border-bottom: 1px solid var(--edge); }
.sfui-tab {
  position: relative; padding: 10px 14px 12px; border: 0; background: none; color: var(--muted);
  font-weight: 700; font-size: 14px; letter-spacing: 0.02em; display: flex; gap: 8px; align-items: center;
}
.sfui-tab svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.sfui-tab:hover { color: var(--text); }
.sfui-tab[aria-selected='true'] { color: var(--text); }
.sfui-tab[aria-selected='true']::after { content: ''; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 3px; border-radius: 3px 3px 0 0; background: var(--io-hi); box-shadow: 0 0 12px var(--io-glow); }
.sfui-menu-body { overflow: auto; padding: 16px 22px 18px; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,0.2) transparent; }
.sfui-menu-foot { display: flex; align-items: center; gap: 12px; padding: 9px 22px 12px; border-top: 1px solid var(--edge); color: var(--faint); font-size: 10.5px; line-height: 1.35; }
.sfui-menu-foot .credits { flex: 1; }
.sfui-menu-foot .ver { white-space: nowrap; }

.sfui-flight { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
.sfui-col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.sfui-sec-title { margin: 0 0 8px; font-size: 11.5px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted); display: flex; align-items: center; gap: 8px; }
.sfui-sec-title .aside { margin-left: auto; text-transform: none; letter-spacing: 0; font-weight: 600; color: var(--faint); }

.sfui-aircraft { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.sfui-ac {
  position: relative; text-align: left; padding: 12px 12px 11px; border-radius: 14px; border: 1px solid var(--edge);
  background: var(--glass-2); display: flex; flex-direction: column; gap: 6px; min-width: 0;
  transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
}
.sfui-ac:hover { border-color: var(--edge-2); background: rgba(30, 39, 52, 0.7); }
.sfui-ac[aria-checked='true'] { border-color: var(--io-hi); background: linear-gradient(180deg, rgba(192, 54, 44, 0.2), rgba(192, 54, 44, 0.06)); box-shadow: 0 0 0 1px var(--io-hi) inset, 0 8px 26px rgba(192, 54, 44, 0.22); }
.sfui-ac .sil { height: 50px; display: flex; align-items: center; justify-content: center; color: rgba(236, 241, 246, 0.86); }
.sfui-ac[aria-checked='true'] .sil { color: #ffd7cf; }
.sfui-ac .sil svg { height: 50px; width: auto; }
.sfui-ac .nm { font-weight: 800; font-size: 14.5px; line-height: 1.2; }
.sfui-ac .tags { display: flex; flex-wrap: wrap; gap: 4px; }
.sfui-chip { display: inline-flex; align-items: center; padding: 2px 7px; border-radius: 6px; background: rgba(255, 255, 255, 0.08); font-size: 11px; font-weight: 650; color: var(--muted); white-space: nowrap; }
.sfui-chip.io { background: rgba(192, 54, 44, 0.3); color: #ffd0c8; }
.sfui-chip.air { background: rgba(83, 214, 255, 0.14); color: #a9e9ff; }
.sfui-chip.gnd { background: rgba(67, 224, 139, 0.13); color: #a8f0c8; }
.sfui-ac .desc { font-size: 12px; color: var(--muted); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; min-height: 3.9em; }
.sfui-ac .check { position: absolute; right: 10px; top: 10px; width: 20px; height: 20px; border-radius: 50%; background: var(--io-hi); display: none; place-items: center; }
.sfui-ac .check svg { width: 12px; height: 12px; fill: none; stroke: #fff; stroke-width: 3; }
.sfui-ac[aria-checked='true'] .check { display: grid; }

.sfui-spawns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.sfui-spawn {
  display: flex; align-items: center; gap: 10px; text-align: left; padding: 8px 10px; min-height: 40px;
  border-radius: 10px; border: 1px solid var(--edge); background: var(--glass-2); min-width: 0;
  transition: border-color 0.15s, background 0.15s;
}
.sfui-spawn:hover { border-color: var(--edge-2); background: rgba(30, 39, 52, 0.7); }
.sfui-spawn[aria-checked='true'] { border-color: var(--io-hi); background: rgba(192, 54, 44, 0.16); }
.sfui-spawn .ico { width: 22px; height: 22px; flex: none; display: grid; place-items: center; color: var(--muted); }
.sfui-spawn[aria-checked='true'] .ico { color: #ffb3a6; }
.sfui-spawn .ico svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.sfui-spawn .nm { flex: 1; font-weight: 650; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sfui-spawn-desc { margin-top: 8px; font-size: 12.5px; color: var(--muted); min-height: 2.8em; }

.sfui-panel { padding: 14px; border-radius: 14px; border: 1px solid var(--edge); background: var(--glass-2); }
.sfui-slider { display: block; margin: 2px 0 12px; }
.sfui-slider:last-child { margin-bottom: 2px; }
.sfui-slider .row { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 4px; }
.sfui-slider .lbl { font-weight: 650; font-size: 13px; }
.sfui-slider .val { font-size: 12.5px; color: #ffcabf; font-weight: 650; text-align: right; }
.sfui-slider .val .num { color: var(--text); font-weight: 800; margin-right: 6px; }
.sfui-range-wrap { position: relative; height: 28px; }
.sfui-range-wrap .marks { position: absolute; left: 9px; right: 9px; top: 0; bottom: 0; pointer-events: none; }
.sfui-range-wrap .mark { position: absolute; top: 3px; width: 2px; height: 6px; margin-left: -1px; border-radius: 1px; background: #ffd27a; }
.sfui-range-wrap .mark.set { background: #ff9a6b; }
.sfui-range-wrap .mark span { position: absolute; top: 15px; left: 50%; transform: translateX(-50%); font-size: 9.5px; color: var(--faint); white-space: nowrap; }
.sfui-slider .ends { display: flex; justify-content: space-between; font-size: 10.5px; color: var(--faint); margin-top: 1px; }

.sfui input[type='range'] { -webkit-appearance: none; appearance: none; width: 100%; height: 28px; background: transparent; margin: 0; cursor: pointer; display: block; }
.sfui input[type='range']::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: var(--track, linear-gradient(90deg, var(--io-hi) 0 var(--p, 50%), rgba(255, 255, 255, 0.14) var(--p, 50%))); }
.sfui input[type='range']::-moz-range-track { height: 6px; border-radius: 3px; background: var(--track, linear-gradient(90deg, var(--io-hi) 0 var(--p, 50%), rgba(255, 255, 255, 0.14) var(--p, 50%))); }
.sfui input[type='range']::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 18px; margin-top: -6px; border-radius: 50%; background: #fff; border: 3px solid var(--io); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45); }
.sfui input[type='range']::-moz-range-thumb { width: 12px; height: 12px; border-radius: 50%; background: #fff; border: 3px solid var(--io); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45); }
.sfui input[type='range']:focus-visible { outline: none; }
.sfui input[type='range']:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 4px rgba(255, 210, 201, 0.55); }
.sfui input[type='range'].tod { --track: linear-gradient(90deg, #0c1a3a 0%, #13254d 22%, #f39a5b 29%, #8ec5ea 37%, #9fd2f2 52%, #8ec5ea 68%, #f2a35a 78%, #a8466a 82%, #1a2550 87%, #0c1a3a 100%); }

.sfui-hintcard { padding: 12px 14px; border-radius: 14px; border: 1px solid rgba(224, 82, 63, 0.35); background: linear-gradient(180deg, rgba(192, 54, 44, 0.12), rgba(192, 54, 44, 0.04)); }
.sfui-hintcard .t { font-size: 11.5px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: #ffb9ab; margin-bottom: 6px; display: flex; align-items: center; gap: 7px; }
.sfui-hintcard .t svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; }
.sfui-hintcard ol { margin: 0; padding: 0 0 0 18px; font-size: 12.5px; color: var(--muted); }
.sfui-hintcard li { margin: 3px 0; }
.sfui-hintcard li::marker { color: var(--io-hi); font-weight: 800; }

.sfui-fly { width: 100%; min-height: 54px; font-size: 17px; font-weight: 850; letter-spacing: 0.1em; border-radius: 14px; }
.sfui-menu-foot .sfui-fly-foot { display: none; width: auto; min-width: 240px; min-height: 46px; font-size: 15.5px; flex: none; }
.sfui-flybar { display: none; position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; padding: 12px max(14px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left)); background: linear-gradient(0deg, rgba(9, 13, 19, 0.96) 62%, rgba(9, 13, 19, 0)); }
.sfui-fly svg { width: 20px; height: 20px; }
.sfui-flynote { text-align: center; color: var(--faint); font-size: 11.5px; margin-top: -8px; }

/* missions tab */
.sfui-missions-top { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; color: var(--muted); font-size: 13px; flex-wrap: wrap; }
.sfui-missions-top .acsel { margin-left: auto; display: flex; gap: 6px; flex-wrap: wrap; }
.sfui-seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: 11px; background: rgba(0, 0, 0, 0.28); border: 1px solid var(--edge); }
.sfui-seg button { border: 0; background: none; padding: 6px 12px; border-radius: 8px; font-weight: 700; font-size: 12.5px; color: var(--muted); min-height: 30px; }
.sfui-seg button:hover { color: var(--text); }
.sfui-seg button[aria-checked='true'] { background: var(--io); color: #fff; box-shadow: 0 2px 10px var(--io-glow); }
.sfui-mlist { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.sfui-mcard { display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: 4px 14px; padding: 14px; border-radius: 14px; border: 1px solid var(--edge); background: var(--glass-2); }
.sfui-mcard .mi { grid-row: span 3; width: 52px; height: 52px; border-radius: 13px; background: linear-gradient(160deg, rgba(224, 82, 63, 0.32), rgba(192, 54, 44, 0.1)); border: 1px solid rgba(224, 82, 63, 0.35); display: grid; place-items: center; color: #ffc4b8; }
.sfui-mcard .mi svg { width: 30px; height: 30px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.sfui-mcard h3 { margin: 0; font-size: 15px; font-weight: 800; }
.sfui-mcard p { margin: 0; font-size: 12.5px; color: var(--muted); }
.sfui-mcard .foot { display: flex; align-items: center; gap: 10px; margin-top: 6px; flex-wrap: wrap; }
.sfui-mcard .best { font-size: 12px; color: var(--muted); display: flex; align-items: center; gap: 6px; }
.sfui-mcard .best b { color: var(--text); }
.sfui-mcard .sfui-btn { margin-left: auto; min-height: 36px; padding: 0 16px; }
.sfui-stars { display: inline-flex; gap: 2px; }
.sfui-stars svg { width: 14px; height: 14px; fill: rgba(255, 255, 255, 0.16); }
.sfui-stars svg.on { fill: #ffc24b; filter: drop-shadow(0 0 4px rgba(255, 194, 75, 0.55)); }

/* settings */
.sfui-settings { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 20px; }
.sfui-set { display: flex; align-items: center; gap: 14px; padding: 11px 14px; border-radius: 12px; border: 1px solid var(--edge); background: var(--glass-2); min-height: 62px; }
.sfui-set .txt { flex: 1; min-width: 0; }
.sfui-set .lbl { font-weight: 700; font-size: 13.5px; }
.sfui-set .dsc { font-size: 11.5px; color: var(--muted); margin-top: 1px; }
.sfui-set.wide input[type='range'] { width: 160px; }
/* rows with a segmented control: when the label (at least 150 px with a description) and the
   control do not fit side by side, the control drops under the label and spans the row — it never
   covers the label. The description does not count towards that decision (inline-size containment),
   it wraps in whatever width the text column gets. */
.sfui-set.seg { flex-wrap: wrap; align-content: center; row-gap: 10px; }
.sfui-set.seg .txt { flex: 999 1 auto; }
.sfui-set.seg.has-dsc .txt { min-width: min(100%, 150px); }
.sfui-set.seg .dsc { contain: inline-size; }
.sfui-set.seg > .sfui-seg { flex: 1 0 auto; }
.sfui-set .sfui-seg button { flex: 1 1 0; white-space: nowrap; }
/* segmented options with a phone label (units: 'kt · ft'): the long label shows above 560 px */
.sfui-seg .ss { display: none; }
.sfui-switch { position: relative; width: 46px; height: 26px; border-radius: 13px; border: 1px solid var(--edge-2); background: rgba(255, 255, 255, 0.12); padding: 0; flex: none; transition: background 0.15s; }
.sfui-switch::after { content: ''; position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4); transition: transform 0.15s; }
.sfui-switch[aria-checked='true'] { background: var(--io); border-color: #e86a5c; }
.sfui-switch[aria-checked='true']::after { transform: translateX(20px); }

/* ------------------------------------------------------------------ pause / help / crash / results */
.sfui-pause { width: min(380px, 100%); padding: 22px; display: flex; flex-direction: column; gap: 8px; }
.sfui-pause .head { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.sfui-pause .head .pi { width: 40px; height: 40px; border-radius: 12px; background: rgba(255, 255, 255, 0.08); display: grid; place-items: center; }
.sfui-pause .head .pi svg { width: 18px; height: 18px; fill: var(--text); }
.sfui-pause .sfui-btn { width: 100%; justify-content: flex-start; padding: 0 14px; }
.sfui-pause .sfui-btn.primary { justify-content: center; }
.sfui-pause .sfui-btn kbd { margin-left: auto; }
.sfui-pause .split { height: 1px; background: var(--edge); margin: 6px 0; }
.sfui-pause.wide { width: min(820px, 100%); }
.sfui-pause .settings-host { margin-top: 4px; }

.sfui-help { width: min(980px, 100%); max-height: 100%; display: flex; flex-direction: column; overflow: hidden; }
.sfui-help .head { display: flex; align-items: center; gap: 12px; padding: 20px 22px 12px; }
.sfui-help .head .grow { flex: 1; }
.sfui-help .body { overflow: auto; padding: 4px 22px 18px; columns: 3 270px; column-gap: 24px; }
.sfui-help .grp { break-inside: avoid; margin-bottom: 14px; }
.sfui-help .grp h4 { margin: 0 0 6px; font-size: 11.5px; letter-spacing: 0.12em; text-transform: uppercase; color: #ffb9ab; }
.sfui-help .row { display: flex; align-items: center; gap: 10px; padding: 5px 0; border-bottom: 1px solid rgba(255, 255, 255, 0.05); font-size: 13px; }
.sfui-help .row .keys { flex: none; display: flex; flex-wrap: wrap; gap: 3px; justify-content: flex-end; max-width: 52%; margin-left: auto; }
.sfui-help .row .lbl { color: var(--muted); }
.sfui-help .row .mouse { font-size: 11.5px; font-weight: 700; color: var(--text); text-align: right; }
.sfui-help .head .sfui-logo svg { fill: none; stroke: #fff; stroke-width: 1.8; stroke-linecap: round; width: 26px; height: 26px; }
.sfui-help .touchnote { margin: 0 22px 18px; padding: 10px 12px; border-radius: 10px; background: rgba(255, 255, 255, 0.05); font-size: 12.5px; color: var(--muted); }

.sfui-crash { width: min(470px, 100%); padding: 26px 26px 22px; text-align: center; border-color: rgba(255, 90, 70, 0.35); }
.sfui-crash .ci { width: 58px; height: 58px; margin: 0 auto 10px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 50% 40%, #e2493c, #8f1d15); box-shadow: 0 0 0 6px rgba(226, 73, 60, 0.18), 0 10px 30px rgba(226, 73, 60, 0.35); }
.sfui-crash .ci svg { width: 30px; height: 30px; fill: none; stroke: #fff; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
.sfui-crash h2 { font-size: 28px; letter-spacing: 0.22em; color: #ff8a7a; }
.sfui-crash .reason { margin: 8px 0 16px; font-size: 17px; font-weight: 650; }
/* equal columns, except that a long value ('−11810 fpm') widens its own column instead of wrapping */
.sfui-stats { display: grid; grid-template-columns: repeat(3, minmax(min-content, 1fr)); gap: 8px; margin-bottom: 18px; }
.sfui-stat { padding: 10px 6px; border-radius: 12px; background: rgba(255, 255, 255, 0.05); border: 1px solid var(--edge); }
.sfui-stat .k { font-size: 10.5px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); font-weight: 700; }
.sfui-stat .v { font-size: 17px; font-weight: 800; margin-top: 2px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sfui-stat .v .u { font-size: 0.7em; font-weight: 700; color: var(--muted); letter-spacing: 0.02em; }
.sfui-actions { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
.sfui-actions .sfui-btn { flex: 1 1 140px; }
.sfui-keyhint { margin-top: 12px; font-size: 11.5px; color: var(--faint); }

.sfui-results { width: min(520px, 100%); padding: 24px 26px 22px; text-align: center; }
.sfui-results .mname { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); font-weight: 800; }
.sfui-results h2 { margin-top: 4px; }
.sfui-results.fail h2 { color: #ff8a7a; }
.sfui-bigstars { display: flex; justify-content: center; gap: 10px; margin: 14px 0 6px; }
.sfui-bigstars svg { width: 46px; height: 46px; fill: rgba(255, 255, 255, 0.12); animation: sfui-star 0.45s cubic-bezier(0.2, 1.3, 0.4, 1) both; }
.sfui-bigstars svg.on { fill: #ffc24b; filter: drop-shadow(0 0 10px rgba(255, 194, 75, 0.6)); }
.sfui-bigstars svg:nth-child(2) { width: 56px; height: 56px; margin-top: -8px; animation-delay: 0.12s; }
.sfui-bigstars svg:nth-child(3) { animation-delay: 0.24s; }
@keyframes sfui-star { from { opacity: 0; transform: scale(0.4) rotate(-20deg); } }
.sfui-score { font-size: 40px; font-weight: 900; font-variant-numeric: tabular-nums; letter-spacing: 0.02em; }
.sfui-score small { font-size: 14px; color: var(--muted); font-weight: 700; margin-left: 4px; }
.sfui-newbest { display: inline-block; margin: 2px 0 6px; padding: 3px 10px; border-radius: 999px; background: rgba(255, 194, 75, 0.18); color: #ffd98a; font-size: 12px; font-weight: 800; letter-spacing: 0.06em; }
.sfui-break { margin: 12px 0 18px; text-align: left; border-radius: 12px; overflow: hidden; border: 1px solid var(--edge); }
.sfui-break .r { display: grid; grid-template-columns: minmax(0, 1fr) auto 56px; gap: 10px; align-items: center; padding: 8px 12px; font-size: 13px; background: rgba(255, 255, 255, 0.03); }
.sfui-break .r:nth-child(odd) { background: rgba(255, 255, 255, 0.06); }
.sfui-break .r .k { color: var(--muted); }
.sfui-break .r .v { font-weight: 700; font-variant-numeric: tabular-nums; }
.sfui-break .r .p { text-align: right; font-weight: 800; font-variant-numeric: tabular-nums; color: #ffd0c6; }
.sfui-break .bar { grid-column: 1 / -1; height: 3px; border-radius: 2px; background: rgba(255, 255, 255, 0.08); overflow: hidden; margin-top: -2px; }
.sfui-break .bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--io), #ffb36b); }

/* ------------------------------------------------------------------ touch controls */
.sfui-touch { position: absolute; inset: 0; pointer-events: none; }
.sfui-touch .tc { pointer-events: auto; touch-action: none; position: absolute; }
.sfui-stick { width: 136px; height: 136px; border-radius: 50%; background: radial-gradient(circle, rgba(255, 255, 255, 0.08) 0 45%, rgba(10, 14, 20, 0.42) 46%); border: 1.5px solid rgba(255, 255, 255, 0.22); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
.sfui-stick::before, .sfui-stick::after { content: ''; position: absolute; background: rgba(255, 255, 255, 0.14); }
.sfui-stick::before { left: 50%; top: 14px; bottom: 14px; width: 1px; }
.sfui-stick::after { top: 50%; left: 14px; right: 14px; height: 1px; }
.sfui-knob { position: absolute; left: 50%; top: 50%; width: 58px; height: 58px; margin: -29px 0 0 -29px; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #f06253, var(--io) 70%); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.3); z-index: 1; }
.sfui-thr { width: 58px; height: 168px; border-radius: 16px; background: rgba(10, 14, 20, 0.5); border: 1.5px solid rgba(255, 255, 255, 0.22); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
.sfui-thr .fill { position: absolute; left: 6px; right: 6px; bottom: 6px; border-radius: 10px; background: linear-gradient(0deg, rgba(67, 224, 139, 0.55), rgba(67, 224, 139, 0.2)); }
.sfui-thr .hdl { position: absolute; left: 4px; right: 4px; height: 22px; margin-top: -11px; border-radius: 8px; background: #f3f6f9; box-shadow: 0 3px 10px rgba(0, 0, 0, 0.45); }
.sfui-thr .hdl::after { content: ''; position: absolute; left: 10px; right: 10px; top: 10px; height: 2px; background: rgba(0, 0, 0, 0.35); }
.sfui-thr .pct { position: absolute; left: 0; right: 0; top: -20px; text-align: center; font: 800 12px/1 var(--font); color: var(--text); text-shadow: 0 1px 3px #000; }
.sfui-tbtn { width: 54px; height: 54px; border-radius: 16px; border: 1.5px solid rgba(255, 255, 255, 0.22); background: rgba(10, 14, 20, 0.5); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; padding: 0; backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); font: 800 8.5px/1 var(--font); letter-spacing: 0.04em; color: var(--text); }
.sfui-tbtn.wide { flex-direction: row; gap: 8px; font-size: 10px; }
.sfui-tbtn svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.sfui-tbtn.small svg { width: 19px; height: 19px; }
.sfui-tbtn.on { background: rgba(192, 54, 44, 0.7); border-color: #ff8a7a; }
.sfui-tbtn.small { width: 44px; height: 44px; border-radius: 13px; }
.sfui-tbtn:active { transform: scale(0.96); }

/* ------------------------------------------------------------------ responsive */
@media (max-width: 1100px) {
  .sfui-flight { grid-template-columns: minmax(0, 1fr) 300px; }
}
@media (max-width: 860px) {
  .sfui-overlay { place-items: start center; }
  .sfui-overlay.center { place-items: center; }
  .sfui-menu { max-height: none; overflow: visible; }
  .sfui-menu-body { overflow: visible; padding: 14px 14px 16px; }
  .sfui-menu-head { padding: 14px 14px 8px; }
  .sfui-tabs { padding: 0 8px; position: sticky; top: 0; z-index: 2; background: rgba(13, 18, 26, 0.94); border-radius: 0; }
  .sfui-menu-foot { padding: 10px 14px 14px; flex-direction: column; align-items: flex-start; }
  .sfui-flight { grid-template-columns: minmax(0, 1fr); }
  .sfui-mlist, .sfui-settings { grid-template-columns: minmax(0, 1fr); }
  .sfui-flyhost { display: none; }
  .sfui-flybar { display: block; }
  .sfui-menu.has-flybar { margin-bottom: 84px; }
}
@media (max-width: 560px) {
  .sfui { font-size: 13px; }
  .sfui-aircraft { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .sfui-ac { display: grid; grid-template-columns: 74px minmax(0, 1fr); gap: 2px 10px; padding: 10px 12px; }
  .sfui-ac .sil { grid-row: span 3; height: 46px; }
  .sfui-ac .sil svg { height: 44px; }
  .sfui-ac .desc { -webkit-line-clamp: 2; min-height: 0; }
  .sfui-spawns { grid-template-columns: minmax(0, 1fr); }
  .sfui-brand h1 { font-size: 16px; letter-spacing: 0.06em; white-space: nowrap; }
  .sfui-brand p { font-size: 11.5px; }
  .sfui-menu-head .sfui-seg button { padding: 5px 9px; }
  .sfui-logo { width: 38px; height: 38px; }
  .sfui-tab { padding: 10px 10px 12px; font-size: 13.5px; }
  .sfui-tab svg { display: none; }
  .sfui-help .body { columns: 1; }
  .sfui-stats { gap: 6px; }
  .sfui-stat .v { font-size: 15px; }
  .sfui-crash, .sfui-results { padding: 20px 16px 18px; }
  .sfui-score { font-size: 34px; }
  .sfui-ann { min-width: 104px; font-size: 13px; padding: 5px 12px; }
  .sfui-mhud { gap: 9px; padding: 6px 12px 6px 7px; }
  .sfui-mhud .name { max-width: 34vw; font-size: 12px; }
  .sfui-set.wide input[type='range'] { width: 120px; }
  .sfui-seg .sl { display: none; }
  .sfui-seg .ss { display: inline; }
  .sfui-set .sfui-seg button { padding: 6px 10px; }
  /* the selected card's check badge (top right) keeps clear of the aircraft name */
  .sfui-ac .nm { padding-right: 24px; }
  .sfui-map.large .sfui-map-scale { bottom: 54px; }
  .sfui-map-legend { gap: 9px; font-size: 11.5px; }
}
@media (max-width: 400px) {
  .sfui-ac .nm { font-size: 13.5px; }
  .sfui-stat { padding: 9px 4px; }
  .sfui-stat .k { font-size: 10px; letter-spacing: 0.06em; }
}
/* below the 360 px target (small Androids, split screen): the menu header + body still fit */
@media (max-width: 359px) {
  .sfui-overlay { padding-left: max(8px, env(safe-area-inset-left)); padding-right: max(8px, env(safe-area-inset-right)); }
  .sfui-menu-head { gap: 10px; padding: 12px 12px 8px; }
  .sfui-logo { width: 32px; height: 32px; border-radius: 10px; }
  .sfui-logo svg { width: 22px; height: 22px; }
  .sfui-brand h1 { font-size: 15px; letter-spacing: 0.04em; }
  .sfui-menu-body { padding: 12px 10px 14px; }
  .sfui-tabs { padding: 0 4px; }
  .sfui-tab { padding: 10px 8px 12px; }
}
/* short desktop windows (laptops with browser chrome, 960×540): FLY moves into the always-visible
   footer row and the flight tab gets denser so the conditions + first-flight card stay in view */
@media (max-height: 760px) and (min-width: 861px) {
  .sfui-flyhost { display: none; }
  .sfui-menu-foot .sfui-fly-foot { display: inline-flex; }
  .sfui-menu-foot { padding: 8px 14px 10px 22px; }
  .sfui-menu-head { padding: 12px 22px 6px; }
  .sfui-logo { width: 38px; height: 38px; }
  .sfui-logo svg { width: 26px; height: 26px; }
  .sfui-brand h1 { font-size: 19px; }
  .sfui-tab { padding: 8px 14px 10px; }
  .sfui-menu-body { padding: 12px 22px 14px; }
  .sfui-flight { gap: 16px; }
  .sfui-col { gap: 12px; }
  .sfui-ac { padding: 9px 12px 9px; gap: 4px; }
  .sfui-ac .sil, .sfui-ac .sil svg { height: 40px; }
  .sfui-ac .desc { -webkit-line-clamp: 2; min-height: 2.6em; }
  .sfui-spawn { min-height: 36px; padding: 6px 10px; }
  .sfui-spawn-desc { min-height: 0; margin-top: 6px; }
  .sfui-panel { padding: 11px 14px; }
  .sfui-slider { margin-bottom: 8px; }
  .sfui-hintcard { padding: 9px 12px; }
  .sfui-hintcard li { margin: 2px 0; }
}
@media (max-height: 600px) and (min-width: 861px) {
  .sfui-menu-head { padding: 8px 22px 4px; }
  .sfui-logo { width: 32px; height: 32px; border-radius: 10px; }
  .sfui-logo svg { width: 22px; height: 22px; }
  .sfui-brand h1 { font-size: 17px; }
  .sfui-brand p { font-size: 11.5px; }
  .sfui-tab { padding: 6px 14px 8px; }
  .sfui-menu-body { padding: 10px 22px 12px; }
  .sfui-col { gap: 10px; }
  .sfui-sec-title { margin-bottom: 6px; }
  .sfui-panel { padding: 9px 14px; }
  .sfui-slider { margin-bottom: 4px; }
  .sfui-range-wrap, .sfui input[type='range'] { height: 26px; }
  .sfui-hintcard ol { font-size: 12px; }
}
/* short AND narrow desktop windows (960×540): one line of chips per aircraft card */
@media (max-height: 760px) and (min-width: 861px) and (max-width: 1100px) {
  .sfui-ac .sfui-chip.span { display: none; }
  .sfui-ac .nm { font-size: 13.5px; }
}
/* very short desktop windows: the first-flight card would be cut (the same hints show in flight) */
@media (max-height: 520px) and (min-width: 861px) {
  .sfui-hintcard { display: none; }
}
/* short windows: mission results / crash cards fit without scrolling */
@media (max-height: 640px) {
  .sfui-results { padding: 16px 22px 14px; }
  .sfui-results h2 { font-size: 20px; }
  .sfui-bigstars { margin: 6px 0 0; }
  .sfui-bigstars svg { width: 34px; height: 34px; }
  .sfui-bigstars svg:nth-child(2) { width: 42px; height: 42px; margin-top: -6px; }
  .sfui-score { font-size: 30px; line-height: 1.2; }
  .sfui-newbest { margin: 0 0 2px; }
  .sfui-break { margin: 8px 0 12px; }
  .sfui-break .r { padding: 5px 12px; font-size: 12.5px; }
  .sfui-results .sfui-btn, .sfui-crash .sfui-btn { min-height: 38px; }
  .sfui-results .sfui-actions + .sfui-actions { margin-top: 4px !important; }
  .sfui-crash { padding: 18px 22px 16px; }
  .sfui-crash .ci { width: 46px; height: 46px; margin-bottom: 6px; }
  .sfui-crash h2 { font-size: 24px; }
  .sfui-crash .reason { margin: 4px 0 12px; }
  .sfui-stats { margin-bottom: 12px; }
}
/* phone landscape / very short windows: results card in two columns (score | breakdown + actions) */
@media (max-height: 460px) and (min-width: 600px) {
  .sfui-results { width: min(780px, 100%); display: grid; grid-template-columns: minmax(200px, 0.8fr) minmax(0, 1.2fr); gap: 4px 22px; align-items: center; padding: 14px 18px 14px; }
  .sfui-results .sfui-break { margin: 0 0 10px; }
  .sfui-results .sfui-break .r { padding: 4px 12px; }
  .sfui-results .sfui-btn { min-height: 36px; }
  .sfui-crash { padding: 14px 20px 12px; }
  .sfui-crash .ci { width: 40px; height: 40px; margin-bottom: 4px; }
  .sfui-crash .ci svg { width: 22px; height: 22px; }
  .sfui-crash h2 { font-size: 21px; }
}
@media (prefers-reduced-motion: reduce) {
  .sfui *, .sfui *::before, .sfui *::after { animation: none !important; transition: none !important; }
  .sfui-ann.warning { animation: none !important; }
}
.sfui.reduced *, .sfui.reduced *::before, .sfui.reduced *::after { animation: none !important; transition: none !important; }
`;

/** Injects the stylesheet once; returns the <style> element. */
export function injectStyles(doc = document) {
  let el = doc.getElementById('sfui-styles');
  if (!el) {
    el = doc.createElement('style');
    el.id = 'sfui-styles';
    el.textContent = CSS;
    doc.head.appendChild(el);
  }
  return el;
}
