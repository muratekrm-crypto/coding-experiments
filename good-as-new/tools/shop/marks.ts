/**
 * What the lamp finds on things, as size, colour, shape and place, and never what it is. Everything old
 * has marks, so whatever is healthy gets its own from `USUAL`, told in the same tone: whoever wants to
 * know which sort it is has to lean in, wipe it or bend it, and make up their own mind.
 */
import type { Sign } from '../../src/sim/index.ts';

/** From an arm's length, close up, and once it has been wiped, turned over or bent. */
export type Mark = readonly [far: string, close: string, handled: string];

/** Just showing, and plain to see. */
export const SIGNS: Record<Sign, readonly [Mark, Mark]> = {
  glazed: [
    ['one edge a shade brighter than the back', 'The brighter part begins at the edge and is as wide as a matchstick.', 'It stays bright under the rag, and a nail slides over it.'],
    ['both sides bright as a wet street', 'You can nearly see the lamp in it, from one end to the other.', 'It stays like that under the rag, and a nail finds nothing to hold on to.'],
  ],
  frayed: [
    ['a few threads standing up along one edge', 'They are as long as an eyelash, four or five of them.', 'You bend it, and they lie down and stand up again. Behind them it is whole.'],
    ['threads hanging from the edge', 'Some are as long as a finger, and where they come from there is a step.', 'You bend it, and the step opens and shows more threads.'],
  ],
  perished: [
    ['fine lines where it bends, like on the back of a hand', 'They run side by side, a hair apart, and end where it is straight again.', 'You bend it, and each line opens by a hair. It is dull inside.'],
    ['lines all over, close together, and something greyish about it', 'They cross each other like dry mud. Some are deep enough for a shadow.', 'You bend it. It is stiff, it creaks, and the lines gape.'],
  ],
  split: [
    ['a dark line across it, as long as a fingernail; could be a wrinkle', 'It begins and ends in nothing, and is a little wider in the middle.', 'You bend it, and the line opens. It is dark in there.'],
    ['a dark line, as long as a thumb', 'Its two sides are not quite at the same height.', 'You bend it, and you could put a coin into it.'],
  ],
  cracked: [
    ['a line as fine as a hair, as if drawn with a hard pencil', 'It has two corners in it, and gets thinner towards one end.', 'It is still there after the rag, and the nail stops at it for a moment.'],
    ['a dark line from one edge to the other', 'It is as wide as a sheet of paper is thick, and jagged.', 'The two sides of it move against each other when you press.'],
  ],
  furred: [
    ['a little greenish white along one edge', 'It is dry, stands up like frost, and is no wider than a match.', 'Some of it stays on the rag. What is left sits in the gap.'],
    ['a greenish white crust, thick as a finger', 'It goes all the way round, and in under the edge.', 'It crumbles under the rag, and there is more of it below.'],
  ],
  sooty: [
    ['a grey-black film', 'It is thinner at the rim, and dull.', 'It comes off on the rag. What is under it is light brown.'],
    ['black from top to bottom, dull as velvet', 'It lies thick enough to hide the edges.', 'Your thumb is black. Where it was, a stripe of metal shows.'],
  ],
  corroded: [
    ['a few pale spots, the size of lentils', 'They are dull, and a little lower than what is round them.', 'The rag takes the dust out of them. The dents stay.'],
    ['pale and pitted, with white dust in the pits', 'Some of the pits run into each other.', 'Under the rag more dust comes, and the pits get deeper.'],
  ],
  worn: [
    ['edges a little rounder on one side than on the other', 'The rounder side is brighter as well.', 'You turn it over: that side has seen more than the other.'],
    ['clearly less of it on one side than on the other', 'The low side is smooth and bright, and ends in a lip.', 'You turn it over and lay a nail on the lip. It catches.'],
  ],
  burnt: [
    ['a brown edge, as wide as a match', 'The brown gets darker towards the middle, and the surface there is rough.', 'The rag brings off a little. The brown stays, with small bumps in it.'],
    ['a black place, as wide as a fingertip', 'The edge of it is eaten out in a curve.', 'It is hard and rough, and in the middle there is something missing.'],
  ],
  holed: [
    ['a black dot, the size of a pinhead', 'It is quite round, and nothing shines in it.', 'It is still black after the rag.'],
    ['a black spot you could put a pencil in', 'Its edge is thin and turned a little inwards.', 'After the rag you see something behind it.'],
  ],
  clogged: [
    ['grey fluff and small wings', 'They sit in every third gap or so.', 'You hold it against the lamp. Light comes through in stripes.'],
    ['grey felt from edge to edge', 'Here and there a wing sticks out of it.', 'You hold it against the lamp, and hardly any light comes through.'],
  ],
  gone: [
    ['a notch in the ring inside, as wide as a nail', 'The two ends of the notch are smooth, and the ring beside it is flat.', 'You run a finger round: soft, soft, edge, nothing, edge, soft.'],
    ['a bright groove where one would look for a ring', 'There is a crumb of something black in it.', 'You run a finger round: metal, all the way.'],
  ],
  torn: [
    ['a gap at the edge, as long as a fingernail', 'It is narrow, and looks lighter inside than outside.', 'You bend it, and the gap runs a little further.'],
    ['two ends, and air between them', 'They would fit each other, if somebody held them together.', 'Both ends are rough, and lighter inside.'],
  ],
  bent: [
    ['one side a little higher than the other', 'The higher side has a soft dent behind it.', 'You turn it against the light. It isn\'t straight, by the width of a nail.'],
    ['a corner that points somewhere else', 'Where it turns off, the paint has come away.', 'You turn it against the light. It is out by a thumb.'],
  ],
  bulged: [
    ['a little thicker in the middle than at the ends', 'It begins gently, a hand from the end.', 'Your fingers go round the ends and not quite round the middle.'],
    ['a swelling as big as half an egg', 'The surface over it is smoother than the rest.', 'It gives under the thumb, and comes back.'],
  ],
  greasy: [
    ['a dark smear that shines a little', 'It has dust in it, and begins at the edge.', 'The rag takes it off and gets heavy.'],
    ['a dark ring, thick and shining', 'It is soft, and has fluff and sand in it.', 'Two rags later there is metal under it.'],
  ],
  rusty: [
    ['a reddish bloom at the edges', 'It is as fine as flour.', 'The rag turns brown. What is under it is smooth.'],
    ['red-brown all over', 'It lifts off in scales, and there are more scales below.', 'A scale comes off on the rag, as big as a coin.'],
  ],
};

