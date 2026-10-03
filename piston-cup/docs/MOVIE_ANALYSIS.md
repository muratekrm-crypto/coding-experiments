# Analysis of the *Cars* (2006) Piston Cup racers and the Los Angeles International Speedway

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
|---|---|---|---|---|---|---|---|
| 95 | Lightning McQueen **(LA tie-breaker)** | Rust-eze | Hand-built one-off racer; John Lasseter describes a hybrid of NASCAR stock car and curvier Le Mans racers (Lola T70, Ford GT40) with Dodge Charger/Vip | mcqueen | `#d7261e` `#f7d117` `#f28c28` | `#4a90d9` | sourced |
| 43 | Strip "The King" Weathers **(LA tie-breaker)** | Dinoco | 1970 Plymouth Superbird (426 Hemi V8), a homage to Richard Petty's real car. | superbird | `#1d9ced` `#ffffff` `#ffffff` | `#6b4423` | sourced |
| 86 | Chick Hicks **(LA tie-breaker)** | Hostile Takeover Bank | 1979 Shyster Cremlin (fictional), designed after a 1981 Buick Regal in NASCAR form; also noted as based on the 1987 Buick Grand National. | hicks | `#3fa82a` `#ffffff` `#f7d117` | `#6b4423` | sourced |
| 8 | Dale Earnhardt Jr. *(cameo)* | DEI | Axxelo Fission (fictional), wiki says based on the 2000 Chevrolet Monte Carlo (NASCAR). | stockCoupe | `#c8102e` `#ffffff` `#111111` | `#a9cce3` | sourced |
| 4 | Rusty Cornfuel | Tow Cap | Brawny Motor Co. Spark GT (fictional). Wiki model page says Spark GT is based on the Dodge Intrepid NASCAR and the 2006 Dodge Charger NASCAR. | stock | `#6b3fa0` `#ffffff` `#f7d117` | `#8e7137` | sourced |
| 28 | Aiken Axler | Nitroade | Wiki infobox lists model as 'Lux Motors Co. Piston Cup V8' (fictional, real-world basis not found). | stock | `#111111` `#f26a1b` `#ffffff` | `#4a90d9` | sourced |
| 33 | Chuck Armstrong | Mood Springs | Axxelo Fission (fictional; the Fission is listed as based on a 2000 Chevrolet Monte Carlo NASCAR). Prototype toy photos wrongly showed a Verve XT. | stockCoupe | `#14237a` `#ffffff` `#111111` | `#4caf50` | sourced |
| 34 | Dirkson D'Agostino | Trunk Fresh | Capitol Motors Verve XT (fictional). Model page: Verve XT variously based on 1989 Chevrolet Lumina NASCAR, 2003 Ford Taurus NASCAR, 1995 Ford Mustang, | stock | `#101010` `#8bd36b` `#ffffff` | `#8f7f6a` | sourced |
| 35 | Kevin Racingtire | Shifty Drug | Capitol Motors Verve XT (fictional; see D'Agostino for the model's real-world basis list). | stock | `#d8445a` `#f6d83a` `#ffffff` | `#4a90d9` | sourced |
| 36 | Eugene Carbureski | Tank Coat | Husker Morocco (fictional); wiki model page says Morocco is based on the 1986 Chevrolet Monte Carlo NASCAR. | stockCoupe | `#f7a8c8` `#ffffff` `#ff3d9a` | `#6b4423` | sourced |
| 39 | Ryan Shields | View Zeen | Crown Celesta (fictional); model page: based on NASCAR bodies incl. 1988 Ford Thunderbird, 2002 Chevrolet Monte Carlo, 2001 Pontiac Grand Prix, 2003 F | stock | `#1fb5b0` `#55c6e8` `#f28c28` | `#1f3f8f` | sourced |
| 51 | Ruby "Easy" Oaks | Easy Idle | Crown Celesta (fictional); see Ryan Shields for the model's real-world basis list. | stock | `#7cc4ee` `#ffffff` `#111111` | `#8fb89a` | sourced |
| 52 | Claude Scruggs | Leak Less | Husker Morocco (fictional) based on the 1986 Chevrolet Monte Carlo NASCAR (wiki). Matches the brief's 'Leak Less = Monte Carlo'. | stockCoupe | `#f7d21e` `#ffffff` `#111111` | `#9bd67a` | sourced |
| 54 | Johnny Blamer | Faux Wheel Drive | Capitol Motors Verve XT (fictional). | stock | `#3aa655` `#7fc8e8` `#f2d027` | `#6b4423` | sourced |
| 56 | Brush Curber | Fiber Fuel | Sherpa Motors Iota GT (fictional), described as very similar to the Capitol Motors Verve XT. | stock | `#f28c1e` `#f4d22b` `#d9262c` | `#4a90d9` | sourced |
| 58 | Billy Oilchanger | Octane Gain | Sherpa Motors Iota GT (fictional), similar to the Verve XT. | stock | `#f57c1f` `#f7d117` `#111111` | `#9a8fb5` | sourced |
| 61 | James Cleanair | Vitoline | Husker Morocco (fictional; 1986 Chevrolet Monte Carlo NASCAR basis per wiki model page). | stockCoupe | `#a8d8a0` `#ffffff` `#ffffff` | `#a0764a` | sourced |
| 63 | Lee Revkins | Transberry Juice | Axxelo Fission (fictional); wiki says his model is based on the 1995 NASCAR Chevrolet Monte Carlo. | stockCoupe | `#6a2c91` `#f5d50a` `#2a5bd7` | `#4caf50` | sourced |
| 64 | Winford Bradford Rutherford | RPM | Capitol Motors Verve XT (fictional), described as resembling a Ford Taurus NASCAR. | stock | `#f5d312` `#1e50b8` `#ffffff` | `#3ccfa0` | sourced |
| 68 | Manny Flywheel | N2O Cola | Crown Celesta (fictional). | stock | `#7b3fb0` `#3ddc6f` `#ffffff` | `#4a90d9` | sourced |
| 70 | Floyd Mulvihill | Gasprin | Stodgey Suaver EX (fictional); model page: based on the 1987 Chevrolet Monte Carlo NASCAR. | stockCoupe | `#1e5ac8` `#f7d117` `#ffffff` | `#4caf50` | sourced |
| 73 | Misti Motorkrass | Rev-N-Go | Crown Celesta (fictional). | stock | `#7ec8e3` `#f28c28` `#111111` | `#4a90d9` | sourced |
| 74 | Slider Petrolski | Sidewall Shine | Capitol Motors Verve XT (fictional). | stock | `#f7d117` `#111111` `#ffffff` | `#4caf50` | sourced |
| 76 | Crusty Rotor | Vinyl Toupee | Stodgey Suaver EX (fictional; 1987 Monte Carlo NASCAR basis per model page). | stockCoupe | `#f4a6c0` `#111111` `#ffffff` | `#9bd67a` | sourced |
| 79 | Haul Inngas | Retread | 1988 Brawny Motor Co. Spark GT (fictional; Dodge Intrepid / 2006 Charger NASCAR basis per model page). | stock | `#b9a3e3` `#d9262c` `#ffffff` | `#4caf50` | sourced |
| 80 | Sage VanDerSpin | Gask-Its | Brawny Motor Co. Spark GT (fictional; Dodge Intrepid / 2006 Charger NASCAR basis per model page). | stock | `#d9262c` `#f7d117` `#1e50b8` | `#7a5c3a` | sourced |
| 82 | Darren Leadfoot | Shiny Wax | Axxelo Fission (fictional; 2000 Monte Carlo NASCAR basis). | stockCoupe | `#8cd21e` `#f7d117` `#ffffff` | `#6b4423` | sourced |
| 84 | Mac iCar *(cameo)* | Apple | Axxelo Fission (fictional; 2000 Monte Carlo NASCAR basis). | stockCoupe | `#f5f5f5` `#8a8a8a` `#8a8a8a` | `#4a90d9` | sourced |
| 84 | Davey Apex | Re-Volting | Crown Celesta (fictional). | stock | `#c8202e` `#ffffff` `#3a3a3a` | `#4caf50` | sourced |
| 90 | Ponchy Wipeout | Bumper Save | Brawny Motor Co. Spark GT (fictional), described as based on a Dodge Intrepid NASCAR. | stock | `#8fd0f0` `#ffffff` `#e5322b` | `#4a90d9` | sourced |
| 92 | Murray Clutchburn | Sputter Stop | Stodgey Suaver EX in Cars (Capitol Motors Mark II in Cars 3); Suaver EX is based on the 1987 Chevrolet Monte Carlo NASCAR per the model page. | stockCoupe | `#1fa8a0` `#f28c28` `#ffffff` | `#4a90d9` | sourced |
| 93 | Ernie Gearson | Spare Mint | Husker Morocco (fictional; 1986 Monte Carlo NASCAR basis). | stockCoupe | `#8fcbea` `#3db54a` `#ffffff` | `#6b4423` | sourced |
| 101 | Greg Candyman | Tach-O-Mint | Capitol Motors Verve XT (fictional). | stock | `#8b5a2b` `#ffffff` `#d9262c` | `#4caf50` | sourced |
| 117 | Ralph Carlow | Lil' Torquey Pistons | Brawny Motor Co. Spark GT (fictional; Dodge Intrepid / 2006 Charger NASCAR basis). | stock | `#1e5ac8` `#d9262c` `#f7d117` | `#2a9d8f` | sourced |
| 121 | Kevin Shiftright | Clutch Aid | Axxelo Fission (fictional; 2000 Monte Carlo NASCAR basis). Matches the brief's 'Clutch Aid = Axxelo Fission'. | stockCoupe | `#2058c8` `#ffffff` `#3db54a` | `#6b4423` | sourced |
| 123 | Todd Marcus | No Stall | Axxelo Fission (fictional; 2000 Monte Carlo NASCAR basis). | stockCoupe | `#d9262c` `#111111` `#ffffff` | `#8fa8c8` | sourced |

