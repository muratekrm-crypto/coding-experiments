# M5 independent review B: what the player sees, hears and touches, and the glue (2026-12-16)

A fresh reviewer (job M5-7) checked the M5 build at commit 2af40b25 against `docs/SPEC.md`, in its own
checkout, with its own test build served on its own port. It changed nothing in the repository. Its
scripts lived in the session's scratch folder and are not kept. Each finding below is a job in
`docs/JOBS.md` (M5-7a to M5-7f) or is named where it is handled.

## Findings, most serious first

1. **Two presses of Escape from a screen open the break card** (UI-018, VER-036; job M5-7a).
   - What happens: the first press closes the screen and play resumes; the second, made in play, opens
     the break card, which is a menu, and the world stops.
   - Reproduced with real keys, from the catalog and from the receipt.
   - D192 read "two presses" as "at most two". The reviewer holds that the brief does not allow that
     reading. The brief's own sentence: "two presses from anywhere close every menu ... 'back in play'
     means that no menu is open and the world is running, with at most a click-to-resume prompt on
     screen", and layer 6: "two presses of Escape ... always leave no menu open".
   - The monkey's check sends the second Escape only while a menu is still open, so it cannot catch this.
2. **"Every ticket on the spike" becomes impossible for the reference player** (ACH-002, ECO-034; job
   M5-7b).
   - A swapped colour ticket goes to the bottom of the deck, and is dealt only while its target still
     exists in a certified zone. Once that zone is finished, it never comes back.
   - The steady model on the house seed swaps seven colour tickets between 0.32 and 2.47 h, none is
     dealt again, and the run ends with 33 of the 40 done. The completionist does all 40.
   - Nothing on screen says so. The plaque reads "Not yet" for good, also on the continued save.
3. **Last Call beacons stop at the 512 nearest tiles** (END-001; job M5-7c).
   - `MAX_BEACONS` in `src/render/beacons.ts` and `LEFT_MARKS` in `src/ui/map.ts` are both 512.
   - The casual model reaches Last Call with 1,244 unfinished tiles, so 732 tiles get no beacon. The
     steady model has 357 to 368. The map's list is right.
4. **With one sprinkle left, nothing says only the tweezers can take it** (END-005, pillar 6; job M5-7d).
   - The brush, the vac or the Glazier at the spotlight do nothing, and nothing on screen explains why.
   - The 'last' blocked event is declared but never sent (`src/sim/tools.ts`).
   - The prompt shows only with the tweezers already in hand and aimed, and the banner does not name
     them.
5. **A late lunch rush promises a double ticket that never comes** (MOM-004; job M5-7e).
   - The rush fires when the deck can deal no more tickets.
   - Its tag stays on the rail until the last sprinkle: about 15 minutes on the steady model.
6. **The rates panel shows large rates while nothing is being removed.** These are the end and the
   reload of a finished shift. Fixed by D197 (job M5-4).
7. **The milestone flourish shows numbers above the starting total** (fixed point 1, on screen; job
   M5-7f).
   - Every wheel spins a whole turn backwards. Decoded every 25 ms, the counter showed 39,157,933 and
     95,725,722 on its way back to 31,414,722.
   - The m5 gust screenshot catches the wheels mid-spin.
8. **Morning and lunch light are hard to tell apart** (WLD-041, JUICE-009).
   - The two stages differ only slightly in the key light and the window.
   - Left to the art pass, M6-17.
9. **The party decorations hide the giant hand taking the plate** (END-006; job M5-5).

## Found met

- Last Call on screen:
  - the map list is nearest first, with waypoints;
  - the find marks are there;
  - the beacons stop pulsing with reduced flashing;
  - the banner shows.
- The last sprinkle and the ending:
  - END-002 and END-004: the stop, the pouch paid, and the ride home in about 102 ticks;
  - END-005 except finding 4: the spotlight, the counter at 1, the silence, then the bell;
  - END-006 and END-007: the TABLE 7 ticket and the full receipt;
  - END-009: the continued save;
  - END-010 and END-011: a Second Helping from the receipt and from the title;
  - END-012: the best time.
- Achievements: ACH-001 and ACH-003.
- Screens: UI-017, UI-020 and UI-021. The gust works from G and from Use on the Glazier.
- Strings and formats:
  - LOC-001: every string is in both languages;
  - LOC-006 to LOC-008: Turkish numbers and percentages are right;
  - the credits use a placeholder for the maker.
- Comfort: CMF-021, reduced motion in the ending.
- No uncaught or console errors were seen. All 33 m5 screenshots were opened.

## Not checked

- Sound: no audio output here.
- Real pointer lock: the scripts ran in drag-look mode.
- The gamepad: M6.
- Real frame rates: headless only.
- Turkish wording quality: M6.
- The flies were not driven live.
