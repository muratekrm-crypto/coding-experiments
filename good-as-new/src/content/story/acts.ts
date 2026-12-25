/**
 * Everything anybody can be seen doing: which movement it is made of, about how long it takes, and what
 * one sees, for the shop in words and for whoever makes the movement. It never says why. Where one
 * knows why later, it is in docs/story.md and not in here.
 *
 * `{who}` is a name, or "he" if we have just been looking at him. Several ways to say it are for ears
 * that have heard it before; in the shop it is the same movement. As many ways as there are, so often a
 * day one sees it, and never more than twice: whatever ought to come again needs other words, and what
 * has to come a third time needs to be something else. What it speaks of has to be there: `when.ts`.
 */
import type { SceneId } from '../words/index.ts';

/** The movements there are (`world/people/clips/`, by the names one asks for them with). */
type Made =
  | 'stands' | 'goes' | 'lets_pass' | 'turns' | 'sits' | 'gets_up' | 'leans' | 'steps_back' | 'looks_into' | 'crouches' | 'points' | 'takes'
  | 'puts' | 'hands_over' | 'receives' | 'drinks' | 'pays' | 'wipes' | 'pushes' | 'in_rain' | 'talks' | 'listens' | 'nods' | 'shrugs' | 'noise'
  | 'signs' | 'gets_in' | 'gets_out' | 'hears' | 'hat_brim' | 'notebook' | 'laces' | 'calendar' | 'compares' | 'heels' | 'map' | 'seeds' | 'chain'
  | 'no_watch' | 'two_arms' | 'stretches' | 'tyre' | 'greets' | 'tea_watched' | 'palm' | 'chalk' | 'nods_off' | 'fingers' | 'nearer'
  | 'feels_wall' | 'kicks' | 'straightens' | 'peers' | 'sighs' | 'startled'
  // Written for the story (`clips/story.ts`).
  | 'caught' | 'counts' | 'thermos' | 'rod' | 'touches_you' | 'drops' | 'handle' | 'tray' | 'shutter' | 'fiddles' | 'reads' | 'raps' | 'draws'
  | 'broom' | 'pats' | 'eats' | 'shoe' | 'boot' | 'fans';

/** And those that nobody has made yet. Whoever makes one takes it out of here, and whoever writes an act looks up there first. */
type Missing =
  /** The hand that isn't let go: how it comes, a second one on top, once more, and back into the pocket. */
  | 'handshake'
  /** Both arms full of white, and only the elbows free: over a floor, out of a car, and back into one. */
  | 'dress'
  /** Shoulders that shake, seen from behind. Later all of him. */
  | 'laughs'
  /** Sitting, hands on the knees, and nothing moves. */
  | 'cries';

/** Several acts are the same movement with something else in the hand. `world` is nobody's: light, weather, a car in the street, the cat. */
export type Clip = Made | Missing | 'world';

/** Which of them, for a movement that is several. Left out, it is the usual one. */
interface Hows {
  /** What a hand can say to somebody who hears nothing. */
  readonly signs: 'key' | 'nearly' | 'not' | 'ear' | 'wait' | 'rap';
  /** Behind a hand, and heard by everybody. */
  readonly talks: 'booms' | 'whispers';
  /** Three beats and a gap: with the whole hand, with both and softly; `four` come, or the gap doesn't. */
  readonly counts: 'hand' | 'both' | 'four' | 'lost';
  readonly thermos: 'lid' | 'offers' | 'again' | 'empty';
  /** A teaspoon does it too. */
  readonly rod: 'teeth';
  /** What it is that is touched, or done to you. */
  readonly touches_you: 'sleeve' | 'leads' | 'chest' | 'ear' | 'watch' | 'brow' | 'rod' | 'hand';
  readonly drops: 'crumbs';
  /** `once` shows how it is done. */
  readonly shutter: 'once';
  /** The small thing. `lamp` is overhead, `switch` within reach, `light` holds it up and shuts one eye, `bag` is where it might be. */
  readonly fiddles: 'wire' | 'watch' | 'label' | 'lamp' | 'nuts' | 'keys' | 'coin' | 'spanner' | 'hanky' | 'switch' | 'light' | 'bag';
  readonly reads: 'paper' | 'folds' | 'list';
  /** Chalk on a wall. `out`: a pencil, and he crosses it out. `dust`, `blows`: a finger. */
  readonly draws: 'out' | 'dust' | 'blows';
  readonly pats: 'seat' | 'roof';
  readonly eats: 'bread' | 'apple' | 'spoon';
}
type Asked = Clip | { readonly [K in keyof Hows]: `${K} ${Hows[K]}` }[keyof Hows];

export interface Act {
  readonly like: Clip;
  /** Which of them, for a movement that is several. */
  readonly how?: Hows[keyof Hows];
  /** Seconds, if nothing else ends it. */
  readonly takes: number;
  readonly sees: readonly string[];
  /** A row of the stock without words. What one sees stands there. */
  readonly row?: SceneId;
  /** Heard in the whole shop. */
  readonly loud?: true;
  readonly funny?: true;
  /** Nobody is there any more when it is over, and nobody comes back from it today without one of those that `comes`. */
  readonly leaves?: true;
  /** Out of sight, and back after a while. */
  readonly out?: true;
  /** From outside, or from wherever they have been: whoever has gone is here again. */
  readonly comes?: true;
  /** How somebody stands or sits when there is nothing to it. A view shows it, and nobody would mention it. */
  readonly pose?: true;
}

type Flag = 'loud' | 'funny' | 'leaves' | 'out' | 'comes' | 'pose';
const act = (asked: Asked, takes: number, sees: string | readonly string[], ...flags: Flag[]): Act => {
  const [like, how] = asked.split(' ') as [Clip, Act['how']];
  return { like, ...(how && { how }), takes, sees: typeof sees === 'string' ? [sees] : sees, ...Object.fromEntries(flags.map((one) => [one, true])) };
};
/** Something the stock has already. */
const row = (id: SceneId, asked: Asked, takes: number, ...flags: Flag[]): Act => ({ ...act(asked, takes, [], ...flags), row: id });

