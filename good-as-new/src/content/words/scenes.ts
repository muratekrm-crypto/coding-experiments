/**
 * What is said without the rules having raised it: waiting, watching, small talk, and everything of
 * Sabri's. Whoever builds a scene picks by the note. Most of these are good once.
 *
 * `says` is a bubble, `chalk` is written on the floor or on a wing, and `does` has no words at all:
 * then the note says what they do.
 */
import type { PersonId } from '../../sim/people/types.ts';
import { fill } from './fill.ts';
import { mentioned, note, untag } from './pick.ts';
import type { About, Mood, Spoken, Tag, Told } from './types.ts';

export interface Scene {
  readonly who: PersonId;
  readonly how: 'says' | 'chalk' | 'does';
  readonly say: string;
  readonly tags: readonly Tag[];
  readonly mood: Mood;
  /** When it fits, and what goes with it. */
  readonly note: string;
}

type Row = readonly [say: string, note: string, mood?: Mood, how?: Scene['how']];

const TABLE = {
  // ---- Hayri Bey -----------------------------------------------------------------------------
  /** Under and behind the shutter, before there is a game. */
  'hayri.opening': [
    ['Cıyk. … Cıyk-cıyk.', 'Outside, the shutter still down. He is rehearsing.', 'quiet'],
    ["No. Higher. | … Cıyk. #joke", 'Still outside, to himself.', 'quiet'],
    ['Tuesday, ten past two.', 'The shutter is up. He was caught with his mouth open, and closes it.'],
    ["You're new. I'm not. | Hayri.", 'Once you stand opposite each other. He holds his hat in both hands.', 'warm'],
    ['Is it all right?', 'It has been started for the second time, and is quiet. Then it is your turn to say something.', 'quiet'],
    ["On the floor, I believe. | Don't look at me. I only teach maps. #joke #maps", 'The first money of the day, and of your life here.', 'warm'],
  ],
  'hayri.waits': [
    ["Don't mind me. I'm reading your calendar. It's from the year before last. #joke", 'He has been standing at the office wall.'],
    ["I'm not in a hurry. I haven't been in a hurry for seven years.", 'You have looked up at him.'],
    ['Is that chair for customers, or is it for the cat? #joke', 'The cat is on it.'],
    ["I've moved your broom. It was going to fall. | It might have been going to fall. #joke", 'Long wait.'],
    ['', 'He turns his hat once round by the brim, and looks at the lining as if something were written there.', 'quiet', 'does'],
    ['', 'He sits with both hands round the empty glass.', 'quiet', 'does'],
  ],
  'hayri.watches': [
    ["What is that one for? | You can tell me when you've finished.", 'You pick up a tool.'],
    ['It has a lot of insides, for such a small car. #joke', 'The bonnet has just gone up.'],
    ["You've laid them all out in order. I'd have mixed them up.", 'Parts lie in a row.', 'warm'],
    ['Has something broken? | I can go outside, if that helps.', 'Something has slipped or fallen.'],
    ['Did that hurt? I have a clean handkerchief.', 'You have knocked your knuckles.', 'warm'],
  ],
  'hayri.talks': [
    ["This whole town is an old lake. That's why the quinces are so good.", 'While you work with your hands.', 'warm'],
    ['Thirty-eight years I drew the Black Sea on the blackboard. Four strokes. #school', 'While you work. His hand does it in the air.', 'warm'],
    ['My wife drove. I had the map. | We never got lost, and we never agreed. #joke #wife', 'While you work.', 'warm'],
    ['The baker cuts the loaf in half for me now. I never asked. #baker', 'Late, when it has been quiet for a while. Nothing should follow it.', 'sad'],
    ["The right-hand seat is still where she had it. I don't need the room. #wife", 'You are sitting in his car, or have moved the seat.', 'sad'],
    ["The river is low this year. They've found a bicycle in it. #joke", 'While you work.'],
    ['I taught the mayor. He still thinks north is uphill. #joke #school', 'Any time.', 'sly'],
    ["At ten past two there used to be a train. | Now I'm the only one on time. #joke", 'Early afternoon.'],
  ],
  'hayri.tea': [
    ["If you hold it up to the light you can see whether it'll rain. | No, not really. #joke", 'He has the glass and nobody has spoken.', 'warm'],
    ["I'll take the glass back to the tea house myself.", 'On leaving.', 'warm'],
  ],
  /** After `sabri.aloud.1`. */
  'hayri.overhears': [
    ["It's all right. He thinks he's whispering. | He's quite right, too. #joke", 'Straight after Sabri has told the street why he comes.', 'warm'],
    ['', 'He opens the notebook, looks at an empty page for a while, and closes it again.', 'quiet', 'does'],
  ],
  'hayri.leaves': [
    ['Kolay gelsin. | I nearly said see you tomorrow.', 'He drives off, all well.', 'warm'],
    ["I'll go now. | … Yes. Now I'll go. #joke", 'He has paid, the engine runs, and he is still standing there.', 'warm'],
    ['', 'He raises his hat through the window, drives four metres, stops, and closes the window.', 'warm', 'does'],
  ],
  'hayri.tow': [
    ['', 'He gets down from the cab backwards, one shoe at a time, and thanks the driver.', 'sad', 'does'],
    ["Good day. | I'm sorry it's so late.", 'The first thing he says beside the hook, before anything about the car.', 'sad'],
  ],

  // ---- Fikret --------------------------------------------------------------------------------
  'fikret.waits': [
    ["How long is this going to be, because I've told somebody four o'clock.", 'Two minutes after the handshake.', 'cross'],
    ["There's shells on your floor, I think some of them are mine. #joke #seeds", 'He has been leaning on the post.', 'sly'],
    ["I've read your calendar, both pages, and the card with the number for coal.", 'He has been to the office wall and back.'],
    ['Somebody at the rank is driving my fare to the airfield right now. #rank', 'A long wait.', 'cross'],
    ['', 'He cracks a seed, looks for somewhere to put the shell, and puts it in his own pocket.', 'plain', 'does'],
  ],
  'fikret.watches': [
    ['Is that supposed to come off like that, or did it just come off? #joke', 'Something has come off.', 'sly'],
    ["I'd have taken the bigger one, but I'm only the one who pays. #joke", 'You have picked up a spanner, the right one.', 'sly'],
    ["Sabri used to hum when he did that, I don't know if he knew.", 'You have worked in silence for a while.'],
    ["You clean it before you put it back, I've not seen that often.", 'You have cleaned something nobody asked about.', 'warm'],
  ],
  'fikret.talks': [
    ["Took a man to the airfield, and he'd forgotten why, so we had soup. #joke #passenger", 'While you work.', 'warm'],
    ["This arm has been to the sea, the other one's only heard about it. #joke", 'While you work. He holds them side by side.', 'sly'],
    ["A couple got in engaged, and by the bridge they weren't, so who pays? #joke #passenger", 'While you work.', 'sly'],
    ["People forget the driver's there, so I know things about this town, you wouldn't… #passenger", "You haven't answered his last three stories."],
    ["I've been up since five, and I've still got the last bus to meet.", 'It has got late.', 'quiet'],
    ["What do they call you? | I'm going to say Kulak, that means ear, and then they all will. #joke", 'Second visit. From here on the street does.', 'warm'],
  ],
  /** After `sabri.aloud.2`, with your hand still in his. */
  'fikret.overhears': [
    ["He can't hear himself, and I can, and so can the whole street. #joke", 'Straight after Sabri has given him away. His feet move.', 'sly'],
    ["Somebody tell him he's shouting, and don't you tell him, he'll only shout back. #joke", 'Any time Sabri has been loud about him.', 'sly'],
  ],
  'fikret.leaves': [
    ["Kolay gelsin, and if anybody asks for me, I'm at the station.", 'He drives off, all well.'],
    ['', 'Two short blasts of the horn, and a shell out of the window.', 'warm', 'does'],
  ],
  'fikret.tow': [
    ['', 'He stays in the cab of the tow truck with the window up. The wipers go. Then he gets out.', 'quiet', 'does'],
    ['', 'No seeds. He puts what is left of the patch on your bench, exactly in the middle.', 'quiet', 'does'],
    ["No tea. | I've got something to say first.", 'You have reached for the bell to the tea house.', 'quiet'],
  ],

  // ---- Sabri Usta ----------------------------------------------------------------------------
  'sabri.raps': [
    ['', 'Two raps on metal. He wants you.', 'plain', 'does'],
    ['', 'Two raps, a pause, one more. He has seen you see it.', 'warm', 'does'],
  ],
  'sabri.opening': [
    ['', 'Behind you, two raps. He gets up, stands his glass on the wing, points at you, then at the key.', 'plain', 'does'],
    ["HE'S BEEN OUT THERE SINCE SEVEN. LET HIM DO HIS NOISE. #joke", "The compressor has just stopped, and he hasn't noticed. Hayri Bey hears every word.", 'loud'],
    ["I don't need you clever. | I need you quiet.", 'Before you turn the key.'],
    ["What does it say? | Don't tell me. Listen.", 'The engine runs, and his palm lies on the wing.'],
    ['Good. Now find out why.', 'You have found where it comes from.'],
    ['Thirteen. | And not too tight.', 'Your first bolt. He holds out the spanner.'],
  ],
  /** He can't judge his own volume. The compressor runs, he whispers; it stops, he booms. */
  'sabri.aloud': [
    ['HE ONLY COMES BECAUSE THE HOUSE IS EMPTY. GIVE HIM TEA.', 'Hayri Bey stands two metres away. Then `hayri.overhears.1`.', 'loud'],
    ["HE'D PAY MORE. LOOK AT HIS FEET. #joke", 'In the middle of the handshake with Fikret. Then `fikret.overhears.1`.', 'loud'],
    ['…half a turn. If you…', 'The compressor runs, and only his moustache moves. You get this much of it.', 'quiet'],
    ['IS IT STILL RAINING? #joke', 'It has been drumming on the tin roof for an hour.', 'loud'],
    ["THAT ONE WAS EXPENSIVE. DON'T TELL THE CUSTOMER. #joke", 'You have stripped a thread. The customer is there.', 'loud'],
    ["I know what it is. | I'm waiting till you do.", 'You have looked at him for help. For once at exactly the right volume.', 'quiet'],
    ["My wife says I shout. | I've never heard her complain. #joke", 'Tea, quiet street.', 'loud'],
  ],
  /** On the floor, between his chair and the car. */
  'sabri.chalk': [
    ['NOT YET', 'You have reached for a spanner before you have listened.', 'plain', 'chalk'],
    ['AGAIN. COLD.', 'You have only tried it warm.', 'plain', 'chalk'],
    ['WHOSE IS THIS?', 'With an arrow to a nut you have left lying about.', 'plain', 'chalk'],
    ['13', 'The size you were looking for. It is under your foot.', 'plain', 'chalk'],
    ['AT VAHIT\'S. LOSING. #joke', 'He has gone to play backgammon.', 'plain', 'chalk'],
    ['HE LEFT HIS HAT', 'Hayri Bey has gone.', 'plain', 'chalk'],
    ['WHO TAUGHT YOU THAT', 'You have used a trick he hasn\'t shown you. No question mark.', 'sly', 'chalk'],
    ['I CAN SMELL IT FROM HERE', 'Something you have taped is getting warm.', 'cross', 'chalk'],
    ['THIS IS A CHAIR #joke', 'You have put parts down on it.', 'cross', 'chalk'],
  ],
  /** What he puts into your hand. */
  'sabri.hands': [
    ['It was a screwdriver once. | Handle on the bone.', 'The rod, on the first or second evening. He shows it behind his own ear.'],
    ['Yours is clean. Take this.', 'A rag.'],
    ['Fifty years in this pocket. | It sticks. Lift it.', 'The key to the shutter, first evening.', 'warm'],
    ["Drink. It's for your hands.", 'A glass of tea, after a stuck bolt.', 'warm'],
    ["Hold that. | Till you know what's wrong.", 'A bad part, warm from the engine.'],
  ],
  /** Between the last car and the shutter. He says it at the right volume, and the day decides which. */
  'sabri.evening': [
    ['Good as new, you said. | Was it?', "You said it today, and it wasn't. He looks at the car's empty place.", 'quiet'],
    ['You told him. | Hm.', 'You have said "It\'ll hold. Not forever." His chair is a little closer to the car.', 'warm'],
    ['You took nothing. | Melek will ask me why.', 'You have said "No charge."', 'sly'],
    ['I said that once. | It rained that night.', 'You said "good as new" over a patch. The first drops are still an hour away.', 'quiet'],
    ['Fikret asked who taught you. | I said nothing. Loudly. #joke', 'Fikret has paid more than he meant to.', 'sly'],
    ["That one's mine. | Not today.", 'You have looked at the tarp.', 'quiet'],
    ['', "He moves his chair one hand's width towards the car, and sits down as if it had always stood there.", 'warm', 'does'],
  ],
  /** The night it rains, and the morning after. */
  'sabri.rain': [
    ['Is that rain? | Put your hand there.', 'He has his palm on the iron post. The first drops.', 'quiet'],
    ["You're thinking of one. | Which?", 'It rains, and you have stopped working.', 'quiet'],
    ['Something heavy. Under the arch. | Something behind it.', 'His hand is on the wing or on the floor. Nobody hears it yet.', 'quiet'],
    ['', 'He gets up, takes his tea off the wing, and makes room for the car.', 'quiet', 'does'],
    ["ASK HIM IF HE'S WET. #joke", 'The tow truck has stopped, and nobody has said anything for too long.', 'loud'],
  ],
  /** After the second word: the same car, the same customer. */
  'sabri.after': [
    ['He listened longer this time. | He was right.', 'You have made it good, and he has driven off.'],
    ['Late. | But you said it.', 'You have told the truth, and late.', 'quiet'],
    ['Sweep up. | Tomorrow it looks better.', 'You have denied it, and the customer has gone.', 'quiet'],
    ['', 'He lays the bit of tape on the shelf, beside other bits of tape. They all have dates.', 'quiet', 'does'],
  ],
} as const satisfies Record<string, readonly Row[]>;

