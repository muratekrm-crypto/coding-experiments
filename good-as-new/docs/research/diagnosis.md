# Notes: how mechanics diagnose old cars, and how people bodge them

**How to read this**
- Every claim has its source link next to it. **[R]** = I read the page. **[S]** = I only saw it through a search summary/snippet (page blocked, or not opened): treat wording and numbers as softer. Search summaries mixed several pages, so for a few [S] items (mostly forums) the linked thread is my best match and should be opened before quoting.
- **(inferred)** = my own conclusion or general trade knowledge with no source found. Check before stating it as fact in game text.
- **DISAGREE** = sources contradict each other. These are flagged because real ambiguity is useful to the game.
- Quality: trade press (MOTOR, Brake & Front End, Vehicle Service Pros, SKF, NGK, Dayco/Gates, DVSA) is stronger; Hagerty/Jalopnik/Autopian are experienced writers' accounts; forums are anecdotes. Almost no patch lifetime anywhere is measured. All lifetimes are anecdotes.

---

## 1. Rhythm: the master key

What the noise keeps time with narrows the system before anything is touched.

| Keeps time with | Points to | Source |
|---|---|---|
| Half engine speed (cam speed) | Tappets, rockers, cam followers, valve springs | [Danny's Engine Portal](https://dannysengineportal.com/engine-noises/) [R]; [Hummer H1 service manual](https://www.manualslib.com/manual/851833/Hummer-H1.html?page=42) [S] |
| Engine speed (crank speed) | Rods, mains, pistons | [ASE T2 study guide](https://open-exam-prep.com/study-guides/ase-t2/general-engine-diagnosis-symptoms/engine-noise-vibration-diagnosis) [S] |
| Road speed, whatever the revs, also in neutral | Wheel bearing, tyre, brake, diff, propshaft | [Hackaday, Mercedes hum case](https://hackaday.com/2021/07/14/the-case-of-the-mysterious-driveline-noise) [R] |
| Once per wheel turn, faster with speed | CV joint, loose wheel nuts, trim ring, stone in tread | [Autopian](https://theautopian.com/my-toyota-drove-me-crazy-for-six-months-with-a-mystery-noise-and-you-wont-believe-what-it-was/) [R], [Autotrader](https://www.autotrader.ca/editorial/owner-tips/goof-of-the-month-loose-nuts/) [S] |
| Vibration at a road speed vs. at an engine speed | Wheels vs. engine; coast in neutral to split them | [eBay guide](https://ebay.com/motors/blog/why-is-your-car-shaking-and-vibrating) [S] |
| Nothing regular (bumps, corners, braking) | Suspension, mounts, loose objects | (inferred) |

**Numbers for the sound synth (all inferred, plain arithmetic, 4-stroke inline four):**

| Event | At 800 rpm idle | At 3000 rpm |
|---|---|---|
| Crank turns | 13.3 Hz | 50 Hz |
| Cam / one loose tappet / one dead cylinder | 6.7 Hz | 25 Hz |
| Firing pulses (the engine note itself) | 26.7 Hz | 100 Hz |
| All 8 valves slightly loose (a "sewing machine") | ~53 Hz | 200 Hz |
| Alternator shaft, pulley ratio ~2:1 | ~27 Hz | ~100 Hz |

Wheel, ~1.8 m circumference: 30 km/h = 4.6 Hz, 50 km/h = 7.7 Hz, 90 km/h = 13.9 Hz. Propshaft at a ~4:1 final drive turns 4x that. So one tappet at idle and one wheel click at ~45 km/h have the same rhythm: only blipping the throttle or coasting separates them (inferred).

---

## 2. Noise catalogue

### 2a. Belt end

| Fault | Sound | When | How it is narrowed down |
|---|---|---|---|
| Slipping belt | Sustained high squeal | Pulling away, high electrical load, wet; high squeal on pulling away normally = low tension ([Gates bulletin](https://www.techtips.ie/Gates/pulley-alignment--tension.pdf) [S]) | Water spray: louder = slip/tension ([Dayco water bottle test](https://na.daycoaftermarket.com/wp-content/uploads/WBTEST-TB-0619-The-Water-Bottle-Test-Tech-Bulletin.pdf) [S]) |
| Misaligned belt | Short repeated chirp, worst at idle | Idle, dry | Spray: goes quiet, returns when dry (same Dayco) [S]. Up to ~1 degree misalignment is low risk, above 2.5 the belt may jump (Dayco) [S] |
| Dry accessory bearing (alternator, pump, idler) | Continuous hiss, grind, growl or whine, louder with revs | All the time | Stethoscope, then belt off and hand-turn each pulley: stiff, rough or rattly = bad ([MOTOR Trouble Shooter 1999](https://www.motor.com/wp-content/uploads/TroubleShooter_021999_23.pdf) [R]) |
| Cracked belt | Rumble that mimics an alternator bearing | All the time | Look at the belt before condemning the alternator ([MOTOR Foreign Service 2008](https://www.motor.com/magazine/pdfs/072008_04.pdf) [S]) |
| Alternator, electrical | Hum/growl/whine that is not a bearing | Under load | Lights on/off changes it; bearing work will not fix it (same MOTOR 2008) [S] |

- **DISAGREE, important:** Dayco says chirp = misalignment, squeal = slip. MOTOR in 1999, passing on Gates tips, says nearly the reverse: chirping is "almost always" slip and squealing usually misalignment ([MOTOR](https://www.motor.com/wp-content/uploads/TroubleShooter_021999_23.pdf) [R]). The later Dayco/Gates version is what most trade material now uses. The *water result* is safer than the *word*.
- Gates' Bobby Bassett: 99.8% of belts returned as defective were victims of another fault; one case was a replacement alternator with a hammered-on, distorted pulley ([Vehicle Service Pros](https://www.vehicleservicepros.com/service-repair/underhood/article/21293337/seek-the-squeak-and-reveal-the-squeal) [R]).
- A used belt refitted the other way round can squeal; belts take a set ([MOTOR](https://www.motor.com/wp-content/uploads/TroubleShooter_021999_23.pdf) [R]).

### 2b. Engine

| Fault | Sound | Behaviour | Narrowing down |
|---|---|---|---|
| Loose tappet | Light rhythmic tick/chatter at half engine speed | From the top. May vanish at high revs ([Danny's](https://dannysengineportal.com/engine-noises/) [R]). Low oil level or pressure also causes it ([AA1Car](https://aa1car.com/library/engine_noise.htm) [R]) | Dipstick first. Slide a feeler gauge into the gap while running: quieter = clearance ([Danny's](https://dannysengineportal.com/engine-noises/) [R]) |
| Manifold leak | Tick/puff that copies a tappet | Present cold, fades warm as the iron expands and closes the gap ([Stellantis bulletin](https://static.nhtsa.gov/odi/tsbs/2024/MC-10251862-9999.pdf) [S]; [IH8MUD](https://forum.ih8mud.com/threads/tick-tick-tick-on-cold-start-under-load-exhaust-manifold-or.806689/) [S]); louder under load, a lifter is not ([Ford-Trucks](https://www.ford-trucks.com/forums/1127072-exhaust-leak-vs-lifter-tick.html) [S]) | Black soot trail at the joint, broken stud at the end ([Powertrain Products](https://www.powertrainproducts.net/diagnosing-hemi-tick-exhaust-manifold-leaks-vs-roller-lifter-failure/) [S]) |
| Piston slap | Hollow, muffled, bell-like | Cold; fades as pistons expand ([Danny's](https://dannysengineportal.com/engine-noises/) [R]); up to ~1.5 min after a cold start may be normal ([AA1Car](https://aa1car.com/library/engine_noise.htm) [R]) | Rev it and let it settle: if it fades, slap; if not, rod or pin ([Hagerty](https://hagerty.com/media/?p=431185) [R]). Can be lived with for years (same) |
| Rod (big-end) knock | Light tap growing to heavy knock ([Brake & Front End](https://www.brakeandfrontend.com/?p=40705) [R]) | Low in the engine; clear when throttle is held steady ([Danny's](https://dannysengineportal.com/engine-noises/) [R]); louder under load | Short out one cylinder at a time: quieter = that rod ([Bell Performance](https://www.bellperformance.com/blog/diagnosing-common-engine-noises) [R]) |
| Main bearing | Dull, steady, deeper thud | Load ([Brake & Front End](https://www.brakeandfrontend.com/?p=40705) [R]); lower pitch than a rod, which is more metallic ([Hummer manual](https://www.manualslib.com/manual/851833/Hummer-H1.html?page=42) [S]) | Killing one cylinder changes it less than a rod knock (inferred) |
| Thrust bearing | Heavy thump, irregular | Hard acceleration ([Brake & Front End](https://www.brakeandfrontend.com/?p=40705) [R]) | May change when the clutch is pressed (inferred) |
| Gudgeon pin | Sharp **double** knock | Hot, idling, upper engine ([Brake & Front End](https://www.brakeandfrontend.com/?p=40705) [R]) | Same one-cylinder test ([Danny's](https://dannysengineportal.com/engine-noises/) [R]) |
| Pinking / detonation | "marbles in a tin can" ([Danny's](https://dannysengineportal.com/engine-noises/) [R]) | Only accelerating or uphill, worse hot. Causes: too much advance, heat, carbon, low octane ([AA1Car](https://aa1car.com/library/engine_noise.htm) [R]); also lean mixture from a weak fuel pump, or stuck advance ([MMOC forum](https://board.mmoc.org.uk/viewtopic.php?p=164768) [S]) | Lift off: gone at once. Retard timing or better fuel. Retarding can hide a lean fault (inferred) |
| Timing chain | Rattle/slap at the front cover | A few seconds after cold start until oil pressure builds ([Autoservice World](https://www.autoserviceworld.com/?p=264708) [S]) | Loudest with stethoscope on the timing cover; most belt engines do not make it ([Danny's](https://dannysengineportal.com/engine-noises/) [R]) |
| Misfire | Uneven beat, "one missing" | Idle and load | Pull leads one at a time with insulated pliers; the one that barely changes the note is the dead one ([Practical Classics](https://www.pressreader.com/uk/practical-classics-uk/20210901/281522229123028) [S]) |
| Vacuum leak | Hiss or whistle, often **silent** | Idle too fast or rough; hardly matters at full throttle ([AA1Car](https://www.aa1car.com/library/vacleak.htm) [R]) | Spray test, or clamp the servo hose shut ([2CarPros](https://2carpros.com/dia/test_engine_vacuum.htm) [S]) |
| Heat shield | Thin, tinny buzz at certain revs | Cold or in one rev band ([7zap](https://7zap.com/en/articles/exhaust/exhaust-rattle-cold-start-heat-shield-hanger-baffle-diagnosis) [S]) | Exhaust cold: tap and pry it (same) |
| Collapsed silencer baffle | Loose rattle inside the box | Shake or tap | Tap by hand. Can also choke the engine ([Fender Bender](https://www.fenderbender.com/running-a-shop/operations/article/33029776/troubleshooting-exhaust-restrictions) [S]) |
| Exhaust pops on overrun | Pops when lifting off | Usually exhaust leak and/or lean mixture; timing less often ([Locost Builders](https://locostbuilders.co.uk/forum/13/viewthread.php?tid=168977) [S]) | Find the leak before touching the carburettor (inferred) |
| Fan on shroud | Scrape or slap on take-off | A broken mount lets the engine rock so the fan hits radiator/shroud; also tears hoses and cracks the downpipe ([Brake & Front End](https://www.brakeandfrontend.com/tech-tip-motor-mount-inspection-guidelines/) [S]) | Handbrake on, load it gently on the clutch and watch the engine lift (inferred for manuals) |

- **DISAGREE, tappet and revs:** AA1Car says louder when revved [R], Bell Performance says quieter as revs rise [R], Danny's says it may disappear at high speed [R].
- **DISAGREE, knock hot or cold:** AA1Car and [Hagerty](https://www.hagerty.com/media/?p=72415) [R] link a hot-idle knock to a rod (thin oil opens the clearance). [Hot Shot's Secret](https://www.hotshotsecret.com/lifter-tick-vs-rod-knock/) [S] puts rod knock loudest cold. For the game: slap = cold and fading; rod = there when hot and growing (inferred).

### 2c. Starting

| Sound | Points to | Source |
|---|---|---|
| Rapid click-click-click | Weak battery or bad connection; the solenoid pulls in and drops out | [ASE A6 guide](https://open-exam-prep.com/study-guides/ase-a6/starting-system-diagnosis/cranking-system-symptoms) [S] |
| One solid click | Solenoid works, motor does not turn; also a **seized engine**, so check it can be turned | same [S] |
| Grinding | Worn pinion or ring gear, loose or misaligned starter | [Jalopnik](https://www.jalopnik.com/1899462/what-bad-starter-sounds-like/) [R] |
| High whirr, engine still | Starter spins but does not engage | same [R] |
| Silence | No power reaching it, or dead starter | same [R] |
| Horrible metallic shriek with engine already running | Starter engaged on a running engine, e.g. binding ignition switch | [Autopian](https://theautopian.com/how-a-wobbly-steering-column-made-my-trucks-engine-sound-like-it-blew-up) [R] |

Worn starter teeth usually sit where the engine stops, so rolling the car in gear a little may make it start (inferred). A good playable trick.

### 2d. Clutch, gearbox, diff

| Fault | Test | Source |
|---|---|---|
| Release bearing | Noise starts or changes the moment the pedal is pressed, worsens as it goes down | [MOTOR 2010](https://motor.com/magazine/pdfs/092010_04.pdf) [R] |
| Input shaft bearing | Noise standing in neutral, pedal **up**; stops pedal down | MOTOR 2010 [R]; [SKF via Know Your Parts](https://www.knowyourparts.com/technical-resources/drive-train/diagnosing-clutch-bearing-bushing-noise) [R] |
| Cross-check | Rest a foot lightly on the pedal: no change = gearbox, not release bearing | MOTOR 2010 [R] |
| Pilot bearing | Squeals just as the clutch begins to bite | MOTOR 2010 [R] |
| One gear noisy | That gear's teeth; if also jumps out of gear, worn gear on shaft | MOTOR 2010 [R] |
| Noise in all gears, more on drive, less on coast | Output shaft or diff side bearings | MOTOR 2010 [R] |
| Diff carrier bearing | Growl above ~30 km/h (20 mph), on acceleration | [Vehicle Service Pros](https://www.vehicleservicepros.com/service-repair/article/55260097/the-basics-of-automotive-driveline-noise-diagnostics) [R] |
| Pinion bearing | Whine on **deceleration**; called the most misdiagnosed diff noise, blamed on the gears | same [R] |
| Broken ring/pinion tooth | Regular clunk, forward and reverse | same [R] |
| Diff side gears | Clunk only when turning | same [R] |

- **DISAGREE:** pedal down in neutral, noise present: SKF says release bearing; MOTOR says pilot bearing if everything else is stopped. Spinning a release bearing by hand proves nothing, it needs load (MOTOR) [R].

### 2e. Wheels, brakes, suspension

| Fault | Sound and timing | Source |
|---|---|---|
| Wheel bearing | Hum/growl rising with road speed. Louder turning left = right side, turning right = left side (weight goes to the outer wheel) | [Rick's](https://ricksfreeautorepairadvice.com/diagnose-wheel-bearing-noise/) [S], [Detroit Axle](https://www.detroitaxle.com/?p=3231929) [S]; pitch changes with load, [Vehicle Service Pros](https://www.vehicleservicepros.com/service-repair/article/55260097/the-basics-of-automotive-driveline-noise-diagnostics) [R] |
| Tyre noise | Same hum, but changes with the **road surface**, not with cornering | [Rick's](https://ricksfreeautorepairadvice.com/how-do-i-know-if-i-have-a-bad-wheel-bearing/) [S] |
| Bearing vs tyre | A bad bearing growls up the strut top; tyre noise does not | [MOTOR 2010](https://motor.com/magazine/pdfs/092010_04.pdf) [R] |
| Outer CV | Rhythmic click on turns, louder under power; look for a split boot and flung grease | [Detroit Axle](https://www.detroitaxle.com/?p=3360298) [S] |
| Inner CV | Vibration on acceleration | [Tire Review](https://www.tirereview.com/diagnostic-solutions-hubs-bearings-cv-shafts-u-joints/) [S] |
| Loose wheel nuts | Rhythmic metallic click/rattle, wobble, soon after a wheel change; most settling in the first ~100 km | [Autotrader](https://www.autotrader.ca/editorial/owner-tips/goof-of-the-month-loose-nuts/) [S]; re-torque at 50 km, [Continental](https://www.continental-tires.com/tire-knowledge/retorquing-wheels/) [S] |
| Stone behind brake shield | Loud scrape with good brakes, harmless; so official that Tesla documents it | [Tesla service](https://service.tesla.com/docs/Public/diy/modelx/en_us/GUID-6011D4C6-A81C-4700-A5D2-31727809ED57.html) [S] |
| Pads worn to metal | Grinding while braking; squeal before it | (inferred) |
| Dragging brake | One wheel much hotter, pulls, extra dust | [Brake & Front End](https://www.brakeandfrontend.com/finding-the-cause-of-brake-pulls/) [S] |
| Loose caliper | Clunk once on braking and once on reversing | (inferred) |
| Anti-roll bar link | Frequent light knocks on small bumps | [iFixit](https://www.ifixit.com/Wiki/Diagnosing_Suspension_Knocks) [R] |
| Top mount bearing | Noise when steering, also standing still | [YourMechanic](https://yourmechanic.com/article/how-to-troubleshoot-a-car-that-makes-clunking-noises-over-bumps-by-marvin-sunderland) [S] |
| Dry ball joint | Squeak or creak; split boot, no grease. A worn one clunks | [Rennlist](https://rennlist.com/forums/928-forum/538342-squeaking-front-end.html) [S] |
| Engine mount | Clunk on take-off and gear change; mistaken for driveshaft, U-joint or gearbox | [Brake & Front End](https://www.brakeandfrontend.com/giving-off-bad-vibes-motor-mount-replacement-tips/) [S] |
| Electric fuel pump | Loud whine from the tank: worn, or straining at a blocked filter | [Motorservice](https://www.ms-motorservice.com/sg/en/technipedia/fault-diagnosis-electric-fuel-pumps) [S] |

---

## 3. Tests with hands and cheap tools

| Test | Result tells you | Does NOT tell you |
|---|---|---|
| **Long screwdriver / hose / stethoscope to the ear** | Where it is loudest. Metal probe for bearings and knocks; open hose for hisses and leaks (inferred split). Screwdriver works about as well as modern gear says [a shop owner](https://autoshopowner.com/articles/gonzos-tool-box/knock-knock-who39s-there-finding-odd-noises-in-a-car-r167) [R]; stethoscope clearer says [Danny's](https://dannysengineportal.com/engine-noises/) [R] | Sound travels through metal, so "loud here" is not proof ([MOTOR 2008](https://www.motor.com/magazine/pdfs/072008_04.pdf) [S]). Loose sleeves, belts, hair: danger |
| **Water on the running belt** | Quieter then returns = alignment; louder = slip ([Dayco](https://na.daycoaftermarket.com/wp-content/uploads/WBTEST-TB-0619-The-Water-Bottle-Test-Tech-Bulletin.pdf) [S]) | Why it slips: tension, oil, glaze, or a pulley that is seizing (inferred) |
| **Belt off, run ~20 s** | Noise gone = belt or something it drives ([forum via search](https://www.bimmerforums.com/forum/archive/index.php/t-2457588.html) [S]; idea also in [Danny's](https://dannysengineportal.com/engine-noises/) [R]) | Which one: then spin each by hand. Longer = overheating, no water pump |
| **Pull one plug lead at a time** | Note unchanged = dead cylinder ([Practical Classics](https://www.pressreader.com/uk/practical-classics-uk/20210901/281522229123028) [S]). Knock softens = that rod or pin ([Bell](https://www.bellperformance.com/blog/diagnosing-common-engine-noises) [R]) | Why it is dead: plug, lead, cap, valve, gasket. Swap plug and lead with a neighbour: fault moves = that part |
| **Water mist on leads in the dark** | Visible sparks or a worse misfire = tired leads/cap (inferred) | A good result does not clear plugs or valves |
| **Read the plugs** | Tan/light grey = fine. Dry black = rich, cold, weak spark or low compression. Wet = oil (rings/valves), coolant (gasket) or fuel. Glazed = overheated ([NGK](https://ngksparkplugs.com/en/resources/read-spark-plug) [R]) | One colour, many causes. One odd plug of four = that cylinder; four alike = mixture or timing (inferred) |
| **Rock the wheel 12-6** | Play = wheel bearing or ball joint ([Autoservice World](https://www.autoserviceworld.com/?p=275093) [S]). Someone presses the brake: play vanishes = bearing, stays = ball joint (inferred) | Most noisy bearings have **no** measurable play ([Rick's](https://ricksfreeautorepairadvice.com/learn-the-symptoms-of-a-bad-wheel-bearing/) [S]). No play is not a pass |
| **Rock the wheel 3-9** | Track rod end/rack, or bearing if it also moves 12-6 ([Eat Healthy 365 guide](https://eathealthy365.com/diagnosing-a-cv-axle-issue-correctly/) [S], weak source) | |
| **Spin the wheel by hand, other hand on the spring** | Roughness = bearing; constant scrape = brake; tight = drag. Feeling the spring is a workshop habit (inferred) | Unloaded wheel hides faults: mechanics missed clicking trim rings because the car was on the lift ([Autopian](https://theautopian.com/my-toyota-drove-me-crazy-for-six-months-with-a-mystery-noise-and-you-wont-believe-what-it-was/) [R]) |
| **Clutch in / out in neutral** | See 2d | Pilot vs release |
| **Coast in neutral at the bad speed** | Still there = road speed; gone = engine | Which wheel |
| **Swerve gently left/right** | Bearing side | Do it against a changing road surface to clear the tyres |
| **Rev and let it settle** | Knock fades = slap ([Hagerty](https://hagerty.com/media/?p=431185) [R]) | Which piston |
| **Lights on while cranking** | Lights dim or die = battery/connections; stay bright = starter circuit ([Batteries Plus](https://www.batteriesplus.com/blog/power/bad-car-starter) [S]) | Corroded clamps copy a flat battery ([Jalopnik](https://www.jalopnik.com/your-most-pathetic-stories-of-misdiagnosing-car-problem-1769864670/) [R]). Weak starter copies weak battery: even an expert got it wrong ([Hagerty](https://www.hagerty.com/media/?p=391558) [R]) |
| **Jump lead from battery negative to engine block** | Now it cranks = bad engine earth strap ([Hagerty](https://www.hagerty.com/media/?p=321976) [R]) | |
| **Tap the starter** | Starts once = worn starter; a way home, not a repair ([Jalopnik](https://www.jalopnik.com/1899462/what-bad-starter-sounds-like/) [R]). Tapping starter, battery clamp or electric fuel pump are all standard roadside revivals ([Hagerty](https://www.hagerty.com/media/?p=343781) [R]) | It gives false confidence: works until it does not (inferred) |
| **Squeeze top hose** | Rock hard within ~10 s of a stone-cold start = combustion gas in coolant ([Corvette Forum](https://www.corvetteforum.com/forums/c3-general/2861933-radiator-hose-really-hard.html) [S]). Hot top, cool bottom = stuck thermostat, weak pump or blocked radiator ([JustAnswer](https://www.justanswer.com/car/glj1e-cause-radiator-hose-comes.html) [S]) | Hard when hot is normal pressure; a stuck cap can also leave it hard ([7zap](https://7zap.com/en/articles/cooling/radiator-hose-feels-rock-hard-after-cooldown-cap-issue-combustion-gas-or-normal-residual-pressure) [S]) |
| **Cap off, cold start, watch for bubbles** | Steady bubbles = head gasket or crack | A few early bubbles = trapped air (inferred). Never open hot |
| **Oil filler cap** | Cream under cap only, clean dipstick = condensation from short trips ([Rick's](https://ricksfreeautorepairadvice.com/yellow-gunk-under-oil-cap/) [S]) | Classic false head gasket. Milky **dipstick**, coolant loss and white smoke are the real signs (same) |
| **Dipstick** | Low; milky; smells of petrol and level rising = torn mechanical pump diaphragm ([Corvette Forum](https://www.corvetteforum.com/forums/c1-and-c2-corvettes/4219486-leaking-67-fuel-pump-now-gas-in-my-oil.html) [S]) | Rising level can also be coolant, or flooding |
| **Paper at the tailpipe** | Even puffs = healthy; sucked back now and then = burnt valve possible ([Halderman slides](https://www.slideshare.net/mcfalltj/halderman-ch026-lecture) [S]) | **DISAGREE:** any misfire can do it ([Corvette Forum](https://www.corvetteforum.com/forums/c3-tech-performance/3720033-dollar-bill-test.html) [S]) |
| **Hand or rag over tailpipe briefly** | Hiss or tick elsewhere gets louder = leak upstream (inferred; search found no source) | |
| **Coin on edge / glass of water on the engine** | Smooth idle; a finish-line flourish. Done on Rolls and BMW V12 engines ([Carscoops](https://carscoops.com/?p=2061404) [S]). A healthy old four shivers, so use a glass of water and read ripples (inferred) | Which fault. Not a diagnosis |
| **Cardboard overnight** | Place, amount, colour ([Jiffy Lube](https://www.jiffylube.com/resource-center/car-fluid-leak-colors-guide) [S]) | Leaks that only happen hot, under pressure or moving. Petrol evaporates, leaving only a stain or a washed-clean streak ([Dummies](https://www.dummies.com/article/home-auto-hobbies/automotive/car-repair-maintenance/general-car-repair-maintenance/how-to-assess-strange-automobile-odors-196498/) [R]) |
| **Carb cleaner / unlit gas / soapy water round the inlet** | Idle changes = leak there ([The Drive](https://www.thedrive.com/maintenance-repair/40028/how-to-check-for-vacuum-leaks) [S]) | Spray drifts into the air filter and lies (inferred). Flammable near a hot manifold |
| **Pinch the servo hose** | Idle recovers = servo leak ([2CarPros](https://2carpros.com/dia/test_engine_vacuum.htm) [S]) | |
| **Bounce a corner** | Keeps bobbing = dead damper; also a way to provoke squeaks | KYB: it only tests the big-movement valving, a road test is better ([Fender Bender](https://www.fenderbender.com/33024096) [S]). A "pass" is weak |
| **Helper turns the wheel lock to lock, hand on strut top** | Spring twang or jerk = top mount bearing (inferred from [YourMechanic](https://yourmechanic.com/article/how-to-troubleshoot-a-car-that-makes-clunking-noises-over-bumps-by-marvin-sunderland) [S]) | |
| **Unhook the anti-roll bar links and drive** | Knock gone = links/bushes ([Brake & Front End](https://www.brakeandfrontend.com/suspension-noise-diagnostics/) [S]) | |
| **Drop of oil on a squeaky joint** | Squeak stops = found it, not fixed it ([Explorer Forum](https://www.explorerforum.com/forums/threads/front-driver-side-squeak.321146/post-3748166) [S]) | **DISAGREE:** some spray bushes freely, others say it rots the rubber ([YourMechanic](https://www.yourmechanic.com/question/i-hear-a-squeaking-sound-when-i-ride-over-bumps-do-i-need-to-spray-with-wd40-by-johnny-t) [S]) |
| **Open the bleed nipple on a dragging wheel** | Wheel frees = pressure trapped by a collapsed hose; still tight = seized caliper ([Vehicle Service Pros](https://www.vehicleservicepros.com/service-repair/the-garage/article/10747441/how-to-diagnose-vehicle-brake-lock-up-and-tools-to-use-to-fix-the-brake-problem) [S]) | Both can be bad together (same outlet, Honda case) [S] |
| **Hand near (not on) each wheel after a drive** | One hot wheel = drag, not suspension ([Brake & Front End](https://www.brakeandfrontend.com/finding-the-cause-of-brake-pulls/) [S]) | |
| **Oil light flickers at hot idle: gauge** | Real low pressure vs. lying sender ([7zap](https://7zap.com/en/articles/engine/oil-pressure-light-flickers-hot-at-idle-sensor-fault-thin-oil-or-worn-bearingswhere-to-start) [S]) | |
| **Empty the boot and shake** | A Car Talk mechanic cornered hard both ways and named the golf ball ([Press Herald](https://www.pressherald.com/?p=1783138) [R]) | |

---

## 4. Smoke, smell, sight, touch

**Smoke**

| Colour | When | Means | Source |
|---|---|---|---|
| Blue | First start of the day, then clears | Valve seals | [Auto Express](https://www.autoexpress.co.uk/car-news/102502/car-exhaust-smoke-what-do-the-different-kinds-and-colours-of-smoke-mean) [S], timing (inferred) |
| Blue | After a long overrun, on re-opening throttle | Valve guides/seals: high vacuum pulls oil in | (inferred) |
| Blue | Constant, worse under load | Rings/bores | (inferred) |
| White, thin, gone when warm | Cold morning | Water vapour, normal | (inferred) |
| White, thick, sweet, stays | Any time | Coolant: gasket or crack | [Alldata](https://alldata.com/diy-us/en/use-your-senses/what-is-that-smell) [R] |
| Black | Under throttle or stuck choke | Rich: choke not opening, flooding, blocked air filter | [NZTA](https://nzta.govt.nz/resources/vehicle-failed-smoky-exhaust/) [S] |

Smoke colour alone is not enough ([Physics Forums](https://www.physicsforums.com/threads/what-does-the-smoke-color-means-in-diesel-car-and-petrol-car.1058969) [S]).

**Smell**

| Smell | First thing to check | Source |
|---|---|---|
| Sweet, in the cabin | Heater matrix, often before carpet is wet; screen fogs | [Alldata](https://alldata.com/diy-us/en/use-your-senses/what-is-that-smell) [R] |
| Sweet, outside after start | Hose, pump, radiator, thermostat gasket | same [R] |
| Thick acrid burnt oil | Dipstick, then leak onto manifold | [Dummies](https://www.dummies.com/article/home-auto-hobbies/automotive/car-repair-maintenance/general-car-repair-maintenance/how-to-assess-strange-automobile-odors-196498/) [R] |
| Something burning, bonnet shut | Feel the wheels (drag/handbrake); if cool, the clutch | same [R] |
| Rotten eggs | Catalyst, or running rich. Most 70s-80s cars have none, so there suspect an overcharged battery (second half inferred) | same [R] |
| Burnt toast, sharp, light | Wiring short | same [R] |
| Burnt plastic | Wiring, **or a carrier bag melted on the exhaust** | [Alldata](https://alldata.com/diy-us/en/use-your-senses/what-is-that-smell) [R] |
| Raw petrol | Flooded (wait) or leak: look for the clean streak | [Dummies](https://www.dummies.com/article/home-auto-hobbies/automotive/car-repair-maintenance/general-car-repair-maintenance/how-to-assess-strange-automobile-odors-196498/) [R] |
| Musty | Wet carpet, blocked drain, leaves in the heater box | [Alldata](https://alldata.com/diy-us/en/use-your-senses/what-is-that-smell) [R] |
| Roasted nuts with heater on | Acorns in the heat exchanger | [Rennlist](https://rennlist.com/forums/911-forum/549550-acorns-in-my-heat-exchangers.html) [S] |

**Leaks.** Brown/black slippery = engine oil; green/yellow/pink and sweet = coolant; red = automatic or power steering fluid; clear water = air-con; thin and slippery near a wheel or the pedals = brake fluid, most urgent ([Jiffy Lube](https://www.jiffylube.com/resource-center/car-fluid-leak-colors-guide) [S], [RAC](https://www.rac.co.uk/drive/advice/know-how/car-leaking-how-to-identify-liquid-dripping-from-your-car-and-what-to-do) [S]). DISAGREE on brake fluid colour (clear, amber, light blue). Place is as telling as colour: front centre = radiator, front of engine = pump or crank seal, engine/gearbox joint = rear main or gearbox input seal, inside a wheel = cylinder or caliper (inferred). Airflow carries oil backwards, so look for the highest, foremost wet point (inferred).

**Tyres** ([Tire Review](https://www.tirereview.com/diagnose-tire-wear-problems/) [S], [Autodoc](https://club.autodoc.co.uk/magazin/tyre-wear-patterns-and-causes) [S]): centre = over-inflated; both edges = under-inflated; one edge = camber; feathered/saw-tooth = toe; cups/scallops = dampers or balance. DISAGREE on cupping (some add toe) and feathering. Cupped tyres then *hum like a bearing* ([Rick's](https://ricksfreeautorepairadvice.com/how-do-i-know-if-i-have-a-bad-wheel-bearing/) [S]): a dead damper makes a false wheel bearing.

**Vibration.** Steering wheel = front wheels; seat = rear; brake pedal = disc; guidelines, not proof ([Tire Review](https://www.tirereview.com/diagnosing-vibration-issues/) [S]). Starts above ~70-80 km/h (45-50 mph) = balance first; then propshaft on rear-drive ([Vehicle Service Pros](https://vehicleservicepros.com/10677102) [S]).

**Stains (inferred unless linked).** White or green crust at a hose = slow coolant leak. Black soot fan at a joint = exhaust leak. Black dust under a belt = slipping/misaligned; worn paint on a pulley = slip ([MOTOR](https://www.motor.com/wp-content/uploads/TroubleShooter_021999_23.pdf) [R]). Grease flung round the inside of a wheel = CV boot. Green fur on a terminal = resistance. Rust-red powder round a nut = it has been moving.

---

## 5. Symptom -> all plausible causes -> cheapest splitting test

Causes and pairings combine sections 2-4; the arrangement is mine (inferred). Links above.

| Symptom | Plausible causes | Cheapest split |
|---|---|---|
| Tick at idle, engine-timed | Loose tappet / manifold leak / low oil / loose plug / stray object in rocker cover | Dipstick; wait until warm (fades = manifold); soot; hose to ear; feeler gauge |
| Deep knock | Rod / main / slap / gudgeon pin / **loose flywheel or bellhousing bolt** / broken mount / loose crank or pump pulley | Cold only? Rev and settle; pull leads; belt off; probe on bellhousing vs sump |
| Squeal on pull-away | Loose / glazed / oily belt; seizing alternator or pump; bad pulley alignment | Water; press belt; belt off and spin pulleys |
| Growl at front, engine-timed | Alternator / pump / idler bearing / cracked belt | Screwdriver on each housing, then belt off |
| Growl in neutral, stops with pedal down | Gearbox input bearing (rarely pilot) | Rest foot lightly on pedal |
| Noise begins with pedal down | Release bearing / pilot / dry fork | Load the pedal slowly, listen for change |
| Hum with road speed | Bearing / cupped tyre / diff / gearbox output | Swerve; change of road surface; swap wheels front to rear; coast in neutral |
| Whine on overrun, RWD | Pinion bearing / worn crownwheel / low oil | Drive vs coast; diff oil level |
| Click once per wheel turn | CV / loose nuts / stone in tread / trim ring / bent shield | Torque nuts **first**; full lock under power; look at tread; take trim off |
| Clunk over bumps | Link / ball joint / top mount / damper / loose exhaust / **thing in the boot** | Empty the boot; rock wheel; shake exhaust; unhook link |
| Clunk on take-off or lift-off | Engine mount / inner CV or UJ / diff play / loose subframe | Rock engine on the clutch; turn propshaft by hand |
| Creak when steering, parked | Top mount / dry ball joint / rack mount / dry column | Hand on strut top; drop of oil on joint; listen inside vs outside |
| Scrape at one wheel | Worn pads / bent shield / stone / bearing play | Spin by hand; torch; does braking change it? |
| Car pulls when braking | Seized caliper / collapsed hose / oily shoe / tyre pressure / worn bush | Pressures; feel wheel heat; open nipple |
| Pulls **away** from the bad side, late | Collapsed hose or seized-off caliper on the other side ([source](https://www.brakeandfrontend.com/finding-the-cause-of-brake-pulls/) [S]) | Compare heat: the cold wheel is the bad one |
| Overheats in traffic only | Fan/fan switch / slack belt / part-blocked radiator | Does the fan run? Belt tension |
| Overheats at speed | Radiator / thermostat / pump / soft bottom hose / gasket / dragging brake / retarded timing | Top vs bottom hose; cold spots; hose hard when cold |
| Overheats, gauge only | Bad earth / sender / binding ignition switch (seen on the [Autopian truck](https://theautopian.com/how-a-wobbly-steering-column-made-my-trucks-engine-sound-like-it-blew-up) [R]) | Touch the hose. Turn on the lights: does the needle move? |
| No heat **and** overheating | Low coolant / air / matrix and radiator clogged by stop-leak / pump | Cold cap off and look at level and colour; both heater hoses hot? |
| One click, no crank | Starter / solenoid / earth strap / seized engine | Lights; jump lead to block; turn engine by the pulley; tap |
| Rapid clicks | Flat battery / dirty clamp / not charging | Twist the clamps by hand; lights; jump |
| Nothing at all | Clutch switch / ignition switch / clamp / fuse | Floor the clutch, check the mat; lights |
| Battery keeps dying | Alternator / slack belt / drain / clamps / old battery | Belt first; clean clamps; does it survive overnight disconnected? |
| Misfire at idle | Plug / lead / cap / vacuum leak / burnt or tight valve / gasket between cylinders | Pull leads; swap plug and lead to another cylinder; spray inlet |
| Misfire only wet | Cap / leads / coil | Mist of water |
| Dies hot, restarts cool | Coil / condenser / vapour in fuel line / pump | Spark at the moment it dies: none = ignition; present = fuel |
| Flat under load, fine at idle | Fuel filter/pump / advance stuck / blocked exhaust / slipping clutch | Revs rise without speed = clutch; exhaust pressure by hand; retest with filter bypassed |
| High idle that will not come down | Vacuum leak / sticking cable / choke stuck | Unhook cable; pinch hoses one by one |
| Rich, black smoke | Choke stuck / float flooding / air filter / torn pump | Look down the carburettor; filter out |
| Pinking uphill | Timing / fuel / hot engine / lean / carbon | Better fuel; twist distributor; hose temperature |
| Smell of petrol | Flooding / hose / tank seam / pump diaphragm / filler hose | Nose at tank vs engine; clean streak; sniff dipstick |
| Blue smoke | Seals / rings / overfilled / pump diaphragm thinning oil | When does it smoke? Dipstick level and smell |
| Coolant vanishes, no puddle | Gasket / matrix / evaporating on hot block / cap | Sweet smell where? Plug steam-clean? Hose hard cold? |
| Steering wheel shakes | Balance / bent rim / cupped tyre / warped disc / loose nuts | Only braking? Only at one speed? Nuts first |
| Squeak from body | Bush / door seal / seat / hatch latch / dry strap | Bounce with a helper's hand on each part |

---

## 6. Mistakes, look-alikes and moved failures

**Named misdiagnoses**
- Manifold leak called a lifter: a loose stud vs. an engine-out job ([Powertrain Products](https://www.powertrainproducts.net/diagnosing-hemi-tick-exhaust-manifold-leaks-vs-roller-lifter-failure/) [S]). The best single "crooked quote" opportunity (inferred).
- "You need an engine": the knock was a bolt left loose after a rear seal job, striking the block every turn; another mechanic found it with a stethoscope ([Motor1](https://www.motor1.com/news/786027/mechanic-uses-stethoscope-diagnose-engine/) [S]). Cracked automatic flexplates also copy rod knock ([Hagerty comment](https://hagerty.com/media/?p=431185) [R]).
- Battery replaced for slow cranking, it was the starter, by a columnist who had just written the guide ([Hagerty](https://www.hagerty.com/media/?p=391558) [R]).
- Battery, alternator and starter all replaced: the clamps were corroded. He had measured on the clamp instead of the post ([Jalopnik](https://www.jalopnik.com/your-most-pathetic-stories-of-misdiagnosing-car-problem-1769864670/) [R]).
- Front clunk: bar, links, mounts, struts, springs, axles replaced; it was control arm bushes (same; ending [S]).
- Cuts out in corners: two pumps, filter, regulator, vacuum hoses; it was one loose earth nut for the coils (same [R]).
- Rough running after new cap and leads: two plug leads swapped, after he had destroyed the catalyst and pulled the manifold (same [R]). New parts are not proof of good parts.
- Will not crank: hours of wiring work; the floor mat stopped the clutch pedal 6 mm short of its switch (same [R]).
- "It's the carburettor": old saying that most carburettor trouble is ignition. No data behind the "90%". But condenser, points and advance are cheap and come first ([Hagerty](https://hagerty.com/media/?p=170137) [S]).
- Pinion bearing called worn crownwheel ([Vehicle Service Pros](https://www.vehicleservicepros.com/service-repair/article/55260097/the-basics-of-automotive-driveline-noise-diagnostics) [R]).
- Cream under the oil cap called a head gasket ([Rick's](https://ricksfreeautorepairadvice.com/yellow-gunk-under-oil-cap/) [S]).
- The famous earth-strap riddle: it only cranked when the accelerator was pressed, then smelled burnt. The strap was gone and starter current was going through the throttle linkage spring ([Hagerty](https://www.hagerty.com/media/?p=321976) [R]). A complete, fair, brilliant puzzle.

**Faults that hide faults**
- Seized caliper *and* collapsed hose on one wheel ([Vehicle Service Pros](https://www.vehicleservicepros.com/service-repair/undercar/article/10877828/how-to-diagnose-and-fix-intermittently-seizing-honda-brake-calipers-on-a-2003-honda-element-24-tool-briefing-professional-tool-equipment-news) [S]).
- Cupped tyres from dead dampers hum over a real bearing (section 4).
- Loud exhaust masks a tappet, a tappet masks a rod; fixing the loud one "causes" the quiet one (inferred). Strong mechanic: customer accuses you of breaking it.
- Removing the thermostat hides the real cause of overheating ([The Standard, Kenya](https://www.standardmedia.co.ke/motoring/article/2001554002/motoring-the-thermostat-myth-that-refuses-to-die) [S]).

**Repairs that move the failure**

| You do this | Then this fails | Source |
|---|---|---|
| Overtighten belt to stop squeal | Water pump / alternator bearing | [Motorservice](https://www.ms-motorservice.com/sg/en/technipedia/bearing-damage-to-water-pumps) [S], [Brake & Front End](https://www.brakeandfrontend.com/tech-tip-maintaining-belt-tension-is-critical/) [S] |
| New belt on a seizing pump | Belt burnt again: 99.8% of returned belts had another cause | [Vehicle Service Pros](https://www.vehicleservicepros.com/service-repair/underhood/article/21293337/seek-the-squeak-and-reveal-the-squeal) [R] |
| New clutch, oil leak left | New disc soaks and slips | [iATN](https://www.iatn.net/techhelp/34/594/item) [S], [ZF](https://aftermarket.zf.com/en/aftermarket-portal/for-workshops/useful-tips/clutches/clutch-slipping) [S] |
| Stronger clutch or joint | The next weakest part: diff, second gear | [S2KI](https://www.s2ki.com/forums/s2000-under-hood-22/driveshaft-spider-tripod-inboard-joint-snapped-1122416/) [S] |
| Flush an old cooling system | Scale that plugged pinholes goes; new leaks | [Engineer Fix](https://engineerfix.com/can-a-radiator-flush-cause-problems/) [S] |
| Fit a new pressure cap | Full pressure returns; oldest hose or matrix bursts | (inferred) |
| Flush a sludged engine | Leaks sludge was sealing; loose sludge blocks sender/pickup | [AMSOIL](https://blog.amsoil.com/is-an-engine-flush-good-or-bad/) [S], sells flushes |
| Ignore a broken mount | Hoses, downpipe, fan and radiator | [Brake & Front End](https://www.brakeandfrontend.com/tech-tip-motor-mount-inspection-guidelines/) [S] |
| Rebuild the head on a worn bottom end | Often said to "kill" rings/bearings. **No source supports it as a cause**; the wear was already there | [search summary, Corvette Forum](https://www.corvetteforum.com/forums/c4-general-discussion/4189983-can-installing-head-gasket-increase-oil-burning-3.html) [S] |
| Set noisy tappets too tight | Quiet now; valve cannot cool on its seat and burns | (inferred) |
| Fix one brake only | Pulls to the good side | (inferred) |

---

## 7. Patches real people used

Danger: **0** harmless, **1** can strand you, **2** can wreck the engine/car, **3** can kill. Lifetimes are single anecdotes unless said.

| Patch | Works? | How long | What kills it | What fails NEXT | Danger |
|---|---|---|---|---|---|
| **Tights as a V-belt** | Yes on V-pulleys. Legs only, twisted into a rope ([Car Talk forum](https://community.cartalk.com/t/your-most-hacked-together-car-repair/59747) [R]); not on smooth serpentine pulleys ([Carro](https://carro.sg/blog/?p=4773) [S]) | To the nearest garage; ~50 km; one 2.5 h Detroit drive ([Jalopnik](https://www.jalopnik.com/the-ten-greatest-roadside-repair-stories-weve-heard-1692364688/) [R]) | Heat, stretch, load | Flat battery, overheating (inferred) | 1 |
| String, rags, cable ties as belt | Reported, V-belts only ([Car Talk forum](https://community.cartalk.com/t/works-in-a-pinch-fan-belt/195312) [R]) | Unknown | Knots, heat | Same | 1 |
| **No belt, cruise gently** | One man did an hour at 40 mph in a 1964 van, spinning the fan by hand (same [R]) | 1 h | Hills, traffic | Head gasket | 2 |
| **Egg in radiator** | Yes for pinholes. MythBusters: plausible ([Mythresults](https://mythresults.com/episode15) [R]). A trained mechanic used 2-3 eggs, several times | A couple of days' driving ([Jalopnik](https://www.jalopnik.com/1808283/cracking-egg-in-radiator-stop-leaks/) [R]) | Pressure, bigger hole | Clogged matrix/radiator; smell when it is next opened (inferred) | 1 |
| **Black pepper** | Claimed for radiators and even an outside head gasket weep ([Car Talk forum](https://community.cartalk.com/t/raw-egg-in-the-radiator/74587) [R]) | Unknown | Same | Same | 1 |
| **Shop stop-leak** | Often | Months | - | Heater matrix then radiator clog: no heat, then overheating ([2CarPros](https://www.2carpros.com/questions/constant-overheating) [S]). DISAGREE: makers deny it ([Liqui Moly](https://www.liqui-moly.com/en/ca/radiator-stop-leak-p005497.html) [S]) | 2 |
| **Loosened radiator cap** | Slows a leak by removing pressure; 13 miles with no leak ([forum](https://forum.ih8mud.com/threads/real-time-radiator-help-needed.162536/) [S]) | One trip with top-ups | Boils sooner without pressure (inferred) | Overheating | 2, scalds |
| **Epoxy on radiator** | Split: thousands of miles vs. a day or two ([Bob Is The Oil Guy](https://bobistheoilguy.com/forums/threads/super-glue-as-temporary-radiator-repair.313152/post-5174637) [S], [GRM](https://grassrootsmotorsports.com/forum/grm/cracked-radiator-get-me-through-the-day/87602/page1) [S]) | As left | Heat cycles, dirty surface, flexing plastic | Broken hose neck, sudden total loss | 1 |
| **Tyre patch / inner tube on a hose** | A vulcanised tyre patch on a radiator hose worked ([Car Talk forum](https://community.cartalk.com/t/down-home-emergency-repair/178661) [R]). Tube wrap (inferred) | Unknown | Heat, oil, pressure | Bursts beside the wrap (inferred) | 1 |
| **Thermostat thrown away** | Seems to cure overheating, common hot-country habit ([The Standard](https://www.standardmedia.co.ke/motoring/article/2001554002/motoring-the-thermostat-myth-that-refuses-to-die) [S]) | Forever | - | Runs cold: fuel, acids in oil, wear; can still overheat hard-driven ([Rick's](https://ricksfreeautorepairadvice.com/theres-no-upside-to-removing-your-thermostat/) [S]) | 1, slow |
| **Soap in tank leak** | Yes on small holes, rubbed in; petrol does not dissolve it (last part inferred) | Two days to months; one claims 3 years; 2500 km ([HUBB](https://horizonsunlimited.com/hubb/bodger-fix/stopping-petrol-leak-58729) [S]) | Water, vibration | Rust hole grows | **3** fire |
| **Gum in sump hole** | One plugged a rock hole and drove 30 miles ([Car Talk forum](https://community.cartalk.com/t/down-home-emergency-repair/178661) [R]); gum plus duct tape, ~25 miles of dirt road ([VFTT](https://www.vftt.org/threads/backcountry-vehicle-repair.18725/) [S]) | One trip | Hot oil, stones | Lost oil, seized engine; crumbs in the pickup | 2 |
| **Cork / wood in drain hole** | Suggested; anecdote only ([forum](https://lawnmowerforum.com/threads/oil-drain-repair.72168/exportthread) [S]) | Unknown | Vibration, shrinkage | Same | 2 |
| **Tin can + clamps + paste on exhaust** | Yes if there is sound metal around the hole ([Handy Crowd](https://handycrowd.com/fix-hole-in-exhaust-silencer-or-muffler/) [R]). Steel can, not aluminium ([wikiHow copy](https://wiki.gameproshop.net/content/wikihow_en_maxi_2023-03/Repair-an-Exhaust-Pipe-with-a-Tin-Can) [S]) | Until the can burns through; clamps "won't last" says a specialist ([Rick's](https://ricksfreeautorepairadvice.com/fix-exhaust-leak/) [S]) | Heat, rust, vibration | Pipe breaks at the edge of the can (inferred) | 1; fumes in the cabin make it 3 |
| **Wire / tie / belt holding exhaust** | Yes. DVSA garages report a leather belt ([Yahoo UK](https://uk.news.yahoo.com/cars-across-uk-failing-mot-121409017.html) [S]) | Wire: weeks+; plastic ties: melt near pipe (inferred) | Heat, fatigue | Stiff wire passes vibration: rattle, cracked manifold joint (inferred) | 1 |
| **Cardboard gasket** | Traditional for water and oil joints without much heat (inferred, search found nothing direct). Real gasket paper is fibre treated against oil/petrol/water ([Flexoid](https://cdn.shopify.com/s/files/1/0219/9152/files/flexoid.pdf) [S]) | Days to months (inferred) | Soaking, petrol, heat | Weep, then washout; fine for a thermostat cover, not a head or exhaust (inferred) | 1 |
| **Foil / coin / bullet for a fuse** | Current flows, that is the problem | Until the wiring becomes the fuse | - | Melted loom, fire ([RV Travel](https://www.rvtravel.com/rv-electricity-dont-fix-a-blown-fuse-like-this/) [S]). A foil-wrapped fuse was seen smoking ([Corvette Forum](https://www.corvetteforum.com/forums/c3-general/2858434-bubba-s-fuse-geeez.html) [S]) | **3** |
| **Matchbook card as points gauge** | Yes, ~0.4 mm (0.016 in). A proper mechanic's trick ([Hagerty](https://www.hagerty.com/media/?p=343781) [R]) | Good | Wear | Nothing | 0 |
| **Pennies, carpet, ties at clutch cable end** | Yes ([Jalopnik](https://www.jalopnik.com/the-ten-greatest-roadside-repair-stories-weve-heard-1692364688/) [R]) | "Next few days" | Creep, load | Cable, then no clutch | 1 |
| **Twine on the carburettor as throttle** | Yes, several people; ~60 miles in one case ([Car Talk forum](https://community.cartalk.com/t/your-most-hacked-together-car-repair/59747) [R]) | One trip | Snag, jam | Stuck throttle | 2-3 |
| **Bottle wedging the carburettor on** | Got an MGB home; filled with urine so it would not melt ([Jalopnik](https://www.jalopnik.com/the-ten-greatest-roadside-repair-stories-weve-heard-1692364688/) [R]) | One trip | Heat | Air leak, lean running, fire (inferred) | 2 |
| **Spanner wedged as alternator bracket** | Yes, **a month** ([Car Talk forum](https://community.cartalk.com/t/your-most-hacked-together-car-repair/59747) [R]) | 1 month | Vibration | Belt misalignment: chirp (inferred) | 1 |
| **Cork and paperclip rotor arm** | Told of a teacher in Africa (same [R]) | Unknown | Heat, arcing | - | 0 |
| **Washer bottle feeding gearbox oil** | Rally car, a few hundred miles more ([Jalopnik](https://www.jalopnik.com/the-ten-greatest-roadside-repair-stories-weve-heard-1692364688/) [R]) | As left | Leak grows | Gearbox | 1 |
| **Vise-grips on a broken leaf spring** | 200 miles home (same [R]). Tree trunk as leaf spring also told (same [R]) | One trip | Shock loads | Axle shifts | 3 |
| **Wood for a coil spring / suspension arm** | Found by testers: stakes and cable ties for a front spring; 2x1 and plastic string on an arm, driven to the garage against advice ([DVSA 1](https://mattersoftesting.blog.gov.uk/halloween-horror-stories-2-dawn-of-the-defects/) [R], [DVSA 2](https://mattersoftesting.blog.gov.uk/halloween-mot-horror-stories/) [R]) | Car refused test | Any pothole | Loss of steering | **3** |
| **Fuel tank held by fuse wire** | Found by a tester ([DVSA](https://mattersoftesting.blog.gov.uk/nightmare-on-mot-street-frightening-faults-lurking-in-uk-garages/) [R]) | - | Vibration | Fuel line | **3** |
| **Radiator tap glued in as bleed nipple** | Found by a tester (same [R]) | - | Pressure | Total brake loss | **3** |
| **Lager can and filler in the arch** | Looks fine from 2 m; "not the first time" ([DVSA](https://mattersoftesting.blog.gov.uk/halloween-mot-horror-stories/) [R]) | Months (inferred) | Water behind it | Hidden rust | 1-3 |
| **Soapy water as brake fluid** | Pedal returns ([Jerry](https://getjerry.com/questions/what-can-i-use-as-a-substitute-for-brake-fluid-) [S]) | Until first hard braking | Boils: pedal to the floor; rust | Seals, cylinders | **3** |
| **Pinched-off brake pipe** | Leaves three brakes, pulls to one side (inferred; one desert user did stop fine on three, [ExplorOz](https://www.exploroz.com/forum/6075/bush-mechanics) [S]) | One slow trip | - | The good side overheats | **3** |
| **Grass in a tyre** | Old bush trick; one says useless mush after a few miles ([ExplorOz](https://www.exploroz.com/forum/29650/bush-mechanics) [S]) | Few km | Heat, chewing | Fire risk, ruined rim | 2 |
| **Clothes pegs on fuel line** | DISAGREE: swear by it vs. old wives' tale; it may just be the five minutes of cooling ([Jalopy Journal](https://mail.jalopyjournal.com/forum/posts/15856421) [S], [P15-D24](https://p15-d24.com/topic/7444-new-and-improved-vapor-lock-prevention-tool/page/2) [S]) | - | - | - | 0 |
| **Soap/dressing on a belt** | Quiet for a few hours, faster wear ([Texas Belting](https://texasbelting.com/pages/what-a-squealing-belt-is-telling-you) [S]) | Hours | Dries | Glazed belt | 0-1 |
| **Leather as a big-end shell** | Model T era. One went two days, Pennsylvania to Iowa ([MTFCA](https://mtfca.com/phpBB3/viewtopic.php?p=53448) [S]). Bacon rind: heard of, no outcome | 2 days | Load, heat | Crankshaft | 2, not on a modern engine |
| **Sawdust/banana in the diff** | Quiets a whine, a dealer's trick ([Jalopy Journal](https://www.jalopyjournal.com/forum/threads/saw-dust-in-the-differential.489889/) [S]); gears stay worn ([Mercury News column](https://www.pressreader.com/usa/the-mercury-news-weekend/20170602/282368334607711) [S]) | Weeks (inferred) | Starves the oil: one axle ran blazing hot ([Stangnet](https://stangnet.com/mustang-forums/threads/massive-rear-end-noise-solution.851119/?amp=1) [S]) | Seizure | 2; **fraud** |
| **Thick oil to hide a knock** | Column suggests a step thicker as a genuine try on a worn engine ([Hagerty](https://www.hagerty.com/media/?p=72415) [R]) | Weeks (inferred) | Heat | Rod | 2; fraud if hidden |
| **Duct tape on a seatbelt** | Found by a tester ([DVSA](https://mattersoftesting.blog.gov.uk/nightmare-on-mot-street-frightening-faults-lurking-in-uk-garages/) [R]) | - | - | A person | **3** |

**Not verified, left out as facts:** candle wax on a leak, washing-up sponge as an air filter, coin as a shim. Plausible game items, but I found no source for lifetime.

**Rules for the simulation (inferred).** Each patch material has a few limits and dies at the first one passed:

| Material | Heat | Pressure | Petrol | Oil | Vibration | Current |
|---|---|---|---|---|---|---|
| Tights/string | poor | - | - | poor | medium | - |
| Rubber/inner tube | medium | medium with clamps | poor | poor | good | insulates |
| Tape | poor | poor | poor | poor | medium | insulates |
| Soap | poor | poor | **good** | medium | medium | - |
| Gum | poor | poor | poor | medium | medium | - |
| Card | medium | poor | poor | medium | medium | - |
| Tin can | good | low | good | good | medium | conducts |
| Foil/coin | good | - | - | - | - | conducts **too well** |
| Epoxy | medium | good if clean | medium | good if clean | poor on flexing parts | insulates |
| Wire | good | - | good | good | medium, fatigues | conducts |
| Zip tie | poor | - | medium | good | good | insulates |
| Wood/cork | medium | poor | good | good | poor, shrinks | insulates |

---

## 8. Ten best stories

1. **The golf ball.** Daughter hears a thunk; the mechanic takes two hard corners and says "golf ball in the boot". Right. Ray of Car Talk praises him mainly for not selling her struts. [Press Herald / Car Talk](https://www.pressherald.com/?p=1783138) [R]. *Perfect tutorial for honesty.*
2. **The nut on a string.** Knock only on a 90-degree bend with a bump and throttle. A colleague hangs out of the window at speed. Behind the inner wing: a big nut on nylon line and the message "how long did it take you to find me?" [Gonzo's Tool Box](https://autoshopowner.com/articles/gonzos-tool-box/knock-knock-who39s-there-finding-odd-noises-in-a-car-r167) [R]. (Its rich-man's-car cousin with a whisky bottle in the door is a legend from at least 1969: [Snopes](https://www.snopes.com/autos/grace/rattle.asp) [R].)
3. **The accelerator that worked the starter.** Earth strap gone, current through the throttle spring, smell of burning. [Hagerty](https://www.hagerty.com/media/?p=321976) [R].
4. **Six months of click-click.** Two workshops, new rear brakes; it was the decorative wheel trims. Found by kicking the wheel. Silent on the lift. [The Autopian](https://theautopian.com/my-toyota-drove-me-crazy-for-six-months-with-a-mystery-noise-and-you-wont-believe-what-it-was/) [R].
5. **The bowling ball.** New anti-roll bars, then a rear clunk; every bolt re-torqued twice. His wife's bowling ball was in the boot. [Jalopnik](https://www.jalopnik.com/your-most-pathetic-stories-of-misdiagnosing-car-problem-1769864670/) [R].
6. **The kitten called Diesel.** Owner heard meowing under the bonnet on the day of his CAT scan. Ten people, 45 minutes; the service advisor took it home. [autoevolution](https://autoevolution.com/news/his-gmc-sierra-pickup-truck-made-strange-noises-this-was-what-mechanics-found-235726.html) [R].
7. **The bag of nuts.** UK mechanic finds a Honda's engine bay stuffed with nuts by a squirrel and hands the owner the bag: "this is the problem with your car." [CBC](https://www.cbc.ca/radio/asithappens/squirrel-blamed-for-car-engine-stuffed-with-nuts-1.2994418) [R, partly].
8. **The factory's socket.** Ticking at 64,000 miles; under the rocker cover a socket had lain against a valve spring since the car was built. [Jalopnik](https://www.jalopnik.com/mitsubishi-evo-owner-finds-forgotten-socket-left-in-eng-1797909242/) [R].
9. **The engine that had not blown up.** Hideous metallic banging at start: four loose steering column bolts made the ignition key bind, so the starter ran into a running engine. The gauge lied as well. [The Autopian](https://theautopian.com/how-a-wobbly-steering-column-made-my-trucks-engine-sound-like-it-blew-up) [R].
10. **The car allergic to vanilla.** Would not restart after vanilla ice cream, fine after chocolate: the vanilla queue was short, so the hot engine had no time to cool. **Unverified legend**, and the details flip between versions. In print since 1978, and also a Car Talk puzzler. [Snopes](https://www.snopes.com/autos/techno/icecream.asp) [R]. *Lesson: the customer's silly pattern can be real data.*

Spares: rag sucked into a fan shroud, engine cooking while the warning switch sat on the other, cool side ([Corvair club](https://www.corvair.org/chapters/chapter925/tech/RagEngine.PDF) [R]); five live chicks in a suspension arm, and decking screwed to a brake pedal because "my foot keeps missing" ([DVSA](https://mattersoftesting.blog.gov.uk/the-mot-nightmares-before-christmas-2/) [R]); stack of CDs in a door ([Daily Dot](https://dailydot.com/rattling-noise-car-cd) [R]); air fryer and a fork ([Motor1](https://www.motor1.com/news/812831/toyota-weird-noises/) [R]); mouse in the blower, dog food store in the fan box ([Car Talk forum](https://community.cartalk.com/t/200-walnuts-in-the-engine-compartment/150351) [R]).

---

## 9. What this means for the game (all inferred)

1. Simulate **rhythm source** (crank, cam, wheel, belt, bump) and **condition** (cold, load, corner, pedal, wet) for each fault. Sound character is the third axis, not the first.
2. Give every noise at least one honest look-alike, one free test that splits them, and one test that misleads.
3. Tests must be able to say "not proven": no play in a noisy bearing, a passed bounce test, a cream-topped oil cap.
4. Waiting is a test. Manifold, slap, chain, choke and vapour faults only exist at some temperatures; a warm car on arrival hides half of them, so ask the customer to leave it overnight.
5. The lift hides loaded faults. Some must be found on the road.
6. Patches should fail through their material limit and damage their neighbour, not through a random timer.
7. Fixing the loudest fault reveals the next one: a natural source of comebacks that are not your fault, and a test of trust.
8. The cheap honest answer (golf ball, dirty clamp, floor mat) earns no money but the most reputation.

## 10. Gaps
- Manualslib, Gates Tech Zone, HUBB, NPR and Rennlist blocked direct reading; those are [S].
- No measured lifetimes for any patch. No Turkish sources were searched here.
- Loose caliper, brake pad squeal/grind, hot-coil symptoms, leak location and blue-smoke timing rest on general knowledge; quick check advised before they appear as teaching text.