### Per-racer notes (livery, personality, role)

**#95 Lightning McQueen - Rust-eze** - Red body; orange and yellow lightning-bolt design on the doors with number 95 (orange or red) and many sponsor stickers; Rust-eze logo on hood, spoiler and rear fenders; yellow rear bumper reading 'Medicated Ointment'; red rims. Official tyre brand is Lightyear. Air flaps on the roof. *Hot-shot rookie who learns that friendship and sportsmanship matter more than winning; number 95 = 1995 (Toy Story year).* Tie-breaker: Starts 3rd of 3. Distracted early, rallied by Doc/Radiator Springs crew; Chick punctures his tyre (about ten laps to go per Charlie Checker page); Guido's roughly 4-second stop gets him ahead of the pace car and into the lead. On the final lap he stops just before the finish line, reverses and pushes The King across. Finishes 3rd officially; Tex Dinoco offers a Dinoco deal which he declines.

**#43 Strip "The King" Weathers - Dinoco** - Bright Dinoco blue; Dinoco sponsor logo (placement not confirmed); white number 43; giant tall blue spoiler on the trunk. Hex #1D9CED is a community-listed 'Dinoco blue' (another listing: #125FD7 on ColourLovers); a collector thread says no exact paint match exists and suggests light blue / Grabber Blue / French Blue. Trim colour is a guess. *Seven-time Piston Cup champion in his final season; dignified veteran; known as The King.* Tie-breaker: Starts 1st on the grid of 3 (pixarcars wiki). Hit by a PIT manoeuvre/sideswipe from Chick Hicks on the final lap, flips across the infield; McQueen pushes him over the finish line; he finishes 2nd officially. Dale Jr. wishes him good luck before the start.

