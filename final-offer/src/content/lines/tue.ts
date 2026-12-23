import type { Lines } from '../types.ts'

/** Tuesday's ten customers. Occasions are explained in `docs/writing.md`. */
export const lines: Lines = {
  'cust:poet': {
    enter: [
      '“Good day,” he says, and waits. “Hay?” you say. He comes in.',
      '“I’ve written a short poem about arriving.” The end is still outside.',
    ],
    'again.dear': ['“I paid a fortune last time. I had to sell a verse.”'],
    'again.cheap': ['“I put you in a ballad. The price is the chorus.”'],
    'again.left': ['“The poem about walking out of here? That’s about somebody else.”'],
    'again.family': ['“I wrote my stool a poem. Don’t read it. It’s private.”'],
    back: [
      '“Farewell, O shop.” He stops. “Mop. Drop. Crop.”',
      '“I must go back and fix the first line.”',
      'He walks off in metre. A chair is in the way of the metre.',
      '“From afar, there you are.” He writes that down.',
    ],
    home: [
      '“I had to come back. Nothing out there rhymed with you.”',
      '“The door rhymes with everybody. I don’t trust it.”',
      'He arrives exactly on the last syllable, with both arms up.',
    ],
    low: [
      'He hums your price. It is over before it gets sad.',
      'He looks at the price. “Four lines, at most.”',
    ],
    high: [
      '“Price,” he says. “Nice. Twice.” You write down twice.',
      '“Could you take off a syllable?” He looks into his purse. “Two?”',
      '“I’ve been unhappy in love for less.”',
    ],
    absurd: [
      '“O!” he says. For once, nothing comes after it.',
      '“Nothing rhymes with that.” He tries until it gets dark.',
      'He lies down on his scroll and rolls himself up.',
      'He weeps. Even now, he weeps in fours.',
    ],
    'habit.rhyme': [
      '“Once is a remark,” he says. “Twice is a poem.”',
      '“It rhymed.” He needs a moment. He takes it loudly.',
      '“Again! Say something else, but the same!”',
      'He writes it down and kisses the pencil.',
    ],
    'habit.back': [
      '“That was prose,” he says, and covers the scroll.',
      '“I waited for the rhyme. I had dressed for it.”',
      '“Nothing in here goes with anything.”',
    ],
    door: [
      '“One more line, and I’m a memory.”',
      'He stands in the doorway with one arm out until somebody looks.',
    ],
    shake: [
      '“Your hand in mine,” he begins. He gets to “porcupine” and apologises.',
      'He shakes your hand in verses. You wait for the end of one.',
    ],
    gone: [
      '“You’ll be sorry, and I’ll be famous!” He counts it. “Nearly.”',
      'He leaves, to be unhappy somewhere with better light.',
    ],
    sold: [
      '“I’ll never be sad again,” he says, worried about his work.',
      '“It cost me everything.” He writes it down. “That’s good. That’s very good.”',
      'He reads the receipt aloud, with a pause before the total.',
    ],
    soft: ['“Three rhymes. And I only came in to be misunderstood.”'],
    stool: [
      '“People pay more when it rhymes. They don’t know why.”',
      'He holds up two fingers. With the others, he dabs his eyes.',
      '“Don’t mind me. I only sob at the good parts.”',
    ],
  },

  'cust:parrot': {
    enter: [
      '“Good day,” says the lady. “She’s rich,” says the parrot.',
      '“He only repeats what he hears,” she says. “Terrible shop,” he repeats.',
    ],
    'again.dear': ['“We so enjoyed our last visit.” “IT’S SOUP AGAIN,” says the parrot.'],
    'again.cheap': ['“I told nobody what we paid.” The parrot looks very pleased.'],
    'again.left': ['“We don’t know this shop.” “Mind the step,” says the parrot.'],
    'again.family': ['“My stool,” says the lady. “MY stool,” says the parrot.'],
    back: [
      'She steps back. For a moment, the parrot is still where she was.',
      '“It’s the air in here,” she says. “It’s the price,” says the parrot.',
      '“Did you say something rude?” she asks him. “Not yet,” he says.',
      'She steps back with dignity. The parrot adds a remark.',
    ],
    home: [
      '“He wanted to come back,” she says. “She cried,” says the parrot.',
      '“I forgot a glove.” She is wearing both. The parrot counts them aloud.',
      'She comes back, as if by chance. “NOT BY CHANCE,” says the parrot.',
    ],
    low: [
      '“CHEAP! CHEAP!” screams the parrot. “All birds say that,” says the lady.',
      'The parrot repeats your price. He makes it lower.',
    ],
    high: [
      '“I’d rather not say what I can spend.” The parrot says it.',
      'The lady smiles politely. The parrot has never learned that one.',
      'The parrot repeats your price. It is even ruder from him.',
    ],
    absurd: [
      '“Could you repeat that?” asks the parrot.',
      '“I’m perfectly calm,” says the lady. The parrot repeats it, screaming.',
      'The parrot is lost for words. The lady uses one of his.',
    ],
    habit: [
      'You hear yourself say it again. You had already closed your mouth.',
      'The parrot says it, too. He makes a better pause.',
      '“He picks things up,” she says. “PICKS THINGS UP,” he says.',
      '“You said that already.” “No, he said that already.”',
      'He says it after you. He does your hands as well.',
    ],
    door: [
      'She is facing the street. The parrot is facing you.',
      '“Say goodbye,” says the lady. The parrot looks at you. “Do something.”',
    ],
    shake: [
      '“Not so tight,” says the lady. “TIGHTER,” says the parrot.',
      'A claw comes down from the hat. He would like to be included.',
    ],
    gone: [
      '“It was a pleasure,” says the lady. The parrot says what it was.',
      'You can hear the parrot haggling all the way down the street.',
    ],
    sold: [
      '“So expensive,” sighs the lady. “WE’D HAVE PAID MORE!” says the parrot.',
      '“It’s a present for him.” He looks at it. He had wanted seeds.',
      'She counts out the money quietly. The parrot counts along for the street.',
    ],
    soft: ['“He brought me back himself. I usually do the walking.”'],
    stool: [
      'The parrot says it again, for everybody at the back.',
      '“Did you say that?” asks the customer. “I did,” says the parrot.',
      '“He thinks he works here,” says the lady. “WELCOME!” says the parrot.',
    ],
  },

  'cust:strong': {
    enter: [
      '“I’m so sorry about your door,” he says. He is still holding it.',
      'He comes in with his hand out. It has been out since the corner.',
    ],
    'again.dear': ['“I’m still paying. But I haven’t washed the hand.”'],
    'again.cheap': ['“I told everyone about you. They had to listen. I had their hands.”'],
    'again.left': ['“I don’t think we’ve met.” His fist fits the dent in your counter.'],
    'again.family': ['“I brought my own stool. Yours was very brave.”'],
    back: [
      '“I’d better go before I lean on something.”',
      'He tiptoes away. Something falls off every shelf.',
      'He goes, but he leaves the hand out, in case.',
      '“I’ll stand over here. This bit of floor needs a rest.”',
    ],
    home: [
      '“Was that you pulling? That was nice.”',
      'He puts one finger on the counter. The other end goes up.',
      '“I’m sorry. I nearly left without shaking your hand.”',
    ],
    low: [
      'He holds your price between two fingers, so as not to hurt it.',
      '“Oh, I can lift that,” he says, very kindly.',
    ],
    high: [
      '“It’s heavy,” he says politely. “May I put it down for a moment?”',
      '“I once carried a piano up four floors. It was easier.”',
      'He nods. The nod opens a window.',
    ],
    absurd: [
      '“May I hold on to something?” He holds on to the shop. It moves.',
      '“Oh dear,” he says softly. In his pocket, a spoon gives up.',
      'He breathes in. All the curtains lean towards him.',
    ],
    door: [
      '“I could stay, if somebody held on to me.”',
      '“Goodbye, then.” He holds out his hand. “Unless you’d like to shake it?”',
    ],
    shake: [
      '“I’ll let go soon,” he whispers. “It’s just so nice.”',
      '“You have two of these. May I keep this one a while?”',
      '“Am I hurting you?” “No,” you say, from half a metre higher up.',
      'He shakes your hand. The rest of you joins in.',
      '“My longest was a whole lunch. We ate with the left.”',
    ],
    gone: [
      '“Never mind,” he says, and shakes his own hand on the way out.',
      'He closes the door very gently. It falls over.',
    ],
    sold: [
      'He pays in coins. He has been holding them a little too tightly.',
      '“May I come back without buying anything? Just for the hand?”',
      'He carries it home like an egg.',
    ],
    soft: ['“You held on three times. People usually call for somebody.”'],
    stool: [
      '“They’re not far away. Shall I hand them to you?”',
      '“Allow me,” he says, and lifts your counter a little nearer to them.',
      '“You lean out. I’ve got you by the belt.”',
    ],
  },

  'cust:gloves': {
    enter: [
      '“Don’t get up. It raises dust.”',
      'He waited outside until somebody else touched the door.',
    ],
    'again.dear': ['“It cost me a fortune. I’ve never touched it.”'],
    'again.cheap': ['“Everybody asks where I got it. I tell them, and about the shelf.”'],
    'again.left': ['“I’ve never been in here.” He looks at a speck. “Still there.”'],
    'again.family': ['“I’ve thought about this stool every day. Has anybody wiped it?”'],
    back: [
      '“You breathed on it.”',
      'He walks back exactly in his own footprints.',
      '“The dust was here first. I’ll give it room.”',
      '“Something moved.” It was the light. He does not trust it, either.',
      '“I’m not leaving. I’m letting it settle.”',
    ],
    home: [
      '“I’ve seen the street now. I take back what I said.”',
      '“There was a pigeon.” He does not want to talk about it.',
      'He leans on the counter. There is a finger of air in between.',
    ],
    low: [
      '“So cheap. Who has been touching it?”',
      '“A clean little number. Don’t put anything on it.”',
    ],
    high: [
      '“It’s very high up. Who dusts it?”',
      '“For that money, I’d want it boiled.”',
      '“So many noughts. Does anybody clean inside them?”',
    ],
    absurd: [
      'He sits down on the floor. On the FLOOR.',
      'He puts a hand to his forehead. Now he needs a new glove.',
      'He gasps. Then he remembers how much dust that was.',
    ],
    door: [
      'He looks at the handle. He looks at his gloves. You have a minute.',
      '“Would you open it for me? With your elbow?”',
    ],
    shake: [
      '“Are your hands clean?” “Yes.” “Both sides?”',
      'He shakes your hand and looks at the ceiling. It needs dusting.',
      '“That’s this pair gone. Carry on.”',
    ],
    gone: [
      'The place where he stood is now the cleanest in the shop.',
      'He opens the door with his shoe. He leaves without the shoe.',
    ],
    sold: [
      '“Put it in a bag. Put the bag in a bag.”',
      '“The money has been washed. Please don’t undo it.”',
      '“I’ll never use it. That’s how much I like it.”',
    ],
    soft: ['“I haven’t thought about soap for a whole minute.”'],
    stool: [
      'He wipes down the handshake. “Now it’s worth more.”',
      '“Nobody slipped, nobody shouted, nobody sweated. Beautiful.”',
      '“No hurry. A clean handshake takes as long as it takes.”',
    ],
  },

  'cust:seer': {
    enter: [
      '“You were expecting me.” You were not. “Then the letter is late.”',
      'She takes a number, sits down, and calls herself in.',
    ],
    'again.dear': ['“I saw that price coming. It was already stamped.”'],
    'again.cheap': ['“I told everyone what I paid. Some of them the week before.”'],
    'again.left': ['“My last visit? It has been misfiled.”'],
    'again.family': ['“I’ve booked this stool until the end.” “Of what?” “I can’t say.”'],
    back: [
      '“This step was approved last week.”',
      '“I’m not leaving. I’m being postponed.”',
      '“Please step back from the counter,” she says, and does.',
      '“The future is closed for lunch.”',
      'She stamps the spot where she stood. “Dealt with.”',
    ],
    home: [
      '“I’m back. The paperwork got here before me.”',
      '“You should have had a notice about this.”',
      '“I had to come back. I’d already signed for it.”',
    ],
    low: [
      '“A small amount. That’s the other window.”',
      '“It goes up. I’m not supposed to tell you.”',
    ],
    high: [
      '“I knew the number. I hoped it was a typing error.”',
      'She looks up how she feels about it. “Shocked. Page three.”',
      '“For that, I’d need a second signature. I have a second signature.”',
    ],
    absurd: [
      '“That number isn’t due until next year.”',
      'She spills her coffee over next week. Next week is ruined.',
      'She puts down her stamp. “Nobody informed me.”',
    ],
    habit: [
      '“I’ve filled in your next sentence. You only have to say it.”',
      'She writes down what you will do, three times. The pink one is yours.',
      '“Your future is ready. Have you brought something to carry it in?”',
    ],
    'habit.true': [
      '“As announced.” The stamp was already in the air.',
      'She ticks a box. It has been ticked for some time.',
      '“Correct. That’s the future done. Next!”',
    ],
    'habit.false': [
      '“That’s not what I have here.”',
      '“Then the whole future has to be done again. By hand.”',
      '“Do you know how many copies I made of that?”',
    ],
    door: [
      '“It says here that I leave.” She turns the page, hopefully.',
      '“We close in one minute. Have you got all your documents?”',
    ],
    shake: [
      '“Press hard, please. It has to go through three copies.”',
      'She looks at the lines in your hand. “Sign on the top one.”',
    ],
    gone: [
      '“Your request has been refused. You may ask again in spring.”',
      'There is a card on the door: “Back last week.”',
    ],
    sold: [
      '“I’ll be very happy with it. That came through this morning.”',
      'She already has the receipt. She only came to make it true.',
      '“Paid.” She stamps the parcel, the counter and your sleeve.',
    ],
    soft: ['“Three out of three. Head office will think we’re related.”'],
    stool: [
      '“I’m not allowed to show you this,” she says, and turns it round.',
      '“Your next idea has come in. Sign here.”',
      'She holds up a card. It says what you are about to think.',
    ],
  },

  'cust:tax': {
    enter: [
      '“I’m here privately,” he says. The whole street closes its shutters.',
      '“Good morning,” you say. “Can you prove that?” he says.',
    ],
    'again.dear': ['“I put what I paid you under natural disasters.”'],
    'again.cheap': ['“I’ve sent your price to everybody I know. I kept a copy.”'],
    'again.left': ['“There’s no record of my last visit. I looked after that myself.”'],
    'again.family': ['“I’ve declared you as family. It’s deductible.”'],
    back: [
      '“Travel expenses,” he notes, and takes a step.',
      '“I’ll need more room. There’s a second column.”',
      'He walks backwards, to keep an eye on the drawer.',
      '“This shop is shorter than it says in the papers.”',
    ],
    'habit.back': [
      '“Was that a price? It sounded undeclared.”',
      'The pencil comes out of the moustache. That is never good.',
      '“And when exactly did you have this idea?”',
      '“Another number. Has that one got a receipt?”',
    ],
    home: [
      '“It adds up,” he says. From him, that is a hug.',
      '“I’ve looked outside. Nobody there keeps receipts.”',
      '“The street is in perfect order. It was very disappointing.”',
    ],
    low: [
      '“Is that before or after?” “After what?” “I see.”',
      '“Such a small price. Where’s the rest of it?”',
    ],
    high: [
      'He takes the second pencil from behind the other ear.',
      '“That number needs a folder of its own.”',
      '“How much was it a minute ago? In writing, please.”',
    ],
    absurd: [
      'All three of his pencils break.',
      '“There’s no box for that.” He draws one. His hand is shaking.',
      '“Do you know what that is in tax?” he whispers, happily.',
    ],
    door: [
      '“I’m closing the file.” He closes it one corner at a time.',
      '“Is there anything you’d still like to declare?”',
    ],
    shake: [
      'He shakes your hand, enters it, and shakes it again for the copy.',
      '“One hand given, one hand received. It balances.”',
    ],
    gone: [
      '“You’ll receive a letter,” he says. It is already on the counter.',
      'He leaves. All down the street, the shutters open again.',
    ],
    sold: [
      'He takes the receipt and leaves. Later, he comes back for the parcel.',
      'He holds the receipt up to the light. “You kept the margins,” he whispers.',
      '“I’ll claim it.” “As what?” “As mine.”',
    ],
    soft: ['“All that talk, and not one number. I’d forgotten people did that.”'],
    stool: [
      '“I went through your whole day. I found nothing. I’m so proud.”',
      '“I put in a good word for you. It had to be countersigned.”',
      '“They paid. I’ve counted it three times, for pleasure.”',
    ],
  },

  'cust:guide': {
    enter: [
      '“On your left, a shopkeeper. They’re used to people.”',
      '“We have four minutes for this shop, and none for questions.”',
    ],
    'again.dear': ['“This is where I paid too much. It’s on the tour now.”'],
    'again.cheap': ['“I show every group what I paid here. They clap.”'],
    'again.left': ['“We’ve never stopped here.” One of the group waves at you.'],
    'again.family': ['“And this,” she tells the group, “is where the guide sits.”'],
    back: [
      '“Follow the flag, please!” The flag is leaving.',
      '“If you walk backwards, you’ll see more of the ceiling.”',
      'She counts her group. One too many. You step out of the line.',
      '“And now the same shop, from a distance.”',
    ],
    habit: [
      '“Moving on! You can be amazed while walking.”',
      '“According to the programme, we’re impressed over there now.”',
      '“You have ten seconds to yourselves. Thank you. That was it.”',
      '“Next stop! If you’ve fallen in love, please do it faster.”',
    ],
    'habit.there': [
      '“And here we are.” “We were here,” says the group. “And here we are.”',
      '“Our next stop is this one.” The group pretends to arrive.',
      '“You’ve read the programme.” She holds it to her heart.',
    ],
    home: [
      '“The counter. You may remember it from earlier.”',
      '“This isn’t in the programme. Look quickly.”',
      '“And here, many journeys end.” The group puts down its bags.',
    ],
    low: [
      '“On your right, the price. These are only the foundations.”',
      '“Is there a group price?” The group stands closer together.',
    ],
    high: [
      '“If you look up, you’ll see the price.” The group says ooh.',
      '“It took three generations to build this number.”',
      '“On clear days, you can see the whole price from the bridge.”',
    ],
    absurd: [
      '“Please stay behind the rope.” There is no rope. She is holding them back.',
      '“We’ll never get everybody into one picture with that.”',
      'She looks it up in the guidebook. Then she shakes the guidebook.',
    ],
    door: [
      '“Has everybody got everything? An offer, for example?”',
      '“Beyond this point, lunch is not included.”',
    ],
    shake: [
      '“This is a local custom. Note the elbow.”',
      '“One at a time, please.” Three small hands go down again.',
    ],
    gone: [
      '“Thank you for your attention. The next shop is exactly the same.”',
      'They are gone. She comes back for the one she forgot.',
    ],
    sold: [
      'She has led thousands of people to souvenirs. This is her first.',
      '“If you’d all like to watch me pay.” They would.',
      'The group carries it. She carries the flag. That is harder, she says.',
    ],
    soft: ['“You were there before the flag. Would you like a flag?”'],
    stool: [
      'She plants the flag in the middle of the shop. “Meeting point!”',
      '“The best view is from there. No, there. Stop. Lovely.”',
      '“Kindly follow the flag.” They follow it. People do.',
    ],
  },

  'cust:judge': {
    enter: [
      '“Silence!” It was silent. Now it is silent and worried.',
      '“All rise!” You are standing. He waits until you stand more.',
    ],
    'again.dear': ['“That price was a crime. I’ve come back to the scene.”'],
    'again.cheap': ['“I read your price out in the tea house. I allowed applause.”'],
    'again.left': ['“We’ve never met. Are there any witnesses?” You raise a hand. “Sit down.”'],
    'again.family': ['“This stool is now in session.”'],
    back: [
      '“The court withdraws.” The court steps on its gown.',
      '“You’re leading the customer!” He is the customer. He will not be led.',
      'He calls for order. There is order. He looks almost disappointed.',
      '“Do not approach!” You had not moved. He goes, to be sure.',
    ],
    habit: [
      '“OBJECTION!” You look behind you. He means you.',
      '“That was never said.” “I said it.” “Said what?”',
      '“The audience will forget what it has just heard.” The audience tries.',
      '“Overruled.” “I have not said anything.” “Not any more.”',
      'Down comes the hammer. What you said is under it.',
    ],
    home: [
      '“I overrule my feet.”',
      '“The customer may approach.” He approaches.',
      '“I’ve appealed against my own decision. I won.”',
    ],
    low: [
      '“Would the price please speak up?”',
      'He lets the price off with a warning.',
    ],
    high: [
      '“How does the price plead?” Everybody looks at the price.',
      '“Has this price been in trouble before?”',
      '“Remove that price!” Nobody knows where to hold it.',
    ],
    absurd: [
      '“Order,” he whispers. “Order.” He is talking to himself.',
      '“I retired,” he says, “so that I wouldn’t have to hear this.”',
      'He bangs his hammer until it is a stick.',
    ],
    door: [
      '“Has the shop any last words?”',
      'His hammer is in the air. Everybody looks at the hammer.',
    ],
    shake: [
      '“The whole hand, and nothing but the hand.”',
      'He bangs on the table for order. He is using your hand.',
    ],
    gone: [
      'The door bangs. “I do the banging!” he shouts, outside.',
      '“The court will now be angry in private.”',
    ],
    sold: [
      '“I did it,” he tells the street, “and I’d do it again.”',
      '“I sentence myself to this. For life.” He looks delighted.',
      '“SOLD!” Bang. He has always wanted to be the one to say that.',
    ],
    soft: ['“Did I just help you? Strike that out as well.”'],
    stool: [
      '“The customer will remain where they are.”',
      '“OBJECTION!” The customer puts the foot down again.',
      '“One step was enough. The court has seen you walk.”',
    ],
  },

  // A fright may have cured him: a “hic!” belongs only in `enter`, `again.*`, `habit` and `stool`.
  'cust:hiccup': {
    enter: [
      '“Good m… hic!” His hat jumps up and says the rest.',
      '“Sorry. And sorry about the next one.”',
    ],
    'again.dear': ['“Your price frightened me for a week. It was wonderful. Hic!”'],
    'again.cheap': ['“I told everybody about you. Hic! It took all day.”'],
    'again.left': ['“I’ve never been here. Hic!” You know that hic.'],
    'again.family': ['“We’re back. Me and… wait. Hic! There it is.”'],
    back: [
      '“Stand back! No, sorry, I’ll stand back.”',
      'He holds his breath and walks. He walks as far as it lasts.',
      '“I’m not going. I’m making room for the next one.”',
      'He drinks a glass of tea upside down. He goes to dry his sleeve.',
      '“Sorry. That one was only walking.”',
    ],
    habit: [
      '“Hic!” He lands farther away and apologises to the carpet.',
      '“Hic!” The hat comes down where he was standing.',
      '“I think it’s gone. I really think it’s… hic!”',
      '“I’m perfectly f… hic! …ine,” he says, from over there.',
      '“Hic! Sorry. That wasn’t a no.”',
    ],
    home: [
      '“Nothing pushed me this time. I wanted to come back.”',
      '“It’s quiet. Don’t say that it’s quiet!”',
      'He arrives holding his hat on with both hands, in case.',
    ],
    low: [
      '“It’s a lovely price. It isn’t frightening at all. Sorry.”',
      '“Could you say it more suddenly?”',
    ],
    high: [
      '“Is that the price, or are you trying to help?”',
      '“That was close! Now say it from behind the curtain.”',
      'His hat jumps at the price. That time, it was only the hat.',
    ],
    absurd: [
      '“Sorry,” he says. “No. YOU should be sorry.”',
      'He screams. Then everybody waits, to see if that was all.',
      'For the first time in his life, he forgets to apologise.',
    ],
    door: [
      '“Please don’t frighten me now. Or do. I can’t decide.”',
      'He holds on to the door frame. He is thinking of the next one.',
    ],
    shake: [
      '“Was that you or me?” You do not know, either.',
      '“Hold tight. I can’t promise anything.”',
    ],
    gone: [
      '“Sorry!” he calls from the corner. “Sorry!” from the next one.',
      'He is gone. Now and then, you see a hat above the wall.',
    ],
    sold: [
      '“Wrap it well, please. It has to go home with me.”',
      '“I’ll take it! Quick, while I can finish a sentence.”',
      'He pays, says thank you, and says sorry for the thank you.',
    ],
    soft: [
      '“Wait.” Everybody waits. “It’s gone. I could kiss that price.”',
      'He waits for the next one. It does not come. His hat lies down.',
    ],
    stool: [
      '“Hic!” You jump, and say the whole thing again.',
      '“I’m cured. That one was on purpose.”',
      '“Hic! Sorry. I’d been saving that one for you.”',
    ],
  },

  'cust:hurry': {
    enter: [
      '“I should’ve left by now,” he says, coming in.',
      '“Goodmorninghowmuchgoodbye.”',
    ],
    'again.dear': ['“I paid so fast that I only read the price at home.”'],
    'again.cheap': ['“I told the whole street about you. I shouted it, going past.”'],
    'again.left': ['“Never been here. No time. New carpet? Nice carpet. No time.”'],
    'again.family': ['“I’ve kept three minutes for you. For SITTING.”'],
    back: [
      'His watches disagree. He goes with the faster one.',
      '“I must…” He has no time for the rest of it.',
      '“I’ll look at it from here. It’s on my way out.”',
      '“I’m late.” “For what?” “For all of it.”',
      '“Keep talking! I’ll hear the end tomorrow!”',
    ],
    home: [
      '“I’ve been round the block. Anything new?”',
      'He is back at the counter. His scarf is still leaving.',
      '“I saved four seconds outside. I’ll spend them here.”',
    ],
    low: [
      '“Fine. Good. Yes. What is it?”',
      '“Cheap, good, wrap it. Why aren’t you wrapping it?”',
    ],
    high: [
      '“I haven’t got time for a number that long.”',
      '“Could you say it faster? It might be less.”',
      '“For that, I could buy an hour.” He thinks about the hour.',
    ],
    absurd: [
      'He stands still. His scarf has never hung down before.',
      '“Say that again. Slowly.” It is a word he has only read.',
      'Both his watches stop to look.',
    ],
    door: [
      '“I’m leaving in three. Two. Two. Two.”',
      'He runs on the spot in the doorway, to save time.',
    ],
    shake: [
      '“Shake faster. I have another hand at four.”',
      'He turns your hand over, to see what time it is on you.',
    ],
    gone: [
      '“No time to be angry! I’ll write!”',
      'He leaves through the door. It was nearly open.',
    ],
    sold: [
      'He unwraps it before you have finished wrapping it.',
      '“That’s the longest I’ve ever been anywhere.”',
      'The money comes flying back from the corner. It is exactly right.',
    ],
    soft: ['“I’ve been standing here for a whole minute. Is this what it’s like?”'],
    stool: [
      '“Take your time. I’ve saved you some of mine.”',
      '“Go on, you’ve got ages. You’ve got nearly a minute.”',
      'He is holding on to the big hand of your clock.',
    ],
  },
}
