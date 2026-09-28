#!/bin/bash
# D: city screenshot helper: tools/D/shot.sh name "pos" "look" time [extra-url-params] [only]
# waits for terrain + city idle, hides the HUD, writes shots/D/<name>.png and shots/D/<name>.json (summary)
cd "$(dirname "$0")/../.." || exit 1
NAME=$1; POS=$2; LOOK=$3; TIME=$4; EXTRA=$5; ONLY=${6:-terrain,water,city}
node tools/shot.mjs --url "/?autostart=1&test=1&only=$ONLY&camera=free&pos=$POS&look=$LOOK&time=$TIME$EXTRA" \
  --eval "engine.settings.set('showHud', false); await engine.terrain?.waitIdle?.(90000); const ok = await engine.city?.waitIdle?.(150000); await new Promise(r => setTimeout(r, 1500)); const i = engine.renderer.info; return { cityIdle: ok, stats: engine.city?.stats }" \
  --frames 3 --out shots/D/$NAME.png --w 960 --h 540 --timeout 400000 > shots/D/$NAME.json 2>&1
node -e "const s=JSON.parse(require('fs').readFileSync('shots/D/$NAME.json','utf8').replace(/^[^{]*/,'')); console.log(JSON.stringify({ok:s.ok, load:s.loadSeconds, err:s.error, loadErrors:s.loadErrors, engineErrors:s.engineErrors, render:s.render, eval:s.shots?.[0]?.evalResult, console:(s.console||[]).filter(l=>!l.startsWith('[log] [boot]')).slice(0,12)}, null, 1))"
