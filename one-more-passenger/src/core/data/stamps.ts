/**
 * The stamps of the album: one for each feat and each oddity. What wins them is in `album.ts`; here is only what is printed. Their order is that in the book.
 * A stamp that is not there yet shows its silhouette and `hint`; a `secret` one only the hint, and that is vaguer.
 */
export interface StampDef {
  id: string;
  page: PageId;
  name: string;
  /** Printed below it once it has been won. */
  line: string;
  hint: string;
  secret?: true;
}

export type PageId = 'stop' | 'dough' | 'inside' | 'city' | 'last';

/** One for each act, by the id of the act, and one for the end. `title` is painted on top. */
export const PAGES = [
  { id: 'stop', title: 'The Stop', about: 'Door, hand, queue' },
  { id: 'dough', title: 'The Belly', about: 'Mostly air' },
  { id: 'inside', title: 'Inside', about: 'And inside that' },
  { id: 'city', title: 'The City', about: 'All of it' },
  { id: 'last', title: 'Last Stop', about: 'Check your seat' },
] as const satisfies readonly { id: PageId; title: string; about: string }[];

export const STAMPS = [
  // Act I
  { id: 'hello', page: 'stop', name: 'Excuse Me', line: 'One more fits. One more always fits.', hint: 'Push somebody.' },
  { id: 'bang', page: 'stop', name: 'Everybody Out', line: 'Nobody was hurt. The neighbour has a new door.', hint: 'One more. And one more. And one.' },
  { id: 'bless', page: 'stop', name: 'Bless You', line: 'One of them hiccuped. All of them got off.', hint: 'Fill up around somebody who hiccups.' },
  { id: 'hair', page: 'stop', name: 'By a Hair', line: 'The scream had one breath left. So had the driver.', hint: 'They scream. Not yet. Not yet. Now!' },
  { id: 'streak', page: 'stop', name: 'Twenty-One', line: 'All of them perfect. The dealer has got off.', hint: 'Twenty-one perfect ones in a row.' },
  { id: 'nobody', page: 'stop', name: 'Off We Go', line: 'He pulled the cord five times. Nobody wanted to be nobody.', hint: 'Pull the cord before anybody is in. Insist.' },
  { id: 'cat', page: 'stop', name: 'Private Hire', line: 'For the cat. It did not say thank you.', hint: 'Somebody small would like to go alone.', secret: true },
  { id: 'pigeons', page: 'stop', name: 'Accounts Department', line: 'They took every coin and left a feather as a receipt.', hint: 'Do not shoo the pigeons. Just look.' },
  { id: 'wrong-bus', page: 'stop', name: 'Wrong Bus', line: 'Somebody got off. Nobody knew that this was possible.', hint: 'A small voice needs a moment of peace.', secret: true },
  { id: 'not-you', page: 'stop', name: 'Not You. Not You.', line: 'He tried everybody in the queue and took the first one.', hint: 'Pick them up. Put them back. Be difficult.' },
  { id: 'window', page: 'stop', name: 'Doors Are for Tourists', line: 'All of them came in elsewhere. The door felt left out.', hint: 'Shove eight in, and none through the door.' },
  { id: 'hundred', page: 'stop', name: 'One Hundred', line: 'The sign says fourteen seats. The sign is aboard, too.', hint: 'A hundred people. In that.' },
  // Act II
  { id: 'pfft', page: 'dough', name: 'Pardon', line: 'It was the upholstery.', hint: 'Press the air out by hand.' },
  { id: 'tuba', page: 'dough', name: 'The Tuba', line: 'Three villages have closed their windows.', hint: 'Knead the air together. Then let it all go.' },
  { id: 'pocket', page: 'dough', name: 'Corner Pocket', line: 'Past the auntie, off the wall and up the pipe.', hint: 'Send air flying straight into a vent.' },
  { id: 'cork', page: 'dough', name: 'A Good Year', line: 'The cork has not come down yet.', hint: 'A ship has lost its champagne cork.' },
  { id: 'sting', page: 'dough', name: 'Three to the Wasp', line: 'It says that it was self-defence.', hint: 'Let the wasp win. Three times at one stop.' },
  { id: 'bridge', page: 'dough', name: 'Duck!', line: 'The bridge lost some paint. The auntie on the roof did not.', hint: 'Get under the low bridge, flat.' },
  { id: 'relief', page: 'dough', name: 'Management', line: 'They left without you. You were not missed.', hint: 'Do nothing. Let the conductors do it.' },
  { id: 'pin', page: 'dough', name: 'Held by a Pin', line: 'The pin gave its life. It was four for a coin.', hint: 'Something small should hold the bus together.' },
  { id: 'set', page: 'dough', name: 'The Full Set', line: 'One of each. The cat is not in the mood for a photograph.', hint: 'All kinds of people in one bus. The brass band, too.' },
  { id: 'teams', page: 'dough', name: 'The Derby', line: 'Eleven against eleven. The referee is under a seat.', hint: 'One football team is only half a match.' },
  { id: 'air', page: 'dough', name: 'Only Air', line: 'It was not the people. It was what was between them.', hint: 'Burst on nothing at all.' },
  { id: 'two-thousand', page: 'dough', name: 'Two Thousand', line: 'The tailor wants a photograph. Nobody will believe him.', hint: 'Two thousand. The tailor is trying.' },
  // Act III
  { id: 'dive', page: 'inside', name: 'There Is a Bus in Here', line: 'The same driver. A smaller hat.', hint: 'Somebody is calling from inside.' },
  { id: 'third', page: 'inside', name: 'And in There, Another', line: 'It is buses all the way down.', hint: 'Go in. Then go in again.' },
  { id: 'domino', page: 'inside', name: 'Domino', line: 'The small one went bang. The big one agreed.', hint: 'A small bang in a very tight place.' },
  { id: 'popcorn', page: 'inside', name: 'Popcorn', line: 'Pop. Pop. Pop. Somebody had brought salt.', hint: 'Three small bangs before the big door shuts.' },
  { id: 'shelf', page: 'inside', name: 'Left Luggage', line: 'Ten parcels. One of them is humming.', hint: 'Take ten parcels for a ride.' },
  { id: 'tube', page: 'inside', name: 'Speak Up', line: 'He shouted "Go!" into a pipe. Upstairs, somebody went.', hint: 'Leave the stop without coming up.' },
  { id: 'lost', page: 'inside', name: 'Lost Property', line: 'Two gloves, one umbrella, and now a knee.', hint: 'Do not pick it up. Then again. And again.' },
  { id: 'wakes', page: 'inside', name: 'It Lives Here', line: 'He pushed eleven people through a sleeping cat.', hint: 'There is a cat in the door. So what.', secret: true },
  { id: 'match', page: 'inside', name: 'By Ear', line: 'Perfect, in the dark. They clapped in the wrong direction.', hint: 'Blackout. Hit it perfectly, four times.' },
  { id: 'tight', page: 'inside', name: 'Vacuum Packed', line: 'Opens with a sigh. Keep away from children.', hint: 'Fold a small bus that cannot get any fuller.' },
  { id: 'yoyo', page: 'inside', name: 'In and Out', line: 'He had left the stove on. He had not. He had.', hint: 'Ten dives at one stop. Nobody knows why.' },
  { id: 'fifty', page: 'inside', name: 'A Whole Town', line: 'Fifty thousand. The town has not noticed yet.', hint: 'Fifty thousand, neatly folded.' },
  // Act IV
  { id: 'sway', page: 'city', name: 'Sea Legs', line: 'Everybody to the left. No. Everybody to the other left.', hint: 'Shove with the ferry until it really sways.' },
  { id: 'rug', page: 'city', name: 'Who Took the Rug?', line: 'He was standing on it. That was his whole plan.', hint: 'Be late for the carpet.' },
  { id: 'presto', page: 'city', name: 'Presto', line: 'The drummer has four arms now. Nobody asks.', hint: 'Make the band play as fast as it can.' },
  { id: 'quiet', page: 'city', name: 'Shh', line: 'Seventy thousand, and nobody woke up. They have an exam.', hint: 'Empty the campus. On tiptoe.' },
  { id: 'soap', page: 'city', name: 'Where Did He Go?', line: 'Out again like a fish. Five times. The fish is tired.', hint: 'Lose your grip in the bathhouse. A lot.' },
  { id: 'crest', page: 'city', name: 'All Rise', line: 'Four laps. They have forgotten who was playing.', hint: 'Hold the stadium until the wave comes for the fourth time.' },
  { id: 'shift', page: 'city', name: "Six O'Clock", line: 'A whole shift in one doorway. They were very punctual.', hint: 'Not one more fits before the whistle.' },
  { id: 'approved', page: 'city', name: 'Approved', line: 'Nine stamps on one forehead. He may board nine times.', hint: 'Nine stamps before a single shove.' },
  { id: 'lag', page: 'city', name: 'Local Time', line: 'It is now. For the first time in days.', hint: 'Get an airliner to breathe with you.' },
  { id: 'boing', page: 'city', name: 'The Eighth Floor', line: 'There are seven. He wanted to be sure.', hint: 'Fold one floor too many.' },
  { id: 'oops', page: 'city', name: 'That Was a Stadium', line: 'It is all over the road, and it is still singing.', hint: 'Lose twenty thousand people at once.' },
  { id: 'pilot', page: 'city', name: 'It Knows the Way', line: 'Nobody said where to. The bus knew a place.', hint: 'You need not decide everything yourself.', secret: true },
  // The end
  { id: 'all-but-one', page: 'last', name: 'All but One', line: '999,999. He has counted twice.', hint: 'Everybody. Nearly.' },
  { id: 'cord', page: 'last', name: 'No Driver', line: 'The cord was pulled. Nobody was there to hear it.', hint: 'One old habit, one last time.', secret: true },
  { id: 'after-you', page: 'last', name: 'After You', line: 'There was nobody in front of him. He let them go first.', hint: 'Let somebody wait who never had to.', secret: true },
  { id: 'cold-feet', page: 'last', name: 'Second Thoughts', line: 'Back on the pavement. From here it looks bigger.', hint: 'Not yet. Put him down again.', secret: true },
  { id: 'gently', page: 'last', name: 'With Feeling', line: 'The last one, and right on the beat.', hint: 'The very last shove deserves some care.' },
  { id: 'million', page: 'last', name: 'Everybody', line: 'There is room for one more, if you know somebody.', hint: 'One million.' },
] as const satisfies readonly StampDef[];

