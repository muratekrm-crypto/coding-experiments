# J01 to J17 Polish and balance

One page for the last milestone. Each task gets its number in the prompt, and the list of findings that belongs to it (critics, bots, the lead's own notes). For all of them: read `brief.md` 5 and 6, `agents.md`, `style.md`, `design.md` for the part you touch, and look at the game before you look at the code. Change what exists; add nothing that has to be learned.

| Task | The question to answer |
|---|---|
| **J01 Speed** | Does the fullest shop at its fullest hour stay inside every budget of `architecture.md` 6, on all ten worst views, and after three hours still? Find the three costliest things in each view, make them cheaper without a visible loss, prove it by pictures before and after. Script under 6 ms a frame here, no frame over 25 ms that is not loading, no growth of memory or of the state. *Known so far:* the house takes 193,000 triangles in the full shop and the whole picture up to 1.2 million; light calculated in one go when much changes takes 4 to 17 ms; every package changes to its light shape at the same distance for its size (`LIMITS.near`), although `node tests/goods/browser.mjs switch` says that tins could do so at a third of it, and boxes and bags at half. |
| **J02 The first thirty seconds** | From the click on the link to the first tin in the hand: what does one see at each second on a slow line? Loading is a morning: dark shop, the key, the light. Playable after 15 MB, the rest behind the scenes, nothing pops up in view. |
| **J03 Packages, J04 Pieces and rooms, J05 People, J06 Street** | Lay everything of your kind side by side in the same light. Rank it. Lift the weakest third to the level of the best third. Hand in the sheet before and after, and the ranking of an agent who does not know which is which. |
| **J07 Every screen** | All screens at 1280 × 720, 1600 × 900 and 2560 × 1440, text at 100 and 150 %, by keyboard alone: alignment, rhythm, hierarchy, what one needs first, what nobody needs. Remove more than you add. |
| **J08 Feel, everywhere** | Every verb of the game on strips of consecutive frames with its sounds on a time line: does it answer within a frame, does it have weight, does it end well, is it different the tenth time? |
| **J09 The mix** | A simulated year of sounds: loudness by hour, what is heard most, what covers what, what tires. Twenty minutes of noon in week eight rendered and measured. |
| **J10 For everyone** | One day of play with each option of `design.md` 17: colours, text, captions, one hand, no camera motion, hold instead of press, slower time. |
| **J11 Every word** | All text in the order in which a player meets it: spelling, tone, facts against `cast.md` 5, limits, one name for one thing. |
| **J12 A newcomer** | You know nothing about the game. Play the first two days by real mouse and keyboard, say aloud what you think at each step: where lost, bored, delighted? Then the fixes by another agent, then another newcomer. |
| **J13 A year in balance** | Three characters, three difficulties, five seeds: targets of `design.md` 9 and 12, longest gap without something new, broke without warning 0, stuck 0. |
| **J14 One run** | From the first key to the last unlock by script, real input in every chapter, saving and loading at random, console and log watched to the end. |
| **J15 When things go wrong** | Old shops, blocked storage, refused pointer lock and sound, lost graphics, windows from 900 × 500 to 3840 × 2160, a page asleep for a day, a second page. |
| **J16 Sources** | Do `credits.md`, the credits screen and the files agree, each with source and licence, nothing listed that is not used, nothing used that is not listed? A script proves it. |
| **J17 Two last critics** | `critic.md`, twice, by two agents who do not know of each other. |
