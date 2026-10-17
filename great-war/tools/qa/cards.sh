#!/bin/bash
# Contact sheet of a film's name cards: one frame per card, 1.4 s after it appears.
# usage: tools/qa/cards.sh <filmId> <out.png> [width=480] [cols=3]
id=$1; out=$2; w=${3:-480}; cols=${4:-3}
cd "$(dirname "$0")/../.."
t=$(node --input-type=module -e "
import fs from 'node:fs';
import { applyCasting, nameCards } from './js/film/cast.js';
const film = applyCasting(JSON.parse(fs.readFileSync('data/films/$id.json', 'utf8')), JSON.parse(fs.readFileSync('data/films/_casting.json', 'utf8')));
let s = 0; const st = film.shots.map((x) => { const v = s; s += x.dur || 6; return v; });
console.log(nameCards(film).map((c) => (st[c.shot] + Math.min(c.t0 + 1.4, c.t1 - 0.2)).toFixed(2)).join(','));")
[ -z "$t" ] && { echo "$id: no name cards"; exit 0; }
[[ "$t" != *,* ]] && t="$t,$t"
exec tools/qa/sheet.sh "$id" "$out" "$w" "$cols" "$t"
