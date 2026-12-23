import 'pixi.js/unsafe-eval'
import './fonts.css'
import './style.css'
import { startApp, type App, type Kept } from './app/app.ts'

/** Where our page is published it may be replaced while somebody plays. This hands the state over. */
interface HotPage {
  data?: Kept
  ready?(start: (kept?: Kept) => void): void
  snapshot?(keep: () => Kept): void
}

declare global {
  interface Window {
    __booted?: boolean
    claude?: { hot?: HotPage }
  }
}

async function start(kept: Kept | undefined): Promise<void> {
  const app: App = await startApp(kept ?? {})
  window.claude?.hot?.snapshot?.(app.keep)
  window.__fo = app.testMode
  window.__booted = true
}

const hot = window.claude?.hot
if (hot?.ready) hot.ready((kept) => void start(kept ?? hot.data))
else void start(hot?.data)
