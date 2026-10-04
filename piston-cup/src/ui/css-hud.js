// In-race HUD + overlay (countdown, flags, toasts, radio).
export const cssHud = /* css */ `
.pc-ui .pc-hud > div { position:absolute; }
.pc-ui .pc-hud, .pc-ui .pc-ovl { text-shadow:0 .06em .3em rgba(0,0,0,.55); }
.pc-ui .pc-hud .nb { font-size:1em; }

/* ------------------------------------------------------------ standings tower (top-left) */
.pc-ui .hud-tl { left:1.2em; top:1.1em; }
.pc-ui .tw { width:17.6em; filter:drop-shadow(0 .2em .5em rgba(0,0,0,.5)); }
.pc-ui .tw-h { display:flex; align-items:center; gap:.6em; height:2.15em; padding:0 1.4em 0 .9em; background:linear-gradient(90deg, var(--red3), var(--red) 40%, var(--red2));
  font-family:var(--f-disp); font-weight:900; font-style:italic; text-transform:uppercase; letter-spacing:.14em; font-size:.82em; clip-path:polygon(0 0,100% 0,calc(100% - .8em) 100%,0 100%); }
.pc-ui .tw-flag { width:.45em; height:1.2em; background:var(--good); transform:skewX(-14deg); box-shadow:0 0 .6em currentColor; color:var(--good); }
.pc-ui .tw-flag[data-flag="yellow"] { background:var(--yel); color:var(--yel); } .pc-ui .tw-flag[data-flag="red"] { background:#ff2a2a; color:#ff2a2a; }
.pc-ui .tw-flag[data-flag="white"], .pc-ui .tw-flag[data-flag="checkered"] { background:#fff; color:#fff; }
.pc-ui .tw-lap { margin-left:auto; font-family:var(--f-cond); font-style:normal; font-weight:800; letter-spacing:.1em; font-variant-numeric:tabular-nums; }
.pc-ui .tw-rows { display:flex; flex-direction:column; }
.pc-ui .tw-r { display:grid; grid-template-columns:1.9em auto 1fr auto; align-items:center; gap:.55em; height:1.78em; padding:0 1.1em 0 0; font-size:.9em;
  background:linear-gradient(90deg, rgba(6,9,17,.9), rgba(8,12,22,.76)); border-bottom:1px solid rgba(255,255,255,.08); clip-path:polygon(0 0,100% 0,calc(100% - .7em) 100%,0 100%); }
.pc-ui .tw-r .p { align-self:stretch; display:flex; align-items:center; justify-content:center; background:rgba(255,255,255,.14); font-family:var(--f-num); font-style:italic; font-weight:900; font-size:1.02em; }
.pc-ui .tw-r:first-child .p { background:var(--yel); color:#14110a; }
.pc-ui .tw-r .nb.sm { height:1.25em; font-size:.92em; }
.pc-ui .tw-r .n { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:800; letter-spacing:.05em; font-size:.98em; }
.pc-ui .tw-r .g { font-variant-numeric:tabular-nums; color:#c9d9f7; font-size:.92em; font-weight:700; text-align:right; letter-spacing:.02em; }
.pc-ui .tw-r.me { background:linear-gradient(90deg,#ffe36a,#ffc20e 60%,#ffb000); color:#14110a; text-shadow:none; }
.pc-ui .tw-r.me .p { background:#14110a; color:var(--yel); } .pc-ui .tw-r.me .g { color:#14110a; }
.pc-ui .tw-r.cut { margin-top:.4em; }
.pc-ui .tw-r.pit .g { color:var(--yel); } .pc-ui .tw-r.me.pit .g { color:#7a2c00; }
.pc-ui .tw-r.out { opacity:.55; } .pc-ui .tw-r.out .g { color:var(--bad); }

/* ------------------------------------------------------------ lap plate (top-centre) */
.pc-ui .hud-tc { left:50%; top:1.1em; transform:translateX(-50%); }
.pc-ui .hud-btns { position:absolute; left:calc(100% + .9em); top:0; display:none; gap:.4em; pointer-events:auto; }
.pc-ui.touch .hud-btns { display:flex; }
.pc-ui .hud-btns button { height:2.6em; min-width:2.8em; padding:0 .8em; font-family:var(--f-disp); font-weight:900; font-style:italic; letter-spacing:.1em; background:rgba(5,8,15,.85); box-shadow:inset 0 0 0 1px rgba(255,255,255,.3); clip-path:polygon(.4em 0,100% 0,calc(100% - .4em) 100%,0 100%); }
.pc-ui .lp { position:relative; display:flex; align-items:center; gap:1.4em; height:3.1em; padding:0 2.4em 0 1.9em; background:linear-gradient(180deg, rgba(10,15,27,.9), rgba(5,8,15,.88)); clip-path:polygon(1em 0,calc(100% - 1em) 0,100% 100%,0 100%); filter:drop-shadow(0 .2em .5em rgba(0,0,0,.5)); }
.pc-ui .lp-a { display:flex; align-items:baseline; gap:.5em; }
.pc-ui .lp-k { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; letter-spacing:.16em; font-size:.82em; color:#fff; background:var(--red); padding:.15em .8em .15em .6em; align-self:center; clip-path:polygon(0 0,100% 0,calc(100% - .4em) 100%,0 100%); }
.pc-ui .lp-n { font-family:var(--f-num); font-style:italic; font-weight:900; font-size:2.1em; line-height:1; font-variant-numeric:tabular-nums; }
.pc-ui .lp-of { font-family:var(--f-num); font-style:italic; font-size:1.1em; color:#aab6cd; font-weight:700; }
.pc-ui .lp-b { display:flex; flex-direction:column; align-items:flex-end; line-height:1.05; padding-left:1.2em; border-left:1px solid rgba(255,255,255,.2); }
.pc-ui .lp-ck { font-size:.58em; letter-spacing:.3em; text-transform:uppercase; color:var(--dim); }
.pc-ui .lp-clk { font-family:var(--f-num); font-style:italic; font-size:1.2em; font-variant-numeric:tabular-nums; }
.pc-ui .lp-strip { position:absolute; left:0; right:0; bottom:0; height:.28em; background:var(--good); }
.pc-ui .lp[data-flag="yellow"] .lp-strip { background:var(--yel); animation:pc-flash 1s steps(1) infinite; }
.pc-ui .lp[data-flag="red"] .lp-strip { background:#ff2a2a; } .pc-ui .lp[data-flag="white"] .lp-strip { background:#fff; }
.pc-ui .lp[data-flag="checkered"] .lp-strip { background:repeating-linear-gradient(90deg,#fff 0 .5em,#111 .5em 1em); }
.pc-ui .lp[data-flag="blue"] .lp-strip { background:var(--blue3); } .pc-ui .lp[data-flag="black"] .lp-strip { background:#000; box-shadow:0 0 0 1px #fff inset; }
.pc-ui .lp.final .lp-k { background:#fff; color:#14110a; }
.pc-ui .lp.final .lp-n { color:var(--yel); }
.pc-ui .is-tt .lp-of, .pc-ui .is-tt .hud-tl, .pc-ui .is-tt .hud-br, .pc-ui .is-tt .gp { display:none; }
@keyframes pc-flash { 50% { opacity:.25; } }

/* ------------------------------------------------------------ top-right: minimap + timing */
.pc-ui .hud-tr { right:1.2em; top:1.1em; width:16.6em; display:flex; flex-direction:column; gap:.4em; filter:drop-shadow(0 .2em .5em rgba(0,0,0,.5)); }
.pc-ui .mm { position:relative; padding:.45em .5em .35em; background:linear-gradient(180deg, rgba(10,15,27,.88), rgba(5,8,15,.84)); clip-path:polygon(.9em 0,100% 0,100% 100%,0 100%,0 .9em); }
.pc-ui .mm-svg { display:block; width:100%; height:auto; aspect-ratio:232 / 112; overflow:visible; }
.pc-ui .mm-t { position:absolute; left:.8em; top:.35em; font-size:.62em; letter-spacing:.34em; color:var(--dim); font-weight:800; }
.pc-ui .mm-out { fill:none; stroke:rgba(0,0,0,.8); stroke-width:8; stroke-linejoin:round; }
.pc-ui .mm-in { fill:none; stroke:#d6dfef; stroke-width:4; stroke-linejoin:round; }
.pc-ui .mm-pit { fill:none; stroke:var(--yel); stroke-width:1.8; stroke-dasharray:3 2; opacity:.95; }
.pc-ui .mm-sf { stroke:#fff; stroke-width:2.6; }
.pc-ui .mm-dots .dot { stroke:#000; stroke-width:.9; }
.pc-ui .dot-ring { fill:none; stroke:#fff; stroke-width:1.6; animation:pc-ring 1.4s ease-out infinite; transform-box:fill-box; transform-origin:center; }
.pc-ui .dot-me { fill:var(--red3); stroke:#fff; stroke-width:1.8; }
@keyframes pc-ring { from { transform:scale(.5); opacity:1; } to { transform:scale(1.5); opacity:0; } }
.pc-ui .tb { display:flex; flex-direction:column; gap:.18em; }
.pc-ui .tb-r { display:flex; align-items:center; gap:.7em; height:1.95em; padding:0 .9em; background:linear-gradient(90deg, rgba(10,15,27,.9), rgba(5,8,15,.84)); font-size:.92em; clip-path:polygon(0 0,100% 0,calc(100% - .6em) 100%,0 100%); position:relative; }
.pc-ui .tb-r::before { content:''; position:absolute; left:0; top:0; bottom:0; width:.3em; background:#8d9ab3; }
.pc-ui .tb-r.cur::before { background:var(--red3); } .pc-ui .tb-r.best::before { background:var(--purple); } .pc-ui .tb-r.last::before { background:var(--blue3); }
.pc-ui .tb-r .k { width:2.6em; font-size:.78em; letter-spacing:.22em; text-transform:uppercase; color:var(--dim); font-weight:800; padding-left:.3em; }
.pc-ui .tb-r .v { margin-left:auto; font-family:var(--f-num); font-style:italic; font-weight:900; font-variant-numeric:tabular-nums; font-size:1.18em; letter-spacing:.02em; }
.pc-ui .tb-r.best .v { color:var(--purple); }
.pc-ui .tb-r.last .d { font-style:normal; font-size:.74em; color:#ff9aa6; min-width:3.8em; text-align:right; font-variant-numeric:tabular-nums; order:2; }
.pc-ui .tb-r.last .v { margin-left:auto; }
.pc-ui .tb-r.last.pb .d { color:var(--purple); }
.pc-ui .gp { display:flex; flex-direction:column; gap:.18em; }
.pc-ui .gp-r { display:flex; align-items:center; gap:.55em; height:1.95em; padding:0 .9em; background:linear-gradient(90deg, rgba(10,15,27,.9), rgba(5,8,15,.84)); font-size:.9em; clip-path:polygon(0 0,100% 0,calc(100% - .6em) 100%,0 100%); }
.pc-ui .gp-r .ar { font-size:.75em; width:1.1em; text-align:center; }
.pc-ui .gp-r.ahead .ar { color:var(--red3); } .pc-ui .gp-r.behind .ar { color:var(--blue3); }
.pc-ui .gp-r .nb.sm { height:1.2em; min-width:1.8em; font-size:.82em; }
.pc-ui .gp-r.none .nb { visibility:hidden; }
.pc-ui .gp-r .gn { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:.85em; font-weight:800; letter-spacing:.05em; }
.pc-ui .gp-r .gv { font-family:var(--f-num); font-style:italic; font-weight:900; font-variant-numeric:tabular-nums; font-size:1.1em; }

/* ------------------------------------------------------------ bottom-left: tyres / damage / fuel / draft */
.pc-ui .hud-bl { left:1.2em; bottom:1.1em; filter:drop-shadow(0 .2em .5em rgba(0,0,0,.5)); }
.pc-ui .st { display:flex; flex-direction:column; gap:.55em; padding:.7em .9em .75em; background:linear-gradient(180deg, rgba(10,15,27,.9), rgba(5,8,15,.86)); clip-path:polygon(0 0,calc(100% - .9em) 0,100% .9em,100% 100%,0 100%); width:15.6em; }
.pc-ui .st-car { display:grid; grid-template-columns:3.2em 1fr 3.2em; grid-template-rows:4.1em 4.1em; gap:.25em .2em; align-items:stretch; }
.pc-ui .dm { grid-column:2; grid-row:1 / span 2; width:100%; height:100%; padding:0 .3em; }
.pc-ui .dm-body { fill:#1c2740; stroke:rgba(255,255,255,.55); stroke-width:1.6; }
.pc-ui .dm-glass { fill:rgba(160,200,255,.28); }
.pc-ui .dm .z { fill:rgba(47,224,123,.28); stroke:none; mix-blend-mode:normal; transition:fill .2s; }
.pc-ui .ty.fl { grid-column:1; grid-row:1; } .pc-ui .ty.fr { grid-column:3; grid-row:1; } .pc-ui .ty.rl { grid-column:1; grid-row:2; } .pc-ui .ty.rr { grid-column:3; grid-row:2; }
.pc-ui .ty { --tc:#7a8aa6; display:grid; grid-template-rows:auto 1fr auto; gap:.15em; text-align:center; min-width:0; }
.pc-ui .ty .w { font-family:var(--f-num); font-style:italic; font-size:.78em; font-weight:900; line-height:1; }
.pc-ui .ty .bar { position:relative; background:rgba(255,255,255,.13); overflow:hidden; clip-path:polygon(.25em 0,100% 0,calc(100% - .25em) 100%,0 100%); box-shadow:inset 0 0 0 1px rgba(255,255,255,.18); }
.pc-ui .ty .bar i { position:absolute; inset:0; background:var(--tc); transform-origin:50% 100%; }
.pc-ui .ty .t { font-style:normal; font-size:.7em; font-weight:800; color:var(--tc); line-height:1; font-variant-numeric:tabular-nums; }
.pc-ui .ty.worn .w { color:var(--bad); animation:pc-flash 1s steps(1) infinite; }
.pc-ui .st-side { display:flex; align-items:center; gap:.7em; }
.pc-ui .fuel { flex:1; display:flex; align-items:center; gap:.5em; }
.pc-ui .fi { width:1.2em; height:1.2em; color:#ffd23f; flex:none; } .pc-ui .fi svg { width:100%; height:100%; display:block; }
.pc-ui .fb { flex:1; position:relative; height:.8em; background:rgba(255,255,255,.14); overflow:hidden; clip-path:polygon(.3em 0,100% 0,calc(100% - .3em) 100%,0 100%); }
.pc-ui .fb i { position:absolute; inset:0; background:linear-gradient(90deg,#ffd23f,#ffb000); transform-origin:0 50%; }
.pc-ui .fp { font-family:var(--f-num); font-style:italic; font-size:.85em; min-width:2em; text-align:right; font-variant-numeric:tabular-nums; }
.pc-ui .fuel.low .fb i { background:linear-gradient(90deg,#ff9a2a,#ff6a00); }
.pc-ui .fuel.crit .fb i { background:var(--bad); animation:pc-flash .8s steps(1) infinite; } .pc-ui .fuel.crit .fi { color:var(--bad); animation:pc-flash .8s steps(1) infinite; }
.pc-ui .draft { display:flex; align-items:center; gap:.35em; height:1.7em; padding:0 .7em; font-size:.72em; letter-spacing:.16em; text-transform:uppercase; font-weight:900; color:#5d6b86; background:rgba(255,255,255,.08); clip-path:polygon(.4em 0,100% 0,calc(100% - .4em) 100%,0 100%); transition:all .15s; }
.pc-ui .draft .di { width:1.2em; height:1.2em; } .pc-ui .draft .di svg { width:100%; height:100%; display:block; }
.pc-ui .draft.on { color:#04202b; background:linear-gradient(90deg,#34d1ff,#8ee8ff); box-shadow:0 0 1em rgba(52,209,255,.7); }

/* ------------------------------------------------------------ bottom-centre cluster */
.pc-ui .hud-bc { left:50%; bottom:.6em; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; }
.pc-ui .cl { display:flex; align-items:flex-end; gap:.5em; filter:drop-shadow(0 .2em .6em rgba(0,0,0,.55)); }
.pc-ui .dial { position:relative; width:14.4em; height:14.4em; flex:none; }
.pc-ui .dial svg { position:absolute; inset:0; width:100%; height:100%; overflow:visible; }
.pc-ui .d-face { fill:rgba(5,8,15,.8); stroke:rgba(255,255,255,.12); stroke-width:1; }
.pc-ui .d-bg { fill:none; stroke:rgba(255,255,255,.15); stroke-width:11; }
.pc-ui .d-red { fill:none; stroke:var(--red); stroke-width:11; opacity:.85; }
.pc-ui .d-fg { fill:none; stroke:#fff; stroke-width:11; }
.pc-ui .dial.warm .d-fg { stroke:var(--yel); } .pc-ui .dial.hot .d-fg { stroke:var(--red3); }
.pc-ui .tk { stroke:rgba(255,255,255,.6); stroke-width:1.5; } .pc-ui .tk.red { stroke:var(--red3); }
.pc-ui .tl { fill:rgba(255,255,255,.82); font:800 10px var(--f-cond); } .pc-ui .tl.red { fill:var(--red3); }
.pc-ui .d-in { position:absolute; left:0; right:0; top:0; bottom:0; display:flex; flex-direction:column; align-items:center; justify-content:center; padding-top:.2em; }
.pc-ui .leds { display:flex; gap:.18em; margin-bottom:.15em; }
.pc-ui .leds i { display:block; width:.5em; height:.95em; background:rgba(255,255,255,.14); transform:skewX(-14deg); }
.pc-ui .leds i:nth-child(-n+3).on { background:var(--good); box-shadow:0 0 .5em var(--good); }
.pc-ui .leds i:nth-child(n+4):nth-child(-n+7).on { background:var(--yel); box-shadow:0 0 .5em var(--yel); }
.pc-ui .leds i:nth-child(n+8).on { background:var(--red3); box-shadow:0 0 .6em var(--red3); }
.pc-ui .dial.blink .leds i { animation:pc-flash .16s steps(1) infinite; }
.pc-ui .gear { font-family:var(--f-num); font-style:italic; font-weight:900; font-size:4.6em; line-height:.92; text-shadow:.03em .04em 0 rgba(227,17,45,.9), 0 0 .4em rgba(0,0,0,.6); min-width:1ch; text-align:center; }
.pc-ui .dial.hot .gear { color:var(--red3); }
.pc-ui .spd { display:flex; align-items:baseline; gap:.35em; margin-top:.1em; }
.pc-ui .spd b { font-family:var(--f-num); font-style:italic; font-weight:900; font-size:2.2em; line-height:1; min-width:2.4ch; text-align:right; font-variant-numeric:tabular-nums; }
.pc-ui .spd span { font-size:.74em; letter-spacing:.22em; color:var(--dim); font-weight:800; }
.pc-ui .steer { position:relative; width:6.6em; height:.32em; margin-top:.75em; background:rgba(255,255,255,.2); }
.pc-ui .steer::before { content:''; position:absolute; left:50%; top:-.18em; bottom:-.18em; width:1px; background:rgba(255,255,255,.6); }
.pc-ui .sk { position:absolute; left:50%; top:-.25em; width:.5em; height:.82em; background:var(--yel); transform:translateX(-50%) skewX(-14deg); }
.pc-ui .latg { position:absolute; left:50%; top:.55em; transform:translateX(-50%); font-size:.62em; font-weight:800; letter-spacing:.14em; color:var(--dim); font-style:normal; font-variant-numeric:tabular-nums; }
.pc-ui .pedal { position:relative; width:.85em; height:8.2em; margin-bottom:1.5em; background:rgba(5,8,15,.8); box-shadow:inset 0 0 0 1px rgba(255,255,255,.18); transform:skewX(-8deg); }
.pc-ui .pedal i { position:absolute; left:0; right:0; top:0; bottom:0; transform-origin:50% 100%; transform:scaleY(0); }
.pc-ui .pedal.brk i { background:linear-gradient(0deg,var(--red),var(--red3)); } .pc-ui .pedal.thr i { background:linear-gradient(0deg,#1cae5e,var(--good)); }
.pc-ui .pedal span { position:absolute; left:50%; top:calc(100% + .35em); transform:translateX(-50%) skewX(8deg); font-size:.56em; letter-spacing:.14em; color:var(--dim); font-weight:800; text-shadow:none; }
.pc-ui .pitb { width:21em; margin-bottom:.6em; padding:.4em .9em .7em; background:linear-gradient(180deg, rgba(10,15,27,.92), rgba(5,8,15,.9)); clip-path:polygon(.9em 0,calc(100% - .9em) 0,100% 100%,0 100%); box-shadow:inset 0 .18em 0 var(--yel); }
.pc-ui .pit-h { display:flex; align-items:center; gap:.7em; height:1.8em; }
.pc-ui .pit-k { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; letter-spacing:.14em; font-size:.88em; color:var(--yel); }
.pc-ui .pit-l { font-size:.66em; letter-spacing:.22em; text-transform:uppercase; padding:.2em .8em; background:rgba(255,255,255,.12); color:var(--dim); font-weight:900; }
.pc-ui .pitb.lim .pit-l { background:var(--good); color:#04210f; }
.pc-ui .pit-v { margin-left:auto; display:flex; align-items:baseline; gap:.3em; }
.pc-ui .pit-v b { font-family:var(--f-num); font-style:italic; font-size:1.5em; line-height:1; }
.pc-ui .pit-v i { font-style:normal; font-size:.66em; letter-spacing:.2em; color:var(--dim); }
.pc-ui .pit-bar { position:relative; height:.7em; background:rgba(255,255,255,.14); transform:skewX(-18deg); }
.pc-ui .pit-fill { position:absolute; left:0; top:0; bottom:0; width:0; background:linear-gradient(90deg,#1cae5e,var(--good)); }
.pc-ui .pitb.over .pit-fill { background:linear-gradient(90deg,var(--red),var(--red3)); }
.pc-ui .pitb.over .pit-k { color:var(--red3); animation:pc-flash .5s steps(1) infinite; }
.pc-ui .pit-mark { position:absolute; top:-.3em; bottom:-.3em; width:.2em; background:#fff; margin-left:-.1em; left:76.9%; }

/* ------------------------------------------------------------ bottom-right: position */
.pc-ui .hud-br { right:1.2em; bottom:1.1em; filter:drop-shadow(0 .2em .5em rgba(0,0,0,.5)); }
.pc-ui .pos { display:flex; align-items:baseline; gap:.3em; padding:.35em 1.5em .3em 1.2em; background:linear-gradient(180deg, rgba(10,15,27,.92), rgba(5,8,15,.88)); clip-path:polygon(1.1em 0,100% 0,100% 100%,0 100%); box-shadow:inset 0 -.22em 0 var(--red); }
.pc-ui .pos-p { font-family:var(--f-disp); font-style:italic; font-weight:900; font-size:1.7em; color:var(--yel); }
.pc-ui .pos-n { font-family:var(--f-num); font-style:italic; font-weight:900; font-size:5em; line-height:.95; font-variant-numeric:tabular-nums; text-shadow:.03em .04em 0 var(--red); min-width:.7em; text-align:center; }
.pc-ui .pos-of { font-family:var(--f-num); font-style:italic; font-size:1.7em; color:#aab6cd; font-weight:700; }
.pc-ui .pos.lead .pos-n { color:#ffd54a; }

/* ------------------------------------------------------------ overlay: countdown, flag, toasts, radio */
.pc-ui .cd { position:absolute; left:50%; top:20%; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:.3em; }
.pc-ui .cd-l { display:flex; gap:.9em; padding:.8em 1.5em; background:rgba(5,8,15,.82); clip-path:polygon(1em 0,calc(100% - 1em) 0,100% 100%,0 100%); box-shadow:inset 0 -.2em 0 var(--red); }
.pc-ui .cd-l i { display:block; width:3.1em; height:3.1em; border-radius:50%; background:#242a38; box-shadow:inset 0 0 0 .22em #0e1119, inset 0 .3em .6em rgba(0,0,0,.6); }
.pc-ui .cd-l i.r { background:radial-gradient(circle at 36% 30%, #ffb0b0, var(--red) 52%, #62000f); box-shadow:0 0 1.6em var(--red), inset 0 0 0 .22em #0e1119; }
.pc-ui .cd-l i.g { background:radial-gradient(circle at 36% 30%, #c8ffdc, var(--good) 52%, #0b6335); box-shadow:0 0 1.8em var(--good), inset 0 0 0 .22em #0e1119; }
.pc-ui .cd-n { font-family:var(--f-num); font-style:italic; font-weight:900; font-size:9em; line-height:.95; text-shadow:.03em .04em 0 var(--red), 0 0 .5em rgba(0,0,0,.6); }
.pc-ui .cd-n.go { color:var(--good); text-shadow:.03em .04em 0 #04210f, 0 0 .6em rgba(0,0,0,.6); letter-spacing:.04em; }
.pc-ui .cd.pop .cd-n { animation:pc-pop .55s cubic-bezier(.2,1.3,.4,1) both; }
@keyframes pc-pop { from { transform:scale(1.8); opacity:0; } to { transform:none; opacity:1; } }

.pc-ui .flag { position:absolute; left:50%; top:5.4em; transform:translateX(-50%); display:flex; align-items:stretch; min-width:19em; background:rgba(5,8,15,.9); clip-path:polygon(.9em 0,calc(100% - .9em) 0,100% 100%,0 100%); }
.pc-ui .fl-sw { flex:none; width:3.2em; background:var(--good); }
.pc-ui .fl-t { flex:1; display:flex; flex-direction:column; justify-content:center; padding:.5em 1.8em .5em 1em; line-height:1.1; }
.pc-ui .fl-t b { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; letter-spacing:.1em; font-size:1.2em; }
.pc-ui .fl-t span { font-size:.78em; letter-spacing:.18em; text-transform:uppercase; color:var(--dim); }
.pc-ui .flag.yellow .fl-sw { background:var(--yel); animation:pc-flash 1s steps(1) infinite; } .pc-ui .flag.yellow .fl-t b { color:var(--yel); }
.pc-ui .flag.white .fl-sw { background:#fff; } .pc-ui .flag.red .fl-sw { background:#ff2a2a; } .pc-ui .flag.red .fl-t b { color:#ff5a5a; }
.pc-ui .flag.blue .fl-sw { background:var(--blue3); } .pc-ui .flag.black .fl-sw { background:#000; box-shadow:inset 0 0 0 1px #fff; }
.pc-ui .flag.checkered .fl-sw { background:conic-gradient(#fff 25%,#111 0 50%,#fff 0 75%,#111 0) 0 0 / 1.2em 1.2em; }
.pc-ui .flag.pop { animation:pc-drop .35s cubic-bezier(.2,.9,.3,1.2) both; }
@keyframes pc-drop { from { transform:translate(-50%,-1.2em); opacity:0; } to { transform:translate(-50%,0); opacity:1; } }

.pc-ui .toasts { position:absolute; left:50%; top:33%; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:.5em; }
.pc-ui .toast { position:relative; padding:.5em 2.6em .5em 2.2em; background:linear-gradient(90deg, rgba(5,8,15,.92), rgba(10,15,27,.82)); clip-path:polygon(.9em 0,100% 0,calc(100% - .9em) 100%,0 100%);
  font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; letter-spacing:.11em; font-size:1.75em; white-space:nowrap; animation:pc-toast .38s cubic-bezier(.2,.9,.3,1.15) both; }
.pc-ui .toast i { position:absolute; left:0; top:0; bottom:0; width:.5em; background:var(--blue3); }
.pc-ui .toast.good i { background:var(--good); } .pc-ui .toast.warn i { background:var(--yel); } .pc-ui .toast.bad i { background:var(--red3); } .pc-ui .toast.flag i { background:var(--yel); }
.pc-ui .toast.good { color:#c9ffe0; } .pc-ui .toast.warn { color:#ffe28a; } .pc-ui .toast.bad { color:#ffb3bb; }
.pc-ui .toast.out { animation:pc-toast-out .3s ease-in both; }
@keyframes pc-toast { from { transform:translateY(.8em) scale(.9); opacity:0; } to { transform:none; opacity:1; } }
@keyframes pc-toast-out { to { transform:translateY(-.5em); opacity:0; } }

.pc-ui .radio { position:absolute; left:50%; top:9.6em; transform:translateX(-50%); display:flex; align-items:center; gap:.9em; width:23em; padding:.6em 1.4em .6em .9em; background:linear-gradient(90deg, rgba(10,15,27,.94), rgba(5,8,15,.84)); clip-path:polygon(0 0,100% 0,calc(100% - .8em) 100%,0 100%); box-shadow:inset .28em 0 0 var(--blue3); }
.pc-ui .rd-i { width:1.8em; height:1.8em; flex:none; color:var(--blue3); } .pc-ui .rd-i svg { width:100%; height:100%; display:block; }
.pc-ui .rd-t { display:flex; flex-direction:column; min-width:0; line-height:1.18; }
.pc-ui .rd-t b { font-size:.68em; letter-spacing:.26em; text-transform:uppercase; color:var(--blue3); }
.pc-ui .rd-t span { font-size:.95em; font-weight:700; letter-spacing:.02em; }
.pc-ui .radio.pop { animation:pc-slide .3s cubic-bezier(.2,.9,.3,1.1) both; }
@keyframes pc-slide { from { transform:translate(-50%,-.8em); opacity:0; } to { transform:translate(-50%,0); opacity:1; } }

/* ------------------------------------------------------------ compact layouts */
.pc-ui.ui-xs .tw { width:14.5em; } .pc-ui.ui-xs .tw-lap { display:none; }
.pc-ui.ui-xs .hud-tr { width:13em; } .pc-ui.ui-xs .gp, .pc-ui.ui-xs .tb-r.last { display:none; }
.pc-ui.ui-xs .st { width:12em; padding:.5em .6em; } .pc-ui.ui-xs .st-car { grid-template-rows:3em 3em; grid-template-columns:2.6em 1fr 2.6em; } .pc-ui.ui-xs .draft { display:none; } .pc-ui.ui-xs .ty .t { display:none; }
.pc-ui.ui-xs .dial { width:11em; height:11em; } .pc-ui.ui-xs .pedal { height:6em; }
.pc-ui.ui-xs .pos-n { font-size:3.4em; } .pc-ui.ui-xs .radio { top:7.6em; width:19em; }
.pc-ui.ui-xs .lp { height:2.6em; } .pc-ui.ui-xs .flag { top:4.6em; }
.pc-ui.ui-sm .tb-r.last .d { display:none; }
`;
