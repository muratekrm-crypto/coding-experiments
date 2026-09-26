# The Cinema — Style Bible (v2)

The month films are rendered by `js/cinema.js`. This document records the twenty
WWII-related animated works that were analysed to define the look, and the
concrete techniques each one contributed. Nothing here is decorative theory:
every numbered finding maps to code in the engine.

## The twenty references

| # | Work | What it taught the engine |
|---|------|---------------------------|
| 1 | *Why We Fight* series, Capra/Disney map units (1942–45) | Conquest reads as **black ink flooding the map**; thick tapered arrows; the "slave world in shadow" |
| 2 | Disney, *Victory Through Air Power* (1943) | Symbolic map imagery (the octopus); aviation staged as spectacle with god-rays |
| 3 | Disney, *Education for Death* (1943) | **Red/black expressionism**, vast wall shadows, towering silhouettes, extreme angles |
| 4 | Disney, *Der Fuehrer's Face* (1943) | Period title-card language; caricature deliberately **not** adopted (tone) |
| 5 | Fleischer, *Superman* shorts (1941–43) | **Art-deco skylines, noir rim light, character shading**, cinematic dark backgrounds |
| 6 | Warner, *Private Snafu* series (1943–45) | B/W wartime economy; staging clarity at small budgets; animation on twos |
| 7 | Halas & Batchelor MOI shorts (1941–45) | 90-second information-film grammar: one motif per shot, flat poster shapes |
| 8 | Soyuzmultfilm "film-posters" (1941–43) | **Poster graphics in motion**: red/black, bold single-symbol shots |
| 9 | Norman McLaren, *V for Victory* (1941) | Animated typographic motif (the V) as a shot in itself |
| 10 | Winsor McCay, *The Sinking of the Lusitania* (1918) | The grammar of animated disaster at sea: smoke mass, listing hull, survivors as dots |
| 11 | *Momotaro, Sacred Sailors* (1945) | Wartime feature staging of parachute drops and carrier decks |
| 12 | Halas & Batchelor, *Animal Farm* (1954) | Muted postwar palette; heavy silhouette crowds |
| 13 | *Batman: The Animated Series* (1992) | The user's brief: **black-paper skies, blood-red gradients, deco towers, searchlights** |
| 14 | *Grave of the Fireflies* (1988) | **Multiplane depth (fore/mid/background), floating embers and ash**, silent falling incendiaries |
| 15 | *Barefoot Gen* (1983) | The bomb protocol: **silent white-out, colour drained afterwards, black rain** — never spectacle |
| 16 | *In This Corner of the World* (2016) | Flak bursts as **blossom-like puffs**; colour-coded bursts over Kure |
| 17 | *The Wind Rises* (2013) | Period aviation profiles; clouds as characters |
| 18 | *Waltz with Bashir* (2008) | **Seas of black + chemical amber** (flare light); memory-toned grading |
| 19 | *Band of Brothers* main title (2001) | Understated engraved-serif type on treated film; footage graded to feel period |
| 20 | *They Shall Not Grow Old* (2018) | What "archival" really is: **gate weave, dust, hairs, hand-crank tempo, warm-silver grain, deep vignette** (applied here in reverse — adding, not removing) |

## The twelve rules the engine implements

1. **Everything passes through a film print.** Rounded film gate, gate weave
   (±1px at 12 Hz), projector flicker, dust motes, hairline in the gate,
   emulsion scratches, splice flash on cuts, iris-in/iris-out — drawn every frame.
2. **Grain darkens.** Overlay-composited silver grain and low-frequency mottle;
   never additive grey fog.
3. **Grade per mood, not per shape.** Every frame is graded through one of six
   looks (noir night, fire, sepia briefing, winter, day, mono-memorial) with a
   full-frame filter pass plus multiply/screen tint — so shots feel printed on
   one stock.
4. **Animate on twos.** Subject motion (walks, wheels, flames, flags) is
   quantised to 12 fps; only the camera glides smoothly.
5. **The camera is always moving.** Every shot has a slow push-in or pan
   (Ken Burns/multiplane), with parallax between planes.
6. **Multiplane depth.** Three or more silhouette planes separated by
   atmospheric haze; foreground occluders at the frame edges.
7. **Light is the subject.** Searchlights, window glow, fire underlighting
   clouds, flare-amber on black, venetian-blind shafts with dust; silhouettes
   get a warm rim toward the light source.
8. **Maps are briefing documents.** Parchment with mottle, fold lines and a
   compass rose; wobbling ink coastlines; letterpress place names; tapered
   brush-stroke arrows; conquest as a spreading black ink stain.
9. **Fire is drawn, not gradiented.** Flame tongues flickering on twos, ember
   fields rising (Takahata), billowing blob smoke columns, glow pulsing.
10. **Type is period.** Condensed engraved serif caps with letterpress shadow,
    double-rule frames, small-caps kickers, "FIN" cards.
11. **Restraint clauses.** The atomic shots follow the *Barefoot Gen* protocol
    (silence, white, drained colour, black rain); Holocaust scenes remain
    candle-lit memorials; no hateful symbols are ever drawn.
12. **Silhouettes must read as period objects**: greatcoats and helmets,
    riveted tank hulls with road wheels, tripod masts and funnels, gull-winged
    dive bombers, cathedral radios — profile libraries, not rectangles.