**#86 Chick Hicks - Hostile Takeover Bank** - Green body (toy listing: 'lime green'), white number 86 on the doors, yellow rims, hundreds of sponsor stickers, large grille that reads as a mustache; Hostile Takeover Bank (htB) is the primary sponsor. Exact logo placement not confirmed. *Cocky, self-centred, aggressive; nickname 'The Runner-Up' because he keeps losing to The King. Number 86 may nod to Pixar's founding year 1986 or to slang 'to 86' meaning to destroy.* Tie-breaker: Starts 2nd on the 3-car grid. Punctures McQueen's tyre to bring out the pace car, then on the final lap PIT-manoeuvres/sideswipes The King. Wins officially (his first Piston Cup) and is booed and pelted by fans and media.

**#8 Dale Earnhardt Jr. - DEI** - Red, white and black; white number 8 on doors and roof. Wiki says the real car's Budweiser logo was replaced by the text 'Dale Earnhardt Jr.' to avoid an alcohol trademark in a G-rated film. *Real NASCAR driver cameo as himself. Wiki bio: started in the Piston Cup in 2000, Rookie of the Year 2000, Most Popular Driver four times 2000-2005.*

**#4 Rusty Cornfuel - Tow Cap** - Purple body with white; yellow number 4 on roof and doors; Tow Cap logo on hood and on trunk. (Sourced colour names; hex = my approximation. Trim = guess.) *Grew up on a farm in Mississippi (per wiki). Background Piston Cup veteran, no lines known.*

