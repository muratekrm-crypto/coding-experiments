# WW2 Chronicle — Film Brief Format

Every month has a short animated film (≈ 50–90 seconds) rendered in the browser by our own
"gothic noir" engine: dark, high-contrast, ink-heavy compositions, rim-lit silhouettes, volumetric
light, rain/snow/smoke, film grain — the look of the 2026 *Batman: Knightfall* animated films
(Kelley Jones-style gothic lighting) applied to real history. Characters speak through
**subtitles**, which appear in English or Turkish depending on the site language; there are no
voices. Each scene has **sound** (`assets/film/sound.js`): an atmosphere synthesised from its kit
and params (rain, wind, sea, engines, guns, radio static, crowds, a clock, typewriters...) and a
slow minor-key score, with a drum pulse under the fighting. No sound files are used.

The engine draws scenes from a fixed set of **kits** (below). A film brief is a list of scenes;
each scene uses one kit with parameters, shows a place/date caption, and carries subtitle lines.

## File: `ww2-chronicle/data/films/YYYY-MM.json`

```json
{
  "id": "1939-09",
  "title":   { "en": "The First Shots", "tr": "İlk Kurşunlar" },
  "logline": { "en": "One sentence describing the film.", "tr": "Filmi anlatan tek cümle." },
  "scenes": [
    {
      "kit": "map",
      "params": { "region": "europe",
        "markers": [ { "name": { "en": "Danzig", "tr": "Danzig" }, "lon": 18.65, "lat": 54.35, "kind": "battle" } ],
        "arrows":  [ { "from": [13.4, 52.5], "to": [21.0, 52.2], "side": "axis" } ] },
      "caption": { "en": "1 SEPTEMBER 1939", "tr": "1 EYLÜL 1939" },
      "characters": [],
      "action": "German arrows stab into Poland from three sides; Soviet arrow follows on the 17th.",
      "lines": [
        { "speaker": "narrator", "type": "narration",
          "en": "At dawn on 1 September, Germany invades Poland from the west, north and south.",
          "tr": "1 Eylül şafağında Almanya, Polonya'yı batıdan, kuzeyden ve güneyden işgal eder." }
      ]
    },
    {
      "kit": "radio",
      "params": { "place": "home", "listeners": "family", "nation": "uk", "time": "day", "weather": "clear" },
      "caption": { "en": "LONDON · 3 SEPTEMBER 1939 · 11:15", "tr": "LONDRA · 3 EYLÜL 1939 · 11.15" },
      "characters": ["chamberlain"],
      "action": "A family sits motionless around the wireless while morning sun falls through the net curtains.",
      "lines": [
        { "speaker": "chamberlain", "type": "quote", "sourceIds": ["g01-004"],
          "en": "…I have to tell you now that no such undertaking has been received,",
          "tr": "…Şimdi size böyle bir taahhüdün alınmadığını bildirmek zorundayım," },
        { "speaker": "chamberlain", "type": "quote", "sourceIds": ["g01-004"],
          "en": "and that consequently this country is at war with Germany.",
          "tr": "ve bunun sonucu olarak bu ülke Almanya ile savaş halindedir." }
      ]
    }
  ],
  "sourceIds": ["g01-004"]
}
```

### Rules
- **4–7 scenes** per film. The engine adds the opening title card and closing card itself.
  Usually start with a `map` scene; then show the month's most important moments in order.
- Vary the kits. Show agreements, conferences, speeches and decisions as scenes with people;
  show campaigns with battle / air / naval / map scenes.
- `lines[].type`:
  - `quote` — verbatim documented words (speech, broadcast, recording, official statement).
  - `reported` — words reported by a reliable witness/memoir/record (e.g. interpreter Paul Schmidt).
  - `document` — text of a document/telegram/order shown as on-screen text.
  - `narration` — short neutral narrator caption (speaker `"narrator"`).
- Every `quote`/`reported`/`document` line must have `sourceIds` pointing to your source log.
- **Subtitle length:** max ~110 characters per line. Split long quotes into several consecutive
  lines with the same speaker. Use "…" to mark omissions. 2–10 lines per scene; the whole film
  should have roughly 10–22 lines. At least 3 lines of genuine historical dialogue per film where
  the month allows it; the rest narration.
- Turkish subtitles must be natural and faithful.
- Keep it humane: for the Holocaust and atrocities use the `memorial` kit (symbolic, no gore) and
  sober narration with facts.
- `characters`: ids from the list below. If you need someone else, add them to
  `"newCharacters": [{ "id": "snake_case", "name": {"en": "…", "tr": "…"}, "look": "hair, face,
  build, clothes, headwear, accessories" }]` at film level.

## Kits and parameters