const RUBBER: readonly Mark[] = [
  ['a line along the whole length of it, straight as a ruler', 'It stands up a little, and is as fine as a thread.', 'You bend it, and the line bends with it. It doesn\'t open.'],
  ['a darker ring round one end, as wide as a fingernail', 'The ring is smooth, and has a small step on one side.', 'You bend it there. It is springy, and nothing moves in the ring.'],
  ['a fold on the inside of the bend, as long as a finger joint', 'It is dull, and ends in two small creases.', 'You bend it straight, and the fold is gone. You let go, and it is there again.'],
  ['a grey bloom, thicker underneath', 'There are finger marks in it, and they aren\'t yours.', 'It wipes off, and it is black and smooth under it.'],
  ['a short scratch, lighter than the rest', 'It is as long as a match, and quite straight.', 'You bend it. The scratch stays as it is, a scratch.'],
];
const METAL: readonly Mark[] = [
  ['a thin line all the way round, a little darker', 'It is quite even, and as wide as a sheet of paper is thick.', 'The rag takes some of the dark out of it. The line stays, straight as a ruler.'],
  ['a brownish shadow on one side', 'It ends in a soft curve, like tea on a cloth.', 'It comes off on the rag. There is plain metal under it.'],
  ['a dent the size of a lentil', 'It is bright at the bottom, with old dirt round it.', 'A nail goes in and out of it. It is just as deep as it looks.'],
  ['numbers in yellow chalk, half gone', 'The first is a 4 or a 9.', 'Now they are on the rag.'],
  ['a dull patch, as big as a stamp, among something that shines', 'It has three straight sides.', 'After the rag it is still dull, and quite smooth.'],
  ['two bright scratches, side by side', 'They are as far apart as the jaws of a spanner.', 'They stay under the rag. A nail hardly feels them.'],
];
const TIN: readonly Mark[] = [
  ['a wave along one edge', 'It is as long as a hand, and catches the lamp twice.', 'You press on it. It gives, and comes back with a small click.'],
  ['a brown spot with a blue rim', 'It is as big as a coin, and smooth.', 'It stays under the rag. The tin is as thick there as elsewhere.'],
  ['grey dust, with a clean stripe in it', 'The stripe is as wide as a finger.', 'It comes off, and it is all one colour under it.'],
];
const GLASS: readonly Mark[] = [
  ['a fine line near the edge', 'It runs along with the edge, all the way round.', 'The nail glides over it. It is only in the light.'],
  ['two specks, side by side', 'They are as small as poppy seeds.', 'The rag takes one of them. The other is inside.'],
];
const SPARK: readonly Mark[] = [
  ['a faint brown ring', 'It is as wide as a match, and even all round.', 'It stays under the rag, and is quite smooth.'],
  ['light brown in one place, like milky coffee', 'Towards the edge it gets a little darker.', 'Hardly anything comes off on the rag.'],
  ['a worn place, where printing used to be', 'You can still read half a letter.', 'It is as smooth there as beside it.'],
];
const WATER: readonly Mark[] = [
  ['a pale edge on one seam, as long as a match', 'It is dry, and as fine as a line of chalk.', 'It comes off on the rag, and the seam under it is even.'],
  ['two pale drops that have dried', 'They are round, and quite flat.', 'They come off on the rag, and leave nothing.'],
];
const TREAD: readonly Mark[] = [
  ['small stones between the blocks', 'Five or six, and one of them is green glass.', 'You pick out the glass. There is nothing under it.'],
  ['fine short lines above the rim', 'They are as long as a nail, and all run the same way.', 'You press beside them with the thumb. They don\'t open.'],
];

