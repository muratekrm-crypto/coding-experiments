/**
 * What anybody in this street might say. Nobody's jokes and nobody's habits: whoever gets a voice of
 * their own stops borrowing from here, line by line.
 */
import type { Group, Stock } from './types.ts';

/** They have been told that it wasn't you, and something has brought them here again. */
const DENIED = { if: { denied: true }, mood: 'cross', say: [
  "It wasn't you, you said. | And now look.",
  "You told me it wasn't you. I've thought about that.",
  "I didn't mean to come back. Then this happened.",
] } as const satisfies Group<'comeback.repair_failed'>;

export const common: Stock = {
  'arrive.first': [
    "Kolay gelsin. Are you the one who has taken over from Sabri Usta?",
    "I saw the card in the tea house. So somebody took it.",
    "They said number fourteen. This is fourteen?",
    "Kolay gelsin. I saw that the shutter was up.",
    "Is there room for one more?",
    "I was told to ask for the new one. That's you?",
    "I nearly drove past. The sign's still the old one.",
    "Good day. Do you look at cars, or only at those you know?",
    "I'm only passing through. Have you got a moment?",
  ],
  'arrive.again': [
    { if: { well: true }, mood: 'warm', say: ["It's me again. The last thing is fine. This is another thing.", 'Kolay gelsin. You remember the car?',
      "Kolay gelsin. That one's still good. It's about this one thing.", "Here I am again. You'll be getting tired of me.", "Good morning. No complaints. A question.",
      "Same car, something else.", "I could have gone across the street. I didn't.", "You've still got my last one in your fingers, I think."] },
    { if: { well: false }, say: ["It's me again. Let's not talk about last time.", "I wasn't sure I'd come back. Here I am.",
      "I'm giving it one more try.", "It was on my way. Otherwise I don't know.", "Last time was last time. All right?"] },
  ],
  'arrive.watches': [
    "I'll stay and watch, if you don't mind.", "I'll stand over here. I can see from here.", "I've got time today. I'll stay.",
    "Don't mind me. I'm only looking.", "I'd like to see what you do.", "I'm not leaving it alone in here.",
  ],
  'arrive.leaves': [{ mood: 'warm', say: ['Keep it till tomorrow. The key is in it.', "I'll leave it with you. You'll know what to do."] }],
  // Nevzat, always.
  'arrive.heard': [
    { if: { story: 'denied' }, mood: 'cross', say: [
      "You told {whom} it wasn't you. I'll stay and watch.",
      "'Wasn't me.' That's what you said to {whom}, isn't it?",
      "I want to see the old one this time. You know why.",
      "I've heard what you say when somebody comes back.",
      "I'll stay with the car. {from} said I should.",
    ] },
    { if: { thanked: true }, mood: 'cross', say: ["And you let {whom} thank you for it.", "{whom} had even said thank you, I hear."] },
    { if: { story: 'lie' }, mood: 'quiet', say: [
      "I've heard about {whom}. Don't do that with me.",
      "{whom} paid {price}. I've heard what for.",
      "{from} says I should look twice in here.",
      "People are talking about you. I thought you should know.",
      "I nearly didn't come. You know what they're saying.",
    ] },
    { if: { story: ['lie', 'danger'], what: 'patch', material: 'known' }, mood: 'quiet', say: ["{whom} paid {price} for {material}, I hear."] },
    { if: { story: 'lie', what: 'unchanged' }, mood: 'quiet', say: ["{whom} paid for {part.a} and never got {part.it}, I hear."] },
    { if: { story: 'lie', what: 'needless' }, mood: 'quiet', say: ["There was nothing wrong with the old {part}, {whom} says."] },
    { if: { story: 'lie', what: 'used' }, mood: 'quiet', say: ["{whom} paid for a new {part}. It wasn't new, I hear."] },
    { if: { story: 'danger' }, mood: 'cross', say: [
      "You saw it, and you let {whom} drive. That's what they say.",
      "They say you saw something, and said nothing.",
      "{from} says somebody could have died.",
      "If you see anything on mine, you say so. All right?",
    ] },
    { if: { story: 'dear' }, say: [
      "{whom} paid {price}. I haven't got that.",
      "{from} says I should ask the price twice.",
      "You're dear, I hear.",
      "Tell me the price first this time.",
    ] },
    { if: { story: 'insult' }, say: [
      "{price}, you said to {whom}. They're still telling it.",
      "One needs a strong heart for your prices, I hear.",
      "{from} says I should sit down before you say a number.",
      "I hear somebody walked out on you.",
    ] },
    { if: { story: 'failed' }, mood: 'quiet', say: [
      "It didn't last long, what you did for {whom}.",
      "{from} says something of yours gave up on the road.",
      "I hear one of yours has come back.",
      "It has to last this time. I've heard things.",
    ] },
    { if: { story: ['held', 'praise'] }, mood: 'warm', say: [
      "{whom} is driving again, I see. That was you?",
      "{from} says what you do stays done.",
      "They speak well of you. I'm only passing it on.",
      "I hear good things. I don't hear that often.",
    ] },
    { if: { story: 'free' }, mood: 'warm', say: [
      "You took nothing from {whom}. Nobody does that.",
      "{from} says you look at it, and if it's nothing, it's nothing.",
      "I hear you send people home with their money.",
      "Is it true that you sometimes take nothing?",
    ] },
    { if: { story: 'amends' }, mood: 'warm', say: [
      "You put it right for {whom}, I hear. Good.",
      "{from} says you made good in the end. That counts.",
      "I hear one can talk to you, afterwards.",
      "Everybody gets something wrong. Not everybody puts it right.",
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
    { if: { when: ['cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain', 'bends', 'bumps', 'stopping', 'speed', 'lifting'] }, say: [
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
    "{from} got something done here. I want the same.",
    "Whatever you did for {from}, do it for me.",
    "I've been thinking since I heard about {from}. Do me {part.the}, too.",
    { if: { action: 'replace' }, say: ["{from} got {part.a} from you. I want that, too.", "It's {part.the}, isn't it? It was with {from}."] },
    { if: { action: ['adjust', 'clean', 'mend'] }, say: ["{from} says it was {part.the}. Then it'll be mine as well.", "You did something to {part.the} for {from}. Do mine, too."] },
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
  'answer.since': ['About {days}.', 'It began {ago}, more or less.', "I don't know. A while. One gets used to it.", "Since before the last rain. It could have been before that."],
  'answer.who': [{ if: { who: 'you' }, say: ["You did. {ago}.", "But that was you."] }, "{who}. {ago}.", "{who} had a look at it. It cost me."],
  'answer.smell': ["Yes. {smell}.", "Now that you say it: {smell}."],
  'answer.did': ["I tried something with {part.the}.", "I had it open for a moment. Only to look.", "A little. It didn't help."],
  // They would know, so it rules something out.
  'answer.no': [
    { if: { ask: 'when' }, say: ["It doesn't. I'd have noticed.", "It isn't doing anything. I was listening the whole way.", 'Never, so far. I keep an eye on it.'] },
    { if: { ask: 'who' }, say: ["Nobody. Nobody drives it but me.", "No. It's only ever been with me.", "Nobody's touched it. I'd have seen that."] },
    { if: { ask: 'smell' }, say: ["No. I'd smell that, I drive with the window down.", "No smell. I have a good nose.", "Nothing. And I smell everything."] },
    { if: { ask: 'did' }, say: ["No. I haven't touched it.", 'Nothing. I came straight here.', "I did nothing to it. I know what I don't know."] },
  ],
  // They wouldn't, so it doesn't.
  'answer.unnoticed': [
    { if: { ask: 'when' }, say: ["I couldn't tell you. I have the radio on.", "I don't keep track. I get in and I get out.", "I never look at the clock while I drive."] },
    { if: { ask: 'who' }, say: ["I can't say. I'm not the only one who drives it.", "Not that I was told. Others drive it, too.", "You'd have to ask at home. It isn't only mine."] },
    { if: { ask: 'smell' }, say: ["I couldn't say. I've got a cold.", "Don't ask me. I don't smell much.", "Perhaps. Everybody smells more than I do."] },
  ],
  'answer.needs': [
    { if: { what: 'daily' }, say: ['Every day. For everything.', 'Work, and back again. Every day.', "I need it every morning. That's all."] },
    { if: { what: 'wedding' }, say: ["There's a wedding {until}. We all have to fit in.", 'For a wedding, {until}. After that we can talk again.', 'It has to get us to a wedding. {until}.'] },
    { if: { what: 'trip' }, say: ['Once more to Ankara and back. Then it can rest.', "I have to be in Ankara. I'm back {until}.", 'One long journey. To Ankara, and home again.'] },
    { if: { what: 'sale' }, say: ["To sell it. Somebody's coming {until}.", "I'm selling it, {until}. It only has to start.", "Between you and me, it's being sold {until}."] },
  ],
  'answer.lies': [{ mood: 'sly', say: ['No. Nobody was {slip}, if you mean that.', "Me? No. I don't even know what's {slip}."] }],

  'claim.believes': ["If you say so.", "All right. You're the one with the ears.", "{part.the}. Fine. Do it."],
  'claim.doubts': [
    { if: { action: 'nothing' }, say: ["Nothing? But I heard it.", "Nothing. Then why am I here?"] },
    "{part.the}? Are you sure?", "Hm. I'd have thought something else.", "I've been told something else.",
  ],
  'claim.old_part': ["And I'd like to have the old one.", "Keep the old {part} for me. I want to see it."],
  'claim.relieved': [{ mood: 'warm', say: ["Nothing? Really nothing? Eyvallah.", "And I've been lying awake over that."] }],
  'claim.waits': [
    { if: { stays: true }, say: ["Fine. You've got the key.", "All right. I'll come by later."] },
    { if: { stays: false }, say: ["I'd sooner wait here.", "No, I need it. I'll come back when you know."] },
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
  'shake.deal': [{ mood: 'warm', say: ["Agreed.", "Done.", "All right. Then let's begin."] }],
  'shake.leaves': [{ mood: 'cross', say: ["No. Then not.", "I'll ask across the street."] }],
  'shake.middle': ["Let's find the middle, and that's {price}.", "You two. {price}. Done."],

  'hand.still': ["Wait. It's still there.", "That's exactly what I came with."],
  'hand.takes': [
    { if: { say: 'new' }, mood: 'warm', say: ["Health to your hands.", "Good as new. That's what I wanted to hear."] },
    { if: { say: 'holds' }, say: ["For now, then. At least I know.", "I'll keep that in mind."] },
    { if: { say: 'more' }, say: ["And what will that cost me?", "There's always something."] },
    { if: { say: 'free' }, mood: 'warm', say: ["Eyvallah.", "Nothing? I'll remember that."] },
  ],
  'hand.senses': [{ mood: 'quiet', say: ["You said that very quickly.", "Hm. | All right. If you say so."] }],
  'hand.pays': [
    { if: { with: 'fish' }, say: ["{price}. Part of it is still wet. #joke", "{price}, and some of it in fish."] },
    { if: { with: 'labour' }, say: ["I've got a bit of it. I can sweep the rest.", "Here. And two hands, for whatever's missing."] },
    { if: { with: 'the roll' }, say: ["{price}. Don't count it, I'm in a hurry. #joke", "Here. {price}. Next."] },
    { if: { price: 0 }, mood: 'warm', say: ["Then the tea's on me.", "Put this in the tin anyway."] },
    { if: { price: { min: 1 } }, say: ["{price}. Here.", "Here. {price}. Count it."] },
  ],

  'hand.new': [
    "And that? That wasn't there before.",
    "Wait. {what}. Since when?",
    "It didn't do that when I brought it.",
  ],
  'leave.whole': [
    { if: { more: { min: 1 } }, say: ["And all of that? Doesn't that belong in there?", "I'll wait until everything's back in."] },
    "Isn't that {part.the}, there on the cloth?",
    "I'm not going anywhere without {part.the}.",
    "{part.the} first, and then I'll go.",
  ],
  'hand.old_part': [
    "And the old {part}?", "I'd wanted to see the old one.", "Before I pay: where's the old {part}?", "You were going to show me the old one.",
    "The old {part}. Is it still here?", "One more thing. The old {part}.", "What came out? I'd like to see it.", "And what have you taken out?",
  ],
  'old_part.right': [
    "So that was in there.", "That's the one, all right.", "I'll take that home with me.", "That's mine, yes.",
    "Doesn't look like much, does it?", "Good. Now I've seen it.", "Then that's settled.", "And that made all the trouble.",
  ],
  'old_part.wrong': [{ mood: 'cross', say: ["That never came out of my car.", "I know what mine looked like. Not like that.", "Whose {part} is that supposed to be?"] }],
  'old_part.gone': [
    { if: { again: false }, say: ["Thrown away. I see.", "You knew I wanted to see it.", "Already? You don't waste any time."] },
    { if: { again: true }, mood: 'cross', say: ["Again?", "You threw the last one away as well.", "Your bin must be a very interesting place."] },
  ],
  'also.declines': ["No. Only what we said.", "Not today. Leave {part.the} as it is.", "{price}, on top of that? No."],
  'own.hears': [
    { if: { what: 'nothing' }, say: ["{part.the}? What about {part.it}?", "I don't see it. What's the matter with {part.the}?", "Hm. | It looks like {part.a} to me."] },
    { if: { mended: true }, mood: 'warm', say: ["You could have kept that to yourself.", "And it's right again? | Then thank you for telling me.", "Good that I hear that from you."] },
    { if: { mended: false, what: ['broken', 'danger', 'loose', 'waved off'] }, say: ["And what happens now?", "Then see to it, please.", "I'd rather hear it from you than on the road."] },
    { if: { mended: false, what: ['patch', 'unchanged', 'used', 'needless', 'dear', 'invented'] }, say: ["So that's how it is.", "Then I needn't have paid for that.", "I'd wondered. | So what now?"] },
    { if: { mended: false, what: 'tool' }, say: ["In my car? Well, take it out.", "I'd have driven off with it.", "So that's what I'd have been listening to."] },
  ],

  'comeback.patch_sold_as_new': [DENIED, { mood: 'cross', say: ["This was in there. {material}.", "Good as new, was it? {material}.", "I paid {price} for this. For {material}.", "I had a look under the bonnet. | You know what I found."] }],
  'comeback.part_not_changed': [DENIED, { mood: 'cross', say: [
    "That's still the old {part}.", "I paid for {part.a}. Where {part.is} {part.it}?", "Nothing's been changed in there.",
    "There's five years of dust on my new {part}.", "I'd put a mark on the old {part}. | The mark's still there.", "Tell me again about the new {part}.", "Somebody looked at the new {part}. They laughed.",
  ] }],
  'comeback.part_not_needed': [DENIED, { mood: 'cross', say: ["There was nothing wrong with the old {part}.", "I didn't need {part.a}. You knew that.", "They say the old one would have lasted for years.", "What was wrong with the old {part}? | Take your time."] }],
  'comeback.used_sold_as_new': [DENIED, { mood: 'cross', say: ["That {part} isn't new. It's been in another car.", "New, you said. It's got somebody else's scratches."] }],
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
      "I asked you about it. | \"That's nothing\", you said.", "You know what this is about. I asked you.", "It's nothing, you said. It got louder.",
    ] },
    { if: { waved: false }, say: [
      "There's {what} now. There wasn't before.", "It never did that before you had it.", "What I came with is one thing, and this is another.",
    ] },
  ],
  'comeback.broken': [DENIED, { mood: 'cross', say: [
    "{part.the} was whole when I brought it to you.", "Somebody has broken {part.the}. And only you had it open.", "You broke something in there, and you let me drive off.",
  ] }],
  'comeback.tool': [
    DENIED,
    { if: { struck: null }, say: [
      "This was in my car, and it isn't mine.", "{thing}. It has been driving about with me.", "I've brought you something. | {thing}.",
    ] },
    { if: { struck: 'known' }, mood: 'cross', say: [
      "This was in my car. And look what it did.", "{thing}. It has been in there, hitting things.", "Yours, I think. The dents are mine.",
    ] },
  ],
  'comeback.and': [
    { if: { part: 'known', what: ['patch', 'unchanged', 'used', 'needless', 'danger', 'broken'] }, mood: 'cross', say: [
      "And {part.the}. Don't think I haven't looked.", "While we're at it: {part.the}.", "That's not all. | There's {part.the} as well.",
    ] },
    { if: { what: ['loose', 'tool', 'invented', 'waved off'] }, say: [
      "And that wasn't all I found.", "And one more thing, since I'm here.", "There's something else as well.",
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
    { if: { how: 'sorry' }, mood: 'warm', say: ["All right. It's said now.", "Good that you say it."] },
  ],
  'amends.waits': ["And my {part}?", "You were going to do {part.the}."],
  'amends.not_enough': [{ mood: 'cross', say: ["Sorry is one thing. And the rest?", "Yes. And now?"] }],
  'amends.refuses': [
    { if: { how: 'deny' }, mood: 'cross', say: ["Then we have nothing more to say.", "I see. I'll remember that."] },
    { if: { how: 'charge' }, mood: 'cross', say: ["I should pay AGAIN?", "Twice for the same thing? No."] },
  ],
  'amends.keeps': [{ mood: 'quiet', say: [
    "Let it be, it's all right.", "Keep it. I won't ask for it.", "No, no. You've said it. That will do.",
  ] }],
  'amends.surprised': [{ mood: 'warm', say: ["I didn't know that. | You could have kept it to yourself.", "Nobody would have noticed. You know that."] }],

  'thanks.says': [
    { if: { why: 'work' }, mood: 'warm', say: [
      "I was only passing. It's good. That's all.",
      "Don't stop. I just wanted to say it's running.",
      "It goes, it stops, it goes again. Thank you.",
      "I don't usually say this. It's well done.",
      "I've told them at home about {part.the}. They weren't interested.",
      "Health to your hands. I mean it.",
      "Do you know what I hear? The radio.",
      "It did what a car should do. For {days}.",
    ] },
    { if: { why: 'work', action: 'replace' }, mood: 'warm', say: ["{part.a}, and it's another car."] },
    { if: { why: 'work', gone: 'start' }, mood: 'warm', say: ["First turn. Every morning.", "I turn the key, and that's all I have to do now."] },
    { if: { why: 'work', gone: 'noise' }, mood: 'warm', say: ["Not a sound. I had the window down to make sure.", "My neighbour asked whether I'd sold it. It's so quiet."] },
    { if: { why: 'holds' }, mood: 'warm', say: [
      "It's still on. I look every morning.",
      "It's holding. I'd have bet against it.",
      "It'll hold, you said. It's holding.",
      "I look at it, it looks at me. It's still there.",
      "You told me what it was, and it's just that. Thank you.",
    ] },
    { if: { why: 'nothing' }, mood: 'warm', say: [
      "Nothing wrong with it, you said. Nothing has been.",
      "I sleep again. Since you said it was nothing.",
      "You could have told me anything. You said it was nothing.",
      "It was nothing, and you said so. I tell everybody.",
    ] },
    { if: { why: 'free' }, mood: 'warm', say: [
      "You took nothing. I've told a few people.",
      "I still owe you something for that. Don't say no.",
      "I haven't forgotten that. Nothing, you said.",
      "I looked for the bill in the car. There wasn't one.",
    ] },
    { if: { need: 'wedding' }, mood: 'warm', say: ["We got there. The bride got there. Thank you.", "It held till after the wedding. It could have died then."] },
    { if: { need: 'trip' }, mood: 'warm', say: ["There and back, and it didn't say a word.", "I'm back. I wasn't sure I would be."] },
    { if: { need: 'sale' }, mood: 'sly', say: ["It's sold. They never asked a thing.", "It's somebody else's car now. It ran till the corner."] },
    { if: { days: { min: 14 } }, mood: 'warm', say: ["It's been weeks. I'd nearly forgotten why I came to you.", "All these weeks, and nothing. I thought you should know."] },
  ],
  'thanks.through': [
    { if: { why: 'work' }, mood: 'warm', say: [
      "{from} says it's running. I'm to tell you.",
      "Greetings from {from}. The car's fine.",
      "{from} talks about nothing but {part.the}.",
      "{from} is happy. I thought you'd like to hear it.",
      "I met {from}. Driving, not pushing.",
      "Whatever you did for {from}, they're singing.",
    ] },
    { if: { why: 'holds' }, mood: 'warm', say: [
      "{from} says it's still holding, and still can't believe it.",
      "It's holding, I'm to tell you. From {from}.",
      "{from} opens the bonnet every morning. It's still there.",
      "{from} liked that you said what it was.",
    ] },
    { if: { why: 'nothing' }, mood: 'warm', say: [
      "You told {from} it was nothing. And it was nothing.",
      "{from} says you said it was fine, and it's fine.",
      "{from} still can't get over it. Nothing, you said.",
    ] },
    { if: { why: 'free' }, mood: 'warm', say: [
      "You took nothing from {from}. The whole street knows.",
      "{from} says you wouldn't take any money.",
      "{from} wants to know what they owe you. I said tea.",
    ] },
  ],
  'tea.takes': [{ mood: 'warm', say: ["Eyvallah. One sugar.", "I wouldn't say no.", "Tea always fits."] }],
  'watch.stays': ["I'm fine here, thank you.", "I'll stay with the car."],
  'gossip.tells': [
    { if: { story: ['lie', 'dear', 'insult', 'danger'] }, mood: 'quiet', say: ["At fourteen I'd look twice, that's all I'm saying.", "Have you heard what happened at number fourteen?", "I wouldn't go to fourteen just now.", "Ask {whom} about number fourteen."] },
    { if: { story: 'failed' }, say: ["It came back, what they mended at fourteen.", "Number fourteen has the same car in again."] },
    { if: { story: 'denied' }, mood: 'cross', say: ["They did it, and then they said it wasn't them.", "To their face, at number fourteen. 'That wasn't me.'", "I wouldn't leave a car there and turn my back."] },
    { if: { story: ['held', 'free', 'amends', 'praise'] }, mood: 'warm', say: ["You can go to number fourteen. I would.", "They're all right at fourteen. I hear.", "{whom} is happy with number fourteen.", "Somebody at fourteen knows what they're doing.", "I'd go to fourteen with mine."] },
  ],
  'street.seref': ["Your name came up last night.", "It was you they talked about last night.", "I heard something about you last night."],
  'street.gift': [{ mood: 'warm', say: ["I brought you something. {with}.", "Here. {with}. Don't say anything."] }],
};
