// Every sound in the bank and how it is made. One entry per name; several takes, so that nothing repeats unchanged.
import { drone, violin } from './synth/bow.ts'
import type { Sound } from './synth/dsp.ts'
import { bead, bell, coins, glass, teeth, tray, wood, zil } from './synth/metal.ts'
import { ney } from './synth/reed.ts'
import * as stage from './synth/stagecraft.ts'
import { clap, davul, dum, flutter, frame, ka, slap, tek } from './synth/skins.ts'
import { kanun, snap, ud } from './synth/strings.ts'
import * as things from './synth/things.ts'

export interface Recipe {
  name: string
  sound: Sound
  /** MIDI note, for instruments that are played at other pitches. */
  note?: number
  /** How hard it was played, 0 to 1, for instruments with more than one layer. */
  hard?: number
  /** Blown and bowed notes take a moment to speak; the player starts them early. */
  slow?: true
}
export interface Sheet { id: string; quality: number; recipes: () => Recipe[] }

const notes = (name: string, list: number[], layers: number[], make: (note: number, hard: number, seed: number) => Sound): Recipe[] =>
  list.flatMap((note) => layers.map((hard, i) => ({ name, note, hard, sound: make(note, hard, note * 10 + i) })))
const held = (name: string, list: number[], make: (note: number, seed: number) => Sound): Recipe[] =>
  list.map((note) => ({ name, note, slow: true, sound: make(note, note * 7 + 3) }))
const takes = (name: string, count: number, make: (seed: number) => Sound): Recipe[] =>
  Array.from({ length: count }, (_, i) => ({ name, sound: make(name.length * 1000 + i * 17 + 1) }))
const layered = (name: string, count: number, layers: number[], make: (hard: number, seed: number) => Sound): Recipe[] =>
  layers.flatMap((hard, k) => takes(name, count, (seed) => make(hard, seed + k * 101)).map((recipe) => ({ ...recipe, hard })))

export const sheets: Sheet[] = [
  { id: 'ud', quality: 5, recipes: () => notes('ud', [38, 42, 46, 50, 54, 58, 62, 66, 70, 74], [0.3, 0.9], ud) },
  { id: 'kanun', quality: 5, recipes: () => notes('kanun', [57, 61, 65, 69, 73, 77, 81, 85], [0.3, 0.9], kanun) },
  { id: 'ney', quality: 5, recipes: () => held('ney', [60, 64, 67, 70, 74, 77, 81, 84], ney) },
  { id: 'violin', quality: 5, recipes: () => held('violin', [55, 59, 62, 66, 69, 73, 76, 80, 84], violin) },
  { id: 'drone', quality: 7, recipes: () => held('drone', [38, 45], drone) },
  {
    id: 'drums', quality: 5, recipes: () => [
      ...layered('dum', 3, [0.35, 0.95], dum), ...layered('tek', 4, [0.3, 0.95], tek), ...layered('ka', 3, [0.3, 0.8], ka), ...takes('slap', 3, slap),
      ...takes('frame', 3, (seed) => frame(0.12, 0.75, seed)), ...takes('frametek', 3, (seed) => frame(0.88, 0.7, seed)),
      ...layered('davul', 2, [0.5, 1], davul), ...takes('roll', 2, (seed) => flutter(1.1, seed)),
      ...takes('clap', 4, (seed) => clap(4, seed)), ...takes('palm', 4, (seed) => clap(1, seed)),
    ],
  },
  {
    id: 'metal', quality: 5, recipes: () => [
      ...takes('zil', 3, (seed) => zil(2790, true, seed)), ...takes('zilshut', 3, (seed) => zil(2790, false, seed)),
      ...layered('tray', 3, [0.3, 0.9], (hard, seed) => tray('rim', hard, seed)), ...takes('traymid', 3, (seed) => tray('middle', 0.6, seed)),
      ...takes('trayheld', 4, (seed) => tray('held', 0.7, seed)), ...takes('bell', 2, (seed) => bell(1568, 1.3, seed)), ...takes('glass', 4, (seed) => glass(seed)),
      ...takes('coin', 4, (seed) => coins(1, seed)), ...takes('coins', 4, (seed) => coins(5, seed)), ...takes('hoard', 2, (seed) => coins(18, seed)),
    ],
  },
  {
    id: 'shop', quality: 5, recipes: () => [
      ...takes('touch', 6, things.touch), ...takes('lift', 5, things.lift), ...takes('slide', 5, things.slide), ...takes('put', 6, things.put),
      ...takes('shuffle', 4, things.shuffle), ...takes('paper', 4, things.paper), ...takes('tear', 4, things.tear), ...takes('slipper', 6, things.slipper),
      ...takes('bead', 6, (seed) => bead(1, seed)), ...takes('beadlast', 4, (seed) => bead(1.55, seed)),
      ...takes('teeth', 4, (seed) => teeth(0.13, (t) => 85 + 260 * t, () => 1250, seed)), ...takes('zip', 4, (seed) => teeth(0.15, (t) => 260 + 1400 * t, (t) => 1500 + 9000 * t, seed)),
      ...takes('gulp', 4, things.gulp), ...takes('knock', 4, (seed) => wood(205, 0.09, 0.7, seed)), ...takes('stamp', 3, things.stamp), ...takes('snap', 2, snap),
      ...takes('pour', 3, things.pour), ...takes('sip', 3, things.sip), ...takes('curtain', 2, things.curtain), ...takes('door', 2, things.door), ...takes('till', 2, things.till),
    ],
  },
  {
    id: 'stage', quality: 7, recipes: () => [
      ...takes('crunch', 3, stage.crunch), ...takes('munch', 4, stage.munch), ...takes('crick', 4, stage.crick), ...takes('keys', 4, stage.keys),
      ...takes('plate', 4, stage.plate), ...takes('crumbs', 3, stage.crumbs), ...takes('stitch', 5, stage.stitch), ...takes('unroll', 2, stage.unroll),
      ...takes('tassel', 4, stage.tassel), ...takes('shutter', 2, stage.shutter), ...takes('doorbell', 3, stage.doorbell), ...takes('stool', 3, stage.stool),
      ...takes('gust', 2, stage.gust), ...takes('applause', 2, stage.applause), ...takes('slip', 5, stage.slip), ...takes('creak', 4, stage.creak),
      ...takes('swish', 4, stage.swish), ...takes('latch', 4, stage.latch), ...takes('coo', 2, stage.coo), ...takes('rattle', 5, stage.rattle),
      ...takes('trickle', 5, stage.trickle), ...takes('flare', 2, stage.flare), ...takes('print', 4, stage.print), ...takes('match', 2, stage.match),
    ],
  },
  {
    id: 'people', quality: 6, recipes: () => [
      ...takes('gasp', 2, (seed) => things.gasp(5, 1.05, seed)), ...takes('cheer', 2, (seed) => things.crowd(4, 'cheer', seed)),
      ...takes('bigcheer', 2, (seed) => things.crowd(12, 'cheer', seed)), ...takes('ooh', 2, (seed) => things.crowd(7, 'ooh', seed)),
    ],
  },
]
