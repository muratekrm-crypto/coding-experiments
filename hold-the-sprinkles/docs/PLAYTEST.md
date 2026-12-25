# Playtest: a first session

What only a person can judge, for someone playing Hold the Sprinkles for the first time. Everything stays on your
machine: the game has no account and sends nothing anywhere (`tests/content/offline.test.ts`,
`tests/e2e/offline.spec.ts`). You send back the files below yourself.

**Before you start.** Write down your computer (processor, graphics, screen size), your browser and its version,
and whether you play with keyboard and mouse or a gamepad. Turn on Settings › Attention › Shift clock on screen, so
that you can note times. Then start a New shift from the title screen, and do not look ahead in the game's
Handbook or ask anyone how to buy things: the third check depends on it.

| Check | Where | Write down |
|---|---|---|
| 1. Does plucking feel quick and exact in the first minute? | The first minute after the cold open, with the tweezers, just off the Pass. | What felt good or wrong (aim, response, sound, your hand), and the mouse or stick sensitivity you settled on (Settings › Hands). |
| 2. Is each camera mode comfortable? | Walking and sprinting; Steady aim (right button, LT); the cold open; a tube ride (for the model player, about 52 min in) and the zipline (about 1:30); the Glazier, from behind and from the seat (about 2:20; Settings › Stomach › Glazier camera); the ending. | The mode, what you felt and after how long, and which Stomach setting helped: field of view, reduce motion, plain fades for the rides, screen shake, the centre dot. |
| 3. Did you find the first upgrade without help? | The Supply Locker, at the Pass or with Tab (Y). The model player buys its first 12 s in. | When you bought your first thing, and whether you needed a ticket, the Handbook or someone else. |
| 4. When were you first bored? | Any time. | The shift time, what you were doing, and what you were waiting for (money, a tool, a zone, a find). |
| 5. Does the mix sit under a podcast? | Play with a podcast or a talk in another tab or app; Settings › Sound (five volumes, Podcast mode, the music's mood). | Which sounds got in the way of the voice, and the settings you ended with. |
| 6. Do the jokes land, in both languages? | The order tickets (T), the Handbook (H), the Locker's one-line flavour text, the plaques; the language on the title screen or in Settings › Language. | Lines that landed and lines that fell flat. In Turkish: does it read as natural Turkish? No native speaker has read it yet. |
| 7. What frame rate does your machine give? | The performance overlay (below), at the Pass in the first minutes, in a busy zone with the crew working, and late with the Glazier and the fan. | What Automatic chose for your machine (Settings › Graphics) and the overlay's figures at each place, with the window size, full screen or not, and Quality and Resolution. Did you ever see the picture turn coarser or sharper while you played? |

Later modes come late in a shift: `npm run demo:saves` writes shift files at 30 min, 2 h (the tubes and the
zipline), Last Call (the Glazier and the fan) and the last sprinkle; open one with a time card's Import on the title
screen (Time cards), in an empty slot or one you can spare. Each comes twice: `hold-the-sprinkles-bagel-2h.json` is the
same shift on the second order, the everything bagel, which a finished shift's Second Helping offers. To order one
yourself, open `hold-the-sprinkles-finished.json` and press "Second Helping…" on its time card.

**Also, if you can.** With a real gamepad: the browser starts sound only at a key press or a click; does the title
screen say so, and does the sound start after one? (Untested on a real pad.) After a menu closes, or the window
comes back from the background: does the view jump, or the input lag or reverse for a moment? (The tests find no
input lost, stuck or reversed there, in Chromium alone, and cannot feel a lag.) From the Glazier's seat: is calling
a gust from the fan effortless? By ear: the room's hum, the crew's sound and Podcast mode's levels, chosen but not
yet heard by a person. At your screen size and Text size 100%: is every text easy to read?

**The performance overlay.** Press the key left of 1 (backquote on a US keyboard; the Handbook's Controls page
names it on yours), or turn on Settings › Graphics › Performance overlay (a gamepad has no button for it). Over the
last 5 seconds it shows: the frame time's median and frames a second; the time 95% of frames come in under; the
frames over 50 ms, in those seconds and since it was turned on; the rules' time a tick and their share of the
frame; the frame's script and drawing time; draw calls and triangles; live instances; and the picture's size
with the quality preset and the resolution in use. On your first visit the title times your graphics for two
seconds and chooses the Quality; with Resolution on Automatic the game draws fewer pixels by itself while frames
run long. If frames are slow all the same, note the figures, choose a lower Quality or Resolution, and note them
again.

**The run log.** Walk up to the Time Clock at the Pass, press Interact (E, or A), and choose "Export the run log".
The browser saves a CSV file, `hold-the-sprinkles-slot-<n>-run-log-<h>h<mm>m.csv`: the time of every purchase,
unlock, zone and milestone, and the rates once a minute (yours, the crew's and all together). The break card's
"Export this shift" (Escape, or Menu) saves the whole shift as a JSON file, which carries the run log too
(`node tools/runlog.ts <file>` prints it as the same CSV).

**Send back:** the run log (or the shift file), your notes on the seven checks and the extras, the overlay's
figures with your computer and browser, and every setting you changed. A person's run log is what the balance's
model players (`docs/BALANCE.md`) are checked against.