const SABRI = {
  /** While the shutter goes up: long enough for Hayri to be looked at, and no longer. */
  'sabri.heard nothing': act('sits', 9, '{who} sits on his chair with both hands on his knees, as if it had been somebody else.', 'pose'),
  'sabri.sits': act('sits', 20, ['{who} sits on his chair with both hands on his knees.', '{who} sits, and looks at your hands.'], 'pose'),
  'sabri.stands': act('stands', 6, '{who} stands where he can see your hands.', 'pose'),
  'sabri.says': act('talks', 3, '{who} looks straight at you.', 'pose'),
  'sabri.booms': act('talks booms', 3, ["{who} leans over to you, behind his hand.", "{who} makes a funnel of his hand, so that nobody else can hear it."]),
  'sabri.whispers': act('talks whispers', 3, ['{who} comes up close to your ear, and looks round to see who is listening.', '{who} says it out of the corner of his mouth, as one does in the cinema.']),

  // While an engine runs
  /** At the first start of a car, and at the first after you have been in there. */
  'sabri.palm': act('palm', 14, ['{who} lays his palm on the wing, and shuts his eyes.', '{who} puts his palm where the paint has gone. It has gone there on other cars as well.']),
  'sabri.palm again': act('palm', 9, ['{who} lays two fingers on the wing first, and then the whole hand.', "{who} has a hand on the wing, and his eyes on the calendar."]),
  'sabri.rings': act('tea_watched', 12, ['{who} watches the tea on the wing. There are rings in it.', '{who} has his nose over the glass on the wing, and drinks nothing.']),
  'sabri.sole': act('shoe', 10, '{who} takes one shoe off, and stands there in his sock.', 'funny'),
  'sabri.washer': act('peers', 9, 'A washer walks across the bench by itself, a hair at a time. {who} watches it. Before the edge he puts a finger in front of it.', 'funny'),
  'sabri.page shakes': act('reads paper', 14, '{who} leans the newspaper against the wing. Now all of page four is trembling. He reads it all the same.', 'funny'),
  'sabri.spoon': act('rod teeth', 9, '{who} has the bowl of a teaspoon between his teeth, and the handle on the wing. He takes it out when he sees you looking.', 'funny'),
  // While it is quiet
  'sabri.cold tea': act('drinks', 7, ['{who} drinks, makes a face, and pours the rest down the drain in the floor.', '{who} looks into his glass, and warms it with both hands. It is too late for that.', '{who} tips the glass, watches the leaf in it turn, and drinks round it.']),
  'sabri.paper': act('reads paper', 24, ['{who} reads the newspaper at the end of both his arms.', '{who} turns a page, and turns it back.', '{who} reads you, over the top of the newspaper.']),
  'sabri.wire': act('fiddles wire', 10, ['{who} pulls a bit of wire straight between two fingers, looks along it, and puts it with the others.', '{who} looks along a bit of wire at the lamp. He bends it a very little, and looks again.']),
  'sabri.sugar': act('tea_watched', 9, ['{who} holds a lump of sugar with one corner in the tea, and watches the tea climb.', '{who} breaks a lump of sugar in two on the edge of the table. One half goes back in the tin.']),
  'sabri.winds': act('fiddles watch', 10, '{who} winds his watch and holds it to one ear, and then to the other. Then he lays it against his forehead, and puts it away.', 'funny'),
  'sabri.label': act('fiddles label', 9, '{who} pulls a label off his thumb with the other thumb. Now it is on that one.', 'funny'),
  'sabri.fly': act('map', 8, 'A fly goes across the ceiling. {who} follows it with his whole head, as far as the gate.'),
  'sabri.salutes': act('greets', 8, '{who} raises two fingers to the other side of the street. Nobody is there. Then somebody comes out of the door over there, and raises two fingers.', 'funny'),
  'sabri.bulb': act('fiddles lamp', 9, '{who} unscrews the lamp over his bench, shakes it beside his ear, and screws it back in.'),
  'sabri.glasses': act('pats', 9, '{who} pats one pocket after the other. His glasses hang on the string round his neck.', 'funny'),
  'sabri.nuts': act('fiddles nuts', 18, ['{who} sorts nuts into tins with his thumb. He looks at you, not at them.', 'A nut falls into the wrong tin. {who} takes it out again, without looking.']),
  'sabri.hangs': act('puts', 8, ['{who} hangs a spanner back on its hook, and turns it, so that it looks the other way.', '{who} runs a finger along the spanners. At the gap it stops, and goes on.']),
  'sabri.dust': act('touches_you sleeve', 7, '{who} draws a finger along the bench, looks at it, and wipes it on your sleeve.', 'funny'),
  'sabri.post': act('feels_wall', 9, ['{who} has a hand on the iron post, as others have one on a banister.', '{who} touches the post in passing, and turns his head to the street.', '{who} leans his back against the iron post, and waits for something that comes up through his shoes.']),
  'sabri.tarp': act('wipes', 8, "{who} pulls the tarpaulin straight over the car in the dark bay. It was straight."),
  'sabri.cat': act('puts', 8, '{who} puts his saucer on the floor, and looks the other way until it is empty.'),
  'sabri.lunch': act('eats spoon', 22, '{who} takes an enamel tin apart, storey by storey. The top one he puts down on your side of the bench.'),
  'sabri.chews': act('eats bread', 16, ['{who} eats, and watches your spanner go round. His jaw goes round with it.'], 'funny'),
  'sabri.lips': act('listens', 9, ["{who} watches {owner}'s mouth. His own goes along, always a second too late."]),
  'sabri.dozes': act('nods_off', 26, "{who}'s chin is on his chest. One hand is on the floor beside the chair, flat."),
  'sabri.hums': act('sits', 14, '{who} hums, two notes, and always the same two. Nobody has told him.'),
  'sabri.leaf': act('calendar', 8, '{who} tears yesterday off the calendar, reads what is on the back of it, and puts it in his pocket.'),
  'sabri.string': act('fiddles wire', 12, '{who} undoes a knot with his teeth, winds up the string, and puts it with the strings.'),
  'sabri.button': act('fiddles', 14, '{who} sews a button on to his cardigan with wire.', 'funny'),
  'sabri.vice': act('puts', 9, '{who} gives the vice one drop of oil, and opens and shuts it until the drop has gone.'),
  'sabri.biscuits': act('takes', 7, '{who} opens a tin that says BISCUITS, looks in, and shuts it. It rattles.', 'funny'),
  'sabri.wall': act('draws out', 9, '{who} works something out on the wall with the stub of a pencil, steps back, and crosses it out.'),
  'sabri.cushion': act('takes', 7, '{who} lifts the cushion off his chair. There is a nut under it. He holds it up to the light, and puts it where nuts go.'),
  'sabri.file': act('fiddles', 12, '{who} files something very small, blows on it, and tries it with his thumb.'),
  'sabri.tyre leans': act('leans', 8, '{who} lets a tyre lean against him while he looks for the one under it. Then they stand there, the two of them.', 'funny'),
  // Because of what has just happened
  'sabri.shoe': act('kicks', 5, '{who} moves his foot a little to the left, and looks past it at the floor.'),
  'sabri.lifts': act('takes', 3, '{who} takes his tea off the wing.'),
  'sabri.crowded': act('touches_you chest', 4, '{who} lays one finger on your chest, and moves you a step back.', 'funny'),
  'sabri.looks up': act('turns', 3, ['{who} looks up.', '{who} raises his eyebrows, and goes on.']),
  'sabri.his glass': act('takes', 5, '{who} feels about for his glass on the wing, without looking. Then he sees it in your hand.', 'funny'),
  'sabri.sees you coming': act('turns', 3, ['{who} has looked up before you were in front of him.', '{who} looks at you for a while. Then he looks at the car.', '{who} has opened his mouth. He closes it again.']),
  'sabri.fans': act('fans', 5, '{who} fans the steam away with his newspaper, page four first.'),

  // What he thinks of it. Only from what gets as far as his hand.
  'sabri.waits': act('signs wait', 3, '{who} holds up a finger: wait.'),
  'sabri.tips': act('signs nearly', 3, "{who}'s hand tips from one side to the other: so-so."),
  'sabri.hurts': act('signs not', 3, '{who} pulls his mouth to one side, as if you had bitten on a spoon.', 'funny'),
  'sabri.counts': act('counts', 5, '{who} beats time with one finger. Now and then the finger stays up in the air.'),
  'sabri.counts again': act('counts hand', 6, 'Now {who} beats time with the whole hand. Where nothing comes it hangs there, open, as if somebody were to put something in it.'),
  /** And then there is no gap any more. */
  'sabri.counts to four': act('counts four', 6, "{who}'s finger comes down four times. He looks at it, and does it again from the beginning.", 'funny'),

  // Nobody says that it is right, and he least of all. It is quiet, and he is an old man with a glass
  'sabri.other hand': act('tea_watched', 6, "One of {who}'s hands is still on its way to the glass. He notices, and sends it on."),
  'sabri.paper again': act('reads paper', 10, '{who} goes back to his newspaper, and has to look for the line.'),
  'sabri.folds paper': act('reads folds', 5, '{who} folds his newspaper, once along and once across, and looks at the clock.'),

  // If you ask him
  'sabri.ear': act('touches_you ear', 4, '{who} taps his ear, and then yours.'),
  'sabri.lends': act('touches_you hand', 6, "{who} takes your hand, lays it on the wing where his was, and goes and sits down."),
  'sabri.turns key': act('signs key', 4, '{who} turns a key that is not there, and looks at you.'),
  'sabri.shows palms': act('fingers', 4, '{who} shows you both his palms. They have been black for fifty years.'),
  'sabri.taps card': act('raps', 4, '{who} knocks on the card on the wall with one knuckle.'),
  'sabri.follows': act('turns', 5, '{who} looks where you are looking, for just as long as you do, and then at you.', 'funny'),
  'sabri.pours': act('hands_over', 7, '{who} pours you a glass, pushes it over, and sits down as if that had been the question.'),
  'sabri.shuts eyes': act('signs ear', 5, '{who} shuts his eyes, points at them, and opens one to see whether yours are shut.', 'funny'),
  'sabri.shrugs': act('shrugs', 3, '{who} watches your mouth, and lifts one shoulder.'),
  'sabri.broom': act('hands_over', 5, '{who} puts the broom into your hand.', 'funny'),
  'sabri.owner': act('points', 4, '{who} points past you with his chin, at {owner}.'),
  'sabri.watch': act('touches_you watch', 6, '{who} takes a watch out of his waistcoat, and holds it to your ear. He does not take it away before your face has changed.'),
  'sabri.draws': act('draws dust', 8, '{who} draws a car into the dust on the bench, as a child would, and then somebody beside it, with very big ears.', 'funny'),
  'sabri.his chair': act('pats seat', 7, '{who} gets up, and pats the seat of his chair until you sit on it. It is still warm.'),
  'sabri.no fever': act('touches_you brow', 5, '{who} lays the back of his hand on your forehead, and shakes his head. No fever.', 'funny'),
  'sabri.not him': act('points', 5, '{who} points at the car, at you, and at himself, and at the last one he shakes his head.'),
  'sabri.breathes': act('signs wait', 5, '{who} breathes in slowly, with his hand flat on the air, and waits until you do it as well.'),

  'sabri.raps': act('signs rap', 3, ['Two raps on metal. {who} wants you.', 'Two raps. {who} has a knuckle on the wing.'], 'loud'),
  'sabri.knocks': act('signs rap', 3, '{who} knocks on the wood of his table, twice, and waits until you look up.', 'loud'),
  'sabri.raps back': row('sabri.raps.2', 'signs rap', 4, 'loud'),
  /** On every wing before it leaves. */
  'sabri.goodbye': act('signs rap', 5, ['{who} raps twice on the wing, and leaves his palm there until the car takes it away.', 'Two raps on the wing. {who} walks along with it for three steps.', 'Two raps. {who} looks at his palm afterwards.'], 'loud'),
  'sabri.goodbye anyway': act('signs rap', 5, '{who} raps twice on the wing, all the same.', 'loud'),
  /** In the evening, on the one that never answers. */
  'sabri.asks tarp': act('raps', 9, '{who} goes over to the car under the tarpaulin, raps twice on its wing, and lays his palm there. He waits.'),
  'sabri.pushes tarp': act('pushes', 11, '{who} goes round behind the car under the tarpaulin, lays both palms on it, and leans. It stays where it is.'),
  'sabri.sorry': act('stands', 6, '{who} looks at your hands, and not at your face.'),
  'sabri.turns away': act('turns', 8, '{who} turns his chair a little, and reads the back of the newspaper.'),
  'sabri.tape': act('looks_into', 7, '{who} feels the edge of the tape with his thumbnail. Then he goes back to his chair.'),
  'sabri.writes': act('chalk', 6, ['{who} crouches, and writes on the floor.', '{who} has a bit of chalk left, as big as a tooth. It is enough.']),
  'sabri.plate': act('draws', 6, ['{who} writes on the wall in chalk: the plate, the hour. There are a great many.', '{who} chalks up the plate and the hour, under the others.']),
  'sabri.goes to Vahit': act('goes', 5, '{who} puts the backgammon board under his arm, and is gone.', 'out'),
  'sabri.runs to Vahit': act('goes', 5, '{who} holds the backgammon board over his head, and is gone.', 'out', 'funny'),
  'sabri.back from Vahit': act('goes', 5, ['{who} comes back, stands the board against the wall, and looks at nobody.', '{who} is back. He is humming.'], 'comes'),
  'sabri.sits down': act('sits', 4, '{who} lets himself down on his chair.', 'pose'),
  'sabri.other glass': act('drinks', 5, "{who} drinks the tea you left on the bench. Then he sees that there are two glasses.", 'funny'),
  'sabri.stands up for it': act('gets_up', 5, '{who} gets up, and does up the top button of his cardigan.'),
  'sabri.room': act('takes', 6, '{who} gets up, and carries his chair and his tea as far to the side as a car needs.'),
  'sabri.floor palm': act('crouches', 7, '{who} bends down in the middle of a step, and lays his palm flat on the floor.'),
  'sabri.post rain': act('feels_wall', 8, '{who} stands at the iron post with his palm on it, and his head on one side.'),
  'sabri.points at you': act('points', 4, 'He is asked something. {who} points at you with his tea glass.'),
  'sabri.shelf': row('sabri.after.4', 'puts', 8),
  'sabri.other chair': row('sabri.after.6', 'puts', 7),
  'sabri.closer': act('nearer', 6, "{who} moves his chair one hand's width towards the pit, and sits down as if it had always stood there."),
  'sabri.hook': row('sabri.quiet.1', 'wipes', 8),
  'sabri.shares tea': row('sabri.quiet.2', 'hands_over', 7),
  'sabri.round your feet': row('sabri.quiet.5', 'broom', 10),
  'sabri.short leg': row('sabri.quiet.6', 'crouches', 8, 'funny'),
  'sabri.gives chain': act('hands_over', 6, '{who} puts the chain into your hand, as one gives somebody the lead of a dog, and goes for his jacket.'),
  'sabri.hangs chain': act('puts', 6, '{who} hangs the chain over its hook, where you will find it, and goes for his jacket.'),
  'sabri.calls you in': act('signs rap', 4, '{who} stands in the gate, raps twice on the post, and waits until you come in from the street.', 'loud'),
  'sabri.at the chain': act('stands', 6, '{who} stands by the chain with his jacket on, and looks at you, and then up.'),
  'sabri.pulls down': act('shutter', 6, 'Behind you somebody pulls the chain. {who} had got as far as the corner.', 'loud', 'funny', 'comes'),
  'sabri.takes you in': act('touches_you leads', 7, 'Somebody takes you by the sleeve. {who} had got as far as the corner. He walks you in under the shutter, and pulls the chain.', 'loud', 'funny', 'comes'),
  'sabri.goes home': act('goes', 6, '{who} takes his jacket off the nail, looks once round the shop as if he were counting, and goes.', 'leaves'),
  'sabri.goes without looking': act('goes', 6, '{who} has his jacket on already. This time he does not look round the shop. He looks at the pocket you have put the key in, and goes.', 'leaves'),
  'sabri.goes past nail': act('goes', 6, '{who} has his jacket on already. He goes past the nail as one goes past a dog that is asleep.', 'leaves'),
  'sabri.lamp': act('fiddles lamp', 8, '{who} switches off the lamp over the pit, looks at the dark, and switches it on again.'),
  'sabri.apple': row('sabri.quiet.9', 'hands_over', 7),

  // Things he gives you
  'sabri.gives rod': act('hands_over', 9, '{who} takes a long thin rod from behind the coats, wipes it on his sleeve from one end to the other, and holds it out to you with the handle first.'),
  'sabri.shows rod': act('rod', 6, '{who} sets the end of it behind his own ear, on the bone, and shuts his eyes.'),
  /** If you have had it in your hand since noon. */
  'sabri.takes rod': act('receives', 7, '{who} holds out a hand for the long rod, and gets it. He wipes your ear off it with his sleeve, from one end to the other.', 'funny'),
  'sabri.sets rod': act('touches_you rod', 8, '{who} turns your head to one side with two fingers, and sets the end of the rod behind your ear. Not in it. On the bone.'),
  'sabri.gives spanner': act('hands_over', 3, '{who} holds out a spanner to you. He has had it in his pocket.'),
  'sabri.gives rag': act('hands_over', 4, '{who} takes the rag out of your hand, and puts another one into it.'),
  'sabri.gives tea': act('hands_over', 5, '{who} puts a hot glass of tea into both your hands, and closes them round it.'),
  'sabri.gives key': act('hands_over', 7, '{who} feels about in his trouser pocket for a long time, and puts a key into your hand. It is warm.'),
  'sabri.hangs key': act('puts', 14, '{who} takes a key out of his trouser pocket, and shuts his fist round it. He looks at the fist for so long that somebody ought to say something. Then he hangs the key on the nail beside the chain.'),
  'sabri.takes down key': act('hands_over', 11, '{who} takes the key off the nail, and keeps it in his fist until it is warm. Then he puts it into your hand.'),
  'shop.key on nail': act('world', 5, ['The key to the shutter hangs on the nail beside the chain. It is cold.', 'The key hangs where it hung. It is a cold night in here for iron.']),
  // What he eats, and out of what
  'sabri.simit': act('eats bread', 7, '{who} eats a ring of sesame bread. What falls off he picks up with a wet finger, seed by seed, until the newspaper is clean.'),
  'sabri.beans': act('eats spoon', 7, '{who} eats beans out of a jam jar, with the spoon that is for the grease on other days. He has wiped it.', 'funny'),
  'sabri.melon': act('eats apple', 7, '{who} eats a melon out of a hubcap with his pocket knife. The seeds he lays along the rim.', 'funny'),
  'sabri.bread': act('eats bread', 7, "{who} dips yesterday's bread into his tea, and fishes half of it out again with a small spanner.", 'funny'),
  'sabri.soup': act('eats spoon', 7, '{who} sits by the stove with a spoon in his hand, and watches the lid of a small pot. When it dances he eats.'),
  'sabri.egg': act('eats apple', 7, '{who} peels an egg over the newspaper. He reads what is under the shell before he eats what was in it.', 'funny'),

  // First light
  'sabri.raps in the dark': act('signs rap', 3, 'Behind you, in the dark, two raps on metal.', 'loud'),
  'sabri.shows chain': act('shutter once', 5, 'Somebody goes past you, in slippers by the sound of it, takes hold of a chain, and pulls once. Then the chain is in your hand.'),
  'sabri.pulls': act('shutter', 5, 'He can wait for a long time, but not for this. Hand over hand, and the shutter goes up.', 'loud'),
  'sabri.tea on wing': row('sabri.opening.1', 'signs key', 7),
} as const satisfies Record<string, Act>;

