import type { Drawer, Kind } from './document.ts'
import type { Listener } from './game.ts'

/** What stays when a run is over. */
export interface Profile {
  /** Customers who were served, in all runs. */
  sales: number
  bestPrice: number
}

export const profileKind: Kind<Profile> = {
  key: 'fo.profile',
  version: 1,
  accept(data) {
    const { sales, bestPrice } = data as Profile
    if (!Number.isFinite(sales) || !Number.isFinite(bestPrice)) throw new Error('not a profile')
    return { sales, bestPrice }
  },
}

export interface ProfileDesk {
  readonly profile: Readonly<Profile>
  readonly hear: Listener
}

export function createProfile(drawer: Drawer<Profile>, kept: readonly unknown[] = []): ProfileDesk {
  let profile = drawer.read(kept) ?? { sales: 0, bestPrice: 0 }
  return {
    get profile() { return profile },
    hear({ events }) {
      for (const event of events) {
        if (event.e !== 'sold') continue
        profile = { sales: profile.sales + 1, bestPrice: Math.max(profile.bestPrice, event.price) }
        drawer.write(profile)
      }
    },
  }
}
