import { Container } from 'pixi.js'
import { colours, Label, paper, type SceneMaker } from '../../view/engine/index.ts'
import { dusk, takeRunAlong, type Shop } from './parts.ts'

export interface Notice {
  title: string
  text: string
  offerRun?: boolean
}

const width = 460

/** A slip of paper that says one thing once. */
export const noticeScene = (shop: Shop): SceneMaker => ({ root, ui, stage, close }) => ({
  enter(params) {
    const { title, text, offerRun = false } = params as unknown as Notice
    const head = new Label(title, 'name', { fill: colours.madder, outline: 0 })
    const words = new Label(text, 'body', { fill: colours.ink, width: width - 60 })
    const height = words.textHeight + 110
    const slip = new Container({ children: [paper(width, height, width / 2, 7), head, words] })
    head.position.set(30, 34)
    words.position.set(30, 76)
    slip.position.set((1280 - width) / 2, 330 - height / 2)
    root.addChild(dusk(stage), slip)
    const y = slip.y + height - 6
    ui.tag({ name: 'on', label: 'Play on', command: 'continue', dye: 'saffron', x: offerRun ? 740 : 640, y, press: close })
    if (offerRun) ui.tag({ name: 'copy', label: 'Take the run', dye: 'indigo', x: 540, y, press: () => takeRunAlong(shop) })
  },
})