const HAYRI = {
  'hayri.stands': act('stands', 8, ['{who} stands with his hat in both hands.', '{who} stands beside the car, a little out of the way.'], 'pose'),
  'hayri.says': act('talks', 3, '{who} takes half a step forward.', 'pose'),
  'hayri.nods': act('nods', 3, ['{who} nods to you.', '{who} lifts his hat a finger\'s breadth.']),
  'hayri.listens': act('hears', 6, ['{who} holds his head on one side.', '{who} holds his breath, and then has to let it go.', '{who} looks at the bonnet as one looks at a radio.']),

  // Waiting
  'hayri.hat': row('hayri.waits.5', 'hat_brim', 10),
  'hayri.empty glass': row('hayri.waits.6', 'stands', 14),
  'hayri.writes': act('notebook', 9, ['{who} looks at the clock, and writes down one word. He reads it over, and closes the pencil in the book.', '{who} licks the pencil, thinks, and writes nothing.', '{who} writes something, and looks out at the sky for the next column.']),
  'hayri.thermos': act('thermos empty', 8, ['{who} screws his thermos shut, turns it upside down, and holds a hand under it.', '{who} shakes the thermos beside his ear.']),
  'hayri.map': act('draws blows', 9, '{who} draws something into the dust on the bench with one finger. Four strokes. Then he blows it away.'),
  'hayri.shoe': act('heels', 6, ['{who} lifts his left shoe, sets it down again, and listens.', '{who} takes two steps on the spot, for the left shoe.'], 'funny'),
  'hayri.laces': act('laces', 11, ['{who} ties his laces again. They were tied. They are new.', '{who} puts one shoe on the step, and wipes something off the toe that is not there.']),
  'hayri.calendar': act('calendar', 13, ['{who} turns the calendar on the wall to the right month, looks at it, and turns it back to where it was.', '{who} reads the calendar with his hands behind his back.'], 'funny'),
  'hayri.broom': act('broom', 9, ['{who} carries the broom from one wall to the other.', '{who} carries the broom back.'], 'funny'),
  'hayri.lips': act('noise', 7, ["{who}'s lips do the noise without a sound. He shakes his head, and does it again, higher."], 'funny'),
  'hayri.bread': act('drops crumbs', 9, 'A sparrow stands in the gate. {who} takes a crust off half a loaf, looks round, and drops it by accident.'),
  'hayri.makes way': act('lets_pass', 5, '{who} steps aside for somebody. Nobody comes.'),
  'hayri.passenger door': act('handle', 5, ['{who} has a hand on the handle of the passenger door. He looks at the hand, and takes it away.']),
  'hayri.tail': act('wipes', 8, 'With a folded handkerchief {who} wipes the number plate, the 82 as well.'),
  'hayri.weighs': act('fiddles spanner', 6, '{who} weighs a spanner in his hand, and lays it back exactly where it was.'),
  'hayri.sits': act('sits', 16, ['{who} sits down on the front half of the chair.', '{who} sits with his knees together and his hat on them.']),
  'hayri.collar': act('in_rain', 6, '{who} turns up his collar, and turns it down again when you look.'),
  'hayri.looks out': act('stands', 10, '{who} stands in the gate and looks out, first left, then right, as if he had to cross.'),
  'hayri.coat': act('straightens', 7, '{who} looks at the sleeve of his coat against the light. There is a very small hole in it.'),
  'hayri.headlamp': act('straightens', 7, '{who} straightens his bow tie in the glass of a headlamp. The headlamp makes it very wide.', 'funny'),
  'hayri.edge': act('goes', 9, '{who} walks along the edge of the pit with his hands behind his back, heel to toe, and turns round at the end.'),
  'hayri.tins': act('reads list', 9, '{who} reads the tins on the shelf from left to right, with his lips. At one of them he goes back to the beginning.'),
  'hayri.washer': act('takes', 7, '{who} picks up a washer, looks for whoever has lost it, and lays it exactly on the corner of the bench.'),
  'hayri.peppermint': act('fiddles', 9, '{who} unwraps a peppermint so slowly that nobody could hear it. Everybody hears it.', 'funny'),
  'hayri.umbrella': act('puts', 7, '{who} hangs his umbrella on the vice, sees that it drips on the bench, and holds it out through the gate until it has finished.', 'funny'),

  // Because of what has just happened
  'hayri.floor': act('peers', 5, '{who} looks at the floor, and then under his own shoe.'),
  'hayri.steadies': act('palm', 5, '{who} lays a hand on the roof of the car, as one does with a dog at the doctor\'s.'),
  'hayri.mouths': act('nods', 5, 'It screams, and {who} nods at you with raised eyebrows: that one. That is the one.', 'funny'),
  'hayri.back': act('steps_back', 4, '{who} takes three steps back, and holds his hat in front of the bow tie.', 'funny'),
  'hayri.crowded': act('lets_pass', 4, '{who} takes a step back, and lifts his hat to you for it.'),
  'hayri.leans in': act('looks_into', 7, ['{who} comes a step closer, and looks at your hands with his own behind his back.', '{who} has bent down until his bow tie nearly touches the wing.']),
  'hayri.holds lamp': act('hands_over', 9, '{who} holds the lamp for you, and turns his face away, so that you have it all to yourself.'),
  'hayri.handkerchief': act('hands_over', 5, '{who} has a clean handkerchief in his hand already, folded in four.'),
  'hayri.guards': act('stands', 12, '{who} stands beside the open bonnet where you stood, and touches nothing. His hands are in the air a little, to show it.', 'funny'),
  'hayri.steps back to his place': act('goes', 4, '{who} is back where he was before you can see that he wasn\'t.'),
  'hayri.quiet': act('hears', 5, ['{who} does not move. He looks at the engine, and holds his hat still.', '{who} stands very still. Only the hat goes up and down a little.']),
  'hayri.breath': act('sighs', 4, '{who} lets go of a breath, and straightens his bow tie. It had not moved.'),

  // Tea
  'hayri.lid': act('thermos lid', 7, '{who} unscrews a thermos, and wipes the lid with his handkerchief, inside and out. He looks at it against the light, and wipes it once more.'),
  'hayri.offers': act('thermos offers', 8, '{who} pours, turns the handle round to your side, puts it on the wing, and looks at the calendar.'),
  'hayri.drinks it': act('drinks', 8, 'After a while {who} takes the lid from the wing, and drinks it himself. It must be cold.'),
  'hayri.wipes again': act('thermos again', 5, '{who} takes the empty lid from you, wipes it, and screws it on. He looks a little taller.'),
  'hayri.rim': act('takes', 7, '{who} holds the glass by the rim, with two fingers.'),
  'hayri.glass back': act('takes', 5, '{who} has the empty glass in his coat pocket already. One can see the rim.'),
  'hayri.lays book': act('puts', 4, '{who} lays a small notebook on the wing, open, straightens it, and takes a step away from it.'),
  'hayri.takes book': act('puts', 4, '{who} puts the notebook back into his breast pocket, and buttons it.'),
  'hayri.empty page': row('hayri.overhears.2', 'notebook', 6),

  // Hands
  'hayri.gives hand': act('handshake', 3, '{who} looks at his hand first, and then gives it to you.'),
  'hayri.other hand': act('handshake', 4, '{who} has laid his other hand on top as well. It is not a move. It is a habit.'),
  'hayri.wallet': act('pays', 4, '{who} looks into his wallet for longer than it takes.'),
  'hayri.drops money': act('drops', 4, '{who} holds the notes out over the floor, looks away, and opens his fingers.'),

  // Coming and going
  'hayri.arrives': act('gets_out', 7, ['{who} gets out, goes round to the other side of the car, stops at the passenger door, and comes back.', '{who} gets out, goes round to the passenger side, and has the handle in his hand before he remembers.'], 'comes'),
  'hayri.pushes': act('pushes', 8, '{who} pushes the car the last three metres with his shoulder, engine off, and says sorry to it.', 'funny', 'comes'),
  'hayri.with soap': act('goes', 6, '{who} comes in with something on his flat palm, and carries it as one carries an egg.', 'comes'),
  'hayri.no hello': act('stands', 9, 'The car stands out there with its nose to the street. {who} stands beside it, and does not come in.', 'comes'),
  'hayri.walks off': act('goes', 6, ['{who} goes off to the tea house. At the kerb he looks left, right, and left.', '{who} walks up and down out there with his hands behind his back, twelve steps each way.'], 'out'),
  'hayri.comes back': act('goes', 4, ['{who} is back. He has wiped his shoes.', '{who} comes in, and stands exactly where he stood before.'], 'comes'),
  'hayri.gets in': act('gets_in', 5, ['{who} gets in, does up his belt, undoes it, and does it up again.', '{who} gets in, and moves the mirror a hair\'s breadth.']),
  'hayri.four metres': { ...row('hayri.leaves.3', 'sits', 12, 'funny'), leaves: true },
  'hayri.drives off': act('sits', 8, ['{who} drives off, at walking pace, with both hands on the wheel. At the corner he indicates. There is nobody there.', '{who} drives off. His arm comes out of the window to say that he is turning left, and he turns left.'], 'leaves'),
  'hayri.drives home': act('gets_in', 6, '{who} gets into the car without a word, and reverses out over the gutter, a hand\'s breadth at a time.', 'leaves'),
  'hayri.walks home': act('goes', 6, '{who} goes home on foot, close to the wall.', 'leaves'),
  'hayri.towed in': { ...row('hayri.tow.1', 'gets_out', 9), comes: true },
  'hayri.towed off': act('gets_in', 8, '{who} asks the driver of the tow truck whether it is any trouble, and climbs up. The car goes out backwards, with its nose in the air, and he waves to it through the rear window.', 'leaves'),
  'hayri.leaves key': act('hands_over', 7, '{who} puts the key into your hand, and closes your fingers over it. From the corner he lifts his hat once more. It is for the car.', 'leaves'),
  'hayri.pushed off': act('pushes', 8, "{who} puts his hat on the driver's seat, and pushes. From behind it looks as if the hat were driving.", 'leaves', 'funny'),
  'hayri.hand out': act('receives', 6, '{who} holds out a hand for it, flat, as one does for a coin.'),
  'hayri.wraps': act('fiddles hanky', 7, '{who} wraps it in his handkerchief, corner over corner, and puts it in the pocket with the notebook.'),
  'hayri.sits car': act('sits', 9, '{who} sits down at the wheel, puts both hands on it, and looks straight ahead at the wall.'),
  'hayri.takes seed': act('seeds', 6, '{who} takes one seed with two fingers, thanks him for it, and gets it open at the third try.'),
  'hayri.keeps shell': act('notebook', 7, '{who} holds the shell, and finds nowhere for it. He puts it in his notebook, writes something beside it, and shuts the book.', 'funny'),
  'hayri.hears him': act('hat_brim', 4, '{who} looks into his hat.'),

  // First light
  'hayri.practises': act('noise', 4, 'Outside, in front of it, somebody clears his throat.'),
  'hayri.shoes': act('goes', 6, 'Two shoes come into the strip of light. They are polished, and the laces are new. The left one goes up and down once, to try it.'),
  'hayri.higher': act('heels', 5, 'The shoes stand on tiptoe.', 'funny'),
  'hayri.hush': act('startled', 5, 'Outside it is quiet at once. Then the two shoes come a step closer, and wait to see whether it happens again.', 'funny'),
  'hayri.caught': act('caught', 4, 'A man with a hat stands there with his mouth open for the next one. He closes it.', 'funny'),
  'hayri.hat in hands': act('hat_brim', 4, '{who} takes off the hat, and does not know which of his hands he needs now.'),
  'hayri.new noise': act('noise', 5, 'Outside somebody clears his throat. What comes then is not a belt.', 'funny', 'comes'),
} as const satisfies Record<string, Act>;

