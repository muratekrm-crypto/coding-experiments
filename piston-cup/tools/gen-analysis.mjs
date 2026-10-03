// Generates docs/MOVIE_ANALYSIS.md from src/data/roster.js + docs/research/*  (run: node tools/gen-analysis.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { ROSTER } = await import(path.join(root, 'src/data/roster.js'));
const { LAIS } = await import(path.join(root, 'src/data/trackdef.js'));
const research = JSON.parse(fs.readFileSync(path.join(root, 'docs/research/racers.json'), 'utf8'));
const byRid = Object.fromEntries(research.map((r) => [r.id, r]));
let ratings = {};
try { ratings = JSON.parse(fs.readFileSync(path.join(root, 'docs/research/ratings.json'), 'utf8')); } catch {}

const pct = (x) => (x >= 1 ? '+' : '') + ((x - 1) * 100).toFixed(1) + '%';
const sw = (c) => '`' + c + '`';
const L = [];
L.push(`# Analysis of the *Cars* (2006) Piston Cup racers and the Los Angeles International Speedway

> ## Read this first - how this analysis was made (and what it is not)
> * **I did not watch the film and I cannot scan video.** I have no way to view or extract frames from the movie.
>   Everything below comes from ~110 web-search result *summaries* of public fan wikis (Pixar Cars wiki, DPW, Wikipedia, IMDb, toy/diecast listings, transcript summaries).
>   The pages themselves were blocked by the sandbox's network policy, so no page was read in full.
> * Colour values are **my hex approximations of colour *names* found in those summaries** (confidence tags: *sourced* = a source named the colours; *inferred* = my reading). They are not sampled from film frames.
> * The track's real geometry in the film is not documented anywhere I could reach; the game's track is a **reconstruction** built from the facts in the "Sourced" list plus Auto Club Speedway (Fontana), which the wiki says LAIS is based on.
> * All 3D models, liveries, textures and sounds are generated procedurally by code. No assets from the film were used. Unofficial fan project, not affiliated with Pixar/Disney.

## 1. The final race in the film (Los Angeles tie-breaker)
* After the Dinoco 400 at Motor Speedway of the South ends in the first three-way tie in league history, a winner-takes-all **200-lap tie-breaker** is held at **Los Angeles International Speedway**.
* **Only three cars race**: #43 Strip "The King" Weathers (Dinoco, starts 1st), #86 Chick Hicks (Hostile Takeover Bank, 2nd), #95 Lightning McQueen (Rust-eze, 3rd).
* Sequence (sources): McQueen is distracted early and rallied by Doc and the Radiator Springs crew in his pit; Chick deliberately punctures McQueen's tyre (~10 laps to go), the pace car comes out, Guido's ~4-second stop gets McQueen ahead of it; on the last lap Chick sideswipes The King, who flips across the infield; McQueen stops just before the finish line, reverses and pushes The King across. Chick is the official winner and is booed and pelted by the crowd. The scoring pylon shows 43 / 86 / 95.
* The other 33 racers in the roster below come from the film's first race (the Dinoco 400 field of 36) - the game lets every one of them run at LAIS in a full-field race, and offers a faithful 3-car **Tie-Breaker** preset.

## 2. All racers (36 playable cars)
The roster is the 36-car Dinoco 400 field. Notes: two racers share #84 (Mac iCar and Davey Apex) per the wiki; Cal Weathers (#42) first appears in *Cars 3* and is therefore **not** included.

| # | Driver | Sponsor | Body basis (per sources) | Game body | Livery colours | Eyes | Colour confidence |
|---|---|---|---|---|---|---|---|`);
for (const r of ROSTER) {
  const m = byRid[r.researchId] || {};
  L.push(`| ${r.number} | ${r.driver}${r.cameo ? ' *(cameo)*' : ''}${r.inTieBreaker ? ' **(LA tie-breaker)**' : ''} | ${r.sponsor} | ${(m.bodyBasis || '').replace(/\|/g, '/').slice(0, 150)} | ${r.archetype} | ${sw(r.colors.primary)} ${sw(r.colors.secondary)} ${sw(r.colors.accent)} | ${sw(r.eye)} | ${r.confidence} |`);
}
L.push(`
### Per-racer notes (livery, personality, role)
`);
for (const r of ROSTER) {
  const m = byRid[r.researchId] || {};
  L.push(`**#${r.number} ${r.driver} - ${r.sponsor}** - ${m.livery || ''} ${m.personality ? '*' + m.personality + '*' : ''}${r.inTieBreaker ? ' Tie-breaker: ' + (m.tieBreakerRole || '') : ''}\n`);
}
L.push(`## 3. How the analysis became game data
Each racer maps to (a) a **body archetype** (silhouette generator) and (b) **performance multipliers** relative to a baseline Piston Cup stock car. Multipliers are my interpretation of each character (light/agile rookie, aerodynamic veteran, heavy aggressive runner-up, ...) kept within a few percent so the field stays competitive; they are *game design*, not film data.

| Archetype | Used by | Notes |
|---|---|---|
| \`mcqueen\` | #95 | Hand-built hybrid of NASCAR stock car and curvy Le Mans racers (Lola T70, Ford GT40) with Corvette C6 / Dodge Viper cues; low, rounded |
| \`superbird\` | #43 | 1970 Plymouth Superbird: long nose cone, tall rear wing |
| \`hicks\` | #86 | 1980s Buick Regal/Grand National style: boxy coupe, big moustache grille |
| \`stock\` / \`stockCoupe\` | the other 33 | generic Piston Cup sedan / coupe stock cars (the wiki names fictional models; the exact real-world bases are mostly unconfirmed) |

| # | Driver | Power | Mass | Grip | Drag | Downforce | Brake | Agility | AI skill | AI aggression |${Object.keys(ratings).length ? ' Top speed | Accel | Handling | Braking | Stability |' : ''}
|---|---|---|---|---|---|---|---|---|---|---|${Object.keys(ratings).length ? '---|---|---|---|---|' : ''}`);
for (const r of ROSTER) {
  const p = r.perf; const rt = ratings[r.id];
  L.push(`| ${r.number} | ${r.driver} | ${pct(p.power)} | ${pct(p.mass)} | ${pct(p.grip)} | ${pct(p.drag)} | ${pct(p.downforce)} | ${pct(p.brake)} | ${pct(p.agility)} | ${r.ai.skill.toFixed(2)} | ${r.ai.aggression.toFixed(2)} |${rt ? ` ${rt.topSpeed} | ${rt.acceleration} | ${rt.handling} | ${rt.braking} | ${rt.stability} |` : ''}`);
}
L.push(`
## 4. Los Angeles International Speedway

### Sourced facts (from web-search summaries of the Cars wikis)
* Oval ("ovular shape, with one straightaway bearing a slight curve"), massive grandstands, bright stadium lights.
* Infield: a large field for caravans to watch from, **pit row**, sponsor tents, and a sandy lot for trailers.
* Capacity: announcer Darrell Cartrip says nearly **200,000 fans** (the fans are cars; production notes quote ~100,000+ animated cars).
* Architecture: the entrance is based on the **Los Angeles Memorial Coliseum**; overall a blend of the Coliseum, the Arroyo Seco in Pasadena (Rose Bowl) and **Auto Club Speedway** in Fontana ("similar locations, bankings, lengths, and number of racing lines").
* Scoring **pylon** (inspired by the Indianapolis one) shows 43 / 86 / 95. Blimp: the grey Lightyear blimp "Al Oft". Tyre brand: **Lightyear**.
* Announcers: Bob Cutlass and Darrell Cartrip. Pace car: Charlie Checker.

### Auto Club Speedway (the real-world model), sourced
2-mile D-shaped oval; banking 14° in the turns, 11° on the front stretch, 3° on the back stretch; front stretch 3,100 ft, back stretch 2,500 ft; 75 ft wide with a 15 ft apron.

### The game's LAIS (reconstruction - NOT film-accurate geometry)
| Parameter | Value | Basis |
|---|---|---|
| Lap length | 2.000 mi (3,219 m) | ACS-like |
| Layout | D-shaped oval, front stretch with a gentle outward bulge (~2.5 km radius), turn radius ${LAIS.turnRadius} m | "one straightaway bearing a slight curve" |
| Width | ${(LAIS.halfWidth * 2).toFixed(0)} m + ${LAIS.apronWidth} m flat apron | ACS: 75 ft + 15 ft apron |
| Banking | turns ${LAIS.bankTurns}°, front ${LAIS.bankFront}°, back ${LAIS.bankBack}° | ACS |
| Pit road | along the front stretch, infield side, ${LAIS.pit.stallCount} stalls, pit wall, 55 mph limit | film: "pit row" in the infield |
| Infield | pit row, sponsor tents, caravan field, sandy trailer lot | sourced |
| Stands | continuous multi-tier concrete bowl, Coliseum-style arched facade at the start/finish, ~200k *car* fans | sourced + design |
| Pylon, blimp, scoreboard | IMS-style scoring pylon, Lightyear blimp, video boards | sourced (pylon, blimp), design (video boards) |
| Sky / sun / hills / skyline | bright Southern-California afternoon, hazy hills, LA skyline on the horizon | **design choice - not documented in any source I could reach** |

### Still unknown (film not viewed)
Exact track geometry and length; time of day, sky and sun angle; surroundings (mountains, skyline, palms, freeway); surface colour and line markings; grandstand colours, tiers and roof design; banner text; where exactly the tyre puncture and the crash happen; the exact lap numbers of the events; Dinoco blimp (not sourced); exact colour of every livery. If you can supply reference frames or screenshots I can match these precisely.

## 5. Sources (titles/URLs returned by search)
See \`docs/research/track.md\` (source list) and \`docs/research/racers.json\` (per-racer \`sources\`). Main ones: Pixar Cars wiki (pixarcars.fandom.com: Los Angeles Tie-Breaker Race, Los Angeles International Speedway, Dinoco 400, Piston Cup racer pages), Disney/Pixar Cars Wiki (dpcarswiki.com), Wikipedia (Cars (film), Auto Club Speedway, Los Angeles Memorial Coliseum), IMDb, Mattel/diecast listings.
`);
fs.writeFileSync(path.join(root, 'docs/MOVIE_ANALYSIS.md'), L.join('\n'));
console.log('wrote docs/MOVIE_ANALYSIS.md', L.join('\n').length, 'chars');
