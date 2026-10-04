// Menu screens: main, car select, setup/settings, controls, about, pause, loading, results.
export const cssMenus = /* css */ `
.pc-ui [hidden] { display:none !important; }

/* ============================================================ MAIN MENU */
.pc-ui .ticker { position:absolute; left:0; right:0; top:0; height:2.1em; display:flex; align-items:stretch; background:linear-gradient(180deg, rgba(5,8,15,.95), rgba(5,8,15,.8)); box-shadow:0 .16em 0 var(--yel); overflow:hidden; pointer-events:none; }
.pc-ui .tk-tag { flex:none; display:flex; align-items:center; padding:0 2em 0 1.4em; background:var(--red); font-family:var(--f-disp); font-weight:900; font-style:italic; letter-spacing:.16em; font-size:.88em; clip-path:polygon(0 0,100% 0,calc(100% - 1em) 100%,0 100%); z-index:1; }
.pc-ui .tk-win { flex:1; overflow:hidden; display:flex; align-items:center; -webkit-mask:linear-gradient(90deg,transparent,#000 4em); mask:linear-gradient(90deg,transparent,#000 4em); }
.pc-ui .tk-run { display:flex; white-space:nowrap; animation:pc-tk 70s linear infinite; }
.pc-ui .tk-seg { display:flex; flex:none; }
.pc-ui .tk-it { position:relative; padding:0 2.4em; font-size:.8em; letter-spacing:.2em; color:#b5c0d6; text-transform:uppercase; }
.pc-ui .tk-it::after { content:''; position:absolute; right:-.3em; top:50%; width:.5em; height:.5em; margin-top:-.25em; background:var(--yel); transform:rotate(45deg); }
@keyframes pc-tk { to { transform:translateX(-50%); } }

.pc-ui .m-brand { position:absolute; left:3.2em; top:3.5em; width:42em; pointer-events:none; }
.pc-ui .m-kick { display:flex; align-items:center; gap:.9em; font-size:.82em; letter-spacing:.36em; text-transform:uppercase; color:var(--yel); font-weight:800; }
.pc-ui .m-emb { width:2.8em; height:2.8em; flex:none; filter:drop-shadow(0 .1em .5em rgba(255,194,14,.55)); }
.pc-ui .m-emb svg { width:100%; height:100%; display:block; }
.pc-ui .m-title { font-size:1em; margin:.1em 0 0; font-family:var(--f-disp); font-weight:900; font-style:italic; text-transform:uppercase; line-height:.9; }
.pc-ui .m-t1 { display:block; white-space:nowrap; font-size:4.7em; letter-spacing:.015em; color:#fff; text-shadow:.045em .05em 0 var(--red), .09em .1em 0 rgba(0,0,0,.45), 0 .1em .7em rgba(0,0,0,.6); }
.pc-ui .m-dash { display:none; }
.pc-ui .m-t2 { display:block; white-space:nowrap; font-size:2.45em; color:var(--yel); letter-spacing:.05em; margin-top:.12em; text-shadow:.05em .06em 0 rgba(0,0,0,.55), 0 .1em .6em rgba(0,0,0,.5); }
.pc-ui .m-t3 { display:block; white-space:nowrap; font-size:1.2em; letter-spacing:.15em; margin-top:.3em; text-shadow:0 .08em .5em rgba(0,0,0,.7); }
.pc-ui .m-sub { margin-top:.7em; font-size:.82em; letter-spacing:.28em; text-transform:uppercase; color:var(--dim); font-weight:700; }

.pc-ui .m-col { position:absolute; left:3.2em; top:17.6em; width:22em; }
.pc-ui .m-menu { display:flex; flex-direction:column; gap:.42em; }
.pc-ui .mbtn { position:relative; display:flex; align-items:center; gap:.9em; height:2.7em; padding:0 1.3em 0 1.4em; text-align:left; width:100%;
  font-family:var(--f-disp); font-weight:900; font-style:italic; text-transform:uppercase; letter-spacing:.075em; font-size:1.15em; color:var(--txt);
  background:linear-gradient(90deg, rgba(6,9,17,.92), rgba(10,15,27,.74)); clip-path:polygon(0 0,100% 0,calc(100% - 1em) 100%,0 100%);
  transition:transform .14s cubic-bezier(.2,.8,.2,1), background .14s, color .14s; cursor:pointer; }
.pc-ui .mbtn::before { content:''; position:absolute; left:0; top:0; bottom:0; width:.42em; background:var(--red); transition:width .14s, background .14s; }
.pc-ui .mbtn::after { content:''; position:absolute; left:0; right:0; top:0; height:46%; background:linear-gradient(180deg, rgba(255,255,255,.13), rgba(255,255,255,0)); pointer-events:none; }
.pc-ui .mbtn .mi { width:1.25em; height:1.25em; flex:none; color:var(--yel); transition:color .14s; }
.pc-ui .mbtn .mi svg { width:100%; height:100%; display:block; }
.pc-ui .mbtn .ml { flex:1; }
.pc-ui .mbtn .mc { width:1em; height:1em; opacity:0; transform:translateX(-.5em); transition:all .14s; }
.pc-ui .mbtn .mc svg { width:100%; height:100%; display:block; }
.pc-ui .mbtn.is-focus, .pc-ui .mbtn:hover { background:linear-gradient(100deg,#ffe36a,var(--yel) 55%,var(--yel2)); color:#14110a; transform:translateX(.9em); }
.pc-ui .mbtn.is-focus::before, .pc-ui .mbtn:hover::before { width:.7em; background:var(--red); }
.pc-ui .mbtn.is-focus .mi, .pc-ui .mbtn:hover .mi { color:var(--red2); }
.pc-ui .mbtn.is-focus .mc, .pc-ui .mbtn:hover .mc { opacity:1; transform:none; }
.pc-ui .m-hint { margin-top:1.1em; min-height:2.5em; width:20em; padding-left:.9em; border-left:.22em solid var(--yel); font-size:.92em; color:#d3dcee; font-weight:600; letter-spacing:.03em; line-height:1.3; text-shadow:0 .08em .4em rgba(0,0,0,.8); }

.pc-ui .garage { position:absolute; right:3.2em; bottom:4.4em; display:flex; align-items:center; gap:1em; padding:.9em 1.4em .9em 1em; text-align:left; background:linear-gradient(90deg, rgba(6,9,17,.9), rgba(10,15,27,.78));
  clip-path:polygon(1em 0,100% 0,100% 100%,0 100%,0 1em); transition:transform .14s, background .14s; cursor:pointer; box-shadow:inset 0 .16em 0 var(--red); }
.pc-ui .g-txt { display:flex; flex-direction:column; min-width:11em; }
.pc-ui .g-k { font-size:.7em; letter-spacing:.34em; text-transform:uppercase; color:var(--yel); }
.pc-ui .g-n { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; font-size:1.35em; line-height:1.05; margin:.1em 0; }
.pc-ui .g-s { font-size:.85em; color:var(--dim); letter-spacing:.1em; text-transform:uppercase; }
.pc-ui .g-chg { display:flex; align-items:center; gap:.3em; font-size:.8em; letter-spacing:.14em; text-transform:uppercase; color:var(--yel); }
.pc-ui .g-chg svg { width:1em; height:1em; }
.pc-ui .garage.is-focus, .pc-ui .garage:hover { background:linear-gradient(100deg,#ffe36a,var(--yel) 55%,var(--yel2)); color:#14110a; transform:translateY(-.15em); }
.pc-ui .garage.is-focus .g-k, .pc-ui .garage.is-focus .g-s, .pc-ui .garage.is-focus .g-chg, .pc-ui .garage:hover .g-k, .pc-ui .garage:hover .g-s, .pc-ui .garage:hover .g-chg { color:#3a2d00; }
.pc-ui .s-main .disc { color:#b4bfd4; text-shadow:0 .08em .4em rgba(0,0,0,.9); }

/* ============================================================ CAR SELECT */
.pc-ui .cs-list { position:absolute; left:3.2em; top:6.4em; bottom:3.6em; width:23.6em; display:flex; flex-direction:column; }
.pc-ui .cs-tools { display:flex; flex-direction:column; gap:.6em; padding:.9em .9em .7em; border-bottom:1px solid var(--line); background:rgba(0,0,0,.2); flex:none; }
.pc-ui .cs-search { display:flex; align-items:center; gap:.6em; height:2.5em; padding:0 .9em; background:rgba(255,255,255,.08); box-shadow:inset 0 0 0 1px var(--line); clip-path:polygon(.55em 0,100% 0,calc(100% - .55em) 100%,0 100%); cursor:text; }
.pc-ui .cs-search svg { width:1.05em; height:1.05em; flex:none; color:var(--dim); }
.pc-ui .cs-in { flex:1; min-width:0; background:none; border:0; outline:0; padding:0; font-size:.92em; font-weight:700; letter-spacing:.06em; text-transform:uppercase; }
.pc-ui .cs-in::placeholder { color:#8895ae; opacity:1; }
.pc-ui .cs-search.is-focus, .pc-ui .cs-search:focus-within { background:rgba(255,194,14,.14); box-shadow:inset 0 0 0 .14em var(--yel); }
.pc-ui .cs-x { color:var(--dim); font-size:1.3em; line-height:1; padding:0 .2em; }
.pc-ui .cs-chips { display:flex; align-items:center; gap:.4em; flex-wrap:wrap; }
.pc-ui .chip { height:1.95em; padding:0 .95em; font-size:.8em; font-weight:800; letter-spacing:.12em; text-transform:uppercase; background:rgba(255,255,255,.09); color:#cdd6e8; clip-path:polygon(.45em 0,100% 0,calc(100% - .45em) 100%,0 100%); }
.pc-ui .chip.on { background:var(--blue); color:#fff; }
.pc-ui .chip.is-focus, .pc-ui .chip:hover { background:var(--yel); color:#14110a; }
.pc-ui .cs-count { margin-left:auto; font-size:.78em; color:var(--dim); letter-spacing:.12em; font-variant-numeric:tabular-nums; }
.pc-ui .cs-scroll { flex:1; min-height:0; padding:.4em .9em 1em; }
.pc-ui .cs-lbl { display:flex; align-items:center; gap:.55em; margin:.9em 0 .5em; font-size:.76em; letter-spacing:.32em; text-transform:uppercase; color:var(--yel); font-weight:800; }
.pc-ui .cs-lbl svg { width:1.1em; height:1.1em; }
.pc-ui .cs-lbl::after { content:''; flex:1; height:1px; background:linear-gradient(90deg, rgba(255,255,255,.28), transparent); }
.pc-ui .cs-feat { display:flex; flex-direction:column; gap:.45em; }
.pc-ui .cs-grid { display:grid; grid-template-columns:1fr 1fr; gap:.45em; }
.pc-ui .card { position:relative; display:grid; grid-template-columns:auto 1fr; grid-template-rows:auto auto; column-gap:.6em; row-gap:.1em; align-items:center; align-content:center; padding:.5em .6em .5em .55em; min-height:3.9em; min-width:0; text-align:left;
  background:linear-gradient(180deg, rgba(255,255,255,.09), rgba(255,255,255,.04)); box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);
  clip-path:polygon(0 0,calc(100% - .55em) 0,100% .55em,100% 100%,.55em 100%,0 calc(100% - .55em)); transition:background .12s, color .12s, transform .12s; cursor:pointer; }
.pc-ui .card .nb { grid-row:1 / span 2; align-self:center; }
.pc-ui .card .c-t { display:flex; flex-direction:column; min-width:0; }
.pc-ui .card .c-n { font-size:.88em; line-height:1.08; font-weight:800; text-transform:uppercase; letter-spacing:.015em; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
.pc-ui .card .c-s { font-size:.68em; color:#9eabc3; letter-spacing:.12em; text-transform:uppercase; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:.15em; }
.pc-ui .card .c-bars { grid-column:2; display:flex; align-items:flex-end; gap:.16em; height:.85em; margin-top:.2em; }
.pc-ui .card .c-bars i { display:block; width:.36em; height:50%; background:linear-gradient(0deg, var(--blue3), var(--yel)); opacity:.9; }
.pc-ui .card.is-sel { box-shadow:inset 0 0 0 .13em var(--yel); background:linear-gradient(180deg, rgba(255,194,14,.2), rgba(255,194,14,.07)); }
.pc-ui .card.is-sel::after { content:'✔'; position:absolute; top:.15em; right:.7em; font-size:.7em; color:var(--yel); }
.pc-ui .card.is-focus, .pc-ui .card:hover { background:linear-gradient(100deg,#ffe36a,var(--yel) 60%,var(--yel2)); color:#14110a; box-shadow:none; }
.pc-ui .card.is-focus .c-s, .pc-ui .card:hover .c-s { color:#4a3a05; }
.pc-ui .card.is-focus .c-bars i, .pc-ui .card:hover .c-bars i { background:#14110a; }
.pc-ui .card.is-focus::after, .pc-ui .card:hover::after { color:#14110a; }
.pc-ui .card.feat { grid-template-columns:auto 1fr auto; min-height:4.9em; padding:.55em .8em .55em .6em; column-gap:.8em; }
.pc-ui .card.feat .nb { grid-row:1 / span 2; }
.pc-ui .card.feat .c-n { font-size:1.04em; -webkit-line-clamp:2; }
.pc-ui .card.feat .c-s { font-size:.74em; }
.pc-ui .card.feat .c-bars { grid-column:3; grid-row:1 / span 2; height:2em; gap:.2em; }
.pc-ui .card.feat .c-bars i { width:.45em; }
.pc-ui .card.feat .c-star { position:absolute; right:.55em; top:.4em; width:.9em; height:.9em; color:var(--yel); }
.pc-ui .card.feat .c-star svg { width:100%; height:100%; display:block; }
.pc-ui .card.feat.is-sel::after { display:none; }
.pc-ui .card.feat.is-focus .c-star, .pc-ui .card.feat:hover .c-star { color:var(--red2); }
.pc-ui .cs-empty { padding:2em 1em; text-align:center; color:var(--dim); }
.pc-ui .cs-empty .e1 { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; font-size:1.5em; color:#fff; }
.pc-ui .cs-empty .e2 { margin:.6em 0 1.2em; }

.pc-ui .cs-info { position:absolute; right:3.2em; top:6.4em; bottom:3.6em; width:22.4em; display:flex; flex-direction:column; }
.pc-ui .ci-body { flex:1; min-height:0; padding:.9em 1.3em .4em; display:flex; flex-direction:column; gap:.4em; overflow:hidden; }
.pc-ui .ci-head { display:flex; align-items:center; gap:1em; }
.pc-ui .ci-head .nb.xl { font-size:1.5em; }
.pc-ui .ci-id { min-width:0; }
.pc-ui .ci-name { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; font-size:1.45em; line-height:1.02; letter-spacing:.015em; }
.pc-ui .ci-spons { margin-top:.2em; font-size:.82em; letter-spacing:.18em; text-transform:uppercase; color:var(--yel); }
.pc-ui .ci-tags { display:flex; flex-wrap:wrap; gap:.3em; }
.pc-ui .ci-tags .tag { font-size:.64em; padding:0 .6em; }
.pc-ui .ci-sec { display:flex; align-items:center; gap:.7em; margin-top:.2em; font-size:.74em; letter-spacing:.3em; text-transform:uppercase; color:var(--dim); font-weight:800; }
.pc-ui .ci-sec::after { content:''; flex:1; height:1px; background:linear-gradient(90deg, rgba(255,255,255,.25), transparent); order:1; }
.pc-ui .ci-ovr { order:2; font-family:var(--f-num); font-style:italic; letter-spacing:.08em; color:var(--yel); font-size:1.15em; }
.pc-ui .ci-stats { display:flex; flex-direction:column; }
.pc-ui .ci-stats .stat { grid-template-columns:8.4em 1fr 2em; gap:.5em; height:1.6em; }
.pc-ui .ci-stats .stat .sl { font-size:.74em; letter-spacing:.1em; }
.pc-ui .ci-basis { font-size:.86em; line-height:1.28; color:#d9e1f2; font-weight:600; letter-spacing:.015em; }
.pc-ui .ci-bt, .pc-ui .ci-bio { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.pc-ui .ci-bio { font-size:.86em; line-height:1.28; color:var(--dim); font-weight:600; letter-spacing:.015em; -webkit-line-clamp:3; margin-top:.2em; }
.pc-ui .ci-sw { display:flex; align-items:center; gap:.4em; font-size:.74em; letter-spacing:.3em; text-transform:uppercase; color:var(--dim); font-weight:800; margin-top:auto; }
.pc-ui .ci-sw span { margin-right:.6em; }
.pc-ui .ci-sw i { display:block; width:2.4em; height:1.1em; box-shadow:inset 0 0 0 1px rgba(255,255,255,.35); clip-path:polygon(.35em 0,100% 0,calc(100% - .35em) 100%,0 100%); }
.pc-ui .ci-foot { padding:.3em 1.3em 1.1em; display:flex; }
.pc-ui .ci-go { flex:1; height:2.9em; }

.pc-ui .cs-plate { position:absolute; left:27.9em; right:26.1em; bottom:3.6em; height:5em; display:flex; align-items:center; justify-content:center; gap:.7em; }
.pc-ui .pl-mid { flex:1; min-width:0; height:100%; display:flex; align-items:center; gap:1em; padding:0 1.6em 0 1em; background:linear-gradient(90deg, rgba(6,9,17,.9), rgba(10,15,27,.78)); clip-path:polygon(1em 0,100% 0,calc(100% - 1em) 100%,0 100%); position:relative; box-shadow:inset 0 -.2em 0 var(--red); }
.pc-ui .pl-t { flex:1; min-width:0; display:flex; flex-direction:column; }
.pc-ui .pl-n { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; font-size:1.1em; line-height:1.05; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
.pc-ui .pl-mid .nb.lg { font-size:.95em; }
.pc-ui .pl-s { font-size:.8em; letter-spacing:.16em; text-transform:uppercase; color:var(--yel); margin-top:.15em; }
.pc-ui .pl-i { display:none; }
.pc-ui .pl-arrow { flex:none; width:2.8em; height:3em; display:flex; align-items:center; justify-content:center; background:rgba(8,12,22,.85); clip-path:polygon(.5em 0,100% 0,calc(100% - .5em) 100%,0 100%); color:var(--yel); }
.pc-ui .pl-arrow svg { width:1.3em; height:1.3em; }
.pc-ui .pl-arrow.r svg { transform:scaleX(-1); }
.pc-ui .pl-arrow.is-focus, .pc-ui .pl-arrow:hover { background:var(--yel); color:#14110a; }
.pc-ui .page-h .hb { margin-left:auto; pointer-events:auto; }

/* ============================================================ SETUP / SETTINGS */
.pc-ui .su-main { position:absolute; left:3.2em; top:6.4em; bottom:3.6em; width:46.4em; display:flex; flex-direction:column; }
.pc-ui .tabs { display:flex; align-items:flex-end; gap:.35em; padding:.7em 1em 0; border-bottom:.16em solid var(--red); background:linear-gradient(180deg, rgba(255,255,255,.05), transparent); flex:none; }
.pc-ui .tab { position:relative; height:2.5em; padding:0 1.7em; font-family:var(--f-disp); font-weight:900; font-style:italic; text-transform:uppercase; letter-spacing:.1em; color:#b4bfd4; background:rgba(255,255,255,.07); clip-path:polygon(.7em 0,100% 0,calc(100% - .7em) 100%,0 100%); transition:background .12s, color .12s; cursor:pointer; }
.pc-ui .tab.on { background:linear-gradient(180deg, var(--red3), var(--red) 60%, var(--red2)); color:#fff; }
.pc-ui .tab.is-focus, .pc-ui .tab:hover { background:linear-gradient(180deg,#ffe36a,var(--yel)); color:#14110a; }
.pc-ui .tab-sh { display:flex; align-items:center; gap:.3em; margin:0 .4em 0 auto; align-self:center; opacity:.9; font-size:.8em; }
.pc-ui .tabs > .tab-sh:first-child { margin:0 .6em 0 0; }
.pc-ui .su-rows { flex:1; min-height:0; padding:.55em 1.1em; overflow:hidden; }
.pc-ui .row { position:relative; display:flex; align-items:center; gap:1em; height:2.75em; margin:.16em 0; padding:0 1.1em; background:linear-gradient(90deg, rgba(255,255,255,.07), rgba(255,255,255,.025)); clip-path:polygon(0 0,100% 0,calc(100% - .6em) 100%,0 100%); transition:background .12s; }
.pc-ui .row.is-focus { background:linear-gradient(90deg, rgba(255,194,14,.4), rgba(255,194,14,.07)); box-shadow:inset .26em 0 0 var(--yel); }
.pc-ui .row.locked { opacity:.62; }
.pc-ui .r-l { flex:none; width:13em; font-size:.88em; white-space:nowrap; font-weight:800; letter-spacing:.11em; text-transform:uppercase; display:flex; align-items:center; gap:.5em; }
.pc-ui .r-lock { display:none; font-size:.75em; }
.pc-ui .row.locked .r-lock { display:inline; }
.pc-ui .r-c { flex:1; min-width:0; display:flex; align-items:center; justify-content:flex-end; gap:.8em; }
.pc-ui .seg { display:inline-flex; gap:.28em; }
.pc-ui .sg { height:2.05em; padding:0 1em; font-size:.86em; font-weight:800; letter-spacing:.09em; text-transform:uppercase; color:#c5cee0; background:rgba(255,255,255,.1); clip-path:polygon(.45em 0,100% 0,calc(100% - .45em) 100%,0 100%); transition:background .12s, color .12s; cursor:pointer; white-space:nowrap; }
.pc-ui .sg:hover { background:rgba(255,255,255,.22); }
.pc-ui .sg.on { background:linear-gradient(180deg,#ffe36a,var(--yel) 60%,var(--yel2)); color:#14110a; }
.pc-ui .row.is-focus .sg.on { background:linear-gradient(180deg,#fff0a8,#ffd33a 60%,var(--yel)); box-shadow:0 0 .8em rgba(255,194,14,.5); }
.pc-ui .tg { position:relative; display:inline-flex; align-items:center; width:6em; height:2.05em; padding:0 .4em; background:rgba(255,255,255,.13); clip-path:polygon(.45em 0,100% 0,calc(100% - .45em) 100%,0 100%); cursor:pointer; transition:background .15s; }
.pc-ui .tg-l { position:relative; z-index:1; flex:1; font-size:.84em; font-weight:900; letter-spacing:.12em; text-align:right; padding-right:.8em; color:#aab4c8; }
.pc-ui .tg-k { position:absolute; left:.5em; top:.3em; bottom:.3em; width:1.7em; background:#aab4c8; transform:skewX(-14deg); transition:left .15s, background .15s; }
.pc-ui .tg.on { background:linear-gradient(90deg, #1d9c58, #2fe07b); }
.pc-ui .tg.on .tg-l { text-align:left; padding:0 0 0 .9em; color:#04210f; }
.pc-ui .tg.on .tg-k { left:calc(100% - 2.2em); background:#fff; }
.pc-ui .slt { position:relative; flex:1; max-width:22em; height:.8em; margin:0 .6em; background:rgba(255,255,255,.14); transform:skewX(-18deg); cursor:pointer; }
.pc-ui .slt::before { content:''; position:absolute; left:0; right:0; top:-.8em; bottom:-.8em; }
.pc-ui .slf { position:absolute; left:0; top:0; bottom:0; background:linear-gradient(90deg, var(--blue3), var(--yel)); }
.pc-ui .slk { position:absolute; top:50%; width:1em; height:1.8em; margin-left:-.5em; transform:translateY(-50%); background:#fff; box-shadow:0 0 .6em rgba(0,0,0,.5); }
.pc-ui .row.is-focus .slk { background:var(--yel); box-shadow:0 0 .9em rgba(255,194,14,.8); }
.pc-ui .slv { flex:none; width:4.2em; text-align:right; font-family:var(--f-num); font-style:italic; font-weight:900; font-size:1.15em; font-variant-numeric:tabular-nums; }
.pc-ui .su-foot { display:flex; align-items:center; gap:.9em; padding:.75em 1.2em .9em; border-top:1px solid var(--line); flex:none; background:rgba(0,0,0,.18); }
.pc-ui .su-foot .sp { flex:1; }
.pc-ui .su-go { min-width:13em; height:2.9em; }

.pc-ui .su-side { position:absolute; right:3.2em; top:6.4em; bottom:3.6em; width:23.8em; display:flex; flex-direction:column; }
.pc-ui .sd-car { display:flex; align-items:center; gap:.9em; padding:.8em 1.2em .6em; flex-wrap:wrap; }
.pc-ui .sd-t { flex:1; min-width:0; }
.pc-ui .sd-n { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; font-size:1.2em; line-height:1.05; }
.pc-ui .sd-s { font-size:.8em; letter-spacing:.16em; text-transform:uppercase; color:var(--yel); margin-top:.25em; }
.pc-ui .sd-chg { flex:none; width:100%; min-width:0; margin-top:.2em; }
.pc-ui .sub-ph { margin-top:.4em; background:linear-gradient(90deg, var(--blue2), rgba(11,58,143,0)); }
.pc-ui .su-side.is-settings .sub-ph, .pc-ui .su-side.is-settings .sd-kv { display:none; }
.pc-ui .sd-kv { padding:.5em 1.2em .2em; }
.pc-ui .kv { display:flex; align-items:baseline; justify-content:space-between; gap:1em; padding:.3em 0; border-bottom:1px solid rgba(255,255,255,.08); font-size:.92em; }
.pc-ui .kv .k { font-size:.82em; letter-spacing:.16em; text-transform:uppercase; color:var(--dim); font-weight:800; white-space:nowrap; }
.pc-ui .kv .v { text-align:right; font-weight:800; letter-spacing:.03em; }
.pc-ui .sd-track { margin:.6em 1.2em .9em; padding:.5em .9em; background:rgba(255,255,255,.06); border-left:.22em solid var(--red); display:flex; flex-direction:column; }
.pc-ui .tr-k { font-size:.68em; letter-spacing:.3em; text-transform:uppercase; color:var(--yel); }
.pc-ui .tr-v { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; font-size:1.05em; }
.pc-ui .tr-s { font-size:.78em; color:var(--dim); letter-spacing:.06em; }
.pc-ui .sd-tip { margin:auto 1.2em 1.1em; padding:.7em .9em; min-height:4.6em; background:linear-gradient(90deg, rgba(29,108,242,.22), rgba(29,108,242,.05)); border-left:.22em solid var(--blue3); display:flex; flex-direction:column; gap:.2em; }
.pc-ui .sd-tip:empty { visibility:hidden; }
.pc-ui .tp-k { font-size:.7em; letter-spacing:.3em; text-transform:uppercase; color:var(--blue3); }
.pc-ui .tp-t { font-size:.9em; font-weight:600; line-height:1.28; color:#dbe5fb; }

/* ============================================================ CONTROLS */
.pc-ui .ct-kb { position:absolute; left:3.2em; top:6.4em; bottom:7.8em; width:43.2em; display:flex; flex-direction:column; }
.pc-ui .ct-gp { position:absolute; right:3.2em; top:6.4em; bottom:7.8em; width:29.6em; display:flex; flex-direction:column; }
.pc-ui .ct-body { flex:1; min-height:0; padding:.9em 1.2em .6em; display:flex; flex-direction:column; gap:.8em; overflow:hidden; }
.pc-ui .ct-foot { position:absolute; left:3.2em; bottom:3.3em; }
.pc-ui .cl-leg { display:flex; gap:1em; font-family:var(--f-cond); font-style:normal; font-weight:700; letter-spacing:.1em; font-size:.82em; }
.pc-ui .lgd { display:inline-flex; align-items:center; gap:.4em; }
.pc-ui .lgd i { display:block; width:.8em; height:.8em; background:#aab4c8; transform:skewX(-14deg); }
.pc-ui .lgd.k-drive i { background:var(--red3); } .pc-ui .lgd.k-gear i { background:var(--yel); } .pc-ui .lgd.k-view i { background:var(--blue3); }
.pc-ui .kbd { position:relative; margin:.3em auto 0; flex:none; font-size:1em; }
.pc-ui .kk { position:absolute; display:flex; flex-direction:column; align-items:center; justify-content:center; background:linear-gradient(180deg,#252e45,#141a2b); border-radius:.38em; box-shadow:0 .17em 0 #070a12, inset 0 0 0 1px rgba(255,255,255,.1); color:#6d7a95; overflow:hidden; }
.pc-ui .kk b { font-family:var(--f-num); font-size:.86em; font-weight:900; font-style:italic; }
.pc-ui .kk i { font-style:normal; font-size:.5em; letter-spacing:.07em; margin-top:.15em; white-space:nowrap; font-weight:800; }
.pc-ui .kk.on { color:#fff; box-shadow:0 .17em 0 rgba(0,0,0,.55), inset 0 .1em 0 rgba(255,255,255,.35); }
.pc-ui .kk.on.k-drive { background:linear-gradient(180deg,var(--red3),var(--red2)); }
.pc-ui .kk.on.k-gear { background:linear-gradient(180deg,#ffe36a,var(--yel2)); color:#14110a; }
.pc-ui .kk.on.k-view { background:linear-gradient(180deg,#6fb0ff,var(--blue2)); }
.pc-ui .kk.on.k-sys { background:linear-gradient(180deg,#d4dbea,#7d8aa6); color:#10131a; }
.pc-ui .cl-grid { display:grid; grid-template-columns:1fr 1fr; gap:.2em 1.6em; flex:1; align-content:start; }
.pc-ui .bd { display:flex; align-items:center; gap:.8em; height:1.7em; border-bottom:1px solid rgba(255,255,255,.07); position:relative; padding-left:.8em; }
.pc-ui .bd::before { content:''; position:absolute; left:0; top:20%; bottom:20%; width:.28em; background:#aab4c8; }
.pc-ui .bd.k-drive::before { background:var(--red3); } .pc-ui .bd.k-gear::before { background:var(--yel); } .pc-ui .bd.k-view::before { background:var(--blue3); }
.pc-ui .cl-k { display:flex; align-items:center; gap:.25em; flex:none; min-width:7.2em; }
.pc-ui .cl-k .key { min-width:1.7em; height:1.5em; font-size:.82em; }
.pc-ui .cl-k .or { font-size:.7em; color:var(--dim); }
.pc-ui .cl-a { font-size:.88em; letter-spacing:.06em; text-transform:uppercase; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.pc-ui .gpad { width:100%; flex:none; display:block; overflow:visible; }
.pc-ui .gpad .gt { font:900 12px var(--f-num); fill:#fff; } .pc-ui .gpad .gt.dk { fill:#10131a; } .pc-ui .gpad .gt.sm { font-size:9.5px; }
.pc-ui .gpad .gl { font:800 13px var(--f-cond); fill:#e8eefb; letter-spacing:.06em; text-transform:uppercase; }
.pc-ui .cl-grid.pl { grid-template-columns:1fr 1fr; gap:0 1em; flex:none; }
.pc-ui .cl-grid.pl .cl-k { min-width:5.6em; }
.pc-ui .cl-grid.pl .cl-a { font-size:.78em; }
.pc-ui .key.pk { white-space:nowrap; }
.pc-ui .ct-note { margin-top:auto; font-size:.8em; line-height:1.35; color:var(--dim); font-weight:600; padding:.6em .9em; background:rgba(255,255,255,.05); border-left:.22em solid var(--blue3); }

/* ============================================================ ABOUT */
.pc-ui .ab-main { position:absolute; left:3.2em; top:6.4em; bottom:3.6em; width:44.8em; display:flex; flex-direction:column; }
.pc-ui .ab-main .ph svg { width:1.1em; height:1.1em; }
.pc-ui .ab-body { flex:1; min-height:0; padding:1.1em 1.6em .4em; }
.pc-ui .ab-lead { margin:0 0 .9em; font-size:1.12em; line-height:1.35; font-weight:700; color:#fff; letter-spacing:.015em; }
.pc-ui .ab-list { margin:0; padding:0; list-style:none; display:flex; flex-direction:column; gap:.7em; }
.pc-ui .ab-list li { position:relative; padding-left:1.3em; font-size:.94em; line-height:1.36; font-weight:600; color:#cfd8ea; letter-spacing:.012em; }
.pc-ui .ab-list li::before { content:''; position:absolute; left:0; top:.42em; width:.55em; height:.55em; background:var(--yel); transform:rotate(45deg); }
.pc-ui .ab-list b { color:#fff; font-weight:800; letter-spacing:.03em; }
.pc-ui .ab-foot { padding:.6em 1.4em 1.2em; flex:none; }
.pc-ui .ab-side { position:absolute; right:3.2em; top:6.4em; bottom:3.6em; width:26em; display:flex; flex-direction:column; }
.pc-ui .ab-emb { display:flex; align-items:center; gap:1em; padding:1.1em 1.3em .6em; }
.pc-ui .ab-emb svg { width:3.8em; height:3.8em; flex:none; filter:drop-shadow(0 .1em .4em rgba(255,194,14,.4)); }
.pc-ui .ab-tn { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; font-size:1.18em; line-height:1.08; }
.pc-ui .ab-ts { font-size:.78em; letter-spacing:.14em; text-transform:uppercase; color:var(--yel); margin-top:.3em; }
.pc-ui .ab-facts { padding:.3em 1.3em; }
.pc-ui .ab-facts .kv { flex-direction:column; align-items:flex-start; gap:.15em; }
.pc-ui .ab-facts .kv .v { text-align:left; font-weight:700; font-size:.95em; }
.pc-ui .ab-tech { margin:auto 1.3em 1.2em; font-size:.8em; letter-spacing:.06em; color:var(--dim); font-weight:600; }

/* ============================================================ PAUSE */
.pc-ui .s-pause { display:none; }
.pc-ui .pa-box { position:absolute; left:50%; top:50%; width:25em; transform:translate(-50%,-50%); }
.pc-ui .pa-title { margin-bottom:1.1em; }
.pc-ui .pa-k { font-size:.8em; letter-spacing:.36em; text-transform:uppercase; color:var(--yel); font-weight:800; }
.pc-ui .pa-title h2 { margin:0; font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; font-size:4.4em; line-height:.92; letter-spacing:.03em; text-shadow:.04em .05em 0 var(--red); }
.pc-ui .pa-title .stripes { height:.45em; margin-top:.5em; background:linear-gradient(110deg, var(--red) 0 33%, var(--yel) 33% 66%, var(--blue) 66%); clip-path:polygon(.6em 0,100% 0,calc(100% - .6em) 100%,0 100%); }
.pc-ui .pa-info { display:flex; gap:.5em; margin-bottom:1.2em; }
.pc-ui .pa-info > div { flex:1; padding:.5em .8em; background:rgba(8,12,22,.85); border-top:.18em solid var(--blue3); display:flex; flex-direction:column; }
.pc-ui .pa-info span { font-size:.66em; letter-spacing:.3em; text-transform:uppercase; color:var(--dim); }
.pc-ui .pa-info b { font-family:var(--f-num); font-style:italic; font-size:1.1em; }
.pc-ui .pa-menu .mbtn { font-size:1.1em; }

/* ============================================================ LOADING */
.pc-ui .s-loading { background:radial-gradient(ellipse at 50% 35%, #15233f 0, #0a1020 55%, #04060c 100%); overflow:hidden; }
.pc-ui .ld-bg { position:absolute; inset:0; overflow:hidden; pointer-events:none; }
.pc-ui .ld-bg i { position:absolute; top:-10%; bottom:-10%; width:12em; transform:skewX(-24deg); opacity:.55; animation:pc-ld-drift 9s ease-in-out infinite alternate; }
.pc-ui .ld-bg i:nth-child(1) { left:-4em; background:linear-gradient(180deg, rgba(227,17,45,.0), var(--red) 50%, rgba(227,17,45,0)); }
.pc-ui .ld-bg i:nth-child(2) { left:9em; width:5em; background:linear-gradient(180deg, rgba(255,194,14,0), var(--yel) 50%, rgba(255,194,14,0)); animation-delay:-3s; }
.pc-ui .ld-bg i:nth-child(3) { right:-6em; width:14em; background:linear-gradient(180deg, rgba(29,108,242,0), var(--blue) 50%, rgba(29,108,242,0)); animation-delay:-6s; }
@keyframes pc-ld-drift { from { transform:skewX(-24deg) translateX(-1.5em); } to { transform:skewX(-24deg) translateX(1.5em); } }
.pc-ui .ld-box { position:absolute; left:50%; top:50%; width:44em; transform:translate(-50%,-50%); text-align:center; }
.pc-ui .ld-emb { width:5.6em; height:5.6em; margin:0 auto .6em; filter:drop-shadow(0 .1em .8em rgba(255,194,14,.5)); }
.pc-ui .ld-emb svg { width:100%; height:100%; }
.pc-ui .ld-t1 { font-family:var(--f-disp); font-style:italic; font-weight:900; font-size:4.4em; line-height:.95; letter-spacing:.03em; text-shadow:.04em .05em 0 var(--red); }
.pc-ui .ld-t2 { font-size:1.2em; letter-spacing:.34em; text-transform:uppercase; color:var(--yel); font-weight:800; margin:.4em 0 2.4em; }
.pc-ui .ld-row { display:flex; justify-content:space-between; align-items:baseline; margin-bottom:.5em; font-size:.92em; letter-spacing:.2em; text-transform:uppercase; color:#cdd6e8; }
.pc-ui .ld-pct { font-family:var(--f-num); font-style:italic; font-size:1.7em; color:#fff; letter-spacing:.04em; font-variant-numeric:tabular-nums; }
.pc-ui .ld-bar { position:relative; height:1.1em; }
.pc-ui .ld-track { position:absolute; left:0; right:0; top:.2em; height:.7em; background:rgba(255,255,255,.14); transform:skewX(-24deg); overflow:hidden; }
.pc-ui .ld-fill { position:absolute; left:0; top:0; bottom:0; width:0; background:repeating-linear-gradient(110deg, var(--red) 0 .8em, var(--red3) .8em 1.6em); transition:width .25s ease-out; animation:pc-ld-stripe 1s linear infinite; background-size:2.3em 100%; }
@keyframes pc-ld-stripe { to { background-position:2.3em 0; } }
.pc-ui .ld-car { position:absolute; top:-1.35em; width:3.6em; margin-left:-2.4em; color:var(--yel); transition:left .25s ease-out; filter:drop-shadow(0 .1em .3em rgba(0,0,0,.6)); }
.pc-ui .ld-car svg { width:100%; display:block; }
.pc-ui .ld-tipbox { margin:3em auto 0; width:34em; padding:.8em 1.2em; background:rgba(5,8,15,.7); border-left:.25em solid var(--yel); text-align:left; min-height:5.2em; }
.pc-ui .ld-tk { display:block; font-size:.68em; letter-spacing:.34em; text-transform:uppercase; color:var(--yel); margin-bottom:.3em; }
.pc-ui .ld-tip { font-size:.95em; line-height:1.35; font-weight:600; color:#dbe3f4; }
.pc-ui .ld-disc { position:absolute; left:0; right:0; bottom:1.4em; text-align:center; font-size:.76em; letter-spacing:.14em; text-transform:uppercase; color:#7f8ba3; }

/* ============================================================ RESULTS */
.pc-ui .rs-banner { position:absolute; left:3.2em; top:6.4em; width:30em; padding:1em 1.4em 1.1em; background:linear-gradient(135deg, rgba(20,28,48,.94), rgba(6,9,17,.92)); clip-path:polygon(0 0,calc(100% - 1.2em) 0,100% 1.2em,100% 100%,0 100%); box-shadow:inset .3em 0 0 #9aa6bd; }
.pc-ui .rs-banner.gold { box-shadow:inset .3em 0 0 #ffc20e; background:linear-gradient(135deg, rgba(88,64,0,.92), rgba(10,12,20,.93)); }
.pc-ui .rs-banner.silver { box-shadow:inset .3em 0 0 #cfd6e4; }
.pc-ui .rs-banner.bronze { box-shadow:inset .3em 0 0 #d98a4a; }
.pc-ui .rb-k { font-size:.8em; letter-spacing:.34em; text-transform:uppercase; color:var(--yel); font-weight:800; }
.pc-ui .rb-p { font-family:var(--f-num); font-style:italic; font-weight:900; font-size:5.2em; line-height:.95; text-shadow:.04em .05em 0 rgba(227,17,45,.9); }
.pc-ui .rs-banner.gold .rb-p { color:#ffd54a; }
.pc-ui .rb-s { margin-top:.3em; font-size:.9em; letter-spacing:.07em; color:#d3dcee; font-weight:700; }
.pc-ui .rs-podium { position:absolute; left:3.2em; width:30em; top:19.4em; bottom:6.6em; display:flex; align-items:flex-end; justify-content:center; gap:.5em; }
.pc-ui .pd { flex:1; display:flex; flex-direction:column; justify-content:flex-end; min-width:0; height:100%; }
.pc-ui .pd-c { display:flex; flex-direction:column; align-items:center; gap:.4em; text-align:center; padding-bottom:.6em; }
.pc-ui .pd-c .nb.lg { font-size:1.1em; }
.pc-ui .pd-n { font-family:var(--f-disp); font-style:italic; font-weight:900; text-transform:uppercase; font-size:.95em; line-height:1.05; max-height:2.1em; overflow:hidden; }
.pc-ui .pd-s { font-size:.7em; letter-spacing:.14em; text-transform:uppercase; color:var(--dim); }
.pc-ui .pd-b { display:flex; align-items:center; justify-content:center; font-family:var(--f-num); font-style:italic; font-weight:900; font-size:3.6em; color:rgba(0,0,0,.55); clip-path:polygon(0 .6em,.6em 0,100% 0,100% 100%,0 100%); }
.pc-ui .pd.p1 .pd-b { height:62%; background:linear-gradient(180deg,#fff0a8,#ffc20e 45%,#b27900); }
.pc-ui .pd.p2 .pd-b { height:44%; background:linear-gradient(180deg,#f2f5fb,#b9c2d3 45%,#7e8aa4); }
.pc-ui .pd.p3 .pd-b { height:32%; background:linear-gradient(180deg,#ffd0a0,#cd7f32 45%,#85501b); }
.pc-ui .pd.me .pd-c .nb { filter:drop-shadow(0 0 .5em var(--yel)); }
.pc-ui .rs-table { position:absolute; right:3.2em; top:6.4em; bottom:6.6em; width:42.4em; display:flex; flex-direction:column; }
.pc-ui .rs-hd, .pc-ui .rs-row { display:grid; grid-template-columns:2.6em 3.6em 1fr 6.4em 7.6em 3.8em; align-items:center; gap:.7em; padding:0 1.2em 0 .8em; }
.pc-ui .rs-hd { height:2.3em; flex:none; background:linear-gradient(90deg, var(--red), var(--red2) 70%, rgba(152,9,29,.4)); font-family:var(--f-disp); font-weight:900; font-style:italic; text-transform:uppercase; letter-spacing:.12em; font-size:.82em; box-shadow:0 .14em 0 var(--yel); }
.pc-ui .rs-hd .r, .pc-ui .rs-row .r { text-align:right; }
.pc-ui .rs-body { flex:1; min-height:0; padding:.3em 0; }
.pc-ui .rs-row { height:2.35em; font-size:.92em; background:rgba(255,255,255,.04); margin:.12em .5em .12em 0; clip-path:polygon(0 0,100% 0,calc(100% - .5em) 100%,0 100%); }
.pc-ui .rs-row:nth-child(even) { background:rgba(255,255,255,.075); }
.pc-ui .rr-p { font-family:var(--f-num); font-style:italic; font-weight:900; text-align:center; font-size:1.1em; }
.pc-ui .rs-row.p1 .rr-p { color:#ffd54a; } .pc-ui .rs-row.p2 .rr-p { color:#d5dcea; } .pc-ui .rs-row.p3 .rr-p { color:#e39a5c; }
.pc-ui .rr-d { display:flex; flex-direction:column; min-width:0; line-height:1.05; }
.pc-ui .rr-d b { font-weight:800; text-transform:uppercase; letter-spacing:.03em; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.pc-ui .rr-d i { font-style:normal; font-size:.68em; letter-spacing:.14em; text-transform:uppercase; color:var(--dim); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.pc-ui .rs-row .fl { color:var(--purple); }
.pc-ui .rs-row .fl em { font-style:normal; font-size:.62em; margin-left:.4em; padding:.1em .45em; background:var(--purple); color:#14091f; letter-spacing:.1em; }
.pc-ui .rr-pt { color:var(--good); }
.pc-ui .rs-row.me { background:linear-gradient(90deg,#ffe36a,#ffc20e 60%,#ffb000); color:#14110a; text-shadow:none; }
.pc-ui .rs-row.me .rr-d i, .pc-ui .rs-row.me .rr-pt { color:#3a2d00; }
.pc-ui .rs-row.me .rr-p { color:#14110a; }
.pc-ui .rs-row.dnf { opacity:.55; }
.pc-ui .rs-row.is-focus { background:linear-gradient(90deg, rgba(77,155,255,.45), rgba(77,155,255,.12)); }
.pc-ui .rs-row.me.is-focus { filter:brightness(1.08); }
.pc-ui .rs-foot { position:absolute; left:3.2em; right:3.2em; bottom:2.2em; display:flex; gap:1em; justify-content:center; }
`;
