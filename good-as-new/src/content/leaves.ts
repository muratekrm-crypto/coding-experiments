/**
 * The lower half of every leaf of the calendar on the wall, from Monday 26 September to New Year's Eve:
 * what there is to eat, and something to think about while you wait for the tea. One leaf a day and none
 * twice, because whoever tears them off reads them. They belong to their date and not to what happens in
 * the shop: the calendar was printed the winter before, by somebody whose wife has a quince tree.
 */
export type LeafText = readonly [dish: string, says: string];

export const LEAVES: readonly LeafText[] = [
  // 26 September. The last of the heat.
  ['Lentil soup, rice, grapes', 'Whoever hurries drinks his tea twice: once hot, once off his shirt.'],
  ['Beans with butter, pickles', 'A borrowed spanner has long legs.'],
  ['Stuffed peppers, yoghurt', 'Ask the price before you sit down and the news after.'],
  ['Okra, tomatoes, bread', 'The road is as long as your worst tyre.'],
  ['Meatballs, potatoes', 'He who knows everything has never opened a gearbox.'],
  ['Whatever is left', 'A good neighbour knocks. A better one brings soup.'],
  ['Chicken, rice, more rice', 'On Sundays even a donkey walks slower.'],

  // 3 October
  ['Chickpeas, onion salad', 'The cranes are leaving. Take the washing in.'],
  ['Aubergine, somehow', 'Tea goes cold only for the one who talks.'],
  ['Spinach, an egg on top', 'Nobody looks for what he has in his other hand.'],
  ['Dumplings, garlic, no visitors', 'What you lift with your back you pay with your back.'],
  ['Fish, if there was any', 'The man who sells umbrellas prays too.'],
  ['Soup of yesterday’s fish', 'A wheel has no front. Neither has an excuse.'],
  ['Breakfast, until four', 'Rest. Rust doesn’t, but you may.'],

  // 10 October. The quinces are ripe.
  ['Rice, chickpeas', 'Whoever counts his screws twice goes home once.'],
  ['Cabbage, stuffed', 'A dry road makes everybody a good driver.'],
  ['Lentils, lemon', 'Say it was the cat, and you feed a cat for ten years.'],
  ['Potatoes, sausage', 'Cheap glue remembers nothing.'],
  ['Quince in syrup', 'The quinces are ripe. Careful under the tree.'],
  ['Lamb with quince', 'Whoever lends his ladder learns to wait on the roof.'],
  ['Quince, baked', 'Sleep in. The cockerel has been told.'],

  // 17 October
  ['Beans, a quince after', 'A full tank has many friends.'],
  ['Soup of seven vegetables', 'Storm of the swallows. Whoever is late now walks.'],
  ['Rice with quince', '“Once more round,” said the man, and bought two bolts.'],
  ['Quince, again', 'A lie runs on four tyres and carries no spare.'],
  ['Meatballs in quince sauce', 'The printer’s wife has a quince tree.'],
  ['Bread, cheese, jam (guess)', 'Who pays at once is remembered. So is who doesn’t.'],
  ['Whatever your mother makes', 'Visit somebody old. Bring something soft.'],

  // 24 October. Rain.
  ['Red lentil soup, toast', 'Rain finds the hole you have forgotten.'],
  ['Leek with carrots, bread', 'Who patches well buys late. Who patches badly buys twice.'],
  ['Beans, and beans tomorrow', 'Two mechanics, three opinions, one screw left over.'],
  ['Beans', 'Nobody has ever thanked the gutter.'],
  ['Fish, now that there is some', 'Storm of the fishes. Boats stay in, and so do uncles.'],
  ['Vine leaves, baklava', 'Republic Day. Whoever has a flag hangs it out.'],
  ['Pancakes', 'Nobody has ever regretted a nap out loud.'],

  // 31 October
  ['Pumpkin in syrup, walnuts', 'Abroad they put candles in them today. We eat them.'],
  ['Leek, leek soup', 'Storm of the small birds. Leave some crumbs.'],
  ['Rice, and what the leek left', 'Whoever oils everything slips on something.'],
  ['Chestnuts. That’s all', 'Good tyres belong under the people you love.'],
  ['Fish with rocket', 'A horn is not a brake.'],
  ['Tripe soup, vinegar', 'Buy the big one and you’ll need the small one.'],
  ['Grandmother decides', 'Air the house. Air the car. Air the uncle.'],

  // 7 November
  ['Cabbage soup', 'South wind: headaches, lost hats, bad bargains.'],
  ['Cabbage', 'The hat is at the neighbour’s.'],
  ['Lentils with noodles', 'A new tyre squeaks from pride, an old one from fear.'],
  ['Rice, beans', 'At five past nine everybody stands still.'],
  ['Fish soup', 'Say thank you to whatever starts in the cold.'],
  ['Meat pasty, ayran', 'Kind words won’t straighten a wing. But say them first.'],
  ['Breakfast, twice', 'Don’t wash the car. It would rain, out of spite.'],

  // 14 November
  ['Chickpeas, sausage', 'Every Monday is somebody’s first.'],
  ['Quince (we found more)', 'The ram goes to the ewes. No further details.'],
  ['Quince', 'You can’t hurry paint. People have tried.'],
  ['Quince jam, bread, quince', 'The printer apologises for the quinces.'],
  ['Anchovies, onions', 'If it rattles, be glad. It is still there.'],
  ['Something from the cart', 'A hot engine and a hot head: wait with both.'],
  ['Tea, biscuits, neighbours', 'A good guest leaves before the second yawn.'],

  // 21 November. Cold.
  ['Trotter soup, garlic', 'In fog everybody is alone on the road. Slowly, neighbour.'],
  ['White beans, pickles', 'He looked for the noise for a week, and it was his keys.'],
  ['Spinach with rice', 'A quiet engine and a quiet child: go and look.'],
  ['Rice pudding, cinnamon', 'Teachers’ Day. Give one a ring.'],
  ['Fish, lemon, a second fish', 'Put a blanket over what has to start tomorrow.'],
  ['Chestnuts on the stove', 'First snow counts double. So does the first dent.'],
  ['Soup, on the stove all day', 'Nobody quarrels with his feet on a warm stove.'],

  // 28 November
  ['Dried beans, dried meat', 'A short day needs a long lamp.'],
  ['Cabbage rolls, forty of them', 'Count the rolls before you count the guests.'],
  ['Thirty-eight cabbage rolls', 'Somebody was hungry. Don’t ask.'],
  ['Lentil soup', 'Thirty leaves to go. The tree has none, and stands.'],
  ['Fish', 'The Seven Sisters go down early. Shut the henhouse.'],
  ['Meatball soup', 'Whoever still whistles hasn’t finished.'],
  ['Pancakes with spinach', 'Put something warm by the door. A cat will know.'],

  // 5 December
  ['Black cabbage, maize bread', 'What falls behind the bench falls for ever.'],
  ['Rice, chickpeas, hope', 'A lock is there for honest people. The others know.'],
  ['Leek in olive oil', 'Snow chains belong in the boot. Not under the bed.'],
  ['Soup for a cold', 'Black winter begins. Speak softly to your battery.'],
  ['Anchovies. All of them', 'Nobody saw it? The pigeon saw it.'],
  ['Potato, butter, salt', 'He got it cheap. It has been telling everybody since.'],
  ['Cake from the baker’s', 'One hour without a noise. Try it.'],

  // 12 December
  ['Red cabbage, sausage', 'To reach the bolt, make friends with the bracket.'],
  ['Noodles with walnuts', 'The shortest way goes past the tea house.'],
  ['Lentils, vinegar', 'Ice doesn’t read number plates.'],
  ['Stuffed onions', 'Cry into the onions. Nobody asks.'],
  ['Bonito, if you’re lucky', 'Who shares his flask owns half the queue.'],
  ['Beans, this time with meat', 'A spare wheel without air is a hat.'],
  ['Semolina pudding', 'Ring your mother before she rings you.'],

  // 19 December
  ['Lentil soup, lemon', 'Winter starts on Wednesday. Nobody has told it.'],
  ['Chickpeas', 'Learn one thing today. A small one will do.'],
  ['Pomegranates, walnuts', 'The longest night. From here on it’s downhill.'],
  ['Soup from the big pot', 'Forty days of cold begin. That’s one done.'],
  ['Fish, indoors', 'A bald tyre dreams of summer.'],
  ['Dumplings from scratch', 'Cold hands? Work. Cold heart? Visit.'],
  ['Chicken, rice, chestnuts', 'Somewhere they give each other socks today.'],

  // 26 December. Snow, and no leaf after this block.
  ['Soup, soup, bread', 'Snow hides the road and shows the visitor.'],
  ['Beans with butter, pickles', 'What comes round has been somewhere.'],
  ['Stuffed peppers from the jar', 'Old friends and old bolts: warm them first.'],
  ['Whatever was put by', 'Some noises only want to be asked.'],
  ['Leftovers, washed down', 'Finish it or forgive it. The year is closing.'],
  ['Turkey, tangerines, nuts', 'Last leaf. Ask at Topaç Tyres for a new block.'],
];