| kit | purpose | params |
|---|---|---|
| `map` | animated dark map with pulsing markers and advancing arrows | `region`: europe · west-europe · east-europe · mediterranean · north-africa · middle-east · atlantic · pacific · southeast-asia · china · world. `markers`: [{name{en,tr}, lon, lat, kind: battle·city·conference·bombing·landing·surrender·massacre·siege·sinking}]. `arrows`: [{from[lon,lat], to[lon,lat], side: axis·allies·soviet·japan·neutral}] |
| `conference` | people meeting in a room | `room`: chancellery · kremlin · office · palace · hall · tent · train-car · ship-deck · villa · bunker · parliament. `action`: discussion · signing · toast · handshake · argument · reading · photograph. `time`: day · night |
| `signing` | close-up of hands signing a document | `document`{en,tr} (title shown on the paper), `signers`: [character ids] |
| `speech` | speaker at microphones/podium | `venue`: reichstag · commons · rally · balcony · studio · square · congress · parade · senate · palace. `crowd`: true/false |
| `radio` | wireless set and listeners | `place`: home · pub · barracks · street · office · ship. `listeners`: family · soldiers · crowd · officials. `nation`: uk · us · de · fr · su · jp · tr · it · pl · generic. `time`, `weather` |
| `portrait` | dramatic close-up of one person | `light`: lamp · window · fire · moon · under · spot. `background`: office · dark · window-rain · flag · map · bunker · field |
| `telegram` | text being typed/written | `medium`: teletype · telegraph · typewriter · letter · diary · leaflet. `text`{en,tr} (≤ 160 chars) |
| `warroom` | commanders over maps | `type`: map-table · plotting-room · command-tent · bunker · ship-bridge. `region` (as map) |
| `battle` | land combat | `terrain`: plains · forest · snow · desert · city-ruins · bocage · mountains · jungle · steppe · river · beach-head. `units`: [tanks · infantry · artillery · cavalry · trucks · horses · rockets]. `side`: axis · allies · soviet · japan · mixed. `time`: dawn · day · dusk · night. `weather`: clear · rain · snow · fog · dust · smoke |
| `air` | aerial war | `type`: dogfight · bomber-stream · dive-bombing · night-raid · paratroopers · kamikaze · carrier-strike · airlift. `aircraft`: [spitfire · hurricane · bf109 · stuka · he111 · ju52 · ju88 · lancaster · b17 · b24 · b29 · p51 · p47 · zero · val · kate · il2 · yak · wildcat · hellcat · dauntless · me262 · v1 · v2]. `below`: city · sea · countryside · clouds · jungle · desert · snow |
| `city` | a city at war | `city`: warsaw · rotterdam · london · coventry · paris · berlin · hamburg · dresden · moscow · leningrad · stalingrad · kiev · rome · athens · belgrade · budapest · prague · vienna · amsterdam · oslo · tokyo · hiroshima · nagasaki · nanjing · chongqing · shanghai · singapore · manila · pearl-harbor · istanbul · ankara · cairo · generic. `state`: burning · bombing · ruins · siege · occupied · liberated · dawn · night-calm. `time` |
| `naval` | war at sea | `type`: convoy · u-boat · surface-battle · carrier-battle · landing-fleet · evacuation · sinking · periscope · harbor-attack. `time`, `weather`: clear · storm · fog · night |
| `landing` | amphibious assault | `beach`: normandy · sicily · salerno · anzio · dieppe · atoll · volcanic · jungle-coast · north-africa. `time`: dawn · day |
| `street` | people in the streets | `mood`: celebration · parade · occupation · refugees · queue · resistance · ghetto · deportation · liberation · mourning · riot. `city` (as above) |
| `memorial` | symbolic remembrance (Holocaust, massacres, famine) | `motif`: rails · wire · candles · gate · names · empty-street · snowfield |
| `atomic` | atomic test/bombing — restrained, no gore | `type`: test · bombing. `city`: trinity · hiroshima · nagasaki |
| `factory` | war production | `type`: aircraft · tanks · ships · munitions. `nation` |
| `train` | trains | `type`: armistice-carriage · troop-train · deportation · armoured · presidential. `time`, `weather` |
| `flag` | flag ceremony | `type`: raising · lowering · parade. `flag`: us · su · uk · fr · tr · jp · un · pl · cn · generic. `place`: summit · rooftop · ship · square |
| `enigma` | codebreaking & intelligence | `type`: enigma · bombe · radar · cipher-office |

## Character ids (use these exact ids)

Leaders & politicians: `hitler`, `churchill`, `stalin`, `roosevelt`, `truman`, `mussolini`,
`chamberlain`, `daladier`, `reynaud`, `petain`, `de_gaulle`, `laval`, `molotov`, `ribbentrop`,
`goering`, `goebbels`, `himmler`, `heydrich`, `hess`, `bormann`, `speer`, `george6`, `attlee`,
`eden`, `halifax`, `hopkins`, `hull`, `byrnes`, `hirohito`, `tojo`, `konoe`, `matsuoka`,
`suzuki`, `togo`, `chiang`, `mao`, `inonu`, `saracoglu`, `menemencioglu`, `cakmak`, `papen`,
`tito`, `badoglio`, `victor_emmanuel`, `horthy`, `antonescu`, `franco`, `mannerheim`, `quisling`,
`beck`, `sikorski`, `benes`, `hacha`, `haakon7`, `wilhelmina`, `leopold3`, `darlan`, `giraud`,
`kalinin`, `beria`, `zhou_enlai`.

Commanders: `rommel`, `guderian`, `manstein`, `paulus`, `keitel`, `jodl`, `doenitz`, `raeder`,
`model`, `rundstedt`, `kesselring`, `zhukov`, `konev`, `rokossovsky`, `chuikov`, `vasilevsky`,
`timoshenko`, `eisenhower`, `montgomery`, `patton`, `bradley`, `marshall`, `macarthur`, `nimitz`,
`halsey`, `spruance`, `yamamoto`, `nagumo`, `yamashita`, `kurita`, `percival`, `wavell`,
`auchinleck`, `alexander`, `slim`, `wainwright`, `stilwell`, `mcauliffe`, `dowding`, `harris`,
`gort`, `ramsay`, `stauffenberg`, `clark`, `leclerc`, `anders`.

Others: `oppenheimer`, `groves`, `einstein`, `schmidt_interpreter` (Paul Schmidt), `stenographer`.

Generic figures: `soldier_de`, `soldier_uk`, `soldier_us`, `soldier_su`, `soldier_jp`,
`soldier_pl`, `soldier_fr`, `soldier_it`, `soldier_tr`, `sailor`, `pilot`, `officer`, `civilian_man`,
`civilian_woman`, `worker`, `journalist`, `crowd`, `narrator` (no body; captions only).
