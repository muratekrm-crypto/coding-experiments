# M7 final independent review B: what the player sees, hears and touches (2026-12-24)

A fresh reviewer that had not seen how the game was built checked commit 2f496257 against `docs/SPEC.md`, on the
build itself: the first minutes, every screen, the look of the work, sound, comfort, the gamepad, both languages
and the production build. It changed nothing in the repository, was given the screenshots as pictures, and wrote
and ran its own scripts (not kept). Two of its sessions were played with real input from the first second on:
fifteen minutes with keyboard and mouse in English and eight on the gamepad in Turkish. This is its report,
shortened; under each finding stands what was done about it. The first half, the rules, the numbers and the
proof, is `M7-review-A.md`.

## Findings, most serious first

None is about a fixed point, and none stops or loses a shift. Serious means here: wrong in something every player
relies on.

1. **Rows of the Supply Locker go on showing what was true before the last purchase** (serious).
   - A row wrote its values and its reason for being locked again only when the row itself changed. What the
     brush needs, and how much the pouch holds after the tub, change with other purchases. So with the first
     upgrade of the game bought, the brush below it still said "Needs Quicker Fingers", when it needed Apron
     Pockets, for as long as the page was open; and the tub offered "70 -> 310" while the pouch held 170. A page
     freshly opened showed everything right, so no picture staged from a saved moment could show it.
   - *Done* (D546): a row is written again whenever a level, a house rule or a find is had that was not before.
2. **The tutorial's one-line prompts are hidden by "E Lost & Found" where the new player stands** (moderate).
   - What the Interact key would open went before the tutorial's line, and the reach of the Pass's props covers
     nearly all of it. A new player who poured at the chute and stood there was never told that Tab opens the
     Supply Locker: the line that teaches buying was taken at the very spot where it is due.
   - *Done* (D540): the tutorial's line goes first there, unless the player looks at the prop that would answer.
3. **The colour wave over a newly certified zone cannot be seen** (moderate).
   - It rolled behind the open catalog and was over 2.4 s later; with nothing in the way it changed 1 to 2% of
     the middle of the view. The gloss over a finished zone was as faint.
   - *Done* (D543): the wave waits until the view is clear and its zone is in sight, starts where the player
     stands and changes 24 to 38% of the view; the gloss is three times as bright. "Reduce flashing" keeps both
     as they were.
4. **Whoever rings the bell looking at it sees nothing of the giant hand** (moderate).
   - The bell stands at waist height, and the show began at once and was over in ten seconds. With a level view the
     staging was all there; with the view on the bell there was no hand and no room in any picture, and nothing on
     the display said that anything was happening above.
   - *Done* (D554): the hand holds off until the player looks up, ten seconds at most, and the hint line says "Look
     up." The camera stays the player's.
5. **The second ticket of the game promises a "$0.00 tip"** (minor).
   - Its tip is worth less than a cent.
   - *Done* (D540): under a cent it says "no tip".
6. **The look hint comes back after the player has shown they know it** (minor).
   - It was put back from under the first star's hint, after twenty sprinkles had been plucked.
   - *Done* (D540): it goes for good with the first pluck.
7. **Nine flavour lines in English and two in Turkish take two lines** (minor).
   - The brief gives them one. The shop's column holds 50 characters; the string test allowed 64.
   - *Done* (D541): the eleven are written again, and the test holds the shop to 50.
8. **The Supply Locker opened with E is not closed by E** (minor).
   - Nor were the order tickets and the Time Clock, though the other three screens at the Pass were.
   - *Done* (D544): all six close with the key that opened them. The test written for it found a worse one,
     which neither reviewer had met: on the gamepad, the press of A that opened the Supply Locker also bought
     the row chosen there. Mended for the pad and for a player who binds Interact to Enter (D547).
9. **A shift started with the gamepad alone is silent, and nothing in play says why** (minor).
   - Chrome starts no sound for a press of the pad. The title says so, but the first press of A already opens a
     shift, and the line was gone with the title.
   - *Done* (D555): the hint line says it once control begins, as long as no sound runs.