const FIKRET = {
  'fikret.stands': act('leans', 9, ['{who} leans on the post, one foot over the other.', '{who} stands there with his hands in his back pockets.'], 'pose'),
  'fikret.says': act('talks', 3, '{who} pushes his sunglasses up into his hair.', 'pose'),
  'fikret.nods': act('nods', 2, ['{who} gives you his chin.', '{who} lifts two fingers.']),
  'fikret.listens': act('hears', 5, ['{who} has stopped chewing.', '{who} has a seed between his teeth, and does not bite.']),

  // Waiting
  'fikret.shell': row('fikret.waits.5', 'seeds', 9, 'funny'),
  'fikret.seeds': act('seeds', 12, ['{who} cracks seeds, one after the other, without his hands.', 'Crack. {who} turns the shell round with his tongue, and has two halves on the tip of it.']),
  'fikret.counts': row('fikret.waits.7', 'pays', 9),
  'fikret.wrist': act('no_watch', 4, ['{who} looks at his wrist. There is a white stripe on it, and no watch.', '{who} looks at his wrist, and then up at the clock on the wall.'], 'funny'),
  'fikret.chain': act('chain', 7, '{who} bends down to a wing mirror, and lays the gold chain outside his shirt. Then inside. Then outside.', 'funny'),
  'fikret.tyre': act('tyre', 4, ['{who} kicks a front tyre, and looks round to see whether that told you anything.'], 'funny'),
  'fikret.mirror': act('wipes', 8, ['{who} breathes on the wing mirror, wipes it with his sleeve, and says something to the car. It is not for you.', "{who}'s lips are moving, close to the car. When you look he scratches his chin."]),
  'fikret.whispers': act('leans', 5, "{who}'s mouth is close to the wing mirror."),
  'fikret.pats': act('pats roof', 4, '{who} pats the roof twice, quickly, while nobody is looking.'),
  'fikret.pocket': act('fiddles bag', 13, 'From the door pocket of his car {who} takes what people have left behind: a comb, one glove, a small red shoe. The shoe he puts back.'),
  'fikret.rank': act('greets', 9, ['{who} stands in the gate. Somebody hoots, and he raises a hand without turning round.', '{who} looks up the street, to where the rank is, and counts something on his fingers.']),
  'fikret.stretches': act('stretches', 6, '{who} pushes both fists into the small of his back, and says nothing about it.'),
  'fikret.arms': act('two_arms', 5, '{who} holds his arms side by side, and pulls the sleeve down over the white one.'),
  'fikret.price list': act('reads list', 9, '{who} reads the price list on the wall, and moves his lips at one of the lines.'),
  'fikret.sits': act('sits', 15, ['{who} sits down the wrong way round, with his arms on the back of the chair.', '{who} sits, stretches his legs out, and draws them in when you come past.']),
  'fikret.roof': act('counts hand', 8, '{who} drums on the roof with three fingers. He leaves out one beat, and does it again, and leaves it out again.'),
  'fikret.roof again': act('counts both', 8, '{who} drums with both hands now, and very softly. Where the beat is missing he looks at the bonnet.'),
  'fikret.boot': act('boot', 7, '{who} opens the boot of his taxi, looks in, and shuts it. He does it once more, for the sound.'),
  'fikret.cloth': act('wipes', 9, '{who} wipes dead flies off the taxi sign, and puts the cloth in with the sunflower seeds.'),
  'fikret.shifts': act('stands', 5, '{who} changes feet. Now the left one lies over the right one.'),
  'fikret.sign': act('fiddles switch', 7, '{who} reaches in at his window, and the taxi sign on the roof goes on. Off. On. He leaves it on.'),
  'fikret.comb': act('straightens', 6, '{who} finds a comb in his back pocket, and does one side.', 'funny'),
  'fikret.coin': act('fiddles coin', 7, '{who} spins a coin on the bench, and claps his hand on it. He does not look what it is.'),
  'fikret.mat': act('wipes', 9, '{who} beats a rubber mat against the gatepost, and most of last week comes out of it.'),
  'fikret.rocks chair': act('peers', 7, "{who} rocks the customers' chair with one finger, and listens. It is the left leg at the back.", 'funny'),
  'fikret.yawns': act('stretches', 5, '{who} yawns, with all his teeth. One of them is gold.'),
  'fikret.pushups': act('stretches', 6, '{who} leans both hands on the bench, does it four times, and looks round to see who has counted.', 'funny'),

  // Because of what has just happened
  'fikret.floor': act('peers', 4, '{who} has stopped chewing. He looks at the floor, and lifts one shoe, and the other.'),
  'fikret.with it': act('hears', 5, 'It screams, and {who} holds one ear and points at it with the other hand.', 'funny'),
  'fikret.back': act('goes', 3, '{who} is at the gate already. He has saved the seeds.', 'funny'),
  'fikret.crowded': act('hands_over', 4, '{who} stays where he is, and offers you a seed, from very close.', 'funny'),
  'fikret.leans in': act('looks_into', 7, ['{who} leans over the other wing, his gold chain an inch above the engine.', '{who} watches your hands, and has a seed between his teeth that he does not crack.']),
  'fikret.your place': act('looks_into', 11, '{who} stands where you stood, with his hands in his pockets, and looks into the engine as one looks into a well.'),
  'fikret.back off': act('map', 3, "{who} is looking at the ceiling. There are sunflower shells where you stood."),
  'fikret.quiet': act('hears', 5, '{who} has stopped chewing, and does not dare to begin again.'),
  'fikret.breath': act('sighs', 4, '{who} breathes out, and a shell goes with it.', 'funny'),
  'fikret.stops drumming': act('counts lost', 6, "{who}'s fingers are on the roof. They come to the gap, and there isn't one. They stay up in the air.", 'funny'),
  'fikret.whistles': act('sighs', 3, '{who} breathes in through his teeth.'),

  // Hands
  'fikret.spits': act('handshake', 4, '{who} wipes his hand on his trousers, twice, and puts it out as if he were going to pull you over the table.'),
  'fikret.to the car': act('turns', 4, '{who} looks over his shoulder at his car, as if it could overhear you.'),
  'fikret.enjoys': act('stands', 3, ["{who} is enjoying himself. His ears are red.", '{who} shakes, and hums something.']),
  'fikret.slaps': act('pays', 4, ['{who} counts the notes out into your hand, one by one, and looks at you after each of them.', '{who} pulls a roll out of his shirt pocket, and wets his thumb.']),

  // Coming and going
  'fikret.arrives': act('gets_out', 7, ['A taxi stops half in the gate and half in the street. {who} gets out, leaves the door open and the engine running, and looks up at the sign.', 'The taxi comes in, a little too fast, and stops a hand from the bench. {who} gets out with a bag of sunflower seeds.'], 'comes'),
  'fikret.limps in': act('gets_out', 7, 'You hear it from the corner on: three, and a hole. A taxi jerks in at the gate. {who} shuts the door very gently, as if it were asleep.', 'comes'),
  'fikret.pushed in': act('pushes', 9, 'A taxi comes in backwards, without a sound. In front of it, with their sleeves rolled up, {who} and a gentleman with a briefcase.', 'funny', 'comes'),
  'fikret.towed in, dry': act('gets_out', 12, '{who} stays in the cab of the tow truck with the window up. The driver has got out long ago. Then he gets out as well.', 'comes'),
  'fikret.towed in': { ...row('fikret.tow.1', 'gets_out', 12), comes: true },
  'fikret.towed off': act('gets_in', 7, '{who} gets up into the cab of the tow truck, and the taxi goes after him on the hook. The sign on its roof is still on.', 'leaves'),
  'fikret.leaves key': act('puts', 6, '{who} lays the key on the wing, and goes home on foot, down the middle of the street, where he always drives.', 'leaves'),
  'fikret.pushed off': act('pushes', 7, '{who} pushes with his back, so that he can go on looking at you. Out in the street somebody he knows takes the other side.', 'leaves'),
  'fikret.patch': row('fikret.tow.2', 'puts', 6),
  'fikret.no hello': act('goes', 6, '{who} comes in and says nothing. It is the first time that you hear his shoes.', 'comes'),
  'fikret.walks off': act('goes', 5, ['{who} goes to see who is driving his fares. He walks as people walk who never do.', '{who} goes across for a tea, and takes the long way round, past his car.'], 'out'),
  'fikret.comes back': act('goes', 4, ['{who} is back, with somebody else\'s newspaper.', '{who} is back. He has bought more seeds.'], 'comes'),
  'fikret.gets in': act('gets_in', 4, ['{who} drops into the seat, and the springs know him.', '{who} gets in, and has the elbow out of the window before the door is shut.']),
  'fikret.hoots': { ...row('fikret.leaves.2', 'sits', 8, 'loud'), leaves: true },
  'fikret.drives off': act('sits', 7, ['{who} is out in the street before you have put the rag down. Somebody lets him in. He waves as if it had been the other way round.', '{who} drives off. At the corner somebody puts up a hand, and he stops.'], 'leaves'),
  'fikret.drives home': act('gets_in', 5, '{who} shuts the door, and this time not gently. The taxi is in the street, and then it is not.', 'leaves', 'loud'),
  'fikret.walks home': act('goes', 5, '{who} walks out into the street and stops the first taxi. It is somebody he knows. He gets in at the back.', 'leaves'),
  'fikret.hand out': act('receives', 5, '{who} holds out his hand for it, and moves the fingers.'),
  'fikret.weighs it': act('fiddles light', 6, '{who} holds it up against the light, shuts one eye, and puts it in his shirt pocket with the cigarettes.'),
  'fikret.offers seeds': act('hands_over', 5, '{who} holds the bag out to Hayri Bey without looking at him.'),
  'fikret.moves feet': act('heels', 3, "{who} looks down at his shoes, and turns them round to you, one after the other.", 'funny'),
  'fikret.sees him': act('signs ear', 5, '{who} has put a hand on his own ear, and looks at the old man.'),
} as const satisfies Record<string, Act>;

