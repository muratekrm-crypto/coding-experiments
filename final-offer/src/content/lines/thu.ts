import type { Lines } from '../types.ts'

/** Thursday's four customers. Occasions are explained in `docs/writing.md`. */
export const lines: Lines = {
  'cust:twins': {
    enter: [
      '“Good…” “…morning.” Then they swap, so that it is fair.',
      '“We…” “…would…” “…like…” “…to…” “Sorry. We had this ready.”',
    ],
    'again.dear': ['“It cost us an arm.” “We still have three.”'],
    'again.cheap': ['“We told everybody.” “We told everybody.” “So they’ve heard it twice.”'],
    'again.left': ['“That wasn’t us.” “That was the other two.”'],
    'again.family': ['“One stool, please.” “It’s for the coat.”'],
    back: [
      'The left one is offended. The right one will be in a moment.',
      '“Could we have a word alone?” They close the coat.',
      '“Left foot.” “Whose?”',
      '“That is far too…” “…far too.” “Yes. Far too.”',
      '“We’re leaving.” “I’m coming with you.”',
    ],
    home: [
      '“We’re back.” “So am I.”',
      'Four elbows arrive on your counter, one after the other.',
      '“I was right.” “I was right, too.” They shake hands on it.',
    ],
    low: [
      '“Each?” “Each?”',
      '“We’ll take…” “…our time.”',
    ],
    high: [
      '“Are we…” “…rich?” “I was going to say mad.”',
      '“Divided by two…” “…it’s still us.”',
      'One of them whistles. The other one does the echo.',
    ],
    absurd: [
      'They cover each other’s ears. Now all hands are busy.',
      '“WHAT?” “WHAT?” “WHAT?” There are only two of them.',
      '“Did you hear…” “…no. And neither did you.”',
    ],
    habit: [
      '“I liked that.” “Now I’d like to like it, too.”',
      '“And the same again…” “…for this side.”',
      '“What did I miss?” asks the one who was standing right there.',
    ],
    door: [
      'They are stuck in the doorway. They both went first.',
      '“Are we leaving?” “I thought you knew.”',
    ],
    shake: [
      'You shake one hand. Three more have formed a queue.',
      'They also shake hands with each other. “Pleased to…” “…meet you.”',
    ],
    gone: [
      'They slam the door. Then the other one slams it.',
      'One of them waves. The other one is not speaking to you.',
    ],
    sold: [
      '“It’s a present.” “Who for?” “You.” “I got you the same!”',
      'Two hands go into one pocket and meet there. They are delighted.',
      '“We’ll share it.” “I get the front.”',
    ],
    soft: ['“That’s twice now.” “Once each.” “Finally somebody counts properly.”'],
    stool: [
      '“Say it to their other head.” “They only have one.” “Oh. Poor thing.”',
      '“In other words…” “…the same words.”',
      '“Encore!” says one. “Encore!” says the encore.',
    ],
  },

  // Turned around, the price is higher (`habit.up`), lower (`habit.down`) or the same (`habit.same`).
  'cust:magician': {
    enter: [
      '“Ta!” he says. You wait for the rest of it.',
      'He takes off his hat. Under it, he is wearing the hat.',
    ],
    'again.dear': ['“My savings disappeared in here. I still don’t know how you did it.”'],
    'again.cheap': ['“I showed everybody the bill. They looked behind it.”'],
    'again.left': ['“You’ve never seen me before,” he says, waving his fingers.'],
    'again.family': ['“For my next trick, I need a stool and some peace.”'],
    back: [
      '“Watch closely.” He walks backwards, like anybody else.',
      'He vanishes in a puff of smoke. You see him behind it.',
      'He bows, and goes as far back as the bow takes him.',
      '“And now, without touching the floor!” He touches the floor.',
    ],
    home: [
      '“And… he’s back!” he says, about himself.',
      'He finds a coin behind your ear. He looks behind the other one.',
      'He steps out of an empty box. You had watched him get in.',
    ],
    low: [
      'He closes his hand around the price. He opens it. Still there.',
      '“Nothing in front of it, nothing behind it.” He passes the number round.',
    ],
    high: [
      '“You do that without an assistant?”',
      '“Don’t tell me how you did it. It’s the sleeve. Is it the sleeve?”',
      'He waves one hand over the price. He tries the other hand. “Hm.”',
    ],
    absurd: [
      '“DAA!” It had been stuck in there for years.',
      'The rabbit climbs out of his hat and waits outside.',
      '“I’ve only ever sawn people in half. This is cruel.”',
    ],
    'habit.up': [
      '“Nothing up my sleeve,” he says. It is all in the price now.',
      '“Ta!” He bows. Halfway down, he reads what he has done.',
      'He turns the price round. The big end was at the back.',
    ],
    'habit.down': [
      '“Where did it go?” he asks you. He is really asking.',
      '“And the money… is gone!” You are the only one not clapping.',
      '“Ta!” You look for the rest of the price in his hat.',
    ],
    'habit.same': [
      '“Ta!” Nothing has changed. “That one is much harder.”',
      'He turns the price round. It is the same. He bows anyway.',
      '“And… the price is still here!” Nobody is more surprised than he is.',
    ],
    door: [
      '“For my last trick, I need only a door.”',
      'He stands in the doorway and asks you to count to three.',
    ],
    shake: [
      '“Pick a finger. Any finger. Don’t tell me which.”',
      'You shake his hand. A silk scarf comes with it. It keeps coming.',
    ],
    gone: [
      'He is gone. He used the door, but the smoke was good.',
      'He leaves. After a moment, his hat comes back for the other hat.',
    ],
    sold: [
      '“Is this your money?” he asks. It is now.',
      'He puts it in his hat. Now he cannot lift the hat.',
      '“Nothing in this hand. Nothing in this one.” He has paid.',
    ],
    soft: ['“It worked! Twice! Usually I just say that it worked.”'],
    stool: [
      '“Tallest in front, please,” he says. The numbers shuffle into place.',
      '“Ta.” The price stands up straight and tucks in its shirt.',
      '“Look over there!” You all look. Behind you, you hear numbers running.',
    ],
  },

  // `habit` is a CHARM trick going through him, `habit.wall` his way out of the door and in again.
  'cust:ghost': {
    enter: [
      '“I’m not the curtain,” he says, before anybody can ask.',
      'You draw him aside to let the light in. “That’s me, I’m afraid.”',
    ],
    'again.dear': ['“I’ve been pale about it ever since. Well. Paler.”'],
    'again.cheap': ['“I tried to tell everyone. They’d all left before I got to the price.”'],
    'again.left': ['“That wasn’t me last time. That was a curtain.”'],
    'again.family': ['“It’s the only stool I don’t fall through.”'],
    back: [
      '“I’m in the way, aren’t I?” You can see the door through him.',
      'He hides in front of the curtain. It nearly works.',
      'There is a draught. He goes with it, apologising.',
      '“I ought to say something frightening. Would you excuse me?”',
    ],
    home: [
      'He is back at the counter. A little of him is in it.',
      '“Is somebody standing here? Oh. It’s me.”',
      'He tries to lean on the counter. You both let it pass.',
    ],
    low: [
      '“That isn’t frightening. I’d know.”',
      'He turns his back on the price. He can still read it.',
    ],
    high: [
      '“That gave me a fright. So THAT’s what it’s like.”',
      'He goes white. You have to take his word for it.',
      '“Oh dear,” he says, and sinks into the floor up to his knees.',
    ],
    absurd: [
      'He screams. Somebody gets up and closes the window.',
      '“It’s usually the other way round,” he says, hiding behind you.',
      'Only his slippers are still there. They are shaking.',
    ],
    habit: [
      '“That was very kind. It went straight through, I’m afraid.”',
      '“Who, me?” He turns round. Your kindness is on the wall behind him.',
      '“Could you say it a bit higher up? I’m thicker there.”',
    ],
    'habit.wall': [
      '“I’m so sorry. That was next door’s kitchen.”',
      '“Excuse me,” says the wall. Then he is standing beside you.',
      '“They were having dinner. I said I was a curtain.”',
    ],
    door: [
      '“Would you open it for me? I don’t need it. It’s manners.”',
      'The wind moves him. “Lovely curtain,” says somebody outside.',
    ],
    shake: [
      'You take his hand. You take it again.',
      '“They’re cold, I know. I did try gloves. They fell off.”',
    ],
    gone: [
      'He is gone. You are not sure since when.',
      'He says goodbye. You wave to the wrong curtain.',
    ],
    sold: [
      'The coins fall through his hand. You both look at the ceiling.',
      '“I can go through the wall. It can’t. Could you deliver?”',
      'It floats off down the street. “It’s only me,” somebody keeps saying.',
    ],
    soft: ['“Twice through the wall, and you didn’t scream once. Could I stay?”'],
    stool: [
      '“This way,” he tells the customer. “Mind the bricks.”',
      '“It’s easy. Close your eyes and think of something embarrassing.”',
      '“The first time is awkward,” he says kindly. “So is the second.”',
    ],
  },

  // `habit` takes back what your last trick did to the price; `habit.nothing` is a move with nothing to take back.
  'cust:rival': {
    enter: [
      '“I’m an ordinary customer,” he reads, from the palm of his hand.',
      '“Good morning,” you say. “Good… morning,” he writes down.',
    ],
    'again.dear': ['“I tried that price in my shop. In my kitchen. I said kitchen.”'],
    'again.cheap': ['“I tell everyone how cheap you are. With tears in my eyes.”'],
    'again.left': ['“We’ve never met,” he says. It is a different moustache.'],
    'again.family': ['He hangs his moustache on the hook by his stool.'],
    back: [
      'You take a step back, to look at him. He takes a step back.',
      '“This is how your customers leave, isn’t it? Is my face right?”',
      'He steps back and counts your shelves with his lips.',
      '“Would you say that once more, but slower?” He turns the page.',
      'He goes. His moustache follows, on its string.',
    ],
    home: [
      'He arrives on your side of the counter. “Sorry. Habit.”',
      '“I was nearly gone! What did you do? Which hand was it?”',
      'He tidies your counter a little. It does look better.',
    ],
    low: [
      '“That’s what I pay for it myself.” He coughs. “Would pay.”',
      '“You start THAT low?” He crosses something out.',
    ],
    high: [
      '“And they PAY that? I mean we. We, the customers.”',
      'He says the number quietly to himself, with your face.',
      'His moustache comes down on one side. He props it up with his pencil.',
    ],
    absurd: [
      '“Shame on you,” he says. “Teach me.”',
      'His moustache falls off. You hand it back. Nobody says anything.',
      'The price tags on his own coat turn over, one by one.',
    ],
    habit: [
      '“Lovely. I do that one, too. So, no.”',
      'He puts the price back where it was. He knows where it goes.',
      '“That one never works for me, either.”',
    ],
    'habit.nothing': [
      'He looks for something to undo. He undoes a button.',
      '“You didn’t do anything.” He sharpens his pencil. “What’s that one called?”',
      '“Was that it? Was that the trick?” He looks under the counter.',
    ],
    door: [
      '“I must go. Somebody’s waiting outside my… outside a shop.”',
      'He holds the door exactly the way you hold it.',
    ],
    shake: [
      '“Firm, but warm,” he murmurs. “Thumb on top.”',
      'You pull. He pulls. You smile. He makes a note.',
    ],
    gone: [
      'He leaves. A minute later, somebody across the street shouts: “MY FRIEND!”',
      'He is gone. He forgot his notes. They are very flattering.',
    ],
    sold: [
      '“Thank you, do come again,” he says. It just slips out.',
      'He pays, and sticks one of his own price tags on it.',
      'He would like a receipt, a bag, and to know who your tailor is.',
    ],
    soft: ['“Two whole pages, and there’s nothing on them. I’d better stay.”'],
    stool: [
      '“Take this one. I was going to steal it.”',
      'He tears a page out of his notes. “This was yours anyway.”',
      '“And this one. In my shop it only frightens people.”',
    ],
  },
}
