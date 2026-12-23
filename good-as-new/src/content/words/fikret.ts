/**
 * Fikret, taxi. He talks the way he drives: off the rank before the door is shut, one thing hung on
 * the next with "and" and "so", and he gets out in the middle if something better comes. When he is
 * hurt he uses five words. That difference is how you hear it, so keep the two apart.
 */
import type { Stock } from './types.ts';

export const fikret: Stock = {
  'arrive.first': [
    "Quick, because there's somebody in the back who thinks we're going to the station. #joke #passenger",
    "So you're the one who took over, good, I've got twenty minutes, so listen.",
    "I'd have come yesterday, but a fare came, and you know how that is.",
  ],
  'arrive.again': [
    { if: { well: true }, mood: 'warm', say: [
      "{days} and not a sound, I've been telling people, so naturally today…",
      "I told eleven passengers about you, and nine of them were awake. #joke #passenger",
      "It's me, the last thing is fine, it's very good, this is something else.",
    ] },
    { if: { visits: { min: 3 }, well: true }, mood: 'warm', say: [
      "I'm here so often, people get in at your door and say airfield. #joke #passenger",
      "Me again, and don't get up, I know where everything is by now.",
    ] },
    { if: { well: false }, mood: 'cross', say: [
      "The other one's at lunch, him with the printer, so here I am. #joke",
      "I said I wouldn't come back, and then the thing started, so I came.",
      "I'm not talking about last time, I've talked about it enough, ask anybody. #joke",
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
      "Keep it overnight, I'll walk home, I haven't seen my own street since spring. #joke",
      "Here's the key, the lighter sticks, and leave the radio where it is.",
      "Take it till morning, my brother's got a car, so I'll manage. #family",
    ] },
  ],

  'telling.noise': [
    { if: { back: true, when: ['cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain'] }, mood: 'quiet', say: [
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
      'As soon as I pull out to pass somebody, and I pass everybody. | {noise} #joke',
    ] },
    { if: { when: 'cold' }, say: ["{noise} | First fare of the morning, and after that it's gone, and nobody believes me."] },
    { if: { when: 'warm' }, say: ["{noise} | When it's warm, so from about half past seven until I go to bed."] },
    { if: { when: 'start' }, say: ['{noise} | Every time I turn the key, and I turn it forty times a day. #joke'] },
    { if: { when: 'lights' }, say: ["When I put the lights on, so this week I've knocked off early. | {noise} #joke"] },
    { if: { when: 'hill' }, say: ["Uphill, from the bridge to the school, and downhill it's like nothing ever happened. | {noise}"] },
    { if: { when: 'road' }, say: ['{noise} | On the airfield road, with three people in the back pretending not to hear. #joke #passenger'] },
    { if: { when: 'standing' }, say: ["{noise} | When I'm standing still, at the rank, so of course everybody's got an opinion. #joke #rank"] },
    { if: { when: 'rain' }, say: ["When it rains, and that's when I've got the most to do, naturally. | {noise}"] },
    { if: { when: 'always' }, say: [
      '{noise} | All day, from seven to seven, and at night I hear it in bed. #joke',
      "{noise} | The whole time, I don't even notice any more, the passengers tell me. #passenger",
    ] },
    { if: { when: ['cold', 'warm', 'start', 'lights', 'revs', 'always', 'hill', 'road', 'standing', 'rain'] }, say: [
      '{noise} | {when}, and then people start asking me things. #joke #passenger',
      "{when}, I'll do it once, so listen properly. | {noise}",
      '{noise} | {when}, like that, only louder, and longer, and…',
    ] },
    { if: { when: ['sometimes', null] }, say: [
      "{noise} | I couldn't tell you when, it comes, it goes, I've stopped keeping track.",
      "Always with somebody in the car, never when I'm alone, so who'll believe me? | {noise} #joke #passenger",
      "{noise} | Now and then, but don't ask me to make it do it, because…",
    ] },
  ],
  'telling.start': [
    { if: { back: true }, mood: 'quiet', say: [
      'I turn the key and {key}. | In front of everybody.',
      "It's the key again. | I turn it and {key}.",
      'I turn the key and {key}. | Try it yourself.',
    ] },
    { if: { key: 'clicks' }, say: [
      "I turn the key and it clicks, and the passenger gets out again. #passenger",
      'It clicks, {times} so far, and then the next time it goes, so.',
      "Click, nothing, click, and at the rank they've started taking bets on it. #joke #rank",
    ] },
    { if: { key: 'nothing' }, say: [
      "I turn the key and nothing, as if I'd got into the wrong car. #joke",
      "{times} I've turned the key and nothing came, so somebody had to push.",
      "I've had passengers push. PASSENGERS. One of them was a judge. #joke #passenger",
    ] },
    { if: { key: 'slow' }, say: [
      "It turns, but slowly, you can hear it, and I've been parking on slopes.",
      "It barely turns, {times} it didn't make it, and then I'm standing there.",
      "Rrr, rrr, and the man in the back says he'll take the bus. #joke #passenger",
    ] },
    { if: { key: 'long' }, say: [
      "Oh, it starts, but by then I've heard all about somebody's operation. #joke #passenger",
      "It cranks and cranks, and then it goes, and then it's fine all day.",
      'I turn the key, and wait, and wave to the others, and wait. #joke #rank',
    ] },
  ],
  'telling.steam': [
    { if: { back: true }, mood: 'quiet', say: [
      'It boiled, {where}. | I switched the meter off.',
      'Steam, {where}. | The passenger had to walk. #passenger',
      'It boiled, {where}. | I just stood there.',
    ] },
    'It boiled, {where}, and everything was white.',
    "Steam, {where}, and what do you do? | I opened the bonnet, which I won't do again. #joke",
    'It boiled, {where}. | So we stood there, the passenger and me, and talked about his knees, mostly. #joke #passenger',
  ],
  'telling.thirst': [
    "I fill it up at the rank, and the florist says it's her water. #joke #rank",
    "{times} I've filled it up, and where it goes, don't ask me.",
    "It wants water every couple of stops, I've got a canister in the back.",
  ],
  'telling.smell': [
    "It smells of {smell}, {when}. | I've hung up three air fresheners, so now it smells of that and pine. #joke",
    '{smell}, {when}. | A lady got in, sniffed, and got out again on the other side. #joke #passenger',
    '{smell}, {when}, and stronger with the windows shut.',
  ],
  'telling.limp': [
    { if: { back: true }, mood: 'quiet', say: [
      'It has no pull, {when}. | I let them all go past.',
      'It shakes, {when}. | I came here in second.',
      'It shakes, {when}. | Nobody said a word in the back. #passenger',
    ] },
    'It shakes, {when}. | I had a dentist in the back, and he gave me his card. #joke #passenger',
    "It doesn't pull, {when}, everybody goes past me.",
    "It jumps about, {when}. | Everything that was on the dashboard is on the floor now, my papers, everything.",
  ],
  'telling.lamp': [
    "There's a red lamp, {when}. | I put a sticker over it, and now the sticker lights up. #joke",
    "The red lamp, {when}. | It says something about it in the handbook, but I've lent that to somebody.",
    'The red lamp comes on, {when}. | I took it for the evening sun at first, and then it got dark. #joke',
  ],
  'telling.died': [
    { if: { back: true }, mood: 'quiet', say: [
      'It stopped, {where}. | I switched the meter off.',
      'It died, {where}. | People paid and got out. #passenger',
      'It stopped, {where}. | I said it was the petrol.',
    ] },
    "It stopped, {where}. | Four suitcases and a tuba, and I carried the tuba, because he wouldn't. #joke #passenger",
    'It just stopped, {where}, with people behind me hooting.',
    "It died, {where}. | So I'm pushing, and the passenger's steering, and he's never driven in his life. #joke #passenger",
  ],
  'telling.service': [
    "Nothing's wrong with it, it's just time, do whatever it is you do.",
    "There's nothing wrong, it's only the service, so don't go looking for anything.",
    "No complaints, and you've no idea how strange it is to say that. #joke",
  ],
  'telling.also': [
    { if: { back: true }, mood: 'quiet', say: ['And {what}.', "There's {what}, too.", 'And {what}, since you ask.'] },
    { if: { what: 'noise' }, say: ["And it makes a noise, too, but I can't do that one, not here. #joke"] },
    { if: { what: 'lamp' }, say: ["And there's a red lamp, it's been on since, when was it, the market."] },
    { if: { what: 'steam' }, say: ["And it steams, you'll see it, you can't miss it, white, from the front."] },
    { if: { what: 'smell' }, say: ["And it smells, and it's not me, I've had other people sit in there. #joke"] },
    { if: { what: 'limp' }, say: ["And it shakes, so if you see me nodding, that isn't me agreeing. #joke"] },
    { if: { what: 'thirst' }, say: ['And it drinks water, I nearly forgot, I fill it up all the time.'] },
    { if: { what: 'start' }, say: ["And the starting, that's another thing, some mornings it does and some it doesn't."] },
    { if: { what: 'died' }, say: ["And once it just stopped, by the post office, with everybody watching."] },
    'Oh, and {what}, that too, I knew there was something.',
    'And {what}, but one thing at a time.',
    'And {what}, so write that down as well.',
  ],

  'answer.when': [
    { if: { also: 'known' }, say: ['{when}, and {also} too.'] },
    '{when}, or did I say that already?',
    "{when}, ask anybody who's been in the car.",
    "{when}, that's when you hear it best, so…",
  ],
  'answer.since': [
    { if: { days: 1 }, say: ['Since yesterday, I was just coming back from the airfield, and there it was.'] },
    '{days} now, I thought it would go away, they sometimes do.',
    "Since {weekday}, I'd just washed it, that's how I know.",
    { if: { days: { min: 2 } }, say: ["{days}, which for a taxi is, I don't know, a year? #joke"] },
    'It began {ago}, and I turned the radio up, so… #joke',
  ],
  'answer.who': [
    { if: { who: 'you' }, mood: 'cross', say: [
      "You did, {ago}, or have I got such an ordinary face? #joke",
      "You did, {ago}, don't you remember, I was standing right there.",
      'You, and I paid for it, so somebody ought to know what was done.',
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
  'answer.did': [
    { if: { act: 'fluid.pour' }, say: ["I filled it up, you're allowed to do that, everybody does that."] },
    'I had a look at {part.the}, just a look, with a spanner. #joke',
    'I may have tightened something, it was two in the morning, and dark.',
    'I helped a little, it was raining and I had to do something.',
    "I had it open, and then I closed it again, that's all.",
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
      "It smells of me and sunflower seeds, so nothing you'd need to know. #joke #seeds",
      "No, not that I know of, and I'd know, I'm in it all day.",
      "Not that I've noticed, but I always drive with the window down.",
    ] },
    { if: { ask: 'did' }, say: [
      "Me? I drive it and you mend it, that's how we've divided it up. #joke",
      "No, nothing, and I'd tell you, I tell everybody everything. #joke",
      'Nothing, why, was I supposed to do something?',
    ] },
  ],
  'answer.lies': [
    { mood: 'sly', say: [
      "Nobody, and nobody's been {slip}, either. #joke",
      'Not me, what would I want {slip}?',
      '{slip}? Why, who says anybody was there?',
    ] },
  ],

  'claim.believes': [
    { if: { action: 'replace' }, say: ['{part.the}, I thought so, I was going to say that. #joke'] },
    { if: { action: 'adjust' }, say: ["A turn of a screw, so I could've done that, if I'd known where."] },
    { if: { action: 'clean' }, say: ["Dirt, yes, it's a taxi, you should see the back seat on a Saturday. #joke"] },
    { if: { action: 'mend' }, say: [
      'For now is fine, I only need it till the end of the month.',
      "For now, and you say so straight out, I didn't expect that.",
    ] },
    "All right, you've looked, I saw you looking, so let's hear the price.",
    "Fine, if that's what it is, do it, I've got a fare at four.",
    'Good, I was afraid it was something with a long name. #joke',
  ],
  'claim.doubts': [
    { if: { action: 'nothing' }, mood: 'cross', say: [
      'Nothing? Two hundred and twenty kilometres a day I sit next to that nothing. #joke',
      'Come for a drive with me, sit in the back, then tell me that.',
      "There's something, I'm telling you, I'm the one who drives it.",
    ] },
    { mood: 'cross', say: [
      "{part.the}? Nine years I've had this car, so try somebody else.",
      'The last one who told me that has a shop in another town now. #joke',
      "Show me, because I've heard that before, and it was something else that time.",
      "Are you sure, or do you think so, because that's two different prices. #joke",
    ] },
  ],
  'claim.old_part': [
    { mood: 'sly', say: [
      "And I'll have the old one, I've got a box for those at home.",
      'The old one comes with me, so I can see what I paid for.',
      "Put the old one on the front seat, I'll show it to the others. #rank",
    ] },
  ],
  'claim.relieved': [
    { mood: 'warm', say: [
      'Nothing, and you tell me that, you could have sold me anything just now.',
      'Nothing, good, then I can still make the four o\'clock to the airfield.',
      "Come and tell them that at the rank, they've got money on it. #joke #rank",
    ] },
  ],
  'claim.waits': [
    { if: { stays: true }, say: [
      "Then I'll go and sit in somebody else's taxi, in the back. #joke",
      "Keep it, I'll be at Şeref's, and if a fare asks, I'm coming.",
      "Fine, till when, roughly, because I've told my daughter I'd pick her up. #family",
    ] },
    { if: { stays: false }, mood: 'cross', say: [
      "I'll wait with it, I've got nowhere to go without it.",
      "Later is no good to me, I've got the airfield at four, so…",
      "I'm not leaving it here, I've only just met you.",
    ] },
  ],

  'proof.convinces': [
    { if: { what: 'part' }, say: [
      "Give it here, that's going on my dashboard, so people can see it. #joke",
      "All right, that's finished, you can see that, even I can see that.",
    ] },
    { if: { what: 'strip' }, say: ["My heart man has a machine like that, and he doesn't explain it either. #joke"] },
    { if: { what: 'rag' }, say: ["That came out of mine? And I've been driving my daughter about in it. #family"] },
    { if: { what: 'rod' }, say: ['Yes, all right, I can hear it, take it out of my ear now. #joke'] },
    'All right, I believe you, so now tell me what it costs.',
    "Fine, that's clear, I won't say another word about it, except how much? #joke",
    'I see it, yes, so I was right that something was wrong.',
  ],
  'proof.shrugs': [
    { if: { what: 'strip' }, say: ["That's a piece of paper, my nephew does those, and he's four. #joke #family"] },
    { if: { what: 'rag' }, say: ["A dirty rag in a garage, and that's supposed to cost me money. #joke"] },
    { if: { what: 'rod' }, say: ['I sit in it all day, so I know what it sounds like.'] },
    { if: { what: 'part' }, say: ['It looked like that when I bought it, and it drove then, too. #joke'] },
    "I'm looking, but I don't see it, so you'll have to explain.",
    'Very nice, and what has that got to do with my money?',
    "That's nothing, you should see what I've got under the seat. #joke",
  ],
  'proof.backfires': [
    { mood: 'cross', say: [
      "That never came out of my car, that's off a tractor or something. #joke",
      'I know that one, they showed me that one in another town.',
      "You keep that in a box, don't you, for people like me.",
    ] },
  ],

  'shake.insulted': [
    { mood: 'loud', say: [
      '{price}? I could leave it at home and take taxis. #joke',
      'Say that again, slowly, because I want to tell it right at the rank. #joke #rank',
      "{price.brisk}, for this car, the whole car didn't cost that, nearly. #joke",
    ] },
  ],
  'shake.offers': [
    { if: { moved: false }, mood: 'sly', say: [
      "I can wait, I've waited for people who had weddings to get to. #once #joke #passenger",
      "You're not coming down, and I'm not going up, so there we are. #once",
      "Şeref will be here in a minute, and then we'll both be sorry. #once #joke",
      "My arm's all right, how's yours, this is the good one. #once #joke",
      "Take your time, the car isn't going anywhere, that's why I'm here. #once #joke",
      'So, what do you say, because somebody has to say something. #once',
    ] },
    { if: { count: 1 }, mood: 'sly', say: [
      "{theirs}, and I'm only saying that much because Sabri's looking. #once #joke",
      "{theirs}, and don't look so hurt, we've only just met. #once #joke",
      "{theirs}, and quickly, I'm parked across somebody's gate. #once",
      "I've been thinking of {theirs}, all the way from the rank. #once",
      "{theirs}, that's what I paid last time, somewhere, for something. #once #joke",
      "Let's start at {theirs}, then we'll see who's tired first. #once #joke",
    ] },
    { if: { count: { min: 2 } }, mood: 'sly', say: [
      '{theirs}, the tyres are due as well this month, so… #once',
      "{theirs}, which is a morning's work, if nobody wants the airfield. #once",
      "{yours}? I'd drive you to the sea for that. #once #joke",
      '{theirs}, and you can let go whenever you like. #once',
      "{theirs}, and now you come down, that's how it goes. #once",
      "{theirs}, and I'm losing money just standing here. #once",
      '{theirs}, my cousin would do it for that, if he could. #once #joke #family',
      '{theirs}, I had a customs officer once who shook like you. #once #joke #passenger',
      "{theirs}, and I'll send you people from the rank. #once #rank",
      "{theirs}, I said that loudly, so there are witnesses. #once #joke",
      "{theirs}, good grip you've got, by the way. #once",
      '{theirs}, and I still have to eat something today. #once',
      "{theirs}, the whole exhaust didn't cost me more than that. #once",
      '{theirs}, the one with the printer says less, I asked him. #once',
      "{theirs}, that's everything in this pocket. #once #joke",
      "{theirs}, I'm saying it slowly, so that you can enjoy it. #once #joke",
      "{theirs}, it's only {today}, the week isn't over yet. #once",
      'So I say {theirs}, and you say something, and then… #once',
      "{theirs}, I've shaken on worse, with worse people. #once #joke",
      "{theirs}, and I'm still smiling, look. #once #joke",
    ] },
    { mood: 'sly', say: ['{theirs}.', 'All right, {theirs}.', '{theirs}, then.', 'Say {theirs}.', 'Good, {theirs}.'] },
  ],
  'shake.not_yet': [
    { mood: 'sly', say: [
      "Not yet, you have to feel it, there's a moment, and that wasn't it. #joke",
      "Leave the other hand where it is, we're not done here.",
      "I haven't said yes, I was only moving my fingers. #joke",
    ] },
  ],
  'shake.deal': [
    { if: { whose: 'yours' }, mood: 'warm', say: [
      "All right, you win, and I don't say that often, so remember it.",
      'Fine, your number, but I want it noted that I suffered. #joke',
    ] },
    { if: { whose: 'theirs' }, mood: 'sly', say: [
      'That was my number, and you just took it, are you feeling all right? #joke',
      "Good, and I'd have gone higher, but that stays between us. #joke",
    ] },
    { if: { whose: 'middle' }, say: [
      "Şeref, two more minutes and I'd have had it. #joke",
      "All right, because it's Şeref, and because my tea is getting cold.",
    ] },
    { mood: 'warm', say: [
      "Done, so now get on with it, I've got people waiting.",
      "Good, that's settled, now where do I put myself? #joke",
    ] },
  ],
  'shake.leaves': [
    { mood: 'cross', say: [
      "Then I'll go across the street, he's expensive too, but he prints it out. #joke",
      "Leave it, I'll drive it the way it is, I've driven worse.",
      "We're not getting anywhere, and I've missed two fares standing here, so goodbye.",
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
  'hand.takes': [
    { if: { say: 'new' }, say: [
      "I'll tell the whole rank you said that, all eleven of them. #rank",
      "Then I'm off to the airfield, and if it holds, I'll tell everybody.",
      "It wasn't this good when I bought it, and I bought it new, nearly. #joke",
      "Good as new, you hear that, Sabri, as new, after nine years and…",
    ] },
    { if: { say: 'holds' }, say: [
      'Fine, but how long, because I do a thousand kilometres in a week.',
      "You looked at me when you said that, so I'll listen for it.",
      "Till Friday would be good, there's a wedding, forty people and one taxi. #joke #passenger",
      'Not forever, what is, but give me a week, can you?',
    ] },
    { if: { say: 'more' }, say: [
      "Something is always coming, I've had this car nine years, so what is it?",
      "And you tell me that now, while I've still got my wallet out. #joke",
      "Next month, then, because this month there's the tyres, and the school, and…",
    ] },
    { if: { say: 'free' }, mood: 'warm', say: [
      'So what do you want for it, because nobody does that round here.',
      "Now I'll have to say something nice about you, all day, to strangers. #joke #passenger",
      "Nothing? You'll never get a roof on this place that way, but thank you. #joke",
    ] },
  ],
  'hand.senses': [
    { mood: 'quiet', say: [
      'Say that again. Look at me this time.',
      "Hm. | Your ear's gone red.",
      "All right. You've said it. I heard it.",
    ] },
  ],
  'hand.pays': [
    { if: { price: 0 }, mood: 'warm', say: [
      "I had it in my hand already, look, so then the tea's on me.",
      "Then I'll bring you something, I drive past a bakery every morning anyway.",
      "Put your hand down, or I'll pay you just to get rid of it. #joke",
    ] },
    { if: { price: { min: 1 }, siftah: true }, say: [
      'First money of the day? Then pick it up after me, that brings luck.',
      "Your first today, and from me, so if it goes badly, don't come crying. #joke",
    ] },
    { if: { price: { min: 1 } }, say: [
      "Count it, I've been giving change since six, so I'm seeing double. #joke",
      "{price}, mostly coins, people give me coins, what can I do? #passenger",
      "There, and now I'll be driving till ten to get it back.",
      "That's the airfield and back, twice, with suitcases, just so you know. #joke",
    ] },
  ],

  // He has boasted about you. That is what hurts, so he says so, and then he wants to be paid back in the same hand.
  'comeback.patch_sold_as_new': [
    { if: { how: 'towed', weather: 'rain' }, mood: 'sad', say: [
      'I was just telling a passenger how good you are. | She had to walk. In this.',
      'I told the whole rank you were good. | They watched me go past on the hook, in the rain.',
    ] },
    { if: { how: 'towed' }, mood: 'sad', say: [
      'I told the whole rank you were good. | They watched me go past on the hook.',
      'Everybody I drove this week, I told about you. | Everybody.',
    ] },
    { if: { how: 'pushed' }, mood: 'sad', say: ['The others pushed me here, from the rank. | Nobody said anything. They always say something.'] },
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
      'I had four people in there, every trip. | You could have said.',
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
      'I want my money back. | In this hand. The one I paid you with.',
      'Give me back what I paid you. | Here. In my hand.',
      "I'd like my money back, in my hand. | I won't bargain.",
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
      'All of it? | Hm. Buy yourself a tea.',
      "It's all there. Thank you.",
      "Good, now give me a week, and I'll be rude to you again. #joke",
    ] },
    { if: { how: 'fix' }, say: [
      "Good, it's quiet, so we'll say no more about it.",
      "I'll have to tell them how it ended now, and they won't believe me. #joke",
      "That's how it should've been on the first day, but thank you.",
    ] },
    { if: { how: 'sorry' }, say: [
      'All right. I heard you.',
      "That can't have been easy. Good.",
      "Fine, I'll leave you out of it from now on, mostly. #joke",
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
      "I can't put sorry in the tank. #joke",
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
      "You're telling ME? | … Here. Have a seed. #joke #seeds",
      "I hadn't noticed, and you come and tell me, so what do I say?",
      "Nobody's ever done that, not to me, and I've been to every garage here.",
    ] },
  ],

  'tea.takes': [
    { mood: 'sly', say: [
      "Tea, I haven't got time for tea, but put it there, I'll see. #joke",
      "Three sugars, and then sit down as well, you're making me nervous. #joke",
      "Go on, then, I've only had six today, or seven. #joke",
    ] },
  ],
  'watch.stays': [
    { mood: 'cross', say: [
      "I'm staying here, I've got nowhere to be, that's the whole trouble.",
      "I've walked enough, I'll stand here, you just carry on.",
      "You want me to go for a walk, so now I'm curious. #joke",
    ] },
  ],

  // To the tea house, to the scrap yard, to whoever sits in the back.
  'gossip.tells': [
    { if: { story: 'lie', own: true }, mood: 'cross', say: [
      "Good as new, I was told, at Sabri's, and I repeated that to people.",
      "A bit of nothing, that's what was in there, and I paid Sabri's.",
      "I believed somebody at Sabri's, so that's what that costs, now you know.",
    ] },
    { if: { story: 'lie', own: false }, mood: 'sly', say: ["{whom} went to Sabri's, and paid, and it was never mended."] },
    { if: { story: 'danger', own: true }, mood: 'cross', say: [
      "They saw it, at Sabri's, and waved me off, with my daughter driving. #family",
      "It was about to give, they knew, at Sabri's, and wished me good day.",
      "I've stopped telling people where I get it mended, ask me why.",
    ] },
    { if: { story: 'danger', own: false }, mood: 'quiet', say: ["At Sabri's they saw it was dangerous, and they let {whom} drive home."] },
    { if: { story: 'insult', own: true }, mood: 'sly', say: [
      "{price.brisk} they wanted, at Sabri's, and I nearly paid, out of respect. #joke",
      "Guess what they wanted at Sabri's, higher, higher, keep going, {price}. #joke",
      "I walked out of Sabri's, and I'm still driving with it, so that's that.",
    ] },
    { if: { story: 'insult', own: false }, mood: 'sly', say: ["You should've heard what they wanted from {whom}, for a noise."] },
    { if: { story: 'dear', own: true }, mood: 'cross', say: [
      "{price} I paid, and if you tell anybody, you're walking home. #joke",
      "That was the airfield eleven times, for one visit at Sabri's, I've counted. #joke",
      "Sabri's isn't cheap any more, so ask first, that's all I'm saying.",
    ] },
    { if: { story: 'dear', own: false }, mood: 'sly', say: ["{whom} paid {price}, at Sabri's, just so you know."] },
    { if: { story: 'failed', own: true }, say: [
      "I'm back at Sabri's with the same thing, so I'll be late tomorrow.",
      "It's come back, the same thing, so if you need a lift, not today.",
      "They're having another look at it at Sabri's, these things happen, apparently.",
    ] },
    { if: { story: 'failed', own: false }, say: ["{whom} is at Sabri's again, same thing, but that happens to everybody."] },
    { if: { story: 'held', own: true }, mood: 'warm', say: [
      "Do you hear anything? Exactly, and that was the new one, at Sabri's.",
      "I've had no trouble since, so if yours makes a noise, go to Sabri's.",
      'Somebody got in today and asked if the engine was running at all. #joke #passenger',
    ] },
    { if: { story: 'held', own: false }, mood: 'warm', say: ["{whom} is driving again, and quietly, so they know something there at Sabri's."] },
    { if: { story: 'free', own: true }, mood: 'warm', say: [
      "They looked at it, at Sabri's, and didn't take a thing, so go there.",
      "I had my wallet out already, and they said no, at Sabri's.",
      'Nothing wrong with it, they said, and sent me home, and charged me nothing.',
    ] },
    { if: { story: 'free', own: false }, mood: 'warm', say: ["'No charge,' they said to {whom}, so either they're honest or they're new. #joke"] },
    { if: { story: 'amends', own: true }, mood: 'warm', say: [
      "They put it right, without a word, so I've got nothing to tell you. #joke",
      "It's sorted out, with Sabri's, so don't go telling the old story.",
      'I was cross, you heard me, so now hear this, they put it right.',
    ] },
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
      "Take these, and you have to shell them yourself, that's the whole point. #seeds",
    ] },
  ],
};
