# UI (src/ui) – menus + HUD

DOM/CSS overlay in a Piston Cup TV-broadcast style (angled glossy panels, number badges in racer colours, condensed system font stacks, no external assets, no canvas; SVG only for the tach, the minimap and icons). Everything scales from one number: the root `font-size` is `min(W/80, H/45)` px, so 16:9, 4:3 and phone landscape use the same layouts (`ui-sm`, `ui-xs`, `ui-43` classes tweak the compact cases). `prefers-reduced-motion` is honoured.

Dev page: `dev/ui.html` (`node build.mjs src/dev/ui.js`), `window.__screen('main'|'carselect'|'setup'|'settings'|'controls'|'about'|'hud'|'hud-small'|'hud-pit'|'hud-flag'|'hud-countdown'|'pause'|'results'|'loading')`, `window.__perf()`. Screenshots: `docs/screenshots/ui-*.png`.

## Mounting
```js
import { UI } from './ui/UI.js';
const ui = new UI(rootEl, { roster: ROSTER, track });   // rootEl: positioned full-screen div above the WebGL canvas
ui.onAction = (type, payload) => {};                     // single callback for every event (below)
ui.on('select-car', (p) => {});  ui.off(type, fn);       // or per-type listeners
ui.onSound = (name) => {};                               // 'click' | 'confirm' | 'back' | 'hover'  (optional)
```
Racers are keyed by `id` (two cars share #84). Opponent limit = `roster.length - 1`.

## Screens / methods
| call | notes |
|---|---|
| `showMainMenu()` | Race, Time Trial, Choose Car, Settings, Controls, About. Shows the current racer card. |
| `showCarSelect({selectedId})` | 3 featured pinned, grid of the rest, search (`/` or Y) + chips, Q/E or LB/RB = prev/next. Info panel with 5 stat bars, body basis, bio, `sourced`/`inferred` livery badge. |
| `showRaceSetup(defaults?, {mode:'race'\|'timetrial'})` | Tabs Race / Driving / Video / Audio. `defaults` = partial settings (flat keys, or the structured options object). |
| `showSettings()` | Same component without the Start button. |
| `showControls()`, `showAbout()` | Keyboard diagram + gamepad diagram; honest disclaimer (unofficial, film not viewed, fictional property of owners, procedural art). |
| `showLoading(progress 0..1, text)` / `hideLoading()` | Progress bar + rotating tips. |
| `showPause(info?)` / `hidePause()` | Resume, Restart (confirm), Settings, Controls, Quit (confirm). `info` defaults to the last HUD state. |
| `showResults({mode, laps, playerId, trackName?, fastestId?, rows:[{position,id,bestLap,totalTime,gap,lapsDown,points?,dnf?,isPlayer?}]})` | Podium (not in time trial), banner, full table, Race again / Change car / Main menu. Points default to 43,40,39,38… (+1 fastest lap). |
| `hideAll()` | Closes every menu/modal (HUD untouched). |
| `showHud(bool)` | `ui.hud.update(state)` every frame. |
| `toast(text, kind='info'\|'good'\|'warn'\|'bad', ms)`, `radio(sender, text, ms)`, `setCountdown(3\|2\|1\|'GO'\|null)`, `showFlag('green'\|'yellow'\|'white'\|'checkered'\|'red'\|'blue'\|'black'\|null)` | Overlay pieces. `state.race.flag` drives the flag too. |
| `setRatings({id: {topSpeed,acceleration,handling,braking,stability}})` | 0..100. Missing ids fall back to values derived from `racer.perf`. |
| `setTrack(track)` | Rebuilds the minimap + track facts. |
| `selectCar(id)`, `selectedId`, `getSettings()`, `getOptions(mode)`, `setSetting(key,value)`, `setUnits('mph'\|'kph')`, `confirm({title,text,yes,no})` → Promise | helpers |
| `carPreviewRect` | DOMRect of `#car-preview` (zero size unless car select / main menu is up). Also event `preview-rect` after layout/screen changes. |
| `menuOpen` | true while an interactive menu or modal is open. The UI captures keys then (capture phase, `stopImmediatePropagation`), so the game should skip its own key handling. |

## Events (`onAction(type, payload)`)
`select-car {id,racer}` · `confirm-car {id,racer}` · `open-carselect {selectedId}` · `start-race options` · `settings-changed {key,value,settings,options}` · `resume` · `restart` · `quit-to-menu` · `race-again options` · `change-car` · `main-menu` · `pause` / `pit-request` (touch buttons in the HUD, shown on coarse pointers) · `screen {name}` · `preview-rect rect` · `layout`.
`confirm-car` is emitted after the UI has returned to the previous screen, so a handler may show another screen.

### `start-race` options
```js
{ mode:'race'|'timetrial', carId, preset:'tiebreaker'|'field'|'custom', laps, opponents, opponentIds?, filmLaps?,
  difficulty:'rookie'|'pro'|'champion'|'legend', start:'grid'|'rolling', pitStops, tyreFuel:'off'|'normal'|'realistic' (+ aliases tyreWear, fuel),
  damage:'off'|'cosmetic'|'full', assists:{abs,tcs,stability,steerAssist,autoShift}, camera:'chase'|'hood'|'bumper'|'tv', units:'mph'|'kph',
  quality:'low'|'medium'|'high'|'ultra', resolutionScale:0.5..1.5, fov:50..110, volumes:{master,engine,ambience,sfx} }
```
Presets: `tiebreaker` = the film's three cars (The King, Chick Hicks, McQueen; `opponentIds` = those ids minus the player's car, `filmLaps: 200`, pick a shorter `laps` to compress), `field` = `roster.length-1` opponents, `custom` = the slider (0-35). Time trial forces 0 opponents. All settings persist in `localStorage['pistoncup.ui.v1']` (try/catch wrapped).

