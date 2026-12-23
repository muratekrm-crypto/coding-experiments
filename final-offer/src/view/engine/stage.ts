import 'pixi.js/unsafe-eval'
import { autoDetectRenderer, Container, Rectangle, type WebGLRenderer } from 'pixi.js'
import type { Clock } from './clock.ts'
import type { Box } from './hit.ts'
import { colours, houseFrame, setSharpness, type Bounds } from './skin.ts'
import { setTextResolution } from './text.ts'

export const stageWidth = 1280
export const stageHeight = 720

export interface View {
  /** CSS pixels for one stage pixel. */
  scale: number
  /** Device pixels for one stage pixel: draw textures at this size. */
  sharpness: number
  /** What the window shows, in stage pixels. Starts below zero where there is room beside the stage. */
  visible: Bounds
}

export type FramePainter = (visible: Bounds, stage: Bounds) => Container

export interface Stage {
  readonly canvas: HTMLCanvasElement
  readonly renderer: WebGLRenderer
  readonly view: View
  /** Holds the three below, in stage pixels. */
  readonly root: Container
  /** The scenes. Shaken as one. */
  readonly world: Container
  /** Notes, key hints, flashes: above everything, never shaken. */
  readonly overlay: Container
  /** Paints what surrounds the stage; called again whenever the window changes. */
  setFrame(paint: FramePainter): void
  onResize(listener: (view: View) => void): () => void
  /** The graphics card forgot everything. Words and drawings come back by themselves; textures drawn on the card do not. */
  onRestore(listener: () => void): () => void
  render(): void
  toStage(x: number, y: number): { x: number; y: number }
  /** Where the canvas is on the page. */
  screen(): Box
  readonly canFullscreen: boolean
  /** In or out. Must be called from a click or a key; does nothing where it is not allowed. */
  toggleFullscreen(): void
}

/** Larger pictures cost a lot and nobody sees the difference. */
const mostPixels = 5120

export async function createStage(parent: HTMLElement): Promise<Stage> {
  const renderer = await autoDetectRenderer({
    preference: ['webgl'],
    background: colours.house,
    antialias: true,
    autoDensity: true,
    accessibilityOptions: { enabledByDefault: false, activateOnTab: false },
  }) as WebGLRenderer
  // Input is ours alone (input.ts); Pixi's own listeners would only cost time.
  renderer.events.setTargetElement(null as never)

  const canvas = renderer.canvas as HTMLCanvasElement
  canvas.style.cssText += ';position:absolute;inset:0;touch-action:none;outline:none;user-select:none'
  if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative'
  parent.append(canvas)

  const world = new Container()
  world.pivot.set(stageWidth / 2, stageHeight / 2)
  world.position.set(stageWidth / 2, stageHeight / 2)
  const frame = new Container()
  const overlay = new Container()
  const root = new Container({ children: [world, frame, overlay] })
  let base = new Container({ children: [root] })

  const resizeListeners = new Set<(view: View) => void>()
  const restoreListeners = new Set<() => void>()
  let paint: FramePainter = houseFrame
  let view: View = { scale: 1, sharpness: 1, visible: new Rectangle(0, 0, stageWidth, stageHeight) }

  function paintFrame(): void {
    for (const old of frame.removeChildren()) old.destroy({ children: true })
    const { visible } = view
    if (visible.width - stageWidth > 0.5 || visible.height - stageHeight > 0.5) {
      frame.addChild(paint(visible, { x: 0, y: 0, width: stageWidth, height: stageHeight }))
    }
  }

  function render(): void {
    if (renderer.context.isLost) return
    try {
      renderer.render({ container: base })
    } catch (error) {
      // Pixi keeps the half-made list of what to draw with this container and would trip over it again.
      base = new Container({ children: [root] })
      throw error
    }
  }

  function fit(): void {
    const width = Math.max(1, parent.clientWidth)
    const height = Math.max(1, parent.clientHeight)
    const density = Math.min(window.devicePixelRatio || 1, mostPixels / Math.max(width, height))
    const scale = Math.min(width / stageWidth, height / stageHeight)
    const left = Math.round((width - stageWidth * scale) / 2)
    const top = Math.round((height - stageHeight * scale) / 2)
    view = {
      scale, sharpness: scale * density,
      visible: { x: -left / scale, y: -top / scale, width: width / scale, height: height / scale },
    }
    renderer.resize(width, height, density)
    root.scale.set(scale)
    root.position.set(left, top)
    setTextResolution(view.sharpness)
    setSharpness(view.sharpness)
    paintFrame()
    for (const listener of resizeListeners) listener(view)
    // Resizing empties the canvas. Drawing in the same task means that nobody sees it empty.
    render()
  }

  fit()
  new ResizeObserver(fit).observe(parent)
  watchDensity(fit)
  canvas.addEventListener('webglcontextrestored', () => {
    // Pixi forgets what it had bound to the first 16 texture units only; cards with more would show black pictures.
    renderer.texture.resetState()
    for (const listener of restoreListeners) listener()
    render()
  })

  return {
    canvas, renderer, root, world, overlay, render,
    get view() { return view },
    setFrame(painter) {
      paint = painter
      paintFrame()
    },
    onResize(listener) {
      resizeListeners.add(listener)
      return () => void resizeListeners.delete(listener)
    },
    onRestore(listener) {
      restoreListeners.add(listener)
      return () => void restoreListeners.delete(listener)
    },
    toStage: (x, y) => ({ x: (x - root.x) / root.scale.x, y: (y - root.y) / root.scale.y }),
    screen: () => canvas.getBoundingClientRect(),
    get canFullscreen() { return document.fullscreenEnabled === true },
    toggleFullscreen() {
      const change = document.fullscreenElement ? document.exitFullscreen() : parent.requestFullscreen?.()
      change?.catch(() => undefined)
    },
  }
}

/** The size in CSS pixels stays when a window moves to a sharper screen, so that has to be watched on its own. */
function watchDensity(changed: () => void): void {
  const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
  query.addEventListener('change', () => {
    changed()
    watchDensity(changed)
  }, { once: true })
}

/** Runs the clock with the browser's frames; time stops while the tab is hidden or the graphics card is away. */
export function driveClock(clock: Clock, stage: Stage): void {
  const loop = (stamp: number): void => {
    requestAnimationFrame(loop)
    clock.frame(stamp)
  }
  requestAnimationFrame(loop)

  const watch = (): void => (document.hidden ? clock.pause('hidden') : clock.resume('hidden'))
  document.addEventListener('visibilitychange', watch)
  watch()
  stage.canvas.addEventListener('webglcontextlost', () => clock.pause('context'))
  stage.canvas.addEventListener('webglcontextrestored', () => clock.resume('context'))
}
