/**
 * What anybody in this street might say. Nobody's jokes and nobody's habits: whoever gets a voice of
 * their own stops borrowing from here, line by line.
 */
import { TOLD } from './types.ts';
import type { Group, Stock } from './types.ts';

/** They have been told that it wasn't you, and something has brought them here again. */
const DENIED = { if: { denied: true }, mood: 'cross', say: [
  "You said it wasn't you, so who was it?",
  "You told me it wasn't you, and I believed it.",
  "I wasn't going to come back here.",
] } as const satisfies Group<'comeback.repair_failed'>;

/** What one can pick up with one hand and hold out to somebody. */
const ONE = ['bottle', 'melon', 'marble', 'tin_can', 'spanner', 'screwdriver', 'bolt', 'rag'] as const;

export const common: Stock = {
  'arrive.first': [
    "Kolay gelsin. Are you the one who has taken over from Sabri Usta?",
    "I saw the card in the tea house. So somebody took it.",
    "They said number fourteen. This is fourteen?",
    "Kolay gelsin. I saw that the shutter was up.",
    "Is there room for one more?",
    "I was told to ask for the new one. That's you?",
    "I nearly drove past. The sign's still the old one. #drove",
    "Good day. Do you look at cars, or only at those you know?",
    "I'm only passing through. Have you got a moment? #drove",
  ],
  'arrive.again': [
    { if: { well: true }, mood: 'warm', say: ["It's me again. The last thing is fine. This is another thing.", 'Kolay gelsin. You remember the car?',
      "Kolay gelsin. That one's still good. It's about this one thing.", "Here I am again. You'll be getting tired of me.", "Good morning. No complaints. A question. #drove",
      "Same car, something else.", "I could have gone across the street. I didn't.", "You've still got my last one in your fingers, I think."] },
    { if: { well: false }, say: ["It's me again. Let's not talk about last time.", "I wasn't sure I'd come back. Here I am.",
      "I'm giving it one more try.", "It was on my way. Otherwise I don't know. #drove", "Last time was last time. All right?"] },
  ],
  'arrive.watches': [
    "I'll stay and watch, if you don't mind.", "I'll stand over here. I can see from here.", "I've got time today. I'll stay.",
    "Don't mind me. I'm only looking.", "I'd like to see what you do.", "I'm not leaving it alone in here.",
  ],
  'arrive.leaves': [{ mood: 'warm', say: ['Keep it till tomorrow. The key is in it.', "I'll leave it with you. You'll know what to do."] }],
  // Nevzat, always.
  'arrive.heard': [
    { if: { story: 'denied' }, mood: 'cross', say: [
      "You told {whom} it wasn't you, so I'm staying to watch.",
      "'Wasn't me.' That's what you said to {whom}, isn't it?",
      "This time I want to see the old one.",
      "I've heard what you say when somebody comes back.",
      "{from} said I should stay with the car.",
    ] },
    { if: { thanked: true }, mood: 'cross', say: ["And you let {whom} thank you for it.", "{whom} had even said thank you, I hear."] },
    { if: { story: 'lie' }, mood: 'quiet', say: [
      "I've heard about {whom}, so don't try that with me.",
      "What was it that {whom} paid {price} for?",
      "{from} says I should look twice in here.",
      "People are talking about you, did you know that?",
      "I nearly went somewhere else, after what I heard.",
    ] },
    { if: { story: ['lie', 'danger'], what: 'patch', material: 'known' }, mood: 'quiet', say: ["{whom} paid {price} for {material}, I hear."] },
    { if: { story: 'lie', what: 'unchanged', action: 'replace' }, mood: 'quiet', say: ["{whom} paid for {part.a} and never got {part.it}, I hear."] },
    { if: { story: 'lie', what: 'needless', action: 'replace' }, mood: 'quiet', say: ["There was nothing wrong with the old {part}, {whom} says."] },
    { if: { story: 'lie', what: 'used', grade: 'used' }, mood: 'quiet', say: ["I hear {whom}'s new {part} came out of another car."] },
    { if: { story: 'danger' }, mood: 'cross', say: [
      "They say you saw it, and let {whom} drive all the same.",
      "They say you saw something, and said nothing.",
      "{from} says somebody could have died.",
      "If you see anything on mine, you say so. All right?",
    ] },
    { if: { story: 'dear' }, say: [
      "I haven't got {price}, like {whom}.",
      "{from} says I should ask the price twice.",
      "You're dear, I hear.",
      "Tell me the price first this time.",
    ] },
    { if: { story: 'insult' }, say: [
      "Did you really ask {whom} for {price}?",
      "Before you start, I'm not paying what you asked {whom}.",
      "{from} says I should sit down before you say a number.",
      "I hear somebody walked out on you.",
    ] },
    { if: { story: 'failed' }, mood: 'quiet', say: [
      "It didn't last long, what you did for {whom}.",
      "{from} says something of yours gave up on the road.",
      "I hear one of yours has come back.",
      "It has to last this time, I'm away all next week.",
    ] },
    { if: { story: ['held', 'praise'] }, mood: 'warm', say: [
      "{whom} is driving again, I see. That was you?",
      "{from} says what you do stays done.",
      "I was told to come to you, so what do you need from me?",
      "My brother-in-law says you're the one to go to.",
    ] },
    { if: { story: 'free' }, mood: 'warm', say: [
      "Why didn't you take anything from {whom}?",
      "{from} says you look at it, and if it's nothing, it's nothing.",
      "I hear you send people home with their money.",
      "Is it true that you sometimes take nothing?",
    ] },
    { if: { story: 'amends' }, mood: 'warm', say: [
      "I hear you put it right for {whom}.",
      "{from} says you made good in the end.",
      "If something's wrong afterwards I can come back, I hear.",
      "I'm told you went over there yourself.",
    ] },
    // What is left of it after three mouths. It isn't true any more, but it is still about you.
    { if: { story: 'lie', whom: null }, mood: 'quiet', say: ["There was something with a car, my neighbour didn't know what.", "I was told to watch your hands, I've forgotten why."] },
    { if: { story: 'danger', whom: null }, mood: 'cross', say: ["Did somebody nearly die in here, or was that somewhere else?"] },
    { if: { story: 'denied', whom: null }, mood: 'cross', say: ["They say it's never been you, whatever it was."] },
    { if: { story: 'dear', whom: null }, say: ["My neighbour just said to bring money."] },
    { if: { story: 'insult', whom: null }, say: ["Is it true somebody fainted in here when they heard the price?"] },
    { if: { story: 'failed', whom: null }, mood: 'quiet', say: ["Something came back here, I wasn't really listening."] },
    { if: { story: ['held', 'praise'], whom: null }, mood: 'warm', say: ["Somebody told my sister to come here, and she told me."] },
    { if: { story: 'free', whom: null }, mood: 'warm', say: ["They say you get money back in here, is that right?"] },
    { if: { story: 'amends', whom: null }, mood: 'warm', say: ["There was some trouble in here, I hear, and now there isn't."] },
    { if: { story: 'lie', what: 'unchanged', action: ['adjust', 'clean', 'mend'] }, mood: 'quiet', say: ["{whom} says you never touched {part.the}, and took money for it."] },
    { if: { story: 'lie', what: 'needless', action: ['adjust', 'clean', 'mend'] }, mood: 'quiet', say: ["There was nothing wrong with {part.the}, {whom} says."] },
    { if: { story: 'lie', what: 'used', grade: 'copy' }, mood: 'quiet', say: ["I hear {whom}'s new {part} is a copy."] },
    { if: { story: 'unfound' }, say: [
      "You told {whom} you couldn't find it, I hear.",
      "They say you say so when you don't know.",
      "I hear you had {whom}'s car, and gave it back as it was.",
    ] },
  ],
  'arrive.across': [
    { say: [
      "It stopped dead on me once. {part.the}, says Doktor Cengiz's bill.",
      "It had just stopped. {part.the}, they printed me over there.",
      "It stood still, and he got it going. The bill says {part.the}.",
    ] },
    { if: { part: null }, say: [
      "It stopped dead on me. Doktor Cengiz's bill only says work.",
      "He got it going over there. Nobody told me what it was.",
    ] },
  ],
  'arrive.quiet': [
    { mood: 'cross', say: [
      "I didn't ask what's wrong. I asked what it costs to be quiet. #joke",
      "Quiet, by this evening. The rest I leave to you.",
      "Don't show me. I don't want to know.",
    ] },
  ],

  'telling.noise': [
    { if: { when: ['cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain', 'bends', 'bumps', 'stopping', 'speed', 'lifting', 'rolling'] }, say: [
      'It goes like this, {when}: | {noise}',
      '{noise} | {when}. You hear it?',
      '{noise} | Something like that. {when}.',
    ] },
    { if: { when: 'sometimes' }, say: ['It comes and goes. | {noise}', "{noise} | Now and then. Not now, of course."] },
    { if: { when: null }, say: ["{noise}", "It makes a noise. | {noise}"] },
  ],
  'telling.start': ['I turn the key and {key}. {times} already.', 'It won\'t start properly. I turn the key and {key}.'],
  'telling.steam': [
    'It boiled, {where}. Everything was white.', 'There was steam, {where}. | I got out and stood well back.',
    { if: { when: null }, say: ["There was steam. I couldn't see my own bonnet.", 'It boiled.'] },
  ],
  'telling.thirst': ['It keeps wanting water. {times} now.', 'I fill it up, and the water goes somewhere.'],
  'telling.smell': [
    "There's a smell of {smell}, {when}.", '{smell}, {when}. | You get used to it, and that worries me. #joke',
    { if: { when: null }, say: ["It smells. {smell}, I'd say.", '{smell}. All the way.'] },
  ],
  'telling.limp': [
    "It shakes, {when}. And it has no strength.", 'It has no strength, {when}. | The mirror shows me two of everybody. #joke',
    { if: { when: null }, say: ['It has no strength. The whole car trembles.', 'It shakes.'] },
  ],
  'telling.flat': [
    "It runs, but it's tired, {when}.", "It has no strength, {when}. | I change down, and the hill still wins. #joke",
    { if: { when: null }, say: ["It runs, and it doesn't pull.", "It's got slower. I'm sure of it."] },
  ],
  'telling.lamp': [
    'A red lamp comes on, {when}.', "There's a red lamp, {when}. | I hit the dashboard. It came back. #joke",
    { if: { when: null }, say: ["There's a red lamp. I don't know what it means.", 'A lamp. Red.'] },
  ],
  'telling.died': [
    'It stopped, {where}. Just like that.', 'It stopped, {where}. I walked the rest.',
    { if: { when: null }, say: ["It stopped and wouldn't start again.", 'It stopped.'] },
    { if: { kerb: true }, say: [
      "It goes out as soon as I stand still, and then it stays out.",
      "It starts, it runs, and before I'm round the corner it has gone out.",
      "It won't idle. It goes out, and I turn the key again.",
    ] },
  ],
  'telling.service': ["Nothing wrong with it. It's only time again.", "It's running. I'd like it to stay that way."],
  'telling.also': ["And {what}, now that I'm here.", "Oh, and {what}. That as well."],
  'telling.notes': ["Since {weekday}. I remember, because it was market day.", "I made a note of it somewhere. Not with me.", "I've been counting the days. Don't ask me the number. #joke"],
  // Onur.
  'telling.cousin': [
    "My cousin says it's {part.the}. | My cousin says it's always {part.the}. #joke",
    "My cousin listened to it over the telephone. {part.the}, no doubt.",
    "It's {part.the}. That's not me talking, that's my cousin. #joke",
  ],
  // Perihan, who knows nothing about cars.
  'telling.expert': [
    "I know nothing about cars. | I thought perhaps {part.a}. Is that a thing? #joke",
    "Somebody mentioned {part.a}. I wouldn't know what that is.",
    "It won't be {part.a}, will it? I read the word somewhere.",
  ],
  // Adem, whose boss has told him what to say.
  'telling.wants': [
    "The same as {from}, please, whatever that was.",
    "I think I've got what {from} had.",
    "Since {from} told me about it I hear it in mine as well.",
    "Whatever you did for {from}, do it for me.",
    "Just do what you did for the others.",
    { if: { action: 'replace' }, say: ["{from} got {part.a} from you, and now I want the same.", "It's {part.the}, isn't it? It was with {from}."] },
    { if: { action: ['adjust', 'clean', 'mend'] }, say: ["{from} says it was {part.the}, so it'll be that.", "Can you do mine like you did {from}'s?"] },
  ],
  'telling.hides': [
    { if: { what: 'work' }, mood: 'quiet', say: ["Somebody had a… Nobody's been at it, the boss says.", "It was only just… The boss says it's never been touched."] },
    { if: { what: 'sign' }, mood: 'quiet', say: ["And sometimes it also… The boss says that's fine.", "That's all. … That's all, yes."] },
    { if: { what: 'since' }, mood: 'quiet', say: ["Only since… not long. Since yesterday, let's say.", "It's quite new. The boss would like it to be new."] },
  ],

  'answer.when': [
    { if: { also: 'known' }, say: ['{when}. And {also}, I think.'] },
    '{when}, mostly.',
    '{when}. I think. Now that you ask.',
    { if: { when: ['sometimes', null] }, say: ["I couldn't tell you when.", "I don't know. I turn the radio up. #joke"] },
  ],
  'answer.since': ['About {days}.', 'It began {ago}, more or less.', "I don't know. A while. One gets used to it. #long", "Since before the last rain. It could have been before that. #long",
    { if: { days: null }, say: ["I couldn't tell you the day.", "I don't know. I only noticed it now."] },
    { if: { what: 'you' }, say: ["Since I had it back from you.", "Since I was here. {ago}."] },
    { if: { what: 'work' }, say: ["{days}. Somebody had just been at it.", "It began {ago}, right after somebody had it open."] },
    { if: { what: 'road' }, say: ["It began {ago}, on the road. I remember where.", "{days}. It hasn't been the same since that day."] },
    { if: { what: 'sudden' }, say: ["It began {ago}, from one moment to the next.", "{days}. It was fine, and then it wasn't."] },
    { if: { what: 'slow', days: { min: 2 } }, say: ["{days}, and a little more every day."] },
    { if: { what: 'slow' }, say: ["It's been coming on for a while. I heard it properly {ago}.", "It crept up on me. I first noticed it {ago}."] }],
  // Asked what it does, and what has brought them back.
  'answer.now': [
    { if: { what: 'noise' }, say: ["Now? It goes like this. | {noise}", "{noise} | That's what it does."] },
    { if: { what: 'start' }, say: ["It doesn't start as it should.", "I turn the key, and it won't."] },
    { if: { what: 'steam' }, say: ["It boils.", "It gets hot, and then there's steam."] },
    { if: { what: 'thirst' }, say: ["It keeps wanting water.", "I fill up the water, and it goes somewhere."] },
    { if: { what: 'smell' }, say: ["It smells of {smell}.", "There's a smell of {smell}."] },
    { if: { what: 'limp' }, say: ["It shakes, and it has no strength.", "The whole car trembles."] },
    { if: { what: 'flat' }, say: ["It runs, and it's tired.", "It has no strength any more."] },
    { if: { what: 'lamp' }, say: ["There's a red lamp.", "A lamp comes on, a red one."] },
    { if: { what: 'died' }, say: ["It goes out on me.", "It stops, and then it stays stopped."] },
  ],
  'answer.about': [
    { if: { about: 'patch' }, say: ["It's about {part.the}. That was only patched.", "You patched {part.the}, and you didn't tell me."] },
    { if: { about: 'unchanged' }, say: ["It's about {part.the}. You said it was done.", "Nothing was done to {part.the}. That's why I'm here."] },
    { if: { about: 'needless' }, say: ["It's about {part.the}. There was nothing wrong there.", "I paid you for {part.the}, and I needn't have."] },
    { if: { about: 'used' }, say: ["It's about {part.the}. That wasn't what I paid for.", "You said {part.the} would be new."] },
    { if: { about: 'danger' }, say: ["You saw that it was dangerous, and you let me drive.", "It's about {part.the}. Somebody could have been hurt."] },
    { if: { about: 'broken' }, say: ["It's about {part.the}. That was whole before.", "Something got broken in here, and nobody told me."] },
    { if: { about: 'loose' }, say: ["Something was left loose.", "Something came off that you had undone."] },
    { if: { about: 'tool' }, say: ["You left something in my car.", "I've brought you back something of yours."] },
    { if: { about: 'invented' }, say: ["You said something was coming, and nothing came.", "You told me there was more to come. There wasn't."] },
    { if: { about: 'waved off' }, say: ["I asked you about that, and you said it was nothing.", "You told me not to worry about it."] },
    { if: { about: 'worse' }, say: ["It does something it never did before you had it.", "It came home with something new."] },
    { if: { about: 'still' }, say: ["What I came for is still there.", "It's the same as before I came to you."] },
    { if: { about: ['died', 'failed'] }, say: ["What you did hasn't lasted.", "It held {days}, and then it didn't."] },
    { if: { about: 'asked' }, say: ["You asked me to come.", "You said I should bring it back."] },
    { if: { about: 'dear' }, say: ["It's about what I paid last time.", "I've been told that it was too much, last time."] },
  ],
  'answer.who': [{ if: { who: 'you' }, say: ["You did. {ago}.", "But that was you."] }, "{who}. {ago}.", "{who} had a look at it. It cost me."],
  'answer.smell': ["Yes. {smell}.", "Now that you say it: {smell}."],
  'answer.did': ["I tried something with {part.the}.", "I had it open for a moment. Only to look.", "A little. It didn't help."],
  // They would know, so it rules something out.
  'answer.no': [
    { if: { ask: 'what' }, say: ["It isn't doing anything just now.", "I've been listening all morning, and there was nothing."] },
    { if: { ask: 'when' }, say: ["It doesn't, I'd have noticed.", "It isn't doing anything, and I was listening the whole way.", "It hasn't done anything today."] },
    { if: { ask: 'who' }, say: ["Nobody drives it but me.", "It's only ever been with me.", "Nobody's touched it, as far as I know."] },
    { if: { ask: 'smell' }, say: ["No, I drive with the window down, I'd smell that.", "I haven't smelt anything.", "No, and I've got a good nose."] },
    { if: { ask: 'did' }, say: ["I haven't touched it.", 'Nothing, I came straight here.', "I did nothing, I wouldn't know what to do."] },
  ],
  // They wouldn't, so it doesn't.
  'answer.unnoticed': [
    { if: { ask: 'when' }, say: ["I couldn't tell you, I have the radio on.", "I've got three children in the back, I don't hear the car.", "I never look at the clock while I drive."] },
    { if: { ask: 'who' }, say: ["I can't say, I'm not the only one who drives it.", "Not that anybody told me.", "You'd have to ask my brother, he had it last week."] },
    { if: { ask: 'smell' }, say: ["I couldn't say, I've got a cold.", "I don't know, I never smell anything.", "Maybe, I was thinking about something else."] },
  ],
  'answer.needs': [
    { if: { what: 'daily' }, say: ['I need it every day, for everything.', 'To get to work and back.', "I start at six, there's no bus at that hour."] },
    { if: { what: 'wedding' }, say: ["There's a wedding {until}, and we all have to fit in.", "For a wedding, {until}, and I haven't even got shoes yet.", 'It has to get us to a wedding {until}.'] },
    { if: { what: 'trip' }, say: ["I've got to get to Ankara and back.", "I have to go to Ankara, and I'm back {until}.", 'For one long trip, to Ankara.'] },
    { if: { what: 'sale' }, say: ["I'm selling it, somebody's coming {until} to look.", "It only has to start {until}, then it's sold.", "Between you and me, it's being sold {until}."] },
  ],
  // Shown what lay in there. It is so ordinary that nobody had thought of it.
  'answer.mine': [
    { if: { thing: ONE, was: true }, say: [
      "That's mine. | And I've been blaming the car.", "I've looked for that all over the kitchen.", "I put that in there myself. | On Sunday.",
      "And I'd have paid to have that taken out.",
    ] },
    { if: { thing: ONE, was: false }, say: ["That's mine. I thought I'd lost it.", "So that's where it was.", "Mine, yes. Has that been in there all this time?"] },
    { if: { thing: 'tins' }, say: ["Somebody has tied those on. | I never looked behind me.", "I know that string. That's from our kitchen."] },
  ],
  'answer.not_mine': [
    { if: { was: true }, say: ["That isn't mine. | Then whose noise have I been driving about?", "I've never seen that before. And it was in THERE?", "No. | Somebody must have been looking for that."] },
    { if: { was: false }, say: ["That isn't mine.", "I've never seen that one.", "Not mine, but perhaps somebody asks for it."] },
  ],
  'answer.lies': [{ mood: 'sly', say: ['No. Nobody was {slip}, if you mean that.', "Me? No. I don't even know what's {slip}."] }],

  // Every job passes here, at the handshake, at the door and at the money, so these need the most ways.
  'claim.believes': [
    "If you say so.", "All right. You're the one with the ears.", "{part.the}. Fine. Do it.",
    "Fine, how long will that take?", "Do that, then, I have to be somewhere at two.", "All right, just don't ask me what that is.",
    "Good, I was afraid it was the engine.", "Can you do that today?",
  ],
  'claim.doubts': [
    { if: { action: 'nothing' }, say: ["Nothing? But I heard it.", "Nothing. Then why am I here?"] },
    "{part.the}? Are you sure?", "Hm. I'd have thought something else.", "I've been told something else.",
  ],
  'claim.old_part': ["And I'd like to have the old one.", "Keep the old {part} for me. I want to see it."],
  // It is quiet, and you haven't shaken hands yet.
  'deal.done_already': [
    { if: { uses: false }, mood: 'quiet', say: ["You've done it already? You should have asked for the money first.", "It's done? But we haven't said a price. What do I owe you?"] },
    { if: { uses: true, manner: 'sport' }, mood: 'sly', say: ["It's quiet already. So what are we shaking hands about?", "You've done it! Then let's talk about what it's worth now."] },
    { if: { uses: true, manner: 'stone' }, say: ["It's done already. Then it costs less.", "You've done it. I'd have paid more before."] },
    { if: { uses: true, manner: 'soft' }, mood: 'quiet', say: ["It's gone already. I don't like to say it, but that's a lot.", "You've already done it? Then I'd thought of a little less."] },
    { if: { uses: true, manner: 'fair' }, say: ["It's gone already. You might have told me the price first.", "You've done it already. Then we both know it wasn't much."] },
    { if: { uses: true, manner: 'hurried' }, say: ["Done already? Good. Then it can't cost that.", "It's gone, I can hear that. So make it less, I have to go."] },
  ],
  'claim.relieved': [{ mood: 'warm', say: ["Nothing? Really nothing? Eyvallah.", "And I've been lying awake over that. #long", "Good. Then I'll take it home."] }],
  'claim.waits': [
    { if: { stays: true }, say: ["Fine. You've got the key.", "All right. I'll come by later."] },
    { if: { stays: false }, say: ["I'd sooner wait here.", "No, I need it. I'll come back when you know."] },
  ],

  'claim.only_car': [
    { if: { apart: true }, say: ["Put it back together. That's all I want.", "I've said no. All of it back in there, and I'm off.", "No price any more. I only want my car, in one piece."] },
    { if: { apart: false }, say: ["I've said no. The key, please.", "That's settled. I'm asking somewhere else."] },
  ],
  'claim.overnight': [
    { if: { stays: true, apart: false }, say: ["All right. Then I'll walk home.", "If it has to stay, it has to stay."] },
    { if: { stays: true, apart: true }, say: ["Like that it isn't going anywhere.", "I can hardly drive it like that, can I. Keep it."] },
    { if: { stays: false }, say: ["No, I need it tonight.", "Not overnight, no. I'll take it as it is."] },
    { if: { stays: false, need: 'wedding' }, say: ["No. There's the wedding on Saturday.", "I need it for the wedding on Saturday."] },
    { if: { stays: false, need: 'trip' }, say: ["No. We're going away in it.", "By then I have to be on the road with it."] },
    { if: { stays: false, need: 'sale' }, say: ["No. Somebody is coming to buy it on Monday.", "On Monday it has to be sold."] },
  ],

  'proof.convinces': ["Ah. That I can see.", "All right. That's clear enough.", "So that was it."],
  'proof.shrugs': ["That doesn't tell me anything.", "If you say that means something."],
  'proof.backfires': [{ mood: 'cross', say: ["That didn't come out of my car.", "Whose is that? Mine it isn't."] }],

  'shake.usual': [{ mood: 'warm', say: ["The usual, usta. {price}.", "{price}. From you, usta, that's fine."] }],
  'shake.insulted': [{ mood: 'cross', say: ["{price}? For this car?", "{price}. That's more than I thought it would be.", "I must have heard that wrong. {price}?"] }],
  'shake.offers': [
    { if: { moved: false }, say: ["Well?", "I'm still here.", "So?"] },
    "{theirs}.", "{theirs}. That's a good price.", "{theirs}, and we stay friends.", "I'll give you {theirs}.", "{theirs}, then.",
  ],
  'shake.not_yet': ["No. Not at {yours}.", "Wait. We're not there yet.", "I haven't said yes."],
  'shake.deal': [
    { mood: 'warm', say: ["Agreed.", "Done.", "All right, that's what I've got with me anyway."] },
    { if: { done: false }, mood: 'warm', say: [
      "All right. Then let's begin.", "Good, can you start now?", "Fine. I'll be here if you need me.", "Good. And you'll be done today?",
    ] },
  ],
  'shake.back': [{ seen: 'You have let go. The other hand comes after yours.', say: ["Wait. {theirs}.", "{theirs}, then. Come on.", "All right. {theirs}, and that's it."] }],
  'shake.leaves': [{ mood: 'cross', say: ["No. Then not.", "I'll ask across the street."] }],
  'shake.middle': ["Let's find the middle, and that's {price}.", "You two. {price}. Done."],

  'hand.still': ["Wait. It's still there.", "That's exactly what I came with."],
  'hand.takes': [
    { if: { say: 'new' }, mood: 'warm', say: [
      "Health to your hands.", "Good as new. That's what I wanted to hear.",
      "Thanks, then I'll still make it to the bank.", "Good, they're waiting for me at home.", "And I can drive it now, just like that?",
      "Thank you, I've got to run.", "That went quickly, thanks.", "Good, then that's one thing less for today.",
    ] },
    { if: { say: 'holds' }, say: ["For now, then. At least I know.", "I'll keep that in mind."] },
    { if: { say: 'more' }, say: ["And what will that cost me?", "There's always something."] },
    { if: { say: 'free', found: true }, mood: 'warm', say: ["Eyvallah.", "Nothing? I'll remember that."] },
    // You have told them that you don't know what it is.
    { if: { found: false, minds: false }, say: ["Well, at least you say so.", "Then somebody else will have to look. Thank you all the same."] },
    { if: { found: false, minds: true }, mood: 'cross', say: ["You could have told me that sooner.", "And for that I've been without a car?"] },
  ],
  'hand.senses': [{ mood: 'quiet', say: ["You said that very quickly.", "Hm. | All right. If you say so."] }],
  'hand.pays': [
    { if: { with: 'fish' }, say: ["{price}. Part of it is still wet. #joke", "{price}, and some of it in fish."] },
    { if: { with: 'labour' }, say: ["I've got a bit of it. I can sweep the rest.", "Here. And two hands, for whatever's missing."] },
    { if: { with: 'the roll' }, say: ["{price}. Don't count it, I'm in a hurry. #joke", "Here. {price}. Next."] },
    { if: { price: 0 }, mood: 'warm', say: ["Then the tea's on me.", "Put this in the tin anyway."] },
    { if: { price: { min: 1 } }, say: [
      "{price}. Here.", "Here. {price}. Count it.",
      "{price}, wasn't it?", "There's {price}, I counted it in the car.", "Wait, I've got it here somewhere. {price}.",
      "That should be {price}, have a look.", "{price}, and I need the coins for the bus.",
    ] },
    // Less than you had shaken on, for something that won't last.
    { if: { less: true }, say: [
      "{price}, then. If it won't last, it isn't worth {agreed}.", "You say it won't last, so I'm paying for a patch. {price}.",
      "Not forever, you said. Then not the whole {agreed} either.",
    ] },
  ],

  'hand.new': [
    "It wasn't doing that before.",
    "Hold on, what's that?",
    "It didn't do that when I brought it.",
    "Something's different now.",
    { if: { what: 'noise' }, say: ["That's not the noise I came with."] },
    { if: { what: 'lamp' }, say: ["Why is that lamp on?"] },
    { if: { what: 'start' }, say: ["It started this morning, why won't it start now? #drove"] },
  ],
  // Whether it lies on your cloth or only hangs by two fingers' worth of thread.
  'leave.whole': [
    { if: { more: { min: 1 } }, say: ["Doesn't the rest of that belong in there?", "I'll wait until everything's done."] },
    "What about {part.the}? Am I supposed to drive like that?",
    "I'm not going anywhere until {part.the} {part.is} done.",
    "{part.the} first, and then I'll go.",
  ],
  'hand.old_part': [
    "And the old {part}?", "I'd wanted to see the old one.", "Before I pay: where's the old {part}?", "You were going to show me the old one.",
    "Is the old one still here?", "Have you still got the old {part}?", "Can I see what came out?", "What did you take out?",
  ],
  'old_part.right': [
    "So that was in there.", "That's the one, all right.", "I'll take that home with me.", "That's mine, yes.",
    "Doesn't look like much, does it?", "All right, now I've seen it.", "Can you put that in a bag for me?", "That made all the trouble?",
  ],
  'old_part.wrong': [{ mood: 'cross', say: ["That never came out of my car.", "Mine didn't look like that.", "Whose {part} is that supposed to be?"] }],
  'old_part.gone': [
    { if: { again: false }, say: ["You've thrown {part.it} away?", "You knew I wanted to see it.", "Can you get {part.it} back out of the bin?"] },
    { if: { again: true }, mood: 'cross', say: ["Again?", "You threw the last one away as well.", "That's what you said last time."] },
  ],
  'also.declines': ["No, only what we said.", "Leave {part.the}, I have to be somewhere.", "Not {price} on top of that, no."],
  // They have to be somewhere, and now this.
  'own.hears': [
    { if: { what: 'nothing' }, say: ["{part.the}? What about {part.it}?", "What's the matter with {part.the}?", "Sorry, what was you?"] },
    { if: { what: TOLD }, mood: 'quiet', say: ['(A long look, and then a nod.)', 'Is that bad?', "I'd wondered."] },
    { if: { mended: true, what: ['broken', 'tool', 'loose'] }, mood: 'warm', say: ["But it's right again now?", "I didn't see that, I was outside."] },
    { if: { mended: false, what: ['broken', 'danger', 'loose', 'waved off'] }, say: ["And now?", "Can you still do that today?"] },
    { if: { mended: false, what: ['patch', 'unchanged', 'used', 'needless', 'dear', 'invented'] }, say: ["So what was it that I paid for?", "I paid for that, I've got the bill at home."] },
    { if: { mended: false, what: 'tool' }, say: ["In my car? Where?", "I'd have driven off with it."] },
    { if: { what: 'failed', mended: true }, say: ["So that's why it gave up. And now it's right?", "It did last a while. And this one?", "I'd wondered whether it was that."] },
    { if: { what: 'failed', mended: false }, say: ["So it's that again.", "And can you do it so that it lasts?", "I thought that was done."] },
  ],

  'comeback.patch_sold_as_new': [DENIED, { mood: 'cross', say: ["This was in there. {material}.", "Good as new, was it? {material}.", "I paid {price} for this. For {material}.", "I had a look under the bonnet. | You know what I found."] }],
  'comeback.part_not_changed': [DENIED, { mood: 'cross', say: [
    "That's still the old {part}.", "I paid for {part.a}. Where {part.is} {part.it}?", "Nothing's been changed in there.",
    "There's five years of dust on my new {part}.", "I'd put a mark on the old {part}. | The mark's still there.", "Tell me again about the new {part}.", "Somebody looked at the new {part}. They laughed.",
  ] }],
  'comeback.not_done': [DENIED, { mood: 'cross', say: [
    "Nobody's touched {part.the}. It's as it was.", "I paid you for {part.the}, and you did nothing.", "I had {part.the} looked at. Nothing's been done there.",
  ] }, { if: { action: 'clean' }, mood: 'cross', say: ["You said you'd cleaned {part.it}. It's still black, all of it."] },
  { if: { action: 'adjust' }, mood: 'cross', say: ["You said you'd set {part.it}. Nobody has turned anything there."] }],
  'comeback.part_not_needed': [DENIED, { if: { action: 'replace' }, mood: 'cross', say: ["There was nothing wrong with the old {part}.", "I didn't need {part.a}. You knew that.", "They say the old one would have lasted for years.", "What was wrong with the old {part}? | Take your time."] }, { if: { action: ['adjust', 'clean', 'mend'] }, mood: 'cross', say: [
    "There was nothing wrong with {part.the}.", "I paid you for {part.the}, and it was fine before.", "They say {part.the} didn't need anything.",
  ] }],
  'comeback.used_sold_as_new': [DENIED, { if: { grade: 'used' }, mood: 'cross', say: ["That {part} isn't new. It's been in another car.", "New, you said. It's got somebody else's scratches.", "You sold me somebody's old {part}."] },
    // A copy is new, and that is the best there is to say about it.
    { if: { grade: 'copy' }, mood: 'cross', say: ["It's new, all right. But it isn't from the maker.", "That {part} is a copy. You never said so.", "I paid for a real one, and that's a cheap one."] }],
  'comeback.danger_kept_quiet': [DENIED, { mood: 'cross', say: ["You saw that, and you let me drive.", "Somebody could have been hurt. | You'd seen it."] }],
  'comeback.overpriced': [{ mood: 'cross', say: ["About last time. I'm told {fair} is the price.", "{price}, last time. I've asked around since."] }],
  'comeback.left_loose': [DENIED, "Something came loose on the way.", "This fell off. I drove back to look for it."],
  'comeback.made_up': [DENIED, { mood: 'cross', say: ["You said something was coming. Nothing came.", "I had it looked at. It's fine. It was always fine."] }],
  'comeback.patch_died_early': [DENIED, "You did say it wouldn't last forever. But {days}?", "It's gone already. I know. You told me."],
  'comeback.repair_failed': [DENIED, "It's the same as before.", "{days}, and it's back."],
  'comeback.still_there': [DENIED, "It's still there. It did it on the way home.", "I drove round the corner, and there it was."],
  'comeback.worse': [
    DENIED,
    { if: { waved: true }, mood: 'cross', say: [
      "I asked you about that, and you said it was nothing.", "This is what I asked you about.", "It's got worse since you said it was nothing.",
    ] },
    { if: { waved: false }, say: [
      "There's {what} now that wasn't there before.", "It never did that before you had it.", "What I came with is one thing, and this is another.",
    ] },
  ],
  'comeback.broken': [DENIED, { mood: 'cross', say: [
    "{part.the} was whole when I brought it to you.", "{part.the} {part.is} broken, and only you had it open.", "You broke something in there, and you let me drive off.",
  ] }],
  'comeback.tool': [
    DENIED,
    { if: { struck: null }, say: [
      "This was in my car, and it isn't mine.", "Did you leave this in there?", "Somebody must be looking for this.",
    ] },
    { if: { struck: 'known' }, mood: 'cross', say: [
      "Look what this did in there.", "This has been hitting {struck.the} since I left.", "Who's going to pay for {struck.the}?",
    ] },
  ],
  'comeback.and': [
    { if: { part: 'known', what: ['patch', 'unchanged', 'used', 'needless', 'danger', 'broken'] }, mood: 'cross', say: [
      "I've had a look at {part.the}, too.", "While we're at it: {part.the}.", "Then there's {part.the} as well.",
    ] },
    { if: { what: ['loose', 'tool', 'invented', 'waved off'] }, say: [
      "That wasn't all I found.", "One more thing, since I'm here.", "There's something else as well.",
    ] },
  ],
  'comeback.thanked': [{ mood: 'cross', say: ["I stood here and said thank you.", "And you let me thank you for it.", "I thanked you. You nodded.", "I came over here to thank you. I think about that."] }],
  'comeback.wants': [
    { if: { want: 'fix' }, say: ["Put it right, please.", "Just make it go again.", "Once more. And this time all of it."] },
    { if: { want: 'money' }, mood: 'cross', say: ["I want my money back.", "The money. Then we're done.", "You know what I paid.", "I'll wait here while you count it."] },
    { if: { want: 'sorry' }, mood: 'quiet', say: ["I'd like to hear what you have to say about that.", "Well?", "I'm here for one sentence. | You know which."] },
    { if: { want: 'heart' }, mood: 'sad', say: ["I don't want anything. I only wanted to tell you.", "Leave it. I just wanted you to know.", "I'm not angry. I'd rather be."] },
  ],

  'amends.accepts': [
    { if: { how: 'fix' }, say: ["Good. That's how it should be.", "Then that's settled."] },
    { if: { how: 'money' }, say: ["Good. That's that, then.", "All of it. Eyvallah."] },
    { if: { how: 'sorry' }, mood: 'warm', say: ["All right. It's said now.", "I'm glad you said it."] },
  ],
  'amends.waits': ["And my {part}?", "You were going to do {part.the}."],
  'amends.not_enough': [{ mood: 'cross', say: ["Sorry is one thing. And the rest?", "Yes. And now?"] }],
  'amends.refuses': [
    { if: { how: 'deny' }, mood: 'cross', say: ["Then we have nothing more to say.", "I see. I'll remember that."] },
    { if: { how: 'charge' }, mood: 'cross', say: ["I should pay AGAIN?", "Twice for the same thing? No."] },
  ],
  'amends.keeps': [{ mood: 'quiet', say: [
    "Let it be, it's all right.", "Keep it, I've got to go.", "Don't bother, it's late.",
  ] }],
  'amends.surprised': [{ mood: 'warm', say: ["I didn't know that. | You could have kept it to yourself.", "Nobody would have noticed. You know that."] }],

  // On the way to somewhere else, with something else on their mind.
  'thanks.says': [
    { if: { why: 'work' }, mood: 'warm', say: [
      "Only passing, it's running fine.",
      "Don't stop, I just wanted to say it's running.",
      "The car's good, thanks, I'm late for work.",
      "We've been to see my mother, all of us.",
      "The children were on time for school today.",
      "I told my brother-in-law to come to you.",
      "I've been to the coast and back with it.",
      "It's been running for {days} now, no trouble.",
    ] },
    { if: { why: 'work', action: 'replace' }, mood: 'warm', say: ["It's like another car with the new {part}."] },
    { if: { why: 'work', gone: 'start' }, mood: 'warm', say: ["It starts first time, every morning.", "I don't have to ask the neighbours to push any more."] },
    { if: { why: 'work', gone: 'noise' }, mood: 'warm', say: ["I can hear the radio again.", "My neighbour says he doesn't hear me leave any more."] },
    { if: { why: 'holds' }, mood: 'warm', say: [
      "It's still on, I looked this morning.",
      "It's holding, I didn't think it would.",
      "It's holding, I've even been up the hill with it.",
      "So far it's holding, touch wood.",
    ] },
    { if: { why: 'holds', say: 'holds' }, mood: 'warm', say: ["You said it would hold, and it's holding."] },
    { if: { why: 'nothing' }, mood: 'warm', say: [
      "You were right, there was nothing wrong with it.",
      "I haven't noticed anything since, either.",
      "I'd put money by for it, and now the boy's got new shoes.",
      "I'd told my sister not to come, and now she's here for a month.",
    ] },
    { if: { why: 'free' }, mood: 'warm', say: [
      "I've told a few people that you didn't take anything.",
      "I still owe you something for that.",
      "I keep meaning to bring you something for that.",
      "I looked for your bill at home, I thought I'd lost it.",
    ] },
    { if: { need: 'wedding' }, mood: 'warm', say: ["We all got to the wedding, and home again.", "The wedding went on till three, and it still started."] },
    { if: { need: 'trip' }, mood: 'warm', say: ["There and back, no trouble at all.", "I'm back, and I didn't need the rope."] },
    { if: { need: 'sale' }, mood: 'sly', say: ["It's sold, I got what I asked.", "They drove it away this morning, it's sold."] },
    { if: { days: { min: 14 } }, mood: 'warm', say: ["It's been running for weeks, I'd nearly forgotten about it.", "Weeks now, and I've only had to put petrol in."] },
    // They stand there with the same car, and it does something else.
    { if: { ails: true, why: 'work' }, say: [
      "What you did last time is fine, it isn't that.",
      "It isn't {part.the}, that's been good since.",
      "No complaints about {part.the}, before you ask.",
    ] },
    { if: { ails: true, why: 'holds' }, say: [
      "What you put on is still on, it isn't that.",
      "It isn't the old trouble, that's still holding.",
      "{part.the} is still holding, I looked.",
    ] },
    { if: { ails: true, why: 'free' }, say: [
      "You took nothing last time, I haven't forgotten.",
      'This time you write a bill.',
      'I still owe you for the last time.',
    ] },
  ],
  'thanks.through': [
    { if: { why: 'work' }, mood: 'warm', say: [
      "{from} says it's running, I'm to tell you.",
      "Greetings from {from}, the car's fine.",
      "{from} talks about nothing but {part.the}.",
      "{from} is happy with it, by the way.",
      "I saw {from} drive past, that was you, wasn't it?",
      "{from} gave me a lift this morning.",
    ] },
    { if: { why: 'holds' }, mood: 'warm', say: [
      "{from} says it's still holding.",
      "I'm to tell you from {from} that it's holding.",
      "{from} has shown it to me twice now.",
      "{from} drives up the hill again, so it must be holding.",
    ] },
    { if: { why: 'nothing' }, mood: 'warm', say: [
      "{from} says it really was nothing.",
      "{from} says to tell you it's still fine.",
      "{from} has stopped talking about that car at last.",
    ] },
    { if: { why: 'free' }, mood: 'warm', say: [
      "{from} tells everybody you didn't take anything.",
      "{from} says you wouldn't take any money.",
      "{from} wants to know what you're owed.",
    ] },
  ],
  'tea.takes': [{ mood: 'warm', say: ["Eyvallah. One sugar.", "I wouldn't say no.", "Tea always fits."] }],
  'watch.stays': ["I'm fine here, thank you.", "I'll stay with the car."],
  'gossip.tells': [
    { if: { story: ['lie', 'dear', 'insult', 'danger'] }, mood: 'quiet', say: ["At fourteen I'd look twice, that's all I'm saying.", "Have you heard what happened at number fourteen?", "I wouldn't go to fourteen just now.", "Ask {whom} about number fourteen."] },
    { if: { story: 'failed' }, say: ["It came back, what they mended at fourteen.", "Number fourteen has the same car in again."] },
    { if: { story: 'denied' }, mood: 'cross', say: ["They did it, and then they said it wasn't them.", "To their face, at number fourteen. 'That wasn't me.'", "I wouldn't leave a car there and turn my back."] },
    { if: { story: ['held', 'free', 'amends', 'praise'] }, mood: 'warm', say: ["You can go to number fourteen. I would.", "They're all right at fourteen. I hear.", "{whom} is happy with number fourteen.", "Somebody at fourteen knows what they're doing.", "I'd go to fourteen with mine."] },
    { if: { story: 'unfound' }, say: ["They didn't know at fourteen either. They said so.", "{whom} got it back from fourteen the way it was.", "At fourteen they couldn't find it."] },
  ],
  'street.seref': ["Your name came up last night.", "It was you they talked about last night.", "I heard something about you last night."],
  'street.gift': [{ mood: 'warm', say: ["I brought you something. {with}.", "Here. {with}. Don't say anything."] }],
};
