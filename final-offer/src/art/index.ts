import { slides as sBase } from './slides/base.ts'
import { slides as sDoorstep } from './slides/doorstep.ts'
import { slides as sTeahouse } from './slides/teahouse.ts'
import { slides as sTalltales } from './slides/talltales.ts'
import { slides as sCrowd } from './slides/crowd.ts'
import { slides as sPatter } from './slides/patter.ts'
import { slides as sSobstory } from './slides/sobstory.ts'
import { slides as sSilence } from './slides/silence.ts'
import { slides as sThrowin } from './slides/throwin.ts'
import { slides as sGrip } from './slides/grip.ts'
import { slides as sCousin } from './slides/cousin.ts'
import { slides as sSignatures } from './slides/signatures.ts'
import { slides as sJunk } from './slides/junk.ts'
import { goodsArt as gMon } from './goods/mon.ts'
import { goodsArt as gTue } from './goods/tue.ts'
import { goodsArt as gWed } from './goods/wed.ts'
import { goodsArt as gThu } from './goods/thu.ts'
import { sets as setShop } from './sets/shop.ts'
import { sets as setStreet } from './sets/street.ts'
import { sets as setNight } from './sets/night.ts'
import { sets as setAlley } from './sets/alley.ts'
import { sets as setShops } from './sets/shops.ts'
import { sets as setBox } from './sets/box.ts'
import { sets as setTable } from './sets/table.ts'
import { ribbons as ribbonList } from './ribbons.ts'
import { shopSigns as shopSignList } from './shopsigns.ts'
import { signs as signList } from './signs.ts'
import { byId } from './registry.ts'

export const slides = byId('slides', sBase, sDoorstep, sTeahouse, sTalltales, sCrowd, sPatter, sSobstory, sSilence, sThrowin, sGrip, sCousin, sSignatures, sJunk)
export const goodsArt = byId('goodsArt', gMon, gTue, gWed, gThu)
export const sets = byId('sets', setShop, setStreet, setNight, setAlley, setShops, setBox, setTable)
export const ribbons = byId('ribbons', ribbonList)
export const shopSigns = byId('shopSigns', shopSignList)
export const signs = byId('signs', signList)

export { figures } from './cast.ts'
