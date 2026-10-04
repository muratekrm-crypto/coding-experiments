// Base tokens + shared widgets. (CSS lives in JS strings so the esbuild bundle stays a single classic script.)
export const cssBase = /* css */ `
.pc-ui, .pc-ui *, .pc-ui *::before, .pc-ui *::after { box-sizing: border-box; }
.pc-ui {
  --red:#e3112d; --red2:#98091d; --red3:#ff3b52; --yel:#ffc20e; --yel2:#ff9d00; --blue:#1d6cf2; --blue2:#0b3a8f; --blue3:#4d9bff;
  --ink:#04060b; --pan:rgba(6,9,17,.82); --pan2:rgba(14,20,34,.88); --line:rgba(255,255,255,.16);
  --txt:#f5f7fb; --dim:#a8b3c9; --good:#2fe07b; --warn:#ffb42a; --bad:#ff4150; --cyan:#34d1ff; --purple:#c06bff;
  --f-disp:'Bahnschrift SemiBold Condensed','Bahnschrift','Oswald','Bebas Neue','Barlow Condensed','Roboto Condensed','Arial Narrow','Helvetica Neue Condensed','Impact','Haettenschweiler','Arial Black','Liberation Sans Narrow',Arial,'Liberation Sans',Helvetica,sans-serif;
  --f-cond:'Bahnschrift SemiCondensed','Bahnschrift','Oswald','Barlow Condensed','Roboto Condensed','Arial Narrow','Helvetica Neue Condensed','Liberation Sans Narrow',Arial,'Liberation Sans',Helvetica,sans-serif;
  --f-num:'Bahnschrift SemiBold Condensed','Bahnschrift','Impact','Haettenschweiler','Oswald','Arial Narrow','Arial Black',Arial,'Liberation Sans',sans-serif;
  position:absolute; inset:0; overflow:hidden; pointer-events:none; user-select:none; -webkit-user-select:none;
  font-family:var(--f-cond); font-weight:700; font-stretch:condensed; font-size:16px; line-height:1.15; color:var(--txt);
  letter-spacing:.012em; -webkit-font-smoothing:antialiased; text-rendering:optimizeLegibility;
  -webkit-tap-highlight-color:transparent;
}
.pc-ui button { font:inherit; color:inherit; letter-spacing:inherit; text-transform:inherit; background:none; border:0; padding:0; margin:0; cursor:pointer; text-align:inherit; }
.pc-ui button:focus { outline:none; }
.pc-ui input { font:inherit; color:inherit; }
.pc-ui .nv { outline:none; }
.pc-ui .num, .pc-ui .tnum { font-variant-numeric:tabular-nums; }
.pc-ui .u { text-transform:uppercase; }
.pc-ui .disp { font-family:var(--f-disp); font-weight:900; font-style:italic; text-transform:uppercase; letter-spacing:.04em; }
.pc-ui .dim { color:var(--dim); }
.pc-ui .sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }

/* ------------------------------------------------------------ layers */
.pc-ui .pc-layer { position:absolute; inset:0; pointer-events:none; }
.pc-ui .pc-screen { position:absolute; inset:0; display:none; }
.pc-ui .pc-screen.is-active { display:block; pointer-events:auto; animation:pc-scr-in .32s cubic-bezier(.2,.8,.2,1) both; }
@keyframes pc-scr-in { from { opacity:0; transform:translateY(.8em); } to { opacity:1; transform:none; } }
.pc-ui .scrim { position:absolute; inset:0; pointer-events:none; }
.pc-ui .scrim-l { background:linear-gradient(90deg, rgba(3,6,12,.92) 0, rgba(3,6,12,.78) 34%, rgba(3,6,12,.25) 62%, rgba(3,6,12,0) 82%); }
.pc-ui .scrim-all { background:radial-gradient(ellipse at 50% 40%, rgba(4,7,14,.55), rgba(4,7,14,.9)); }
.pc-ui .scrim-bot { background:linear-gradient(0deg, rgba(3,6,12,.85), rgba(3,6,12,0) 28%), linear-gradient(180deg, rgba(3,6,12,.7), rgba(3,6,12,0) 22%); }

/* ------------------------------------------------------------ number badge (sponsor colours via --c1/--c2/--c3) */
.pc-ui .nb {
  --tx:#fff; --ts:rgba(0,0,0,.6);
  position:relative; display:inline-flex; align-items:center; justify-content:center; flex:none;
  min-width:2.2em; height:1.5em; padding:0 .45em; line-height:1;
  font-family:var(--f-num); font-weight:900; font-style:italic; font-size:1em; letter-spacing:.01em;
  color:var(--tx); background:linear-gradient(115deg, var(--c1) 0 70%, var(--c2) 70% 82%, var(--c3) 82%);
  clip-path:polygon(.35em 0, 100% 0, calc(100% - .35em) 100%, 0 100%);
  -webkit-text-stroke:.06em var(--ts); paint-order:stroke fill;
  text-shadow:0 .05em 0 var(--ts);
}
.pc-ui .nb::after { content:''; position:absolute; inset:0; background:linear-gradient(180deg, rgba(255,255,255,.34), rgba(255,255,255,0) 52%, rgba(0,0,0,.18)); pointer-events:none; }
.pc-ui .nb.lg { height:3.2em; min-width:4.6em; font-size:1.25em; clip-path:polygon(.7em 0, 100% 0, calc(100% - .7em) 100%, 0 100%); }
.pc-ui .nb.xl { height:2.9em; min-width:4.6em; font-size:2.4em; clip-path:polygon(.55em 0, 100% 0, calc(100% - .55em) 100%, 0 100%); }
.pc-ui .nb.sm { height:1.3em; min-width:1.9em; font-size:.95em; padding:0 .35em; clip-path:polygon(.25em 0, 100% 0, calc(100% - .25em) 100%, 0 100%); }

/* ------------------------------------------------------------ chips / tags */
.pc-ui .tag { display:inline-flex; align-items:center; gap:.4em; height:1.5em; padding:0 .7em; font-size:.74em; letter-spacing:.12em; text-transform:uppercase; font-weight:800;
  background:rgba(255,255,255,.12); color:var(--txt); clip-path:polygon(.4em 0, 100% 0, calc(100% - .4em) 100%, 0 100%); }
.pc-ui .tag.red { background:var(--red); } .pc-ui .tag.yel { background:var(--yel); color:#14100a; } .pc-ui .tag.blue { background:var(--blue); }
.pc-ui .tag.ok { background:rgba(47,224,123,.22); color:var(--good); box-shadow:inset 0 0 0 1px rgba(47,224,123,.5); }
.pc-ui .tag.warn { background:rgba(255,180,42,.18); color:var(--warn); box-shadow:inset 0 0 0 1px rgba(255,180,42,.5); }

/* ------------------------------------------------------------ panels */
.pc-ui .panel {
  position:relative; background:linear-gradient(180deg, rgba(22,30,50,.94), rgba(8,12,22,.92)); box-shadow:inset 0 1px 0 rgba(255,255,255,.2), inset 0 0 0 1px var(--line);
  clip-path:polygon(0 0, calc(100% - 1.1em) 0, 100% 1.1em, 100% 100%, 1.1em 100%, 0 calc(100% - 1.1em));
}
.pc-ui .panel > .ph, .pc-ui .ph {
  flex:none; display:flex; align-items:center; gap:.7em; height:2.3em; padding:0 1.2em 0 1em; font-family:var(--f-disp); font-weight:900; font-style:italic; text-transform:uppercase; letter-spacing:.1em; font-size:.95em;
  background:linear-gradient(90deg, var(--red) 0, var(--red2) 55%, rgba(152,9,29,0) 100%); position:relative;
}
.pc-ui .ph::after { content:''; position:absolute; left:0; right:0; bottom:0; height:.16em; background:linear-gradient(90deg, var(--yel), rgba(255,194,14,0) 85%); }
.pc-ui .ph .sub { margin-left:auto; font-family:var(--f-cond); font-style:normal; font-weight:700; letter-spacing:.08em; color:rgba(255,255,255,.75); font-size:.85em; }

/* page header used on the sub-screens */
.pc-ui .page-h { position:absolute; left:3.2em; top:1.6em; right:3.2em; display:flex; align-items:flex-end; gap:1.4em; pointer-events:none; }
.pc-ui .page-h .kick { font-size:.8em; letter-spacing:.32em; color:var(--yel); text-transform:uppercase; font-weight:800; }
.pc-ui .page-h h2 { margin:0; font-family:var(--f-disp); font-weight:900; font-style:italic; text-transform:uppercase; font-size:2.5em; line-height:.95; letter-spacing:.03em;
  text-shadow:0 .06em .5em rgba(0,0,0,.7); }
.pc-ui .page-h .stripes { flex:1; height:.5em; align-self:center; margin-bottom:.3em; min-width:2em;
  background:linear-gradient(110deg, var(--red) 0 33%, var(--yel) 33% 66%, var(--blue) 66%); clip-path:polygon(.6em 0,100% 0,calc(100% - .6em) 100%,0 100%); opacity:.9; }

/* ------------------------------------------------------------ buttons */
.pc-ui .btn {
  position:relative; display:inline-flex; align-items:center; justify-content:center; gap:.7em; min-width:9em; height:2.8em; padding:0 2em;
  font-family:var(--f-disp); font-weight:900; font-style:italic; text-transform:uppercase; letter-spacing:.09em; font-size:1.1em; color:var(--txt);
  background:linear-gradient(180deg, rgba(40,52,80,.95), rgba(18,25,42,.95)); box-shadow:inset 0 0 0 1px var(--line);
  clip-path:polygon(.9em 0, 100% 0, calc(100% - .9em) 100%, 0 100%); transition:transform .12s, background .12s, color .12s; cursor:pointer;
}
.pc-ui .btn::before { content:''; position:absolute; left:0; right:0; top:0; height:48%; background:linear-gradient(180deg, rgba(255,255,255,.18), rgba(255,255,255,0)); pointer-events:none; }
.pc-ui .btn.primary { background:linear-gradient(180deg, var(--red3), var(--red) 55%, var(--red2)); box-shadow:none; }
.pc-ui .btn.is-focus, .pc-ui .btn:hover { background:linear-gradient(180deg, #ffe066, var(--yel) 60%, var(--yel2)); color:#14100a; box-shadow:none; transform:translateY(-.08em); }
.pc-ui .btn.sm { height:2.2em; min-width:6em; padding:0 1.3em; font-size:.95em; }
.pc-ui .btn svg { width:1.1em; height:1.1em; flex:none; }

/* ------------------------------------------------------------ keyboard / pad hint bar */
.pc-ui .hints { position:absolute; left:3.2em; right:3.2em; bottom:1.2em; display:flex; align-items:center; gap:1.6em; font-size:.82em; letter-spacing:.1em; text-transform:uppercase; color:var(--dim); pointer-events:none; }
.pc-ui .hints .hg { display:inline-flex; align-items:center; gap:.5em; white-space:nowrap; }
.pc-ui .hints .sp { flex:1; }
.pc-ui .key { display:inline-flex; align-items:center; justify-content:center; min-width:1.9em; height:1.7em; padding:0 .5em; font-size:.95em; font-weight:900; letter-spacing:.04em; color:#10131a;
  background:linear-gradient(180deg,#f4f6fa,#b9c2d3); border-radius:.3em; box-shadow:0 .14em 0 #5f6b82, inset 0 .1em 0 #fff; }
.pc-ui .pad { display:inline-flex; align-items:center; justify-content:center; width:1.8em; height:1.8em; border-radius:50%; font-size:.95em; font-weight:900; color:#0a0a0a; background:#aaa; box-shadow:inset 0 -.12em 0 rgba(0,0,0,.28); }
.pc-ui .pad.a { background:#43d17a; } .pc-ui .pad.b { background:#ff5a5a; } .pc-ui .pad.x { background:#4aa3ff; } .pc-ui .pad.y { background:#ffd23f; }
.pc-ui .pad.sh { border-radius:.35em; width:2.1em; background:#c9d0de; }
.pc-ui[data-input="kb"] .hint-pad, .pc-ui:not([data-input="pad"]) .hint-pad { display:none; }
.pc-ui[data-input="pad"] .hint-kb { display:none; }

/* ------------------------------------------------------------ segmented stat bars */
.pc-ui .stat { display:grid; grid-template-columns:8.4em 1fr 2.4em; align-items:center; gap:.8em; height:1.9em; }
.pc-ui .stat .sl { font-size:.82em; letter-spacing:.14em; text-transform:uppercase; color:var(--dim); font-weight:800; white-space:nowrap; }
.pc-ui .stat .sb { position:relative; height:.78em; background:rgba(255,255,255,.1); transform:skewX(-18deg);
  -webkit-mask:repeating-linear-gradient(90deg,#000 0 .42em,transparent .42em .52em); mask:repeating-linear-gradient(90deg,#000 0 .42em,transparent .42em .52em); }
.pc-ui .stat .sb i { position:absolute; left:0; top:0; bottom:0; width:calc(var(--v,0) * 100%); background:linear-gradient(90deg, var(--blue3), var(--yel) 70%, var(--red3)); transition:width .35s cubic-bezier(.2,.8,.2,1); }
.pc-ui .stat .sv { font-family:var(--f-num); font-weight:900; font-style:italic; font-size:1.1em; text-align:right; font-variant-numeric:tabular-nums; }

/* ------------------------------------------------------------ scrolling lists */
.pc-ui .scroll { overflow-y:auto; overflow-x:hidden; scrollbar-width:thin; scrollbar-color:rgba(255,194,14,.7) rgba(255,255,255,.06); overscroll-behavior:contain; }
.pc-ui .scroll::-webkit-scrollbar { width:.5em; }
.pc-ui .scroll::-webkit-scrollbar-track { background:rgba(255,255,255,.06); }
.pc-ui .scroll::-webkit-scrollbar-thumb { background:rgba(255,194,14,.7); }

/* ------------------------------------------------------------ car preview hole (the game renders the 3D turntable here) */
#car-preview { position:absolute; display:none; pointer-events:none; }
.pc-ui[data-screen="carselect"] #car-preview { display:block; left:27.5em; right:26em; top:6.2em; bottom:9em; }
.pc-ui[data-screen="main"] #car-preview { display:block; left:31em; right:2em; top:12em; bottom:11em; }

/* ------------------------------------------------------------ confirm dialog */
.pc-ui .modal { position:absolute; inset:0; display:none; align-items:center; justify-content:center; background:rgba(3,6,12,.66); pointer-events:auto; }
.pc-ui .modal.is-active { display:flex; animation:pc-fade .18s ease-out both; }
.pc-ui .modal .box { width:28em; padding:0 0 1.6em; text-align:center; }
.pc-ui .modal h3 { margin:0; font:inherit; }
.pc-ui .modal .box p { margin:1.4em 2em 1.4em; font-size:1.05em; color:var(--dim); font-weight:600; letter-spacing:.02em; }
.pc-ui .modal .cf-btns { display:flex; gap:1em; justify-content:center; }
@keyframes pc-fade { from { opacity:0; } to { opacity:1; } }

@media (prefers-reduced-motion: reduce) {
  .pc-ui *, .pc-ui *::before, .pc-ui *::after { animation-duration:.001s !important; animation-iteration-count:1 !important; transition-duration:.001s !important; scroll-behavior:auto !important; }
}
.pc-ui.reduced *, .pc-ui.reduced *::before, .pc-ui.reduced *::after { animation-duration:.001s !important; animation-iteration-count:1 !important; transition-duration:.001s !important; }
`;
