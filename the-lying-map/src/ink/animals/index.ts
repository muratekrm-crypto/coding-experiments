// Animals, painted once into sheets with a few drawings for each movement. A clip has all that a sprite has, and besides
// how fast it runs (`fps`), whether it goes round (`loop`), what comes after it (`next`), and how fast the animal has to
// be moved (`speed`, cells a second) for its feet to hold.
//
//   const all = new AnimalSheets({ scale, wanted: [{ name: 'sheep' }, { name: 'bull', moves: ['stand', 'snort', 'walk'] }] });
//   while (!all.next(8)) await nextPicture();
//   const clip = all.get('sheep', 2, 'walk', -1);
//   const { x, y } = clip.frames[frameAt(clip, t)];
//
// Birds in the air and butterflies are anchored in their middle, not on the ground. Whoever swims is cut off at the water.
export { animals, type AnimalName } from './all.ts';
export { animalNames, AnimalSheets, boxOf, drawAnimal, frameAt, type AnimalSheetOptions, type AnimalWanted, type Clip } from './sheet.ts';