## HUD state (`ui.hud.update(state)`)
```js
{ player:{speedKph,rpm,maxRpm,redlineRpm,gear,throttle,brake,steer,fuelPct,tireWear:[FL,FR,RL,RR](remaining 0..1),tireTemp:[°C×4],
          damage:{front,rear,left,right},drafting,latG,lap,bestLap,lastLap,curLap,position,total,gapAhead,gapBehind,inPit,pitLimit(kph),pitLimiterOn},
  race:{lap,laps,flag,elapsed,mode:'race'|'timetrial'},
  standings:[{id,number,name,sponsor,color,position,gap(s to leader),lapsDown,lastLap,isPlayer,inPit,retired}],
  cars:[{s,color,isPlayer}] }          // s = distance along the centre line (minimap)
```
Allocation-light: every value is cached and the DOM is only written on change; the tower refreshes at 10 Hz, minimap dots at 30 Hz, the live lap timer at 20 Hz. Measured `hud.update` with 40 standings rows + 40 cars: ~0.01-0.02 ms (0.09 ms including a forced style/layout per frame). The tower shows up to 22 rows by viewport height (about 15 at 16:9, 8 on phone landscape); when the player is outside the visible top block it shows P1 plus a window centred on the player. `hud.setUnits`, `hud.layout`, `hud.reset()` (clears toasts/radio/flag/countdown + caches) are also public.

## Navigation
Arrows / WASD move focus spatially, Enter/Space activate, Esc/Backspace back, Q/E or PageUp/PageDown tabs, `/` search. Left/right change values on setup rows. Gamepad: d-pad or left stick, A, B, LB/RB, Y (search), Start (resume on pause). Hint bars switch between keyboard and pad glyphs depending on the last input used. Mouse: hover focuses, click activates, setup sliders are draggable.

## Known gaps
No gamepad glyph remapping for non-Xbox layouts, no key rebinding, no translation. Fonts depend on installed condensed faces (Bahnschrift/Oswald/Arial Narrow/Impact stack, falls back to bold italic Arial).
