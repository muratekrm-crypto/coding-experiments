import { FillGradient, Graphics } from 'pixi.js'
import { Card, prepareCards } from '../../../src/view/card.ts'
import { colours, type SceneContext, type SceneMaker } from '../../../src/view/engine/index.ts'
import { allTricks, faceOf } from './hand-faces.ts'

/** The lit cloth, the runner and the edge of the stage: enough of the theatre to judge the hand in front of it. */
export function theatre({ onGone }: SceneContext): Graphics {
  const light = new FillGradient({
    type: 'radial', center: { x: 0.5, y: 0.4 }, innerRadius: 0, outerCenter: { x: 0.5, y: 0.4 }, outerRadius: 0.72, textureSpace: 'local',
    colorStops: [{ offset: 0, color: '#fffef2' }, { offset: 0.35, color: '#ffe9a3' }, { offset: 0.75, color: '#f08f7a' }, { offset: 1, color: '#8d4a86' }],
  })
  onGone(() => light.destroy())
  const g = new Graphics().rect(-20, -20, 1320, 500).fill(light).rect(-20, 474, 1320, 290).fill(colours.house)
  for (let i = 0; i < 6; i++) g.rect(262 + i * 144, 404, 142, 46).fill(i === 5 ? '#d87a0c' : ['#941338', '#28296f'][i % 2]!).stroke({ width: 3, color: colours.ink })
  return g.rect(-20, 450, 1320, 26).fill(colours.houseLight).rect(-20, 474, 1320, 4).fill(colours.ink)
}

/** Every card there is, in rows, to read them. */
export const wallScene: SceneMaker = (context) => ({
  async enter(params) {
    const { root, stage } = context
    const from = Number(params.from ?? 0)
    root.addChild(new Graphics().rect(-20, -20, 1320, 760).fill(colours.house))
    const faces = allTricks.slice(from, from + 21).map((id, i) => ({ ...faceOf(id, i), ...(id === 'special' && { ribbon: 'gold' }), ...(id === 'silly' && { ribbon: 'red', badge: '+3' }) }))
    await prepareCards(stage, faces)
    faces.forEach((face, i) => {
      const card = root.addChild(new Card(context, face))
      card.position.set(140 + (i % 7) * 166, 130 + Math.floor(i / 7) * 230)
    })
  },
})