type Table = typeof TABLE;
/** Rows are counted from 1. */
interface Count { 0: 1; 1: 2; 2: 3; 3: 4; 4: 5; 5: 6; 6: 7; 7: 8; 8: 9 }
type Rows<T> = { [N in keyof Count]: `${N}` extends keyof T ? Count[N] : never }[keyof Count];
export type SceneId = { [G in keyof Table]: `${G}.${Rows<Table[G]>}` }[keyof Table];

export const SCENES = Object.fromEntries(Object.entries(TABLE as Record<string, readonly Row[]>).flatMap(([group, rows]) =>
  rows.map(([text, note, mood = 'plain', how = 'says'], i): [string, Scene] =>
    [`${group}.${i + 1}`, { who: group.split('.')[0]!, how, ...untag(text), mood, note }]))) as Record<SceneId, Scene>;

/** Its bubbles. None for something that is only done. Writes into `told` what they have been on about. */
export function scene(id: SceneId, about: About, told: Told): Spoken {
  const { say, tags, mood, who } = SCENES[id];
  if (say === '') return { bubbles: [], mood };
  note(who, tags, about, told);
  return { bubbles: fill(say, {}, about, who)!.split(' | '), mood };
}

/** Whether they have been on about this today already. Then take another one. */
export const spent = (id: SceneId, about: About, told: Told): boolean => mentioned(SCENES[id].who, SCENES[id].tags, about, told);
