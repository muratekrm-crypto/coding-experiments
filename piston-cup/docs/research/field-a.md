# Field A: Piston Cup racers #1 to #63 in *Cars* (2006), excluding #43 The King

Research for the roster and livery painter (`src/data/roster.js`, `src/render/car/*`).
Scope: every car numbered 1 to 63 that races in the 2005-season finale of *Cars* (2006), plus the
cars in that number range that appear at Los Angeles International Speedway without racing.

## Method and source hygiene

- **Web access.** WebFetch was blocked for every collector, wiki and retail domain tried: tapatalk,
  miraheze, dpcarswiki, blogspot, imdb, archive.org, forbiddenfly and cars-boutique. All facts below
  come from WebSearch result summaries, which partly quote the canon Pixar Cars Wiki
  (pixarcars.fandom.com and pixar.fandom.com), Mattel/eBay/Walmart die-cast listings and the
  "Car Finder" bios on Disney's official Cars website. I also used my own memory of the film.
- **Fanon excluded.** Facts from these wikis were not used: piston-cup.fandom,
  racing-world, disneypixars-piston-cup-universe, pixarcarsfanon, theospcuniverse,
  neutral-characters and others. Two fanon entries showed up in searches and are rejected:
  "#20 Home Depot – Tony Gaswart" and "#24 DuPont – Jeff Gorvette". Jeff Gorvette is a *Cars 2* Corvette.
- **Model names.** Names such as "Brawny Motor Co. Spark GT" or "Crown Celesta" come from the
  official Car Finder game and the *Meet the Cars* book (Disney Book Group, 2006), as cited by the
  Pixar Cars Wiki. Treat them as **likely canon**. In the film every generic racer is a
  mid-2000s NASCAR-style stock car with sticker headlights and tail lights and Lightyear tyres.
- **Confidence levels.**
  - **confirmed**: several canon summaries agree, or I am sure of it from the film.
  - **likely**: one canon source or a strong memory.
  - **inferred**: a design decision made for the game.
  - Hex colours are always **inferred** approximations of the named colours.

## Key facts about the field

| Fact | Confidence |
|---|---|
| 36 cars race in each Piston Cup race in *Cars*. McQueen's line "one winner, forty-two losers" implies 43, but only 36 are modelled. | confirmed |
| The scoring pylon shows nine numbers that belong to no car: **2, 3, 5, 9, 27, 44**, 65, 100 and 113. "113" is the A113 easter egg. The game may show them on the pylon, but they have no canon car or livery. | likely (fan frame analysis on the Pixar Cars Wiki discussion board) |
| The LAIS tie-breaker grid starts 1. #43 King, 2. #86 Chick, 3. #95 McQueen, with the full field behind. Chick's hit on #64 Winford Bradford Rutherford causes a big crash of "everyone behind him except him, The King and McQueen". So the whole field races the finale. | likely (Pixar Cars Wiki, LAIS article) |
| Cars 3 changed some of these teams. Octane Gain became **#19 Bobby Swift** (purple; the concept art still used 58). Vitoline became **#24 Brick Yardley** (lime green). **#42 Cal Weathers** (Dinoco) is a Cars 3 character. None of these numbers is used in the 2006 film, so the game must use 58, 61 and no #42. | confirmed |
| Mattel die-cast naming: the 2006–2008 releases carry only the sponsor and number, e.g. "Tow Cap #4" or "Octane Gain #58". Later re-releases, from about 2013 and through the 2017+ "Dinoco 400" and Piston Cup series, add the driver name, e.g. "Rusty Cornfuel" or "Billy Oilchanger". | likely |

## Roster summary (15 racers in range, 14 generic plus Junior)

