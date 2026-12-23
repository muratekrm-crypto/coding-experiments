/** Monday 1 November. Dry, cold. The first day at the counter. */
import type { Beat, Day, Phone } from '../story/types.ts';

const hotel = (what: string): Beat => ({ say: `d01.hotel.${what}`, who: 'telephone', by: 'phone' });
/** Ferry Hill 31. Whoever has the desk there is sometimes here. */
const terminus: Phone[] = [
  { number: '31', who: 'telephone', when: q => q.here('violet') !== 'away', do: [hotel('boots')] },
  { number: '31', who: 'telephone', when: q => q.here('tarrant') !== 'away', do: [hotel('with')] },
  { number: '31', who: 'telephone', when: q => q.done('c04'), do: [hotel('in')] },
  { number: '31', who: 'telephone', when: q => q.has('find.case'), do: [{ if: q => q.said('d01.hotel.out'), then: [hotel('still')], else: [hotel('out')] }, { set: 'd01.rang' }] },
  { number: '31', who: 'telephone', do: [hotel('rooms')] },
];

export const d01: Day = {
  id: 'd01', n: 1, date: '1926-11-01', weather: 'dry',
  facts: { 'tilda.hand': 'tilda#hand', 'calendar.chart': ['chart', 'chart1', 'chart2', 'chart3', 'chart4', 'chart5'].map(r => `room.calendar#${r}`) },
  open: [
    { sound: 'tram.pass' }, { act: 'first-lamp' },
    { put: 'letter.envelope' }, { put: 'room.sample' }, { put: 'room.ninth' }, { put: 'find.spectacles' },
    { act: 'first-knock' },
  ],
  run: [
    { case: 'c01' },
    {
      scene: 'steps',
      do: [
        { clock: '9:20' }, { arrive: 'tilda', at: 'window' }, { say: 'd01.tilda.hello' }, { say: 'd01.tilda.price', mood: 'sells' },
        { say: 'd01.tilda.reads', mood: 'reads' }, { say: 'd01.tilda.ninth' }, { put: 'find.case', from: 'tilda' },
      ],
      end: [{ act: 'pays', who: 'tilda' }, { say: 'd01.tilda.biscuit', mood: 'biscuit' }, { say: 'd01.tilda.bye' }],
    },
    { case: 'c02' },
    { // Colder outside than in.
      scene: 'wind', when: q => q.with('c02.coat') !== 'tom' && q.given('shelf.coat') === undefined,
      do: [{ clock: '10:40' }, { arrive: 'tom', at: 'door' }, { say: 'd01.tom.door' }],
      end: [{ if: q => q.given('shelf.coat') === undefined, then: [{ say: 'd01.tom.bye' }], else: [] }],
    },
    { case: 'c03' },
    { // She has told her story, and her glove lies on the counter.
      scene: 'glove', when: q => q.said('c03.violet.glove') && q.given('shelf.ring') === undefined,
      do: [{ clock: '12:05' }, { arrive: 'violet' }, { mood: 'glove', who: 'violet' }, { say: 'd01.violet.door' }],
      end: [{ mood: 'rest', who: 'violet' }, { if: q => q.given('shelf.ring') === undefined, then: [{ say: 'd01.violet.bye' }], else: [] }],
    },
    { case: 'c04' },
  ],
  phones: terminus,
  close: [{ clock: '18:00' }, { sound: 'phone.ring' }, { say: 'd01.night', who: 'askew', by: 'phone' }],
};