**#28 Aiken Axler - Nitroade** - Black livery with orange flame graphics on the sides encircled by white stripes; Nitroade logo on hood and rear sides; number 28 on the sides. *2003 Vitoline Rookie of the Year; later seasons 12th, 7th, 8th in points. Replaced by Phil Tankson before Cars 3.*

**#33 Chuck Armstrong - Mood Springs** - Dark blue livery; white Mood Springs logo on hood, rear fenders, trunk and rear; black stripes; white number 33 on doors and roof. *Determined and optimistic; extremely allergic to certain fuels so other racers were afraid to pass him.*

**#34 Dirkson D'Agostino - Trunk Fresh** - Black and light green; Trunk Fresh logo on hood, sides near the window bars, and rear; number 34 in light green, black and white on doors, roof and fake headlights/taillights. *Retired racer, competed for Trunk Fresh 2000-2016 per wiki.*

**#35 Kevin Racingtire - Shifty Drug** - Pinkish-red body with yellow on doors, hood and spoiler; Shifty Drug logo on hood; white number 35 on doors and roof. *Stock car racer; one of the first hit in Chick's Dinoco 400 wreck and finished 22nd (wiki).*

**#36 Eugene Carbureski - Tank Coat** - Mainly pink and white; Tank Coat logo in hot pink on hood and trunk; number 36 in hot pink on sides and roof. *Ex race-shop prepper who won a lunch pick-up race and was hired by Tank Coat owner Wells Runabout (wiki).*

**#39 Ryan Shields - View Zeen** - Turquoise body with a slightly lighter blue on the doors; number 39 in orange on doors and roof; View Zeen logo on hood and fenders. *Involved in Chick's Dinoco 400 wreck; replaced by Buck Bearingly before Cars 3.*

**#51 Ruby "Easy" Oaks - Easy Idle** - Light blue base with white roof and spoiler; number 51 in black with a light-blue outline; Easy Idle logo and slogan 'A Warm Start To A Cold Morning' on hood, trunk and bumper. *Wiki refers to the car as 'he'. Retired; Carl Clutchen succeeded.*

**#52 Claude Scruggs - Leak Less** - Yellow body with a black boot (trunk) and white doors, Leak Less sponsor decals. *Veteran, raced for Leak Less 1982-2012 per wiki. Mattel produced him in the very first 2006 'Desert Art' line.*

**#54 Johnny Blamer - Faux Wheel Drive** - Green and light blue with Faux Wheel Drive 'dirt' decals all over the body (brown, mud-like); number 54 in yellow on doors and roof. *Most collisions in Piston Cup history ('Magnet Face'), record DNFs; finished his first career race in the 2005 Beachside 500 (wiki).*

**#56 Brush Curber - Fiber Fuel** - Orange livery with red and white stripes on the sides; yellow hood carrying the Fiber Fuel logo; number 56 in yellow with a red outline on doors, roof and fake headlight/taillight. *Billed as the greatest racer never to win a Piston Cup (wiki). Ran in the upper positions in the Dinoco 400.*

**#58 Billy Oilchanger - Octane Gain** - Orange livery with yellow and black stripes on the sides; Octane Gain logo on hood and rear sides; white number 58 on doors, roof, fake headlight/taillight. *Background veteran; replaced by Bobby Swift (#19) before Cars 3.*

**#61 James Cleanair - Vitoline** - Pale green livery with white hood, trunk and spoiler; Vitoline logo on hood and rear sides; white number 61 on roof and sides. *Replaced by Brick Yardley in 2007 per wiki.*