| # | Sponsor | Racer (canon name) | Primary | Secondary / accent | Number colour | Body (Car Finder / Meet the Cars) | In LAIS finale |
|---|---|---|---|---|---|---|---|
| 4 | Tow Cap (hitch protectors) | Rusty Cornfuel | purple `#5A2D91` | white `#F4F4F6`, yellow `#FFD21F` | yellow | Brawny Motor Co. Spark GT (Intrepid/Charger-style) | likely |
| 8 | Dale Earnhardt Inc. (DEI) | Dale Earnhardt Jr. ("Junior") | red `#C8102E` | white `#FFFFFF`, black `#111111` | white | Axxelo Fission (2000 Monte Carlo-style) | likely |
| 28 | Nitroade (energy drink) | Aiken Axler | black `#111214` | orange `#FF6A13`, white `#FFFFFF` | white/orange | Lux Motors Co. Piston Cup V8 | likely |
| 33 | Mood Springs | Chuck Armstrong | dark blue `#1E2F6E` | white `#FFFFFF`, black `#0E0E10` | white | Axxelo Fission | likely |
| 34 | Trunk Fresh (trunk deodorant) | Dirkson D'Agostino | black `#121212` | light green `#9BE34B`, white | light green, black and white outline | Capitol Motors Verve XT | likely |
| 35 | Shifty Drug | Kevin Racingtire | pinkish red `#E0406A` | yellow `#FFD21F` | white | Capitol Motors Verve XT | likely |
| 36 | Tank Coat ("soothes upset tanks") | Eugene Carbureski | pink `#F49AC1` | white `#FFFFFF`, hot pink `#E4237C` | hot pink | Husker Morocco (1986 Monte Carlo-style) | likely |
| 39 | View Zeen (corrective windshields) | Ryan Shields | turquoise `#11A3B4` | light blue `#7FD6E8`, orange `#FF7A1A` | orange | Crown Celesta (Taurus/Monte Carlo/Grand Prix-style) | likely |
| 51 | Easy Idle | Ruby "Easy" Oaks | light blue `#8CC8EE` | white `#FFFFFF`, black | black, light-blue outline | Crown Celesta | likely |
| 52 | Leak Less (adult drip pans) | Claude Scruggs | yellow `#FFD400` | black `#111111`, white `#FFFFFF` | white fading to yellow | Husker Morocco (mid-80s, "mustache" grille) | likely |
| 54 | Faux Wheel Drive | Johnny Blamer | green `#2E9B3F` | light blue `#8FD0F0`, mud brown `#7A5230` | yellow | Capitol Motors Verve XT | likely |
| 56 | Fiber Fuel | Brush Curber | orange `#F47A20` | red `#D7262E`, white, yellow `#FFD23F` | yellow, red outline | Sherpa Motors Iota GT | likely |
| 58 | Octane Gain | Billy Oilchanger | orange `#F26B1D` | yellow `#FFD21F`, black `#111111` | white | Sherpa Motors Iota GT | likely |
| 61 | Vitoline | James Cleanair | light green `#8DC63F` | white `#FFFFFF` | white | Husker Morocco | likely |
| 63 | Transberry Juice | Lee Revkins | purple `#6A2C91` | yellow `#FFD400`, blue logo `#2A6FD6` | yellow | Axxelo Fission (mid-90s Monte Carlo-style) | likely |

Two more cars in the number range appear at the finale but do **not** race:

| # | Car | Role at LAIS | Look |
|---|---|---|---|
| 51 | **Doc Hudson**, "Fabulous Hudson Hornet" (1951 Hudson Hornet) | McQueen's crew chief, wearing his old racing livery | dark navy blue, chrome bumper and grille, yellow "51", "Fabulous Hudson Hornet" in white and yellow on the doors |
| 11 | **Mario Andretti** (1967 Ford Fairlane, his 1967 Daytona 500 winner) | guest at the gate, greets Fred | blue and tan, grey front bumper and grille, red rims, white "11" on the doors |

Both are good unlockable bonus cars, but they are not part of the race field. Doc is probably
covered in the hero-cars research.

### Suggested `bodyStyle` keys (inferred)

The body styles are meant to read as generations, not exact replicas.