/** People who come once, and whoever comes past. No name in here means one of them in particular. */
/** Nilgün on the one day, her father, and what the street does when a bride stands in number fourteen. */
const FEAST = {
  'street.wedding': act('world', 8, "Round the corner comes a noise like a kitchen falling downstairs, and it does not stop falling. In front of it drives a white Keklik with a ribbon over the bonnet. Where the number was it says: WE'RE HAPPY.", 'loud'),
  /** As soon as it stands it is quiet. */
  'street.wedding stops': act('world', 5, 'The car stops in the gate. So does the noise. Somewhere a sparrow finishes what it was saying.'),
  'street.wedding stops, rain': act('world', 5, 'The car stops in the gate. So does the noise. Now one hears the rain again.'),
  'bride.steps out': act('dress', 9, 'Out of the car comes a shoe. Then a hand that looks for something to hold on to. Then a great deal of white, for a long time, and when all of it is out there is a bride in it. She holds it up out of the dust with both arms.', 'comes'),
  'bride.steps out, rain': act('dress', 9, 'Out of the car comes a shoe. Then a hand that looks for something to hold on to. Then a great deal of white, for a long time, and when all of it is out there is a bride in it. She holds it up out of the puddles with both arms.', 'comes'),
  'father.sits': act('cries', 7, 'In the back seat sits an old man in a dark suit, with a flower in his buttonhole. He is crying, as quietly as one can.', 'comes'),
  'bride.says': act('talks', 3, '{who} says it as one speaks through a pane: straight at you.', 'pose'),
  'bride.quiet': act('dress', 5, "{who} does not move. The dress takes a moment longer.", 'pose'),
  'bride.nods': act('nods', 2, '{who} nods, as to the next one in the queue.', 'pose'),
  'father.says': act('talks', 3, '{who} says something to the seat in front of him.', 'pose'),
  'father.stands': act('sits', 9, '{who} sits in the back, and looks straight ahead.', 'pose'),

  // While you work
  'bride.holds': row('bride.waits.1', 'dress', 10),
  'bride.rustles': act('straightens', 6, 'There are bank notes pinned to the front of the dress, one under the other. When {who} breathes in, they rustle.'),
  'bride.counts': act('pays', 9, '{who} counts the notes on the front of her dress with one finger, from the bottom to the top. Then from the top to the bottom. It comes to the same.', 'funny'),
  'bride.veil': row('bride.waits.6', 'sighs', 5, 'funny'),
  'bride.chair': act('stands', 7, "{who} goes once round the customers' chair, as one goes round a car one can't afford, and stays on her feet.", 'funny'),
  'bride.clock': act('compares', 5, ['{who} looks at the clock over the bench. Her lips move.', '{who} looks at the clock, and nods to it, as to somebody who is always punctual.']),
  'bride.card': act('wipes', 7, "{who} bends down in front of the car, as far as the dress lets her, and wipes a splash off WE'RE HAPPY with her elbow."),
  'bride.stork': act('shoe', 8, '{who} has taken one foot out of its shoe, and stands on the other one. After a while she changes over.', 'funny'),
  'bride.today': act('calendar', 7, '{who} looks for today on your calendar, and finds it.'),
  'bride.prices': act('reads', 9, '{who} reads your price list under her breath. Then once more, slower.', 'funny'),
  'bride.window': act('feels_wall', 9, '{who} lays her glove flat against the side window. After a while a hand lays itself against it, from inside.'),
  'bride.lifts': act('dress', 4, "{who} lifts the dress a hand's breadth higher."),
  /** It runs, and it stands. */
  'bride.accuses': act('hears', 6, "{who} listens. It runs, and it doesn't do it. She looks at the car as one looks at a child when there are visitors.", 'funny'),
  'bride.bus': act('calendar', 6, '{who} has turned to the calendar, and talks to that.'),
  'bride.bus again': act('stands', 6, '{who} looks out through the gate, as if one could see it from here.'),
  'bride.ring': act('fiddles', 9, '{who} pulls off one glove, finger by finger, and holds her hand up to the lamp. There is a ring on it. She turns it until it has got the light.'),
  'sabri.pocket': act('stands', 9, '{who} looks at it. Then his hand goes into his trouser pocket, and stays in there.'),
  'father.cries': act('cries', 12, ['{who} looks straight ahead over the front seats, as if he were driving. It runs down into his collar.', '{who} folds his handkerchief so that there is a dry bit on top.']),
  'father.clutch': act('sits', 8, "{who}'s left foot goes down on the floor mat, slowly, and comes up again. The right hand puts something into second."),
  'father.pane': act('wipes', 8, 'The back window has steamed up from inside. {who} wipes a hole into it as big as a coin, sees that it is still a garage, and nods.', 'funny'),
  'father.ashtray': act('fiddles', 9, "{who} pulls out the ashtray in the door. There is a child's hair slide in it. He pushes the ashtray in again."),
  'father.key': act('fiddles', 8, '{who} has a car key in his hand, the other one. He turns it a quarter to the right, in the air, and back.'),

  // Whoever has been round the car
  'sabri.to the wall': act('laughs', 9, '{who} has been once round the car. Now he stands with his face to the wall, and his shoulders shake.'),
  'sabri.back to the wall': act('laughs', 6, '{who} turns round, sees your face, and turns back to the wall.', 'funny'),
  'sabri.eyes': act('wipes', 6, '{who} wipes his eyes with the rag. It is the one for the axles.', 'funny'),
  'sabri.laughs': act('laughs', 9, '{who} can see her laughing. He sits down, and now he laughs too, and one can hear it. It sounds like something that has not been started for years.'),
  /** She has seen your mouth move, and so has he. */
  'sabri.left over': act('stands', 7, '{who} looks at your mouth. There is still some laughing in his face, and it does not know where to go.'),
  'father.laughs': act('laughs', 8, '{who} has wound down the window, and looks back along the car. He has to laugh. The crying does not stop for that.'),
  'cat.tink': act('world', 6, ['Tink. That was somewhere behind the car. Then nothing, as when somebody is thinking about it. Tink.', "Tink, tink. The cat isn't on the chair."]),
  'cat.dress': act('world', 7, 'Something moves under the hem of the dress, goes once round in there, and comes out at the back. It is the cat.', 'funny'),
  'seref.stops': act('tray', 8, '{who} comes in with the tray, sideways, round the back of the car, as always. There he stops. He puts the tray down on the floor, very carefully, and goes out again.', 'comes', 'leaves', 'funny'),
  'street.apron': act('world', 5, 'Out in the street somebody laughs into an apron.', 'funny'),
  'seref.passport': act('tray', 7, '{who} is back, with a face like the photograph in a passport. He puts down one glass after the other, and looks at nobody.', 'comes', 'funny'),
  'street.both arms': act('world', 8, ['Under the awning over there three children do a noise, with both arms. One of them falls over with it.', 'The three over there are still doing it. They have got a bucket now.'], 'funny'),
  'street.one metre': act('world', 7, 'Over there a woman sweeps the pavement, the same metre for the third time. She is not looking at the broom.', 'funny'),
  'cengiz.whitest': act('stands', 8, "Over there the man in the white coat stands behind his glass door. It is the first day on which he isn't the whitest thing in the street.", 'comes', 'leaves', 'funny'),

  // Gloves, pins and four o'clock
  'bride.stamped': act('peers', 6, '{who} takes her hand back, and looks at it. On the white glove there is one now, black, with all its fingers.'),
  'bride.unstamped': act('peers', 6, '{who} takes her hand back, and looks at the glove, first the one side, then the other. It is as white as before.'),
  'bride.few holes': act('straightens', 7, 'Where the note was there are two pinholes in the white. {who} strokes them flat with her thumb.'),
  'bride.six holes': act('straightens', 7, 'Where the notes were there are six pinholes in the white. {who} strokes them flat with her thumb.'),
  'bride.many holes': act('straightens', 7, 'Where the notes were the white is full of pinholes, from the top to the bottom. {who} strokes them flat with her thumb.'),
  'bride.looks at it': act('straightens', 5, '{who} puts her head on one side, and looks at how it sits on you.'),
  'bride.four': act('compares', 5, '{who} looks at the clock over the bench, at you, and at the clock.'),
  'bride.folds in': act('dress', 9, '{who} gets in behind the wheel, and pulls the dress in after her, metre by metre. The last bit is handed to her from the back seat.', 'funny'),
  'bride.leaves key': act('dress', 7, '{who} picks up the dress, looks once at the car, and goes, on foot, in those shoes.', 'leaves'),
  'father.goes along': act('goes', 6, "{who} gets out of the back, shuts the door as one shuts it on somebody asleep, and goes after her.", 'leaves'),
  'bride.off': act('sits', 7, '{who} drives off. A bit of white has stayed outside, in the door, and waves to you as far as the corner.', 'leaves'),
  'father.off': act('sits', 6, 'In the back window a hand goes up, with a handkerchief in it.', 'leaves'),
  'street.takes tins': act('world', 9, 'Tangır-tungur-tangır, up the street and round the corner. After that one can hear where the town hall is.', 'loud'),
  'sabri.plate, happy': act('draws', 6, "{who} chalks up the plate and the hour, under the others. The plate is called WE'RE HAPPY."),

  // At six
  'street.hooting': act('world', 8, 'Somewhere a car hoots. Then another one. Then so many that one could walk on it.', 'loud'),
  'street.hooting, far': act('world', 9, 'Somewhere on the other side of the town cars hoot, a great many of them. One waits for it to come nearer. It goes along there, and gets less.', 'loud'),
  'sabri.one finger': act('feels_wall', 7, '{who} has his palm on the iron post. He holds up one finger: wait.'),
  'street.convoy': act('world', 9, 'They come round the corner at walking pace, one behind the other, nineteen of them, with their lamps on and a hand on the horn. In front goes a white Keklik.', 'loud'),
  'street.convoy, tins': act('world', 9, 'They come round the corner at walking pace, one behind the other, nineteen of them, with their lamps on and a hand on the horn. In front goes a white Keklik, and behind the white Keklik go five tins.', 'loud'),
  'street.convoy, steam': act('world', 9, 'They come round the corner at walking pace, one behind the other, nineteen of them, with their lamps on. Nobody hoots any more. In front goes a white cloud, and in the cloud goes a white Keklik, and one cannot hear its engine.'),
  'street.convoy, nothing': act('world', 9, 'They come round the corner at walking pace, one behind the other, nineteen of them, with their lamps on. Nobody hoots any more. In front goes a white Keklik, and one cannot hear its engine.'),
  'bride.hangs out': act('noise', 8, 'Out of the window of the white Keklik hangs {who}, as far as the dress lets her.', 'comes', 'loud'),
  'bride.waves': act('greets', 8, 'An arm comes out of the window, white up to the elbow, and waves.', 'comes'),
  'bride.waves, stamped': act('greets', 8, 'A white glove comes out of the window, and waves. There is a hand on it, a black one, with all its fingers.', 'comes'),
  'father.waves': act('greets', 7, 'In the back seat somebody waves with a handkerchief. One can see from here that it is wet.', 'comes'),
  'bride.pushes': act('pushes', 10, 'Two white gloves lie on the boot lid. {who} pushes, in the dress, with her head down. One of her shoes stands in the middle of the street behind her.', 'comes'),
  'bride.pushes, stamped': act('pushes', 10, 'Two white gloves lie on the boot lid. {who} pushes, in the dress, with her head down, and on one of the gloves a black hand pushes with her. One of her shoes stands in the middle of the street.', 'comes'),
  'father.wheel': act('sits', 8, "At the wheel sits an old man in a dark suit, with both hands on it. He isn't crying.", 'comes'),
  /** You had said so. */
  'bride.laughs': act('laughs', 7, '{who} has seen you in here. She laughs so much that she has to stop pushing.', 'comes'),
  'bride.looks over': act('turns', 7, 'At the gate she lifts her head, and looks in at you, for as long as a step takes. Then she looks at the boot lid again.'),
  /** Whoever goes out there. */
  'bride.makes room': act('pushes', 9, "{who} moves over by two hands' breadth, and doesn't look up. The boot lid is cold, and wet, and goes better now.", 'comes'),
  'bride.makes room, dry': act('pushes', 9, "{who} moves over by two hands' breadth, and doesn't look up. The boot lid is warm, and goes better now.", 'comes'),
  'sabri.pushes too': act('pushes', 9, '{who} is out there already. He puts his palm on the boot lid, beside the gloves, and goes along as far as the corner.', 'out'),
  'sabri.back from the corner': act('goes', 6, '{who} comes back, wipes his palm on his trousers, and sits down.', 'comes'),
  'street.convoy goes': act('world', 8, 'The last one has a broom tied to it instead of a number. They go round the corner, and the hooting goes on over the roofs for a while.'),
  'street.convoy goes, on foot': act('world', 8, 'They go round the corner. Out of the last car somebody jumps, picks up the shoe, and runs after them with it.'),
  'bride.throws': act('greets', 7, 'The arm comes out once more, and throws something over the roof, backwards. It turns over twice in the air, and lands on the ground in front of number fourteen.', 'comes'),
  'sabri.picks up': act('takes', 9, '{who} goes out, bends down, and has flowers in his hand. He looks up the street with them. Nobody comes back.'),
  'sabri.no vase': act('puts', 10, '{who} holds the flowers over the bench, and the bench is black. He holds them over his stool. He looks into a tin with bolts in it.', 'funny'),
  'sabri.lays flowers': act('palm', 14, '{who} goes over to the car under the tarpaulin, and lays the flowers on it, where the bonnet must be. He lays his palm down beside them, and leaves it there.'),
  'sabri.pin': act('straightens', 7, '{who} has seen what is pinned to your pocket. He puts it straight.'),
  'street.flowers': act('world', 8, "In the morning something white lies in the strip of light under the shutter. Flowers, and in between them a card: WE'RE HAPPY."),
} as const satisfies Record<string, Act>;

