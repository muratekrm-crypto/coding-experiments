/**
 * Fikret, taxi. He talks the way he drives: off the rank before the door is shut, one thing hung on
 * the next with "and" and "so", and he gets out in the middle if somebody hoots. When he is hurt he
 * uses five words. That difference is how you hear it, so keep the two apart.
 *
 * What he'd rather not say: that he likes it here, that the others at the rank laugh at the old car,
 * and that he counts his money twice. It is said all the same, on the way to something else.
 *
 * Above every line stands what he wants just then.
 */
import type { Stock } from './types.ts';

/** Whenever it does it, except now and then. */
const KNOWN_WHEN = ['cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain'] as const;

export const fikret: Stock = {
  // To be done in twenty minutes, and not to look as if he needed you.
  'arrive.first': [
    "So you're the one who took over, good, I've got twenty minutes, so listen.",
    "I'd have come yesterday, but a fare came, and you know how that is.",
    "Quick, because there's somebody in the back who thinks we're going to the station. #joke #passenger #best",
    "I'm parked badly, so if somebody hoots, that's me, and then I'll just…",
  ],
  'arrive.again': [
    { if: { well: true }, mood: 'warm', say: [
      "It's me, the last thing is fine, it's very good, this is something else.",
      "It ran for {days}, I told everybody, and then this morning, so listen.",
      'I told eleven passengers about you, and nine of them were awake. #joke #passenger #best',
    ] },
    { if: { visits: { min: 3 }, well: true }, mood: 'warm', say: [
      "Me again, and don't get up, I know where everything is by now.",
      "I was on my way home, and I thought, I'll go there first.",
    ] },
    // To have it over with, because it is over with.
    { if: { well: false, lastSettled: true }, say: [
      'You put it right, I told them that as well, so here I am.',
      "Last time's done with, don't bring it up, this is another thing.",
    ] },
    // Not to lose face twice.
    { if: { well: false }, mood: 'cross', say: [
      "The other one's at lunch, him with the printer, so here I am. #joke #best",
      "I said I wouldn't come back, and then the thing started, so I came.",
      "I'm not going to talk about last time, just have a look at it.",
    ] },
  ],
  'arrive.watches': [
    { mood: 'cross', say: [
      "I'm staying here this time.",
      "I'll stand here, if it's all the same to you.",
      "I've told the airfield to wait. I'm watching.",
    ] },
  ],
  'arrive.leaves': [
    { mood: 'warm', say: [
      "The keys are in it, take it till morning, my brother's got a car. #family",
      "Here's the key, the lighter sticks, and leave the radio where it is.",
      "Keep it overnight, I'll walk home, I haven't seen my own street since spring. #joke",
    ] },
  ],

  // For somebody to believe him. The others say he is imagining it.
  'telling.noise': [
    { if: { back: true, when: KNOWN_WHEN }, mood: 'quiet', say: [
      '{noise} | {when}. Same as before.',
      '{when}. Like I told you. | {noise}',
      "{noise} | {when}. I don't want to do it again.",
    ] },
    { if: { back: true, when: ['sometimes', null] }, mood: 'quiet', say: [
      '{noise} | Now and then. Same as before.',
      'You know how it goes. | {noise}',
      "{noise} | I don't know when. It was just there.",
    ] },
    { if: { when: 'revs' }, say: [
      "{noise} | Whenever I overtake, and then they look at me as if I'd shouted. #joke",
      "When I put my foot down, so on the airfield road, all the way. | {noise}",
    ] },
    { if: { when: 'cold' }, say: ["{noise} | First fare of the morning, and after that it's gone, and nobody believes me."] },
    { if: { when: 'warm' }, say: ["{noise} | When it's warm, and it's always warm, I never switch it off between fares."] },
    { if: { when: 'start' }, say: ['{noise} | Every time I turn the key, and I turn it forty times a day.'] },
    { if: { when: 'lights' }, say: ["When I put the lights on, so this week I've been knocking off early. | {noise}"] },
    { if: { when: 'hill' }, say: ["Uphill, from the bridge to the school, and downhill it's as if nothing happened. | {noise}"] },
    { if: { when: 'road' }, say: ['{noise} | On the airfield road, with three people in the back pretending not to hear. #joke #passenger'] },
    { if: { when: 'standing' }, say: ["{noise} | When I'm standing at the rank, and then they all turn round and look. #rank"] },
    { if: { when: 'rain' }, say: ["When it rains, and when it rains they all want a taxi, so… | {noise}"] },
    { if: { when: 'always' }, say: [
      '{noise} | All day, from seven to seven, and at night I hear it in bed. #joke',
      "{noise} | The whole time, I don't even notice any more, the passengers tell me. #passenger",
    ] },
    { if: { when: KNOWN_WHEN }, say: [
      "{when}, I'll do it once, so listen properly. | {noise}",
      "{noise} | You hear that? Good, because at the rank they say I'm imagining it. #rank",
      '{noise} | {when}, like that, only louder, and longer, and…',
      '{noise} | {when}, and then people start asking me things. #passenger',
    ] },
    { if: { when: ['sometimes', null] }, say: [
      "{noise} | I couldn't tell you when, it comes, it goes, I've stopped keeping track.",
      "Always with somebody in the car, never when I'm alone, so who'll believe me? | {noise} #passenger",
      "{noise} | Now and then, but don't ask me to make it do it, because…",
    ] },
  ],
  // Not to be the one who doesn't start, with all of them looking.
  'telling.start': [
    { if: { back: true }, mood: 'quiet', say: [
      'I turn the key and {key}. | In front of everybody.',
      "It's the key again. | I turn it and {key}.",
      'I turn the key and {key}. | Try it yourself.',
    ] },
    { if: { key: 'clicks' }, say: [
      "Click, nothing, click, and at the rank they've started taking bets on it. #joke #rank #best",
      'It clicks, {times} so far, and then it goes, and I never know.',
      'I turn the key, it clicks, and I sit there and smile at people.',
    ] },
    { if: { key: 'nothing' }, say: [
      "I've had passengers push. PASSENGERS. One of them was a judge. #joke #passenger #best",
      "{times} I've turned the key and nothing came, so somebody had to push.",
      'Nothing, not even a click, and the whole rank standing round me. #rank',
    ] },
    { if: { key: 'slow' }, say: [
      "It turns, but slowly, you can hear it, and I've been parking on slopes.",
      "It barely turns, {times} it didn't make it, and then I'm standing there.",
      "Rrr, rrr, and the man in the back says he'll take the bus. #joke #passenger",
    ] },
    { if: { key: 'long' }, say: [
      "Oh, it starts, but by then I've heard all about somebody's operation. #joke #passenger #best",
      "It cranks and cranks, and then it goes, and then it's fine all day.",
      'I turn the key, and wait, and the others at the rank are watching. #rank',
    ] },
  ],
  'telling.steam': [
    { if: { back: true }, mood: 'quiet', say: [
      'It boiled, {where}. | I switched the meter off.',
      'Steam, {where}. | The passenger had to walk. #passenger',
      'It boiled, {where}. | I just stood there.',
    ] },
    "It boiled, {where}. | Everything was white, I couldn't see my own bonnet, so I just stopped.",
    'It boiled, {where}. | So we stood there, the passenger and me, and talked about his knees. #joke #passenger #best',
    'Steam, {where}. | I had to give the man his money back, and he was nearly there. #passenger',
  ],
  'telling.thirst': [
    "{times} I've filled it up, and where it goes, don't ask me.",
    "It wants water every couple of stops, I've got a canister in the back.",
    "I fill it up at the rank, and the florist says it's her water. #joke #rank",
  ],
  'telling.smell': [
    "It smells of {smell}, {when}. | I've hung up three air fresheners, so now it smells of that and pine. #joke",
    '{smell}, {when}, and stronger with the windows shut.',
    'It smells of {smell}, {when}. | I notice it when I get back in after lunch.',
    '{smell}, {when}. | A lady got in, sniffed, and got out again on the other side. #joke #passenger',
  ],
  'telling.limp': [
    { if: { back: true }, mood: 'quiet', say: [
      'It has no pull, {when}. | I let them all go past.',
      'It shakes, {when}. | I came here in second.',
      'It shakes, {when}. | Nobody said a word in the back. #passenger',
    ] },
    "It doesn't pull, {when}, everybody goes past me.",
    'It shakes, {when}. | I had a dentist in the back, and he gave me his card. #joke #passenger #best',
    "It jumps about, {when}. | Everything that was on the dashboard is on the floor now, my papers, everything.",
  ],
  'telling.lamp': [
    "There's a red lamp, {when}. | I put a sticker over it, and now the sticker lights up. #joke",
    "The red lamp, {when}. | It says something about it in the handbook, but I've lent that to somebody.",
    "There's a red lamp, {when}. | It goes off again, so I thought, leave it.",
  ],
  'telling.died': [
    { if: { back: true }, mood: 'quiet', say: [
      'It stopped, {where}. | I switched the meter off.',
      'It died, {where}. | People paid and got out. #passenger',
      'It stopped, {where}. | I said it was the petrol.',
    ] },
    'It just stopped, {where}, with people behind me hooting.',
    "It stopped, {where}. | Four suitcases and a tuba, and I carried the tuba, because he wouldn't. #joke #passenger #best #tail",
    'It stopped, {where}. | The others drove past, and one of them took my fare. #rank',
    "It died, {where}. | So I'm pushing, and the passenger's steering, and he's never driven in his life. #joke #passenger",
  ],
  'telling.service': [
    "Nothing's wrong with it, it's just time, do whatever it is you do.",
    "There's nothing wrong, it's only the service, so don't go looking for anything.",
    "It's only the oil and so on, the usual, I've got an hour.",
  ],
  // To have said everything, so that nobody can tell him later that he hadn't.
  'telling.also': [
    { if: { back: true }, mood: 'quiet', say: ['And {what}.', "There's {what}, too.", 'And {what}, on top of it.'] },
    { if: { what: 'noise' }, say: ["And it makes a noise, too, but I can't do that one, not here. #joke #tail"] },
    { if: { what: 'lamp' }, say: ["And there's a red lamp, it's been on since, when was it, the market."] },
    { if: { what: 'steam' }, say: ["And it steams, from the front, white, you'll see it, you can't miss it."] },
    { if: { what: 'smell' }, say: ["And it smells, and it's not me, I've had other people sit in there. #joke"] },
    { if: { what: 'limp' }, say: ["And it shakes, so if you see me nodding, that isn't me agreeing. #joke #best"] },
    { if: { what: 'thirst' }, say: ['And it drinks water, I nearly forgot, I fill it up all the time.'] },
    { if: { what: 'start' }, say: ["And the starting, that's another thing, some mornings it does and some it doesn't."] },
    { if: { what: 'died' }, say: ['And once it just stopped, by the post office, with everybody watching.'] },
    'Oh, and {what}, that too, I knew there was something.',
    'And {what}, but one thing at a time.',
    'And {what}, so write that down as well.',
  ],

  // Not to be asked twice.
  'answer.when': [
    { if: { also: 'known' }, say: ['{when}, and {also} too.'] },
    '{when}, or did I say that already?',
    "{when}, ask anybody who's been in the car.",
    "{when}, that's when you hear it best, so…",
  ],
  'answer.since': [
    { if: { days: 1 }, say: ['Since yesterday, I was just coming back from the airfield, and there it was.'] },
    "Since {weekday}, I'd just washed it, that's how I know.",
    { if: { days: { min: 2 } }, say: ['{days} now, I thought it would go away, they sometimes do.', "{days}, which for a taxi is, I don't know, a year? #joke #tail"] },
    'It began {ago}, and I turned the radio up, so… #joke #tail',
  ],
  'answer.who': [
    { if: { who: 'you' }, mood: 'cross', say: [
      "You did, {ago}, don't you remember, I was standing right there.",
      'You, and I paid for it, so somebody ought to know what was done.',
      'You did, {ago}, or have I got such an ordinary face? #joke',
    ] },
    { if: { who: 'cengiz' }, say: ['Him over there, with the printer, and he wiped his hand after shaking mine. #joke'] },
    "{who}, {ago}, I'm not blaming anybody, I'm only telling you.",
    '{who} had a look, and it was fine for a while.',
    "{who}, because you were shut, or you weren't here yet, whichever it was.",
  ],
  'answer.smell': [
    '{smell}, so I drive with the window down, even in this weather.',
    '{smell}, and people look at me, and I look at the road. #joke #passenger',
    "{smell}, I'd say, but I've had a cold since the summer, so…",
  ],
  // Not to have made it worse.
  'answer.did': [
    { if: { act: 'fluid.pour' }, say: ["I filled it up, you're allowed to do that, everybody does that."] },
    'I may have tightened something, it was two in the morning, and dark.',
    "I had it open, and then I closed it again, that's all.",
    'I helped a little, it was raining and I had to do something.',
    'I had a look at {part.the}, just a look, with a spanner. #joke #tail',
  ],
  'answer.nothing': [
    { if: { ask: 'when' }, say: [
      "I don't know, I'm driving, I've got people, I can't look at a clock.",
      "I don't know, it does it, then it doesn't, and then it does.",
      "Sometimes, I suppose, I don't look, I've got the road to look at.",
    ] },
    { if: { ask: 'who' }, say: [
      "Nobody. I don't let anybody near it, I'm only letting you because Sabri's here.",
      "Nobody, who would I let in there, I wouldn't even let my brother. #family",
      "Nobody, and don't look at me like that, I've only got the one car.",
    ] },
    { if: { ask: 'smell' }, say: [
      "No, not that I know of, and I'd know, I'm in it all day.",
      "Not that I've noticed, but I always drive with the window down.",
      "It smells of me and sunflower seeds, so nothing you'd need to know. #joke #seeds",
    ] },
    { if: { ask: 'did' }, say: [
      'Nothing, why, was I supposed to do something?',
      "No, nothing, and I'd tell you, I tell everybody everything.",
      "Me? I drive it and you mend it, that's how we've divided it up. #joke",
    ] },
  ],
  'answer.lies': [
    { mood: 'sly', say: [
      'Not me, what would I want {slip}?',
      '{slip}? Why, who says anybody was there?',
      "Nobody, and nobody's been {slip}, either. #joke #tail",
    ] },
  ],

  // To hear the price, and to have thought so himself.
  'claim.believes': [
    { if: { action: 'replace' }, say: [
      '{part.the}, all right, so is that a big thing?',
      '{part.the}, I thought so, I was going to say that. #joke',
    ] },
    { if: { action: 'adjust' }, say: ["A turn of a screw, so I could've done that, if I'd known where."] },
    { if: { action: 'clean' }, say: [
      "Dirt, that's all, good, so then it can't cost much, can it?",
      'Dirt, yes, it\'s a taxi, you should see the back seat on a Saturday. #joke',
    ] },
    { if: { action: 'mend' }, say: [
      'For now is fine, I only need it till the end of the month.',
      "For now, and you say so straight out, I didn't expect that.",
    ] },
    "All right, you've looked, I saw you looking, so let's hear the price.",
    "Fine, if that's what it is, do it, I've got a fare at four.",
    "Is it that, all right, I'm no mechanic, so how long does it take?",
  ],
  // Not to be taken for a fool.
  'claim.doubts': [
    { if: { action: 'nothing' }, mood: 'cross', say: [
      "There's something, I'm telling you, I'm the one who drives it.",
      'Come for a drive with me, sit in the back, then tell me that.',
      'Nothing? Two hundred and twenty kilometres a day I sit next to that nothing. #joke #best',
    ] },
    { mood: 'cross', say: [
      "{part.the}? I've had this car nine years, I'd know.",
      "Show me, because I've heard that before, and it was something else that time.",
      'The last one who told me that has a shop in another town now. #joke #best',
      "Are you sure, or do you think so, because that's two different prices. #joke",
    ] },
  ],
  'claim.old_part': [
    { mood: 'sly', say: [
      'The old one comes with me, so I can see what I paid for.',
      "And I'll have the old one, I've got a box for those at home.",
      "Put the old one on the front seat, I'll show it to the others. #rank",
    ] },
  ],
  'claim.relieved': [
    { mood: 'warm', say: [
      'Nothing, and you tell me that, you could have sold me anything just now.',
      "Nothing, good, then I can still make the four o'clock to the airfield.",
      "Come and tell them that at the rank, they've got money on it. #joke #rank",
    ] },
  ],
  // The car. Without it he has nowhere to sit.
  'claim.waits': [
    { if: { stays: true }, say: [
      "Keep it, I'll be at Şeref's, and if a fare asks, I'm coming.",
      "Fine, till when, roughly, because I've told my daughter I'd pick her up. #family",
      "Then I'll go and sit in somebody else's taxi, in the back. #joke #best #tail",
    ] },
    { if: { stays: false }, mood: 'cross', say: [
      "I'll wait with it, I've got nowhere to go without it.",
      "Later is no good to me, I've got the airfield at four, so…",
      "I'm not leaving it here, I need it, it's how I eat.",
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
    ] },
    'Very nice, and what has that got to do with my money?',
  ],
  'proof.backfires': [
    { mood: 'cross', say: [
      'I know that one, somebody showed me that one last year, in another garage.',
      "You keep that in a box, don't you, for people like me.",
      "That never came out of my car, that's off a tractor or something. #joke",
    ] },
  ],

  'shake.insulted': [
    { mood: 'loud', say: [
      "{price}, come on, what does it really cost?",
      "{price.brisk}? The whole car didn't cost me much more than that.",
      '{price}? I could leave it at home and take taxis. #joke #best',
      'Say that again, slowly, because I want to tell it right at the rank. #joke #rank',
    ] },
  ],
  // To win, or to be beaten by somebody who knows how. And to be able to say the price at the rank.
  'shake.offers': [
    { if: { moved: false }, mood: 'sly', say: [
      "I can wait, I've waited for people who had weddings to get to. #once #joke #passenger #best",
      "That's where I stop, so shake on it or let go. #once",
      "Şeref will be here in a minute, and then we'll both be sorry. #once",
      "My arm's all right, how's yours? #once",
      'So, what do you say, because somebody has to say something. #once',
      "They're hooting out there, that's because of me, but go on, go on. #once",
      "I've said what I've said, now it's you. #once",
    ] },
    { if: { count: 1 }, mood: 'sly', say: [
      "{theirs}, and quickly, I'm parked across somebody's gate. #once",
      "{theirs}, and I'm only saying that much because Sabri's looking. #once #joke",
      "I've been thinking of {theirs}, all the way from the rank. #once",
      '{theirs}, and that\'s in cash, now, in your hand. #once',
      "Let's start at {theirs}, and see where we end up. #once",
      "{theirs}, that's what I've got on me, I've just filled up. #once",
    ] },
    { if: { count: { min: 2 } }, mood: 'sly', say: [
      '{theirs}, the tyres are due as well this month, so… #once',
      "{theirs}, which is a morning's work, if nobody wants the airfield. #once",
      "{yours}? I'd drive you to the sea for that. #once #joke",
      "{theirs}, and now you come down, that's how it goes. #once",
      "{theirs}, and I'm losing money just standing here. #once",
      '{theirs}, I had a customs officer once who shook like you. #once #joke #passenger',
      "{theirs}, and I'll send you people from the rank. #once #rank",
      "{theirs}, let me just count, yes, {theirs}. #once",
      "{theirs}, good grip you've got, by the way. #once",
      '{theirs}, and I still have to eat something today. #once',
      "{theirs}, the whole exhaust didn't cost me more than that. #once",
      '{theirs}, the one with the printer says less, I asked him. #once',
      "{theirs}, that's everything in this pocket. #once #joke",
      "{theirs}, it's only {today}, the week isn't over yet. #once",
      'So I say {theirs}, and you say something, and then… #once',
      "{theirs}, I've shaken on worse, with worse people. #once #joke #tail",
      "{theirs}, or they'll laugh at me at the rank. #once #rank",
      "{theirs}, and don't tell anybody I went up that far. #once",
      '{theirs}, and I pay today, not on Friday, today. #once',
      '{theirs}, and you can let go whenever you like. #once',
    ] },
    { mood: 'sly', say: ['{theirs}.', 'All right, {theirs}.', '{theirs}, then.', 'Say {theirs}.', 'Good, {theirs}.'] },
  ],
  'shake.not_yet': [
    { mood: 'sly', say: [
      "Leave the other hand where it is, we're not done here.",
      "Hold on, I haven't said yes, I'm still thinking.",
      "Not yet, you have to feel it, there's a moment, and that wasn't it. #joke",
    ] },
  ],
  'shake.deal': [
    // You hear him give in.
    { if: { far: true }, mood: 'warm', say: [
      "All right, {price}, all right, you've worn me down.",
      'Go on, then, {price}, before I think about it any longer.',
      "{price}, more than I came with, but I need the car.",
    ] },
    { if: { whose: 'yours' }, mood: 'warm', say: [
      'Fine, your number, now let\'s get on with it.',
      "All right, you win, and I don't say that often, so remember it. #joke #tail",
    ] },
    { if: { whose: 'theirs' }, mood: 'sly', say: [
      "Good, {price}, that's what I said, so we're done.",
      'That was my number, and you just took it, are you feeling all right? #joke',
    ] },
    { if: { whose: 'middle' }, say: [
      "All right, because it's Şeref, and because my tea is getting cold.",
      "Şeref, two more minutes and I'd have had it. #joke",
    ] },
    { mood: 'warm', say: [
      "Done, so now get on with it, I've got people waiting.",
      'Done, and how long do you need, because I could just wait here?',
    ] },
  ],
  'shake.leaves': [
    { mood: 'cross', say: [
      "Leave it, I'll drive it the way it is, I've driven worse.",
      "We're not getting anywhere, and I've missed two fares standing here, so goodbye.",
      "Then I'll go across the street, he's expensive too, but he prints it out. #joke #best",
    ] },
  ],

  'hand.still': [
    { if: { what: 'noise' }, mood: 'cross', say: [
      "Listen, there, that, that's exactly what I came in with.",
      "You've done something, I can hear that, but not to the noise. #joke",
    ] },
    { mood: 'cross', say: [
      "It's still doing it, so switch it off and have another look.",
      "That's just what it did this morning, so what have we been doing here?",
      "I came with that, and I'm not going home with it.",
    ] },
  ],
  // For it to be true, because he is going to tell everybody.
  'hand.takes': [
    { if: { say: 'new' }, say: [
      "I'll tell the whole rank you said that, all eleven of them. #rank",
      'Switch it on again, I just want to hear that once more.',
      "Then I'm off to the airfield, and if it holds, I'll tell everybody.",
      "Good as new, you hear that, Sabri, as new, after nine years and…",
      "Nothing, not a sound, so what are they going to laugh about now? #joke #rank #best",
    ] },
    { if: { say: 'holds' }, say: [
      'Fine, but how long, because I do a thousand kilometres in a week.',
      "You looked at me when you said that, so I'll listen for it.",
      'Not forever, what is, but give me a week, can you?',
      "Till Friday would be good, there's a wedding, forty people and one taxi. #joke #passenger",
    ] },
    { if: { say: 'more' }, say: [
      "Something is always coming, I've had this car nine years, so what is it?",
      "Next month, then, because this month there's the tyres, and the school, and…",
      "And you tell me that now, while I've still got my wallet out. #joke",
    ] },
    // Second time, and nobody mentions money. He only listens.
    { if: { say: 'free', back: true }, mood: 'quiet', say: [
      'Leave it running a bit longer.',
      "All right, I'm listening, and I don't hear anything, and that's good.",
      'So that was it. I want to drive it round the block first.',
    ] },
    { if: { say: 'free' }, mood: 'warm', say: [
      "You don't have to do that, I can pay, I've got it here.",
      'So what do you want for it, because nobody does that round here.',
      "Now I'll have to say something nice about you, all day, to strangers. #joke #passenger #best #tail",
      "Nothing? You'll never get a roof on this place that way, but thank you. #joke #tail",
    ] },
  ],
  'hand.senses': [
    { mood: 'quiet', say: [
      'Say that again. Look at me this time.',
      "Hm. | Your ear's gone red.",
      "All right. You've said it. I heard it.",
    ] },
  ],
  // For it to add up tonight.
  'hand.pays': [
    { if: { price: 0 }, mood: 'warm', say: [
      "I had it in my hand already, look, so then the tea's on me.",
      "Then I'll bring you something, I drive past a bakery every morning anyway.",
      'Then let me at least pay for the tea, how many was it?',
    ] },
    { if: { price: { min: 1 }, siftah: true }, seen: 'He holds out the money, and throws it on the floor.', say: [
      'First today? Then it goes on the floor, for luck, so pick it up.',
      "On the floor, that's for luck, and if it goes badly, don't come crying. #joke #tail",
    ] },
    { if: { price: { min: 1 } }, say: [
      "{price}, wait, I'll count it again, it's not because of you.",
      "There, and now I'll be driving till ten to get it back.",
      '{price}, mostly coins, people give me coins, what can I do? #passenger',
      "Count it, I've been giving change since six, so I'm seeing double. #joke",
    ] },
  ],

  // He has boasted about you. That is what hurts, so he says so, and then he wants to be paid back in the same hand.
  'comeback.patch_sold_as_new': [
    { if: { how: 'towed', weather: 'rain' }, mood: 'sad', say: [
      'I told the whole rank you were good. | They watched me go past on the hook, in the rain. #rank #best',
      'I was just telling a passenger how good you are. | She had to walk. In this. #passenger',
    ] },
    { if: { how: 'towed' }, mood: 'sad', say: [
      'I told the whole rank you were good. | They watched me go past on the hook. #rank',
      'Everybody I drove this week, I told about you. | Everybody.',
    ] },
    { if: { how: 'pushed' }, mood: 'sad', say: ['The others pushed me here, from the rank. | Nobody said anything. They always say something. #rank'] },
    { if: { lastSay: 'new' }, mood: 'sad', say: ["'Good as new.' I said that to people. | With your voice and everything."] },
    { mood: 'quiet', say: [
      '{material}. | And I told them all you were good.',
      'I opened the bonnet to show somebody your work. | I shut it again.',
      "After {days} I'd stopped listening for it.",
    ] },
  ],
  'comeback.part_not_changed': [
    { mood: 'quiet', say: [
      "My daughter put a dot on it once, with nail varnish. | It's still there. #family",
      'I paid you {price} for a new one. | This is mine. I know it.',
      "I was only checking the oil. | It's the same one as before.",
      "You didn't change it. | You just said so.",
    ] },
  ],
  'comeback.part_not_needed': [
    { mood: 'quiet', say: [
      'There was nothing wrong with the old one. | So what did I pay for?',
      "Rıza's got my old one on his shelf. | He says it's perfect.",
      'I had it looked at. | The old one was fine.',
    ] },
  ],
  'comeback.used_sold_as_new': [
    { mood: 'quiet', say: [
      "You said new. | It's been in another car.",
      "There's somebody else's paint on it. | I paid for new.",
      "Rıza looked at it for a second. | He knew whose it was.",
    ] },
  ],
  'comeback.danger_kept_quiet': [
    { mood: 'sad', say: [
      'You saw it. | And you let me drive off.',
      'My daughter drove it on Sunday. | It was her first time. #family',
      'I had four people in there, every trip. | You could have said. #passenger',
    ] },
  ],
  'comeback.overpriced': [
    { mood: 'cross', say: [
      '{price}, I paid. | Everybody else says {fair}.',
      'I told them what I paid. | They stopped laughing when they saw my face.',
      'You took {price} for that. | Why?',
    ] },
  ],
  'comeback.left_loose': [
    { mood: 'cross', say: [
      'This fell off on the way. | Is that one of yours?',
      "Something's come undone, at the bus station, with everybody looking.",
      'You left something open. | I could have lost it.',
    ] },
  ],
  'comeback.made_up': [
    { mood: 'cross', say: [
      "You said it was {part.the} next. | It wasn't.",
      "I had it looked at, what you said was coming. | There's nothing coming.",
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
  ],
  'comeback.repair_failed': [
    { mood: 'cross', say: [
      "It's back, {days}, that's all it lasted, so now what?",
      "I saw you do it, and it looked right, so I don't understand it.",
      "I'm not angry, I've just got no car, and people waiting, and…",
    ] },
  ],
  'comeback.still_there': [
    { mood: 'cross', say: [
      'I got as far as the rank and there it was again. #rank',
      "It does it exactly like before, so whatever you did, it wasn't that.",
      'Windows up, radio on, two people arguing behind me, and I still hear it. #joke #passenger',
    ] },
  ],
  'comeback.wants': [
    { if: { want: 'money' }, mood: 'quiet', say: [
      "I'd like my money back, in my hand. | I won't bargain. #best",
      'I want my money back. | In this hand. The one I paid you with.',
      'Give me back what I paid you. | Here. In my hand.',
    ] },
    { if: { want: 'fix' }, mood: 'cross', say: [
      "Just make it go again, I've got to work today.",
      "Do it again, properly, and I'll wait here till it's done.",
      "There's a man at the station who thinks I'm coming, so please. #passenger",
    ] },
    { if: { want: ['sorry', 'heart'] }, mood: 'quiet', say: [
      "Say something. | I've been talking all the way here.",
      "I don't know what I want from you.",
      'I just want to hear it from you.',
    ] },
  ],

  'amends.accepts': [
    { if: { how: 'money' }, say: [
      "All of it? | Here, that one's for your tea. #best",
      "I've counted it twice, it's all there, thank you.",
      "Good, now give me a week, and I'll be rude to you again. #joke",
    ] },
    { if: { how: 'fix' }, say: [
      "Good, it's quiet, so we'll say no more about it.",
      "That's how it should've been on the first day, but thank you.",
      "I'll have to tell them how it ended now, and they won't believe me. #rank",
    ] },
    { if: { how: 'sorry' }, say: [
      'All right. I heard you.',
      "That can't have been easy. Good.",
      "All right, I won't bring it up again, not at the rank either. #rank",
    ] },
  ],
  'amends.waits': [
    { mood: 'cross', say: [
      "And {part.the}? | You haven't touched {part.it}.",
      'You still owe me {part.a}.',
      "That's not it yet. | What about {part.the}?",
    ] },
  ],
  'amends.not_enough': [
    { mood: 'cross', say: [
      "I can't put sorry in the tank. #joke #best",
      "That's nice of you. | I still want the money.",
      'I know. And the money?',
    ] },
  ],
  'amends.refuses': [
    { if: { how: 'deny' }, mood: 'quiet', say: [
      "So it wasn't you. | All right. I'll know that now.",
      "You're standing there and telling me that.",
      'I paid you for it. | You. Here.',
    ] },
    { if: { how: 'charge' }, mood: 'quiet', say: [
      'You want money from me? | For this?',
      "I've already paid for it once.",
      'Then give me the key.',
    ] },
  ],
  'amends.surprised': [
    { mood: 'warm', say: [
      "Nobody's ever done that, not to me, and I've been to every garage here.",
      "I hadn't noticed, and you come and tell me, so what do I say?",
      "You're telling ME? | … Here. Have a seed. #joke #seeds",
    ] },
  ],

  // To sit down for ten minutes where nobody hoots.
  'tea.takes': [
    { mood: 'sly', say: [
      "Tea, I haven't got time for tea, but put it there, I'll see. #joke #best #tail",
      "Three sugars, and sit down a minute as well, it won't run away.",
      "Go on, then, I've got ten minutes, they can wait at the rank. #rank",
    ] },
  ],
  'watch.stays': [
    { mood: 'cross', say: [
      "I'm staying here, I've got nowhere to be, that's the whole trouble.",
      "I've walked enough, I'll stand here, you just carry on.",
      "You want me to go for a walk, so now I'm curious. #joke",
    ] },
  ],

  // Şeref knows it already, Rıza wants to know what it cost, and to Zeki it has to sound like something.
  'gossip.tells': [
    { if: { story: 'lie', own: true, to: 'seref' }, mood: 'cross', say: ["You knew, didn't you, about Sabri's, so why didn't you say anything?"] },
    { if: { story: 'lie', own: true, to: 'riza' }, mood: 'cross', say: ['{price}, I paid, Rıza, for nothing, what would you have taken?'] },
    { if: { story: 'lie', own: true, to: 'zeki' }, mood: 'cross', say: ["'Good as new', they said, to my face, Zeki, hand on my shoulder."] },
    { if: { story: 'lie', own: true }, mood: 'cross', say: [
      "I believed them at Sabri's, and I told people, that's the worst of it.",
      "They lied to me at Sabri's, I still can't believe it, at Sabri's.",
    ] },
    { if: { story: 'lie', own: false }, mood: 'sly', say: ["{whom} went to Sabri's, and paid, and it was never mended."] },
    { if: { story: 'danger', own: true, to: 'seref' }, mood: 'cross', say: ["You were there with the tea, they saw it, and nobody said a word."] },
    { if: { story: 'danger', own: true, to: 'riza' }, mood: 'cross', say: ["What would you have done, Rıza, even you would have told me, wouldn't you?"] },
    { if: { story: 'danger', own: true, to: 'zeki' }, mood: 'cross', say: ['My daughter at the wheel, Zeki, and they knew, and they waved. #family'] },
    { if: { story: 'danger', own: true }, mood: 'cross', say: ["It was about to give, and they knew, and they wished me good day."] },
    { if: { story: 'danger', own: false }, mood: 'quiet', say: ["At Sabri's they saw it was dangerous, and they let {whom} drive home."] },
    { if: { story: 'insult', own: true, to: 'seref' }, mood: 'sly', say: ["You heard the number, you were standing there, I didn't dream that, did I?"] },
    { if: { story: 'insult', own: true, to: 'riza' }, mood: 'sly', say: ['{price.brisk} they wanted, Rıza, for that I could buy your whole yard.'] },
    { if: { story: 'insult', own: true, to: 'zeki' }, mood: 'sly', say: ["Guess what they wanted at Sabri's, higher, higher, keep going, {price}. #joke #tail"] },
    { if: { story: 'insult', own: true }, mood: 'sly', say: ["I walked out of Sabri's, just like that, I didn't even shut the door."] },
    { if: { story: 'insult', own: false }, mood: 'sly', say: ["You should've heard what they wanted from {whom}, for a noise."] },
    { if: { story: 'dear', own: true, to: 'seref' }, mood: 'cross', say: ["I don't have to tell you what I paid, you've told everybody already."] },
    { if: { story: 'dear', own: true, to: 'riza' }, mood: 'cross', say: ["{price}, Rıza, don't laugh, what would it have been at yours?"] },
    { if: { story: 'dear', own: true, to: 'zeki' }, mood: 'cross', say: ["That's eleven times to the airfield, for one visit to Sabri's, I've counted. #joke #tail"] },
    { if: { story: 'dear', own: true }, mood: 'cross', say: ["Sabri's isn't cheap any more, so ask first, that's all I'm saying."] },
    { if: { story: 'dear', own: false }, mood: 'sly', say: ["{price}, they took from {whom}, so ask first."] },
    { if: { story: 'failed', own: true, to: 'seref' }, say: ["It's back, the same thing, but you'll have seen me standing there."] },
    { if: { story: 'failed', own: true, to: 'riza' }, say: ["It's come back, Rıza, and I haven't even added up the fares I've lost."] },
    { if: { story: 'failed', own: true, to: 'zeki' }, say: ["I can't drive you on Saturday, Zeki, it's come back, the same thing."] },
    { if: { story: 'failed', own: true }, say: ["They're having another look at it at Sabri's, these things happen."] },
    { if: { story: 'failed', own: false }, say: ["{whom} is at Sabri's again, same thing, but that happens to everybody."] },
    { if: { story: 'held', own: true, to: 'seref' }, mood: 'warm', say: ["You can say it's holding, if anybody asks, and they'll ask you, not me."] },
    { if: { story: 'held', own: true, to: 'riza' }, mood: 'warm', say: ["It's still running, Rıza, so you're not getting it this year either. #joke"] },
    { if: { story: 'held', own: true, to: 'zeki' }, mood: 'warm', say: ["Come here, listen, do you hear anything, because that's my car, and it's running."] },
    { if: { story: 'held', own: true }, mood: 'warm', say: ["I've had no trouble since, so if yours makes a noise, go to Sabri's."] },
    { if: { story: 'held', own: false }, mood: 'warm', say: ["{whom} is driving again, and quietly, so they know something there at Sabri's."] },
    { if: { story: 'free', own: true, to: 'seref' }, mood: 'warm', say: ["They didn't take anything, but you know that, you brought the tea."] },
    { if: { story: 'free', own: true, to: 'riza' }, mood: 'warm', say: ['Nothing, Rıza, they took nothing, so how do they live, you tell me.'] },
    { if: { story: 'free', own: true, to: 'zeki' }, mood: 'warm', say: ["I had my wallet out, like this, and they shook their head, like that."] },
    { if: { story: 'free', own: true }, mood: 'warm', say: ["They looked at it, at Sabri's, and didn't take a thing, so go there."] },
    { if: { story: 'free', own: false }, mood: 'warm', say: ["'No charge,' they said to {whom}, so either they're honest or they're new. #joke"] },
    { if: { story: 'amends', own: true, to: 'seref' }, mood: 'warm', say: ["They put it right, at Sabri's, so you can stop telling the other story."] },
    { if: { story: 'amends', own: true, to: 'riza' }, mood: 'warm', say: ["I'm not out of pocket, Rıza, they put it right, I've counted it twice."] },
    { if: { story: 'amends', own: true, to: 'zeki' }, mood: 'warm', say: ['They stood in front of me, Zeki, and said it, I nearly sat down.'] },
    { if: { story: 'amends', own: true }, mood: 'warm', say: ['I was cross, you heard me, so now hear this, they put it right.'] },
    { if: { story: 'amends', own: false }, mood: 'warm', say: ['They put it right for {whom}, and nobody even had to shout.'] },
    { mood: 'sly', say: [
      "Sit down, I've got something to tell you about the new one at Sabri's.",
      "Have you heard about Sabri's garage, since the new one took it over?",
      "Don't go yet, there's something about Sabri's garage you ought to know.",
    ] },
  ],
  'street.gift': [
    { mood: 'warm', say: [
      "Here, seeds, I had a spare bag, they're only getting old in the car. #seeds",
      'I was passing the seed man, so I thought, here, take them. #seeds',
      'Take these, sunflower, the good ones, and don\'t tell the others. #seeds',
    ] },
  ],
};
