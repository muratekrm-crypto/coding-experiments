/**
 * What is said without the rules having raised it: waiting, watching, small talk, and everything of
 * Sabri's. Whoever builds a scene picks by the note. Most of these are good once.
 *
 * `says` is a bubble, `chalk` is written on the floor or on a wing, and `does` has no words at all:
 * then the note says what they do. A note is written so that it can be read out before the words.
 * Whatever a row takes for granted that the game knows stands behind it, and it waits until it is so:
 * a car to put a hand on, rain, a cold evening, a glass of tea. What only the scene can know, a spanner
 * in your hand or something on the floor, is up to whoever builds it.
 */
import type { PersonId } from '../../sim/people/types.ts';
import { fill } from './fill.ts';
import { lately, meets, mentioned, note, remember, RESTS, untag } from './pick.ts';
import type { About, Around, Mood, Spoken, Tag, Told, Wanted, Weather } from './types.ts';
import { appear, beat, room, tooLong } from './wit.ts';

export interface Scene {
  readonly who: PersonId;
  readonly how: 'says' | 'chalk' | 'does';
  readonly say: string;
  readonly tags: readonly Tag[];
  readonly mood: Mood;
  /** When it fits, and what one sees. */
  readonly note: string;
  readonly if: Needs;
}

/** What has to be so. Of a list, such as who has been here today, one is enough. */
type Needs = { readonly [K in keyof Around]?: Wanted<Around[K] extends readonly (infer One)[] ? One : Around[K]> } & {
  readonly weather?: Wanted<Weather>;
  /** Of the clock. */
  readonly hour?: Wanted<number>;
};

type Row = readonly [say: string, note: string, mood?: Mood, how?: Scene['how'], only?: Needs];

const COLD = { degrees: { max: 10 } } as const;
/** The street is dark by then. */
const LATE = { min: 17 } as const;