const OTHERS = {
  'any.stands': act('stands', 9, ['{who} stands beside the car, on one leg and then on the other.', '{who} stands with both arms folded.'], 'pose'),
  'any.says': act('talks', 3, '{who} turns to you.', 'pose'),
  'any.nods': act('nods', 2, '{who} nods.', 'pose'),
  /** When there are no other words left for it today. */
  'any.comes': act('goes', 4, '{who} comes in.', 'pose', 'comes'),
  'any.goes': act('goes', 4, '{who} goes.', 'pose', 'leaves'),
  'any.goes out': act('goes', 4, '{who} goes out.', 'pose', 'out'),
  'any.listens': act('hears', 5, ['{who} listens, with a hand on the car.', '{who} listens, and looks at you and not at the engine.']),
  'any.sees you': act('listens', 4, ['{who} has turned round to you. Then to the car again, as if it were its turn.', '{who} looks up, sees that it is you, and puts one foot in front of the other again.']),
  'any.breath': act('sighs', 4, ['{who} lets go of a breath.', '{who} has put the bag down, for the first time.']),
  'any.sits': act('sits', 16, ['{who} sits down, and moves the chair a little, away from the tyres.', '{who} sits with a bag on both knees.']),
  'any.clock': act('compares', 4, ['{who} looks at the clock over the bench.', '{who} looks at the clock, and at the street.']),
  'any.keys': act('fiddles keys', 6, '{who} turns a ring with one key on it round and round.'),
  'any.engine': act('looks_into', 7, '{who} looks into the engine, with both hands behind the back.'),
  'any.street': act('stands', 9, ['{who} looks out through the gate.', '{who} stands in the gate, and lets the street in past one shoulder.']),
  'any.calendar': act('calendar', 10, '{who} reads the calendar, and counts something off on it.'),
  'any.sleeve': act('straightens', 5, '{who} finds a black spot on one sleeve, and rubs it bigger.', 'funny'),
  'any.tarp': act('turns', 6, '{who} looks at the thing under the tarpaulin, and then at Sabri Usta, and asks nothing.'),
  'any.cat': act('crouches', 7, '{who} bends down to the cat. The cat looks at the wall.'),
  'any.floor': act('peers', 4, '{who} looks at the floor.'),
  'any.quiet': act('hears', 5, '{who} does not move.', 'pose'),
  'any.crowded': act('steps_back', 3, '{who} takes a step back, and looks at the step.'),
  'any.back': act('steps_back', 3, '{who} steps back, further than one has to.'),
  'any.shows': act('fiddles bag', 6, '{who} looks for something in a bag, and finds something else.'),
  'any.price list': act('reads list', 9, '{who} reads the price list on the wall, and then looks away from it.'),
  'any.spanners': act('peers', 6, '{who} touches one of the spanners on the wall with a fingertip, and all of them move.'),
  'any.wipes hands': act('wipes', 6, '{who} wipes both hands on a handkerchief. They have not touched anything.', 'funny'),
  'any.pit': act('peers', 6, '{who} looks down into the pit, and holds on to the car with one hand.'),
  'any.soles': act('peers', 5, '{who} smells something, and looks at the soles of both shoes.', 'funny'),
  'any.hums': act('sighs', 7, '{who} hums the beginning of something, and then the beginning again.'),
  'any.window': act('wipes', 6, '{who} wipes a round hole in the dust on the rear window, and looks through it at the back seat.'),
  'any.arrives': act('gets_out', 6, ['{who} gets out, and looks at the number over the gate, and at a bit of paper.', '{who} gets out, and shuts the door twice.'], 'comes'),
  'any.asks sabri': act('talks', 5, '{who} goes past you, to the old man, and begins to tell him what the car does.', 'funny'),
  'any.turns to you': act('turns', 4, '{who} looks at the glass, along it, and at you.'),
  'any.pushed in': act('pushes', 8, 'The car comes in without a sound, and three people behind it. Two of them only happened to be going this way.', 'comes'),
  'any.towed in': act('gets_out', 8, '{who} gets down from the cab of the tow truck, and looks at the car on the hook, as one looks at somebody in a hospital bed.', 'comes'),
  'any.stays outside': act('stands', 6, '{who} stands in the gate, just where it is still raining, and looks at you.'),
  'any.stays in the gate': act('stands', 6, '{who} stands in the gate, with one foot in here, and looks at you.'),
  'any.gets up': act('gets_up', 4, ['{who} gets up, and comes over.', '{who} has seen that the pit is empty.']),
  'any.no hello': act('gets_out', 6, 'A car stops out there, with its nose to the street. {who} gets out, and shuts the door before looking up.', 'comes'),
  'any.on foot': act('goes', 5, '{who} comes in on foot, with a key in one hand.', 'comes'),
  'any.walks off': act('goes', 5, '{who} goes out into the street, and looks back twice.', 'out'),
  'any.comes back': act('goes', 4, '{who} is back.', 'comes'),
  'any.hand': act('handshake', 3, '{who} puts out a hand.', 'pose'),
  'any.pays': act('pays', 4, ['{who} counts it out, and looks for the last coin in another pocket.', '{who} puts the notes into your hand, and closes your fingers over them, so that they stay there.']),
  'any.gets in': act('gets_in', 4, ['{who} gets in.', '{who} gets in, and moves the seat back to where it was.']),
  /** For a car that won't. */
  'any.tries it': act('sits', 5, '{who} sits down at the wheel, turns the key, and listens to what comes of it.'),
  'any.towed off': act('gets_in', 7, '{who} climbs into the cab of the tow truck, and the car comes along behind, with its nose in the air.', 'leaves'),
  'any.pushed off': act('pushes', 7, '{who} puts a shoulder to the door post, and the car goes out as it has come in, without a sound.', 'leaves'),
  'any.drives off': act('sits', 6, ['{who} drives off.', '{who} drives off, and brakes once at the corner, to try it.'], 'leaves'),
  'any.drives home': act('gets_in', 5, ['{who} gets into the car, and does not look for the belt.', '{who} shuts the door, opens it, takes in the end of a coat, and shuts it again. Then the car is gone.'], 'leaves'),
  'any.leaves key': act('puts', 6, '{who} lays the key on the bench, goes as far as the gate, and comes back to look whether it is still there.', 'leaves'),
  'any.walks home': act('goes', 5, '{who} looks at the car, at you, and at the clock, and goes home on foot.', 'leaves'),
  'any.leaves': act('goes', 5, '{who} goes, without looking round.', 'leaves'),
  'any.hand out': act('receives', 5, '{who} holds out a hand for it.'),
  'any.crosses': act('goes', 5, '{who} comes across the street with empty hands, and stops at the edge of the light.', 'comes'),
  'any.shakes again': act('handshake', 5, ['{who} looks at the two hands, and shakes them once more.', '{who} looks from the hands to you, and back to the hands.']),
  'any.hand back': act('handshake', 5, '{who} takes the hand back, looks at it, and puts it in a pocket.', 'funny'),
  'any.looks in': act('peers', 4, ['{who} looks in round the post of the gate.', '{who} stops in the gate, on the way from one corner to the other.'], 'comes'),
  'any.said so': act('shrugs', 3, ['{who} lifts one hand, and lets it drop.', '{who} looks at you, and waits for you to remember.']),
  'any.waits for you': act('stands', 6, ['{who} stands there a moment longer than one has to.', '{who} looks at you, and then at your hands, and waits.']),
  'any.goes on': act('goes', 4, '{who} goes on.', 'leaves'),
  'street.slows': act('world', 6, 'A car you know drives past, and slows down in front of the gate.'),
  'street.hoots': act('world', 5, 'Out there a car hoots, twice, short, and is gone.', 'loud'),

  // Şeref, and why he is here
  'seref.brings': act('tray', 8, 'In the gate stands somebody all legs, in a white apron. A round tray hangs from his hand on three chains, with five glasses on it. He turns sideways past the car, and not a drop goes over.', 'comes'),
  'seref.comes': act('tray', 6, ['{who} comes in with the tray, sideways, as if there were always a car in the way.', 'Three chains, one tray: {who}. It swings, and the tea does not.'], 'comes'),
  'seref.puts': act('tray', 6, '{who} stands one glass beside the old man, one at your place, picks up two empty ones that nobody has seen, and clicks something in his apron pocket.'),
  'seref.glass': act('tray', 4, '{who} puts a glass down where a hand will find it.', 'comes'),
  /** The second time on one day. */
  'seref.only a hand': act('tray', 5, ['A hand comes round the gatepost and puts a glass down on the bench. The rest of {who} is out in the street.', 'There is a glass on the bench. Of {who} one sees a heel, and the end of a tray.'], 'comes', 'leaves'),
  'seref.strokes': act('draws', 4, 'Two strokes in chalk on the doorpost. There are a good many there already.'),
  'seref.stays': act('tray', 4, '{who} has put the glass down. He could go now. He turns the tray once on its chains.'),
  'seref.hand': act('handshake', 4, '{who} has put the tray down, and lays his own hand on top of both of yours.', 'comes'),
  'seref.goes': act('tray', 4, ['{who} is gone, and the empty glasses with him.', '{who} goes. One hears the chains as far as the kerb.'], 'leaves'),
  'seref.no hello': act('tray', 4, '{who} puts the glass down without a sound, and does not look at you.', 'comes'),

  // Doktor Cengiz, from over there
  'cengiz.wipes': act('wipes', 8, 'Across the street a man in a white coat stands behind his glass door, and wipes his fingers one by one. There is nothing on them.', 'comes'),
  'cengiz.looks': act('stands', 7, 'Over there the man in the white coat has come out as far as his step. He looks at your sign, and then at his own.', 'comes'),
  'cengiz.waves': act('greets', 5, ['The white coat across the street lifts a hand to you, and means it.', 'Over there the glass door is being held open for somebody. The white coat nods to you over their head.'], 'leaves', 'comes'),
  'cengiz.goes in': act('goes', 3, 'The glass door over there closes by itself, slowly, and without a sound.', 'leaves'),
} as const satisfies Record<string, Act>;

