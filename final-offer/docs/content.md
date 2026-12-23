# Final Offer: content tables

The single source for everything that has a name in the game. `design.md` explains the rules and the reasons; this file says exactly what exists and what it does. Numbers are **starting values**: whoever changes one in the data changes it here in the same commit.

How to read an effect line:

| Word | Meaning |
|---|---|
| **+40** | adds 40 coins (Monday's value). Inflation and every multiplier so far apply to it; the card always shows the result |
| **×1.4**, **−20%** | multiplies the price, and with it the worth of all your later words |
| **2 back**, **2 closer** | the customer walks 2 tiles toward the door, toward you |
| **Home** | the customer walks all the way to the counter; the price is multiplied by the best number they passed, and that number is gone from the carpet |
| **one tile farther** | the homecoming pays what lies one tile beyond the number they bring, whether that one is still there or not: ×2 becomes ×2.5, ×2.5 becomes ×3 |
| **Quick** | takes no bead |
| **Once** | gone after one use, until the next customer |
| **on this string** | until the customer's next move is over |
| **with this customer** | for the rest of the haggle |
| **the rent** | the number the landlord wants from this customer |
| **one more time** | the trick happens again, everything it does; several add up |
| **Grows** | gets stronger at the end of every string you hold it; back to its first value once played |
| **Flipped** | what happens instead when the trick is flipped in a handshake. A trick without this line only moves their feet there; its coins, multipliers and everything else stay silent |
| **glass, onlooker, Doubt, extra** | the four things that pile up around a haggle; see the theme that uses them |

You hold **5 tricks**, and a played or swallowed trick is replaced at once. The first trick you **swallow** (throw away unplayed) on every string is free; any further one takes a bead, and that is a **silent bead**.

Types: **PRICE** (toothed edge), **CHARM** (scalloped edge), **SCHEME** (zigzag edge). Rarity: C common, U uncommon, R rare, S signature.

---

## 1. Tricks (108 + 5 signatures + 3 pieces of junk)

### 1.1 The base set (18): always in the pool

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| special | Special Price | PRICE | C | +25. 1 back. |
| silly | Silly Price | PRICE | C | +60. 2 back. |
| tea | Pour Tea | CHARM | C | 2 closer. If they are already at the counter: +15. |
| sit | Sit, Sit! | CHARM | C | 1 closer. They skip their next move. |
| loss | I Sell at a Loss! | SCHEME | C | −20%. 1 closer. Your next PRICE trick happens one more time. |
| stitch | Look at the Stitching | PRICE | C | Quick. +20. |
| whisper | Lower Your Voice | CHARM | C | 1 closer. +30. |
| friend | For You, My Friend | CHARM | C | Quick. 3 closer. −10%. |
| closing | We Are Closing Early | PRICE | C | +90. 1 back. Takes 2 beads. |
| cousin | My Cousin Sells It for Double | PRICE | C | +20 for each tile they are away. 1 back. |
| hold | Hold This for a Second | CHARM | C | +30. They cannot leave on this string, not even from the doorstep. |
| subject | Change the Subject | SCHEME | C | Quick. A new hand. |
| grounds | Read the Coffee Grounds | SCHEME | C | Quick. Look at the next 3 tricks in your pile and take one. |
| last | Last One in the Bazaar | PRICE | U | ×1.4. 2 back. |
| again | Say It Again | SCHEME | U | Your last trick happens again. |
| walk | Walk With Me | SCHEME | U | They go to tile 3, from wherever they are. |
| thing | One Last Thing | SCHEME | U | Quick. 1 more bead on this string. |
| count | Count It Slowly | PRICE | R | ×1.15 for every time they have come home. 1 back. |

Starting deck (12): Special Price ×4, Silly Price ×2, Pour Tea ×3, Sit, Sit! ×1, I Sell at a Loss! ×1, the shopkeeper's signature ×1.

### 1.2 Doorstep (9): the drama of leaving

*Nobody waits on a doorstep: whoever still stands there after your next trick, leaves.*

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| go | Fine. Go. | SCHEME | C | Quick. 3 back. |
| holding | I Am Holding the Door | PRICE | C | +40. On tile 4 or 5: +120 instead, and they wait one more trick. |
| halfway | Halfway Back | CHARM | C | They come half the way home, rounded up. |
| slam | Slam the Counter | PRICE | C | +50. 2 back. They cannot leave on this string. |
| run | Run After Them | CHARM | C | Home. Takes every bead left on this string. |
| goodbye | Long Goodbye | SCHEME | U | On the doorstep: ×1.6. Then 1 closer. |
| remember | I Will Remember You | SCHEME | U | Quick. The next homecoming counts one tile farther (past the doorstep: ×3, ×4 …). |
| street | The Whole Street Heard | SCHEME | U | Once. With this customer, a shout that brings them back through the door does not end the haggle: they come home and it goes on. |
| out | And Don't Come Back! | SCHEME | R | They go out the door. This last call pays twice as much, half price too. |

### 1.3 Tea House (9): glasses

*A full **glass** holds the customer in place for one step back; then it is empty. Empty glasses stay on the counter.*

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| second | Second Glass | CHARM | C | Quick. 1 closer. 1 glass. |
| never | Never an Empty Glass | CHARM | C | 3 glasses. |
| sugar | Three Sugars | PRICE | C | +25 for each full glass. |
| apple | Apple Tea or Real Tea? | CHARM | C | Choose: 2 closer, or 2 glasses. |
| bill | The Bill for the Tea | PRICE | U | +35 for each empty glass. 1 back. |
| hot | Too Hot to Drink | SCHEME | U | 1 glass. Full glasses hold and do not empty on this string. |
| tray | The Tray Arrives | SCHEME | U | 1 glass for every trick played on this string. |
| refill | Refills Are Free | CHARM | U | Every empty glass is full again. |
| samovar | The Samovar | SCHEME | R | Once. With this customer: 1 glass at the start of every string, and ×1.1 whenever a glass is emptied. |

### 1.4 Tall Tales (9): doubts

*A **Doubt** is a piece of junk in your pile that says "Really?" Playing it takes a bead and removes it. Flipped: 2 back. Doubts go when the customer goes.*

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| sultan | It Belonged to a Sultan | PRICE | C | +120. 2 back. 1 Doubt. |
| paper | There Is a Certificate | SCHEME | C | Quick. Up to 2 Doubts are gone; +40 for each. |
| lie | Would I Lie to You? | CHARM | C | 1 closer, and 1 more for each Doubt around. |
| other | There Is Another Buyer | PRICE | C | +35. If you hold a Doubt, it is gone and this happens two more times. |
| bird | Look, a Bird! | SCHEME | C | Quick. Throw away up to 2 tricks from your hand. Doubts thrown this way are gone. |
| mother | Swear on My Mother | SCHEME | U | Your next PRICE trick happens two more times. 1 Doubt. |
| two | Only Two of These Exist | PRICE | U | ×1.5. 1 back. 2 Doubts. |
| museum | A Museum Called | PRICE | U | +30 for each Doubt around. 1 back. |
| truth | The Truth | SCHEME | R | Once. Every Doubt is gone; ×1.25 for each. |

### 1.5 The Crowd (9): onlookers

*Every **onlooker** at the window adds +5 to each of your PRICE tricks. There is room for 20.*

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| gather | Gather Round! | SCHEME | C | 3 onlookers. |
| speak | Speak Up, I Can't Hear You | PRICE | C | +30. 1 back. 1 onlooker. |
| offer | Somebody Offered More! | PRICE | C | +15 for each onlooker. 1 back. |
| push | No Pushing, Please | CHARM | C | 1 closer for every 2 onlookers. |
| sample | Free Samples | CHARM | C | 2 closer. 2 onlookers. −5%. |
| ooh | The Crowd Says Ooooh | SCHEME | U | +5% for each onlooker. |
| argue | An Argument Breaks Out | SCHEME | U | The onlookers double. |
| faint | Somebody Faints | SCHEME | U | 4 onlookers leave, carrying one of them. Your next PRICE trick happens two more times. |
| auction | Auction! | PRICE | R | Every onlooker bids: ×1.08 each, one after the other. Then half of them leave. |

### 1.6 Patter (9): many tricks on one string

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| another | And Another Thing | SCHEME | C | Quick. 1 back or 1 closer, you choose. |
| dontlet | Don't Let Them Speak | PRICE | C | Quick. +10 for each trick played on this string. |
| fast | Fast Talk | SCHEME | C | Quick. Your next trick is Quick too. |
| before | Before You Answer | CHARM | C | Quick. 1 closer. |
| finished | I Am Not Finished | CHARM | C | 1 closer. 2 more beads on this string. |
| breath | In One Breath | PRICE | U | +30. 1 back. From the fifth trick of a string on: ×1.5 as well. |
| soon | And So On, and So On | SCHEME | U | +5% for each trick played on this string. |
| where | Where Was I? | SCHEME | U | Quick. The trick before this one comes back to your hand. |
| speech | The Speech | SCHEME | R | Every other trick in your hand happens too, left to right. |

### 1.7 Sob Story (9): the price falls first

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| packaging | My Children Eat the Packaging | SCHEME | C | Quick. −10%. 1 more bead on this string. |
| tear | Wipe a Tear | CHARM | C | 2 closer. If the price has fallen with this customer: +40. |
| landlord | The Landlord Is Watching | PRICE | C | +50. 2 back. While the rent is not paid: +100 instead. |
| shoes | Look at My Shoes | CHARM | C | Quick. 1 closer. −5%. |
| grandfather | My Grandfather Made This | PRICE | C | +80. 2 back. No steps if the price fell on this string. |
| after | After All I Lost on This | PRICE | U | +40 for each time the price has fallen with this customer. 1 back. |
| free | Take It, It's Free! | SCHEME | U | −50%. The next homecoming multiplies twice. |
| bottom | Rock Bottom | SCHEME | U | If the price is below what the goods are worth: ×4. |
| broken | A Broken Man | SCHEME | R | Once. With this customer, whenever the price falls, it then rises by three times as much. |

### 1.8 Long Silence (9): waiting and holding

*A bead spent on swallowing a trick is a **silent bead**. This theme makes nothing worth something.*

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| eyebrow | Raise One Eyebrow | PRICE | C | +20. Grows by 30. |
| sip | A Long Sip | CHARM | C | 1 closer. Grows by 1. |
| window | Look Out of the Window | SCHEME | C | Every bead left on this string passes in silence; +35 for each. |
| polish | Polish Something | SCHEME | C | Quick. Every trick in your hand that grows, grows now. |
| hm | Hm. | SCHEME | U | ×1.1. Grows by 0.15. |
| stare | The Stare | PRICE | U | +30 for each silent bead with this customer. 1 back. |
| sink | Let It Sink In | SCHEME | U | Quick. On this string, every silent bead is ×1.15. |
| whoever | Whoever Speaks First Loses | CHARM | U | 1 closer for each silent bead with this customer. |
| between | A Silence Between Friends | SCHEME | R | Once. With this customer, a silent bead repeats the last trick you played. |

### 1.9 Throw It In (9): extras

*Every **extra** lying beside the goods adds +15 each time the customer comes home.*

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| throwin | And I'll Throw In This | SCHEME | C | Quick. 1 extra. |
| gift | A Little Something for You | CHARM | C | 2 closer. 1 extra. |
| three | Two for the Price of Three | PRICE | C | +25 for each extra. 1 back. |
| box | The Box Is Also for Sale | PRICE | C | +40. 1 back. 1 extra. |
| batteries | Batteries Not Included | SCHEME | C | Quick. Take back an extra: 2 more beads on this string. |
| set | Now It Is a Set | SCHEME | U | +10% for each extra. |
| wrap | Wrap It All Up | CHARM | U | 2 extras. They cannot leave on this string. |
| drawer | Empty the Drawer | SCHEME | U | 5 extras. Takes 2 beads. |
| everything | Everything Must Go | SCHEME | R | Every other trick in your hand becomes 2 extras and is gone until the next customer. |

### 1.10 The Grip (9): the handshake

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| firm | A Firm Handshake | SCHEME | C | 1 closer. With this customer, the first break holds. |
| pat | A Pat on the Back | CHARM | C | 2 closer. Flipped: 3 closer, +40. |
| eye | Look Them in the Eye | PRICE | C | +30. 1 back. Flipped: ×1.25, no steps. |
| more | One More Shake | SCHEME | C | 1 closer. Flipped: this shake pays twice as much. |
| arms | Long Arms | SCHEME | U | Quick. Once. You can reach one tile farther with this customer. |
| both | With Both Hands | PRICE | U | +40. 1 back. Flipped: +40, no steps, and every later shake of this handshake pays 10% more. |
| shakeon | Shake on It! | SCHEME | U | They come to tile 2, from wherever they are, and you take their hand. |
| congrats | Congratulations on Your Purchase | PRICE | U | +20. Flipped: ×1.1 for each shake so far, no steps. |
| neverlet | Never Let Go | SCHEME | R | Once. In this handshake every shake that holds pays on the whole price, not on the price you shook on. |

### 1.11 The Cousin (9): the same again

| id | Name | Type | R | Effect |
|---|---|---|---|---|
| talkto | Talk to My Cousin | CHARM | C | 1 closer. A copy of your last trick comes to your hand. |
| same | Same Thing, Different Shop | PRICE | C | +25, and +25 more for each one already played on this customer. 1 back. A copy of it goes into your pile. |
| family | Family Discount | SCHEME | C | −10%. Your next trick happens one more time. |
| uncle | Ask My Uncle | PRICE | C | Your last PRICE trick happens again, without steps back. |
| looks | He Looks Just Like Me | SCHEME | U | Quick. Choose a trick in your hand; you now have two of it. |
| eleven | I Have Eleven Cousins | SCHEME | U | 3 copies of your last trick go into your pile. |
| whole | The Whole Family Is Here | CHARM | U | 1 closer, and 1 more for each trick you have played at least twice on this customer. |
| wedding | The Cousin's Wedding | PRICE | U | +25 for each copy made with this customer. 1 back. |
| brother | The Twin Brother | SCHEME | R | Once. With this customer, the first trick of every string happens one more time. |

*Copies last until the customer is gone.*

### 1.12 Signature tricks and junk

| id | Name | Type | Whose | Effect |
|---|---|---|---|---|
| come | Come Back, My Friend! | CHARM | Rıfat | 4 closer. |
| onthehouse | On the House | CHARM | Nazlı | Once. 3 closer. 3 glasses. |
| unroll | Unroll Another One | SCHEME | Feride | Once. The carpet gets one tile longer (×3), and they step onto the last tile. |
| genuine | Absolutely Genuine | PRICE | Mümtaz | Once. The price doubles. 3 Doubts. |
| intermission | Intermission | SCHEME | The Prompter | Once. Quick. One more string of 3 beads at the end, and a new hand. |

| id | Name | Where it comes from | Effect |
|---|---|---|---|
| doubt | Really? | Tall Tales | Takes a bead. Gone after. Flipped: 2 back. |
| plate | Another Plate | the Matriarch feeds you | 1 closer. Takes 2 beads. Gone after. Flipped: 1 closer. |
| lostreceipt | Lost Receipt | some night encounters | Quick. −5%. Gone after. |

---

## 2. Customers (40)

Every customer has a **first tile** (0 unless noted: Miss Just-Looking 3, the Critic and the Gambler 2, the Man on the Phone and the Contrarian 1), a **habit** (always visible, acts at the end of a string unless it says otherwise), a **soft spot** (touch it, still make the sale, and they take a stool in your shop) and a **gift** (what they do for you from that stool). Beads are 4 strings of 3 unless noted.

### 2.1 Ordinary customers (30)

| # | id | Customer | From | Habit | Soft spot | Gift |
|---|---|---|---|---|---|---|
| 1 | looker | **Miss Just-Looking** | Mon | Every move: 1 back. | Bring her home 2 times. | The first time each customer would walk out, they stop on the doorstep. |
| 2 | phone | **The Man on the Phone** | Mon | His wife's orders take turns: "Come home!" 3 back. "Fine, buy it!" 2 closer. | Get him to the doorstep once. | Whenever a customer reaches the doorstep: ×1.2. |
| 3 | half | **Mr. Half-Price** | Mon | Your PRICE tricks bring half the coins. Every move he walks half the way back to you, rounded up. | Lower the price yourself once. | Your PRICE tricks add half as much again. |
| 4 | contra | **The Contrarian** | Mon | After every move he changes direction: closer means back, back means closer. | Bring him home with a PRICE trick. | The first number each customer brings home counts one tile farther. |
| 5 | napper | **The Napper** | Mon | Sleeps through two moves; on the third he wakes with a jump: 4 back. | Take his hand before he ever wakes. | Every customer sleeps through their first move. |
| 6 | critic | **The Critic** | Mon | If your last two tricks were the same type: 2 back. If not: 1 closer. | PRICE, CHARM and SCHEME on one string. | Whenever your last three tricks are three different types: ×1.2. |
| 7 | gambler | **The Gambler** | Mon | Flips the top trick of your pile: PRICE ×1.3, CHARM 2 closer, SCHEME 2 back. | Hold 2 risky shakes. | Every risky shake pays 15% more. |
| 8 | auntie | **Auntie Pockets** | Mon | Every move she pockets the trick on the left of your hand, and it works on her: she takes its steps (nothing else in it happens). When she comes home she has to empty her pockets: everything is back in your hand (in a handshake: in the pile). | Let her pocket 3. | Tricks you swallow for free go into her pocket until the customer is gone, and you may swallow 2 for free on every string. |
| 9 | kid | **The Kid With One Coin** | Mon | He has one coin, and that is the price, so he can never pay the rent: the landlord looks at him, looks at the biscuit, and wants nothing: no rent, no biscuit. Every number he brings home and every risky shake is worth a favour. | Sell to him. | After every sale: 1 favour. |
| 10 | shy | **The Shy One** | Mon | Starts on the doorstep, behind a plant. PRICE tricks push 1 step more. Every move: 1 closer. | Bring him home; from then until you take his hand, never past tile 3. | Customers start on tile 2. |
| 11 | poet | **The Poet** | Tue | Two tricks in a row of the same type rhyme: ×1.1. A string without a rhyme: 2 back. | Three of one type in a row. | Two tricks in a row of the same type: +8%. |
| 12 | parrot | **The Lady With the Parrot** | Tue | The parrot repeats your last trick. | Let the parrot bring her home. | With every customer, the parrot repeats the last trick of the first string. |
| 13 | strong | **The Strong Man** | Tue | You can take his hand up to tile 4, but he does not let go: 3 risky shakes before you may say "Sold". Every move: 1 back. | Hold all 3. | You can reach one tile farther. |
| 14 | gloves | **The Man in White Gloves** | Tue | Shakes hands only at the counter. Every risky shake pays 40% more. Every move: 1 back. | Two risky shakes without a break. | Shakes that nobody can lose pay 15% instead of 5%. |
| 15 | seer | **The Fortune Teller** | Tue | Names the type of the next string's first trick. Right: ×1.25. Wrong: 2 back. | Make 3 of her visions come true. | You always see the next trick in your pile (in a handshake, only before the first shake). |
| 16 | tax | **The Tax Inspector** | Tue | 1 back for each PRICE trick on that string. | A whole string without a PRICE trick. | Every evening: 1 favour for each customer who paid the rent that day. |
| 17 | guide | **The Tour Guide** | Tue | Follows a printed route, shown from the start: tile 4, tile 1, tile 5, tile 2. | Be on the right tile before she says so, twice. | Once with every customer, you may send them to tile 3. |
| 18 | judge | **The Retired Judge** | Tue | "Objection!" Every fourth trick does nothing. Every move: 1 back. | Have him strike down a trick that would have cost you something. | The second move of every customer is struck down. |
| 19 | hiccup | **The Hiccupper** | Tue | After the second trick of every string: hic! 1 back. A fright cures him (the price doubles at once). | Cure him. | Every sixth trick happens one more time. Hic! |
| 20 | hurry | **The Man in a Hurry** | Tue | Six strings of 2. Every move: 1 back. | Have him at the counter when the last string starts. | The first string has 2 more beads. |
| 21 | painter | **The Painter** | Wed | The first time he stands on a tile: ×1.12 ("Hold that light!"). Every move: 1 back. | Stand him on all six tiles. | The first time each customer stands on tile 3, and on tile 4: ×1.1. |
| 22 | general | **The General** | Wed | Shows his whole battle plan: 2 back, 3 closer, 3 back, 4 back. | Bring him home on a string that was planned as a retreat. | The first move that would push a customer back brings them closer instead. |
| 23 | couple | **The Couple Who Disagree** | Wed | Two people, two places. Your tricks move her and him in turn. They come home when both are at the counter; you need both within reach; if one walks out, both do. Every move: the one who is farther away takes 1 back. | Have them on the same tile (not the counter) when a string ends. | CHARM tricks bring customers 1 step closer still. |
| 24 | parents | **The Parents With the Sleeping Baby** | Wed | If one PRICE trick raises the price by half or more, the baby wakes: 3 back. | Reach twice the rent without waking the baby. | The first PRICE trick of every string pushes nobody back. |
| 25 | story | **The Storyteller** | Wed | Two strings of 6, and you hold 7 tricks. At the end of each: 4 back. | 5 different tricks on one string. | You hold 1 more trick. |
| 26 | waiting | **The Man Waiting for His Wife** | Wed | Nobody knows when she comes: after 3, 4, 5 or 6 strings, odds shown. His move: he looks at the clock. | Still be haggling when she walks in. | When the last bead falls, there is one more string of 2. |
| 27 | twins | **The Twins** | Thu | Every trick happens one more time, once for each. | Bring them home 2 times. | The second trick you play on every customer happens one more time. |
| 28 | magician | **The Magician** | Thu | Every move he turns the price around: 127 becomes 721. | Let the turning raise the price twice. | When you take a customer's hand, the digits of the price line up, highest first. |
| 29 | ghost | **The Ghost** | Thu | CHARM tricks go through him. So do walls: a step past the doorstep brings him home. Every move: 1 back. | Send him through the wall 2 times. | Once a day, a customer who walks out comes home through the wall. |
| 30 | rival | **The Rival in a Moustache** | Thu | He is a shopkeeper too. Every move he undoes what your last trick did to the price. | Twice, leave him nothing to undo. | Trick rewards show 1 more to choose from. |

**Friends.** Whose gift goes with what (`goesWith` in the data): one of the two at the door is often chosen by this, and comes as a *friend of* that regular or that shop sign. It works in both directions.

| Customer | goes with |
|---|---|
| Miss Just-Looking | the Man on the Phone; Doorstep |
| The Man on the Phone | Miss Just-Looking; Doorstep |
| Mr. Half-Price | The Crowd, The Cousin |
| The Contrarian | the Shy One; Doorstep, Throw It In |
| The Napper | Tea House, Long Silence |
| The Critic | Patter |
| The Gambler | The Grip |
| Auntie Pockets | Patter, Long Silence |
| The Shy One | the Contrarian; Throw It In |

### 2.2 Big Names (8): the third customer of Monday to Thursday

| # | id | Big Name | Habit | Soft spot | Gift |
|---|---|---|---|---|---|
| 31 | carat | **Madam Carat, Appraiser** | Names a ceiling the price cannot pass (at first 3 times the worth). Every homecoming doubles it, before the price is multiplied. Every move: 1 back. | Touch the ceiling 3 times. | The first time each day a price passes 20 times its worth: ×1.5. |
| 32 | envoy | **The Ambassador and the Interpreter** | Your tricks have to be translated: each one works when you play the next. The last one of a string works on the move. | Bring them home 2 times. | The last trick of every string happens again at half strength. |
| 33 | matriarch | **The Matriarch** | Every CHARM trick you play, she answers: Another Plate goes into your pile. Every move: 2 back unless you ate on that string. | Eat 3 plates. | Every customer starts with 2 extras, "for the road". |
| 34 | round | **The Man of Round Numbers** | Every move he rounds the price to its first digit (1,376 becomes 1,000; 1,600 becomes 2,000). | Have him round up 2 times. | Every sale is rounded up to its first digit. |
| 35 | duchess | **The Duchess and the Small Dog** | Your tricks move the dog. The leash is two tiles long: only when it is tight does she follow. The dog comes home and the dog runs out; the hand you shake is hers. Every move the dog changes its mind: 2 back or 2 closer, shown. | The dog at the counter while she is on tile 2. | Steps back of 3 or more are 1 shorter. |
| 36 | admiral | **The Retired Admiral** | The floor rolls. Every move the numbers on the carpet shift one tile, and he staggers: 1 back, 2 closer, 1 back, 2 closer. | Bring him home from the ×2.5 while it is not the doorstep. | The numbers on tiles 1 and 2 are 0.3 higher. |
| 37 | philosopher | **The Philosopher** | Every move he asks whether far is not also near, and the numbers on the carpet are shuffled. | A whole string in silence. | Every silent bead: +10%. |
| 38 | landlord | **The Landlord, Shopping** | He pays himself, and reminds you: PRICE tricks bring half the coins until the rent is paid, one and a half times as much after. Every move: 1 back. | Sell to him for 4 times the rent. | Rent is 10% lower. |

### 2.3 The two who are not on any list

| # | id | Who | Notes |
|---|---|---|---|
| 39 | buyer | **The Buyer** | Friday. See `design.md`, section 9. |
| 40 | cat | **The Cat** | Turns up at the door now and then and sits on the goods. Every move it goes to a tile of its choice (odds shown). Your tricks do not move it; every silent bead brings it 1 closer. Pays with a dead mouse; the landlord does not argue with cats and wants no rent. Soft spot: a whole string in silence. Gift: customers start with 1 more bead on every string, because there is a cat to pet. |

### 2.4 Memory

Customers remember the last time you met, in any run. It shows on their card at the door and in their first line.

| Last time | They come back as | Effect |
|---|---|---|
| sold at 25 times the worth or more | *Still paying it off* | starts 1 tile back; the goods are worth 20% more |
| paid less than the rent | *Telling everyone about you* | 1 favour at the door |
| walked out for good | *Pretending it never happened* | 1 more bead on the first string |
| sat on your stool | *Family* | the soft spot starts one step closer to done |

---

## 3. Goods (28 and the shop)

Seven per day, Monday to Thursday. Worth is Monday's money; inflation does the rest.

| Day | id | Goods | Worth | Twist |
|---|---|---|---|---|
| Mon | lamp | **Brass Lamp** | 60 | none |
| Mon | pot | **Copper Coffee Pot** | 90 | your first CHARM trick that would take a bead is Quick |
| Mon | bowl | **Very Plain Bowl** | 110 | none; it really is very plain |
| Mon | pillow | **Feather Pillow** | 80 | steps back of 2 or more are 1 shorter |
| Mon | spoon | **Silver Spoon, One of Six** | 70 | sell it, and the next one you meet in this run is worth twice as much (the only goods that come back after they were sold) |
| Mon | backgammon | **Backgammon Set** | 90 | every risky shake rolls two dice; doubles pay twice as much |
| Mon | slippers | **Woollen Slippers** | 60 | the first step closer on each string is 1 longer |
| Tue | mirror | **Tall Mirror** | 100 | the first trick of the second string happens one more time |
| Tue | clock | **Clock, Right Twice a Day** | 90 | beads 6 and 12 are ×1.2 |
| Tue | umbrella | **Umbrella** | 80 | nobody can leave on the first string |
| Tue | spice | **Spice Sack** | 70 | the third trick of every string makes them sneeze: 1 back |
| Tue | musicbox | **Music Box** | 110 | three different types in a row: +30 |
| Tue | glasses | **Reading Glasses** | 90 | the first piece of junk you draw on each string is gone at once |
| Tue | chess | **Chess Set, Missing a King** | 120 | no homecoming pays on the first string; the next one pays 0.5 more |
| Wed | carpet | **Rolled-Up Carpet** | 140 | one more tile on the runner, ×3 |
| Wed | birdcage | **Empty Birdcage** | 100 | the first trick after every homecoming is Quick |
| Wed | chandelier | **Half a Chandelier** | 150 | worth double, but the price is halved when you take their hand |
| Wed | telescope | **Telescope** | 120 | the numbers on tiles 4 and 5 are 0.5 higher; tiles 1 and 2 have none |
| Wed | samovarset | **Samovar With Opinions** | 130 | starts with 2 glasses |
| Wed | map | **Map of the Bazaar, Wrong** | 110 | the numbers on the carpet are in a random order |
| Wed | puppet | **Shadow Puppet** | 120 | repeats your first trick at the end of the first string |
| Thu | antique | **Antique, From Tuesday** | 160 | starts with 2 Doubts; every Doubt removed: ×1.15 |
| Thu | piano | **Grand Piano, Part One** | 200 | the last string has 1 bead less |
| Thu | bathtub | **Bathtub With Feet** | 180 | every bead that falls while they are at the counter: +10 |
| Thu | peacock | **Peacock (Not for Sale)** | 150 | starts with 5 onlookers; one leaves on every string |
| Thu | door | **Door From Another Shop** | 140 | a shout through the door pays ×4 instead of ×3 |
| Thu | portrait | **Portrait of Somebody's Uncle** | 130 | a trick you have already played on this customer adds 20% more coins |
| Thu | suitcase | **Suitcase, Locked** | 100 | nobody knows what is inside: opened at the handshake, it is worth ×0.5, ×1, ×2 or ×4, odds shown |
| Fri | shop | **The Shop** | | |

---

## 4. Ribbons (12)

A ribbon is tied to one trick and stays there. One ribbon per trick.

| id | Ribbon | Effect |
|---|---|---|
| red | **Red** | Quick. |
| blue | **Blue** | The first time you play it on each customer, it comes back to your hand. |
| gold | **Gold** | The first time you play it on each customer, it happens one more time. |
| green | **Green** | 1 closer as well. |
| black | **Black** | 1 back as well. |
| bead | **Evil-Eye Bead** | Flipped in a handshake, it can never break the grip. |
| bell | **Bell** | Play it, then look at the next 3 tricks in your pile and take one. |
| coins | **Coin String** | +30 as well. |
| knot | **Slip Knot** | Always in your first hand. |
| tassel | **Tassel** | If it brings them home, the homecoming counts one tile farther. |
| patchwork | **Patchwork** | Counts as all three types. |
| thread | **Loose Thread** | Every number on it is doubled. Once. |

---

## 5. Shopkeepers (5)

| id | Shopkeeper | Shop | Signature | House rule | Unlock |
|---|---|---|---|---|---|
| rifat | **Rıfat** | lamps | Come Back, My Friend! | Every homecoming lights a lamp. The fifth lamp of a day pays ×2 on that homecoming, and they all go out. | from the start |
| nazli | **Nazlı** | tea and copper | On the House | Every customer starts with 1 glass. When you take a hand, each full glass is +10%. | reach Wednesday |
| feride | **Feride** | carpets | Unroll Another One | Her runner has 7 tiles (the last is ×3), but she reaches only tiles 0 and 1. | bring one customer home from the doorstep 3 times |
| mumtaz | **Mümtaz** | antiques | Absolutely Genuine | Goods are worth 25% more. Every customer starts with 1 Doubt. | sell anything for 100 times its worth |
| prompter | **The Prompter** | the puppet theatre | Intermission | Starts with one random trick from each of this week's four themes instead of the Special Prices. Holds 6 tricks, has 3 stools. | win a run |

---

## 6. Night encounters (16)

One each evening, in the alley behind the market. Two choices, both useful, both visible.

| # | id | Encounter | Choice A | Choice B |
|---|---|---|---|---|
| 1 | forgetter | **The Man Who Forgets for You** | forget a trick | forget two, and one random trick is remembered by mistake |
| 2 | apprentice | **The Ribbon Seller's Apprentice** | a random ribbon on a random trick | choose the trick, for 2 favours |
| 3 | mother | **Your Mother, Two Shops Down** | 3 favours and a lecture (Lost Receipt in your deck) | a plate of the good biscuits: 1 biscuit |
| 4 | pigeon | **The Pigeon With a Letter** | read it: tomorrow you choose from three people at the door | send it on: 2 favours |
| 5 | alleygame | **Backgammon in the Alley** | play for 2 favours: double or nothing, odds shown | watch: take one of three tricks |
| 6 | locked | **The Locked Shop** | knock: a rare trick, and tomorrow everybody starts with 1 Doubt | walk on: 1 favour |
| 7 | tailor | **The Tailor** | move a ribbon to another trick | copy a trick, for 3 favours |
| 8 | musician | **The Street Musician** | sit and listen: tomorrow's first string has 1 more bead | sing along: tomorrow everybody starts with 3 onlookers |
| 9 | guard | **The Sleeping Guard** | tiptoe past: two rare tricks at the market tonight | wake him: 2 favours, he is grateful |
| 10 | catwall | **The Cat on the Wall** | pet it (it may come to your door tomorrow) | do not pet it (the button runs away) |
| 11 | mirrormaker | **The Mirror Maker** | one trick counts as another type as well, from now on | 1 favour |
| 12 | accountant | **The Accountant's Dream** | tomorrow's three rents are a third lower, for 4 favours | sleep |
| 13 | lostumbrella | **The Lost Umbrella** | keep it: once tomorrow, a customer cannot walk out | return it: 2 favours tomorrow evening |
| 14 | oldkeeper | **The Old Shopkeeper** | trade one trick for a random one of the next rarity | a story: one more of the Buyer's habits, today |
| 15 | offer | **A Very Good Offer** | 5 favours now, tomorrow's three rents are 30% higher | no, thank you: 1 favour |
| 16 | farewell | **The Neighbour's Farewell** | their sign: one random trick of yours gets a Coin String | their stool: 1 more stool |

---

## 7. Market seasons (8): the difficulty ladder

Each season keeps every rule before it.

| Season | New rule |
|---|---|
| 1. **An Ordinary Week** | none |
| 2. **Freshly Waxed** | Tile 3 is slippery: whoever steps back onto it slides to tile 4. |
| 3. **The Nephew** | The landlord brings his nephew. You start with two biscuits instead of three. |
| 4. **Word Gets Around** | The trick you used most yesterday takes 1 more bead today. |
| 5. **Full Moon** | Every Big Name also has the habit of an ordinary customer. |
| 6. **A Draught in the Shop** | Whenever somebody steps onto the doorstep, the wind takes one trick out of your hand, any one. |
| 7. **Everybody Has a Cousin** | Every customer brings one, who stands on tile 3: the first time they pass, −10%. |
| 8. **The Buyer Is in Town** | The Buyer also comes on Wednesday, in disguise. |

---

## 8. Themes and unlock order

A run uses the base set and **four themes** (four shop signs on the street before you start). First run: Doorstep, Tea House, Tall Tales, The Crowd. Later runs draw four of those unlocked, so the number of tricks in a run never changes.

| Theme | Unlocks when |
|---|---|
| Doorstep, Tea House, Tall Tales, The Crowd | from the start |
| Patter | you finish your first run, won or lost |
| The Grip | you hold 3 risky shakes with one customer |
| Sob Story | a sale falls short of the rent, or you win a run |
| Long Silence | you make a sale after two silent beads in a row |
| Throw It In | you reach Thursday |
| The Cousin | you play the same trick 4 times on one customer |
