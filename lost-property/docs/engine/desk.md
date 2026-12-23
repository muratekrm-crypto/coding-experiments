# The desk — how it is played

Design by the lead, no spoilers. The tasks that build the desk own this page from then on and keep it true. Numbers are stage px (1920×1080) and milliseconds.
Feel values come from `../notes/feel-sound-look.md`; if something feels wrong in the hand, the hand is right and this page is changed.

## 1. Where things are

The world is three stages wide and seen one stage at a time; turning the head is a pan of 340 ms.

```
 x  -1920 … 0              0 … 1920                       1920 … 3840
 [ side window, river ]  [ hatch, hall, counter, desk ]  [ shelves behind you ]
```

**The middle.** Above y = 500 the hall, below it the desk top.

| What | Where | Remarks |
|---|---|---|
| hall wall: door with hat mirror, clock, calendar, rules card, fare poster, certificate, staff photograph | y 40–430, left and right of the hatch | click = look closer (section 3) |
| bench, four places | x 90–600, seats at y≈470, people at 60% | overlapped by nothing; one click calls or shows |
| person at the hatch | centred x 905, waist at y 500, head 230–260 high | hands are plates on the counter edge, in front of what lies there |
| speech strip | x 560–1250, y 408–498, up to 2 lines | section 4 |
| standing on the counter edge | bell 640, stamps rack 500–580, telephone 1170, lamp home 1290/420, ball of string 1390, tube mouth at the right wall 1850/300 | nothing stands between x 700 and 1110 |
| claim slip | 30, 505, 430×560 | |
| mat | 480–1340, 520–1060 | things at rest scale, max 300 px, up to 4 side by side |
| held thing | centred 905/650, max 840×720 | the face above stays visible; slip and notebook stay visible |
| notebook, small | 1360, 505, 540×565 | notes above, words below |
| pencil | lies on the notebook's top edge | |

**Left:** the side window, the sill where small trade is done, rain, the river, later the Steps. **Right:** the shelf of the Ninth Steps with its thin book, the ninety-day shelf, the drawer of old slips, the closed cupboard, the top shelf.
A strip of 40 px at each edge of the screen turns the head; the picture leans 12 px towards it under the pointer. Keys: A and D, or Tab through the views.

## 2. The hand

One rule for the mouse everywhere: **click = use it, drag = move it, wheel = closer, right button or Esc = put it back.** A drag starts after 6 px. The pointer is always one of three hands: open, holding, or the pencil. The pointer is ours, drawn as a plate, and in the same frame as the mouse.

- **A thing on the mat.** Click: it comes up into the hold view (190 ms). Drag: it is carried, with tilt and shadow lagging; let go over a person = *try* or *hand over*; over the mat = lies there; over the shelf edge = back to its shelf. Anywhere else it slides home.
- **A held thing.** Drag on it turns it. Click on a movable part works the part. Click outside, right button or Esc puts it down (110 ms). F other side, E next movable part, arrows turn. While something is held the hall goes 30% darker, not blurred.
- **Two things** can be held side by side: with one in the hand, click a second on the mat.
- **The lamp.** Drag its head anywhere over the desk: low while in the hand and where it is left. Click on its home place or L: up again.
- **The pencil.** P, or click it. In the hand it draws a thin rectangle round whatever it would cut out under the point. Click cuts: *snip*, the little print flies to the notebook (240 ms) and lands crooked. It stays in the hand until it is put back (P, right button, click on the notebook). Holding Shift is the same as having the pencil for as long as it is held.
- **Straight from the thing.** Cutting and showing are one movement, too: press with the pencil, drag what comes loose over a person, a frame or a field of the book, and let go. It is noted on the way and used there. In the text test this was the step everybody forgot; "note, then show" is two thoughts, pointing at a thing while looking at somebody is one.
- **Something from the ninety-day shelf** dropped on a person is an offer, never a fitting: they take it, or say no in their own words.
- **Notes and lines of speech.** Drag one to a frame on the slip, to the person, to somebody on the bench. Or click it (it lifts a little), then click the target. Double click puts it into the first empty frame. Click on a filled frame takes the note out.
- **Stamps.** Drag or click the stamp, then the slip. It hits on press. Before both frames are filled the stamp knocks on the slip without ink and Miss Askew's rule 2 on the wall is a little brighter for a moment.

Every one of these also works by keys: Tab and Shift+Tab move a pencilled bracket through person, slip, things, notes, stamps, lamp, telephone, views; Enter uses, Space carries, arrows choose a target.

## 3. Looking closer

Papers, wall things and things on shelves come to the hold view like any other thing, but wall things return by themselves. Paper is shown so that type is at least 24 px and handwriting at least 30. Long papers slide under the hand. **T** shows the plain transcript of what is in the hand, or of the whole screen when the hand is empty, set in the interface face on a plain card, scrollable; marks are described and never judged.

## 4. Speech