/** What nobody does: the light, the street, the cat, and a machine or two. */
const PLACE = {
  'shop.dark': act('world', 5, 'It is dark. Under the shutter lies a strip of light as thin as a string, and in it the dust goes up and down.'),
  'shop.card': act('world', 5, 'You have a card in your hand. One can just read it by the strip: SHOP TO HAND OVER. MUST HAVE EARS. Sabri Usta, 7th Street, No. 14.'),
  'shop.knee': act('world', 4, 'It rattles. The light comes in as far as your knees, and with it two shoes, two turn-ups, and a hat held by the brim.', 'loud'),
  'shop.belt': act('world', 4, 'Once more. A pullover, a bow tie, and all the dust there is.', 'loud'),
  'shop.up': act('world', 5, 'The last pull. The shutter rolls up into its drum, GOOD AS NEW goes with it, letter by letter, and the whole street comes in.', 'loud'),
  'shop.pump on': act('world', 14, 'Next door the compressor starts. One would have to shout now.', 'loud'),
  'shop.pump off': act('world', 3, 'The compressor stops.'),
  'shop.hammer': act('world', 12, 'Two doors down somebody is beating a wing flat. Tang, tang, and a small one. Tang, tang, and a small one.', 'loud'),
  'shop.hammer stops': act('world', 5, 'The hammer two doors down has stopped after the second tang. Everybody waits for the small one.', 'funny'),
  'shop.small one': act('world', 2, 'Tang.', 'funny'),
  'shop.squeak': act('world', 6, ['The sign over the gate squeaks once, and thinks better of it.']),
  'shop.drip': act('world', 5, 'It drips through the roof, into the bucket. Then beside the bucket.'),
  'shop.bucket': act('world', 5, 'Somebody has put a bucket under it long ago. It is standing exactly right.'),
  'shop.sun': act('world', 7, 'The square of sun from the skylight has got to the edge of the pit. Your spanners in it are too bright to look at.'),
  'shop.dust': act('world', 6, 'In the light under the roof the dust stands still.'),
  'shop.afternoon': act('world', 8, 'The square of sun goes across the floor, climbs up the tarpaulin, and goes out at the top. Nobody else comes.'),
  'shop.grey afternoon': act('world', 8, 'It gets no darker for a long time, and then it is dark in the corners. Nobody else comes.'),
  'shop.wet afternoon': act('world', 8, 'The bucket fills up. Somebody ought to empty it, and then somebody has. It gets dark an hour too early.'),
  'shop.evening': act('world', 7, 'The light comes in flat now, under the edge of the shutter, as far as the back wall. Every nut on the floor has a shadow.'),
  'shop.evening, no sun': act('world', 7, 'Over the way they switch on the lamp. In here it is the lamp or nothing.'),
  'shop.last light': act('world', 6, 'The strip of light on the floor gets thinner. Then there is only the lamp.'),
  'shop.shutter down': act('world', 5, 'The shutter comes down, and the street goes out, from the top.', 'loud'),
  'shop.hat': act('world', 6, 'There is a hat on the chair.'),
  'shop.seeds': act('world', 5, 'There is a bag of sunflower seeds on the bench, folded over twice.'),
  // The hours between: how late it is, without a clock
  'street.pavement': act('world', 6, 'Over there somebody washes the pavement with a bucket. When they get to the one end, the other end is dry.'),
  'street.noon': act('world', 6, 'One shutter after the other comes down half-way. The street smells of onions, and there is nobody in it.'),
  'street.siesta': act('world', 6, 'The tea house has carried its chairs into the shade. Then it has carried them into the other shade.', 'funny'),
  'street.school': act('world', 6, 'School is out. For as long as it takes to kick a tin from one end of the street to the other, nobody can hear anything.', 'loud'),
  'street.umbrella': act('world', 6, 'Two people go to the tea house under one umbrella. After a while one of them comes back with it, for the third.'),
  'street.gutter': act('world', 6, 'The gutter has got as wide as a step. People take a run-up.', 'funny'),
  'street.up again': act('world', 6, 'The shutters over there go up again, one after the other. Behind each of them somebody yawns.'),
  'shop.noon': act('world', 6, 'The square of sun has got as far as the iron post. The post stands on its own shadow.'),
  'shop.grey light': act('world', 6, 'The skylight has had the same grey in it since this morning. Only the glass on his table has got empty.'),
  'shop.dark corners': act('world', 6, 'In the corners one can read no labels any more. Somebody switches on the lamp over the bench, and it is Sabri Usta.'),
  'shop.stove': act('world', 6, 'The square of sun from the skylight lies on the stove. One would think that somebody had lit it.'),
  'shop.climbs': act('world', 6, 'The square of sun has gone over the pit and over your spanners, and has begun to climb the wall.'),
  'shop.long shadow': act('world', 6, 'The shadow of the iron post has got as far as the bench, and has bent over the edge of it.'),
  'shop.plop': act('world', 5, 'This morning the bucket said plink. Now it says plop.', 'funny'),
  'shop.plink': act('world', 5, 'Somebody has emptied the bucket. It says plink again.'),
  'shop.leaf': act('world', 3, ['A leaf off the calendar.', 'Another leaf.', 'A leaf. It sticks a little.']),
  'gap.gap': act('world', 5, 'The shutter doesn\'t go down all the way. There is a gap as high as a hand is long, and through it one sees the street: tyres, shoes, a dog.'),
  'shop.glass empty': act('world', 4, 'Your tea is where you left it. The glass is empty.', 'funny'),

  'cat.chair': act('world', 9, ['The cat has got the customers\' chair.', 'The cat lies on the customers\' chair, with one paw over the edge, like somebody who has paid.']),
  'cat.washes': act('world', 8, ['The cat washes one leg, and forgets it in the air.', 'The cat begins to wash, thinks of something, and sits there with her tongue out.'], 'funny'),
  'cat.bonnet': act('world', 8, 'The cat lies down on the warm bonnet of the car nobody is working on, and shuts her eyes.'),
  'cat.jumps': act('world', 3, 'The cat is gone. One sees only where she was.', 'funny'),
  'cat.watches': act('world', 7, 'The cat sits at the edge of the pit, and looks down as one looks at television.'),

  // The street, while nobody is looking
  'street.ball': act('world', 9, 'A ball rolls in under the car, and lies there. In the gate stands a boy, and looks at the ceiling.'),
  'street.ball gone': act('world', 5, 'When you look again there is no ball, and no boy. There are two hand prints in the dust.'),
  'street.handcart': act('world', 8, ['Out there somebody goes by with a handcart, and a wardrobe on it, and in the mirror of the wardrobe goes your shop.']),
  'street.dogs': act('world', 7, ['The two dogs from the gate come past, in step. At number fourteen they look in.', 'The two dogs again, in step. This time only one of them looks in.']),
  'street.lorry': act('world', 6, ['A lorry goes by. The spanners on the wall say something quietly, one after the other.', 'Something heavy goes by. Everything on the wall answers it, and the glass on the bench last.']),
  'street.wrong way': act('world', 8, 'A car drives past, stops, reads the numbers, and reverses past again. It was number forty-one.'),
  'street.quinces': act('world', 7, 'A woman with a net full of quinces stops at the gate, looks at the car in here, shakes her head, and goes on.', 'funny'),
  'street.boys': act('world', 7, 'Two boys go by. One of them does an engine, the other one does the gears.', 'funny'),
  'street.radio': act('world', 7, 'Somewhere over the roofs a radio plays half a song.'),
  'street.takes': act('world', 9, ['You hear it as far as the park. Then you hear the park.', 'It goes up the street, round the corner, and gets small. You notice that you were holding your breath.']),
  'street.takes noise': act('world', 9, ['You hear it as far as the corner. And round the corner. And after that still.', 'It goes up the street, and one could draw its way on a map without looking.']),
  'street.takes limp': act('world', 8, 'You hear it go: three, and a hole, three, and a hole. At the corner it is only the hole.'),
  'street.silence': act('world', 6, 'Out there somebody shuts a door. Otherwise nothing.'),

  // Weeks, through the gap under the shutter
  'gap.shoes': act('world', 4, 'Two polished shoes come along the pavement, stop in front of the gap for as long as it takes to read a sign, and go on.'),
  'gap.taxi': act('world', 4, 'Four tyres, and over them a stripe of yellow squares: a taxi. It is in a hurry.'),
  'gap.limps': act('world', 4, 'You hear it before you see it: three, and a hole. Four tyres go by, and slow down in front of the gap.'),
  'gap.cream': act('world', 4, 'Cream-coloured door sills, at walking pace. Behind them half the street, at walking pace.', 'funny'),
  'gap.stands': act('world', 4, 'A front wheel you know, at the kerb, and beside it two shoes. They stand there until it gets dark.'),
  'gap.dogs': act('world', 4, 'Eight paws, in step.'),
  'gap.ball': act('world', 4, 'A ball rolls into the gap, and is stuck. A small hand gets it out.'),
  'gap.broom': act('world', 4, 'A broom goes by from left to right. Shortly after that, all the dust from right to left.', 'funny'),
  'gap.white': act('world', 4, 'White trouser legs. They stand there for a while. One foot taps.'),
  'gap.leaves': act('world', 4, 'Leaves blow in, brown ones. Yesterday they were green.'),
  'gap.tray': act('world', 4, 'Two very long legs, and beside them something round that swings on three chains.'),
  'gap.tow': act('world', 4, 'Double tyres, slowly, and a hook. It has something on it that you know. It doesn\'t stop.'),
  'gap.pushes': act('world', 4, 'Four tyres that turn without an engine, and behind them two shoes that push.'),
  'gap.cloud': act('world', 4, 'The street is grey all day. Nobody has a shadow.'),

  // Rain
  'rain.first': act('world', 6, 'On the tin roof, one drop. Then one somewhere else. Then nobody can count them any more.'),
  'rain.roof': act('world', 9, ['It drums on the roof. In the gate hangs a curtain of water.', 'It rains so hard that the other side of the street has gone home.']),
  'rain.eases': act('world', 7, 'It has got quieter on the roof. One hears the gutter now, and somebody else\'s radio.'),
  'tow.light': act('world', 6, 'A yellow light goes round on the wet wall opposite. Then on your ceiling.'),
  'tow.stops': act('world', 7, 'The tow truck stops in front of the gate. The hook ticks on its chain. The engine is switched off, and there is only the rain.', 'loud'),
  'tow.sets down': act('world', 7, 'The chain runs out. A car you know stands in your shop, and drips.', 'loud'),
  'tow.goes': act('world', 6, 'The tow truck drives off. The yellow light goes round your walls once more, and takes its time.'),
  /** The same without a drop of rain. */
  'tow.light, dry': act('world', 6, 'A yellow light goes round on the wall opposite. Then on your ceiling.'),
  'tow.stops, dry': act('world', 7, 'The tow truck stops in front of the gate. The hook ticks on its chain. The engine is switched off, and the whole street looks somewhere else.', 'loud'),
  'tow.sets down, dry': act('world', 7, 'The chain runs out. A car you know stands in your shop, and does nothing.', 'loud'),
  'tow.comes for it': act('world', 6, 'Double tyres stop at the gate. The hook comes down again.', 'loud'),
} as const satisfies Record<string, Act>;

const TABLE = { ...SABRI, ...HAYRI, ...FIKRET, ...FEAST, ...OTHERS, ...PLACE };
export type ActId = keyof typeof TABLE;
export const ACTS: Readonly<Record<ActId, Act>> = TABLE;
