/** The register of the Ninth Steps: what can be entered for each thing the river has brought, and what proves it. */
import type { FindLine } from '../story/types.ts';

/** In the tray on the first morning. Miss Askew’s line about them stops in the middle. */
export const spectacles: FindLine = {
  thing: 'find.spectacles', day: 1,
  facts: {
    'spectacles.arm': ['find.spectacles#left', 'find.spectacles#tag', 'room.ninth#spectacles'],
    'spectacles.lens': 'find.spectacles#lens',
    'spectacles.knot': { src: 'find.spectacles#bridge', low: true },
    'photo.arm': 'room.photo#spectacles',
    'sample.any': 'room.sample#*',
  },
  fields: {
    owner: { values: [{ value: 'askew', pairs: [['spectacles.arm', 'photo.arm']] }] },
    damagedby: { values: [{ value: 'lens', pairs: [['spectacles.lens', 'photo.arm']], pending: q => q.day > 11 }] },
    lostby: { values: [{ value: 'office', pairs: [['spectacles.knot', 'office.knot']], pending: q => q.day > 10, wait: 'find.case.say.string' }] },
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
    'case.knot': { src: 'find.case#thread', low: true },
    'case.smokes': 'find.case#cigarettes',
    'card.any': 'find.case.card#*',
    'card.name': 'find.case.card#name',
    'card.address': 'find.case.card#address',
    'ticket.any': 'find.case.ticket#*',
    'ticket.date': 'find.case.ticket#date',
    'ticket.fare': 'find.case.ticket#fare',
    'fares.new': ['room.fares#from', 'room.fares#return', 'courier.1030#fares'],
    'calendar.today': ['room.calendar#date', 'room.calendar#month'],
    'courier.lanterns': 'courier.1030#lanterns',
    'office.knot': ['room.rules#knot', 'room.rules#r7'],
    'hotel.out': 'line:d01.hotel.out',
  },
  fields: {
    owner: {
      must: true,
      values: [{
        value: 'tarrant', pending: q => q.has('c04.case') || q.done('c04'), wait: 'find.case.say.ask', say: 'find.case.say.both',
        pairs: [
          ['case.letters', ['card.name', 'twin.letters', 'tarrant.name', 'tarrant.marks']],
          ['case.corner', ['twin.corner', 'tarrant.marks']],
          ['card.name', ['tarrant.name', 'hotel.out']],
          ['card.address', ['tarrant.name', 'hotel.out']],
        ],
      }],
      traps: [{ value: 'tilda', say: 'find.case.trap.finder' }, { value: 'tarrant', pair: ['case.back', 'twin.back'], say: 'find.case.trap.mark' }],
    },
    loston: {
      values: [{ value: '11-12', pairs: [['ticket.date', ['fares.new', 'calendar.today', 'courier.lanterns', 'tarrant.travels']]], pending: q => q.day > 5 }],
      traps: [
        { value: '11-01', say: 'find.case.trap.found' },
        { value: '11-12', pair: ['ticket.fare', 'fares.new'], say: 'find.case.trap.price' },
        { value: '11-12', fact: 'ticket.date', say: 'find.case.trap.today' },
      ],
    },
    damagedby: { values: [{ value: 'scratch', pairs: [['case.scratch', 'twin.lid']], pending: q => q.day > 7 }] },
    lostby: { values: [{ value: 'office', pairs: [['case.knot', 'office.knot']], pending: q => q.day > 10, wait: 'find.case.say.string', say: 'find.case.say.ours' }] },
  },
  hints: [
    { id: 'owner' },
    { id: 'loston' },
    { id: 'damagedby', when: q => q.has('c04.case') || q.done('c04') },
    { id: 'lostby', when: q => q.day > 10 },
  ],
};
