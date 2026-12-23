// People, drawn anew for every picture. Twelve pictures a second are enough, and are the look of it.
//
//   const postie = new Person(POSTIE, 1);
//   postie.pose('walk', t, heading).draw(ctx, paints, { x, y, scale, frame: n++ });
//
// x and y is the spot between the feet, in pixels. `postie.spots.lantern` and the like say, in cells from there, where
// a light, a sound or a splash belongs. `heading` is Math.atan2(dy, dx) on the map.
//
// `Acting` joins movements: `acting.play('water', t)` lets a walk end on the right foot before the next thing begins.
//
//   acting.play('walk', t);
//   where += acting.speed(t) * dt;
//   acting.pose(t, heading).draw(…);
//
// Whoever moves the anchor by just that speed has feet that stand still. A turn is the caller's: ease the heading over
// `turn`'s 0.4 seconds.
//
// The Angler's home is `fish`. `rise` gets him up once in the game: up, leave, amble, halt or walk, stop, stand. From
// `leave` on, draw his stool where he sat, before him, with `drawStool`.
//
// `haystack` goes up by STACK hundredths of a cell and sits there; the haystack is somebody else's picture.
export { Acting } from './act.ts';
export { ANGLER, HANNE, POSTIE, stirred, stuff, VILLAGERS, type Look, type Stuff } from './look.ts';
export type { Move, Moves } from './move.ts';
export { ANGLER_BOX, movesOf, Person, PERSON_BOX, type Drawing, type Posing } from './person.ts';
export { drawStool } from './things.ts';
export { STACK } from './postie.ts';
