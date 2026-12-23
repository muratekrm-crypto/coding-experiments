# Brief for every rule sketch (milestone 0)

We are choosing the rules of a puzzle game in which **changing the map changes the world**. Five agents each build one rule set with plain
shapes. The one that gives **the most surprising puzzles from the fewest rules** becomes the game. Your job is to make *your* rule set
win, and then to be brutally honest about how good it really is.

Read first: `../docs/brief.md` (the idea), `../docs/design.md` sections 1, 2.4, 2.5 and 3, `../docs/research.md` section 6 (rules R1 to R20).
You may change any detail of your rule set. Keep only its one-line identity. Do not read or copy the other sketches.

## What to make, all inside your own folder

1. **`rules.js`**: the rules as pure functions, no screen code. A classic script that works in the browser and in Node
   (`if (typeof module !== 'undefined') module.exports = ...`), so the page opens from disk without a server.
2. **`puzzles.js`**: same style. Six to eight sheets in playing order, plus a sheet 0 that is a **toy**: no goal, just the map and the land to play with.
   Every puzzle has `title` (two or three words, no hint), `point` (one sentence: what the player realises here and nowhere else), `solution`
   (a list of actions), `tempting` (the wrong answer people try first, and what it shows them).
3. **`index.html`**: playable with mouse and keyboard. Paper on the left, land on the right, same way up, both always visible.
   - The change happens on both sides **on the same frame**, then travels as a short wave (half a second to a second) so the eye can follow it.
   - A small figure walks (WASD, arrows, or click on the land). A red letterbox is the goal; reaching it solves the sheet.
   - Undo `Z`, reset `R`, next and previous sheet `N` and `P` (all open from the start). Undo and reset are instant.
   - The player always sees, before pressing, exactly what a press will do.
   - **No text that explains the rules.** Sheet number and title only. Blind players will later have to tell us the rules from play alone.
     No spoilers in the page, no emoji. Plain shapes and flat colours are right here; spend nothing on beauty, but make it *legible*.
   - Works at 1280 x 720. `window.sketch = { count, load(i), state(), actions(), act(a), solved(), solution(i) }` for scripts.
4. **`check.js`**: `node check.js` replays every stored solution, then searches for the shortest solutions and for **any solution that avoids the point**.
   Whole run under a minute on one core. Prints one line per sheet: length, how many different shortest solutions, and whether the point is needed.
   If a search cannot be exhaustive, say what it covered.
5. **`REPORT.md`**, at most 120 lines:
   - the rules, as numbered sentences a player would say (fewer is better; count them honestly, exceptions included);
   - a table of the puzzles: point, solution in words, tempting wrong answer, is the point proven necessary;
   - the toy: is it a pleasure to change the map with nothing to solve? What is the best five seconds?
   - **what surprised you**: solutions or consequences you did not design, found by the search or by play;
   - tricks that solve everything, and whether they can be contained;
   - what a newcomer would misread, and any moment where they could ask "why didn't that count?";
   - points still left: list, one line each, every *further* puzzle point you believe in. Do not pad. This number matters more than polish;
   - an honest verdict: would this carry five hours? Where does it run dry?

## How to work

- **Spend most of your time finding puzzles, not building the page.** Write the rules and the solver first. Then generate, search, look at what the
  solver finds, throw most of it away. A good puzzle makes someone say "oh, of *course*" and could not be solved without that thought. Two
  puzzles with the same point are one puzzle.
- Solutions should be short (one to eight changes of the map) and the thinking long. Nothing fiddly, nothing timed.
- Play your page with real mouse and keyboard through Playwright (`require('playwright')` works from any folder; `chromium.launch()` needs no options; never
  install a browser). Look at your own screenshots with the Read tool. Check that it opens from a `file://` address with no console error.
- Take no name, puzzle, text or picture from any existing game.
- Touch only your own folder. Do not run any git command that changes something; the lead commits. No network, no paid service, no downloads.
- Four cores are shared by six agents: run one heavy process at a time, keep each run under a minute or two, and leave nothing running at the end.
- Finish with a short message: the numbered rules, the puzzle points in one line each, your single best puzzle, your honest verdict.