**#63 Lee Revkins - Transberry Juice** - Purple livery with yellow spoiler; number 63 in yellow on sides and roof; blue Transberry Juice logo on the hood and a yellow variant on the rear sides. *Grew up on a farm; raced 1997-2013; replaced by Markus Krankzler.*

**#64 Winford Bradford Rutherford - RPM** - Yellow body with the RPM logo on the hood; number 64 plus Piston Cup sponsor decals on the doors; blue spoiler and blue rims. *Physics-minded strategist; raced 2000-2014, won at least one race every season; wiki lists him as 2008 champion by 1 point over McQueen (a post-film claim).*

**#68 Manny Flywheel - N2O Cola** - Purple with green lining; N2O Cola logo on hood and fenders; white number 68 on roof and doors. *Replaced by Parker Brakeston before Cars 3. Hit in the Dinoco 400 wreck (after Kevin Racingtire hit Davey Apex).*

**#70 Floyd Mulvihill - Gasprin** - Blue and yellow; Gasprin logo on hood; number 70 on the hood and doors. *Trained auto engineer turned racer; in the Piston Cup since 2004. Passed by McQueen (with Rusty Cornfuel) using a tilt manoeuvre in the Dinoco 400.*

**#73 Misti Motorkrass - Rev-N-Go** - Light blue livery with orange and black arrows; number 73 in yellow on doors and roof; Rev-N-Go on hood. *The only female racer in the Piston Cup. Collides with Johnny Blamer in the Dinoco 400 wreck.*

**#74 Slider Petrolski - Sidewall Shine** - Yellow and black; white number 74 on doors and roof; Sidewall Shine logo on hood and rear fenders. *Rams Floyd Mulvihill in the early Dinoco 400 wreck; finishes 23rd (last) per wiki.*

**#76 Crusty Rotor - Vinyl Toupee** - Pink body; number 76 on doors and roof; Vinyl Toupee logo on hood; a black toupee (vinyl top) sits on the roof. *Former vinyl-top salesman put out of business by the makers of Vinyl Toupee ('Vinyl Top in a Can'). Replaced by Rev Roadages.*

**#79 Haul Inngas - Retread** - Light purple with red lining; Retread logo on hood; white number 79 on doors and roof. *British; European racing champion who moved to the US in the early 90s; 2000 Piston Cup champion (wiki).*

**#80 Sage VanDerSpin - Gask-Its** - Red, yellow and blue; sponsor name and number outlined in white and filled in blue. *Youngest-ever winner of the Junior Piston Cup Pro Series; entered the Piston Cup in 2004. Finishes in the back of the pack after the Dinoco 400 wreck.*

**#82 Darren Leadfoot - Shiny Wax** - Lime-green base with yellow circular accents; white number 82 on doors, roof and fake headlights/taillights; Shiny Wax logo on hood and trunk. *Known for sudden last-turn accelerations (Mattel profile). Appears again in the Cars 3 LA race; replaced by Conrad Camber.*

**#84 Mac iCar - Apple** - White body; Apple logo on hood; number 84 in grey on doors and roof. Only 8 contingency sponsors (fewest, tied with one other racer). Number references the 1984 Macintosh. *Runs around 13th behind Dale Jr. and is caught in the Dinoco 400 wreck.*

**#84 Davey Apex - Re-Volting** - Red, white and dark grey/black (summaries disagree: 'red, white and gray', 'red, white and black', 'white, black and red'); number 84 in white (one source: red and white) on doors, roof and fake lights; Re-Volting logo on hood. *Among the first cars struck in Chick's Dinoco 400 wreck (hit by Kevin Racingtire, then Manny Flywheel). Number changed from 84 to 48 when T.G. Castlenut replaced him before Cars 3.*

**#90 Ponchy Wipeout - Bumper Save** - Light blue and white livery; red and white number 90 on doors and roof; orange spoiler. (Bumper Save logo placement not captured.) *Former stunt double; remembered for finishing the 2007 Florida 500 upside down; raced 1995-2016 per wiki.*

**#92 Murray Clutchburn - Sputter Stop** - Teal/orange paint job; Sputter Stop logo on hood; number 92 on roof and doors. *Member of the 1984 gold-winning Olympic relay team before racing; raced 1985-2016.*