export type StampId = (typeof STAMPS)[number]['id'];

/** What the book itself says. */
export const ALBUM = {
  /** Under the stamps while none is pointed at. */
  idle: 'Point at a stamp: it tells how you get it.',
  empty: 'Nothing here yet. Push somebody.',
  /** Pages of an act that has not begun. */
  /** Pages of acts that have not begun, from the second chapter on: what is the matter with them, and when they open. */
  shut: ['These pages are stuck together', 'Somebody sat on these', 'Tea. All over this one', 'Not even we have read this'],
  shutLine: ['They open at 100 people.', 'They open at 2,000 people.', 'They open at 50,000 people.', 'They open when everybody is in.'],
  /** Where a stamp comes from before anybody kept a book. */
  old: 'Long ago',
  secret: 'Secret',
  after: (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    return m < 1 ? 'In the first minute' : m < 60 ? `After ${m} min` : `After ${Math.floor(m / 60)} h ${m % 60} min`;
  },
  count: (found: number, of: number): string => `${found} of ${of}`,
  /** On the last page: from so many on. */
  tally: [
    [0, 'Empty. Like the bus at four in the morning.'],
    [1, 'It is a start. So was the first passenger.'],
    [10, 'People have been hired for less.'],
    [20, 'The driver says that he had more. He had not.'],
    [30, 'Half of them are proud moments. Guess which half.'],
    [42, 'There are easier hobbies. Stamps, for example.'],
    [53, 'One is missing. It is always one.'],
    [54, 'Full. One more would fit.'],
  ] as readonly (readonly [number, string])[],
} as const;
