// Everybody who can appear on the cloth. On its own, because slides need them too.
import { figures as fRifat } from './figures/rifat.ts'
import { figures as fRef } from './figures/ref.ts'
import { figures as fMonA } from './figures/monA.ts'
import { figures as fMonB } from './figures/monB.ts'
import { figures as fTueA } from './figures/tueA.ts'
import { figures as fTueB } from './figures/tueB.ts'
import { figures as fWed } from './figures/wed.ts'
import { figures as fThu } from './figures/thu.ts'
import { figures as fBigA } from './figures/bigA.ts'
import { figures as fBigB } from './figures/bigB.ts'
import { figures as fCat } from './figures/cat.ts'
import { figures as fBuyer } from './figures/buyer.ts'
import { figures as fKeepers } from './figures/keepers.ts'
import { figures as fLandlord } from './figures/landlord.ts'
import { byId } from './registry.ts'

export const figures = byId('figures', fRifat, fRef, fMonA, fMonB, fTueA, fTueB, fWed, fThu, fBigA, fBigB, fCat, fBuyer, fKeepers, fLandlord)
