import type { Lines } from '../types.ts'

/** Wednesday's six customers. Occasions are explained in `docs/writing.md`. */
export const lines: Lines = {
  'cust:painter': {
    enter: [
      '“Don’t move.” You do not move. “Not you. The light.”',
      'He holds up his thumb. You are exactly one thumb tall.',
    ],
    'again.dear': ['“I had to sell my furniture. I’ve painted it back.”'],
    'again.cheap': ['“I tell everyone about your light. It was practically free.”'],
    'again.left': ['“I’ve never been here before. You’ve moved that shadow.”'],
    'again.family': ['He has painted himself on his stool. He sits down, to compare.'],
    back: [
      '“From here, you’re a small warm dot.”',
      '“A little smaller, please.” You stay the same size. He sees to it himself.',
      '“It’s bluer over here.”',
      '“Distance is free, and it improves everybody.”',
      'He steps back, squints, and steps back from the squint.',
    ],
    home: [
      '“I came for the shadow under your chin.”',
      'He puts a small green dot on your nose. “Finished.”',
      '“I had to know whether you’re like this up close, too.”',
    ],
    low: [
      '“That’s the sketch. When do you do the price?”',
      'He holds his thumb in front of the number. It fits.',
    ],
    high: [
      'He holds up his thumb. The number sticks out on both sides.',
      '“That isn’t a price. That’s a landscape.”',
      '“Say it again, but with your face to the window.”',
    ],
    absurd: [
      '“I’d have to paint that money myself.”',
      'He turns pale. He mixes a little pink and puts it right.',
      'He tries to paint the price. He runs out of wall.',
    ],
    habit: [
      '“Hold that light!” Nobody knows by which end.',
      '“Nobody move! The sun is working!”',
      '“THIS is the light!” He said that two metres ago.',
      '“Look at your ear from here!” You try.',
    ],
    door: [
      'He looks out into the street. “It’s all so well lit,” he whispers.',
      '“The sun’s going. I usually go with it.”',
    ],
    shake: [
      '“I can’t paint hands. May I keep this one a little?”',
      'Your hand is blue now. It suits you.',
    ],
    gone: [
      'He walks down the street and gets smaller, correctly.',
      'He is gone. He has signed the door.',
    ],
    sold: [
      '“Count it from over there. From over there, it’s right.”',
      'He pays. The coins are still wet.',
      '“I’ll take the shadow.” The rest, he says, can come along.',
    ],
    soft: ['“Now I’ve seen you from everywhere. I’d like to sit down.”'],
    stool: [
      '“Leave them there for a moment. They’re still drying.”',
      '“Hold that! No, the customer. Hold the customer.”',
      '“Say the price now. The light’s on it.”',
    ],
  },

  'cust:general': {
    enter: [
      'He unrolls his map. Your shop is on it. So is your lunch.',
      '“At ease,” he says. You were eating an apple.',
    ],
    'again.dear': ['“I was given a medal for paying that. For courage.”'],
    'again.cheap': ['“I tell that victory at every lunch. The price keeps getting smaller.”'],
    'again.left': ['“Unknown territory.” His little flag is still stuck in your carpet.'],
    'again.family': ['He takes his stool by surprise.'],
    back: [
      'He salutes a chair and withdraws behind it.',
      '“We give up the rug. We hold the doormat.”',
      '“To the cupboard! I’ve won from behind worse cupboards.”',
      'He withdraws in good order. The medals arrive later.',
      '“This isn’t a step back. It’s a long run-up.”',
    ],
    home: [
      'He has surrounded the counter, as far as one man can.',
      'He plants a small flag in your sugar.',
      '“The counter is ours! Where do we sleep?”',
    ],
    low: [
      '“Only one small price? Where are the others hiding?”',
      'He looks for your price on the map. “Too small to be marked.”',
    ],
    high: [
      '“I took a three-seat sofa for less.”',
      'One of his medals goes home.',
      '“There goes lunch,” he says, and takes off his hat.',
    ],
    absurd: [
      '“This isn’t in the plan.” He looks again. He eats the plan.',
      'He takes off a medal and pins it on the price.',
      '“SOUND THE LUNCH!”',
    ],
    'habit.back': [
      '“Fall back to the sandwiches!”',
      '“Now they’ll think I’m leaving,” he tells you, leaving.',
      '“Exactly as planned!” he shouts, from behind the coat stand.',
    ],
    'habit.closer': [
      'He attacks, stopping only to wipe his feet.',
      '“Forward! Mind the rug!”',
      '“SURPRISE!” It has been on his map since he came in.',
    ],
    door: [
      '“I can hold this doorway until lunch.”',
      'He has one foot on the street. The street has not surrendered.',
    ],
    shake: [
      '“Hold the line!” he tells his fingers.',
      'You shake his hand, and all his medals applaud.',
    ],
    gone: [
      '“We’ll try next door at dawn. After breakfast.”',
      'He leaves. You can hear him leaving for another two streets.',
    ],
    sold: [
      '“It’ll stand in the hall. My wife holds the hall.”',
      '“We took it without a single loss.” Then he opens his purse.',
      'He pays, salutes it, and marches it home.',
    ],
    soft: ['“I ordered a retreat, and here I am. Brilliant. Whose plan was that?”'],
    stool: [
      '“Wrong way! Lunch is over THERE!”',
      '“Retreat!” he orders, and points at you.',
      'He turns his map round. The customer turns with it.',
    ],
  },

  // Two people: whoever stands farther away takes the step on their move, she (`habit.her`) or he (`habit.him`).
  'cust:couple': {
    enter: [
      '“It was your idea.” “It was a good idea.” “Then it was mine.”',
      '“Good morning.” “It’s afternoon.” “I meant the one we had.”',
    ],
    'again.dear': ['“I said it was too much.” “I said that.” “You said it afterwards.”'],
    'again.cheap': ['“I told everyone what we paid.” “I told them first.”'],
    'again.left': ['“We’ve never been here.” “We stood right there.” “We agreed on never.”'],
    'again.family': ['“One stool is enough.” “One stool is enough.” They look at each other, alarmed.'],
    back: [
      '“One of us should be sensible.” “I thought it was your turn.”',
      '“I’m not with this person.” “Thirty-one years.” “So far.”',
      '“We’re going.” “We’re staying.” The scarf gets a little longer.',
      '“I was standing there.” “You were standing THERE.”',
      '“Did you hear that?” “I heard it before you did.”',
    ],
    home: [
      '“You look at it. I’ll look at you.” “Well?” “Too expensive.”',
      'They arrive together and discuss who was first.',
      '“I said we’d come back.” “You said we wouldn’t.” “And I was right.”',
    ],
    low: [
      '“That’s cheap.” “That’s suspicious.” “That’s what I meant.”',
      '“How much was it?” “Weren’t you listening?” “I was listening to you.”',
    ],
    high: [
      '“You say no.” “I said no last time.” “You did it so well.”',
      '“It would look good in the kitchen.” “It would have to BE the kitchen.”',
      '“It’s your money.” “It’s OUR money.” “Then it’s too much.”',
    ],
    absurd: [
      'She faints. He catches her. He faints. She catches him.',
      '“NO,” they say, together. They hold hands. It has been years.',
      '“We’d have to sell the house.” “I never liked that house.” “I know.”',
    ],
    'habit.her': [
      'She walks off. He knows exactly how long the scarf is.',
      '“I said let’s go,” she says. “You said let’s SEE,” he says.',
      '“I’ll wait outside,” she says. He gives her his gloves.',
    ],
    'habit.him': [
      '“I’m going,” he says. “Take a scarf,” she says.',
      'He walks off. She lets out some scarf.',
      '“I’m leaving,” he says. “You’re facing the cupboard,” she says.',
    ],
    door: [
      '“After you.” “No, after you.” You have a little time.',
      '“Got everything?” “I’ve got you.” “And the umbrella?”',
    ],
    shake: [
      'You shake her hand. He shakes her other one. “Congratulations.”',
      '“You’re squeezing.” “I’m not even holding.” “Then who is this?”',
    ],
    gone: [
      'They walk off arm in arm, blaming each other.',
      '“I wanted it.” “I KNOW you wanted it.” “Then why…” The door closes.',
    ],
    sold: [
      '“It’s a surprise for my husband,” she says. He holds the bag.',
      '“I’ll pay.” “I’ve paid.” “Then I’ll pay you.”',
      '“It goes on the left.” “My left?” “I married your left.”',
    ],
    soft: ['“We’re standing in the same place.” “I was here first.”'],
    stool: [
      '“Come in.” “I SAID come in.” “Say it nicely.”',
      '“They like you.” “They like YOU.” The customer likes them both.',
      '“Come to me.” “No, to me.” The customer comes, to settle it.',
    ],
  },

  // `habit` is the baby waking up, `habit.sleep` a move on which it does not.
  'cust:parents': {
    enter: [
      '“Good morning,” you say. “Please don’t,” they whisper.',
      'They tiptoe in. One wheel squeaks. The whole bazaar holds its breath.',
    ],
    'again.dear': ['“We’re still paying,” they whisper. “It’s fine. We’re up anyway.”'],
    'again.cheap': ['“We told all the other parents. Very quietly.”'],
    'again.left': ['“We’ve never been here. We haven’t been anywhere.”'],
    'again.family': ['“It sleeps best at home and here.” It does not sleep at home.'],
    back: [
      '“You said that with a very sharp T.”',
      '“Did it move?” “No.” “WHY didn’t it move?”',
      'They step around the board that creaks. They can smell those.',
      '“Softer, please. Also the numbers.”',
      'They roll the pram back, holding their breath and each other.',
    ],
    home: [
      '“It likes your voice. Say something very boring.”',
      'They have arrived. Neither of them remembers walking.',
      'One of them leans on the counter. The other leans on that one.',
    ],
    low: [
      'They nod. One of them does not come back up.',
      '“That sounds fair.” “What was it?” “No idea.”',
    ],
    high: [
      '“For that much, does somebody come and hold it?”',
      '“HOW MUCH?” they whisper. You did not know that could be whispered.',
      '“WH…” says one of them, into the other one’s hand.',
    ],
    absurd: [
      'They scream into a small blanket, in turns.',
      '“It can pay that when it’s grown up.”',
      '“Is that with a whole night’s sleep, or without?”',
    ],
    habit: [
      '“WAAAH!” “It’s awake.” “I can HEAR that it’s awake.”',
      'In the pram, one eye opens. Two grown people start to run.',
      '“Eleven minutes!” they call, proudly, already running.',
    ],
    'habit.sleep': [
      'The baby sighs. They hold hands until it is over.',
      '“It’s snoring.” “That’s you.” “Oh, good.”',
      'They check whether it is asleep. They check whether they are.',
    ],
    door: [
      'They look up at the doorbell. “Don’t,” they tell it.',
      '“The street’s loud.” “The shop’s expensive.” They both look into the pram.',
    ],
    shake: [
      'They rock your hand, gently, and hum.',
      '“Take your time,” they whisper. “We’re resting our eyes.”',
    ],
    gone: [
      'They tiptoe out. The whole street tiptoes along, to be safe.',
      '“We’ll come back when it’s twenty.”',
    ],
    sold: [
      '“Don’t wrap it!” they whisper. “PAPER!”',
      '“It’s beautiful.” They have not looked at what they bought yet.',
      'They lay the coins down one by one, on a blanket.',
    ],
    soft: ['“All those numbers, and it slept. Are you free in the evenings?”'],
    stool: [
      '“Don’t get up,” they tell the customer. “You’ll wake it.”',
      '“Shh!” The customer had only wanted to scream a little.',
      'The customer has been tucked in. Nobody saw it happen.',
    ],
  },

  'cust:story': {
    enter: [
      '“It was a morning much like this one…” It is this one.',
      'He started in the street. You have already missed a dragon.',
    ],
    'again.dear': ['“I still tell people that price. Children have to leave the room.”'],
    'again.cheap': ['“You’re in all my stories now. You’re the one who can’t count.”'],
    'again.left': ['“A stranger enters a shop he’s never seen.” He hangs up his coat.'],
    'again.family': ['“And he lived happily ever after. On this stool.”'],
    back: [
      '“Meanwhile, somewhere else…” He is on his way there.',
      '“The hero takes a step back. He’ll need it later.”',
      'He walks off. His beard follows two sentences later.',
      'In his beard, a ship turns round.',
    ],
    home: [
      '“Where did I leave the princess?” He looks behind the counter.',
      '“And after many years, he came home.” It has been a minute.',
      '“He’d seen the whole world, and here was the same shopkeeper.”',
    ],
    low: [
      '“Too easy. The hero hasn’t even lost a shoe.”',
      '“A price without a dragon,” he says, a little sadly.',
    ],
    high: [
      '“For that, the king gave half his kingdom. The half with the lake.”',
      'A bird leaves his beard, to tell the others.',
      '“Ah,” he says, and lowers his voice. “Here comes the wolf.”',
    ],
    absurd: [
      '“And then,” he says. “And then.” There is no then.',
      'Every ship in his beard makes for the harbour.',
      '“I can’t use that. People want to believe a story.”',
    ],
    habit: [
      '“And THEN…” He walks away, so that you have to wait for it.',
      '“He travelled for seven years.” It takes him four steps.',
      '“End of part one.” He goes to stretch his legs.',
    ],
    door: [
      '“Will he go? Will he stay? I’d like to know, too.”',
      'He stops at the best bit, with one hand on the door.',
    ],
    shake: [
      '“And their hands met…” “That is us,” you say. “Don’t spoil it.”',
      '“They shook hands for forty days,” he says, and settles in.',
    ],
    gone: [
      'He is gone. You will never know who stole the goat.',
      'The door closes. Outside, the story goes on without you.',
    ],
    sold: [
      '“And he paid, and he paid, and he paid.” He pays.',
      '“It’ll be a magic one by the time I’m home.”',
      'Every coin reminds him of something. It takes until the evening.',
    ],
    soft: ['“Five things happened! In my best ones, it’s only four.”'],
    stool: [
      '“You’ve forgotten the bit with the dragon.”',
      '“Say ‘and then’. Nobody ever leaves on an ‘and then’.”',
      'He pulls a sentence out of his beard and hands it to you.',
    ],
  },

  // `habit` is his look at the clock, `habit.comes` the moment she walks in.
  'cust:waiting': {
    enter: [
      'Six bags come in, then a flower, then a man.',
      '“My wife’s only next door for a second.” He has brought a winter coat.',
    ],
    'again.dear': ['“I haven’t told her what it cost. I’m waiting for the right moment.”'],
    'again.cheap': ['“She tells everyone about it. She says I waited beautifully.”'],
    'again.left': ['“I’ve never waited here. I’d remember that crack in the ceiling.”'],
    'again.family': ['“Now she always knows where I am.”'],
    back: [
      '“Was that her?” It was a man with a ladder.',
      '“She said, don’t move. She didn’t say how exactly.”',
      '“I’ll stand here. This is my good side.”',
      'He moves three bags to the door. Then he moves the other three.',
      '“I thought I heard her shoes.”',
    ],
    home: [
      '“Not yet.” He puts all six bags on your counter. “Only for a second.”',
      '“I may as well. I’ve finished reading your ceiling.”',
      '“It wasn’t her. It was somebody else’s wife. He was so happy.”',
    ],
    low: [
      '“Is that a lot? She’d know.”',
      '“I could buy it now, or when she comes, or now.”',
    ],
    high: [
      'He looks at the clock, then at the price. The price is faster.',
      'The flower drops a petal. “It does that,” he says.',
      '“Could you hold that number until she’s here?”',
    ],
    absurd: [
      '“Now I hope she takes a little longer.”',
      'All six bags fall down. He goes on holding them.',
      'The flower closes. It has seen enough.',
    ],
    habit: [
      '“Any minute now,” he says. The clock does not commit itself.',
      '“She said ten minutes. I was wearing a different coat.”',
      'He sighs. It is the middle-sized one.',
    ],
    'habit.comes': [
      'She walks in. The flower stands up.',
      '“Have you been waiting long?” “I only just got here,” he says.',
      '“I’ve been waiting next door,” she says. “For you.”',
    ],
    door: [
      '“If she comes, tell her I’ve gone to look for her.”',
      'He holds the door open for her. The street is empty. He holds it.',
    ],
    shake: [
      'His hands are full. You shake a bag.',
      '“I can hold on. It’s what I do.”',
    ],
    gone: [
      'He is waiting outside now. You can see the top of the flower.',
      '“If I leave, she’ll come. That’s how it works.”',
    ],
    sold: [
      '“That makes seven bags,” he says, and looks for a free finger.',
      'He counts the coins out slowly. It passes the time.',
      '“It’s for her,” he says. “I’ve had a lot of time to choose.”',
    ],
    soft: ['“You kept me company until she came. Usually it’s a wall.”'],
    stool: [
      '“A little longer. It’s always a little longer.”',
      '“Don’t go yet. You’d only be waiting somewhere else.”',
      'He gives the customer a bag to hold. Now they are both waiting.',
    ],
  },
}
