import type { Input } from './input.ts'
import type { Stage } from './stage.ts'

/** Connects the real mouse, finger and keyboard to the input. */
export function listen(input: Input, stage: Stage): void {
  const { canvas } = stage
  let finger: number | undefined

  const on = (type: 'pointermove' | 'pointerdown' | 'pointerup' | 'pointercancel' | 'pointerleave', act: (x: number, y: number, touch: boolean, event: PointerEvent) => void): void => {
    canvas.addEventListener(type, (event) => {
      // A second finger is not a second player.
      if (finger !== undefined && event.pointerId !== finger) return
      const { x, y } = stage.screen()
      act(event.clientX - x, event.clientY - y, event.pointerType !== 'mouse', event)
    })
  }

  on('pointermove', input.pointer.move)
  on('pointerdown', (x, y, touch, event) => {
    window.focus()
    if (event.button !== 0) return
    finger = event.pointerId
    canvas.setPointerCapture(event.pointerId)
    input.pointer.down(x, y, touch)
  })
  on('pointerup', (x, y, touch, event) => {
    if (event.button !== 0) return
    finger = undefined
    input.pointer.up(x, y, touch)
  })
  on('pointercancel', () => {
    finger = undefined
    input.pointer.cancel()
  })
  on('pointerleave', () => input.pointer.leave())

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault()
    // A long press on a touch screen also sends this event; the input counts that itself.
    if (finger !== undefined) return
    const { x, y } = stage.screen()
    input.pointer.inspect(event.clientX - x, event.clientY - y)
  })

  canvas.addEventListener('wheel', (event) => {
    // Firefox counts in lines, some mice in pages.
    const unit = [1, 36, 500][event.deltaMode] ?? 1
    if (input.scroll(event.deltaY * unit)) event.preventDefault()
  }, { passive: false })

  window.addEventListener('blur', () => {
    finger = undefined
    input.pointer.cancel()
  })
  window.addEventListener('keydown', (event) => {
    const target = event.target
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return
    if (input.key(event)) event.preventDefault()
  })
}
