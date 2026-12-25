/**
 * Fikret, taxi. He talks the way he drives: off the rank before the door is shut, one thing hung on
 * the next with "and" and "so", and he gets out in the middle if somebody hoots. When he is hurt he
 * uses five words. That difference is how you hear it, so keep the two apart.
 *
 * The long sentence is his voice and not his rule: after one of them comes a short one (`wit.ts`). So
 * every line needs some with fewer than two commas. He breaks off, he asks, he answers with a
 * question, he says "Tea? Always." He is at his best when he goes short.
 *
 * When it hurts he doesn't land a sentence, he talks past it, or stops in the middle. A plain sentence, a
 * pause and a shorter one that turns it is Sabri Usta's, and here it is tagged `beats` and rationed.
 *
 * What he'd rather not say: that he likes it here, that the others at the rank laugh at the old car,
 * and that he counts his money twice. It is said all the same, on the way to something else.
 *
 * Above every line stands what he wants just then.
 */
import { TOLD } from './types.ts';
import type { Phrases, Stock } from './types.ts';

/** Whenever it does it, except now and then. */
const KNOWN_WHEN = [
  'cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain', 'bends', 'bumps', 'stopping', 'speed', 'lifting', 'rolling',
] as const;
/** "Always all the time" is no answer. */
const NOT_ALWAYS = KNOWN_WHEN.filter((when) => when !== 'always');

/** He measures in fares, and from the rank. */
export const fikretSays: Phrases = {
  when: {
    always: ['all day long', 'from morning till night'],
    start: ['every time I start it', 'whenever I turn the key'],
    cold: ['on the first fare', 'before the second fare'],
    warm: ['from the third fare on', 'after a few fares'],
    lights: ['when the lights are on', 'on the night fares'],
    revs: ['when I push it', 'when I overtake somebody'],
    hill: ['coming up from the bridge', 'uphill, with people in it'],
    road: ['on the airfield road', "once I'm out of town"],
    standing: ['at the rank, waiting', "when I'm waiting for somebody"],
    rain: ['in the rain', "when it's pouring"],
    sometimes: ['now and then', 'some days'],
    bends: ['every time I turn', 'in the corners'],
    bumps: ['over every hole', 'where the road has holes'],
    stopping: ['every time somebody gets out', 'pulling in, and pulling out'],
    speed: ['at the speed I drive', 'at one speed, just one'],
    lifting: ['coming off the gas', 'rolling up to the rank'],
    rolling: ['as long as it rolls', "whenever I'm moving"],
  },
  where: {
    always: ['in the middle of town', 'on the way to a fare'],
    start: ['before I was off the rank', 'right there at the rank'],
    cold: ['on the first fare', 'two corners from the rank'],
    warm: ['on the fourth fare', 'a few fares in'],
    lights: ['on a night fare', 'with the lights just on'],
    revs: ['as I was overtaking', 'just when I pushed it'],
    hill: ['coming up from the bridge', 'halfway up the hill'],
    road: ['on the airfield road', 'halfway to the airfield'],
    standing: ['at the front of the rank', 'outside the station'],
    rain: ['in the rain', 'in the pouring rain'],
    sometimes: ['somewhere in town', 'by the bus station'],
    bends: ['on the roundabout', 'going round a corner'],
    bumps: ['by the bus station', 'over a hole'],
    stopping: ['pulling in at the station', 'just as somebody got out'],
    speed: ['on the avenue', 'out by the airfield'],
    lifting: ['rolling down to the bridge', 'coming off the gas'],
    rolling: ['between two fares', 'on the way across town'],
  },
  place: {
    until: ['till …', 'up to …'],
    from: ['from … on', 'once past …'],
    before: ['just before …', 'just short of …'],
    past: ['right after …', 'not far from …'],
  },
};

