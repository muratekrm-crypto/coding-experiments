import 'pixi.js/unsafe-eval'
import { Application, Container, Text } from 'pixi.js'
import './fonts.css'
import './style.css'

declare global {
  interface Window { __booted?: boolean }
}

const letters = 'çğıöşü ÇĞİÖŞÜ'
const faces = ['400 1em "Rakkas"', '500 1em "Alegreya Sans"', '700 1em "Alegreya Sans"', '800 1em "Alegreya Sans"']

async function boot(): Promise<void> {
  // The sample holds letters of both subsets, so both files of every face are loaded.
  await Promise.all(faces.map((face) => document.fonts.load(face, letters)))

  const app = new Application()
  await app.init({
    background: '#1c0d1f',
    resizeTo: window,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
  })
  document.body.append(app.canvas)

  const title = new Text({ text: 'Final Offer', style: { fontFamily: 'Rakkas', fontSize: 120, fill: '#f6b01e' } })
  const line = new Text({
    text: `The bazaar opens soon. ${letters}`,
    style: { fontFamily: 'Alegreya Sans', fontWeight: '500', fontSize: 32, fill: '#fff0cf' },
  })
  title.anchor.set(0.5, 1)
  line.anchor.set(0.5, 0)
  line.y = 16

  const sign = new Container({ children: [title, line] })
  const centre = () => sign.position.set(app.screen.width / 2, app.screen.height / 2)
  app.renderer.on('resize', centre)
  centre()
  app.stage.addChild(sign)
  app.render()
  window.__booted = true
}

void boot()
