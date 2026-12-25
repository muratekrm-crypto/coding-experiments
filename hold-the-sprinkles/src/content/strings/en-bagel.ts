// The everything bagel's words (content/plates.ts; docs/SPEC.md, "Stretch goals": "one everything bagel, hold
// everything"). Second wordings: only the lines of en.ts that read otherwise while a bagel is on screen (i18n/index.ts,
// setPlate). Every other line is right for both and stays where it is. The limits of en.ts hold here too, and
// tests/content/bagelwords.test.ts holds the two together.
//
// By the Handbook's rule 4 anything on the schmear is a sprinkle, so the counter, the shop, the orders and the receipt
// go on saying "sprinkle"; one memo says so once (ticket.tut.pluck.note). The ground is "cream cheese" where a line
// says how something works, "schmear" on signs, in rules and in jokes; what is under it is the crust. The machine is
// still the Glazier, and the tools are the same tools.

import type { StrKey } from './en.ts';

export const EN_BAGEL: Partial<Record<StrKey, string>> = {
  // --- the order, and how it ends ---
  'ticket.order.item': '1 EVERYTHING BAGEL',
  'ticket.order.note': 'HOLD EVERYTHING',
  'ticket.order.stamp': 'NOTHING HELD',
  'ticket.last.line': '"Actually... I think I ordered the donut."',
  'receipt.stamp': 'EVERYTHING HELD',
  'receipt.start': 'On the bagel at clock-in',
  'receipt.left': 'Left on the bagel',
  'receipt.review.5': '"Exactly as ordered. Nothing on it. Not one hair."',
  'receipt.review.4': '"Exactly as ordered. Nothing on it. One hair."',
  'receipt.close': 'Back to the bagel',
  'trial.kept': 'The bagel is kept as you left it.',

  // --- the ground ---
  'sign.edge': 'END OF SCHMEAR\nStaff only beyond this point.\nThere is no beyond.',
  'hud.edge': 'End of schmear',
  'hud.place.bad.edge': 'Too close to the edge of the cream cheese.',
  'hud.place.bad.far': 'Too far away. Look at the cream cheese nearby.',
  'hud.fanEdge': 'A gust needs schmear to land on.',
  'hud.fanAim': 'Point the remote at the cream cheese.',
  'hud.placed.flag': 'Flag planted. The swarm works the cream cheese around it.',
  'hint.fan': 'Point at the cream cheese and press {key}: a gust from the ceiling fan clears a long strip there.',
  'map.legend.clean': 'Clean crust',

  // --- order tickets: each colour order asks for the bagel's kind and colour in the donut's place ---
  'hud.ticketGone': 'An order asked for more than the bagel has left. It has been taken down.',
  'tickets.empty': 'The rail is empty. New tickets print as the bagel clears.',
  'ticket.tut.tile.prompt': 'Clear one small square of cream cheese down to the crust',
  'ticket.tut.pluck.note': 'Seeds are sprinkles too. See rule 4. - Mgmt.',
  'ticket.red200.order': '{n} golden sesame seeds',
  'ticket.dark2k.order': '{n} caraway seeds',
  'ticket.dark2k.note': 'For a mocha. We asked twice.',
  'ticket.tiles15.note': 'They would like to see the crust. Just to check.',
  'ticket.mint4k.order': '{n} spring onion flakes',
  'ticket.blue6k.order': '{n} blue poppy seeds',
  'ticket.yellow18k.order': '{n} yellow chilli rings',
  'ticket.blush30k.order': '{n} pink peppercorns',
  'ticket.pistachio50k.order': '{n} pumpkin seeds',
  'ticket.toasted80k.order': '{n} burnt garlic crisps',
  'ticket.toasted80k.note': 'Not the golden. The burnt.',
  'ticket.aqua70k.order': '{n} blue salt crystals',

  // --- house rules and milestones ---
  'perk.glazeSkate.name': 'Crust skates',
  'perk.fanBounce.rule': 'A gust that reaches the edge of the cream cheese comes back once, mirrored, instead of dying away.',
  'milestone.share': '{p} of the bagel',
  'milestone.line.share.100': 'From the door it still looks like everything.',
  'milestone.line.share.160': 'The crust underneath is very nice, apparently.',
  'milestone.line.share.500': 'Half everything, half nothing. Officially a different bagel.',
  'milestone.line.left.100': 'Nobody is breathing near the bagel.',

  // --- the Supply Locker ---
  'cat.needsShare': 'Arrives when {p} of the bagel is clear',
  'cat.scraper.unlock.flavour': 'Pushed like a snow shovel. The snow is sesame.',
  'cat.legs.walk.flavour': 'Rated for schmear, grease and gravy.',
  'cat.legs.permits.desc': 'One more tube inlet to place on the cream cheese. Pour there, not at the Pass.',
  'cat.crew.bots.flavour': 'Clears tables for a living. This table is a bagel.',
  'cat.crew.postCount.flavour': 'Planted among the seeds. Will not grow.',
  'cat.crew.flies.desc': 'A swarm that follows you and takes a share more of whatever your tool takes, from the cream cheese beside you.',

  // --- Lost & Found ---
  'lf.sub': "Everything the bagel has given back so far, by the zone it turned up in. Each one's bonus lasts the whole shift.",
  'find.pearlEarring.line': 'Not a peppercorn. Somebody checked.',

  // --- the Employee Handbook ---
  'hb.job.l1': 'The bagel has {total} sprinkles on it. All of them come off.',
  'hb.job.l5': 'Rule 4. Anything on the schmear is a sprinkle. Rule 5. This includes things that are not sprinkles.',
  'hb.contract.l1': 'Position: newest hire. Duties: remove the sprinkles from the bagel at Table 7. All of them.',
  'hb.contract.l2': 'Pay: {rate} per sprinkle removed. Management has worked it out for the whole bagel: {sum}, before deductions.',
  'hb.tiles.l1': 'The cream cheese is laid out in tiles. The map shows how clean each one is.',
  'hb.zones.l1': 'The bagel is divided into {zones} zones. Only certified zones may be worked, by you or by your crew.',
  'hb.clock.l3': 'Rule 15. Breaks are taken at the break card ({pause}). The bagel will wait.',
  'hb.inlets.l1': 'Each permit is one more tube inlet to set down on the cream cheese. Pour into it as into the chute at the Pass.',
  'hb.finds.l1': 'Things turn up under the sprinkles. Once the sprinkles over one are gone, it lies on the crust and glints.',
  'hb.fork.l4': 'Rule 11. The fork is for finding things. It is not for the bagel.',
  'hb.flies.l1': 'The swarm follows you. For whatever your tool takes by its own action, the swarm takes its share more from the cream cheese beside and behind you.',
  'hb.fan.l1': "Point at the cream cheese and press {gust}, or {use} with the remote in hand or in the Glazier's seat: a gust lands there and runs away from you down a long strip.",
  'hb.fan.l2': 'It lands up to {gustReach} m off. With the remote in hand, or in the seat, its strip shows on the bagel and fills in as the fan comes round.',
  'hb.fan.l4': 'Gusts die at the edge of the cream cheese and at an uncertified zone, and leave the last sprinkle alone.',
};