const TABLE = {
  // ---- Hayri Bey -----------------------------------------------------------------------------
  /** Under and behind the shutter, before there is a game. */
  'hayri.opening': [
    ['Cıyk. … Cıyk-cıyk.', 'The shutter is still down. Outside, somebody is practising a noise.', 'quiet'],
    ['No. Higher. | … Cıyk. #joke', 'Still outside, to himself.', 'quiet'],
    ['Tuesday, ten past two.', 'The shutter goes up. A man with a hat was caught with his mouth open, and closes it.'],
    ['You must be the new one. | Hayri. I come here quite often.', 'You stand opposite each other. He holds his hat in both hands.', 'warm'],
    ['Is it all right?', 'It has been started for the second time, and is quiet. Now it is your turn to say something.', 'quiet'],
    ["The first money of the day goes on the floor. | It's for luck. #custom", 'He lets it drop, and looks after it.', 'warm'],
  ],
  // To stay, and to be no trouble.
  'hayri.waits': [
    ["Don't mind me. I'm reading your calendar. It's from the year before last. #joke", 'He is standing at the office wall.'],
    ["I'm not in a hurry. The bread is in the car already. #baker", 'You have looked up at him.', 'plain', 'says', { theirs: true }],
    ['Is that chair for customers, or is it for the cat? #joke', 'The cat is on it.'],
    ["I've moved your broom, so that nobody falls over it.", 'He has been waiting a long time.'],
    ['', 'He turns his hat once round by the brim, and looks at the lining as if something were written there.', 'quiet', 'does'],
    ['', 'He sits with both hands round the empty glass.', 'quiet', 'does', { tea: true }],
    ['What time do you close, usually?', 'He has looked at the clock, and at the door.', 'quiet'],
    ['Shall I hold something?', 'You have both hands full.', 'warm'],
    ['My left shoe squeaks. That is not the car.', 'He has crossed the garage, slowly.'],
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
    ['I drew the Black Sea on the blackboard for thirty-eight years. | It takes four strokes. #school #undercut #beats', 'You work. His hand does it in the air.', 'warm'],
    ['My wife drove. I had the map. | We never got lost, and we never agreed. #joke #wife', 'You work, he watches.', 'warm'],
    ['The baker cuts the loaf in half for me now. I never asked. #baker #undercut', 'It has been quiet for a while. Nothing should follow this.', 'sad'],
    ['The seat is still where my wife had it. I manage quite well. #wife #undercut', 'You are sitting in his car, with your knees against the wheel.', 'sad', 'says', { theirs: true }],
    ["The river is low this year. They've found a bicycle in it. #joke", 'You work, he watches.', 'plain', 'says', { weather: ['sun', 'grey'] }],
    ['I taught the mayor. He still thinks north is uphill. #joke #school', 'You work, he watches.', 'sly'],
    ["At ten past two there used to be a train. | Now I'm the only one on time. #joke #beats", 'He has looked at the clock.', 'plain', 'says', { hour: 14 }],
    ['Is it always this cold in here, or is it the door?', 'You work, he has turned up his collar.', 'plain', 'says', COLD],
  ],
  /** That lead nowhere. Whoever has company doesn't need a point. */
  'hayri.asides': [
    ["They're painting the post office. Green, I think.", 'You work, he looks out at the street.'],
    ["I had lentils yesterday. There are some left.", 'You work, he watches.'],
    ['Do you know anything about moths?', 'He is looking at the sleeve of his coat.'],
    ['There was a stork on the station roof on Sunday.', 'You work, he watches.', 'warm'],
    ["I always thought those would be heavier.", 'He is weighing a spanner in his hand.'],
    ["It smells of rain. Or that's the oil.", 'He is standing in the open gate.', 'plain', 'says', { weather: ['sun', 'grey'] }],
    ['Somebody has parked very badly out there.', 'He is looking out through the gate.'],
    ["That tree has grown. I don't think anybody asked it to.", 'He is standing in the open gate.'],
  ],
  'hayri.tea': [
    ["It's still too hot. I'll wait a little.", 'He holds the glass by the rim. Nobody is in a hurry.', 'warm', 'says', { tea: true }],
    ["I'll take the glass back to the tea house myself.", 'He is on his way out.', 'warm', 'says', { tea: true }],
  ],
  /** You have been away from the game, and he hasn't. */
  'hayri.back': [
    ["There you are. | It hasn't moved. I kept an eye on it. #joke #beats", 'He stands exactly where he stood.', 'warm', 'says', { theirs: true }],
    ['Somebody asked the time while you were gone. | I told them. #undercut', 'He has his hands behind his back.', 'warm'],
    ["I didn't touch anything. The cat did. #undercut", 'He steps back from the bench.'],
  ],
  /** It isn't a cup, it is the lid. */
  'hayri.flask': [
    ["It only has the one lid. | I've wiped it. #beats", 'He has turned the handle round to your side.', 'warm'],
    ['I had mine at home. #undercut', 'You have given him the lid back, empty.', 'quiet'],
  ],
  /** After `sabri.aloud.1`. */
  'hayri.overhears': [
    ["It's all right. He thinks he's whispering. | He's quite right, too. #joke #undercut", 'You have both heard it.', 'warm'],
    ['', 'He looks at an empty page of his notebook for a while.', 'quiet', 'does'],
  ],
  // Not to go yet.
  'hayri.leaves': [
    ['Kolay gelsin. | I nearly said see you tomorrow. #beats', 'He gets into the car.', 'warm'],
    ["Well, I'll go now. | Or is there anything you need from the baker's? #baker", 'He has paid, the engine runs, and he is still standing there.', 'warm'],
    ['', 'He raises his hat through the window, drives four metres, stops, and closes the window.', 'warm', 'does', { theirs: false }],
    ["Thank you. | I'll come by and tell you how it runs.", 'He gets into the car.', 'warm'],
  ],
  'hayri.tow': [
    ['', 'He gets down from the cab backwards, one shoe at a time, and thanks the driver.', 'sad', 'does', { towed: true }],
    ["Good day. | I'm sorry it's so late.", 'He stands beside the hook.', 'sad', 'says', { towed: true, hour: LATE }],
  ],

  // ---- Fikret --------------------------------------------------------------------------------
  // To be back at the rank, he says. He has had time to read the calendar.
  'fikret.waits': [
    ["How long is this going to be, because I've told somebody four o'clock.", 'He looks at his watch.', 'cross', 'says', { hour: { max: 15 } }],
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
    ['My daughter says I should get a newer one, so what do you think? #family', 'He has his hand on the roof of the car.', 'quiet', 'says', { theirs: true }],
  ],
  'fikret.talks': [
    ["Took a man to the airfield, and he'd forgotten why, so we had soup. #joke #passenger", 'You work, he talks.', 'warm'],
    ['That arm is from the window, the other one never gets any sun.', 'He holds his arms side by side, one brown, one white.'],
    ["A couple got in engaged, and by the bridge they weren't, so who pays? #joke #passenger #tail", 'You work, he talks.', 'sly'],
    ["People forget the driver's there, so I know things about this town, you wouldn't… #passenger", "You haven't answered his last three stories."],
    ["I've been up since five, and I've still got the last bus to meet.", 'It has got late.', 'quiet', 'says', { hour: LATE }],
    ["What do they call you? | I'm going to say Kulak, that means ear, and then they all will.", 'He has been looking at you for a while. From here on the street says it too.', 'warm'],
    ["They've all got newer ones at the rank, mine they call the museum. #rank", 'You work, he talks.', 'quiet'],
    ["I could take it somewhere else, but I'd have to explain it all again.", 'You work, he watches.', 'quiet'],
  ],
  /** Short, and about nothing. */
  'fikret.asides': [
    ["Do you like football? I don't.", 'You work. He has been quiet for a while.'],
    ["There's a new barrier at the station. It doesn't open.", 'You work, he talks.'],
    ['I had fish at noon. Never again.', 'He has his hand on his stomach.', 'plain', 'says', { hour: { min: 13 } }],
    ["What's that smell? Is that soup?", 'It comes from next door.'],
    ["You've got something on your face. | Other side.", 'You wipe it off, on the wrong side.', 'sly'],
    ["My brother's moving house on Saturday. | I'm going to be busy. #joke #family #beats", 'You work, he talks.', 'sly'],
    ['Cold in here.', 'He rubs his hands.', 'plain', 'says', COLD],
    ['Is it Wednesday?', 'He is standing in front of the calendar.'],
  ],
  'fikret.back': [
    ["There you are. Two more minutes and I'd have done it myself. #joke", 'He has his sleeves rolled up. He rolls them down again.', 'sly'],
    ["Were you asleep? I'd have been asleep.", 'He has been standing there the whole time.'],
    ['You missed nothing. A bus went past.', 'He has been standing there the whole time.'],
  ],
  /** Into the wing mirror, when he thinks that nobody is listening. */
  'fikret.whispers': [
    ["Don't look at me like that. | Nobody's selling you.", 'His mouth is close to the wing mirror.', 'quiet', 'says', { theirs: true }],
    ['One more winter. Hm? One.', 'He has patted the roof, twice, quickly.', 'quiet', 'says', { theirs: true }],
    ["Stand still. It doesn't hurt.", 'To the car. It is your spanner that he is looking at.', 'warm', 'says', { theirs: true }],
  ],
  /** After `sabri.aloud.2`, with your hand still in his. */
  'fikret.overhears': [
    ["What's he saying about my feet, there's nothing wrong with my feet.", 'His feet have turned to the car. He moves them back.', 'sly'],
    ["Somebody tell him he's shouting, and don't you tell him, he'll only shout back. #joke", 'Sabri has been loud about him.', 'sly'],
  ],
  'fikret.leaves': [
    ["Kolay gelsin, and if anybody asks for me, I'm at the station.", 'He gets in.'],
    ['', 'Two short blasts of the horn, and a shell out of the window.', 'warm', 'does'],
    ["Right, I'm off, I've been here longer than I was at home today.", 'He is in the car already. His seeds are still on the bench.'],
    ['Come by the rank some time. | Bring your own chair. #beats', 'He gets in.', 'warm'],
    ['Has anybody seen my key?', 'It is in the car.'],
  ],
  'fikret.tow': [
    ['', 'He stays in the cab of the tow truck with the window up. The wipers go. Then he gets out.', 'quiet', 'does', { towed: true, weather: 'rain' }],
    ['', 'He puts what is left of the patch on your bench, exactly in the middle.', 'quiet', 'does', { theirs: true }],
    ["No tea. I've got something to say first.", 'You have reached for the bell to the tea house.', 'quiet'],
  ],

  // ---- Nilgün, on the one day, and her father ---------------------------------------------------
  /** She can't sit down, and she sees nothing but the road and the clock. */
  'bride.waits': [
    ['', 'She holds the dress off your floor with both hands. When one gets tired she takes an elbow.', 'plain', 'does'],
    ['Is that oil? | Is. That. Oil?', 'She has stopped with one shoe in the air.'],
    ['People shout at me through a hole in a pane. All day. | I can hear them.', 'You work. She watches the rain, or whatever there is instead.', 'quiet'],
    ["What does it look like in there? | No. Don't show me.", 'The bonnet is up. She stands so that she sees the ribbon and nothing else.'],
    ["It's {clock}. | I'm only reading it out.", 'She has looked at the clock over the door.'],
    ['', 'The veil has got into her mouth. She has no hand free, and blows.', 'plain', 'does'],
  ],
  /** It has nothing to do with today. She comes back to it by herself. */
  'bride.talks': [
    ["At a quarter past nine there's a bus to Uzunova. Nobody ever gets in. | Nobody.", 'You work. She talks to the calendar on the wall.'],
    ['It goes all the same. With all its lights on.', 'A little later. She means the bus.', 'quiet'],
    ["I asked the driver once what's there. | He says he turns round.", 'Later still. She has forgotten to look at the clock.', 'quiet'],
    ["I've sold two for tomorrow. | Both to me.", 'She has nothing left to do here, and hasn\'t gone yet.', 'warm'],
  ],
  'bride.leaves': [
    ["At six we come past here, all of us, hooting. | Don't shut before six.", 'She is sitting at the wheel, with the dress up to her chin.', 'warm'],
    ['At six we come past. | You\'ll hear it.', 'She is sitting at the wheel, with the dress up to her chin.'],
    ["Four o'clock to the town hall is leaving now. | Is. Leaving. Now.", 'You have done nothing, or haven\'t said so. She has looked at the clock, and got in.'],
  ],
  'bride.back': [["There you are. | There. You. Are.", 'You have been away. She has read the clock over the bench in the meantime, several times.']],
  /** It is white, and has been in your hand. */
  'bride.glove': [
    ["That's stamped. | Now it's valid.", 'She has taken your hand. On the white glove there is one now, black, with all its fingers.', 'warm'],
    ['You wiped them. | You. Wiped them.', 'She has taken your hand, and looks at the glove. It is as white as before. The rag lies on the bench.', 'quiet'],
  ],
  /** On the evening. */
  'bride.passes': [
    ['TANGIR-TUNGUR-TANGIR!', 'She hangs out of the window as far as the dress lets her, and does it with both arms.', 'loud'],
    ['YOU SAID SO! | YOU! SAID! SO!', 'She is pushing, and has seen you at the gate.', 'loud'],
  ],
  /** Nobody hears a whole sentence from him, and all of them are about the car. */
  'father.says': [
    ["I was going to drive her. I can't see the…", 'Out of the back seat, to the seat in front of him.', 'sad'],
    ['The second one, you have to let it… and then…', 'His left foot does it on the floor mat.', 'quiet'],
    ['It had thirty-one thousand on it, when she…', 'He has looked at the numbers in the dashboard.', 'sad'],
    ['Not in third. Uphill never in…', 'To the side window.', 'quiet'],
    ["The handle, you have to lift it a little, otherwise…", 'Somebody has tried to open the other door.', 'quiet'],
    ["There's a blanket in the back, for her…", 'He strokes the place beside him on the seat.', 'quiet'],
  ],

  // ---- Sabri Usta ----------------------------------------------------------------------------
  'sabri.raps': [
    ['', 'Two raps on metal. He wants you.', 'plain', 'does'],
    ['', 'Two raps, a pause, one more. He has seen you see it.', 'warm', 'does'],
  ],
  'sabri.opening': [
    ['', 'Behind you, two raps on metal. An old man gets up, stands his tea on the wing, points at you, then at the key.', 'plain', 'does', { car: true }],
    ["HE'S BEEN OUT THERE SINCE EIGHT. LET HIM DO HIS NOISE. #joke", "The compressor has just stopped, and the old man hasn't noticed. Everybody hears every word.", 'loud'],
    ["I don't need you clever. | I need you quiet. #joke #beats", 'Before you turn the key.'],
    ["What does it say? | Don't tell me. Listen. #beats", 'The engine runs, and his palm lies on the wing.', 'plain', 'says', { car: true }],
    ['Good. Now find out why.', 'You have found where it comes from.'],
    ['Thirteen. | And not too tight. #beats', 'Your first bolt. He holds out the spanner.'],
  ],
  /** He can't judge his own volume. The compressor runs, he whispers; it stops, he booms. 1 is answered by `hayri.overhears.1`, 2 by `fikret.overhears.1`. */
  'sabri.aloud': [
    ['HE ONLY COMES BECAUSE THE HOUSE IS EMPTY. GIVE HIM TEA.', 'Hayri Bey stands two metres away.', 'loud'],
    ["HE'D PAY MORE. LOOK AT HIS FEET. #joke #best", 'In the middle of the handshake with Fikret.', 'loud'],
    ['…half a turn. If you…', 'The compressor runs, and only his moustache moves. You get this much of it.', 'quiet'],
    ['IS IT STILL RAINING? #joke', 'It has been drumming on the tin roof for an hour.', 'loud', 'says', { weather: 'rain' }],
    ["THAT ONE WAS EXPENSIVE. DON'T TELL THE CUSTOMER. #joke", 'You have stripped a thread. The customer is there.', 'loud'],
    ["I know what it is. | I'm waiting till you do. #beats", 'You have looked at him for help. For once it is exactly the right volume.', 'quiet'],
    ["My wife says I shout. | I've never heard her complain. #joke #beats", 'Tea, quiet street.', 'loud', 'says', { tea: true }],
  ],
  /** On the floor, between his chair and the car. */
  'sabri.chalk': [
    ['NOT YET', 'You have reached for a spanner before you have listened.', 'plain', 'chalk'],
    ['AGAIN. COLD.', 'You have only tried it warm.', 'plain', 'chalk'],
    ['WHOSE IS THIS?', 'With an arrow to a nut you have left lying about.', 'plain', 'chalk'],
    ['13', 'The size you were looking for. It is under your foot.', 'plain', 'chalk'],
    ['AT VAHIT\'S. LOSING. #joke', 'He has gone to play backgammon.', 'plain', 'chalk'],
    ['HE LEFT HIS HAT', 'Hayri Bey has gone.', 'plain', 'chalk', { gone: 'hayri' }],
    ['WHO TAUGHT YOU THAT', 'You have used a trick he hasn\'t shown you. No question mark.', 'sly', 'chalk'],
    ['I CAN SMELL IT FROM HERE #joke', 'Something you have taped is getting warm.', 'cross', 'chalk'],
    ['THIS IS A CHAIR #joke', 'You have put parts down on it.', 'cross', 'chalk'],
  ],
  'sabri.back': [
    ["There you are. | It hasn't mended itself. #joke #beats", 'He has looked up, over the top of the newspaper.', 'plain', 'says', { car: true }],
    ["Your tea went cold. | I drank it. #joke #beats", 'He has looked up, over the top of the newspaper.', 'plain', 'says', { tea: true }],
    ['Shut the door.', 'He has looked up, over the top of the newspaper. There is no door.'],
  ],
  /** Every size but the first. */
  'sabri.spanners': [
    ['Ten. | The one that walks off. #joke #beats', 'A small nut. He holds out the spanner before you have looked for it.', 'sly'],
    ['Seventeen. | Both hands. Breathe out. #beats', 'A bolt as thick as a thumb. He holds out the spanner.'],
  ],
  /** What he puts into your hand. */
  'sabri.hands': [
    ['It was a screwdriver once. | Handle on the bone. #beats', 'He gives you a long rod, and shows you behind his own ear.'],
    ['Take mine. Yours is new.', 'He gives you his rag.'],
    ['Fifty years in this pocket. | It sticks. Lift it. #beats', 'He gives you the key to the shutter.', 'warm'],
    ["Drink. It's for your hands.", 'After a stuck bolt he puts a hot glass of tea into them.', 'warm'],
    ["Hold that. | Till you know what's wrong. #beats", 'He gives you a bad part, still warm from the engine.'],
    ["It hangs here. | I haven't given it to you. #beats", 'He has hung the key to the shutter on the nail beside the chain.', 'quiet'],
  ],
  /** Between the last car and the shutter. He says it at the right volume, and the day decides which. */
  'sabri.evening': [
    ['Good as new, you said. | Was it? #beats', "You said it today, and it wasn't. He looks at the car's empty place.", 'quiet', 'says', { car: false, untrue: 'known' }],
    ['Not forever, you said. | And they paid. #beats', 'You have said "It\'ll hold. Not forever." His chair is a little closer to the pit.', 'warm', 'says', { said: 'holds' }],
    ['You took nothing. | Melek will ask me why. #beats', 'You have said "No charge."', 'sly', 'says', { said: 'free' }],
    ['I said that too, once. | It rained that night. #beats', 'You have said "Good as new" over a patch. The street is still dry.', 'quiet', 'says', { untrue: 'patch', weather: ['sun', 'grey'] }],
    ['Fikret asked who taught you. | I said nothing. Loudly. #joke #beats', 'Fikret has paid more than he meant to.', 'sly', 'says', { dear: 'fikret' }],
    ["That one's mine. | Not today. #beats", 'You have looked at the car under the tarpaulin.', 'quiet'],
    ['', "He moves his chair one hand's width towards the car, and sits down as if it had always stood there.", 'warm', 'does', { car: true }],
  ],
  /** Most evenings. Whoever only ever says something deep is a calendar. Two of them he asks for as long as he lives. */
  'sabri.plain': [
    ["Shut the door. It's cold.", 'Evening. The last car has gone.', 'plain', 'says', { car: false, ...COLD }],
    ['Is there any tea left? #runner', 'Evening. He holds out his glass.'],
    ['Leave the lamp on.', 'Evening. You are looking for the switch.'],
    ['Have you eaten? #runner', 'Evening. He is folding his newspaper.', 'warm'],
    ['Where are my glasses?', 'Evening. They hang on the string round his neck.'],
    ["That's enough. Go home.", 'Evening. You have picked up another spanner.', 'warm'],
    ['My knee hurts. Good night.', 'Evening. He gets up in two goes.'],
    ['Who moved my chair?', 'Evening. It stands where it always stands.'],
    ["What's the time?", 'Evening. The clock hangs over his head.'],
  ],
  /** Shouted, and of some use. */
  'sabri.shouts': [
    ["WHO'S GOT THE BROOM?", 'It is leaning on his chair.', 'loud'],
    ["THE TAP'S DRIPPING.", 'It is.', 'loud'],
    ["THERE'S SOMEBODY PARKED ACROSS THE GATE.", 'He is standing at the gate with his back to you.', 'loud'],
    ['MIND THE STEP.', 'Somebody has minded it for years.', 'loud'],
    ['THE CAT WANTS TO GO OUT.', 'She sits at the shutter.', 'loud'],
    ['TELL MELEK I\'M COMING.', 'The boy from the tea house has put his head in.', 'loud'],
    ['TURN THAT RADIO DOWN.', 'It is the radio next door.', 'loud'],
    ['IS THAT MY RAG?', 'It is his rag.', 'loud'],
  ],
  /** Without a word. Most of an evening is like this. */
  'sabri.quiet': [
    ['', 'He wipes a spanner that was clean already, and hangs it on the wrong hook.', 'plain', 'does'],
    ['', 'He pours what is left of the tea into your glass, and looks into his own.', 'warm', 'does', { tea: true }],
    ['', 'He pulls at the shutter, finds that it is down, and pulls at it again.', 'plain', 'does'],
    ['', 'He has fallen asleep in his chair, with one hand on the wing of the car.', 'quiet', 'does', { car: true }],
    ['', 'He sweeps round your feet.', 'plain', 'does'],
    ['', 'He folds his newspaper until it fits under the short leg of the bench.', 'plain', 'does'],
    ['', 'He puts on his glasses, and looks under the bonnet for a long time.', 'quiet', 'does', { car: true }],
    ['', 'He takes his jacket off the nail, pats the car on the roof, and goes.', 'warm', 'does', { car: true }],
    ['', 'He cuts an apple in two, and puts one half on your bench.', 'warm', 'does'],
  ],
  /** The night it rains, and the morning after. */
  'sabri.rain': [
    ["The post is humming. | It's raining, isn't it? #beats", 'He has his palm on the iron post that holds up the roof. The first drops.', 'quiet', 'says', { weather: 'rain' }],
    ["You're thinking about a car. | Which one? #beats", 'It rains, and you have stopped working.', 'quiet', 'says', { weather: 'rain' }],
    ["Tow truck. For us.", 'His palm is flat on the floor. You hear nothing yet.', 'quiet', 'says', { towed: true }],
    ['', 'He gets up, takes his tea off the wing, and makes room for the car.', 'quiet', 'does', { car: true, towed: true }],
    ["ASK HIM IF HE'S WET. #joke #best", 'The tow truck has stopped. Nobody has said anything for too long.', 'loud', 'says', { towed: true, weather: 'rain' }],
  ],
  /** After the second word: the same car, the same customer. */
  'sabri.after': [
    ['He listened a long time. | It was quiet. #beats', 'You have made it good, and he has driven off.', 'plain', 'says', { car: false, amends: true }],
    ['Late. | But you said it. #beats', 'You have told the truth, and late.', 'quiet', 'says', { amends: true }],
    ['Sweep up. Where\'s the pan?', 'The customer has gone. You are both looking at the floor.', 'quiet'],
    ['', 'He lays the bit of tape on the shelf, beside other bits of tape. They all have dates.', 'quiet', 'does', { amends: true }],
    ['Come on. I\'m locking up.', 'You are still standing at the gate.'],
    ['', 'He gets the other chair, and puts it next to his.', 'warm', 'does'],
  ],

  // ---- Şeref, who has nine more glasses to bring round ------------------------------------------
  'seref.first': [
    ["You're the new one. | Two sugars, till I know you. #beats", 'He has stood a glass at your place. You have never seen him before.', 'sly'],
    ["You're new. The glass isn't. | I count them. #joke #beats", 'He has stood a glass at your place. You have never seen him before.', 'sly'],
  ],
} as const satisfies Record<string, readonly Row[]>;