export const fikret: Stock = {
  // To be done in twenty minutes, and not to look as if he needed you.
  'arrive.first': [
    "So you're the one who took over, good, I've got twenty minutes, so listen.",
    "I'd have come yesterday, but a fare came, and you know how that is. #drove",
    "Quick, because there's somebody in the back who thinks we're going to the station. #joke #passenger #best",
    "I'm parked badly, so if somebody hoots, that's me, and then I'll just… #drove",
    'Do you do taxis?',
    "You're the new one? How old are you?",
    'Where does Sabri keep you? I never saw you before.',
    'They sent me over from the rank. #rank',
    "Got a minute? It's only a question.",
    'How long do you take, usually? Roughly.',
    "Are you open? I'm not switching it off if you're not open.",
  ],
  'arrive.again': [
    { if: { well: true }, mood: 'warm', say: [
      "It's me, the last thing is fine, it's very good, this is something else.",
      "It ran for {days}, I told everybody, and then this morning, so listen.",
      'I told eleven passengers about you, and nine of them were awake. #joke #passenger #best',
      'Have you got ten minutes? Or twenty?',
      "What you did is holding. This is new.",
      'Me again. Is there tea?',
      'Kolay gelsin. Are you busy?',
      "I've got a thing. A small thing. #drove",
      "I had a fare to this street. So I thought, why not.",
    ] },
    { if: { visits: { min: 3 }, well: true }, mood: 'warm', say: [
      "Me again, and don't get up, I know where everything is by now.",
      "I was on my way home, and I thought, I'll go there first. #drove",
      'Is my chair free?',
    ] },
    // To have it over with, because it is over with.
    { if: { well: false, lastSettled: true }, say: [
      'You put it right, I told them that as well, so here I am.',
      "Last time's done with, don't bring it up, this is another thing.",
      "We're all right, you and me. The car isn't.",
      "The old thing's fine. This is a new one.",
      "I'm not here about last time.",
    ] },
    // Not to lose face twice.
    { if: { well: false }, mood: 'cross', say: [
      "The other one's at lunch, him with the printer, so here I am. #joke #best",
      "I said I wouldn't come back, and then the thing started, so I came.",
      "I'm not going to talk about last time, just have a look at it.",
      "Don't say anything. Just look at it.",
      'I nearly drove past. #drove',
      "You were open. That's all it is.",
    ] },
  ],
  // He has heard it, he doesn't want to believe it, and he can't keep it to himself.
  'arrive.heard': [
    { if: { story: 'denied' }, mood: 'cross', say: [
      "It wasn't you, you said to {whom}, so today I'm standing right here.",
      "I heard what you told {whom}, and I'm not going for any walk.",
      "Today I want to see the old one, and you know why.",
      "Whatever you find in there, it was already like that, I suppose.",
      "Somebody else, was it? There's nobody else in here.",
    ] },
    { if: { story: ['lie', 'danger', 'denied'], thanked: true }, mood: 'cross', say: ["And {whom} thanked you for it. You let them."] },
    { if: { story: 'lie' }, mood: 'quiet', say: [
      "I've heard about {whom}. I didn't want to believe it, so I came.",
      "I sent people here, you know that, and now I hear things.",
      "{from} told me something, and I said, not at Sabri's.",
      "They're talking at the rank, and I'm not saying what. #rank",
    ] },
    { if: { story: ['lie', 'danger'], what: 'patch', material: 'known' }, mood: 'cross', say: ["{material}! In {whom}'s car! I nearly drove into the fountain."] },
    { if: { story: 'danger' }, mood: 'cross', say: [
      "I carry people, so if you see something, you say it, and loud.",
      "You saw it, they say, and you let {whom} drive. I carry people.",
      "{from} told me, and I got out and looked at mine.",
      "Somebody could have died, that's what they're saying.",
    ] },
    { if: { story: 'dear' }, mood: 'sly', say: [
      "I hear you're dear now, I'm only mentioning it.",
      "{whom} paid {price}. Think of my daughter first. #family",
      "{from} showed me what you cost, with both hands.",
      "Is it true what they say about your prices?",
    ] },
    { if: { story: 'insult' }, mood: 'sly', say: [
      "{price}, you asked {whom}, and I wasn't there.",
      "They're telling your price at the rank, as a joke. #rank",
      "{from} walks up and down telling it, and it gets longer.",
      "I hear somebody left you standing there with your hand out.",
    ] },
    { if: { story: 'failed' }, mood: 'quiet', say: [
      "I hear one of yours gave up, on the road.",
      "{whom} stood there again, I saw it, I drove past.",
      "{from} says it didn't last, and I said, it happens.",
      "It has to last with me, two hundred kilometres a day.",
    ] },
    { if: { story: ['held', 'praise'] }, mood: 'warm', say: [
      "{whom} is running, I saw it, so you do know something.",
      "{from} says people can come to you, as if I didn't know.",
      "They're saying good things about you, so don't get used to it.",
      "I hear your name now, and nobody spits.",
    ] },
    { if: { story: 'free' }, mood: 'warm', say: [
      "You took nothing from {whom}, I hear, so think of me, too.",
      "{from} says it cost nothing. I said, that can't be Sabri's.",
      "Is it true that you send people home for nothing?",
      "No charge, they say. Who taught you that?",
    ] },
    { if: { story: 'amends' }, mood: 'warm', say: [
      "You put it right with {whom}. I was getting tired of that story.",
      "{from} says you stood there and put it right.",
      "I hear you can be shouted at, and it helps.",
      "That thing is settled, I hear, so we can talk again.",
    ] },
    // By then it has sat in the back of his taxi a few times, and nobody knows any more whose car it was.
    { if: { story: 'lie', whom: null }, mood: 'quiet', say: ["Three passengers have told me, and it was a different car every time. #passenger"] },
    { if: { story: 'danger', whom: null }, mood: 'cross', say: ['Somebody nearly died, or somebody did, depends who sits in the back. #passenger'] },
    { if: { story: 'denied', whom: null }, mood: 'cross', say: ["First it wasn't you, then it was Sabri, now it was the cat. #joke"] },
    { if: { story: 'dear', whom: null }, mood: 'sly', say: ["I've heard four prices for the same job. Which one was it?"] },
    { if: { story: 'insult', whom: null }, mood: 'sly', say: ["They say you asked for somebody's house. What was it really?"] },
    { if: { story: 'failed', whom: null }, mood: 'quiet', say: ["It broke down in four places at once, they say, so which one's true?"] },
    { if: { story: ['held', 'praise'], whom: null }, mood: 'warm', say: ['Somebody told me you only have to look at it. #joke'] },
    { if: { story: 'free', whom: null }, mood: 'warm', say: ["They say you've got money in here somewhere, or why would you…"] },
    { if: { story: 'amends', whom: null }, mood: 'warm', say: ["You cried, they say, and I said I'd have to see that first. #joke"] },
    { if: { story: 'unfound' }, say: [
      "They say you had one in here and couldn't find it, and said so.",
      "I hear you don't always know, and who does?",
      "{from} says you just gave it back, and took nothing. True?",
    ] },
  ],
  'arrive.across': [
    { say: [
      "It stopped dead on me, and Cengiz printed {part.the}.",
      "I was over there with it. {part.the}, he says.",
      "{part.the}, says his bill, that's why it stood still. Well.",
    ] },
    { if: { part: null }, say: [
      "It stopped dead, and on his bill it only says work.",
      "He got it going, over there. What it was, he didn't say.",
      "It stood still, he had it, it runs, and nobody tells me why.",
    ] },
  ],
  'arrive.watches': [
    { mood: 'cross', say: [
      "I'm staying here this time.",
      "I'll stand here, if it's all the same to you.",
      'The airfield can wait. I want to see this.',
      '(He folds his arms, and stands by the front wheel.)',
      'Do it where I can see it.',
      '(He turns the chair round and sits down facing you.) Go on.',
      'Tell me what you do while you do it.',
    ] },
  ],
  'arrive.leaves': [
    { mood: 'warm', say: [
      "The keys are in it, take it till morning, my brother's got a car. #family",
      "Here's the key, the lighter sticks, and leave the radio where it is.",
      "Keep it overnight, I'll walk home, I haven't seen my own street since spring. #joke",
      "Key's in it. Be nice to it.",
      "There's an umbrella in the back. It isn't mine.",
      'Tomorrow, then. I start at six.',
      "Leave the seat where it is. It took me years.",
      "I'll get a lift. Half the town owes me one.",
    ] },
  ],

  // For somebody to believe him. The others say he is imagining it.
  'telling.noise': [
    { if: { back: true, when: KNOWN_WHEN }, mood: 'quiet', say: [
      '{noise} | {when}. Same as before.',
      '{when}. Like I told you. | {noise}',
      "{noise} | {when}. I don't want to do it again.",
      "{noise} | That's the one.",
      'You remember this? | {noise}',
    ] },
    { if: { back: true, when: ['sometimes', null] }, mood: 'quiet', say: [
      '{noise} | Some days. Same as before.',
      'You know how it goes. | {noise}',
      "{noise} | I don't know when. It was just there.",
    ] },
    { if: { when: 'revs' }, say: [
      "{noise} | Whenever I overtake, and then they look at me as if I'd shouted. #joke",
      "All the way down the airfield road, because that's where I push it. | {noise}",
      '{noise} | Only if I hurry. It keeps quiet if I drive like a priest. #joke',
    ] },
    { if: { when: 'cold' }, say: [
      "{noise} | First fare of the morning, and after that it's gone, and nobody believes me.",
      '{noise} | Mornings. By the second fare it has stopped.',
    ] },
    { if: { when: 'warm' }, say: [
      "{noise} | When it's warm, and it's always warm, I never switch it off between fares.",
      "{noise} | Not at six in the morning. Later.",
    ] },
    { if: { when: 'start' }, say: [
      '{noise} | Every time I turn the key, and I turn it forty times a day.',
      '{noise} | When I start it. Every time.',
    ] },
    { if: { when: 'lights' }, say: [
      "When I put the lights on, so this week I've been knocking off early. | {noise}",
      "{noise} | Lights on and it's there. Lights off and it's gone.",
    ] },
    { if: { when: 'hill' }, say: [
      "Uphill, from the bridge to the school, and downhill it's as if nothing happened. | {noise}",
      '{noise} | Uphill. Only uphill.',
    ] },
    { if: { when: 'road' }, say: [
      '{noise} | On the airfield road, with three people in the back pretending not to hear. #joke #passenger',
      '{noise} | Out on the road. In town it behaves.',
    ] },
    { if: { when: 'standing' }, say: [
      "{noise} | When I'm standing at the rank, and then they all turn round and look. #rank",
      "{noise} | When I'm waiting. And I wait a lot.",
    ] },
    { if: { when: 'bends' }, say: [
      "{noise} | Every time I turn, and a taxi does nothing but turn.",
      "{noise} | In the bends. On the straight it's gone.",
    ] },
    { if: { when: 'bumps' }, say: [
      '{noise} | Over every hole, and I know all of them by name. #joke',
      '{noise} | Bad road, there it is. Good road, nothing.',
    ] },
    { if: { when: 'stopping' }, say: [
      "{noise} | When I stop, and when I set off, so that's my whole day. #joke",
      '{noise} | When I brake. Once, and then again when I go.',
    ] },
    { if: { when: 'speed' }, say: [
      "{noise} | At one speed, and of course that's the one I drive.",
      '{noise} | Faster and it stops. Slower and it stops. Explain that.',
    ] },
    { if: { when: 'rolling' }, say: [
      "{noise} | It rolls, it does it. It stands, it's an angel, and my passenger's laughing. #passenger",
      '{noise} | As long as I drive, so, all day.',
    ] },
    { if: { when: 'lifting' }, say: [
      "{noise} | When I come off the gas, so every time somebody says, here, just here. #passenger",
      '{noise} | Foot off, there it is. Foot on, gone.',
    ] },
    { if: { when: 'rain' }, say: [
      "When it rains, and when it rains they all want a taxi, so… | {noise}",
      "{noise} | In the rain. Dry, nothing.",
    ] },
    { if: { when: 'always' }, say: [
      '{noise} | All day, and at night I hear it in bed. #joke',
      "{noise} | The whole time, I don't even notice any more, the passengers tell me. #passenger",
      '{noise} | All the time. Do you want it again?',
    ] },
    { if: { when: KNOWN_WHEN }, say: [
      "I'm only doing this once. Listen. | {noise}",
      "{noise} | You hear that? Good, because at the rank they say I'm imagining it. #rank",
      '{noise} | {when}, like that, only louder, and longer, and…',
      '{noise} | {when}, and then people start asking me things. #passenger',
      '{noise} | {when}. What is that?',
      "{when}. Don't laugh. | {noise}",
      '{noise} | No? Never heard that one?',
    ] },
    { if: { when: ['sometimes', null] }, say: [
      "{noise} | I couldn't tell you when, it comes, it goes, I've stopped keeping track.",
      "Always with somebody in the car, never when I'm alone, so who'll believe me? | {noise} #passenger",
      "{noise} | Now and then, but don't ask me to make it do it, because…",
      "{noise} | Sometimes. Not when you're looking, of course.",
      "{noise} | Don't ask me when.",
    ] },
  ],
  // Not to be the one who doesn't start, with all of them looking.
  'telling.start': [
    { if: { back: true }, mood: 'quiet', say: [
      'I turn the key and {key}, in front of everybody.',
      "It's the key again. I turn it and {key}.",
      '{key}. Try it yourself.',
      "It won't start. Again.",
      '{key}, and I had a lady in the back. #passenger',
    ] },
    { if: { key: 'clicks' }, say: [
      "Click, nothing, click, and at the rank they've started taking bets on it. #joke #rank #best",
      'It clicks, {times} so far, and then it goes, and I never know.',
      'I turn the key, it clicks, and I sit there and smile at people.',
      "Click. That's all I get.",
      'I turn the key and it clicks at me. Why?',
    ] },
    { if: { key: 'nothing' }, say: [
      "I've had passengers push. PASSENGERS. One of them was a judge. #joke #passenger #best",
      "I turned the key {times}, and nothing came, so somebody had to push.",
      'Nothing, not even a click, and the whole rank standing round me. #rank',
      'Dead. Not a sound.',
      "I turn the key. | Hear that? That's it.",
    ] },
    { if: { key: 'slow' }, say: [
      "It turns, but slowly, you can hear it, and I've been parking on slopes.",
      "It barely turns, and {times} it didn't make it, and there I was.",
      "Rrr, rrr, and the man in the back says he'll take the bus. #joke #passenger",
      "It wants to. It can't.",
      'It turns like an old man getting up. No offence to Sabri. #joke',
    ] },
    { if: { key: 'long' }, say: [
      "Oh, it starts, but by then I've heard all about somebody's operation. #joke #passenger #best",
      "It cranks and cranks, and then it goes, and then it's fine all day.",
      'I turn the key, and wait, and the others at the rank are watching. #rank',
      "It takes its time. I haven't got any.",
      'How long should it take, starting? Because this takes longer.',
    ] },
  ],
  'telling.steam': [
    { if: { back: true }, mood: 'quiet', say: [
      'It boiled, {where}. I switched the meter off.',
      'Steam, {where}. The passenger had to walk. #passenger',
      'It boiled, {where}. I just stood there.',
      'It boiled, {where}, but this time I had water.',
      'Steam, {where}. I smelt it first.',
    ] },
    "It boiled, {where}. | Everything was white, I couldn't see my own bonnet, so I just stopped.",
    'It boiled, {where}. | So we stood there, the passenger and me, and talked about his knees. #joke #passenger #best',
    'Steam, {where}. | I had to give the man his money back, and he was nearly there. #passenger',
    'Steam, {where}. | I thought it was on fire.',
    'It boiled, {where}. | What do you do then? I just got out.',
  ],
  'telling.thirst': [
    "I've filled it up {times}, and don't ask me where it goes.",
    "It wants water every couple of stops, I've got a canister in the back.",
    "I fill it up at the rank, and the florist says it's her water. #joke #rank",
    "Water goes in. I don't know where it comes out.",
    'How much water does a car drink? Because mine drinks a lot.',
    "It's thirsty. All day.",
  ],
  'telling.smell': [
    "It smells of {smell}, {when}. | I've hung up three air fresheners, so now it smells of that and pine. #joke",
    '{smell}, {when}, and stronger with the windows shut.',
    'It smells of {smell}, {when}. | I notice it when I get back in after lunch.',
    '{smell}, {when}. | A lady got in, sniffed, and got out again on the other side. #joke #passenger',
    'Get in and smell it. | {smell}, {when}.',
  ],
  'telling.limp': [
    { if: { back: true }, mood: 'quiet', say: [
      'It has no pull, {when}. I let them past.',
      'It shakes, {when}. I came here in second. #drove',
      'It shakes, {when}. In the back they hold on. #passenger',
      'It shakes, {when}. I kept it under forty.',
    ] },
    "It doesn't pull, {when}, everybody goes past me.",
    'It shakes, {when}. | I had a dentist in the back, and he gave me his card. #joke #passenger #best',
    "It jumps about, {when}. | Everything that was on the dashboard is on the floor now, my papers, everything.",
    'It has no pull, {when}. | The bus overtook me. The BUS.',
    'It shakes, {when}. | Is that dangerous?',
  ],
  'telling.flat': [
    { if: { back: true }, mood: 'quiet', say: [
      'It has no pull, {when}. | Nothing shakes, it just stays behind.',
      "It's flat again, {when}. I took the short fares.",
      "It doesn't pull, {when}. | They look at their watches in the back. #passenger",
    ] },
    "It doesn't pull, {when}. | And it runs like silk, so explain that to me.",
    "It just doesn't go, {when}. | Nothing rattles, nothing shakes, it's polite about it. #joke",
    "It's got no legs, {when}. | A lorry overtook me, and he was carrying another lorry. #joke",
    "It's flat, {when}. | I put my foot down, and we discuss it. #joke",
  ],
  'telling.lamp': [
    "There's a red lamp, {when}. | I put a sticker over it, and now the sticker lights up. #joke",
    "The red lamp, {when}. | It says something about it in the handbook, but I've lent that to somebody.",
    "There's a red lamp, {when}. | It goes off again, so I thought, leave it.",
    "What's the red lamp for? | It comes on {when}.",
    'A red lamp, {when}. | Is that bad?',
    "The red lamp comes on, {when}. | They've all got a red lamp, haven't they?",
  ],
  'telling.died': [
    { if: { back: true }, mood: 'quiet', say: [
      'It stopped, {where}. I rolled it to the side.',
      'It died, {where}. People paid and got out. #passenger',
      'It stopped, {where}. I said it was the petrol.',
      "It stopped, {where}. I didn't even swear.",
    ] },
    'It just stopped, {where}, with people behind me hooting.',
    "It stopped, {where}. | Four suitcases and a tuba, and I carried the tuba, because he wouldn't. #joke #passenger #best #tail",
    'It stopped, {where}. | The others drove past, and one of them took my fare. #rank',
    "It died, {where}. | So I'm pushing, and the passenger's steering, and he's never driven in his life. #joke #passenger",
    'It stopped, {where}. | Why does it do that?',
    { if: { kerb: true }, say: [
      "It goes out the moment I stand still, with the whole rank watching. #rank",
      "It won't idle, it just goes out, and then I'm there turning the key.",
      'It goes out whenever I stand, and standing is half of what I do.',
    ] },
    { if: { back: true, kerb: true }, mood: 'quiet', say: [
      'It goes out when I stand still. And I stand a lot.',
      "It won't stay on. I've turned that key all morning.",
      'I stand still, and it goes out.',
    ] },
  ],
  'telling.service': [
    "Nothing's wrong with it, it's just time, do whatever it is you do.",
    "There's nothing wrong, it's only the service, so don't go looking for anything.",
    "It's only the oil and so on, the usual, I've got an hour.",
    'Service. You know what to do.',
    'Nothing broken. Not yet.',
    "It's due. Can you do it today?",
  ],
  // To have said everything, so that nobody can tell him later that he hadn't.
  'telling.also': [
    { if: { back: true }, mood: 'quiet', say: ['And {what}.', "There's {what}, too.", 'And {what}, on top of it.', 'Now {what} as well.', "And there's {what}. In case you ask."] },
    { if: { first: true, what: 'lamp' }, say: [
      'What does the red lamp mean?',
      "There's a red lamp. I'm saying it now, or I'll forget.",
      'Red lamp. Good or bad?',
      "Is a red lamp bad? Don't make that face.",
    ] },
    { if: { lamp: 'last' }, say: [
      '(He has the car door open already.) The red lamp. Do I have to worry about that?',
      '(He is halfway out of the door.) Oh, the lamp. The red one.',
      '(He leans in through the car window and taps on something.) This one goes red. Is it supposed to?',
      "(He comes back from the street.) And if the red lamp comes on, that isn't me.",
    ] },
    { if: { what: 'noise' }, say: [
      "And it makes a noise, too, but I can't do that one, not here. #joke #tail",
      "And there's a noise. You'll hear it, get in.",
    ] },
    { if: { what: 'lamp' }, say: [
      'And the red lamp, is that normal?',
      "And a red lamp. They've all got one, haven't they?",
      "Oh, and there's a red lamp, I hung my seeds in front of it. #joke #seeds",
      "There's a red lamp on, too. I'm only saying.",
    ] },
    { if: { what: 'steam' }, say: [
      "And it steams, from the front, white, you'll see it, you can't miss it.",
      'It steams, too. Not always.',
    ] },
    { if: { what: 'smell' }, say: [
      "And it smells, and it's not me, I've had other people sit in there. #joke",
      'And it smells. Get in, you tell me of what.',
    ] },
    { if: { what: 'limp' }, say: [
      "And it shakes, so if you see me nodding, that isn't me agreeing. #joke #best",
      "And it hasn't got any pull. I noticed on the hill.",
    ] },
    { if: { what: 'flat' }, say: [
      "And it's got slow, I tell them it's the traffic. #joke #passenger",
      "And it doesn't pull like it did. With four people in you notice.",
    ] },
    { if: { what: 'thirst' }, say: [
      'And it drinks water, I nearly forgot, I fill it up all the time.',
      "And it wants water. I've got a bottle in the door.",
    ] },
    { if: { what: 'start' }, say: [
      "And the starting, that's another thing, some mornings it does and some it doesn't.",
      "And some mornings it doesn't want to.",
    ] },
    { if: { what: 'died' }, say: [
      'And once it just stopped, by the post office, with everybody watching.',
      'And it stopped on me once. In traffic.',
    ] },
    'Oh, and {what}, that too, I knew there was something.',
    'And {what}, so write that down as well.',
    'And {what}. Did I say that?',
  ],

  // Not to be asked twice.
  'answer.when': [
    { if: { also: 'known' }, say: ['{when}, and {also} too.', '{when}. Oh, and {also}.'] },
    '{when}, or did I say that already?',
    "{when}, ask anybody who's been in the car.",
    '{when}. Why, is that bad?',
    '{when}. The others at the rank have heard it too. #rank',
    { if: { when: NOT_ALWAYS }, say: ["{when}, that's when you hear it best, so…", '{when}. Always.'] },
  ],
  'answer.since': [
    { if: { days: 1 }, say: [
      'Since yesterday, I was just coming back from the airfield, and there it was.',
      'Yesterday. Round about noon.',
    ] },
    "Since {weekday}, I'd just washed it, that's how I know.",
    { if: { days: { min: 2 } }, say: [
      '{days} now, I thought it would go away, they sometimes do.',
      "{days}, which for a taxi is, I don't know, a year? #joke #tail",
      '{days}. I know. I know.',
      '{days}. Maybe more.',
    ] },
    { if: { what: 'you' }, mood: 'quiet', say: ["Since here. {ago}. I drove out of that gate, and…", "Since you had it. I wasn't going to say it."] },
    { if: { what: 'work' }, say: ['It began {ago}, somebody\'d been at it, and I paid for that. #joke #tail'] },
    { if: { what: 'road' }, say: ['{ago}, I hit something, or something hit me, and nobody stopped.'] },
    { if: { what: 'sudden' }, say: ['It began {ago}, just like that, in the middle of somebody\'s sentence. #passenger'] },
    { if: { what: 'slow' }, say: ["It came slowly. I'd told three people that it's normal. #joke #passenger"] },
    'It began {ago}, and I turned the radio up, so… #joke #tail',
    '{days}. Does it matter?',
  ],
  'answer.who': [
    { if: { who: 'you' }, mood: 'cross', say: [
      "You did, {ago}, don't you remember, I was standing right there.",
      'You, and I paid for it, so somebody ought to know what was done.',
      'You did, {ago}, or have I got such an ordinary face? #joke',
      'You did. Who else?',
      "You. {ago}. Don't you write it down?",
    ] },
    { if: { who: 'cengiz' }, say: [
      'Him over there, with the printer, and he wiped his hand after shaking mine. #joke',
      "The one with the printer. Don't start.",
    ] },
    "{who}, {ago}, I'm not blaming anybody, I'm only telling you.",
    '{who} had a look, and it was fine for a while.',
    "{who}, because you were shut, or you weren't here yet, whichever it was.",
    '{who}, {ago}. Why?',
    '{who}. Cheap, too.',
  ],
  'answer.smell': [
    '{smell}, so I drive with the window down, even in this weather. #cool',
    '{smell}, and people look at me, and I look at the road. #joke #passenger',
    "{smell}, I'd say, but I've had a cold since the summer, so…",
    '{smell}. You get used to it.',
    "{smell}. Can't you smell it from there?",
    'Yes. {smell}. Is that a bad sign?',
  ],
  // To be out of here by the next fare, and to be believed.
  'answer.now': [
    { if: { what: 'noise' }, say: [
      'You want me to do it? Here? | {noise}',
      '{noise} | All day. With people in the back.',
      "Like this, and don't look at me while I do it. | {noise}",
      'This. | {noise}',
    ] },
    { if: { what: 'start' }, say: [
      "She starts when she likes, and that's never when I've got a fare.",
      "I turn the key, they look at me, I look at the roof.",
      "She won't start. Not like she should.",
    ] },
    { if: { what: 'start', key: 'clicks' }, say: ["Click. That's all. Click."] },
    { if: { what: 'steam' }, say: [
      'She boils, I stand there with the bonnet up, they think I sell corn. #joke',
      'Steam, at the front, with a customer in the back. #passenger',
      'She gets hot. Then nobody gets anywhere.',
    ] },
    { if: { what: 'thirst' }, say: [
      'She drinks more water than I drink tea, and you know me. #joke',
      "I fill it up in the morning, and at night it's empty again.",
      "It wants water. Where it all goes, that's your job.",
    ] },
    { if: { what: 'smell' }, say: [
      'It smells of {smell}, and everybody who gets in thinks it is me. #joke #passenger',
      'Of {smell}. Get in, shut the door, and wait.',
      "Of {smell}, so I hung up a lemon tree, and now there's both. #joke",
    ] },
    { if: { what: 'limp' }, say: [
      "She shakes, a lady asked me if that was the road, I said yes. #passenger",
      'It shakes. All my small change jumps.',
      "She shakes, and she won't pull, and I'm the one they hoot at.",
    ] },
    { if: { what: 'flat' }, say: [
      'No strength. A bus overtook me. A bus!',
      "I've got my foot right down, and she's still thinking it over. #joke",
      "She's tired. I do the nights, and she's the one who's tired. #joke",
    ] },
    { if: { what: 'lamp' }, say: [
      "A red lamp, and they all lean forward and ask me what it is. #passenger",
      'A lamp. The red one.',
      "The red one, so I put my hand over it, but it's still on. #joke #tail",
    ] },
    { if: { what: 'died' }, say: [
      'She goes out on me, in the middle of everything, and then they hoot.',
      'She stops. Just like that.',
      "She dies, and I wait, and I say something to her, and then… #tail",
    ] },
  ],
  // For you to say it first. If you make him say it, he says it in four words.
  'answer.about': [
    { if: { about: ['danger', 'patch', 'unchanged', 'used', 'broken', 'needless'] }, mood: 'quiet', say: [
      '{part.the}. Do you want to say it, or do I?',
      'Rıza looked at {part.the}. Then he looked at me.',
      'What brings me back? {part.the}. That brings me back.',
    ] },
    { if: { about: 'patch' }, mood: 'quiet', say: ["I've seen what's on {part.the}."] },
    { if: { about: 'unchanged' }, mood: 'quiet', say: ['{part.the}. You had it here for that, and then you…'] },
    { if: { about: 'needless' }, mood: 'quiet', say: ["{part.the}. There was nothing wrong there, and I'd told everybody…"] },
    { if: { about: 'used' }, mood: 'quiet', say: ['{part.the}. How many cars has that been in?'] },
    { if: { about: 'danger' }, mood: 'quiet', say: ["I've had people in the back. With that. #passenger"] },
    { if: { about: 'broken' }, mood: 'quiet', say: ['{part.the}. It was whole when I came here.'] },
    { if: { about: 'waved off' }, mood: 'quiet', say: [
      'I stood here and asked you. You said, nothing.',
      "You told me not to worry. So I didn't, and…",
      'The thing I asked you about. That.',
    ] },
    { if: { about: 'invented' }, mood: 'quiet', say: [
      "You said something's coming. I've been waiting for it at every red light.",
      "What was it that was coming? Because nothing's coming.",
      "Rıza looked for it. Twice. There's nothing coming.",
    ] },
    { if: { about: 'loose' }, mood: 'cross', say: [
      "Something was loose, and I found out with a fare in the back. #passenger",
      'Somebody forgot to tighten something, and it wasn\'t me.',
      'Loose. Something in there was loose.',
    ] },
    { if: { about: 'tool' }, say: [
      "I've driven something of yours round town, so who's paying for that? #joke",
      'You left something in there. I nearly sold it. #joke',
      "There's something of yours in my car.",
    ] },
    { if: { about: 'dear' }, mood: 'cross', say: [
      "I told them at the rank what I'd paid. They all went quiet. #rank",
      "What I paid last time, that's what, because I've been asking round.",
      'The bill. Have you got a minute?',
    ] },
    { if: { about: ['died', 'failed'] }, say: [
      'It held {days}, and then I was at the airfield, and…',
      "It's gone again. {days}, that's what it did.",
      "It was good, I'd told everybody it was good, and now look.",
    ] },
    { if: { about: 'still' }, mood: 'cross', say: [
      'The same. The very same.',
      "You had it here, I got it back, and it's still doing it.",
      "I gave it {days}, I thought it might still be thinking about it. #joke",
    ] },
    { if: { about: 'worse' }, mood: 'cross', say: [
      "Now it does something else, and I'd just got used to the first. #joke",
      "It's worse. I didn't know it could do worse.",
      "It never did that before. Not once.",
    ] },
    { if: { about: 'asked' }, say: [
      'You asked me to come. Have you forgotten?',
      "You said come back, so I turned down a fare, and here I am.",
      "Me? You wanted to see me.",
    ] },
  ],
  // Not to have made it worse.
  'answer.did': [
    { if: { act: 'fluid.pour' }, say: [
      "I filled it up, you're allowed to do that, everybody does that.",
      "I put water in. That's all I did.",
    ] },
    'I may have tightened something, it was two in the morning, and dark.',
    "I had it open, and then I closed it again, that's all.",
    'I helped a little, it was raining and I had to do something.',
    'I had a look at {part.the}, just a look, with a spanner. #joke #tail',
    'Me? A bit.',
    "I only wanted to see. Is it worse now?",
  ],
  'answer.no': [
    { if: { ask: 'what' }, say: [
      "Nothing now, and the moment I'm round that corner it starts, you'll see.",
      "It isn't doing anything. I know. I know how that looks.",
      'Now? Nothing. She behaves when there are people about. #joke',
    ] },
    { if: { ask: 'when' }, say: [
      "It doesn't, that's the thing, today she's as quiet as a judge.",
      "Never, not in two hundred kilometres, and I had the radio off.",
      "It doesn't do anything. I'm telling you what it doesn't do.",
      "Not at all. I'd know, I live in there.",
    ] },
    { if: { ask: 'who' }, say: [
      "Nobody. I don't let anybody near it, I'm only letting you because Sabri's here.",
      "Nobody, who would I let in there, I wouldn't even let my brother. #family",
      "Nobody, and don't look at me like that, I've only got the one car.",
      "Nobody. Who'd want to?",
      "You're the first. Be careful.",
      'Nobody. Why, does it look like it?',
    ] },
    { if: { ask: 'smell' }, say: [
      "No, and I'd know, I'm in it all day.",
      "Nothing, and I drive with the window down, my left arm is proof.",
      "It smells of me and sunflower seeds, so nothing you'd need to know. #joke #seeds",
      'No. I can smell a bad tip from the back seat.',
      'No. Should it?',
    ] },
    { if: { ask: 'did' }, say: [
      'Nothing, why, was I supposed to do something?',
      "No, nothing, and I'd tell you, I tell everybody everything.",
      "Me? I drive it and you mend it, that's how we've divided it up. #joke",
      'Me? No.',
      "I wouldn't dare.",
      'What would I do in there?',
    ] },
  ],
  'answer.needs': [
    "What do you think? To eat.",
    "Every day, all day, she cools down when I sleep, and I don't sleep.",
    "Every hour she stands here somebody else has my passengers.",
    "Two hundred kilometres a day. That's what I need it for.",
    "It's a taxi. It needs to be a taxi again.",
  ],
  // Nobody has to hear about it.
  'answer.mine': [
    { if: { was: true }, say: [
      "That's mine, and if the rank asks, it was something with the engine. #rank",
      "Two hundred kilometres a day I've been driving that about?",
      "I've had the whole back seat out for that. #best",
      '(He takes it out of your hand and puts it in his jacket.) It was the engine. #joke',
    ] },
    { if: { was: false }, say: ["That's mine, where was it, I've been telling people they'd stolen it.", 'Give it here. I looked for that for a week.', "Mine. Don't ask."] },
  ],
  'answer.not_mine': [
    { if: { was: true }, say: [
      "A passenger's, they leave everything in there, umbrellas, a shoe, once a tooth… #passenger #joke #tail",
      'And whoever left that in there pays for this, do they?',
      "Not mine. I knew it. I told you it wasn't her.",
    ] },
    { if: { was: false }, say: ["No. Somebody left it, they all leave something. #passenger", 'Not mine. Is it worth anything?', "Never seen it, and I'm in there all day."] },
  ],
  'answer.lies': [
    { mood: 'sly', say: [
      'Not me, what would I want {slip}?',
      '{slip}? Why, who says anybody was there?',
      "Nobody, and nobody's been {slip}, either. #joke #tail",
      '{slip}? No. Why?',
      "I didn't see anybody. Did you?",
    ] },
  ],

  // To hear the price, and to have thought so himself.
  'claim.believes': [
    { if: { action: 'replace' }, say: [
      '{part.the}, I thought so, I was going to say that. #joke',
      'Have you got one here?',
      "I'd have sworn it was the petrol.",
      '(He looks at it, and then at his watch.)',
      '(He nods before you have finished.) Yes, yes. What does that come to?',
      'What do people call that? They\'ll ask me at the rank. #rank',
      "Is that all? I thought it was the whole engine.",
      'Did Sabri teach you that, or did you know it before?',
      '(He bends down, looks, and says nothing for once.)',
    ] },
    { if: { action: 'adjust' }, say: ["A turn of a screw, so I could've done that, if I'd known where.", "That's all? One turn?"] },
    { if: { action: 'clean' }, say: [
      "Dirt, that's all, good, so then it can't cost much, can it?",
      'Dirt, yes, it\'s a taxi, you should see the back seat on a Saturday. #joke',
      'Only dirt? Good.',
    ] },
    { if: { action: 'mend' }, say: [
      'For now is fine, I only need it till the end of the month.',
      "For now, and you say so straight out, I didn't expect that.",
      'For how long?',
    ] },
    "All right, you've looked, I saw you looking, so let's hear the price.",
    "Fine, if that's what it is, do it, I've got a fare at four.",
    "So that's it, all right, I'm no mechanic, so how long does it take?",
    'Fine. Do it.',
    'If you say so. How much?',
    'And then I can drive again? Today?',
    'So it isn\'t me. Good.',
    'Right. And the price?',
  ],
  // Not to be taken for a fool.
  'claim.doubts': [
    { if: { action: 'nothing' }, mood: 'cross', say: [
      "There's something, I'm telling you, I'm the one who drives it.",
      'Come for a drive with me, sit in the back, then tell me that.',
      'Nothing? Two hundred and twenty kilometres a day I sit next to that nothing. #joke #best',
      "Look again. I'll wait.",
      'Nothing? Then why does it do it?',
    ] },
    { mood: 'cross', say: [
      "{part.the}? I've had this car nine years, I'd know.",
      "Show me, because I've heard that before, and it was something else that time.",
      'The last one who told me that drives a Mercedes now. #joke',
      "Are you sure, or do you think so, because that's two different prices. #joke",
      '{part.the}? Really?',
      "No. That's not it. I'd feel that.",
      'Says who?',
      'Did you look, or did you guess?',
    ] },
  ],
  'claim.old_part': [
    { mood: 'sly', say: [
      'The old one comes with me, so I can see what I paid for.',
      "And I'll have the old one, I've got a box for those at home.",
      "Put the old one on the front seat, I'll show it to the others. #rank",
      'And the old one?',
      "Don't throw the old one away.",
      '(He holds out an empty bag.) For the old one.',
      "The old one's mine. I'll want to see it.",
      'Where do you put the old ones? Mine goes in my boot.',
    ] },
  ],
  'claim.relieved': [
    { mood: 'warm', say: [
      'Nothing, and you tell me that, you could have sold me anything just now.',
      "Nothing, good, then I can still make the four o'clock to the airfield.",
      "Come and tell them that at the rank, they've got money on it. #joke #rank",
      'Nothing? You mean that?',
      "Good. Then I'm off.",
    ] },
  ],
  // The better cards. And then it is quiet, and he can't keep his face straight.
  'deal.done_already': [
    { if: { uses: true }, mood: 'sly', say: [
      "You've done it already? Ha. Then let's talk about the price again. #joke",
      "It's done? Then what have you got left to sell me? #joke",
      "Already? You never do that first, didn't Sabri tell you? #tail",
      "Done already, and I'm to pay for it as if it weren't?",
    ] },
    { if: { uses: true, gone: 'noise' }, mood: 'sly', say: ["It's gone, I can hear that, so now I'm in no hurry. #joke #tail"] },
    { if: { uses: false }, mood: 'warm', say: [
      "It's done already? Then say something, quick, before I think of a number. #joke",
      "You've done it. All right. What do I owe you?",
      "Done? And you never said a price? You won't get rich like that.",
    ] },
  ],
  // The car. Without it he has nowhere to sit.
  'claim.overnight': [
    { if: { stays: true, apart: false }, say: [
      "Overnight? Then I'll drive nobody tonight, but then it's done.",
      'Fine, but be here early, I start at six.',
      "All right, keep it, one evening at home won't kill me.",
    ] },
    { if: { stays: true, apart: true }, say: [
      "Well, I can't drive it home like that, can I, so keep it.",
      "In pieces? Then I haven't got much choice, have I?",
      "Keep it, then, and count them, all those bits.",
    ] },
    { if: { stays: false }, say: [
      "No, that's my night shift, I need it back today.",
      "Overnight? And who drives my fares, you?",
      "No. Today, or I'll take it as it is.",
    ] },
  ],
  'claim.only_car': [
    { if: { apart: true }, mood: 'cross', say: ["We've stopped, you and I. Screw her together.", "Don't talk, screw. I'm standing here.", 'Not for ten, not for a hundred. All of her, back in there.'] },
    { if: { apart: false }, mood: 'cross', say: ["I've gone already. You just haven't seen it yet. #joke", 'No more numbers. The key.', 'Keep that one for the next man.'] },
  ],
  'claim.waits': [
    { if: { stays: true }, say: [
      "Keep it, I'll be at Şeref's, and if a fare asks, I'm coming.",
      "Fine, till when, roughly, because I've told my daughter I'd pick her up. #family",
      "Then I'll go and sit in somebody else's taxi, in the back. #joke #best #tail",
      'Fine. Ring me at the rank. #rank',
      'How long? An hour? Two?',
      '(He gives you the key, and goes back for his seeds.) Be careful with it.',
    ] },
    { if: { stays: false }, mood: 'cross', say: [
      "I'll wait with it, I've got nowhere to go without it.",
      "Later is no good to me, I've got the airfield at four, so…",
      "I'm not leaving it here, I need it, it's how I eat.",
      "No. I'm staying with it.",
      'And what do I drive till then?',
    ] },
  ],

  'proof.convinces': [
    { if: { what: 'part' }, say: [
      "All right, that's finished, you can see that, even I can see that.",
      "Give it here, that's going on my dashboard, so people can see it.",
    ] },
    { if: { what: 'strip' }, say: [
      "So that's it, that jump there, that's me, that's my engine?",
      "My heart man has a machine like that, and he doesn't explain it either. #joke",
    ] },
    { if: { what: 'rag' }, say: ["That came out of mine? And I've been driving my daughter about in it. #family"] },
    { if: { what: 'rod' }, say: ['Yes, all right, I can hear it, take it out of my ear now. #joke'] },
    'All right, I believe you, so now tell me what it costs.',
    'So I was right, there was something, and they said I was imagining it.',
    "Fine, that's clear, I won't say another word about it, so how much?",
    'Oh. That\'s ugly.',
    'Yes. I see it.',
    'And I drove here like that? #drove',
    'All right. All right. How much?',
  ],
  'proof.shrugs': [
    { if: { what: 'strip' }, say: ["That's a piece of paper, my nephew does those, and he's four. #joke #family #tail"] },
    { if: { what: 'rag' }, say: ["A dirty rag in a garage, and that's supposed to cost me money. #joke"] },
    { if: { what: 'rod' }, say: [
      'I sit in it all day, so I know what it sounds like.',
      "I hear an engine, that's all I hear, so what am I listening for?",
    ] },
    { if: { what: 'part' }, say: ['It looked like that when I bought it, and it drove then, too. #joke #tail'] },
    { if: { what: ['part', 'strip', 'rag', 'box'] }, say: [
      "I'm looking, but I don't see it, so you'll have to explain.",
      "That doesn't tell me anything, show me where it goes.",
      'What am I looking at?',
    ] },
    'Very nice, and what has that got to do with my money?',
    'And?',
    "Could be anything, that.",
  ],
  'proof.backfires': [
    { mood: 'cross', say: [
      'I know that one, somebody showed me that one last year, in another garage.',
      "You keep that in a box, don't you, for people like me.",
      "That never came out of my car, that's off a tractor or something. #joke",
      'Whose is that? Not mine.',
      'Put that away.',
    ] },
  ],

  'shake.insulted': [
    { mood: 'loud', say: [
      "{price}, come on, what does it really cost?",
      "{price.brisk}? The whole car didn't cost me much more than that.",
      '{price}? I could leave it at home and take taxis. #joke #best',
      'Say that again, slowly, because I want to tell it right at the rank. #joke #rank',
      '{price.brisk}? For THAT car?',
      'Say it to Sabri. Go on. Say it to his face.',
    ] },
  ],
  // To win, or to be beaten by somebody who knows how. And to be able to say the price at the rank.
  'shake.offers': [
    { if: { moved: false }, mood: 'sly', say: [
      "I can wait, I've waited for people who had weddings to get to. #once #joke #passenger #best",
      "That's where I stop, so shake on it or let go. #once",
      "Şeref will be here in a minute, and then we'll both be sorry. #once",
      "My arm's all right, how's yours? #once",
      'Well? #once',
      '(He looks past you at the clock.) #once',
      '(He cracks a seed with his free hand, and waits.) #once',
      "They're hooting out there, that's because of me, but go on, go on. #once",
      "I've said mine. #once",
      '(He goes on shaking, and whistles through his teeth.) #runner',
      '(He blows out his cheeks, and holds on.) #runner',
    ] },
    // Eighty-five what? He'd rather say it twice than be taken for somebody who says it short.
    { if: { gap: true, count: 1 }, mood: 'sly', say: [
      '{theirs}. Not {theirs.tenfold}. {theirs}. #once',
      "{yours}? What, for this? | I was thinking {theirs}, and that's for all of it. #once",
      "{yours}? I'm not buying the garage. | I've got {theirs} in all. #once #joke",
      "{theirs}. You heard right. That's what I came with, for everything. #once",
      'I thought {theirs}, for everything. | And I thought that was a lot. #once',
    ] },
    { if: { gap: true }, mood: 'sly', say: [
      "{theirs}. That's the whole number, there's nothing after it. #once",
      "We're not even in the same street. {theirs}, for everything. #once",
      "{yours} I've never seen in one place. | {theirs}, all in. #once",
      '(He writes it in the dust on the wing: {theirs}. And underlines it.) That. #once',
    ] },
    // One number too many, if nothing happens. So something does.
    { if: { event: true }, mood: 'sly', say: [
      "(A horn, outside, and it doesn't stop.) I'M COMING! | {theirs}. #once",
      '(A bus goes past, and nobody can hear a thing.) … I said {theirs}. #once',
      '(The cat has sat down on his foot.) {theirs}. | Not you. #once #joke',
      "{yours}? I heard {theirs}. This ear's no good. #once #joke",
      "(He counts the notes with his thumb, and stops.) {theirs}. No wait, that one's a receipt. #once #joke",
      "(He turns to the old man's chair.) Sabri, {theirs}. Is that too much? | … He isn't saying. #once",
      "(Something falls off a shelf at the back.) That wasn't me. | {theirs}. #once #joke",
      '(He wipes his other hand on his trousers.) {theirs}. #once',
      '{theirs}. | Forget that. I never said that. #once',
      "(The boy from the tea house puts two glasses down beside you.) {theirs}. Before it's cold. #once #tray",
      "(He looks at his feet, and moves them back.) {theirs}. What are you looking at? #once",
      '(He holds up fingers, looks at them, and adds one.) #once',
      '(He looks at the ceiling, and his lips move. He is counting fares.) #once',
      '(He puts his keys in the other pocket, one-handed, and it takes a while.) #once',
      '(He shows you {theirs} on his fingers.) #runner',
      '(A seed goes down the wrong way. He coughs, and holds on.) … {theirs}. #once #seeds',
      "(Somebody puts their head round the door.) Quick. {theirs}. #once",
      '(He pulls his sleeve down over his watch.) {theirs}. #once',
      '(He moves out of the sun, and you have to move with him.) {theirs}. #once #sunny',
      '(A motorbike stops outside, and somebody calls his name.) Later! | {theirs}. #once',
    ] },
    { if: { count: 1 }, mood: 'sly', say: [
      "{theirs}, and quickly, there's a fare waiting at the airfield. #once #remark",
      "{theirs}, and I've thought about it. #once #remark",
      "I've been thinking of {theirs}, all the way from the rank. #once",
      '{theirs}, and that\'s in cash, now, in your hand. #once #remark',
      "Let's start at {theirs}, and see where we end up. #once",
      "{theirs}, that's what I've got on me, I've just filled up. #once #remark",
      'How about {theirs}? #once',
      '{theirs}? Is that something? #once',
      '(He looks round at the old man, and back at you.) {theirs}. #once',
      '(He holds up his other hand: {theirs}, in fingers.) #once',
      "Don't laugh. {theirs}. #once",
      'What would you say to {theirs}? #once',
    ] },
    { if: { count: { min: 2 } }, mood: 'sly', say: [
      '{theirs}, the tyres are due as well this month, so… #once #remark',
      "{theirs}, and for that I drive people about till dinner time. #once #remark",
      "{yours}? I'd drive you to the sea for that. #once #joke",
      "{theirs}, and I'm losing money just standing here. #once #remark",
      '{theirs}, I had a customs officer once who shook like you. #once #joke #passenger #remark',
      "{theirs}, and I'll send you people from the rank. #once #rank #remark",
      "{theirs}, let me just count, yes, {theirs}. #once #remark",
      "{theirs}, and I still have to fill up today. #once #remark",
      "{theirs}, and my daughter says I always pay too much. #once #family #remark",
      "{theirs}, or they'll laugh at me at the rank. #once #rank #remark",
      "{theirs}, and don't tell anybody I went up that far. #once #remark",
      "{theirs}? #once",
      "And for {theirs}? #once",
      'Would you do it for {theirs}? #once',
      '(Şeref is going past outside with his tray.) ŞEREF! {theirs}! You heard that! #once #joke #tray',
      '(He counts notes out of his wallet, and stops at {theirs}.) #once #best',
      '(He counts notes on to the wing.) … {theirs}. And that was lunch. #once',
      '(Fingers in the air: {theirs}.) #once',
      "{theirs}. You're smiling. Why are you smiling? #once",
      'What would Sabri have taken? {theirs}? #once',
      "{theirs}. That's my last word. #once",
      '(He turns round to look at his taxi.) {theirs}. #once',
      '{theirs}. Say something. #once',
    ] },
    { mood: 'sly', say: ['{theirs}. #runner', 'All right, {theirs}. #runner', '{theirs}, then. #runner', 'Say {theirs}. #runner', 'Make it {theirs}. #runner'] },
  ],
  'shake.not_yet': [
    { mood: 'sly', say: [
      "Leave the other hand where it is, we're not done here.",
      "Hold on, I haven't said yes, I'm still thinking.",
      "Not yet, you have to feel it, there's a moment, and that wasn't it. #joke",
      'Not so fast.',
      'Did I say yes? When?',
    ] },
  ],
  'shake.deal': [
    // You hear him give in.
    { if: { far: true }, mood: 'warm', say: [
      "All right, all right, you've worn me down.",
      'Go on, then, before I think about it any longer.',
      "It's more than I came with, but I need the car.",
      '{price}. That hurts.',
      "Fine. Don't tell them at the rank. #rank",
      '(He looks up at the roof.) All right.',
      '{price}? … Take it.',
      "You're worse than Sabri was. #joke",
      "And I came here because you're cheap. #joke",
    ] },
    { if: { whose: 'yours' }, mood: 'warm', say: [
      'Fine, your number, and now let go.',
      "All right, you win, and I don't say that often, so remember it. #joke #tail",
      'Your number. This once.',
      '{price}. Quick, before I change my mind.',
      "You don't blink much, do you? All right.",
    ] },
    { if: { whose: 'theirs' }, mood: 'sly', say: [
      "Good, that's what I said, so we're done.",
      'That was my number, and you just took it, are you feeling all right? #joke',
      "See? That wasn't hard.",
      '{price}? Really? Good.',
      'That was quick. Good.',
      'Ha.',
      "Wait. You're saying yes?",
      "I'd have gone higher, you know. Too late. #joke",
    ] },
    { if: { whose: 'middle' }, say: [
      "All right, because it's Şeref, and because my tea is getting cold.",
      "Şeref, two more minutes and I'd have had it. #joke",
      'When Şeref says it, nobody argues.',
      'Fine. Give me that tea.',
    ] },
    { if: { done: false }, mood: 'warm', say: [
      "Done, so now get on with it, I've got people waiting.",
      'Done, and how long do you need, because I could just wait here?',
      'Done. Where do I sit?',
      "All right. When's it ready?",
    ] },
    { mood: 'warm', say: [
      "Good. Now I'm hungry.",
      'Done. Give me my hand back.',
      "That's that. Have you got a light?",
    ] },
  ],
  // Nobody lets go before he does.
  'shake.back': [
    { seen: 'You have let go. His hand is quicker.', mood: 'sly', say: [
      'Where are you going? {theirs}!',
      "Hey, that's a hand, not a door handle. {theirs}. #joke",
      "All right, all right, {theirs}, and give me that hand back.",
      '{theirs}. You were really going to go?',
    ] },
  ],
  'shake.leaves': [
    { mood: 'cross', say: [
      "Leave it, I'll drive it the way it is, I've driven worse.",
      "We're not getting anywhere, and I've missed two fares standing here, so goodbye.",
      "Then I'll go across the street, he's expensive too, but he prints it out. #joke #best",
      "I've got to go. I'll think about it.",
      "Not at that price.",
    ] },
  ],

  'hand.still': [
    { if: { what: 'noise' }, mood: 'cross', say: [
      "Listen, there, that, that's exactly what I came in with.",
      "You've done something, I can hear that, but not to the noise. #joke",
      "There. THERE. That's it.",
    ] },
    { mood: 'cross', say: [
      "It's still doing it, so switch it off and have another look.",
      "That's just what it did this morning, so what have we been doing here? #drove",
      "I came with that, and I'm not going home with it.",
      'And that? What was that?',
      "It hasn't gone. I'm not mad.",
    ] },
  ],
  // Not to have a second thing. He can't pay for the first.
  'hand.new': [
    { mood: 'cross', say: [
      "And that? That wasn't me.",
      "What's that now, I came with one thing and I'm not leaving with two.",
      "Wait. Wait. What's that?",
      "It didn't do that this morning, and I was in it all morning. #drove",
    ] },
    { if: { what: 'noise' }, mood: 'cross', say: ["I know everything she does, and she's never done that."] },
    { if: { what: 'steam' }, mood: 'cross', say: ["What's coming out of there? Is that supposed to come out of there?"] },
    { if: { what: 'lamp' }, mood: 'cross', say: ['And the lamp? That was dark when I came.'] },
    { if: { what: 'start' }, mood: 'cross', say: ["Again. Turn it again. That can't be it."] },
  ],
  'leave.whole': [
    "I'm not driving off in half a car.",
    "What about {part.the}? I've got to drive with that.",
    "Finish {part.the}, I'll stand here, I'm not saying anything.",
    { if: { more: { min: 1 } }, say: ["That's not finished, that, and that, and what's that over there?", "All of it, please. I've got people waiting."] },
  ],
  // He has looked at your hands since you said it.
  'hand.old_part': [
    { mood: 'sly', say: [
      '(He holds his hand out, flat.) The old one.',
      "First the old {part}, then the money, that's what we said.",
      "You've still got something of mine, haven't you?",
      "Where's the old {part}? I asked for {part.it}.",
      'And the one that came out? For my box.',
    ] },
  ],
  'old_part.right': [
    'Because of that?',
    "I'd have thrown that out myself, looking like that.",
    "That's going on the dashboard, so everybody can see what I put up with. #passenger",
    "Good. That's mine.",
    'Look at the state of that.',
  ],
  'old_part.wrong': [
    { mood: 'cross', say: [
      "That's never been in my car.",
      "Whose is that? Don't tell me it's mine.",
      "I know what mine looked like, I've had it open on the roadside.",
      '(He turns {part.it} over once, and gives {part.it} back to you.) No.',
    ] },
  ],
  'old_part.gone': [
    { if: { again: false }, mood: 'quiet', say: ['Gone where?', 'Then show me the bin.', 'I said keep the old one, and you nodded.'] },
    { if: { again: true }, mood: 'quiet', say: [
      "That's two of mine now.",
      'Mine as well? Like the last one?',
      'Do the old ones walk out of here by themselves? #joke',
      'Then I want to see the bin, this time.',
    ] },
  ],
  'also.declines': [
    'What we shook on, nothing on top, I know how that goes.',
    '{price}? Not today.',
    'You start with one thing and finish with the whole car.',
    'Next month. This month there were tyres.',
    "Leave {part.the} alone, I came about something else.",
  ],
  // The one time he has nothing to say. He always knew, a little, and would rather have been wrong.
  'own.hears': [
    { if: { what: 'nothing' }, say: [
      'What about {part.the}? What did you do?',
      "Don't do that to me, I nearly dropped my keys.",
      "{part.the}? There's nothing wrong with that, is there?",
      'You what?',
    ] },
    { if: { what: TOLD }, mood: 'quiet', say: [
      '(He takes the sunglasses out of his hair, and puts them on.)',
      'Say that again.',
      '(For once he says nothing.)',
    ] },
    { if: { what: 'broken', mended: true }, say: ["And it's right again? Then why are you telling me?"] },
    { if: { what: 'broken', mended: false }, mood: 'quiet', say: ['How long will that take?', "And you're telling me that. Just like that."] },
    { if: { what: ['patch', 'unchanged', 'used', 'needless', 'invented'] }, mood: 'quiet', say: ['I looked at you that day, and I thought, no.', 'I sent my brother here. #family'] },
    { if: { what: 'danger' }, mood: 'quiet', say: ['Give me the key. Wait. You keep the key.'] },
    { if: { what: 'waved off' }, mood: 'quiet', say: ['I stood here and asked you.'] },
    { if: { what: 'loose' }, say: ['How loose?'] },
    { if: { what: 'tool' }, say: ['I emptied the whole boot because of that. Twice.', "That was you? I've been asking people whose it is. #passenger"] },
    { if: { what: 'failed', mended: true }, say: ["So that's what it was. And it's right now?", 'It held for a while, I give you that.', 'These things happen, but why does it always happen to me?'] },
    { if: { what: 'failed', mended: false }, say: ["That again? I thought we'd done that.", 'And how long will it hold this time?', "I've got people waiting, and it's that again."] },
  ],
  // For it to be true, because he is going to tell everybody.
  'hand.takes': [
    { if: { say: 'new' }, say: [
      "I'll tell the whole rank you said that, all eleven of them. #rank",
      'Switch it on again, I just want to hear that once more.',
      "Then I'm off to the airfield, and if it holds, I'll tell everybody.",
      "Good as new, you hear that, Sabri, as new, after nine years and…",
      "Nothing, not a sound, so what are they going to laugh about now? #joke #rank #best",
      'Is it on? Is that running? #joke',
      "Quiet. I'd forgotten what that's like.",
      "Good. Don't touch anything else.",
      '(He turns the radio off.) Good.',
      'As new? Can I say that to people?',
    ] },
    { if: { say: 'holds' }, say: [
      'Fine, but how long, because I do a thousand kilometres in a week.',
      "You looked at me when you said that, so I'll listen for it.",
      'Not forever, what is, but give me a week, can you?',
      "Till Friday would be good, there's a wedding, forty people and one taxi. #joke #passenger",
      'How long is not forever?',
      "You said so. That's something.",
      'Will it get me to the airfield? And back?',
    ] },
    { if: { say: 'more' }, say: [
      'Something is always coming. What is it this time?',
      "Next month, then, because this month there's the tyres, and the school, and…",
      "And you tell me that now, while I've still got my wallet out. #joke",
      'How bad?',
      "Not today. Tell me next time.",
      "And if I don't do it?",
    ] },
    // Second time, and nobody mentions money. He only listens.
    { if: { say: 'free', found: true, back: true }, mood: 'quiet', say: [
      'Leave it running a bit longer.',
      "All right, I'm listening, and I don't hear anything, and that's good.",
      'So that was it. I want to drive it round the block first.',
      '(He listens with his head on one side.) Yes.',
    ] },
    { if: { say: 'free', found: true }, mood: 'warm', say: [
      "You don't have to do that, I can pay, I've got it here.",
      'So what do you want for it, because nobody does that round here.',
      "Now I'll have to say something nice about you, all day, to strangers. #joke #passenger #best #tail",
      "Nothing? You'll never get a roof on this place that way, but thank you. #joke #tail",
      'Nothing? Why?',
      "What's the catch?",
      'No. Take something. Here, have some seeds. #seeds',
    ] },
    { if: { found: false, minds: false }, say: [
      "You couldn't find it, and you say so. That's something.",
      "Then it'll go on doing it, and I'll ask somebody else.",
      'Nothing? Then nobody knows, that makes two of us.',
    ] },
    { if: { found: false, minds: true }, mood: 'cross', say: [
      "All that time, and you don't know, and I've driven nobody.",
      'You could have said that first, before I lost the day.',
      "Then give me the key, I'll ask somebody who knows.",
    ] },
  ],
  'hand.senses': [
    { mood: 'quiet', say: [
      'Say that again. Look at me this time.',
      "Hm. Your ear's gone red.",
      '(He takes the key without looking away from you.) So I can tell them that, at the rank? #rank',
      '(He waits a moment longer than he has to.) Fine.',
      "You're sure? Because I tell everybody, so if you're not sure…",
    ] },
  ],
  // For it to add up tonight.
  'hand.pays': [
    { if: { price: 0 }, mood: 'warm', say: [
      "I had it in my hand already, look, so then the tea's on me.",
      "Then I'll bring you something, I drive past a bakery every morning anyway.",
      'Then let me at least pay for the tea, how many was it?',
      "All right. I won't forget it.",
      '(He puts a handful of seeds on the bench.) There. #seeds',
      "Then I'll drive you home tonight. No arguing.",
    ] },
    // Once he tells you why. After that he throws it, and you know.
    { if: { price: { min: 1 }, siftah: true, taught: false }, seen: 'He holds out the money, and throws it on the floor.', say: [
      'First today? Then it goes on the floor, for luck, so pick it up. #custom',
      "The first money, that has to touch the floor, or it brings no luck. #custom",
      "I'm the first? Then down it goes. That's luck, that's how it's done. #custom",
    ] },
    { if: { price: { min: 1 }, siftah: true }, say: [
      '(He throws the money on the floor.) For luck. #runner',
      '(He throws the money on the floor, and is already looking for his key.) #runner',
      '(He throws the notes down. One of them slides under the car.) #runner',
      '(He drops the money on the floor and waits until you have picked it up.) #runner',
    ] },
    { if: { price: { min: 1 } }, say: [
      "{price}, wait, I'll count it again, it's not because of you. #best",
      "There, and now I'll be driving till ten to get it back.",
      '{price}, mostly coins, people give me coins, what can I do? #passenger',
      "Count it, I've been giving change since six, so I'm seeing double. #joke",
      'Count it. I have, twice.',
      'Have you got change? No? Never mind.',
      "(He counts it into your hand, note by note.) … {price}. #best",
      "Take it, quickly, before I look at it. #joke",
      "That's my whole morning, I've added it up.",
      "Here. One of them's wet, that was a fisherman. #passenger",
    ] },
    { if: { less: true }, say: [
      "{price}, because not forever isn't {agreed}, you said it yourself.",
      "We said {agreed}, but that was for good, so here's {price}.",
      "It won't last, you say, so I pay {price}, and we're even.",
    ] },
  ],

  // He has boasted about you. That is what hurts, so he says so, and then he wants to be paid back in the same hand.
  'comeback.patch_sold_as_new': [
    { if: { how: 'towed', weather: 'rain' }, mood: 'sad', say: [
      'I told the whole rank you were good. | They watched me go past on the hook, in the rain. #rank #best #beats',
      'She had to walk. My passenger. In those shoes. #passenger',
      'On the hook. Past the rank, in the rain. #rank',
    ] },
    { if: { how: 'towed' }, mood: 'sad', say: [
      'I told the whole rank you were good. | They watched me go past on the hook. #rank #beats',
      'Everybody I drove this week, I told about you… #passenger',
      'What does a tow truck cost, do you know?',
    ] },
    { if: { how: 'pushed' }, mood: 'sad', say: [
      'The others pushed me here. Nobody said anything. #rank',
      'Can they have some tea, the ones who pushed?',
    ] },
    { if: { lastSay: 'new' }, mood: 'sad', say: [
      "'Good as new.' I said that to people.",
      'I said it to everybody, good as new, and…',
    ] },
    { mood: 'quiet', say: [
      "{material}. I'd told them all you…",
      'I wanted to show somebody your work, so I…',
      "After {days} I'd stopped listening for it.",
      '{material}. Where do you even buy that?',
    ] },
  ],
  'comeback.part_not_changed': [
    { if: { action: 'replace' }, mood: 'quiet', say: [
      "There's a dot on it. My daughter did that. #family",
      '{price} for a new one. This is mine.',
      "I only checked the oil. It's the same one.",
      "You didn't change it. You just said so.",
      'Was there no time? You could have said.',
    ] },
  ],
  // He'd have believed it. He had looked at your hands.
  'comeback.not_done': [
    { mood: 'quiet', say: [
      "Rıza looked at {part.the}. Nobody's been near it, he says.",
      '{price}, for {part.the}. And you did what?',
      "You never touched {part.it}. You just said so.",
      'Rıza laughed. Then he saw my face, and…',
    ] },
    { if: { action: 'clean' }, mood: 'quiet', say: ['I put a finger on {part.the}. This one. Look at it.'] },
    { if: { action: 'adjust' }, mood: 'quiet', say: ["Half a turn, Rıza says. That's all I'd paid you for. Half a turn."] },
    { if: { action: 'mend' }, mood: 'quiet', say: ["You said mended. It's as it was. I looked."] },
  ],
  'comeback.part_not_needed': [
    { if: { action: 'replace' }, mood: 'quiet', say: [
      'So what did I pay for, if the old…',
      "Rıza's got my old one. He says it's perfect.",
      'The old one was fine. Did you know that?',
    ] },
    { if: { action: ['adjust', 'clean', 'mend'] }, mood: 'quiet', say: [
      "Rıza says {part.the} was fine before. Did you know that?",
      'So what did I pay for, if there was nothing with {part.the}…',
      "There was nothing wrong there. I'm told.",
    ] },
  ],
  'comeback.used_sold_as_new': [
    { if: { grade: 'used' }, mood: 'quiet', say: [
      "You said new. It's been in another car.",
      "There's somebody else's paint on it. Whose?",
      'Rıza looked at it. He knew whose it was.',
    ] },
    { if: { grade: 'copy' }, mood: 'quiet', say: [
      "Rıza looked at it. It's a copy, he says.",
      "You said new. You didn't say copy.",
      "It's out of a thin box, that one. I know what those cost.",
    ] },
  ],
  'comeback.danger_kept_quiet': [
    { mood: 'sad', say: [
      'You saw it, and you let me drive off.',
      'My daughter drove it as well. She was so… #family',
      'Four people in there, every trip. And you knew. #passenger',
    ] },
  ],
  'comeback.overpriced': [
    { mood: 'cross', say: [
      'I paid {price}. Everybody else says {fair}.',
      "I told them what I paid, and they laughed, and then they didn't laugh.",
      'You took {price} for that. Why?',
      "{fair}, they say. Is that right? Tell me.",
    ] },
  ],
  'comeback.left_loose': [
    { mood: 'cross', say: [
      'This fell off on the way. Is that one of yours?',
      "Something's come undone, at the bus station, with everybody looking.",
      'You left something open. I could have lost it.',
    ] },
  ],
  'comeback.made_up': [
    { mood: 'cross', say: [
      "You said it was {part.the} next. It wasn't.",
      "I had it looked at. There's nothing coming.",
      "I've been driving carefully for nothing, because of you.",
    ] },
  ],
  'comeback.patch_died_early': [
    { if: { how: ['towed', 'pushed'] }, say: [
      'I know, you told me, not forever, but did it have to be there?',
      "You did say, I'll give you that, I just didn't think it'd be today.",
    ] },
    "It's off, you said it would be, so let's do it properly now.",
    "{days}, I'd hoped for a bit more, but you told me, so fine.",
    "You said not forever, and I drove anyway, so I'm not shouting.",
    "It's gone. You said it would.",
    '{days}. Is that good, for one of those?',
  ],
  'comeback.repair_failed': [
    { mood: 'cross', say: [
      "It's back, {days}, that's all it lasted, so now what?",
      "I saw you do it, and it looked right, so I don't understand it.",
      "I'm not angry, I've just got no car, and people waiting, and…",
      'Same thing. What now?',
      "It was fine for {days}. Then it wasn't.",
      "It's doing it again. Did you know it would?",
    ] },
  ],
  'comeback.still_there': [
    { mood: 'cross', say: [
      'I got as far as the rank and there it was again. #rank',
      "It does it exactly like before, so whatever you did, it wasn't that.",
      'Windows up, radio on, two people arguing behind me, and I still hear it. #joke #passenger',
      "It hasn't gone anywhere.",
      'What did you do to it? Because it does the same thing.',
    ] },
  ],
  // He asked, and believed you, against his better judgement.
  'comeback.worse': [
    { if: { waved: true }, mood: 'quiet', say: [
      "'That's nothing.' You remember saying that?",
      "You said it's nothing, so I told myself it's nothing…",
      'I turned the radio up, because of you.',
      'I asked you about that. Here. By this wheel.',
    ] },
    { if: { waved: false }, mood: 'cross', say: [
      "That wasn't there when I brought her.",
      'One thing goes and another one comes, so what did you do in there?',
      "I came with one, and now I've got two.",
      'And that is what I paid for?',
    ] },
  ],
  'comeback.broken': [
    { mood: 'quiet', say: [
      'That was whole. I know it was whole.',
      'You broke it, you shut the bonnet, you waved…',
      'When were you going to tell me?',
      "It's {part.the}. Nobody else had it open.",
    ] },
  ],
  'comeback.tool': [
    { if: { struck: null }, mood: 'cross', say: [
      "I had the whole car empty, seats and all, and it was this.",
      'Here. This has seen more of the town than you have. #joke',
      'Is this yours? There was a judge sitting on top of it. #passenger',
      "Yours, I think. Don't you count them?",
    ] },
    { if: { struck: 'known' }, mood: 'cross', say: [
      "This was in there, and it's been hitting {struck.the}.",
      "Didn't you miss it? Not once?",
      'Look at {struck.the}, and then look at this.',
    ] },
  ],
  'comeback.and': [
    { if: { part: 'known', what: ['patch', 'unchanged', 'used', 'needless', 'danger', 'broken'] }, mood: 'quiet', say: [
      'And {part.the}? Shall we talk about {part.the}?',
      'And then I looked a bit further.',
      "I'm not finished. {part.the}.",
      "Wait, that's only half of it. There's {part.the}.",
    ] },
    { if: { what: ['loose', 'tool', 'invented', 'waved off'] }, mood: 'quiet', say: [
      "And that's not all of it.",
      "There's more. I'd rather there wasn't.",
      "Wait. There's something else.",
    ] },
  ],
  // He sent people here. That's what he can't get over.
  'comeback.thanked': [
    { mood: 'cross', say: [
      'I hooted. I drove past here and HOOTED for you.',
      'I said thank you to you, and you stood there and took it.',
      "I told every passenger, for {days}, that's what I can't get over. #passenger",
      'You could have said something. I was standing right there.',
    ] },
  ],
  'comeback.wants': [
    { if: { want: 'money' }, mood: 'quiet', say: [
      "I'd like my money back, in my hand. | I won't bargain. #best #beats",
      "The money, please. One of the notes is my daughter's. #family",
      'Give me back what I paid you.',
      'You know what I paid. Put it here.',
      "I came for my money. That's all.",
      "All of it, please, and then I've got to…",
      '(He holds out his hand, and says nothing.)',
    ] },
    { if: { want: 'fix' }, mood: 'cross', say: [
      "Just make it go again, I've got to work today.",
      "Do it again, properly, and I'll wait here till it's done.",
      "There's a man at the station who thinks I'm coming, so please. #passenger",
      'Fix it. Please.',
      'How long will it take this time?',
      "I can't work without it.",
    ] },
    { if: { want: ['sorry', 'heart'] }, mood: 'quiet', say: [
      "Say something. I've been talking all the way here.",
      "I don't know what I want from you.",
      'I just want to hear it from you.',
      '(He sits down on the edge of the bench.) Well?',
    ] },
  ],

  'amends.accepts': [
    { if: { how: 'money' }, say: [
      "(He counts it, and pushes one note back across the bench.) That one's for your tea. #best",
      "I've counted it twice, it's all there, thank you.",
      "Good, now give me a week, and I'll be rude to you again. #joke",
      '(He puts it in his shirt pocket without counting it.) Good.',
    ] },
    { if: { how: 'fix' }, say: [
      "Good, it's quiet, so we'll say no more about it.",
      "That's how it should've been on the first day, but thank you.",
      "I'll have to tell them how it ended now, and they won't believe me. #rank",
      "Good. That's all I wanted.",
    ] },
    { if: { how: 'sorry' }, say: [
      'All right. I heard you.',
      "That can't have been easy. Good.",
      "All right, I won't bring it up again, not at the rank either. #rank",
      '(He nods, and gives you his hand.)',
    ] },
  ],
  'amends.waits': [
    { mood: 'cross', say: [
      "And {part.the}? You haven't touched {part.it}.",
      'You still owe me {part.a}.',
      "That's not it yet. What about {part.the}?",
      "{part.the}. I haven't forgotten.",
    ] },
  ],
  'amends.not_enough': [
    { mood: 'cross', say: [
      "I can't put sorry in the tank. #joke #best",
      "That's nice of you, but I still want the money.",
      'I know. And the money?',
      'And?',
    ] },
  ],
  'amends.refuses': [
    { if: { how: 'deny' }, mood: 'quiet', say: [
      "So it wasn't you. Fine, then it was me, then I must have…",
      "You're standing there and telling me that.",
      'I paid you for it, here, at this bench, and now you…',
    ] },
    { if: { how: 'charge' }, mood: 'quiet', say: [
      'You want money from me? For this?',
      "I've already paid for it once.",
      'Then give me the key.',
    ] },
  ],
  'amends.surprised': [
    { mood: 'warm', say: [
      "Nobody's ever done that, not to me, and I've been to every garage here.",
      "I hadn't noticed, and you come and tell me, so what do I say?",
      "You're telling ME? | … Here. Have a seed. #joke #seeds #beats",
      "You didn't have to tell me. You know that?",
    ] },
  ],

  // To sit down for ten minutes where nobody hoots.
  // He doesn't say thank you. He tells you how good the car is, and waits until you've understood.
  'thanks.says': [
    { if: { why: 'work' }, mood: 'warm', say: [
      "Two hundred kilometres a day, and she doesn't say a word.",
      "I had one from the ministry in the back, and he fell asleep. #passenger",
      "They asked at the rank who did {part.the}, so I told them. #rank",
      "Don't get up, I'm double-parked, I only wanted to say she runs.",
      "I was at the lights, and I wanted to tell somebody how she runs.",
      'My daughter took her to the sea, by herself, and rang me from there. #family',
      "I drove up to the airfield with the radio off, just to hear nothing.",
      "It was {part.the}, all that time, and I'd blamed the road.",
    ] },
    { if: { why: 'work', gone: 'start' }, mood: 'warm', say: ['First turn, every morning, and at the rank they all look round. #rank'] },
    { if: { why: 'work', gone: 'noise' }, mood: 'warm', say: ["It's so quiet that my passengers have started to talk. #passenger"] },
    { if: { why: 'holds', say: 'holds' }, mood: 'warm', say: ['You said it holds. It holds.'] },
    { if: { why: 'holds' }, mood: 'warm', say: [
      "It's still on, I look at every red light.",
      "It's holding, only I don't take anybody with heavy luggage any more.",
      "The first day my brother drove behind me, with a rope, all the way. #family",
      "I've shown it to everybody at the rank, and nobody believes it. #rank",
    ] },
    { if: { why: 'nothing' }, mood: 'warm', say: [
      "I'd told the whole rank she was finished, and now they ask every day. #rank",
      "I'd asked my brother for his car already, so I rang him. #family",
      "I listened for {days}. You were right.",
      'I could have kissed you, but I was on duty.',
    ] },
    { if: { why: 'free' }, mood: 'warm', say: [
      "You didn't take a thing, and now I owe you, and I hate that.",
      "Where do you need to go? Anywhere. I'll drive you.",
      'I told them at the rank, no charge, and they asked what you wanted. #rank',
      "Next time you take something, or I'm not coming.",
    ] },
    { if: { days: { min: 14 } }, mood: 'warm', say: ["Weeks, and I haven't thought of you once, and that's a compliment."] },
    { if: { ails: true, why: 'work' }, say: [
      "It's not {part.the}, that's fine, it's something else, it's always something else.",
      'What you did last time is good, I tell everybody, and now this.',
      "{part.the} is all right, before you ask, this is a new one.",
    ] },
    { if: { ails: true, why: 'holds' }, say: [
      "What you put on is still on, so it isn't that.",
      "That's holding, the old thing, this is a new thing.",
      "It's not the old place, that's holding, touch wood.",
    ] },
    { if: { ails: true, why: 'free' }, say: [
      "Last time you took nothing, so today you take something.",
      'I still owe you for the last time, and now I come with this.',
      'And this time I pay, do you hear?',
    ] },
  ],
  'thanks.through': [
    { if: { why: 'work' }, mood: 'warm', say: [
      "I had {from} next to me at the lights, and it ran, so there.",
      "{from} says she runs. I say they all run, the first week.",
      'Greetings from {from}. I said I was coming this way anyway.',
      "{from} can't stop talking about {part.the}, so please, never do that again.",
    ] },
    { if: { why: 'holds' }, mood: 'warm', say: [
      "It's holding, {from} says, and I'm to tell you, so I've told you.",
      '{from} showed it to me. At a red light, with the bonnet up.',
      '{from} gave me a lift, me, the taxi, and we got there.',
    ] },
    { if: { why: 'nothing' }, mood: 'warm', say: [
      "{from} asked me to look as well, and I couldn't find anything either.",
      "{from} has stopped ringing me about it, so whatever you didn't do, thank you.",
      '{from} had borrowed money for it off me, and I got it back.',
    ] },
    { if: { why: 'free' }, mood: 'warm', say: [
      'You took nothing from {from}. Are you well?',
      '{from} is telling everybody, no charge, so get ready.',
      'No charge, for {from}, of all people.',
    ] },
  ],
  'tea.takes': [
    { mood: 'sly', say: [
      "Tea, I haven't got time for tea, but put it there, I'll see. #joke #best #tail",
      "Three sugars, and sit down a minute as well, it won't run away.",
      "Go on, then, I've got ten minutes, they can wait at the rank. #rank",
      'Tea? Always.',
      'Make it strong.',
      "Is it Şeref's? Then yes.",
      'Have you got anything to eat with it?',
      "Three sugars. Don't tell my daughter. #family",
    ] },
  ],
  'watch.stays': [
    { mood: 'cross', say: [
      "I'm staying here, I've got nowhere to be, that's the whole trouble.",
      "I've walked enough, I'll stand here, you just carry on.",
      "You want me to go for a walk, so now I'm curious. #joke",
      'Why? What are you going to do?',
      '(He sits down on a tyre.)',
    ] },
  ],

  // Şeref carries the tea in there and knows it already, Rıza wants to know what it cost, and Zeki
  // is the friend. He tells all three in one night, so each of them hears another part of it, and
  // once everybody has heard everything he talks about something else.
  'gossip.tells': [
    { if: { story: 'lie', own: true, to: 'seref' }, mood: 'quiet', say: ["You carry the tea in there all day. You didn't see anything?"] },
    { if: { story: 'lie', own: true, to: 'riza' }, mood: 'quiet', say: ["What's an old one worth, Rıza? I've just paid for a new one."] },
    { if: { story: 'lie', own: true, to: 'zeki' }, mood: 'quiet', say: ["'Good as new', they said, with a hand on my shoulder, Zeki, like a…"] },
    { if: { story: 'lie', own: true }, mood: 'quiet', say: [
      "I sent people there, that's the worst of it.",
      "Don't ask me about the car.",
      'Of all places. Sabri\'s.',
    ] },
    { if: { story: 'lie', own: false }, mood: 'sly', say: [
      "{whom} went to Sabri's, and paid, and it was never mended.",
      'They told {whom} it was new. It wasn\'t.',
    ] },
    { if: { story: 'denied', own: true }, mood: 'cross', say: [
      "I had it in my hand, and they said it wasn't them.",
      "I paid {price}, and it was nobody. Nobody did it.",
      "They looked at me and said they'd never seen it before.",
      "I'm not going there again. Take me past it, not to it.",
    ] },
    { if: { story: 'denied', own: false }, mood: 'cross', say: [
      "{whom} stood there with it, and they said it wasn't them.",
      "Ask {whom} who did it. Nobody did it.",
      "If you go to Sabri's, stand next to it, ask {whom}.",
    ] },
    { if: { story: 'danger', own: true, to: 'seref' }, mood: 'quiet', say: ['You were standing there with the tea. Did they say anything to you?'] },
    { if: { story: 'danger', own: true, to: 'riza' }, mood: 'quiet', say: ["You'd have told me, Rıza. Even you."] },
    { if: { story: 'danger', own: true, to: 'zeki' }, mood: 'quiet', say: ['My daughter was driving, Zeki, and they stood there, and they waved, and… #family'] },
    { if: { story: 'danger', own: true }, mood: 'quiet', say: [
      "It was about to give, and they knew, and they wished me good day.",
      'I had people in the back all week. #passenger',
      "I keep thinking about the bridge.",
    ] },
    { if: { story: 'danger', own: false }, mood: 'quiet', say: [
      "At Sabri's they saw it was dangerous, and they let {whom} drive home.",
      'Nobody told {whom} how bad it was.',
    ] },
    { if: { story: 'insult', own: true, to: 'seref' }, mood: 'sly', say: ["You heard the number, you were standing there, I didn't dream that, did I?"] },
    { if: { story: 'insult', own: true, to: 'riza' }, mood: 'sly', say: ['{price.brisk}, Rıza. For that I could buy your yard.'] },
    { if: { story: 'insult', own: true, to: 'zeki' }, mood: 'sly', say: ["Guess what they wanted at Sabri's. | Higher. Higher. Keep going. #joke"] },
    { if: { story: 'insult', own: true }, mood: 'sly', say: [
      "I walked out of Sabri's, just like that, I didn't even shut the door.",
      "I'm not mad. That was too much, wasn't it?",
    ] },
    { if: { story: 'insult', own: false }, mood: 'sly', say: ["You should've heard what they wanted from {whom}.", '{whom} just laughed, and went home.'] },
    { if: { story: 'dear', own: true, to: 'seref' }, mood: 'cross', say: ["I don't have to tell you what I paid, you've told everybody already."] },
    { if: { story: 'dear', own: true, to: 'riza' }, mood: 'cross', say: ["{price}, Rıza. Is that a lot? Don't pull that face."] },
    { if: { story: 'dear', own: true, to: 'zeki' }, mood: 'cross', say: ["That's eleven times to the airfield, for one visit to Sabri's, I've counted. #joke #tail"] },
    { if: { story: 'dear', own: true }, mood: 'cross', say: ["Sabri's isn't cheap any more, so ask first, that's all I'm saying.", 'I shook on it. My own hand.'] },
    { if: { story: 'dear', own: false }, mood: 'sly', say: ["They took {price} from {whom}. Ask first.", '{whom} paid it, too. Just like that.'] },
    { if: { story: 'failed', own: true, to: 'seref' }, say: ["You'll have seen me standing there again. Leave it out, when you tell it."] },
    { if: { story: 'failed', own: true, to: 'riza' }, say: ["Have you got one lying about, Rıza? In case it doesn't hold."] },
    { if: { story: 'failed', own: true, to: 'zeki' }, say: ["I can't drive you on Saturday, Zeki. It's come back, the same thing."] },
    { if: { story: 'failed', own: true }, say: ["They're having another look at it at Sabri's, these things happen.", "I'm on foot this week.", 'Three fares I had to give away. #passenger'] },
    { if: { story: 'failed', own: false }, say: ["{whom} is at Sabri's again, same thing, but that happens to everybody.", 'It came back, what they did for {whom}.'] },
    { if: { story: ['held', 'praise'], own: true, to: 'seref' }, mood: 'warm', say: ["If anybody asks you, it's holding.", 'Two teas. The car went well today.'] },
    { if: { story: ['held', 'praise'], own: true, to: 'riza' }, mood: 'warm', say: ["It's still running, Rıza, so you're not getting it this year either. #joke", 'Put your ear on it, Rıza. Nothing.'] },
    { if: { story: ['held', 'praise'], own: true, to: 'zeki' }, mood: 'warm', say: ["Come here, listen, do you hear anything, because that's my car, and it's running.", "Get in, Zeki. I'll take you the long way."] },
    { if: { story: ['held', 'praise'], own: true }, mood: 'warm', say: [
      "I've had no trouble since, so if yours makes a noise, go to Sabri's.",
      "Four times to the airfield, and nothing fell off.",
      "The new one at Sabri's knows something.",
    ] },
    { if: { story: ['held', 'praise'], own: false }, mood: 'warm', say: ["{whom} is driving again, and quietly, so they know something there at Sabri's.", '{whom} drove past just now. You heard nothing.'] },
    { if: { story: 'free', own: true, to: 'seref' }, mood: 'warm', say: ["They didn't take anything, but you know that, you brought the tea."] },
    { if: { story: 'free', own: true, to: 'riza' }, mood: 'warm', say: ['How do they live, Rıza, if they take nothing?'] },
    { if: { story: 'free', own: true, to: 'zeki' }, mood: 'warm', say: ["I had my wallet out, like this, and they shook their head, like that."] },
    { if: { story: 'free', own: true }, mood: 'warm', say: ["They looked at it, at Sabri's, and didn't take a thing, so go there.", 'I owe somebody something. I hate that.'] },
    { if: { story: 'free', own: false }, mood: 'warm', say: ["'No charge,' they said to {whom}, so either they're honest or they're new. #joke", 'They took nothing from {whom}. Nothing at all.'] },
    { if: { story: 'amends', own: true, to: 'seref' }, mood: 'warm', say: ['That story about me and Sabri\'s, you can stop telling it now.'] },
    { if: { story: 'amends', own: true, to: 'riza' }, mood: 'warm', say: ["What I said about Sabri's new one, Rıza, forget it. Most of it."] },
    { if: { story: 'amends', own: true, to: 'zeki' }, mood: 'warm', say: ["They stood there and owned up, Zeki, and I didn't know where to…"] },
    { if: { story: 'amends', own: true }, mood: 'warm', say: ['I was cross, you heard me, so now hear this, they put it right.', "I'm going there again, next time.", 'It cost them more than it cost me, I think.'] },
    { if: { story: 'amends', own: false }, mood: 'warm', say: ['They put it right for {whom}, and nobody even had to shout.', '{whom} is going there again. I asked.'] },
    { if: { own: false }, mood: 'sly', say: [
      "Sit down, I've got something to tell you about the new one at Sabri's.",
      'Have you heard about {whom}?',
      "I'm not one to talk. But sit down. #joke",
    ] },
    { if: { story: 'unfound', own: true }, say: ["They had it all day at Sabri's, and they don't know either.", "'I couldn't find it,' and that to me, but at least they said so.", "Nothing, they found nothing, so it's still doing it."] },
    { if: { story: 'unfound', own: false }, say: ["{whom} got it back as it was, and nobody knows what it is.", "They didn't find it on {whom}'s car, and said so, imagine.", "They don't know everything at Sabri's either."] },
  ],
  'street.gift': [
    { mood: 'warm', say: [
      "Here, seeds, I had a spare bag, they're only getting old in the car. #seeds",
      'I was passing the seed man, so I thought, here, take them. #seeds',
      'Take these, sunflower, the good ones, and don\'t tell the others. #seeds',
      'For you. The salted ones. #seeds',
    ] },
  ],
};
