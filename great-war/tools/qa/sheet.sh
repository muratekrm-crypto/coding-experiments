#!/bin/bash
# Contact sheet of a film: one frame per shot (or the times you give), with subtitles and titles.
# usage: tools/qa/sheet.sh <filmId> <out.png> [width=400] [cols=4] [frac=0.6 | t1,t2,...]
#   frac: where in each shot to grab the frame (0..1), or explicit times (e.g. 12.5 or 3,7.5,12)
# Needs the static server: (cd great-war && node tools/serve.mjs 8765 &)
id=$1; out=$2; w=${3:-400}; cols=${4:-4}; frac=${5:-0.6}
cd "$(dirname "$0")/../.."
if [[ "$frac" == *,* ]] || awk "BEGIN{exit !($frac > 1)}"; then t=$frac; else
t=$(node -e "const f=JSON.parse(require('fs').readFileSync('data/films/$id.json','utf8'));let s=0,a=[];for(const sh of f.shots){const d=sh.dur||6;a.push(+(s+d*$frac).toFixed(2));s+=d;}console.log(a.join(','))"); fi
n=$(echo "$t" | tr ',' '\n' | wc -l)
rows=$(( (n + cols - 1) / cols ))
h=$(( rows * (w * 100 / 239 + 4) + 8 ))
W=$(( cols * (w + 4) + 8 ))
node tools/shot.mjs "http://localhost:8765/tools/qa/sheet.html?id=$id&cols=$cols&w=$w&t=$t" "$out" $W $h "window.done===true" 900000
