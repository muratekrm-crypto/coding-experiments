# Player harness

A real browser that stays open between shell commands. You look at pictures and use mouse and keyboard, nothing else.

---

## For a blind player

You are testing a game the way a person would who has just opened it. Somebody has started it for you and told you its session name (below: `game`) and the folder of this tool. Every command looks like this:

```
node player.mjs game <command>
```

**Look.** `shot` takes a picture and prints where it is. Open that file and look at it. The mouse pointer is drawn into it, in the shape the game gives it; if there is no pointer, the game hides it.

```
node player.mjs game shot
```

`x y` are pixels in that picture; `0 0` is the top left corner.

**Mouse.**

```
node player.mjs game move 640 360                  point at something (some things react to it)
node player.mjs game click 640 360                 also: click 640 360 right
node player.mjs game dbl 640 360
node player.mjs game drag 200 200 600 400          press, move, let go
node player.mjs game drag 200 200 400 300 600 200 --ms 1200     through several points, slower
node player.mjs game drag 200 200 600 400 --hold   keep holding: look with shot, go on with move, end with up
node player.mjs game wheel 300                     scroll down; -300 scrolls up
```

**Keys.** `key` presses once, `hold` keeps keys down for a time in ms, which is how you walk.

```
node player.mjs game key Escape                    Enter, Space, Tab, ArrowUp, a, 1, Shift+a, Control+z
node player.mjs game hold w 800                    walk; hold w+d 800 walks diagonally
node player.mjs game type "hello"
```

**Time.** The game goes on while you think, as it would for anyone (after 20 quiet seconds it may be paused until your next command). `wait 500` waits half a second. A picture taken right after a click may show the middle of a movement: wait, then look again.

**See a movement.** `strip` runs a command and puts frames of what happened into one picture, with the time under each.

```
node player.mjs game strip out.png --frames 8 --every 100 -- click 640 360
node player.mjs game strip out.png --frames 6 --every 200 --crop 300,200,400,300 -- hold w 900
```

**Several things in one go.**

```
node player.mjs game do "click 640 360; wait 600; shot"
```

`node player.mjs help` lists all of this. Commands answer `ok`, or the path of a picture, or say what was wrong with the command.

**Your promise.** What you know about the game comes from its pictures only. You do not open any file of the project except this page: no code, no documents, no page source, no logs, no session folder other than the pictures you were given. You do not use `eval`, `console` or `story`, do not open the game in another way, and do not search for it. If you learned something in any other way, say so in your report: an honest gap is worth more than a clean record.

---

## For the lead

```
node player.mjs start <name> <url-or-file> [--size 1280x720] [--scale 1] [--fresh] [--lead] [--nap 20]
node player.mjs <name> stop
node player.mjs list
node player.mjs stopall
```

| | |
|---|---|
| `<url-or-file>` | a path (a folder means its `index.html`; `?query` and `#hash` may follow), `http(s)://` or `file://` |
| `--fresh` | forgets the saves (wipes the browser profile). Without it they survive stop and start |
| `--lead` | allows `eval`. Never use it for a blind player |
| `--scale 2` | pictures with twice the pixels. Commands still use page pixels, so blind players should play at scale 1 |
| `--nap 20` | a page that keeps drawing is paused (SIGSTOP, no processor use) after this many quiet seconds, until the next command. For the page it is like closing a laptop: its clock jumps. `--nap 0` turns it off |

**Starting a blind player:** start the session yourself, then give the agent only this folder, the session name, and the part above. `start` and `list` do not show the page's name or address to anyone who reads their output.

More commands:

| | |
|---|---|
| `console` | errors, warnings, page errors, answered dialogs and closed pop-ups since you last asked. All of them stay in `console.log` |
| `eval "<js>"` | runs in the page and prints the value; `--frame 1` runs it in the first iframe |
| `reload` | also brings back a page that is stuck or has crashed |
| `resize 1600x900` | changes the page size |
| `story out.png [--last 30] [--all]` | the session as one sheet: what was done and what the screen showed. Red lines are drags. Works after `stop` too. `--all` adds earlier runs |
| `strip` | also keeps the single frames at full size, in `out-frames/`. `--cols` and `--tile` (width in pixels) shape the sheet, as they do for `story` |

**Where things are:** `$PLAYER_DIR/<name>/`, by default `lying-map-player/<name>/` in the system's temporary folder. `session.log` has every command with time, duration and answer; `auto/` a picture after each input (without the pointer; `story` adds it); `frames.jsonl` ties them together; `shots/`, `strips/`, `console.log`, `daemon.log`, `profile/`.

**Things to know**

- A session ends by itself 30 minutes after the last command (`PLAYER_IDLE_MINUTES` changes that).
- WebGL2 is drawn by the processor. A heavy scene runs at a low frame rate here, whatever it does on a real graphics card, so do not judge smoothness with this tool.
- `strip` uses the pictures the browser really put on the screen. The number under a frame is when that happened, in ms after the command began; "same picture" means that nothing had changed since the frame before. What the page draws reaches the screen about 20 to 80 ms later, so in a fast drag the pointer runs a little ahead of the drawing, as on a real computer.
- Mouse moves are sent every 10 ms, and the page receives them once per frame, with the points in between in `getCoalescedEvents()`.
- A page that does not answer gives an error after 20 seconds. `stop` always works.
- Alerts and confirms are answered with OK and never appear in a picture. New tabs are closed. The list of an open `<select>` does not appear in a picture either.
- A path is shown to the page as `http://localhost/...`, read fresh from disk by the tool itself (no server, no port), so modules and `fetch` work. It can reach the files of the project (the nearest folder with `.git`, otherwise the page's own folder), no dot files. Give a `file://` address to test a build opened straight from disk, but not to test saves: there this Chromium hands a page an empty `localStorage` about one load in ten.
- `stopall` ends every session under the same `PLAYER_DIR`, other agents' too. Agents that work side by side should each set their own `PLAYER_DIR`.
- Saves belong to an address: the same game started by path, by `file://` and by `http://` has three separate saves.
- There is no sound to hear, but audio runs.

**Check the tool:** `node test.mjs` (about half a minute; `--keep` keeps the files when something fails). `testpage.html` is the page it plays with.

Files: `player.mjs` is the command, `daemon.mjs` the background process with the browser, `picture.mjs` PNG, pointers and sheets, `story.mjs` the session sheet.
