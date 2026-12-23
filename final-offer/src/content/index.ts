import { tricks as tBase } from './tricks/base.ts'
import { tricks as tDoorstep } from './tricks/doorstep.ts'
import { tricks as tTeahouse } from './tricks/teahouse.ts'
import { tricks as tTalltales } from './tricks/talltales.ts'
import { tricks as tCrowd } from './tricks/crowd.ts'
import { tricks as tPatter } from './tricks/patter.ts'
import { tricks as tSobstory } from './tricks/sobstory.ts'
import { tricks as tSilence } from './tricks/silence.ts'
import { tricks as tThrowin } from './tricks/throwin.ts'
import { tricks as tGrip } from './tricks/grip.ts'
import { tricks as tCousin } from './tricks/cousin.ts'
import { tricks as tSignatures } from './tricks/signatures.ts'
import { tricks as tJunk } from './tricks/junk.ts'
import { customers as cMon } from './customers/mon.ts'
import { customers as cTue } from './customers/tue.ts'
import { customers as cWed } from './customers/wed.ts'
import { customers as cThu } from './customers/thu.ts'
import { customers as cCarat } from './customers/carat.ts'
import { customers as cBig } from './customers/big.ts'
import { customers as cBuyer } from './customers/buyer.ts'
import { customers as cCat } from './customers/cat.ts'
import { goods as gMon } from './goods/mon.ts'
import { goods as gTue } from './goods/tue.ts'
import { goods as gWed } from './goods/wed.ts'
import { goods as gThu } from './goods/thu.ts'
import { lines as lTricks1 } from './lines/tricks1.ts'
import { lines as lTricks2 } from './lines/tricks2.ts'
import { lines as lTricks3 } from './lines/tricks3.ts'
import { lines as lTricks4 } from './lines/tricks4.ts'
import { lines as lMon } from './lines/mon.ts'
import { lines as lTue } from './lines/tue.ts'
import { lines as lWed } from './lines/wed.ts'
import { lines as lThu } from './lines/thu.ts'
import { lines as lBig } from './lines/big.ts'
import { lines as lBuyer } from './lines/buyer.ts'
import { lines as lKeepers } from './lines/keepers.ts'
import { lines as lHikmet } from './lines/hikmet.ts'
import { lines as lStools } from './lines/stools.ts'
import { lines as lShout } from './lines/shout.ts'
import { alley as alleyList } from './alley.ts'
import { feats as featsList } from './feats.ts'
import { feuds as feudsList } from './feuds.ts'
import { keepers as keepersList } from './keepers.ts'
import { letters as lettersList } from './letters.ts'
import { ribbons as ribbonsList } from './ribbons.ts'
import { seasons as seasonsList } from './seasons.ts'
import { unlocks as unlocksList } from './unlocks.ts'
import { byId, mergeLines } from './registry.ts'

/** Themes in unlock order; a run uses the base set and four of these. */
export const themes = [
  'doorstep', 'teahouse', 'talltales', 'crowd', 'patter',
  'grip', 'sobstory', 'silence', 'throwin', 'cousin',
] as const

/** Every set a trick can belong to. */
export const sets = ['base', ...themes, 'signatures', 'junk'] as const

export type ThemeId = (typeof themes)[number]
export type SetId = (typeof sets)[number]

export const tricks = byId('tricks', tBase, tDoorstep, tTeahouse, tTalltales, tCrowd, tPatter, tSobstory, tSilence, tThrowin, tGrip, tCousin, tSignatures, tJunk)
export const customers = byId('customers', cMon, cTue, cWed, cThu, cCarat, cBig, cBuyer, cCat)
export const goods = byId('goods', gMon, gTue, gWed, gThu)
export const ribbons = byId('ribbons', ribbonsList)
export const keepers = byId('keepers', keepersList)
export const alley = byId('alley', alleyList)
export const seasons = byId('seasons', seasonsList)
export const letters = byId('letters', lettersList)
export const unlocks = byId('unlocks', unlocksList)
export const feats = byId('feats', featsList)
export const feuds = byId('feuds', feudsList)
export const lines = mergeLines(lTricks1, lTricks2, lTricks3, lTricks4, lMon, lTue, lWed, lThu, lBig, lBuyer, lKeepers, lHikmet, lStools, lShout)