- `generic-gen4-a`: Intrepid/Charger nose. Use for the Spark GT (#4).
- `generic-gen4-b`: 2000–05 Monte Carlo. Use for the Fission and Lux V8 (#8, #28, #33, #63).
- `generic-gen4-c`: Grand Prix-ish. Use for the Verve XT (#34, #35, #54).
- `generic-gen4-d`: Taurus-ish. Use for the Celesta (#39, #51).
- `generic-gen4-e`: Use for the Iota GT (#56, #58).
- `generic-80s`: 1986 Monte Carlo SS aero coupe, a close cousin of `chick-buick`. Use for the Husker Morocco (#36, #52, #61).
  - #52 Leak Less definitely uses the older body with the Chick-style black "mustache" grille.
  - For #36 and #61 the older body is likely, based on the wiki model names.

---

## Per-racer details

Common to every generic racer (confirmed):

- No real headlights. Headlights and tail lights are **sticker decals**, and several carry the race number.
- Windshield eyes.
- Lightyear racing tyres.
- A rear spoiler painted in a team colour.
- Painted hubcaps or rims.
- The number appears on both doors and on the roof (roof number readable from the blimp camera).
- Sponsor logo on the hood, and usually also on the rear quarter panels ("back sides") and the trunk lid.

**Number font (inferred):** use a bold, slightly condensed and slightly italic racing numeral with a
1–3 px contrasting outline. This matches the mid-2000s NASCAR door-number style that Pixar copies.
Use a different number style per car only where noted below.

### #4 Tow Cap: Rusty Cornfuel

- **Colours:**
  - Purple and white body.
  - Yellow number "4" on the roof and both doors.
  - Yellow spoiler.
  - Purple hubcaps.
  - Hazel eyes.

  Confirmed: purple, white and yellow, spoiler and hubcap colours.
- **Layout:**
  - Tow Cap logo on the hood and the trunk lid (confirmed).
  - Inferred:
    - Purple on the hood, roof and upper sides.
    - White on the lower sides, rocker panels and front valance.
    - A white or yellow logo on purple.
    - Yellow "4" with a thin dark-purple outline.
    - Sticker headlights.
- **Body:** Brawny Motor Co. Spark GT, which the wiki describes as based on the Dodge Intrepid / 2006 Charger NASCAR cars (likely).
- **Car Finder bio:**
  - Grew up on a farm in Mississippi.
  - Ran a local racing circuit with his friends.
  - Tow Cap Hitch Protectors fronted his team.
- **Hauler:** all purple, with "4" on the doors and the Tow Cap logo on the cap.
- **Film:** in the 36-car field. He is placed around 17th–18th on the Dinoco 400 restart grid.
- **Cars 3:** retired, replaced by Jack DePost.
- **Mattel:**
  - "Tow Cap #4" (early releases).
  - "Rusty Cornfuel" (later releases, including the RLC Motor Speedway of the South set and the 2017+ Dinoco 400 series).
- **Confidence:** colours confirmed, panel split inferred.

### #8 Dale Earnhardt Inc.: Dale Earnhardt Jr. ("Junior")

- **Colours:**
  - Red body (Budweiser-style red), white "8" on the doors and roof (confirmed).
  - DEI logos replace the Budweiser branding to keep alcohol out of a G-rated film (likely).
  - Pale-blue eyes (likely).
- **Layout (inferred, from the real 2005–06 #8 Monte Carlo SS):**
  - Gloss red all over.
  - Large white "8" with a black drop shadow and outline on the doors and roof.
  - DEI logo on the hood and rear quarters.
  - Black lower valance and splitter.
  - Red spoiler.
- **Body:** Axxelo Fission, based on the 2000 Chevrolet Monte Carlo NASCAR car (likely).
- **Voice:** Dale Earnhardt Jr. (confirmed).
- **Film (confirmed):**
  - Dinoco 400: caught in Chick's crash, collides with #123 Todd Marcus and hits the wall.
  - RSN interview: "I just hope Lightning's OK…".
  - At LAIS he wishes The King good luck before the start.
- **In the finale:** likely, since he is with the field on the grid.
- **Mattel:** "Dale Earnhardt Jr." #8 (2006). A "determined face" variant also exists.
- **Game note:** this is a real person's likeness. Use generic "DEI-style" branding, or show the
  car only as "#8 Junior" without real trademarks (inferred, for legal safety).

### #28 Nitroade: Aiken Axler (also "Alan 'Aiken' Axler")

- **Colours (confirmed):**
  - Black body.
  - Orange flame graphics on the sides, each wrapped in white outline stripes.
  - Orange spoiler.
  - Black rims.
  - Blue eyes.
- **Layout:**
  - Nitroade logo on the hood and rear quarters (confirmed).
  - "28" on the sides and roof (confirmed).
  - Headlight stickers, one of them showing "28" (confirmed).
  - Inferred:
    - The logo is orange and white, with the dot of the "i" a flaming circle and the "O" drawn as a burning tyre.
    - The number is white with an orange outline.
- **Body:** Lux Motors Co. Piston Cup V8, which the wiki describes as based on the 2000 Monte Carlo NASCAR car (likely).
- **Spec per the wiki:** 605 hp, 190 mph top speed (likely, wiki stat).
- **Bio:** won 2003 Vitoline Rookie of the Year.
- **Hauler:** Eric Roadales, all black.
- **Mattel:** "Nitroade #28", later "Aiken Axler".

### #33 Mood Springs: Chuck Armstrong

- **Colours (likely):**
  - Dark blue body.
  - White Mood Springs logo on the hood, rear fenders, trunk and rear bumper.
  - Black stripes.
  - White "33" on the doors and roof.
  - Dark blue spoiler and hubcaps.
  - Eyes are green or blue; sources disagree.
- **Layout (inferred):** the black stripes run along the beltline and rockers. "33" reads as a coiled
  spring, the team's visual gag.
- **Body:** Axxelo Fission (likely).
- **Car Finder bio:** allergic to certain fuels, which drives the "alternative energy" angle of his sponsorship.
- **Later Mood Springs #33 racers:**
  - Dud Throttleman: blue, purple and grey; the Cars 3-era veteran.
  - Ed Truncan: next-gen.
  - Do **not** use their liveries.
- **Mattel:** "Mood Springs #33", later "Chuck Armstrong".

### #34 Trunk Fresh: Dirkson D'Agostino

- **Colours (confirmed):**
  - Black and light (lime) green.
  - Black spoiler.
  - Light green hubcaps.
- **Layout (confirmed):**
  - Trunk Fresh logo on the hood, on the sides near the window bars, and on the back.
  - "34" in light green with black and white outlines on the doors and roof, and on the sticker head and tail lights.
- **Slogans:** "Smell Ya Later!" and "Gives musty trunks that new Cars smell!"
- **Body:** Capitol Motors Verve XT (likely).
- **Cars 3:** a retexture with darker and lighter greens and a 3D-style "34". Do **not** use it.
- **Car Finder bio:** a former race-shop graphics-department worker who was fired for reckless driving, then rehired as a pro racer.
- **Mattel:** "Trunk Fresh #34", later "Dirkson D'Agostino".

### #35 Shifty Drug: Kevin Racingtire

- **Colours (confirmed):**
  - Pinkish-red body.
  - Yellow doors, hood and spoiler.
  - White "35" on the doors and roof.
  - White hubcaps.
  - Shifty Drug logo on the hood.
  - Blue eyes.
- **Layout (inferred):**
  - Pink-red roof, quarters and nose.
  - Yellow hood panel and door panels.
  - The white door number sits on the yellow door panel with a pink-red outline for contrast.
- **Die-cast colour note (confirmed):** early die-casts were dark red. Mattel corrected them to pink
  and yellow in 2015, so the **film colour is pink-red, not dark red**.
- **Body:** Capitol Motors Verve XT (likely).
- **Car Finder bio:** has little talent; his father-in-law owns Shifty Drug, the pharmaceutical company that sponsors him.
- **Mattel:** "Shifty Drug #35", later "Kevin Racingtire".

### #36 Tank Coat: Eugene Carbureski

- **Colours (confirmed):**
  - Mainly pink and white, a Pepto-Bismol homage.
  - Tank Coat logo in hot pink on the hood and trunk.
  - Hot pink "36" on the sides and roof.
- **Layout (inferred):**
  - Pastel pink upper body, white lower body or white side panels.
  - Hot-pink accents.
  - Pink spoiler.
  - White hubcaps.
- **Slogan:** "Soothes upset tanks".
- **Body:** Husker Morocco, the 1986 Monte Carlo SS-style older body (likely).
- **Car Finder bio:** a race-shop preparer who beat a pro in a lunchtime pickup race. Wells Runabout owns Team Tank Coat.
- **Eyes:** unknown. Brown is suggested (inferred, matching his hauler).
- **Mattel:** "Tank Coat #36", later "Eugene Carbureski".

### #39 View Zeen: Ryan Shields

- **Colours (confirmed):**
  - Turquoise body.
  - Slightly lighter blue on the doors and front.
  - Orange "39" on the doors and roof.
  - View Zeen ("View Zeen Corrective Windshields") logo on the hood and rear fenders.
  - Teal spoiler.
  - Turquoise hubcaps.
  - Dark blue eyes.
- **Body:** Crown Celesta, a Taurus/Monte Carlo/Grand Prix NASCAR blend (likely).
- **Car Finder bio:** he is also a customer of the windshield coating, which cuts night glare.
- **Film:** around 16th on the Dinoco 400 restart grid (likely).
- **Cars 3:** replaced by Buck Bearingly.
- **Mattel:** "View Zeen #39", later "Ryan Shields".

### #51 Easy Idle: Ruby "Easy" Oaks

- **Colours (confirmed):**
  - Light blue base.
  - White roof and spoiler, plus some white on the sides.
  - Black "51" with a light-blue outline on the doors and roof, on the right headlight sticker and on the left taillight sticker.
  - Eyes greenish-silver or hazel.
- **Layout (confirmed):**
  - Easy Idle logo with the slogan "A Warm Start To A Cold Morning" on the hood, rear quarters and trunk.
  - Three light-blue bars on the rear window.
- **Body:** Crown Celesta (likely).
- **Bio:** laid-back personality, hence the nickname.
- **Mattel:** first released in May 2008 in the Motor Speedway of the South box set; later "Ruby 'Easy' Oaks".

### #52 Leak Less: Claude Scruggs

- **Colours (confirmed):**
  - Yellow body.
  - Black hood stripe and black trunk ("boot").
  - White doors.
  - Black spoiler.
  - Yellow hubcaps.
  - Light green eyes.
- **Layout (confirmed):**
  - Leak Less logo inside the black hood stripe and on the rear fenders.
  - "52" on the doors and roof, fading from white to yellow.
  - Black "mustache" grille like Chick Hicks.
- **Body:** Husker Morocco, an older mid-80s body (1986 Monte Carlo / Grand National look) (likely).
  Use the `generic-80s` or `chick-buick`-derived shell.
- **Car Finder bio:** has raced as the yellow, black and white #52 for more than two decades. Sponsor is Leakless Adult Drip Pans, a parody of adult diapers. Slogan "Watch your wheels!".
- **Film:** an old drip-pan sight gag (likely).
- **Mattel:** "Leak Less #52", later "Claude Scruggs".

### #54 Faux Wheel Drive (FWD): Johnny Blamer

- **Colours (confirmed):**
  - Green and light blue body.
  - Faux Wheel Drive decals like brown mud splatter all over the body (the "fake off-road" joke).
  - Yellow "54" on the doors and roof.
  - White spoiler.
  - Black hubcaps.
  - Brown eyes.
- **Layout (inferred):** green lower body, light-blue upper body and roof, and a mud-splatter decal layer along the rockers and wheel arches.
- **Body:** Capitol Motors Verve XT (likely).
- **Car Finder bio:** "Magnet Face". He has been in more collisions than anyone in Piston Cup history, with 545 starts and zero finishes. This suits a high-crash-risk AI personality.
- **Film:** Dinoco 400. He tries to pass #92 Murray Clutchburn, then collides with Murray and Misti Motorkrass in Chick's crash, takes minor damage and keeps racing.
- **Later #54 racers:** Tommy Highbanks, then Herb Curbler. Do not use their liveries.
- **Mattel:** "Faux Wheel Drive #54", later "Johnny Blamer".

### #56 Fiber Fuel: Brush Curber

- **Colours (confirmed):**
  - Orange body.
  - Red and white stripes on the sides.
  - Yellow hood carrying the Fiber Fuel logo.
  - Wheat-stalk graphics, representing fibre.
  - Orange spoiler.
  - Black hubcaps.
  - Blue eyes.
- **Number (confirmed):** "56" in yellow with a red outline on the doors and roof, the right headlight sticker and the left taillight sticker.
- **Body:** Sherpa Motors Iota GT (likely).
- **Car Finder bio:** a consistent veteran with 14 children. After a mid-season string of malfunctions, a Fiber Fuel diet overhaul brought him back.
- **Mattel:** "Fiber Fuel #56", later "Brush Curber".

### #58 Octane Gain: Billy Oilchanger

- **Colours (likely):**
  - Orange livery with yellow and black stripes on the sides.
  - White "58" on the doors and roof, the right headlight sticker and the left taillight sticker.
  - Octane Gain logo on the hood and rear. The logo resembles Prestone's.
- **Eyes:** blue or silver-purple; sources conflict.
- **Body:** Sherpa Motors Iota GT (likely).
- **Car Finder bio:** wants to be a colour commentator, and practises by calling races aloud while he drives them. This is a good audio and personality gag.
- **Cars 3:** the team became **purple #19 Bobby Swift**. Do **not** use that livery.
- **Mattel:** "Octane Gain #58", later "Billy Oilchanger".

### #61 Vitoline: James Cleanair

- **Colours (likely):**
  - Light green body.
  - White hood, trunk and spoiler.
  - White "61" on the roof and sides.
  - Black hubcaps.
  - Light brown eyes.
- **Logo:** Vitoline logo, in Valvoline/Havoline style, on the hood and rear quarters. Slogan: "Feel full of vim and vigor… with Vitoline! For older, active Cars."
- **Body:** Husker Morocco, the older body, which fits his 20-year veteran status (likely).
- **Car Finder bio:** a senior racer with twenty years of experience.
- **Cars 3:** replaced by **#24 Brick Yardley**, lime green. Do **not** use 24 in this game.
- **Mattel:** "Vitoline #61", later "James Cleanair".

### #63 Transberry Juice: Lee Revkins

- **Colours (confirmed):**
  - Purple livery with a purple wave graphic in a lighter shade (inferred).
  - Yellow spoiler.
  - Yellow "63" on the sides and roof.
  - Blue Transberry Juice logo on the hood; yellow version on the rear quarters.
  - Black hubcaps with a purple outer lip in the film. The die-cast has all-black hubcaps.
  - Green eyes.
- **Slogan:** "Let Loose the Juice!"
- **Body:** Axxelo Fission, which the wiki ties to the 1995 Monte Carlo NASCAR car (likely).
- **Film:** in one race he is knocked off the track by Chick Hicks while leading (likely).
- **Cars 3:** replaced by Markus Krankzler.
- **Mattel:** "Transberry Juice #63", later "Lee Revkins".

---

## Gaps and open items

- **Exact panel splits are inferred** for #4, #8, #33, #36, #54 and #63. The canon text gives colours and
  logo positions, but not where each panel colour starts and stops. Check against screenshots if
  any become available.
- **No canon racer** uses #1–3, #5–7, #9–27 (except the non-racing #11 Andretti), #29–32,
  #37–38, #40–42, #44–50, #53, #55, #57, #59–60 or #62 in the 2006 film.
  - Of these, 2, 3, 5, 9, 27 and 44 appear on the scoring pylon only.
  - Do not invent cars to fill them unless the game wants a 43-car "fan" mode, and if so label them as non-canon.
- **#43 The King** is outside this file's scope.
- **The 64+ field** is covered elsewhere: #64 RPM Winford Bradford Rutherford, #68 N2O Cola Manny Flywheel, #70 Gasprin Floyd Mulvihill, #73, #74, #76, #79, #80, #82, #84, #86, #90, #92, #93, #95, #117, #121 and #123.

## Sources (from search-result summaries; direct fetch blocked)

- Pixar Cars Wiki (canon), one article per racer:
  - pixarcars.fandom.com/wiki/Rusty_Cornfuel
  - /Aiken_Axler
  - /Chuck_Armstrong
  - /Dirkson_D%27Agostino
  - /Kevin_Racingtire
  - /Eugene_Carbureski
  - /Ryan_Shields
  - /Ruby_%22Easy%22_Oaks
  - /Claude_Scruggs
  - /Johnny_Blamer
  - /Brush_Curber
  - /Billy_Oilchanger
  - /James_Cleanair
  - /Lee_Revkins
  - /Dale_Earnhardt_Jr.
  - /Los_Angeles_International_Speedway
  - /Los_Angeles_Tie-Breaker_Race
  - /Dinoco_400
  - /Husker
  - /Meet_the_Cars
- Other Pixar Cars Wiki pages:
  - pixar.fandom.com/wiki/Junior
  - pixar.fandom.com/wiki/Cars_Die-Cast_Line
  - pixarcars.fandom.com/f/p/4400000000000304274 (scoring-pylon "missing racers" analysis)
- Mattel listings on eBay and Walmart, for die-cast names and colours. Examples:
  - ebay.com/p/22033814896 (Kevin Racingtire)
  - walmart.com/ip/48583291 (Chuck Armstrong)
  - walmart.com/ip/48583292 (Eugene Carbureski)
- Tapatalk "Disney Pixar Cars – The Toys" forum threads: Piston Cup Racer List, Shifty Drug correct colour. Seen in search results only; not fetched.
- My own memory of *Cars* (2006): the 36-car field, the LAIS finale with the full field, Doc in his Hornet livery, the Mario Andretti cameo.