**#93 Ernie Gearson - Spare Mint** - Light blue with a green stripe wrapped around the doors, hood and roof; Spare Mint logo on hood; white number 93 on doors and roof. *Nickname 'Giddyup' for his 300 hp engine; retired and replaced by Nick Shift before Cars 3.*

**#101 Greg Candyman - Tach-O-Mint** - Gingerbread brown and white with many candy designs in red, green and yellow; number 101 written as a red-and-white candy cane on doors and roof (the paint job was reportedly chosen by the owner's four-year-old niece). *Likes the sponsorship but not the paint job. Caught in the Dinoco 400 wreck with minor damage and continues racing.*

**#117 Ralph Carlow - Lil' Torquey Pistons** - Blue body with red and white on the doors; number 117 in yellow; red rims; Lil' Torquey Pistons logo on hood. *Little brother of Hollywood actor Jordon Carlow. Still racing at the Cars 3 Los Angeles 500; replaced by Spikey Fillups.*

**#121 Kevin Shiftright - Clutch Aid** - Blue with white stripes; Clutch Aid logo on the hood with a green outline; number 121 in white with a thin green outline on roof, doors and fake headlight. *Son of former racer Klint, grandson of Kraig (wiki).*

**#123 Todd Marcus - No Stall** - Red body with black spoiler and lining; No Stall logo on hood and fenders; white number 123 on doors and roof. *Born and raised in Dieselton, Alabama (wiki). Replaced by Jonas Carvers before Cars 3.*

## 3. How the analysis became game data
Each racer maps to (a) a **body archetype** (silhouette generator) and (b) **performance multipliers** relative to a baseline Piston Cup stock car. Multipliers are my interpretation of each character (light/agile rookie, aerodynamic veteran, heavy aggressive runner-up, ...) kept within a few percent so the field stays competitive; they are *game design*, not film data.

| Archetype | Used by | Notes |
|---|---|---|
| `mcqueen` | #95 | Hand-built hybrid of NASCAR stock car and curvy Le Mans racers (Lola T70, Ford GT40) with Corvette C6 / Dodge Viper cues; low, rounded |
| `superbird` | #43 | 1970 Plymouth Superbird: long nose cone, tall rear wing |
| `hicks` | #86 | 1980s Buick Regal/Grand National style: boxy coupe, big moustache grille |
| `stock` / `stockCoupe` | the other 33 | generic Piston Cup sedan / coupe stock cars (the wiki names fictional models; the exact real-world bases are mostly unconfirmed) |