10. **On the title, in windows up to about 770 px high, "Time cards" and the language buttons lie over the line
    about the graphics** (minor).
    - Once a shift is saved; the line took no room of its own.
    - *Done* (D539): it stands in the upper right corner, under the line about the sound.
11. **In Turkish the crew panel is wider than its column** (minor).
    - Two long hints of a whole shift lay over its first names, and with larger text the compass strip over its
      corner.
    - *Done* (D548): it stays in its column in both languages at every text size.
12. **Turkish: a house rule without its suffixes, and "[key] basın"** (minor).
    - "Basmak" takes its object in the dative.
    - *Done* (D542, in place of D337): "[key] tuşuna basın", and the rule is reworded.
13. **In a window narrower than about 815 px the counter covers the active ticket** (minor).
    - The three blocks at the top kept side by side.
    - *Done* (D545): two columns up to 852 px.

## What was found met

- **The eight pillars**, each held against what was seen: the number only goes down; "You" is the largest line
  on the Time Clock at every hour looked at; nothing runs out or counts against the player; thirty purchases in
  the first fifteen minutes; the rate still climbs at the end.
- **The first minutes.** The cold open is wordless, 15.0 s long and in the brief's order. The four tutorial
  tickets come one after another; the first fifteen minutes pass with real input and on the gamepad alone.
- **Words and layout.** All 1,563 strings read in both languages. 216 views with 20,500 pieces of text measured
  at six window sizes, and 144 more at 150% text: none cut, none out of reach, nothing under 12 px at 100%. The
  18 contact sheets of the matrix and some twenty of its pictures at full size opened. The glossary's words are
  used everywhere, the default keys are the brief's table, and every screen is left by one press.
- **Tools, crew and the later moments**, played with real keys and mouse: every tool by its card, moves and
  rides on the map, a find felt for and taken, a chain of 44 pieces of popping candy, Last Call, the last
  sprinkle, the bell, the receipt, a Second Helping without crew.
- **The look.** The work can be read in the zones and at the four times of day looked at, from the feet to the
  far side of the hole; what is drawn close by is the grid's own count, one for one.
- **Comfort and controls.** Every option the brief lists is there from the title on and does what it says;
  Steady Hands, the colour-blind set, drag to look, and the gamepad through every menu.
- **Sound.** Three moods at 76, 82 and 71 beats a minute, parts that join as zones are certified, five sliders
  that each move their own bus, the podcast preset.
- **Load at High**, on the densest ground of every zone: at most 83 draw calls (budget 200), 825,182 triangles
  (1.2 million) and 125,094 pieces (150,000); steady memory after two more minutes of a four-hour game.
- **The production build**: no warning, 646 kB of script after gzip, requests to its own address only and none
  after it has loaded, played with a real pointer lock; a missing or lost picture is explained in plain words.
- **The feedback table**: every row has its sight and its sound, but for the wave above; no big moment flashes
  the whole screen, and with "Reduce flashing" none passes three flashes a second.
- **The papers**: README, store page draft, playtest plan and disclosure hold against "Deliverables".

## Noted in passing

- **Swapping a ticket.** In the reference shift a ticket that could be swapped hung in 77 of 261 minutes, and in none
  would a swap have brought another in its place at once: the player who presses "Swap" gets an empty place until the
  next ticket is due. Before the press nothing said so.
  - *Done* (D549): the button reads "Swap for a later one" then.

## Not checked

- Frame rates and frame times: this machine draws in software and was shared.
- Firefox and Safari; a real gamepad, headphones or hand; the Turkish by a native speaker.
- One whole shift by hand: the first fifteen minutes and a dozen stretches up to four hours in were; the hours
  between were played by the build's own model player.
- The rock candy of zone 9 and the edge between modelled and painted candy, which were being worked on (job
  M7-30).