type Table = typeof TABLE;
/** Rows are counted from 1. */
interface Count { 0: 1; 1: 2; 2: 3; 3: 4; 4: 5; 5: 6; 6: 7; 7: 8; 8: 9 }
type Rows<T> = { [N in keyof Count]: `${N}` extends keyof T ? Count[N] : never }[keyof Count];
export type SceneId = { [G in keyof Table]: `${G}.${Rows<Table[G]>}` }[keyof Table];

export const SCENES = Object.fromEntries(Object.entries(TABLE as Record<string, readonly Row[]>).flatMap(([group, rows]) =>
  rows.map(([text, note, mood = 'plain', how = 'says', only = {}], i): [string, Scene] =>
    [`${group}.${i + 1}`, { who: group.split('.')[0]!, how, ...untag(text), mood, note, if: only }]))) as Record<SceneId, Scene>;

/** Whether everything is there that it takes for granted. */
export function fits(id: SceneId, { around, weather, minute }: About): boolean {
  const known: Readonly<Record<string, unknown>> = { ...around, weather, hour: Math.floor(minute / 60) };
  return Object.entries(SCENES[id].if).every(([key, wanted]) => {
    const is = known[key];
    return Array.isArray(is) ? is.some((one) => meets(one, wanted)) : meets(is, wanted);
  });
}