| # | Driver | Power | Mass | Grip | Drag | Downforce | Brake | Agility | AI skill | AI aggression |
|---|---|---|---|---|---|---|---|---|---|---|
| 95 | Lightning McQueen | +0.0% | -4.5% | +3.0% | -3.0% | +2.0% | +2.0% | +10.0% | 0.93 | 0.55 |
| 43 | Strip "The King" Weathers | +4.0% | +4.0% | +0.0% | -7.0% | -7.0% | -1.0% | -5.0% | 0.92 | 0.25 |
| 86 | Chick Hicks | +3.0% | +2.0% | -1.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.88 | 0.97 |
| 8 | Dale Earnhardt Jr. | +2.0% | +0.0% | +1.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.84 | 0.50 |
| 4 | Rusty Cornfuel | -1.0% | +1.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.70 | 0.45 |
| 28 | Aiken Axler | +1.0% | +0.0% | -0.5% | +0.0% | +0.0% | +0.0% | +0.0% | 0.76 | 0.50 |
| 33 | Chuck Armstrong | -1.5% | +1.5% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.66 | 0.40 |
| 34 | Dirkson D'Agostino | +0.0% | +0.0% | +0.5% | +0.0% | +0.0% | +0.0% | +0.0% | 0.68 | 0.40 |
| 35 | Kevin Racingtire | -1.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.67 | 0.50 |
| 36 | Eugene Carbureski | +0.0% | +2.0% | +0.0% | +1.0% | +0.0% | +0.0% | +0.0% | 0.62 | 0.40 |
| 39 | Ryan Shields | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +2.0% | 0.70 | 0.50 |
| 51 | Ruby "Easy" Oaks | +0.0% | +0.0% | +1.0% | +0.0% | +0.0% | +1.0% | +0.0% | 0.69 | 0.30 |
| 52 | Claude Scruggs | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.72 | 0.45 |
| 54 | Johnny Blamer | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.65 | 0.55 |
| 56 | Brush Curber | +0.0% | +1.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.63 | 0.40 |
| 58 | Billy Oilchanger | +1.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.70 | 0.50 |
| 61 | James Cleanair | +0.0% | +0.0% | +0.0% | -1.0% | +0.0% | +0.0% | +0.0% | 0.71 | 0.40 |
| 63 | Lee Revkins | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +1.0% | 0.69 | 0.50 |
| 64 | Winford Bradford Rutherford | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.64 | 0.35 |
| 68 | Manny Flywheel | +1.0% | -1.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.70 | 0.55 |
| 70 | Floyd Mulvihill | +2.0% | +0.0% | +0.5% | +0.0% | +0.0% | +0.0% | +0.0% | 0.80 | 0.40 |
| 73 | Misti Motorkrass | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +2.0% | 0.72 | 0.55 |
| 74 | Slider Petrolski | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.66 | 0.45 |
| 76 | Crusty Rotor | -1.5% | +2.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.58 | 0.40 |
| 79 | Haul Inngas | -1.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.62 | 0.50 |
| 80 | Sage VanDerSpin | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +1.0% | 0.61 | 0.45 |
| 82 | Darren Leadfoot | +0.5% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.67 | 0.55 |
| 84 | Mac iCar | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.66 | 0.30 |
| 84 | Davey Apex | +1.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.74 | 0.50 |
| 90 | Ponchy Wipeout | +0.0% | +1.5% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.60 | 0.60 |
| 92 | Murray Clutchburn | -1.5% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.60 | 0.45 |
| 93 | Ernie Gearson | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +1.0% | 0.64 | 0.40 |
| 101 | Greg Candyman | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.65 | 0.45 |
| 117 | Ralph Carlow | +2.0% | +0.0% | +0.5% | +0.0% | +0.0% | +0.0% | +0.0% | 0.79 | 0.45 |
| 121 | Kevin Shiftright | -0.5% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.66 | 0.40 |
| 123 | Todd Marcus | +0.5% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | +0.0% | 0.68 | 0.50 |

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
| Layout | D-shaped oval, front stretch with a gentle outward bulge (~2.5 km radius), turn radius 300 m | "one straightaway bearing a slight curve" |
| Width | 24 m + 4.6 m flat apron | ACS: 75 ft + 15 ft apron |
| Banking | turns 14°, front 11°, back 3° | ACS |
| Pit road | along the front stretch, infield side, 36 stalls, pit wall, 55 mph limit | film: "pit row" in the infield |
| Infield | pit row, sponsor tents, caravan field, sandy trailer lot | sourced |
| Stands | continuous multi-tier concrete bowl, Coliseum-style arched facade at the start/finish, ~200k *car* fans | sourced + design |
| Pylon, blimp, scoreboard | IMS-style scoring pylon, Lightyear blimp, video boards | sourced (pylon, blimp), design (video boards) |
| Sky / sun / hills / skyline | bright Southern-California afternoon, hazy hills, LA skyline on the horizon | **design choice - not documented in any source I could reach** |

### Still unknown (film not viewed)
Exact track geometry and length; time of day, sky and sun angle; surroundings (mountains, skyline, palms, freeway); surface colour and line markings; grandstand colours, tiers and roof design; banner text; where exactly the tyre puncture and the crash happen; the exact lap numbers of the events; Dinoco blimp (not sourced); exact colour of every livery. If you can supply reference frames or screenshots I can match these precisely.

## 5. Sources (titles/URLs returned by search)
See `docs/research/track.md` (source list) and `docs/research/racers.json` (per-racer `sources`). Main ones: Pixar Cars wiki (pixarcars.fandom.com: Los Angeles Tie-Breaker Race, Los Angeles International Speedway, Dinoco 400, Piston Cup racer pages), Disney/Pixar Cars Wiki (dpcarswiki.com), Wikipedia (Cars (film), Auto Club Speedway, Los Angeles Memorial Coliseum), IMDb, Mattel/diecast listings.
