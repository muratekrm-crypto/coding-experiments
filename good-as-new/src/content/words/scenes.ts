/**
 * What is said without the rules having raised it: waiting, watching, small talk, and everything of
 * Sabri's. Whoever builds a scene picks by the note. Most of these are good once.
 *
 * `says` is a bubble, `chalk` is written on the floor or on a wing, and `does` has no words at all:
 * then the note says what they do. A note is written so that it can be read out before the words.
 */
import type { PersonId } from '../../sim/people/types.ts';
import { fill } from './fill.ts';
import { mentioned, note, RESTS, untag } from './pick.ts';
import type { About, Mood, Spoken, Tag, Told } from './types.ts';
import { room } from './wit.ts';

export interface Scene {
  readonly who: PersonId;
  readonly how: 'says' | 'chalk' | 'does';
  readonly say: string;
  readonly tags: readonly Tag[];
  readonly mood: Mood;
  /** When it fits, and what one sees. */
  readonly note: string;
}

type Row = readonly [say: string, note: string, mood?: Mood, how?: Scene['how']];

const TABLE = {
  // ---- Hayri Bey -----------------------------------------------------------------------------
  /** Under and behind the shutter, before there is a game. */
  'hayri.opening': [
    ['Cıyk. … Cıyk-cıyk.', 'The shutter is still down. Outside, somebody is practising a noise.', 'quiet'],
    ['No. Higher. | … Cıyk. #joke', 'Still outside, to himself.', 'quiet'],
    ['Tuesday, ten past two.', 'The shutter goes up. A man with a hat was caught with his mouth open, and closes it.'],
    ['You must be the new one. | Hayri. I come here quite often.', 'You stand opposite each other. He holds his hat in both hands.', 'warm'],
    ['Is it all right?', 'It has been started for the second time, and is quiet. Now it is your turn to say something.', 'quiet'],
    ["The first money of the day goes on the floor. | It's for luck.", 'He lets it drop, and looks after it.', 'warm'],
  ],
  // To stay, and to be no trouble.
  'hayri.waits': [
    ["Don't mind me. I'm reading your calendar. It's from the year before last. #joke", 'He is standing at the office wall.'],
    ["I'm not in a hurry. I haven't been in a hurry for seven years.", 'You have looked up at him.'],
    ['Is that chair for customers, or is it for the cat? #joke', 'The cat is on it.'],
    ["I've moved your broom, so that nobody falls over it.", 'He has been waiting a long time.'],
    ['', 'He turns his hat once round by the brim, and looks at the lining as if something were written there.', 'quiet', 'does'],
    ['', 'He sits with both hands round the empty glass.', 'quiet', 'does'],
    ['What time do you close, usually?', 'He has looked at the clock, and at the door.', 'quiet'],
    ['Shall I hold something?', 'You have both hands full.', 'warm'],
  ],
  'hayri.watches': [
    ["What is that one for? | You can tell me when you've finished.", 'You pick up a tool.'],
    ['It has a lot of insides, for such a small car. #joke', 'The bonnet has just gone up.'],
    ["You've laid them all out in order. I'd have mixed them up.", 'The parts lie in a row on the bench.', 'warm'],
    ['Has something broken? | I can go outside, if that helps.', 'Something has slipped and fallen on the floor.'],
    ['Did that hurt? I have a clean handkerchief.', 'You have knocked your knuckles.', 'warm'],
  ],
  'hayri.talks': [
    ["This whole town is an old lake. That's why the quinces are so good.", 'You work, he watches.', 'warm'],
    ['I drew the Black Sea on the blackboard for thirty-eight years. | It takes four strokes. #school #undercut', 'You work. His hand does it in the air.', 'warm'],
    ['My wife drove. I had the map. | We never got lost, and we never agreed. #joke #wife', 'You work, he watches.', 'warm'],
    ['The baker cuts the loaf in half for me now. I never asked. #baker #undercut', 'It has been quiet for a while. Nothing should follow this.', 'sad'],
    ['The seat is still where my wife had it. I manage quite well. #wife #undercut', 'You are sitting in his car, with your knees against the wheel.', 'sad'],
    ["The river is low this year. They've found a bicycle in it. #joke", 'You work, he watches.'],
    ['I taught the mayor. He still thinks north is uphill. #joke #school', 'You work, he watches.', 'sly'],
    ["At ten past two there used to be a train. | Now I'm the only one on time. #joke", 'He has looked at the clock.'],
    ['Is it always this cold in here, or is it the door?', 'You work, he has turned up his collar.'],
  ],
  'hayri.tea': [
    ["It's still too hot. I'll wait a little.", 'He holds the glass by the rim. Nobody is in a hurry.', 'warm'],
    ["I'll take the glass back to the tea house myself.", 'He is on his way out.', 'warm'],
  ],
  /** After `sabri.aloud.1`. */
  'hayri.overhears': [
    ["It's all right. He thinks he's whispering. | He's quite right, too. #joke #undercut", 'You have both heard it.', 'warm'],
    ['', 'He opens the notebook, looks at an empty page for a while, and closes it again.', 'quiet', 'does'],
  ],
  // Not to go yet.
  'hayri.leaves': [
    ['Kolay gelsin. | I nearly said see you tomorrow.', 'He gets into the car.', 'warm'],
    ["Well, I'll go now. | Or is there anything you need from the baker's? #baker", 'He has paid, the engine runs, and he is still standing there.', 'warm'],
    ['', 'He raises his hat through the window, drives four metres, stops, and closes the window.', 'warm', 'does'],
    ["Thank you. | I'll come by and tell you how it runs.", 'He gets into the car.', 'warm'],
  ],
  'hayri.tow': [
    ['', 'He gets down from the cab backwards, one shoe at a time, and thanks the driver.', 'sad', 'does'],
    ["Good day. | I'm sorry it's so late.", 'He stands beside the hook.', 'sad'],
  ],

  // ---- Fikret --------------------------------------------------------------------------------
  // To be back at the rank, he says. He has had time to read the calendar.
  'fikret.waits': [
    ["How long is this going to be, because I've told somebody four o'clock.", 'He looks at his watch.', 'cross'],
    ["There's shells on your floor, I think some of them are mine. #joke #seeds", 'He is leaning on the post with a bag of sunflower seeds.', 'sly'],
    ["I've read your calendar, both pages, and the card with the number for coal. #joke", 'He has been to the office wall and back.'],
    ['Somebody at the rank is driving my fare to the airfield right now. #rank', 'He looks out at the street.', 'cross'],
    ['', 'He cracks a seed, looks for somewhere to put the shell, and puts it in his own pocket.', 'plain', 'does'],
    ["It's quiet here, at the rank somebody's always hooting, so take your time.", 'He has sat down.', 'quiet'],
    ['', 'He counts the notes in his wallet, looks out at the street, and counts them again.', 'quiet', 'does'],
  ],
  'fikret.watches': [
    ['Is that supposed to come off like that, or did it just come off? #joke', 'Something has come off in your hand.', 'sly'],
    ["I'd have taken the bigger one, but I'm only the one who pays. #joke", 'You have picked up a spanner, and it fits.', 'sly'],
    ["Sabri used to hum when he did that, I don't know if he knew.", 'You have worked in silence for a while.'],
    ["You clean it before you put it back, I've not seen that often.", 'You have cleaned something nobody asked about.', 'warm'],
    ['My daughter says I should get a newer one, so what do you think? #family', 'He has his hand on the roof of the car.', 'quiet'],
  ],
  'fikret.talks': [
    ["Took a man to the airfield, and he'd forgotten why, so we had soup. #joke #passenger", 'You work, he talks.', 'warm'],
    ['That arm is from the window, the other one never gets any sun.', 'He holds his arms side by side, one brown, one white.'],
    ["A couple got in engaged, and by the bridge they weren't, so who pays? #joke #passenger #tail", 'You work, he talks.', 'sly'],
    ["People forget the driver's there, so I know things about this town, you wouldn't… #passenger", "You haven't answered his last three stories."],
    ["I've been up since five, and I've still got the last bus to meet.", 'It has got late.', 'quiet'],
    ["What do they call you? | I'm going to say Kulak, that means ear, and then they all will.", 'He has been looking at you for a while. From here on the street says it too.', 'warm'],
    ["They've all got newer ones at the rank, mine they call the museum. #rank", 'You work, he talks.', 'quiet'],
    ["I could take it somewhere else, but I'd have to explain it all again.", 'You work, he watches.', 'quiet'],
  ],
  /** After `sabri.aloud.2`, with your hand still in his. */
  'fikret.overhears': [
    ["What's he saying about my feet, there's nothing wrong with my feet.", 'His feet have turned to the car. He moves them back.', 'sly'],
    ["Somebody tell him he's shouting, and don't you tell him, he'll only shout back. #joke", 'Sabri has been loud about him.', 'sly'],
  ],
  'fikret.leaves': [
    ["Kolay gelsin, and if anybody asks for me, I'm at the station.", 'He gets in.'],
    ['', 'Two short blasts of the horn, and a shell out of the window.', 'warm', 'does'],
    ["Right, I'm off, I've been here longer than I was at home today.", 'He gets in, and gets out again for his seeds.'],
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
    ['', 'Behind you, two raps on metal. An old man gets up, stands his tea on the wing, points at you, then at the key.', 'plain', 'does'],
    ["HE'S BEEN OUT THERE SINCE SEVEN. LET HIM DO HIS NOISE. #joke", "The compressor has just stopped, and the old man hasn't noticed. Everybody hears every word.", 'loud'],
    ["I don't need you clever. | I need you quiet. #joke", 'Before you turn the key.'],
    ["What does it say? | Don't tell me. Listen.", 'The engine runs, and his palm lies on the wing.'],
    ['Good. Now find out why.', 'You have found where it comes from.'],
    ['Thirteen. | And not too tight.', 'Your first bolt. He holds out the spanner.'],
  ],
  /** He can't judge his own volume. The compressor runs, he whispers; it stops, he booms. 1 is answered by `hayri.overhears.1`, 2 by `fikret.overhears.1`. */
  'sabri.aloud': [
    ['HE ONLY COMES BECAUSE THE HOUSE IS EMPTY. GIVE HIM TEA.', 'Hayri Bey stands two metres away.', 'loud'],
    ["HE'D PAY MORE. LOOK AT HIS FEET. #joke #best", 'In the middle of the handshake with Fikret.', 'loud'],
    ['…half a turn. If you…', 'The compressor runs, and only his moustache moves. You get this much of it.', 'quiet'],
    ['IS IT STILL RAINING? #joke', 'It has been drumming on the tin roof for an hour.', 'loud'],
    ["THAT ONE WAS EXPENSIVE. DON'T TELL THE CUSTOMER. #joke", 'You have stripped a thread. The customer is there.', 'loud'],
    ["I know what it is. | I'm waiting till you do.", 'You have looked at him for help. For once it is exactly the right volume.', 'quiet'],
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
    ['I CAN SMELL IT FROM HERE #joke', 'Something you have taped is getting warm.', 'cross', 'chalk'],
    ['THIS IS A CHAIR #joke', 'You have put parts down on it.', 'cross', 'chalk'],
  ],
  /** What he puts into your hand. */
  'sabri.hands': [
    ['It was a screwdriver once. | Handle on the bone.', 'He gives you a long rod, and shows you behind his own ear.'],
    ['Take mine. Yours is new.', 'He gives you his rag.'],
    ['Fifty years in this pocket. | It sticks. Lift it.', 'He gives you the key to the shutter.', 'warm'],
    ["Drink. It's for your hands.", 'After a stuck bolt he puts a hot glass of tea into them.', 'warm'],
    ["Hold that. | Till you know what's wrong.", 'He gives you a bad part, still warm from the engine.'],
  ],
  /** Between the last car and the shutter. He says it at the right volume, and the day decides which. One of `sabri.plain` goes with it. */
  'sabri.evening': [
    ['Good as new, you said. | Was it?', "You said it today, and it wasn't. He looks at the car's empty place.", 'quiet'],
    ['You told him. | I saw his face.', 'You have said "It\'ll hold. Not forever." His chair is a little closer to the car.', 'warm'],
    ['You took nothing. | Melek will ask me why.', 'You have said "No charge."', 'sly'],
    ['I said that too, once. | It rained that night.', 'You have said "Good as new" over a patch. The street is still dry.', 'quiet'],
    ['Fikret asked who taught you. | I said nothing. Loudly. #joke', 'Fikret has paid more than he meant to.', 'sly'],
    ["That one's mine. | Not today.", 'You have looked at the car under the tarpaulin.', 'quiet'],
    ['', "He moves his chair one hand's width towards the car, and sits down as if it had always stood there.", 'warm', 'does'],
  ],
  /** Every evening one of these, or the riddles are only riddles. */
  'sabri.plain': [
    ["Shut the door. It's cold.", 'Evening. The last car has gone.'],
    ['Is there any tea left?', 'Evening. He holds out his glass.'],
    ['Leave the lamp on.', 'Evening. You are looking for the switch.'],
    ['Have you eaten?', 'Evening. He is folding his newspaper.', 'warm'],
    ['Where are my glasses?', 'Evening. They hang on the string round his neck.'],
    ["That's enough. Go home.", 'Evening. You have picked up another spanner.', 'warm'],
    ['My knee hurts. Good night.', 'Evening. He gets up in two goes.'],
  ],
  /** The night it rains, and the morning after. */
  'sabri.rain': [
    ["The post is humming. | It's raining, isn't it?", 'He has his palm on the iron post that holds up the roof. The first drops.', 'quiet'],
    ["You're thinking about a car. | Which one?", 'It rains, and you have stopped working.', 'quiet'],
    ["That's the tow truck. | It's turning in here.", 'His palm is flat on the floor. You hear nothing yet.', 'quiet'],
    ['', 'He gets up, takes his tea off the wing, and makes room for the car.', 'quiet', 'does'],
    ["ASK HIM IF HE'S WET. #joke #best", 'The tow truck has stopped. Nobody has said anything for too long.', 'loud'],
  ],
  /** After the second word: the same car, the same customer. */
  'sabri.after': [
    ['He listened a long time. | It was quiet.', 'You have made it good, and he has driven off.'],
    ['Late. | But you said it.', 'You have told the truth, and late.', 'quiet'],
    ['Sweep up. | Tomorrow it looks better.', 'The customer has gone. You are both looking at the floor.', 'quiet'],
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

const played = (id: SceneId): string => `${id}~scene`;
/** `hayri.talks.3` belongs to `hayri.talks`. */
const groupOf = (id: SceneId): string => id.slice(0, id.lastIndexOf('.'));

/** Its bubbles. None for something that is only done. Writes into `told` what they have been on about. */
export function scene(id: SceneId, about: About, told: Told): Spoken {
  const { say, tags, mood, who } = SCENES[id];
  told[played(id)] = [about.day];
  if (say === '') return { bubbles: [], mood };
  note(who, tags, about, told);
  return { bubbles: fill(say, {}, about, who)!.split(' | '), mood };
}

/** Whether they have been on about this today already, or it would be one wink too many. Then take another one. */
export const spent = (id: SceneId, about: About, told: Told): boolean => {
  const { who, tags } = SCENES[id];
  return mentioned(who, tags, about, told) || (tags.includes('joke') && !room(who, groupOf(id), about, told));
};

/** The first of these that hasn't been played lately and isn't spent. Null: then let it be quiet. */
export const nextScene = (ids: readonly SceneId[], about: About, told: Told): SceneId | null =>
  ids.find((id) => about.day - (told[played(id)]?.[0] ?? -Infinity) >= RESTS && !spent(id, about, told)) ?? null;