A person speaks: the mouth moves, the clerk's pencil writes it down on the strip under the face, 45 letters a second, with pencil sound in the rhythm of the words. One click finishes the line, the next one brings the following line. Nothing goes on by itself while a line is there. Then the line slips into the notebook (180 ms) as an entry with the speaker's initial.
Never more than two lines of text on the strip (about 110 letters): longer speech is split in the strings file. Gestures (`he shuts the door`) are shown, not written, but leave an entry with a small picture, so that they can be used.
Sound off changes nothing. Speed settings: slow, normal, at once.
**While somebody waits** and the player presses the bell, or has touched nothing at all for about a minute, the person at the hatch says one of their `idle` lines. Once in the quiet, then never again until the player has done something; with the bell every time. Whoever has no such line only shifts their weight.

## 5. The slip

The claimant's half is filled in when it is put on the desk (it slides in, 220 ms). Every printed heading is a button; its underline is pencilled while the pointer is on it. When everything has been said about it, the clerk ticks it. Words already written on the slip can be cut out with the pencil like anything else.
Below: two frames, *Grounds 1* and *2*; the space for the stamp. After FILED or QUERY the typed strip of the Registry is pinned to the lower edge, the second one over the first. The frames keep what is in them after a query.
Several claimants: their slips lie on top of each other, corners showing, the one at the hatch on top; click a corner or the person.

**What happens after a stamp:** hit (stop 45 ms, ink, dust) → slip rolls up and into the tube (first time 1.6 s, later 0.6) → knock, answer comes down → FILED: the person reads the grounds, reaction, story, *then the thing is free to be handed over by the player* → they leave. QUERY: the slip lies there again, person waits.

## 6. The notebook

**Small** (always there): on top the notes of today as small prints in two rows, newest first, scrolling sideways; below the words, newest at the bottom, scrolling. A note or line the person at the hatch has seen carries a thumb mark. Pointing at a note enlarges it to 420 px beside the book after 250 ms. One word can be pencilled under a note: click its lower edge and type (20 letters).
**Large** (N, or click its edge): both pages over the whole desk, three ribbons: *Today · Articles · People*, and a fourth that appears with the first find: *Ninth Steps* (the thin book from the shelf, section 7). The person and the slip stay visible above. Filters by person along the edge.
Articles: every thing that was here, as a small plate; click = in the hand again. People: card with face, slip, all their lines, and their hands.

## 7. The book of the Ninth Steps

One line per find: *Found · Article · Owner · Lost by · Lost on · Lost at · Damage.* The player clicks a field, chooses what to write (a name from the people cards, a day from the calendar, *ditto*, *this office*, a place from the map on the wall) and gives two grounds in the same two frames. FILED, HELD OVER and QUERY come as marks of the Registry in the margin, large enough to be read with the book lying at rest, and each with its own sound: two of our testers did not know whether a line had been accepted, and both stopped writing. HELD OVER turns into FILED by itself, seen at the next morning's opening.
**What can be written is always offered,** never typed: a click on a field opens what belongs there. *Owner* and *Lost by*: the people cards (and for the second *this office* and *ditto*, both always there, both as plain as any name). *Lost on*: the wall calendar comes to the hand, any day can be ringed. *Damage*: the marks noted on this find, as small prints, and *none*. *Lost at*: the map. The two frames lie open beside it from the first click, so that one sees from the start that grounds are asked for.

## 8. Telephone, hints, letters

**Form 9** is not on the desk in the first days. The pad lies in the drawer under the counter, where one finds it if one looks; it comes to the desk by itself when somebody first needs it. (On the desk from the first morning it made both testers ask everybody to sign away everything.)
Lifting the receiver shows the card with the numbers beside it. Dialling is one click on a number. Miss Askew asks *which matter?* and the open matters lie there as small strips; each gives three answers, one more with every ring. She says no more than that. The counter bell gives the same texts on paper.
Post and newspaper lie on the desk in the morning and go on the spike after reading; the spike keeps everything.

## 9. The day

Morning: dark, a pull on the lamp chain, light, tear off yesterday. Evening: when nobody is left and nothing has to be filed, the chain swings a little; pulling it ends the day. Between, nobody hurries: the next person comes only when the last has gone and the player has touched something or five seconds have passed. The clock moves with events.
Saves: after every action. Title page: *Open the office*, *Continue*, *Days* (every finished day can be entered again from its morning; it asks first), *Settings*, *Credits*.

## 10. The director

`story.do(action)` returns events; `src/desk/director.ts` plays them one after another with the clock and never lets the player act on something that is not there yet. A click finishes the running step. After every event the screen must equal what a fresh load of the save would show: this is tested.

| Event | On the desk |
|---|---|
| somebody enters or leaves | door, steps, shape crosses the hall behind the bench (600 ms), stands at the hatch |
| says | section 4 |
| does | gesture plate or door, bench, hands |
| slip | slides in |
| thing | comes from the shelf to the mat, or from a pocket on to the counter |
| filed, query | section 5 |
| given | hands take it: thing to the counter edge, hands close, both go down |
| note, letter, call, tube | paper on the desk, bell, clunk; never over a line of speech |
| day | lamp off, dark, calendar |
