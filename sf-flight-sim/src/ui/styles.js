// All UI CSS, injected once into <head>. Everything is scoped under #ui-root / .sfui-*.
export const CSS = /* css */ `
#ui-root {
  --sf-orange: #c0362c;
  --sf-orange-hi: #e04a39;
  --sf-orange-glow: rgba(192, 54, 44, 0.55);
  --sf-glass: rgba(12, 17, 25, 0.74);
  --sf-glass-2: rgba(255, 255, 255, 0.045);
  --sf-glass-3: rgba(255, 255, 255, 0.08);
  --sf-line: rgba(255, 255, 255, 0.09);
  --sf-line-2: rgba(255, 255, 255, 0.16);
  --sf-text: #eaf0f6;
  --sf-dim: #9aa9ba;
  --sf-faint: #6b7a8d;
  --sf-green: #3ce37a;
  --sf-amber: #ffb020;
  --sf-red: #ff3b30;
  --sf-mono: ui-monospace, 'SF Mono', SFMono-Regular, 'JetBrains Mono', Menlo, Consolas, 'DejaVu Sans Mono', monospace;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  color: var(--sf-text);
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
  z-index: 10;
  user-select: none;
  -webkit-user-select: none;
}
#ui-root *, #ui-root *::before, #ui-root *::after { box-sizing: border-box; }
#ui-root button { font: inherit; color: inherit; }
#ui-root .sfui-hidden { display: none !important; }
#ui-root .sfui-layer { position: absolute; inset: 0; pointer-events: none; }
#ui-root .sfui-mono { font-family: var(--sf-mono); font-variant-numeric: tabular-nums; }
#ui-root svg { display: block; }

/* ---------- shared controls ---------- */
.sfui-h {
  display: flex; align-items: center; gap: 8px; margin: 0 0 12px;
  font-size: 11.5px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: var(--sf-dim);
}
.sfui-h::before { content: ''; width: 14px; height: 3px; border-radius: 2px; background: var(--sf-orange); }
.sfui-field { display: grid; gap: 8px; margin-bottom: 16px; }
.sfui-field-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 13.5px; }
.sfui-field-label { display: flex; align-items: center; gap: 8px; color: var(--sf-text); font-weight: 550; }
.sfui-field-label svg { width: 17px; height: 17px; color: var(--sf-dim); flex: none; }
.sfui-field-label small { color: var(--sf-faint); font-weight: 450; font-size: 11.5px; margin-left: 2px; }
.sfui-field-value { font-family: var(--sf-mono); font-size: 12.5px; color: var(--sf-text); background: var(--sf-glass-3);
  padding: 2px 8px; border-radius: 6px; min-width: 52px; text-align: center; }

.sfui-range { -webkit-appearance: none; appearance: none; width: 100%; height: 22px; background: transparent; margin: 0; cursor: pointer; pointer-events: auto; --p: 50%; }
.sfui-range:focus { outline: none; }
.sfui-range::-webkit-slider-runnable-track { height: 6px; border-radius: 4px;
  background: linear-gradient(90deg, var(--sf-orange) 0 var(--p), rgba(255,255,255,0.12) var(--p) 100%); }
.sfui-range::-moz-range-track { height: 6px; border-radius: 4px; background: rgba(255,255,255,0.12); }
.sfui-range::-moz-range-progress { height: 6px; border-radius: 4px; background: var(--sf-orange); }
.sfui-range::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 18px; margin-top: -6px; border-radius: 50%;
  background: #fff; border: 3px solid var(--sf-orange); box-shadow: 0 2px 8px rgba(0,0,0,0.45); transition: transform .12s; }
.sfui-range::-moz-range-thumb { width: 14px; height: 14px; border-radius: 50%; background: #fff; border: 3px solid var(--sf-orange); }
.sfui-range:hover::-webkit-slider-thumb, .sfui-range:focus-visible::-webkit-slider-thumb { transform: scale(1.15); }
.sfui-range.sfui-time::-webkit-slider-runnable-track {
  background: linear-gradient(90deg, #0b1530 0%, #1d2c5a 18%, #f08a4b 26%, #8cc8ff 36%, #6fb6ff 60%, #ffb35c 77%, #e0503a 82%, #2a2350 88%, #0b1530 100%); }
.sfui-range.sfui-time::-moz-range-track {
  background: linear-gradient(90deg, #0b1530 0%, #1d2c5a 18%, #f08a4b 26%, #8cc8ff 36%, #6fb6ff 60%, #ffb35c 77%, #e0503a 82%, #2a2350 88%, #0b1530 100%); }
.sfui-range.sfui-time::-moz-range-progress { background: transparent; }

.sfui-seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: 11px; background: rgba(255,255,255,0.06); border: 1px solid var(--sf-line); pointer-events: auto; }
.sfui-seg button { border: 0; background: transparent; padding: 6px 11px; border-radius: 8px; font-size: 12.5px; font-weight: 600;
  color: var(--sf-dim); cursor: pointer; transition: background .15s, color .15s; white-space: nowrap; }
.sfui-seg button:hover { color: var(--sf-text); background: rgba(255,255,255,0.06); }
.sfui-seg button.on { background: var(--sf-orange); color: #fff; box-shadow: 0 4px 14px -4px var(--sf-orange-glow); }

.sfui-switch { position: relative; width: 42px; height: 24px; flex: none; border-radius: 12px; border: 1px solid var(--sf-line-2);
  background: rgba(255,255,255,0.08); cursor: pointer; transition: background .15s; pointer-events: auto; padding: 0; }
.sfui-switch::after { content: ''; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%;
  background: #cfd8e3; transition: transform .18s, background .18s; }
.sfui-switch.on { background: var(--sf-orange); border-color: transparent; }
.sfui-switch.on::after { transform: translateX(18px); background: #fff; }

.sfui-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 1px solid var(--sf-line-2);
  background: rgba(255,255,255,0.07); color: var(--sf-text); padding: 10px 16px; border-radius: 12px; font-size: 14px; font-weight: 650;
  cursor: pointer; pointer-events: auto; transition: background .15s, border-color .15s, transform .1s; }
.sfui-btn:hover { background: rgba(255,255,255,0.12); border-color: rgba(255,255,255,0.25); }
.sfui-btn:active { transform: translateY(1px); }
.sfui-btn svg { width: 18px; height: 18px; }
.sfui-btn.primary { background: linear-gradient(180deg, #d8432f, #b02e24); border-color: rgba(255,255,255,0.14);
  box-shadow: 0 10px 26px -10px var(--sf-orange-glow), inset 0 1px 0 rgba(255,255,255,0.22); }
.sfui-btn.primary:hover { background: linear-gradient(180deg, #e44f3a, #bf3428); }
#ui-root :focus-visible { outline: 2px solid #ffb4aa; outline-offset: 2px; }
kbd.sfui-kbd { display: inline-flex; align-items: center; justify-content: center; min-width: 26px; height: 24px; padding: 0 7px;
  border-radius: 6px; font: 600 11.5px var(--sf-mono); color: var(--sf-text); background: linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.06));
  border: 1px solid rgba(255,255,255,0.14); border-bottom-width: 2px; }

/* ---------- start menu ---------- */
.sfui-start { position: absolute; inset: 0; pointer-events: auto; overflow-y: auto; overscroll-behavior: contain;
  display: flex; align-items: center; justify-content: center; padding: 28px;
  background:
    radial-gradient(120% 90% at 85% 15%, rgba(192,54,44,0.10), transparent 55%),
    linear-gradient(100deg, rgba(5,8,13,0.92) 0%, rgba(6,10,16,0.78) 45%, rgba(6,10,16,0.45) 100%);
  animation: sfui-fade .35s ease-out; }
.sfui-start-panel { width: min(1180px, 100%); display: grid; gap: 22px; margin: auto; }
.sfui-start-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.sfui-brand { display: flex; align-items: center; gap: 16px; }
.sfui-logo { width: 58px; height: 58px; border-radius: 16px; display: grid; place-items: center; flex: none;
  background: linear-gradient(160deg, #d9432f, #8e2219); box-shadow: 0 12px 30px -10px var(--sf-orange-glow), inset 0 1px 0 rgba(255,255,255,.25); }
.sfui-logo svg { width: 40px; height: 40px; color: #fff; }
.sfui-title { margin: 0; font-size: clamp(28px, 4.4vw, 48px); line-height: 1; font-weight: 850; letter-spacing: 0.055em; }
.sfui-title span { color: var(--sf-orange-hi); }
.sfui-subtitle { margin: 8px 0 0; color: var(--sf-dim); font-size: clamp(13px, 1.4vw, 15.5px); letter-spacing: 0.01em; }
.sfui-subtitle b { color: var(--sf-text); font-weight: 600; }
.sfui-start-grid { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(300px, 1fr); gap: 18px; align-items: start; }
.sfui-panel { background: var(--sf-glass); border: 1px solid var(--sf-line); border-radius: 22px; padding: 22px;
  backdrop-filter: blur(18px) saturate(140%); -webkit-backdrop-filter: blur(18px) saturate(140%);
  box-shadow: 0 30px 80px -30px rgba(0,0,0,0.7); }
.sfui-panel + .sfui-panel { margin-top: 18px; }

.sfui-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 24px; }
.sfui-card { position: relative; display: flex; flex-direction: column; text-align: left; gap: 0; padding: 0; overflow: hidden;
  border-radius: 16px; border: 1px solid var(--sf-line); background: var(--sf-glass-2); cursor: pointer; pointer-events: auto;
  transition: border-color .15s, transform .15s, background .15s, box-shadow .15s; }
.sfui-card:hover { border-color: var(--sf-line-2); background: rgba(255,255,255,0.07); transform: translateY(-2px); }
.sfui-card.on { border-color: var(--sf-orange); background: linear-gradient(180deg, rgba(192,54,44,0.16), rgba(192,54,44,0.04));
  box-shadow: 0 0 0 1px var(--sf-orange) inset, 0 16px 36px -16px var(--sf-orange-glow); }
.sfui-card-art { height: 96px; display: grid; place-items: center; position: relative;
  background: radial-gradient(60% 80% at 50% 60%, rgba(255,255,255,0.09), transparent 70%),
    repeating-linear-gradient(90deg, transparent 0 23px, rgba(255,255,255,0.035) 23px 24px); border-bottom: 1px solid var(--sf-line); }
.sfui-sil { width: 78px; height: 78px; color: #d7e0ea; filter: drop-shadow(0 6px 10px rgba(0,0,0,0.5)); transition: color .15s, transform .25s; transform: rotate(-35deg); }
.sfui-card.on .sfui-sil { color: #fff; transform: rotate(-35deg) scale(1.06); }
.sfui-card-check { position: absolute; top: 10px; right: 10px; width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--sf-line-2); }
.sfui-card.on .sfui-card-check { background: var(--sf-orange); border-color: var(--sf-orange);
  box-shadow: inset 0 0 0 3px #1b1111; }
.sfui-card-body { padding: 12px 14px 14px; display: grid; gap: 5px; }
.sfui-card-title { font-size: 15px; font-weight: 750; letter-spacing: 0.01em; }
.sfui-card-tag { font-size: 11.5px; color: var(--sf-orange-hi); font-weight: 650; letter-spacing: 0.02em; }
.sfui-card-desc { font-size: 12.5px; color: var(--sf-dim); line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; min-height: 3.9em; }
.sfui-card-stats { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 4px; }
.sfui-chip { font: 600 10.5px var(--sf-mono); padding: 3px 6px; border-radius: 6px; background: rgba(255,255,255,0.07); color: var(--sf-text); }
.sfui-chip i { font-style: normal; color: var(--sf-faint); margin-right: 3px; }
.sfui-chip-unit { font: 700 10px var(--sf-mono); color: var(--sf-faint); align-self: center; }

.sfui-spawns { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 8px; }
.sfui-spawn { display: flex; align-items: center; gap: 11px; padding: 8px 11px; border-radius: 13px; border: 1px solid var(--sf-line);
  background: var(--sf-glass-2); cursor: pointer; text-align: left; pointer-events: auto; transition: border-color .15s, background .15s; min-width: 0; }
.sfui-spawn:hover { background: rgba(255,255,255,0.07); border-color: var(--sf-line-2); }
.sfui-spawn.on { border-color: var(--sf-orange); background: rgba(192,54,44,0.13); }
.sfui-spawn-ico { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; flex: none; background: rgba(255,255,255,0.07); color: var(--sf-dim); }
.sfui-spawn.on .sfui-spawn-ico { background: var(--sf-orange); color: #fff; }
.sfui-spawn-ico svg { width: 20px; height: 20px; }
.sfui-spawn-txt { display: grid; gap: 2px; min-width: 0; }
.sfui-spawn-txt b { font-size: 13.5px; font-weight: 680; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sfui-spawn-txt small { font-size: 11.5px; color: var(--sf-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.sfui-fly { width: 100%; height: 58px; margin-top: 6px; border-radius: 16px; font-size: 21px; font-weight: 850; letter-spacing: 0.18em; gap: 12px; }
.sfui-fly:focus-visible { outline: 2px solid rgba(255,255,255,0.6); outline-offset: 3px; }
.sfui-fly svg { width: 22px; height: 22px; }
.sfui-fly-hint { display: flex; justify-content: space-between; gap: 8px; margin-top: 10px; font-size: 11.5px; color: var(--sf-faint); }
.sfui-quick { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--sf-line); font-size: 11.5px; line-height: 1.6; color: var(--sf-faint); }
.sfui-settings-grid { display: grid; grid-template-columns: 1fr; gap: 0; }
.sfui-field-inline { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; font-size: 13.5px; flex-wrap: wrap; }

/* ---------- pause menu ---------- */
.sfui-modal { position: absolute; inset: 0; pointer-events: auto; display: flex; align-items: center; justify-content: center; padding: 20px;
  background: radial-gradient(80% 80% at 50% 50%, rgba(5,8,12,0.35), rgba(5,8,12,0.75)); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
  animation: sfui-fade .2s ease-out; overflow-y: auto; }
.sfui-modal .sfui-panel { width: min(480px, 100%); max-height: calc(100% - 8px); overflow-y: auto; animation: sfui-pop .22s cubic-bezier(.2,.9,.3,1.2); }
.sfui-modal .sfui-panel.wide { width: min(640px, 100%); }
.sfui-modal-head { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
.sfui-modal-head h2 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; flex: 1; }
.sfui-modal-head .sfui-badge { width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center; background: var(--sf-orange); }
.sfui-modal-head .sfui-badge svg { width: 18px; height: 18px; color: #fff; }
.sfui-iconbtn { width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center; border: 1px solid var(--sf-line-2);
  background: rgba(255,255,255,0.06); cursor: pointer; pointer-events: auto; padding: 0; }
.sfui-iconbtn:hover { background: rgba(255,255,255,0.12); }
.sfui-iconbtn svg { width: 18px; height: 18px; }
.sfui-menu-list { display: grid; gap: 8px; }
.sfui-menu-btn { justify-content: flex-start; padding: 13px 16px; font-size: 15px; border-radius: 14px; }
.sfui-menu-btn span { flex: 1; text-align: left; }
.sfui-menu-btn kbd { opacity: .85; }
.sfui-menu-sub { font-size: 12px; color: var(--sf-faint); text-align: center; margin-top: 14px; }

.sfui-help-group { margin-bottom: 16px; }
.sfui-help-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 7px 0; border-bottom: 1px solid rgba(255,255,255,0.05); font-size: 13.5px; }
.sfui-help-row:last-child { border-bottom: 0; }
.sfui-help-keys { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; }

/* ---------- crash ---------- */
.sfui-crash { position: absolute; inset: 0; pointer-events: auto; display: flex; align-items: center; justify-content: center; padding: 20px;
  background: radial-gradient(70% 70% at 50% 50%, rgba(90,8,4,0.25), rgba(12,2,2,0.82)); animation: sfui-fade .5s ease-out; }
.sfui-crash .sfui-panel { width: min(460px, 100%); text-align: center; border-color: rgba(255,59,48,0.35); animation: sfui-pop .35s cubic-bezier(.2,.9,.3,1.2); }
.sfui-crash-ico { width: 64px; height: 64px; margin: 0 auto 12px; border-radius: 50%; display: grid; place-items: center;
  background: rgba(255,59,48,0.14); color: var(--sf-red); box-shadow: 0 0 0 8px rgba(255,59,48,0.06); }
.sfui-crash-ico svg { width: 32px; height: 32px; }
.sfui-crash h2 { margin: 0; font-size: 34px; font-weight: 900; letter-spacing: 0.3em; text-transform: uppercase; padding-left: .3em; }
.sfui-crash-reason { margin: 10px 0 4px; font-size: 16px; font-weight: 600; }
.sfui-crash-sub { margin: 0 0 18px; font-size: 13px; color: var(--sf-dim); }
.sfui-crash-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 20px; }
.sfui-stat { background: rgba(255,255,255,0.05); border: 1px solid var(--sf-line); border-radius: 12px; padding: 10px; }
.sfui-stat small { display: block; font-size: 11px; color: var(--sf-dim); letter-spacing: .04em; margin-bottom: 3px; }
.sfui-stat b { font: 700 18px var(--sf-mono); }
.sfui-crash-actions { display: grid; grid-template-columns: 1.4fr 1fr; gap: 8px; }

/* ---------- toasts / warnings / fps ---------- */
.sfui-toasts { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 8px; z-index: 5; width: max-content; max-width: calc(100vw - 24px); }
.sfui-toast { display: flex; align-items: center; gap: 10px; padding: 9px 16px 9px 12px; border-radius: 999px; font-size: 13.5px; font-weight: 620;
  background: rgba(12,17,25,0.8); border: 1px solid var(--sf-line); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 10px 30px -12px rgba(0,0,0,0.7); animation: sfui-toast-in .28s cubic-bezier(.2,.9,.3,1.2); transition: opacity .35s, transform .35s; }
.sfui-toast.out { opacity: 0; transform: translateY(-8px) scale(.97); }
.sfui-toast i { width: 9px; height: 9px; border-radius: 50%; background: var(--c, var(--sf-green)); box-shadow: 0 0 10px var(--c, var(--sf-green)); flex: none; }
.sfui-toast b { font-family: var(--sf-mono); font-weight: 700; }
.sfui-toast em { font-style: normal; color: var(--c, var(--sf-green)); font-weight: 750; }

.sfui-warns { position: absolute; left: 50%; top: 17%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 6px; }
.sfui-warn { padding: 5px 18px; border-radius: 8px; font: 800 22px/1.2 system-ui, sans-serif; letter-spacing: 0.14em; border: 2px solid;
  text-shadow: 0 1px 2px rgba(0,0,0,.5); white-space: nowrap; }
.sfui-warn.warning { color: #fff; background: rgba(215, 28, 18, 0.88); border-color: #ff6a60; animation: sfui-blink 0.9s steps(1) infinite; }
.sfui-warn.caution { color: var(--sf-amber); background: rgba(10, 10, 10, 0.6); border-color: var(--sf-amber); font-size: 18px; }

.sfui-fps { position: absolute; top: 12px; left: 12px; padding: 4px 8px; border-radius: 7px; font: 600 11px var(--sf-mono);
  color: var(--sf-dim); background: rgba(8,12,18,0.55); border: 1px solid var(--sf-line); }
.sfui-fps b { color: var(--sf-text); }

.sfui-hudcv { position: absolute; pointer-events: none; }

/* ---------- maps ---------- */
.sfui-minimap { position: absolute; top: 14px; right: 14px; border-radius: 18px; overflow: hidden; pointer-events: auto; cursor: zoom-in;
  border: 1px solid var(--sf-line-2); box-shadow: 0 16px 40px -18px rgba(0,0,0,0.85); background: #0c243e; }
.sfui-minimap canvas { display: block; width: 100%; height: 100%; }
.sfui-bigmap { position: absolute; inset: 0; pointer-events: auto; display: flex; align-items: center; justify-content: center; padding: 3vh 3vw;
  background: rgba(4,7,11,0.55); animation: sfui-fade .2s ease-out; }
.sfui-bigmap .sfui-panel { width: 100%; height: 100%; max-width: 1400px; display: flex; flex-direction: column; padding: 14px; gap: 10px; }
.sfui-bigmap-head { display: flex; align-items: center; gap: 10px; }
.sfui-bigmap-head h2 { margin: 0 6px 0 4px; font-size: 16px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; }
.sfui-bigmap-head .sfui-hint { flex: 1; font-size: 12px; color: var(--sf-faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sfui-bigmap-cv { position: relative; flex: 1; border-radius: 14px; overflow: hidden; cursor: grab; background: #0c243e; min-height: 0; touch-action: none; }
.sfui-bigmap-cv:active { cursor: grabbing; }
.sfui-bigmap-cv canvas { position: absolute; inset: 0; width: 100%; height: 100%; }

/* ---------- touch ---------- */
.sfui-touch { position: absolute; inset: 0; pointer-events: none; }
.sfui-joy { position: absolute; left: 22px; bottom: 22px; width: 156px; height: 156px; border-radius: 50%; pointer-events: auto; touch-action: none;
  background: radial-gradient(circle, rgba(255,255,255,0.05) 0 55%, rgba(255,255,255,0.10) 56% 57%, rgba(255,255,255,0.04) 58%);
  border: 1.5px solid rgba(255,255,255,0.18); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
.sfui-joy::before, .sfui-joy::after { content: ''; position: absolute; background: rgba(255,255,255,0.12); }
.sfui-joy::before { left: 50%; top: 14px; bottom: 14px; width: 1px; }
.sfui-joy::after { top: 50%; left: 14px; right: 14px; height: 1px; }
.sfui-joy-knob { position: absolute; left: 50%; top: 50%; width: 64px; height: 64px; margin: -32px 0 0 -32px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #ef6a57, var(--sf-orange) 60%, #8e2219); box-shadow: 0 8px 20px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,.3); z-index: 1; }
.sfui-thr { position: absolute; right: 22px; bottom: 22px; width: 62px; height: 200px; border-radius: 18px; pointer-events: auto; touch-action: none;
  background: rgba(12,17,25,0.55); border: 1.5px solid rgba(255,255,255,0.18); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); overflow: hidden; }
.sfui-thr-fill { position: absolute; left: 0; right: 0; bottom: 0; background: linear-gradient(0deg, rgba(192,54,44,0.55), rgba(224,74,57,0.25)); }
.sfui-thr-handle { position: absolute; left: 6px; right: 6px; height: 26px; margin-bottom: -13px; border-radius: 9px; background: #eef2f6;
  box-shadow: 0 4px 10px rgba(0,0,0,.5); display: grid; place-items: center; font: 700 11px var(--sf-mono); color: #1a2330; }
.sfui-thr-label { position: absolute; top: 8px; left: 0; right: 0; text-align: center; font: 700 10px var(--sf-mono); color: var(--sf-dim); letter-spacing: .1em; }
.sfui-tbtns { position: absolute; right: 96px; bottom: 22px; display: grid; grid-template-columns: repeat(2, 58px); gap: 8px; pointer-events: none; }
.sfui-tbtn { height: 46px; border-radius: 13px; border: 1.5px solid rgba(255,255,255,0.18); background: rgba(12,17,25,0.6); color: var(--sf-text);
  font: 750 11.5px system-ui, sans-serif; letter-spacing: .03em; white-space: nowrap; pointer-events: auto; touch-action: none; display: grid; place-items: center; padding: 0;
  backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
.sfui-tbtn svg { width: 20px; height: 20px; }
.sfui-tbtn.on, .sfui-tbtn:active { background: var(--sf-orange); border-color: transparent; }
.sfui-tbtn.gear-down { border-color: var(--sf-green); color: var(--sf-green); }
.sfui-tbtn.gear-transit { border-color: var(--sf-red); color: var(--sf-red); }
.sfui-ttop { position: absolute; top: 12px; left: 12px; display: flex; gap: 8px; pointer-events: none; }
.sfui-ttop .sfui-tbtn { width: 44px; height: 44px; }

/* low-effects mode (quality low / touch devices): no backdrop blur, more opaque glass */
#ui-root.sfui-lowfx .sfui-panel, #ui-root.sfui-lowfx .sfui-toast, #ui-root.sfui-lowfx .sfui-modal,
#ui-root.sfui-lowfx .sfui-joy, #ui-root.sfui-lowfx .sfui-thr, #ui-root.sfui-lowfx .sfui-tbtn {
  backdrop-filter: none; -webkit-backdrop-filter: none; }
#ui-root.sfui-lowfx .sfui-panel { background: rgba(12,17,25,0.9); }
#ui-root.sfui-lowfx .sfui-toast { background: rgba(12,17,25,0.92); }
#ui-root.sfui-lowfx .sfui-modal { background: rgba(5,8,12,0.72); }

@keyframes sfui-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes sfui-pop { from { opacity: 0; transform: translateY(8px) scale(.97); } to { opacity: 1; transform: none; } }
@keyframes sfui-toast-in { from { opacity: 0; transform: translateY(-10px) scale(.95); } to { opacity: 1; transform: none; } }
@keyframes sfui-blink { 0% { opacity: 1; } 50% { opacity: .35; } }

@media (max-height: 840px) and (min-width: 641px) {
  .sfui-start { padding: 18px 28px; }
  .sfui-start-panel { gap: 16px; }
  .sfui-panel { padding: 18px; }
  .sfui-panel + .sfui-panel { margin-top: 14px; }
  .sfui-card-art { height: 74px; }
  .sfui-sil { width: 60px; height: 60px; }
  .sfui-card-desc { -webkit-line-clamp: 2; min-height: 2.6em; }
  .sfui-cards { margin-bottom: 18px; }
  .sfui-logo { width: 50px; height: 50px; }
  .sfui-title { font-size: clamp(26px, 3.6vw, 40px); }
  .sfui-field { margin-bottom: 12px; }
  .sfui-quick { margin-top: 12px; padding-top: 10px; }
}
@media (max-width: 980px) {
  .sfui-start-grid { grid-template-columns: 1fr; }
  .sfui-start { align-items: flex-start; }
}
@media (max-width: 640px) {
  .sfui-start { padding: 16px 16px 24px; }
  .sfui-start-panel { gap: 14px; }
  .sfui-panel { padding: 16px; border-radius: 18px; }
  .sfui-cards { grid-template-columns: 1fr; gap: 8px; margin-bottom: 18px; }
  .sfui-card { flex-direction: row; align-items: stretch; }
  .sfui-card-art { height: auto; width: 92px; flex: none; border-bottom: 0; border-right: 1px solid var(--sf-line); }
  .sfui-sil { width: 60px; height: 60px; }
  .sfui-card-desc { -webkit-line-clamp: 2; min-height: 0; }
  .sfui-spawns { grid-template-columns: 1fr; }
  .sfui-logo { width: 46px; height: 46px; border-radius: 13px; }
  .sfui-logo svg { width: 32px; height: 32px; }
  .sfui-warn { font-size: 17px; padding: 4px 12px; }
  .sfui-warn.caution { font-size: 14px; }
  .sfui-toast { font-size: 12.5px; }
  .sfui-bigmap { padding: 8px; }
  .sfui-bigmap-head .sfui-hint { display: none; }
  .sfui-fly-hint span:first-child { display: none; }
}
`;

export function injectStyles() {
  if (document.getElementById('sfui-styles')) return;
  const style = document.createElement('style');
  style.id = 'sfui-styles';
  style.textContent = CSS;
  document.head.appendChild(style);
}
