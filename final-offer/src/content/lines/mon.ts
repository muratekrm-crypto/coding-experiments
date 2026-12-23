import type { Lines } from '../types.ts'

/** Monday's ten customers and Madam Carat. Occasions are explained in `docs/writing.md`. */
export const lines: Lines = {
  'cust:looker': {
    enter: [
      '“Oh, I’m just looking.” She has been just looking for nine years.',
      'She comes in backwards, to make it clear that she is leaving.',
    ],
    'again.dear': ['“I was just looking last time, too. It was very expensive looking.”'],
    'again.cheap': ['“I told my sister what I paid. She is also just looking.”'],
    'again.left': ['“I’ve never been here before.” She greets the lamps by name.'],
    'again.family': ['“I’m just looking for my stool.”'],
    back: [
      'She looks at the next shop. Hard.',
      'She examines the door handle. “Is THIS for sale?”',
      '“I’m only here for the shade.”',
      '“I’ll just look at it from over there.”',
      '“I might come back later.” (She will not.)',
    ],
    home: [
      '“Well. Since I’m here.”',
      '“I’m only looking closer.” Her nose is touching it.',
      '“I was just looking at the door. Nice door.”',
    ],
    low: [
      'She looks at the number, then quickly at something innocent.',
      '“I didn’t ask. I was just looking in that direction.”',
    ],
    high: [
      '“For THAT?” She does not put it down.',
      '“I’m just looking at the number. It’s a lot of number.”',
      '“I’m not buying it. Who else is not buying it?”',
    ],
    absurd: [
      'She sits down on the floor. “I’m just sitting.”',
      '“I’m just… breathing.”',
      '“I’m just looking,” she says, with both eyes shut.',
    ],
    door: [
      '“Lovely shop. Goodbye.” She looks at the handle. She just looks.',
      '“I’m looking at the street now,” she says, very loudly.',
    ],
    shake: [
      '“I’m just looking at your hand.” She is holding it.',
      '“This isn’t buying. This is just… holding on.”',
    ],
    gone: [
      'Through the window, you can see her still looking.',
      '“I’ll think about it.” She will think about it for nine years.',
    ],
    sold: [
      '“I wasn’t even going to buy anything,” she tells the parcel, outside.',
      '“It’s not for me. It’s for somebody who buys things.”',
      'She looks into her purse. There is nothing to see. She looks.',
    ],
    soft: ['“I keep ending up here. I should look into that.”'],
    stool: [
      '“You’re not leaving. You’re just looking at the door.”',
      'She blocks the doorway. “Oh, I’m only standing here.”',
      '“That’s what I said. Nine years ago.”',
      '“Leaving takes practice. I’ve never managed it.”',
      '“You haven’t looked at the ceiling yet.”',
      '“I’ve looked outside. It’s nothing special.”',
    ],
  },

  'cust:phone': {
    enter: [
      '“Say hello to my wife.” You say hello to the telephone. It sighs.',
      '“I’m in the bazaar. The BAZAAR. No. No. Not yet, dear.”',
    ],
    'again.dear': ['“She still talks about it.” The phone is still talking about it.'],
    'again.cheap': ['“She told her whole family. Now her mother wants one.”'],
    'again.left': ['“No, dear. A different shop. A completely different shop.”'],
    'again.family': ['“She says hello, sit up straight, and have you eaten?”'],
    back: [
      '“Yes, dear. Leaving, dear.”',
      'He is being pulled backwards. By the cord.',
      '“She says we have one already. She hasn’t asked what it is.”',
      '“She can hear the price from there.”',
    ],
    home: [
      '“She says get it, but look sad.”',
      '“She wants to talk to you.” You both pretend the line is bad.',
      '“She says hello. It wasn’t a nice hello.”',
    ],
    low: [
      '“He said a number, dear. No, a small one. So far.”',
      'He covers the phone. He uncovers it. He covers it again.',
    ],
    high: [
      '“She’s gone quiet.” You both step away from the phone.',
      '“It’s a long number, dear. Get a pen. Get another pen.”',
      'He holds the phone against the price, so that she can hear it.',
    ],
    absurd: [
      'There is a scream from the phone. Then a thump. Then the neighbour.',
      '“She says for this money it should make coffee and compliment her.”',
      '“She says I can live here now.”',
      '“She’s on her way.” He looks for somewhere to hide you both.',
    ],
    'habit.back': [
      '“COME HOME!” says the phone. His feet are already going.',
      '“She says come home. She says bring bread.”',
      '“She says the soup is getting cold. She says so is she.”',
    ],
    'habit.closer': [
      '“BUY IT!” says the phone. “Buy it,” he explains.',
      '“She says yes! Quick, before she asks what it is.”',
      '“She said fine. It was the dangerous fine.”',
    ],
    door: [
      '“She’s counting. She’s at two.”',
      '“I’m at the door, dear. No, not our door.”',
    ],
    shake: [
      'He shakes with his left. His right is with his wife.',
      '“We’re shaking hands, dear. No, not yet. Still shaking.”',
    ],
    gone: [
      '“Coming home, dear.” You hear her say “Good.”',
      'He leaves. The cord goes on leaving for a long time.',
    ],
    sold: [
      '“I got it for half!” he lies, beautifully, into the phone.',
      '“I bought it, dear. Surprise. No, the other kind.”',
      'He pays, and practises his sad face in the window.',
    ],
    soft: ['“She heard the door. She says you may have me back.”'],
    stool: [
      '“It’s for you.” He hands the leaving customer the phone.',
      'He holds up the phone. “BUY IT!” says the phone.',
      '“My wife says you’ll regret it. She’ll see to it.”',
      '“She wants to know who’s leaving. I’d stay.”',
      '“She says go, then. I know that voice. Buy it.”',
      'The telephone clears its throat. The customer stands up straight.',
    ],
  },

  'cust:half': {
    enter: [
      '“Half.” You have not said a price yet. “Half of whatever it is.”',
      '“Good mor,” he says. That is all you get.',
    ],
    'again.dear': ['“I’ve paid off half. Then half of the rest. Then half…”'],
    'again.cheap': ['“I told half the town about you.”'],
    'again.left': ['“Have we met?” He remembers half of it.'],
    'again.family': ['He sits down on half of the stool. The other half is yours.'],
    back: [
      '“I’m halfway to being offended.”',
      '“Goodb,” he says.',
      '“I read about this in a book. Half a book.”',
      'He leaves with one leg. The other one is still haggling.',
    ],
    home: [
      '“I’ll come halfway. Fine. All the way.”',
      '“I’m only half here.” It is the half with the purse.',
      '“One of my halves likes you.”',
    ],
    low: [
      'He covers half of the number with his thumb. “There.”',
      '“I see your number and I cut it like a baklava.”',
      '“That’s a nice number. Which half do we keep?”',
    ],
    high: [
      '“Half of that is still a number I’ve never seen.”',
      'He takes out half a pencil.',
      'He halves it on paper, until he runs out of paper.',
    ],
    absurd: [
      '“HALF!” His voice breaks. In half.',
      '“HALF!” The street echoes back: “A quarter.”',
      'He asks for half a chair.',
    ],
    habit: [
      '“Let’s meet in the middle. Then in the middle of that.”',
      'He stops exactly halfway and waits to be admired.',
      'He comes back half of the way. He brought a tape measure.',
    ],
    door: [
      '“One more word. Or half.”',
      '“I’m half gone already.” You can see which half.',
    ],
    shake: [
      'He shakes your hand up, but not down.',
      '“Half a hand. That was the agreement.” There was no agreement.',
    ],
    gone: [
      'He leaves. Only half of him seems angry.',
      'He slams the door halfway.',
    ],
    sold: [
      '“Half price!” he says, twice, and pays both.',
      'He pays the second half with his eyes closed.',
      '“And which half is mine?” All of it. He has to sit down.',
    ],
    soft: ['“You lowered it. Yourself.” He is moved. Both halves.'],
    stool: [
      '“And a half!” he adds, helpfully.',
      '“For me, half off. For them, half on.”',
      '“Don’t forget the other half! There’s always another half!”',
      'He claps with one hand.',
      '“That’s only the first half of the price.”',
      '“No number is whole until there’s a half on it.”',
    ],
  },

  'cust:contra': {
    enter: [
      '“Good morning,” you say. “Is it?” he says.',
      '“Don’t help me.” You do not help him. “Well? Help me!”',
    ],
    'again.dear': ['“It was far too cheap,” he says. He is still paying.'],
    'again.cheap': ['“I told everyone not to come here. They’re outside.”'],
    'again.left': ['“I was never here. And I liked it.”'],
    'again.family': ['“That’s not my stool,” he says, and sits down on it.'],
    back: [
      '“I’m not leaving.” He is leaving.',
      '“You WANT me to go? Then I’m… wait.”',
      '“This is the front of the shop, actually.”',
      'He walks away facing you, so that it does not count.',
    ],
    home: [
      '“I didn’t come back. The shop moved.”',
      '“I was against this,” he says, arriving.',
      '“I’m only here because you said not to be.”',
    ],
    low: [
      '“No.” You agree with him. “Then yes,” he says, annoyed.',
      '“Too cheap.” He looks upset that he said it.',
      '“I’d pay double,” he says, “if you asked for less.”',
    ],
    high: [
      '“That’s not expensive. YOU’RE expensive.”',
      '“It’s worth more!” He hears himself. “It’s worth less!”',
      '“I disagree with this number, and also with numbers.”',
    ],
    absurd: [
      '“I refuse to faint.” He faints. “I’m not fainting,” says the floor.',
      '“FINALLY, A REASONABLE PRICE!” he screams.',
      '“NO. Yes. NO.”',
    ],
    habit: [
      '“I agree with you.” Everybody is frightened. “Not any more.”',
      '“I’ve changed my mind.” It sounds like furniture being moved.',
      '“Forwards is backwards now. It always was.”',
    ],
    door: [
      '“Tell me to go.” You say nothing. “You can’t make me!”',
      '“I’m not at the door. The door is at me.”',
    ],
    shake: [
      'He shakes your hand, and his head.',
      '“I’m not shaking your hand. You’re shaking mine.”',
    ],
    gone: [
      '“I’m staying!” he shouts, from very far away.',
      '“You’ll never see me again!” He waves. “See you tomorrow!”',
    ],
    sold: [
      '“I didn’t buy this,” he says, carrying it.',
      '“Don’t thank me.” You thank him. “You’re not welcome.”',
      '“Worst shop on the street. I’ll be back.”',
    ],
    soft: ['“You pushed, and I came closer. Finally, somebody understands me.”'],
    stool: [
      '“I disagree with the carpet. That was farther.”',
      '“No, no. They were MUCH farther away.”',
      '“That wasn’t a step. That was a journey. Don’t argue.”',
      '“They came from the other end of town. Go on, contradict me.”',
      '“That’s not how far that is.”',
      'He measures the carpet again, out of spite.',
    ],
  },

  'cust:napper': {
    enter: [
      '“Just a quick look,” he says, asleep before “look”.',
      'He walks in and says goodnight to everybody.',
    ],
    'again.dear': ['“I dreamt I paid a fortune in here.” You say nothing.'],
    'again.cheap': ['“I told everybody. In my sleep. They took notes.”'],
    'again.left': ['“I had a nightmare about a shop.” He looks around. “Nicer lamps.”'],
    'again.family': ['He falls asleep on the way to his stool. He gets there.'],
    back: [
      '“Five more minutes,” he tells the door.',
      'He walks without waking. His slippers know the way.',
      'He turns over in his sleep, standing up.',
      'He sleepwalks towards the door. He says sorry to a chair.',
    ],
    home: [
      '“Mother?” “No.” “Fine.”',
      'He leans on the counter and tucks himself in with your sleeve.',
      '“Is this my bed?” It is the counter. He is not fussy.',
    ],
    low: [
      '“Zzz… expensive… zzz.”',
      'He bids against himself in his sleep.',
    ],
    high: [
      'He turns the pillow over, to the cheaper side.',
      'He frowns in his sleep. It is a frown with a number in it.',
      '“Not the geese,” he mutters.',
    ],
    absurd: [
      'He wakes up, hears the price, and goes back to sleep on purpose.',
      'He snores in. He does not snore out.',
      'He is having the most expensive dream of his life.',
    ],
    habit: [
      '“WHAT TIME IS IT?” he asks, already four metres away.',
      'He wakes with a jump. The jump had plans of its own.',
      '“I’M AWAKE! Who are you? Who am I?”',
    ],
    'habit.sleep': [
      'The tip of his nightcap moves. That was his answer.',
      '“Not now,” he mumbles. “I’m haggling.”',
      'It is his turn. He snores through it.',
    ],
    door: [
      '“Last one out, blow out the lamps,” he mumbles.',
      'One more step and he sleeps in the street. He looks comfortable.',
    ],
    shake: [
      'His hand has fallen asleep, too.',
      'He takes your hand and puts his cheek on it.',
    ],
    gone: [
      'He walks out, still asleep, and says goodnight to a donkey.',
      'He is gone. His snore stays a little longer.',
    ],
    sold: [
      'He pays, asleep. He will be very surprised at home.',
      'He tries it out as a pillow. Sold.',
      '“Did I win?” he asks, and does not wait for the answer.',
    ],
    soft: ['“Don’t wake me,” he whispers. “This is a nice one.”'],
    stool: [
      '“Shh. They’re asleep,” he says, asleep.',
      'He yawns. It reaches the customer in four seconds.',
      'He lends them his pillow. He has never done that before.',
      '“Five more minutes,” he says, for both of them.',
      'They snore in two voices. He takes the low one.',
      '“Let them sleep. It’s the best part of shopping.”',
    ],
  },

  'cust:critic': {
    enter: [
      '“I gave your door three stars. It creaked with conviction.”',
      '“I will be reviewing this conversation.”',
    ],
    'again.dear': ['“The price was overwhelming. I’ve come for the sequel.”'],
    'again.cheap': ['“I wrote: a hidden gem, tragically underpriced.”'],
    'again.left': ['“I walked out of the première. I hear it got better.”'],
    'again.family': ['“I can no longer be objective.” He pats his stool.'],
    back: [
      '“Derivative.”',
      '“I have seen this step before.” He takes it.',
      'He writes something down, underlines it, and shows you the underline.',
      '“From back here it has more depth.”',
    ],
    home: [
      '“I was moved. About four metres.”',
      '“A promising second act.”',
      '“Hm. It has warmth.”',
    ],
    low: [
      '“A small number, bravely spoken.”',
      '“One star. It has few digits and no villain.”',
    ],
    high: [
      '“Now THIS has ambition.”',
      '“The number is too long, but it is about something.”',
      '“A star for every digit. I’ll need more stars.”',
    ],
    absurd: [
      '“There are not enough stars.” He looks up, to check.',
      'He applauds. Slowly. With tears.',
      'He lowers his glass. “I’ve wasted my life,” he whispers. “Go on.”',
    ],
    'habit.back': [
      '“You did this one already. It was better then.”',
      '“Two stars. It is the same star twice.”',
      '“I could hum along by now.”',
    ],
    'habit.closer': [
      '“I did not see that coming.” He writes that he did.',
      '“A twist! I must sit nearer the front.”',
      '“Go on,” he says, without looking up. That is four stars.',
    ],
    door: [
      'He puts the cap back on his pen.',
      '“I never leave before the end. This may be the end.”',
    ],
    shake: [
      '“The handshake drags a little in the middle.”',
      '“Let go slowly,” he says. “I’m still describing it.”',
    ],
    gone: [
      '“Two stars. The tea was hot.”',
      '“I walked out,” he writes, walking out.',
    ],
    sold: [
      '“A triumph,” he says, and pays, and hates himself.',
      '“Five stars.” He asks you not to tell anybody.',
      '“I need it for my research,” he says, hugging it.',
    ],
    soft: ['“A beginning, a middle AND an end? In this bazaar?”'],
    stool: [
      '“I discovered this shop,” he tells everybody.',
      'He holds up a star. He cut it out himself.',
      '“That is what I call range.”',
      '“Finally, somebody who reads my reviews.”',
      '“No notes.” He writes that down.',
      '“I laughed. I will deny it.”',
    ],
  },

  'cust:gambler': {
    enter: [
      '“Two to one you say good morning.” You say good morning.',
      '“I bet I leave with nothing.” You shake hands on it. “Oh no.”',
    ],
    'again.dear': ['“Ten to one I’d never come back here.” He pays himself.'],
    'again.cheap': ['“I told everyone you’re a sure thing.”'],
    'again.left': ['“I’ve never been here before. Want to bet?”'],
    'again.family': ['“I bet you kept my stool.” He wins. He has to sit down.'],
    back: [
      'He backs away, counting his steps. He has money on seven.',
      '“I bet you won’t call me back.”',
      '“Five to one I reach the door.”',
      'He tosses a coin. The coin would like to leave.',
    ],
    home: [
      '“I lost,” he says happily.',
      '“Best of three?”',
      '“I had my money on you,” he says, coming back.',
    ],
    low: [
      '“Is that the price or the odds?”',
      '“Such a small number. That’s how they get you.”',
    ],
    high: [
      '“Raise.” “You’re the buyer.” “RAISE.”',
      'He bets the price will go up. It goes up. He cheers.',
      'He blows on your price, for luck.',
    ],
    absurd: [
      'He has bet his hat, his house, and his other hat.',
      '“This is the best day of my life,” he says, ruined.',
      '“Nobody breathe. I’m on a streak.” He is losing.',
    ],
    habit: [
      '“Don’t tell me what it is!” He turns it over. “HA!”',
      '“Whatever it is, I called it.”',
      'He turns over your next trick. He has money on everything.',
    ],
    door: [
      'He stands in the doorway and takes bets on himself.',
      '“I’ll give you one more throw.”',
    ],
    shake: [
      '“I never let go while I’m winning. Or losing.”',
      '“Again! It’s due!” You do not ask what is due.',
    ],
    gone: [
      '“I bet I regret this.” He wins.',
      'He bets he will not look back. He loses.',
    ],
    sold: [
      '“I bet nobody ever paid more for this.” He wins.',
      '“Let’s play for the bag.” The bag is free. He loses it.',
      'He pays with his winnings, and then with his hat.',
    ],
    soft: ['“You held on. Twice. Where have you been all my life?”'],
    stool: [
      'He bets on the handshake. He bets on both hands.',
      '“Don’t stop now! I’ve got this stool riding on it!”',
      '“Go on! What’s the worst that can happen? I’ve had it.”',
      '“Double or nothing!” Nobody asked him.',
      'He can’t look. He looks. He has money on looking.',
      '“Ha! I was wrong again! Go on!”',
    ],
  },

  'cust:auntie': {
    enter: [
      '“I’m not buying, my lamb. I’m only touching.”',
      '“Lovely shop,” she says, and holds a pocket against it.',
    ],
    'again.dear': ['“You emptied my pockets last time, my lamb. I’ve brought more pockets.”'],
    'again.cheap': ['“I told all my friends about you. We have many pockets.”'],
    'again.left': ['“I’ve never been here, my lamb.” She is wearing your doorbell.'],
    'again.family': ['“I brought you a present, my lamb.” You had been looking for it.'],
    back: [
      'She clinks when she walks. She did not clink before.',
      '“I left something on the stove.” She left something in her pocket.',
      '“I’ll come back when you’ve restocked, my lamb.”',
      '“Is this the door? How heavy is it?”',
    ],
    home: [
      '“I only came back for the lid.”',
      'She pats your cheek. Your ring is gone.',
      '“A sweet, my lamb?” It is from your jar. So is the jar.',
    ],
    empty: [
      'Your pen, two spoons, a doorknob, a pigeon. “How did THAT get there?”',
      '“It must have fallen in, my lamb.” So did the shelf.',
      '“I was only keeping your words warm, my lamb.”',
      'She empties her pockets. You did not know you owned this much.',
    ],
    low: [
      '“I have that in my other pocket for less.”',
      '“In my day this was a goat.”',
    ],
    high: [
      '“My lamb. My poor, crazy lamb.”',
      '“For that money I’d expect pockets.”',
      'She laughs until something falls out of her sleeve. It is your sign.',
    ],
    absurd: [
      'She faints. It sounds like a kitchen.',
      'She puts something back. That has never happened before.',
      '“For this money I’d want the drawer, too. I have the drawer.”',
    ],
    habit: [
      '“Were you going to say that, my lamb?” It is in her pocket.',
      'You open your mouth. The words are in her shawl.',
      '“What’s that behind you, my lamb?” You look. You always look.',
    ],
    'habit.back': [
      '“Ooh, this one’s hot.” She takes it outside to cool.',
      '“Is that the price, my lamb? Then I’ll keep it over there.”',
      'She reads what she took, and has to sit down farther away.',
    ],
    'habit.closer': [
      '“This one says come in. How nice of me.”',
      'She pulls out your invitation and accepts it.',
      '“It’s still warm,” she says, and follows her pocket to the counter.',
    ],
    door: [
      'She reaches for the door handle. She keeps it.',
      '“I’d better go, my lamb, before you count.”',
    ],
    shake: [
      'You are holding one of her hands. Where is the other one?',
      'She shakes your hand. Your sleeve is missing a button.',
    ],
    gone: [
      'She leaves. Check your shoes.',
      '“Goodbye, my lamb.” The doorbell leaves with her, ringing.',
    ],
    sold: [
      'She pays with your own coins. They are still warm.',
      '“Wrap it, my lamb.” It is already in her pocket.',
      'She pays. The coins come out with a button, a key and a snail.',
    ],
    soft: ['“Three, and you never said a word. You were brought up well.”'],
    stool: [
      '“Not that one, my lamb? In here. It’s nice and warm.”',
      'She pats her pocket. Something in it says a price.',
      '“Never throw words away, my lamb. Give them to Auntie.”',
      '“Don’t swallow that, my lamb. You don’t know where it’s been.”',
      'Her pocket says thank you. It has your voice.',
      '“There’s still room beside the doorbell.”',
    ],
  },

  // His coin is the price, so he never gets past `low` and never paid a fortune.
  'cust:kid': {
    enter: [
      '“I have a coin.” He shows you. It is a coin.',
      '“One coin,” he says. “Who do I talk to?”',
    ],
    'again.cheap': ['“I’ve been saving.” He holds up one coin.'],
    'again.left': ['“I’m a different customer. This is a different coin.”'],
    'again.family': ['“This is my new coin. It wanted to meet you.”'],
    back: [
      '“I need to talk to my coin.”',
      '“There are other shops for a man with a coin.”',
      '“I’m a serious buyer. I can be serious somewhere else.”',
      'He carries the coin away, high up, so that it can see.',
    ],
    home: [
      'He stands on tiptoe until the counter has eyes.',
      '“We’re back.” He means the coin.',
      'He puts the coin on the counter. He does not let go of it.',
    ],
    low: [
      '“My offer is one. My last offer is also one.”',
      '“How much is that in one coin?”',
      '“Can I pay it all at once?”',
      'He looks at both sides of the coin. It is still one.',
      'You say it costs more than one. “It’s a big one,” he says.',
      '“I’ll give you one now.” He does not say what comes later.',
      'He writes your number down. He wants to be that old one day.',
      '“I also have a button.”',
    ],
    door: [
      '“This is your last chance at this coin.”',
      'He turns the coin in the sun, so that you see what you lose.',
    ],
    shake: [
      '“Careful. The coin is in that one.”',
      'He shakes hands the way he has seen his uncle do it.',
    ],
    gone: [
      'He leaves. The coin looks back.',
      '“We’ll be at the sweet shop,” he says.',
    ],
    sold: [
      'He lets go of the coin, one finger at a time.',
      '“Keep the change.” There is no change.',
      '“It was my first one,” he says. “Look after it.”',
    ],
    soft: ['“I’m a customer now. Do customers get a chair?”'],
    stool: [
      '“Business is good,” he says. His feet do not touch the floor.',
      'He shakes the customer’s hand, too. He works here.',
      '“That’s how I started. With one coin.”',
      '“We did it,” he tells the coin.',
      'He helps you count the money. “One,” he says. “Done.”',
      '“Same time tomorrow?” he asks the customer.',
    ],
  },

  'cust:shy': {
    enter: [
      'A palm tree comes in. It says sorry.',
      '“Please talk to the plant,” whispers somebody.',
    ],
    'again.dear': ['“The plant is still paying it off,” whispers somebody.'],
    'again.cheap': ['“The plant told everyone. I only nodded.”'],
    'again.left': ['A different plant comes in. It has the same shoes.'],
    'again.family': ['The palm finds its stool and waves one leaf at you.'],
    back: [
      '“You looked,” whispers the palm.',
      'The plant goes first. The shoes catch up.',
      'You hear an apology. It is farther away than the last one.',
      'There is a curtain. There is now a palm behind the curtain.',
    ],
    home: [
      'Two eyes, between two leaves. Then one, to be safe.',
      '“Hello,” says the plant, nearly out loud.',
      'A finger comes out and touches it. The finger goes back in.',
    ],
    low: [
      '“That’s fine,” whispers the plant. “Please don’t say it again.”',
      'A leaf points at the number and is pulled back in.',
    ],
    high: [
      '“Could you say it to the wall? I’ll listen.”',
      'The palm turns around until you see it from behind.',
      '“You said it so loudly,” whispers the plant. “People have ears.”',
    ],
    absurd: [
      'The plant faints. Behind it, there is a smaller plant.',
      'A very small scream. “That was the pot,” whispers somebody.',
      'The palm drops a leaf. “Now you can see me!” gasps somebody.',
    ],
    door: [
      'A palm stands in the doorway and hopes to be decoration.',
      '“Are you open? I could come when you’re closed.”',
    ],
    shake: [
      '“Is it over? It’s nice. Is it over?”',
      'You shake a leaf. After a while, it turns out to be fingers.',
    ],
    gone: [
      'The palm runs down the street and joins a row of palms.',
      '“It wasn’t you,” whispers the plant. “It was everybody.”',
    ],
    sold: [
      'The money comes out of the flowerpot. There is some soil in it.',
      '“Don’t wrap it. Wrap me.”',
      '“The plant wanted it,” whispers somebody, very happy.',
    ],
    soft: ['“You didn’t send me all the way back. The plant noticed.”'],
    stool: [
      '“You can stand behind me, if you like,” whispers the plant.',
      '“I kept the door open. Nobody has to look at anybody.”',
      '“I came in once, too,” whispers the plant. “Nothing happened.”',
      '“Come in a bit. It’s worse in the doorway.”',
      '“Nobody’s looking,” whispers the plant. Everybody is looking.',
      '“They don’t bite,” whispers the plant. “I checked.”',
    ],
  },

  'cust:carat': {
    enter: [
      'She looks at you through the loupe. “Chipped.”',
      'She weighs your good morning. It is a little light.',
    ],
    'again.dear': ['“I have since appraised my own judgement. It was glass.”'],
    'again.cheap': ['“I told everyone what it’s worth. Then I told them what I paid.”'],
    'again.left': ['“We’ve never met. I’d have noticed the flaws.”'],
    'again.family': ['“This stool? Worthless.” She lets nobody else touch it.'],
    back: [
      'She holds your last word up to the light. “Glass.”',
      '“From here the flaws are smaller. So is everything else.”',
      '“My opinion is leaving. I go where it goes.”',
      '“Nice door. The only original piece in here.”',
    ],
    home: [
      '“I may have used the wrong end of the loupe.”',
      '“Hm. There’s something in it after all.”',
      'She polishes the loupe and looks again. She never looks again.',
    ],
    low: [
      'She puts the price on her scales. Nothing moves.',
      '“I could tell you what it’s worth. You’d need a chair.”',
    ],
    high: [
      '“Somewhere in this number there is a real one.”',
      'She turns the price over and looks for the maker’s mark.',
      '“It sparkles. That worries me.”',
    ],
    absurd: [
      'The loupe falls out. The eye stays that size.',
      '“It’s worth it,” she says, and covers her own mouth.',
      'Her scales ask to be excused.',
    ],
    habit: [
      '“Above this, it is only enthusiasm.”',
      '“That is the most anybody should feel about it.”',
      '“It ends here.” She scratches the number into your counter.',
    ],
    door: [
      'She folds up the loupe. Click.',
      '“One more look. I usually charge for looks.”',
    ],
    shake: [
      'She counts your fingers and values them separately.',
      '“Good grip. A little restored.”',
    ],
    gone: [
      '“Glass,” she says, about the whole street.',
      'She writes your value on a card. You do not turn it over.',
    ],
    sold: [
      '“I overpaid,” she says, with enormous respect.',
      '“It’s worth exactly what I paid. That has never happened.”',
      'She weighs her empty purse. “Lighter. But better cut.”',
    ],
    soft: ['“You touched my ceiling. Twice. People usually admire it from below.”'],
    stool: [
      '“Wait.” She puts in the loupe. “It’s real.”',
      '“For once, the number is not exaggerating.”',
      'She nods. In her trade, that is fireworks.',
      '“I’ve undervalued you.” It hurts her.',
      '“Set it in gold. The number, not the goods.”',
      '“No flaws. I’ve looked for one.”',
    ],
  },
}
