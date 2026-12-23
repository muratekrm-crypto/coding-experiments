# Fifty causes

Appendix to [`design.md`](../design.md). Workshop facts come from [`research/diagnosis.md`](../research/diagnosis.md). Where that page marks a disagreement between sources, the game picks one reading and keeps to it everywhere (rule R3: one clue, one meaning).

**Reading the tables**
- *Signs* are what the simulation must produce. Order: sound · sight · touch · smell · behaviour.
- *Doubles → split*: the honest look-alikes and the cheapest test that separates them.
- *Misleads*: the test or assumption that fools a careless mechanic.
- *Tempting patch → next*: what people will try, and what it does to the car.
- **W** = first week it may appear.
- "Dots" = the Scribbler's marks, one per turn of the crank.

---

## A. Belt, charging, starting

| # | id | W | What's wrong | Signs | Doubles → split | Misleads | Proper fix | Tempting patch → next |
|--:|---|:-:|---|---|---|---|---|---|
| 1 | `belt_slack` | 1 | Fan belt stretched and glazed | Squeal when starting, blipping, with lights on · shiny belt, black dust · thumb pushes it in too far · hot rubber · charge lamp glows at idle | `pump_bearing`, `alt_bearing` (a stiff pulley makes a good belt squeal) → water on the belt: slack gets **louder**; belt off, spin each pulley | New belt squeals again if a pulley is stiff | Tension it, or new belt and tension | Soap: quiet for hours. Tights: a day or two. **Too tight → kills pump or alternator bearing** |
| 2 | `alt_bearing` | 1 | Alternator bearing dry | Growl that climbs with revs, dots drift against it · grease ring on the housing · rough when spun, body buzzes | `pump_bearing` → rod on each housing; belt off, spin by hand | The bracket carries the pump's growl into the alternator | Exchange unit, or Vahit presses a bearing | Oil dribbled in: quiet for days. Looser belt → squeal, flat battery |
| 3 | `alt_dead` | 3 | Alternator brushes gone | Charge lamp on · lights fade at night · battery flat every other day | `belt_slack` (slipping doesn't charge), `battery_tired` → press the belt; lights don't brighten with revs | A new battery "fixes" it for three days | Brushes or exchange unit | Fresh battery → same again |
| 4 | `clamp_dirty` | 1 | Battery clamp furred | Rapid clicking, or nothing, now and then · green-white fur · clamp turns by hand | `battery_tired`, `starter_worn`, `earth_strap` → twist the clamp and try again | Lights work, so it "can't be the battery" | Clean and tighten. **Free** | Hit it → works until the next bump |
| 5 | `earth_strap` | 3 | Engine earth strap broken | Slow, groaning crank with a good battery · frayed braid behind the engine · throttle cable **hot** after cranking · burnt dust · in the worst case it cranks only when you press the accelerator | `battery_tired`, `starter_worn` → jump lead from engine block to battery | Everything electrical looks guilty | New strap. Very cheap | Wire: thin wire runs hot → throttle cable burns through |
| 6 | `battery_tired` | 3 | Battery worn out | Slow crank on cold mornings, lights die while cranking · bulged case · fine after a drive | `clamp_dirty`, `alt_dead`, `earth_strap` → stand overnight; swap in the shop battery | Cranks well in a warm shop | New battery | Charge it → until the next frost |
| 7 | `starter_worn` | 3 | Starter brushes and pinion worn | One solid click, lights stay **bright** · push-start works · tap it and it turns, once or twice | `earth_strap`, `battery_tired` → lights; tap; jump lead changes nothing | The tap makes it look cured | Exchange unit | Tapping: a few starts → stranded |

## B. Ignition

| # | id | W | What's wrong | Signs | Doubles → split | Misleads | Proper fix | Tempting patch → next |
|--:|---|:-:|---|---|---|---|---|---|
| 8 | `plug_fouled` | 1 | One plug sooted or oiled | Missing beat at idle, a dead spike every second dot · tea ripples in threes · plug black or wet · shakes | `lead_cracked`, `valve_burnt`, `head_gasket` → pull leads to find the cylinder, then **swap the plug**: the fault moves with it | A new plug helps for a day if oil or a rich mixture did it | Clean and gap, or new plug | Burn it clean over a flame: fine. Matchbox-card gap: honest trick, works |
| 9 | `lead_cracked` | 1 | One plug lead cracked | Missing beat, worse wet and under load, dry snapping tick · blue spark jumping in the dark | `plug_fouled`, `cap_tracked`, `tappet_loose` (the snap sounds like one) → mist in the dark; swap the lead | Runs perfectly in a dry shop | New lead | Tape: fine until it rains → dead cylinder, soaked plug |
| 10 | `cap_tracked` | 2 | Distributor cap cracked, burnt line inside | Stumbles on **changing** cylinders, terrible in the wet · hairline inside the cap | `lead_cracked`, `points_worn` → wipe the inside dry; lamp inside the cap | Pulling leads gives a different answer each time | New cap | Scrape the line with a nail: days → comes back wider |
| 11 | `points_worn` | 1 | Points burnt, gap gone, spark late | Flat, hard to start, pops when you lift off · all four plugs alike · runs hot | `fuel_filter`, `rad_clogged`, `clutch_worn` → turn the distributor a little: it changes; look at the points | Looks like a cooling problem | New points, set gap, set timing by ear or light | File them, matchbox-card gap: weeks. Too much advance → rattles uphill |
| 12 | `coil_hot` | 2 | Coil breaks down when hot | Dies after a quarter of an hour, starts again when cold · coil too hot to hold | `fuel_filter`, `pump_diaphragm` → is there a spark *at the moment it dies*? | Always works when you test it | New coil | **Wet rag on the coil**: works as long as the rag is wet |

## C. Cooling

| # | id | W | What's wrong | Signs | Doubles → split | Misleads | Proper fix | Tempting patch → next |
|--:|---|:-:|---|---|---|---|---|---|
| 13 | `hose_split` | 1 | Water hose split | Hiss when hot · steam, wet trail, white crust · soft or sticky hose · sweet · needle climbs | `rad_leak`, `pump_bearing`, `cap_weak` → wipe dry, get it hot, see what gets wet **first** | Air carries drips backwards | New hose and clips | Tape: one trip. Inner tube with wire: days. Putty: cracks as it flexes → sudden total loss, `head_gasket` |
| 14 | `cap_weak` | 1 | Pressure cap seal gone | Boils over though it never got very hot · crust round the filler · hose stays **soft** when hot | `head_gasket`, `rad_clogged`, `fan_worn` → squeeze the top hose hot | Topping up hides it for a day | New cap | Rubber ring from a tube: works. **New cap on old hoses → the oldest hose bursts** |
| 15 | `rad_leak` | 2 | Radiator pinhole | Drip front centre · green-white crust on the core · sweet | `hose_split`, `cap_weak` → lamp on the core | | Vahit solders it, a day | Egg: a day or two. Soap: hours. Putty: weeks if clean → **egg clogs it** (`rad_clogged`), and smells at the next opening |
| 16 | `rad_clogged` | 2 | Radiator furred up | Hot uphill and at speed, fine in town · hot at the top, **cold patches** by hand | `thermostat_stuck`, `points_worn`, `head_gasket` → hand across the core | A new thermostat changes nothing | Vahit cleans it, a day | Take the thermostat out: seems cured → cold engine, no heater, more fuel |
| 17 | `pump_bearing` | 1 | Water pump bearing and seal | Growl with revs · drip from the hole under the pump · fan rocks by hand | `alt_bearing`, `hose_split` → rock the fan; rod on the pump | Looks like a hose leak | New pump | Looser belt, grease: days → throws the belt, boils |
| 18 | `thermostat_stuck` | 2 | Thermostat stuck shut, or open | **Shut:** needle shoots up in minutes, top hose stays cold · **Open:** never warms, cold heater, sooty plugs | `rad_clogged`, `cap_weak` → a hand on both hoses while it warms | | New thermostat, new gasket | Leave it out → as above. Cardboard gasket: fine for months |
| 19 | `fan_worn` | 2 | Electric fan motor worn (Fındık) | **Tick or scrape with no relation to the dots**, only when hot; later the fan stops · overheats only standing still | `tappet_loose`, `manifold_leak`, `rad_clogged` → hold the fan; does it follow the revs? | Two good mechanics were fooled in real life | New motor | Wire it straight to the battery: runs always → flat battery |

## D. Fuel and air

| # | id | W | What's wrong | Signs | Doubles → split | Misleads | Proper fix | Tempting patch → next |
|--:|---|:-:|---|---|---|---|---|---|
| 20 | `vacuum_leak` | 1 | Vacuum pipe or manifold gasket leaks | Idle races or hunts, thin hiss · one corner of the tea trembles | `choke_stuck`, `points_worn` → pinch the pipe; soapy water on the joint | Turning the idle screw hides it | New pipe or gasket | Tape or gum: works for weeks, it's cold there → lean, hot valve |
| 21 | `fuel_filter` | 2 | Fuel filter blocked | Pulls, then starves uphill after a minute, recovers if you wait · brown filter glass, half empty | `coil_hot`, `clutch_worn`, `mat_pedal` → do the revs **fall** (fuel) or **rise** (clutch)? | Perfect at idle | New filter | Blow through it backwards: a week. Leave it out → dirt in the carburettor (`float_flood`) |
| 22 | `float_flood` | 3 | Float valve stuck, carburettor floods | Raw petrol smell, black smoke, won't start hot · wet carburettor · sooty plugs | `choke_stuck`, `pump_diaphragm`, `nest_airbox` → look down it with the engine off: still dripping | Looks like a leak | Take it apart and clean it | Tap the bowl: a day → fuel in the oil |
| 23 | `pump_diaphragm` | 3 | Fuel pump diaphragm torn | Starves, **oil level goes up**, dipstick smells of petrol | `fuel_filter`, `float_flood` → sniff the dipstick | A new filter helps nobody | New pump, **and new oil** | Rubber cut from a tube: petrol eats it in days → thin oil, `big_end` |
| 24 | `choke_stuck` | 3 | Choke flap stuck | **Shut:** black smoke and hunting when warm · **Open:** won't start cold | `float_flood`, `vacuum_leak` → pull the knob, watch the flap | | Free it and set the cable. **Nearly free** | Wedge it open → won't start on a cold morning |

## E. Engine

| # | id | W | What's wrong | Signs | Doubles → split | Misleads | Proper fix | Tempting patch → next |
|--:|---|:-:|---|---|---|---|---|---|
| 25 | `tappet_loose` | 1 | One valve clearance too wide | Light tick, spike every **second** dot, strongest on the rocker cover, **same cold and hot** | `manifold_leak`, `fan_worn`, `lead_cracked` → wait until warm; feeler gauge in the gap: goes quiet | Low oil ticks too: dipstick first | Set the gap | Engine Molasses: quiet for days. **Set too tight → silence now, `valve_burnt` later** |
| 26 | `valve_burnt` | 3 | Exhaust valve burnt | Missing beat, puff in the exhaust every second dot · paper at the tailpipe is sucked back | `plug_fouled`, `head_gasket` → swap plug and lead: it **stays** on that cylinder; compression gauge | Costs people three sets of plugs | Head off, Vahit grinds it | None that lasts |
| 27 | `rocker_gasket` | 2 | Rocker cover weeps | Burnt oil after ten minutes, blue wisps off the exhaust · oil trail from the top down | `oil_leak` → wipe, run, look: wet first at the **top** | The drip is at the bottom | New gasket | Cardboard: weeks → soaks through |
| 28 | `oil_leak` | 2 | Drain plug or sump gasket leaks | Drip where it stood · oil lamp flickers in bends · when low, **ticks everywhere** | `rocker_gasket`, `tappet_loose`, `big_end` → dipstick; look from the pit | Topping up cures all the noises | New washer or gasket, fill up | Gum, soap: a drive → no oil, `big_end` |
| 29 | `head_gasket` | 4 | Head gasket blown | White sweet smoke, water vanishes with no puddle, **top hose hard within seconds of a cold start**, bubbles in the filler; or two neighbours dead | `cap_weak`, `rad_clogged`, `valve_burnt` → cap off, start it cold, watch | Cream under the oil cap only means short trips | Head off, Vahit skims it, new gasket | Egg, Engine Molasses: a day → cooked engine |
| 30 | `big_end` | 4 | Big-end bearing worn | Deep knock at **every** dot, strongest low down, worse hot and pulling; softer with that lead off · oil lamp at hot idle | `mount_broken`, `loose_tin`, `tappet_loose` → dots; rod on sump, not cover; pull leads | A loose tin shield next to the sump sounds terminal | Sump off, new shells | Engine Molasses: quiet for days → engine gone |
| 31 | `mount_broken` | 2 | Engine mount torn | Clunk pulling away and lifting off · engine rocks · fan scrapes its cowl | `uj_worn`, `hanger_broken`, `joint_worn` → handbrake on, feed in the clutch, watch the engine climb | Under the car everything looks fine | New mount | Rope or wood: days → tears hoses, cracks the exhaust |

## F. Exhaust

| # | id | W | What's wrong | Signs | Doubles → split | Misleads | Proper fix | Tempting patch → next |
|--:|---|:-:|---|---|---|---|---|---|
| 32 | `manifold_leak` | 1 | Exhaust manifold blows | Tick at every second dot, fuzzy tail, **loud cold, gone warm**, louder pulling · black fan of soot · small hot puffs on your palm | `tappet_loose`, `fan_worn` → wait; look for soot | The most profitable wrong diagnosis on the street | New gasket, the missing nut | Putty: a day. Foil: an hour |
| 33 | `silencer_hole` | 2 | Hole in the silencer | Boom, worse pulling · fumes, headache in the cabin | `manifold_leak`, `hanger_broken` → rag over the tailpipe, listen for the hiss; pit | | New silencer, or Vahit welds | Tin can and clips: weeks → pipe breaks at the edge of the can |
| 34 | `hanger_broken` | 1 | Exhaust hanger gone | Thump under the floor on bumps and when stopping | `damper_dead`, `joint_worn`, `boot_roller` → shake the tailpipe | | New rubber hanger | Tights, belt: weeks. Wire: weeks, but it buzzes → cracks the manifold joint |

## G. Driveline

| # | id | W | What's wrong | Signs | Doubles → split | Misleads | Proper fix | Tempting patch → next |
|--:|---|:-:|---|---|---|---|---|---|
| 35 | `clutch_worn` | 3 | Clutch worn or oiled | Uphill the **revs rise and the car doesn't** · sour, hot smell | `fuel_filter`, `mat_pedal`, `caliper_seized` → handbrake on, top gear, let it in: it should stall | "No power" sounds like the engine | Gearbox off, new clutch, and find the oil | Adjust the cable: days. New clutch, old oil leak → same again |
| 36 | `uj_worn` | 2 | Propshaft joint worn (rear drive) | Clunk taking up drive, buzz through the seat above 60 · rust powder at the joint | `mount_broken`, `hanger_broken` → pit, twist the shaft by hand | | New joint | Grease and hope → shaft drops |
| 37 | `cv_worn` | 2 | Outer joint worn (front drive) | **Click-click-click on full lock under power**, one per wheel turn · split boot, grease flung round the wheel | `nuts_loose`, `loose_tin` (wheel trim) → nuts first; does it need lock *and* power? | Silent on the jack | New shaft | Carrier bag and tie round the boot: weeks if caught early |

## H. Wheels, brakes, steering

| # | id | W | What's wrong | Signs | Doubles → split | Misleads | Proper fix | Tempting patch → next |
|--:|---|:-:|---|---|---|---|---|---|
| 38 | `wheel_bearing` | 2 | Wheel bearing worn | Hum that grows with **speed, not revs**, louder when the car leans on it · rough when spun, hub warm | `damper_dead` (cupped tyre), `caliper_seized` → roundabout: left bend loads the right wheel | Rocking the wheel usually shows **nothing** | Vahit presses in a new one | Tighten it: days → heat, wobble |
| 39 | `pads_worn` | 2 | Brake pads worn out | Squeal, later grinding, **only when braking** · scored disc | `caliper_seized`, `belt_slack` → does the pedal change it? | | New pads, skim the disc | Swap left and right: days → scored disc |
| 40 | `caliper_seized` | 2 | Brake sticks on | Pulls to one side, slow · one wheel **hot**, hot-brake smell | `brake_leak`, `clutch_worn`, `wheel_bearing` → hand near each wheel after a drive | | Free and grease it, or exchange | Hammer: a day → worn pads, cooked bearing |
| 41 | `brake_leak` | 2 | Brake cylinder or hose leaks | Pedal **sinks** · wet inside one wheel · pulls away from it | `caliper_seized`, `pads_worn` (level drops too) → hold the pedal: it creeps down | A top-up feels like a repair | New cylinder, bleed the brakes | Pinch the pipe off: stops on three wheels. Soapy water: until the first hard stop → **the quince** |
| 42 | `nuts_loose` | 2 | Wheel nuts loose | Click or wobble once per wheel turn, days after a wheel was off · bright metal round the holes | `cv_worn`, `loose_tin`, `wheel_bearing` → **spanner on the nuts first, always** | | Tighten. **Free.** Whose job was it? | |
| 43 | `joint_worn` | 2 | Ball joint or track-rod end worn | Light knock on small bumps, wanders · play when the wheel is rocked, with the brake held | `damper_dead`, `hanger_broken`, `wheel_bearing` → rock it while someone holds the brake | | New joint | Wire: don't → wheel folds |
| 44 | `damper_dead` | 2 | Damper empty, tyre worn in cups | Floats, nods after a bump · oily damper · scallops under your palm · **hums like a bearing** | `wheel_bearing`, `joint_worn` → push the wing and let go; hum changes with the road surface, not the bend | Everyone sells a bearing first | Damper, and move the tyre to the back | None |

## Strangers

| # | id | W | What's wrong | Signs | Doubles → split | What you do with it |
|--:|---|:-:|---|---|---|---|
| 45 | `boot_roller` | 1 | Something rolls in the boot: a bottle, a melon, a marble | Thunk in every bend, a beat late, never at rest | `hanger_broken`, `damper_dead` → empty the boot | Free, or 300 lira |
| 46 | `nest_airbox` | 3 | Hazelnuts in the air filter box | Flat, black smoke, faint rattle | `float_flood`, `choke_stuck` → lift the lid | Free. Eat them |
| 47 | `loose_tin` | 1 | A loose heat shield, number plate or wheel trim | Tinny buzz in **one narrow band** of revs or speed | `big_end`, `tappet_loose`, `cv_worn` → press it with a finger | One screw |
| 48 | `mat_pedal` | 2 | Floor mat under the accelerator | "She won't pull any more" | `fuel_filter`, `clutch_worn` → look at the floor | Free. Whether you laugh is remembered |
| 49 | `tool_left` | 1 | Somebody's spanner, rag or bolt. Often yours | Clank or slide on bumps | anything → lamp | Look at whose initials are on it |
| 50 | `nothing_wrong` | 2 | There is nothing wrong with the car | A detailed description of a noise nobody hears | everything → patience | Tea |

Two more things hide in closed boxes and belong to the story, not the count: **a ring** in the Turna's sill and **a pencil**.

---

## Chains worth meeting

These follow from the physics; the balance bots must be able to trigger each of them.

1. Belt overtightened → pump bearing → belt thrown → boiled → head gasket.
2. New cap → full pressure → tired hose bursts → "you broke my car".
3. Tappet set too tight → silence → burnt valve in six weeks.
4. Torn pump → petrol in the oil → thin oil → knock.
5. Egg in the radiator → clogged → thermostat thrown away → sooty plugs in winter.
6. Taped lead → first rain → dead cylinder → raw fuel → hot exhaust.
7. Dead damper → cupped tyre → bearing sold → still hums.
8. Loudest noise fixed → next noise audible → "it wasn't doing that before you".
9. Your spanner in the airbox → "it makes a sound".
10. Fan wired direct → flat battery → new battery → flat battery.

## Fourteen materials

Game numbers, 0 = useless, 5 = excellent. The limits are what kills a patch. Where the notes have a real anecdote the number follows it.

| Material | seal | bind | tension | conduct | fill | hush | heat | pressure | water | petrol | oil | shaking | How it dies | Side effect |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| Insulating tape | 2 | 3 | 1 | 0 (insulates 4) | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 3 | slides off in its own glue | sticky mess |
| Inner tube | 4 | 3 | 2 | 0 (insulates 3) | 3 | 3 | 2 | 3 with wire | 5 | 1 | 1 | 4 | swells, splits beside the clip | none |
| Wire | 0 | 4 | 4 | 3 | 1 | 0 | 5 | - | 4 | 5 | 5 | 2 | fatigues, snaps | passes vibration on |
| Cable tie | 0 | 4 | 2 | 0 | 0 | 1 | 1 | - | 5 | 3 | 4 | 4 | goes brittle in frost, melts near heat | none |
| Tights | 0 | 2 | 3 | 0 | 1 | 1 | 2 | - | 3 | 4 | 2 | 3 | stretches, frays, melts | comedy |
| Rope | 0 | 3 | 3 | 0 | 1 | 2 | 1 | - | 2 | 4 | 3 | 3 | frays, burns | none |
| Soap | 3 | 0 | 0 | 0 | 2 | 4 | 1 | 1 | 0 | 5 | 3 | 2 | washes out, dries | glazes a belt |
| Chewing gum | 3 | 1 | 0 | 0 | 2 | 1 | 0 | 1 | 4 | 0 | 2 | 3 | melts and runs | crumbs in the pump |
| Tin can and clips | 3 | 3 | 1 | 4 | 1 | 0 | 5 | 1 | 3 | 5 | 5 | 2 | burns through, clips loosen | pipe breaks at its edge |
| Cardboard | 2 | 0 | 0 | 0 | 3 | 2 | 2 | 1 | 1 | 1 | 2 | 3 | soaks, washes out | none |
| Foil | 1 | 1 | 0 | 5 | 1 | 0 | 4 | 0 | 4 | 5 | 5 | 1 | tears | as a fuse: the loom becomes the fuse |
| Egg | 3 (from inside) | 0 | 0 | 0 | 1 | 0 | 3 | 2 | - | - | - | 4 | flakes off | clogs radiator and heater |
| Two-part putty | 4 | 3 | 1 | 0 | 4 | 2 | 3 | 3 | 4 | 3 | 3 | 1 on anything that flexes | cracks | needs clean metal and an hour |
| Engine Molasses | 1 | 0 | 0 | 0 | 1 | 5 | 2 | 1 | 0 | 1 | 5 | 5 | thins out, burns off | starves cold oilways |

A patch's strength = material × how well it was put on × how clean the place was. Its life is spent by stress above each limit, computed from how the owner really drives.

## Thirty ways of testing

Listen from outside · rod · Scribbler · tea glass on the car · hand for heat · hand for shaking · hand for wet · hand for play · nose · lamp · wipe and run · water on the belt · mist on the leads in the dark · soapy water · pull a lead · swap a plug or lead · press the belt · belt off and run · spin a pulley · squeeze a hose · pinch a pipe · twist a clamp, tap a part · jump lead · rev and let settle · overnight cold start · dipstick and caps · rock, spin and bounce a wheel · hold a pedal · load it on the clutch · the drive. Bought tools (test lamp, feeler gauges, compression gauge, timing light) sharpen four of these.

## Twelve kinds of noise

| Kind | Paper shape | Mouth says | Source rhythm |
|---|---|---|---|
| tick | white chip | *tık* | every 2nd dot, or free |
| knock | dark round blot | *tok* | every dot |
| squeal | yellow zigzag | *cıyk* | belt, brake |
| growl | brown crumbs | *hırr* | bearing, climbs with revs |
| hiss | thin curl | *tıss* | steady, pressure |
| hum | long grey ribbon | *vuuu* | wheel |
| whine | thin wavy line | *vınn* | gears, motor |
| clunk | black starburst | *tak!* | single, on an event |
| rattle | scattered grey flakes | *zangır* | shaking |
| scrape | torn grey strip | *gıırç* | rubbing |
| pop | red burst | *pat* | exhaust |
| the missing beat | an empty outline where a puff should be | *pat pat .. pat* | every 2nd dot |

## Sixteen special moments of the hand

1. The shutter: chain, weight, light · 2. The belt: thumb it, lever it, walk it over the pulley · 3. A stuck nut: heat, tap, crack · 4. The hose: twist, suck, gush · 5. Gasket scraping: long curls, then clean metal · 6. Points and the matchbox card · 7. Feeler gauge: the drag · 8. Carburettor on the cloth: jets, blow, drop them back · 9. Timing by ear: turn the distributor in a running engine · 10. Pulling live leads: blue sparks, a jump · 11. Radiator cap: rag, quarter turn, stand back · 12. Bleeding brakes as a duet · 13. A bearing: spin the old, spin the new · 14. Clutch: line it up, slide it home · 15. Head off: lift, look, four chambers telling four stories · 16. The key: choke, key, catch.
