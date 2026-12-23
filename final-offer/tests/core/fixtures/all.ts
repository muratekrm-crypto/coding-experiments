import type { Content } from '../../../src/core/index.ts'
import { crowdPatter } from './crowd-patter.ts'
import { doorstep } from './doorstep.ts'
import { everyday, list } from './everyday.ts'
import { extrasGripCousin } from './extras-grip-cousin.ts'
import { sobSilence } from './sob-silence.ts'
import { teaTales } from './tea-tales.ts'
import { goods, keepers, ribbons, seasons } from './things.ts'
import { thuBig } from './thu-big.ts'
import { tueWed } from './tue-wed.ts'

/** Everything there is as fixtures: all tricks, forty customers but the Buyer, goods, ribbons, keepers and seasons of the table. */
export const everything = {
  tricks: { ...everyday.tricks, ...list([...doorstep, ...teaTales, ...crowdPatter, ...sobSilence, ...extrasGripCousin]) },
  customers: { ...everyday.customers, ...list([...tueWed, ...thuBig]) },
  goods: { ...everyday.goods, ...list(goods) },
  ribbons: { ...everyday.ribbons, ...list(ribbons) },
  keepers: list(keepers),
  seasons: list(seasons),
} satisfies Content
