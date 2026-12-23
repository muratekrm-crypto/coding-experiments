/**
 * The people of the game (design §5): soft beans with big noses, drawn from the poses of the squeeze engine.
 *
 *   const people = new PeopleView({ max: 160 });
 *   scene.addChild(people.view);
 *   const look = makeLook('regular', 42);
 *   people.update([{ pose, look, mood: 'squeezed', crowd: true }], dt);   // once per frame, back to front
 *
 * All of them are one draw call. `restRing(look, rest)` gives the free outline of someone who stands in the queue.
 */
export { CAST, KINDS, makeLook, restRing, SKIN, type Kind, type Look, type Piece } from './people/look.ts';
export { MOODS, peopleAtlas, PeopleView, type Arms, type Mood, type PeopleOpts, type PersonDraw } from './people/view.ts';
export { Acting, type Air } from './people/acting.ts';