const played = (id: SceneId): string => `${id}~scene`;
/** `hayri.talks.3` belongs to `hayri.talks`. */
const groupOf = (id: SceneId): string => id.slice(0, id.lastIndexOf('.'));

/** Its bubbles. None for something that is only done. Writes into `told` what they have been on about. */
export function scene(id: SceneId, about: About, told: Told): Spoken {
  const { say, tags, mood, who } = SCENES[id];
  remember(who, played(id), about, told);
  if (say === '') {
    appear(who, tags, about, told);
    return { bubbles: [], mood };
  }
  const bubbles = fill(say, {}, about, who)!.split(' | ');
  note(who, { tags, bubbles }, about, told);
  return { bubbles, mood };
}

/** Whether they have been on about this today already, or it would be one wink or one long sentence too many. Then take another one. */
export const spent = (id: SceneId, about: About, told: Told): boolean => {
  const { who, tags, say } = SCENES[id];
  return mentioned(who, tags, about, told) || (tags.includes('joke') && !room(who, groupOf(id), about, told))
    || (tags.includes('beats') && !beat(who, about, told)) || tooLong(who, say.split(' | '), told);
};

/** What somebody is supposed to say every evening may come again after a few. */
const RUNS = 3;
const rests = (id: SceneId, about: About, told: Told): boolean => {
  const { who, tags } = SCENES[id];
  const days = about.day - (told[played(id)]?.[0] ?? -Infinity);
  return tags.includes('runner') ? days < RUNS : days < RESTS || lately(who, played(id), about, told);
};

/** The first of these that fits, hasn't been played lately and isn't spent. Null: then let it be quiet. */
export const nextScene = (ids: readonly SceneId[], about: About, told: Told): SceneId | null =>
  ids.find((id) => fits(id, about) && !rests(id, about, told) && !spent(id, about, told)) ?? null;
