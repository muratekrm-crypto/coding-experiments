import { audio } from '../audio/index.ts'
import { createEngine } from '../view/engine/index.ts'
import { readAddress } from './address.ts'
import { fillShop, setupFor } from './content.ts'
import { createDrawer } from './document.ts'
import { createFullscreen } from './fullscreen.ts'
import { createGame, newSeed } from './game.ts'
import { createProfile, profileKind } from './profile.ts'
import { savedRun } from './savedrun.ts'
import { noticeScene, type Notice } from './screens/notice.ts'
import { plainScene } from './screens/plain.ts'
import { settingsScene } from './screens/settings.ts'
import { createSettings, settingsKind } from './settings.ts'
import { createStore, type Trouble } from './store.ts'
import { createTestMode, type TestMode } from './testmode.ts'

/** What one version of the page hands to the next one when it is published again: texts, as they lie in the drawer. */
export interface Kept {
  run?: unknown
  profile?: unknown
  settings?: unknown
}

export interface App {
  keep(): Kept
  testMode: TestMode
}

const troubleNotice: Record<Trouble, Notice> = {
  missing: { title: 'No ledger in this shop', text: 'This browser keeps nothing. Your run lasts as long as the page stays open. You can take it with you as text.', offerRun: true },
  full: { title: 'The ledger is full', text: 'This browser has no room left. Your run lasts as long as the page stays open. You can take it with you as text.', offerRun: true },
}
const lostNotice: Notice = { title: 'A page is torn', text: 'The last run cannot be read any more. We kept the page, and we opened a new one.' }

export async function startApp(kept: Kept): Promise<App> {
  fillShop()
  const wishes = readAddress(window.location.search)
  const engine = await createEngine({ manual: wishes.manual })
  const { scenes, errors, clock } = engine

  const notices: Notice[] = []
  let open = false
  /** Notices that come before the first scene wait for it. */
  function say(notice: Notice): void {
    notices.push(notice)
    if (open) sayAll()
  }
  function sayAll(): void {
    for (const notice of notices.splice(0)) void scenes.open('notice', { ...notice })
  }

  const store = createStore(() => window.localStorage, (trouble) => say(troubleNotice[trouble]))
  const runs = createDrawer(store, savedRun)
  const profiles = createDrawer(store, profileKind)
  const choices = createDrawer(store, settingsKind)

  const saved = runs.read([kept.run])
  if (runs.lost) say(lostNotice)
  // A seed in the address asks for that week; if it is the one that is being played, it goes on.
  const goesOn = saved && (wishes.seed === undefined || wishes.seed === saved.setup.seed)
  const game = createGame(goesOn ? saved : setupFor(wishes.seed ?? newSeed()), { drawer: runs, setupFor, report: errors.report })
  const profile = createProfile(profiles, [kept.profile])
  game.listen(profile.hear)

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const pace = { set speed(value: number) { clock.speed = wishes.speed ?? value } }
  const settings = createSettings(choices, { engine: engine.settings, clock: pace, game, audio, systemCalm: () => reduced.matches }, [kept.settings])
  reduced.addEventListener('change', settings.apply)
  // Another tab played on: this one follows instead of writing over it with its next action.
  window.addEventListener('storage', (event) => {
    const newer = event.key === savedRun.key && event.newValue ? runs.read() : undefined
    if (newer) game.load(newer)
  })

  audio.mute(wishes.mute)
  audio.listen(window)
  void audio.load()

  const shop = { game, runs, settings, fullscreen: createFullscreen(document) }
  scenes.home = 'haggle'
  scenes.add('haggle', plainScene(game))
  scenes.add('settings', settingsScene(shop))
  scenes.add('notice', noticeScene(shop))
  await scenes.go(wishes.scene ?? scenes.home)
  open = true
  sayAll()

  return {
    keep: () => ({ run: runs.text, profile: profiles.text, settings: choices.text }),
    testMode: createTestMode({
      engine, game, drawer: runs,
      setSpeed(factor) {
        wishes.speed = factor
        settings.apply()
      },
    }),
  }
}