/** What nothing at all is the matter with looks like this. */
export const USUAL: Record<string, readonly Mark[]> = {
  wiper: [RUBBER[0]!, RUBBER[4]!], hose: [...RUBBER, WATER[0]!], fuel_hose: RUBBER, vac_pipe: RUBBER, brake_hose: RUBBER, hanger: RUBBER, mount: RUBBER, lead: [...RUBBER, SPARK[2]!],
  belt: [
    ['white letters along the back, half gone', 'The second half says 875.', 'You bend it backwards. The letters bend with it, and that is all.'],
    ['one side a little lighter than the other', 'The lighter side is dusty.', 'The dust comes off on the rag, and both sides are the same dull black.'],
    ['a small notch every hand\'s breadth, on the inside', 'They are all alike.', 'You bend it backwards. The notches open and shut, and nothing stands up from them.'],
  ],
  plug: SPARK, dist_cap: [...SPARK, ...GLASS], rotor: SPARK, points: [SPARK[0]!, METAL[1]!], coil: [SPARK[2]!, METAL[4]!], distributor: METAL,
  lamp: GLASS, shield: TIN, trim: TIN, plate: TIN, panel: TIN, door: TIN, cover: [...TIN, METAL[3]!], air_box: TIN, tank: TIN,
  radiator: [...WATER, ['a row of bent fins, as wide as a thumb', 'They all lean the same way.', 'You straighten two of them with a nail.']], rad_cap: [...WATER, METAL[0]!], water_pump: [...WATER, ...METAL], housing: [...WATER, ...METAL], thermostat: WATER,
  clamp: [['a greenish spot by the bolt, the size of a lentil', 'It is flat, and doesn\'t go in under the edge.', 'It comes off on the rag. What is under it shines.'], METAL[2]!, METAL[5]!],
  wheel: TREAD,
  mat: [['a heel-shaped place, darker than the rest', 'It is where a heel would be.', 'You lift the corner. There is sand under it.']],
  seat: [['a seam that has been sewn twice', 'The second thread is a little redder.', 'You press on it. It holds.']],
};
export const ANY: readonly Mark[] = METAL;
