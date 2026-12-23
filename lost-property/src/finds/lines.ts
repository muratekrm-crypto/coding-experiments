/** The register of the Ninth Steps: what can be entered for each thing the river has brought, and what proves it. */
import type { FindLine } from '../story/types.ts';

/** In the tray on the first morning. Miss Askew’s line about them stops in the middle. */
export const spectacles: FindLine = {
  thing: 'find.spectacles', day: 1,
  facts: {
    'spectacles.arm': ['find.spectacles#left', 'find.spectacles#tag', 'room.ninth#spectacles'],
    'spectacles.lens': 'find.spectacles#lens',
    'spectacles.thread': 'find.spectacles#bridge',
    'photo.arm': 'room.photo#spectacles',
    'sample.any': 'room.sample#*',
  },
  fields: {
    owner: { values: [{ value: 'askew', pairs: [['spectacles.arm', 'photo.arm']] }] },
    damagedby: { values: [{ value: 'lens', pairs: [['spectacles.lens', 'photo.arm']], pending: q => q.day > 11 }] },
    // Who has lost these things is proved by what comes later: the first knot that can still be read, on Saturday, and the reel from Stores.
    lostby: { values: [], traps: [{ value: 'office', fact: 'spectacles.thread', say: 'find.case.trap.knot' }] },
  },
  rules: [
    { on: 'ring:214', once: true, instead: true, if: q => q.noted('photo.arm'), do: [{ say: 'people.askew.tray', who: 'askew', by: 'phone' }] },
    { on: 'ring:214', once: true, instead: true, if: q => q.noted('sample.any') && (!q.noted('photo.arm') || q.said('people.askew.tray')), do: [{ say: 'people.askew.duck', who: 'askew', by: 'phone' }] },
  ],
  hints: [{ id: 'owner', when: q => q.day > 1 }, { id: 'damagedby', when: q => q.day > 10 }, { id: 'lostby', when: q => q.day > 10 }],
};

/**
 * Monday’s find. `pending` holds a line back until the day on which it can be true; the later days may put a flag of their own
 * in the place of the plain numbers.
 */
export const cigaretteCase: FindLine = {
  thing: { id: 'find.case', later: true, parts: { lid: { shows: ['inside', 'bands', 'cigarettes'] }, band: { holds: ['find.case.card'] }, behind: { holds: ['find.case.ticket'] } } }, day: 1,
  facts: {
    'case.letters': 'find.case#letters',
    'case.corner': 'find.case#corner',
    'case.back': 'find.case#back',
    'case.scratch': 'find.case#scratch',
    'case.thread': ['find.case#thread', 'find.case#hinge'],
    'case.smokes': 'find.case#cigarettes',
    'card.any': 'find.case.card#*',
    'card.name': 'find.case.card#name',
    'card.address': 'find.case.card#address',
    'ticket.date': 'find.case.ticket#date',
    'ticket.fare': 'find.case.ticket#fare',
    'ticket.whole': ['find.case.ticket#out', 'find.case.ticket#return'],
    'fares.new': ['room.fares#from', 'room.fares#return', 'courier.1030#fares'],
    'calendar.today': ['room.calendar#date', 'room.calendar#month'],
    'courier.lanterns': 'courier.1030#lanterns',
    'courier.nightboat': 'courier.1030#boat',
    /** Every line on the left page: found first, lost afterwards. */
    'ninth.before': ['room.ninth#pin', 'room.ninth#duck', 'room.ninth#bob'],
    'office.knot': ['room.rules#knot', 'room.rules#r7'],
    'hotel.out': 'line:d01.hotel.out',
    'violet.nine': ['line:d01.violet.show.case.letters', 'line:d01.violet.show.find.case', 'line:d01.violet.show.card.any'],
    'violet.letters': 'line:d01.violet.show.card.any',
    'tilda.where': 'line:d01.tilda.ask.where',
    'tilda.when': 'line:d01.tilda.ask.when',
  },
  fields: {
    owner: {
      must: true,
      values: [{
        value: 'tarrant', pending: q => q.has('c04.case') || q.done('c04'), wait: 'find.case.say.ask', say: 'find.case.say.both',
        pairs: [
          ['case.letters', ['card.name', 'twin.letters', 'tarrant.name', 'tarrant.marks', 'violet.nine']],
          ['case.corner', ['twin.corner', 'tarrant.marks']],
          ['card.name', ['tarrant.name', 'hotel.out']],
          ['card.address', ['tarrant.name', 'hotel.out', 'violet.nine']],
        ],
      }],
      traps: [{ value: 'tilda', say: 'find.case.trap.finder' }, { value: 'tarrant', pair: ['case.back', 'twin.back'], say: 'find.case.trap.mark' }],
    },
    loston: {
      values: [{ value: '11-12', pairs: [['ticket.date', ['ninth.before', 'tarrant.travels', 'twin.empty', 'fares.new', 'calendar.today', 'courier.lanterns']]], pending: q => q.day > 5, wait: 'find.case.say.open' }],
      traps: [
        { value: '11-01', say: 'find.case.trap.found' },
        { value: '11-12', pair: ['ticket.fare', 'fares.new'], say: 'find.case.trap.price' },
        { value: '11-12', fact: 'ticket.whole', say: 'find.case.trap.unused' },
      ],
    },
    damagedby: { values: [{ value: 'scratch', pairs: [['case.scratch', ['twin.lid', 'tarrant.kept']]], pending: q => q.day > 7, wait: 'find.case.say.whole' }] },
    lostby: { values: [], traps: [{ value: 'office', fact: 'case.thread', say: 'find.case.trap.knot' }] }, // see the spectacles
  },
  hints: [
    { id: 'owner' },
    { id: 'loston' },
    { id: 'damagedby', when: q => q.has('c04.case') || q.done('c04') },
    { id: 'lostby', when: q => q.day > 10 },
  ],
};
