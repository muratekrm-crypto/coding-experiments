import { Container, FillGradient, Graphics, Rectangle } from 'pixi.js'
import { callOdds, customerDef, favourCost, goodsDef, priceOf, shakeOdds, trickDef, type Action, type RunState } from '../../core/index.ts'
import { coins, colours, Counter, Label, paper, type Command, type Drag, type Motion, type SceneMaker } from '../../view/engine/index.ts'
import type { Game, Hud, Told } from '../../view/game.ts'
import { choose, type Choosing } from './choosing.ts'
import { nameOf, wordsOf } from './words.ts'

const runner = { left: 262, tile: 144, top: 404, bottom: 450 }
const hand = { left: 236, right: 1010, top: 508, width: 132, height: 176 }
const edge = { PRICE: colours.madder, CHARM: colours.turquoise, SCHEME: '#6b3fa0' }

/**
 * The table without its theatre: everything one has to know, every action by mouse and by keyboard, under the names that
 * `docs/app-howto.md` promises to the tools. The haggle on stage takes its place.
 */
export const plainScene = (game: Game): SceneMaker => ({ root, ui, input, motion, open, onGone }) => {
  const back = root.addChild(new Container())
  const price = new Counter({ look: 'price' })
  const person = new Container()
  let front = root.addChild(new Container())
  let controls: { remove(): void }[] = []
  let story: Motion | undefined
  let choosing: Choosing | undefined
  let detach = (): void => undefined
  const shownCards = new Map<number, Container>()

  const placeOf = (tile: number): number => runner.left + (tile + 0.5) * runner.tile
  const tileAt = (x: number): number => Math.round((x - runner.left) / runner.tile - 0.5)

  const hud: Hud = {
    show(run) {
      story?.cancel()
      choosing = undefined
      settle(run)
      draw(run)
    },
    play({ events, after, before }) {
      choosing = undefined
      if (before.haggle?.cust !== after.haggle?.cust) settle(after)
      draw(after)
      story = motion.script(async (m) => {
        for (const event of events) {
          if (event.e === 'walk') await m.to(person, { x: placeOf(event.to) }, 130 + 60 * Math.abs(event.to - event.from), 'inOut')
          if (event.e === 'price' || event.e === 'home') await m.parallel(price.roll(m, event.to, 260), m.wait(120))
        }
        settle(after)
      })
    },
    hurry: () => story?.hurry(),
    get idle() { return !story?.running },
    shown() {
      const digits = price.children.map((glyph) => ('text' in glyph ? String(glyph.text) : '')).join('').replace(/\D/g, '')
      const cards = [...shownCards].filter(([, view]) => !view.destroyed).sort(([, a], [, b]) => a.x - b.x)
      return { price: price.visible ? Number(digits) : null, tile: person.visible ? tileAt(person.x) : null, hand: cards.map(([uid]) => uid) }
    },
  }

  /** Price and person exactly as the state says. */
  function settle(run: RunState): void {
    const s = run.haggle
    price.visible = person.visible = Boolean(s)
    if (!s) return
    if (price.value !== priceOf(s) || !hud.idle) price.value = priceOf(s)
    person.x = placeOf(s.tile)
  }

  const put = <T extends Container>(view: T, x: number, y: number): T => {
    view.position.set(x, y)
    return front.addChild(view)
  }

  function draw(run: RunState): void {
    for (const control of controls.splice(0)) control.remove()
    shownCards.clear()
    front.destroy({ children: true })
    front = root.addChild(new Container())
    put(new Label(`[day] ${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'][run.day]}`, 'strong'), 110, 24)
    if (run.haggle) drawTable(run)
    drawPurse(run)
    drawStools(run)
    drawActions(run)
    root.addChild(person, front, price)
  }

  function drawTable(run: RunState): void {
    const s = run.haggle!
    const { name, habit, soft } = customerDef(s.cust)
    put(paper(300, 128, 150, 3), 930, 20)
    put(new Label(name, 'name', { fill: colours.madder, outline: 0, size: 23 }), 950, 36)
    const does = put(new Label(habit.line, 'small', { fill: colours.ink, width: 262 }), 950, 66)
    put(new Label(`[heart] ${soft.line} ${s.soft.now}/${s.soft.goal}`, 'small', { fill: colours.ink, width: 262 }), 950, 72 + does.textHeight)
    put(paper(280, 100, 140, 5), 500, 14)
    put(new Label(`${goodsDef(s.goods).name}\nworth ${coins(s.worth)}`, 'small', { anchor: [0.5, 0.5], width: 190, align: 'centre' }), 125, 391)

    s.runner.forEach((tile, i) => {
      const x = runner.left + i * runner.tile
      const door = i === s.runner.length - 1
      put(new Graphics().rect(x + 2, runner.top, runner.tile - 4, runner.bottom - runner.top).fill(door ? colours.saffron : i % 2 ? '#7a2140' : '#8f2a47'), 0, 0)
      if (tile.x && i) put(new Label(tile.here ? `×${tile.x}` : '· · ·', 'name', { anchor: [0.5, 0.5] }), x + runner.tile / 2, runner.bottom - 22)
    })
    const carried = s.carried ? s.runner[s.carried]!.x : 0
    if (carried) put(new Label(`carries ×${carried}`, 'strong', { anchor: [0.5, 1], fill: colours.saffron }), placeOf(s.tile), 254)

    const total = s.strings.length
    s.strings.forEach((beads, i) => {
      for (let k = 0; k < beads; k++) {
        const fallen = i < s.string || (i === s.string && k < s.bead)
        put(new Graphics().circle(0, 0, 7).fill(fallen ? '#4a2c4c' : colours.bone), 640 + (i - (total - 1) / 2) * 110 + (k - (beads - 1) / 2) * 20, 478)
      }
    })
    if (s.phase === 'look') drawCards(run, game.legal().flatMap((action) => (action.a === 'take' ? [action.uid] : [])), 236, true)
    drawCards(run, s.hand, hand.top, false)
    if (s.phase === 'talk') {
      const glass = put(new Label(s.freeSwallows > s.on.swallowed ? '[glass]' : '[glass-empty]', 'title', { anchor: [0.5, 0.5] }), 1052, 666)
      controls.push(input.add(glass, { name: 'glass', area: new Rectangle(-32, -32, 64, 64), note: () => ({ title: 'Water', text: 'Drop a trick here to swallow it.' }) }))
    }
  }

  function drawCards(run: RunState, uids: readonly number[], y: number, looking: boolean): void {
    const step = Math.min(146, (hand.right - hand.left - hand.width) / Math.max(1, uids.length - 1))
    uids.forEach((uid, i) => {
      // A gap: while they look at the pile, the next trick has not come yet.
      const card = run.haggle!.cards[uid]
      if (!card) return
      const { name, type } = trickDef(card.id)
      const place = put(new Container(), hand.left + i * step, y)
      const inside = place.addChild(new Container())
      const picked = choosing?.picked.includes(uid) || choosing?.uid === uid
      inside.y = picked ? -18 : 0
      inside.addChild(
        new Graphics().roundRect(0, 0, hand.width, hand.height, 9).fill(colours.bone).stroke({ width: picked ? 7 : 4, color: picked ? colours.saffron : edge[type], alignment: 1 }),
        new Graphics().rect(8, 8, hand.width - 16, 9).fill(edge[type]),
        moved(new Label(name, 'name', { fill: colours.ink, outline: 0, size: 19, width: hand.width - 22, align: 'centre' }), 11, 26),
        moved(new Label(wordsOf(card.id, 'line'), 'strong', { fill: colours.ink, size: 17, width: hand.width - 20, align: 'centre' }), 10, 112),
      )
      if (!looking) shownCards.set(uid, place)
      const slot = (i + 1) as 1 | 2 | 3 | 4 | 5
      const keyed = i < 5 && choosing?.kind !== 'option' && (looking || run.haggle!.phase !== 'look')
      controls.push(input.add(place, {
        name: `card:${uid}`, area: new Rectangle(0, 0, Math.min(hand.width, uids.length > 5 ? step : hand.width), hand.height),
        ...(keyed && { command: `play${slot}` as Command }),
        note: () => ({ title: name, text: wordsOf(card.id, 'text') }),
        press: () => press(uid),
        look: ({ lit }) => { if (!picked) inside.y = lit ? -10 : 0 },
        drag: (drag) => dragged(uid, inside, drag),
      }))
    })
  }

  const moved = <T extends Container>(view: T, x: number, y: number): T => {
    view.position.set(x, y)
    return view
  }

  function drawPurse(run: RunState): void {
    const rent = run.haggle ? `[rent] ${coins(run.haggle.rent)}    ` : ''
    put(new Label(`${rent}[biscuit] ${run.biscuits}`, 'strong'), 24, 500)
    put(new Label(`[favour] ${run.favours}`, 'strong'), 24, 532)
    put(receiptOf(game.told()), 24, 564)
  }

  function drawStools(run: RunState): void {
    const uses = new Map(game.legal().flatMap((action) => (action.a === 'seat' || action.a === 'use' ? [[action.i, action] as const] : [])))
    run.stools.forEach((id, i) => {
      const action = uses.get(i)
      const seat = put(new Label(`[stool] ${customerDef(id).name}`, 'small', { anchor: [0.5, 0.5], ...(action && { fill: colours.saffron }) }), 330 + i * 190, 216)
      controls.push(input.add(seat, {
        name: `stool:${i}`, area: new Rectangle(-90, -18, 180, 36), note: () => ({ title: customerDef(id).name, text: customerDef(id).gift.text }),
        ...(action && { press: () => void game.dispatch(action) }),
      }))
    })
  }

  /** Everything that is not a card hangs on the right as a tag. */
  function drawActions(run: RunState): void {
    const tags: [name: string, label: string, press: () => void, command: Command | undefined][] = []
    const offer = (name: string, label: string, action: Action, command?: Command): void => {
      tags.push([name, label, () => void game.dispatch(action), command])
    }
    if (choosing) {
      if (choosing.kind === 'option') for (const i of choosing.offers) tags.push([`pick:${i}`, optionOf(run, choosing.uid, i), () => pick(i), `play${i + 1}` as Command])
      if (choosing.ready) tags.push(['done', 'That is all', finish, 'continue'])
      tags.push(['never', 'Something else', forget, 'back'])
    } else {
      for (const action of game.legal()) {
        if (action.a === 'go') offer('go', run.haggle ? 'Next, please' : 'Open the shop', action, 'continue')
        if (action.a === 'wait') offer('wait', 'Say nothing', action, 'continue')
        if (action.a === 'hand') offer('hand', 'Take the hand', action, 'hand')
        if (action.a === 'shake') offer('shake', shakeWords(run), action, 'shake')
        if (action.a === 'sold') offer('sold', `Sold! ${coins(priceOf(run.haggle!))}`, action, 'sold')
        if (action.a === 'call') offer(action.for, callWords(run, action.for), action)
        if (action.a === 'letgo') offer('letgo', 'Let them go', action)
        if (action.a === 'thank') offer('thank', `Thank ${customerDef(run.guest).name}`, action, 'continue')
        if (action.a === 'again') offer('again', `Deal again −${favourCost(run.haggle!)} [favour]`, action, 'favour')
      }
      if (run.phase === 'end') tags.push(['newrun', 'Another week', () => game.again(), 'continue'])
    }
    // In the handshake and at the door the hand is empty, so the big questions hang in the middle.
    const middle = !choosing && !shownCards.size
    tags.forEach(([name, label, press, command], i) => {
      const x = middle ? 640 + (i - (tags.length - 1) / 2) * 300 : 1150
      const tag = ui.tag({ name, label, press, x, y: middle ? 530 : 470 + i * 78, cord: 24, parent: front, dye: i ? 'indigo' : 'madder', ...(command && { command }) })
      controls.push(tag)
    })
  }

  /** The two halves of a line with a stroke in the middle are the two options. */
  const optionOf = (run: RunState, uid: number, i: number): string => wordsOf(run.haggle!.cards[uid]!.id, 'line').split(' / ')[i] ?? `Number ${i + 1}`

  function shakeWords(run: RunState): string {
    const { price: then, breakers, of } = shakeOdds(run)
    return `Shake: ${coins(then)}, ${breakers.length} of ${of} break`
  }

  function callWords(run: RunState, full: 'half' | 'full'): string {
    const odds = callOdds(run)
    return full === 'half' ? `Half price: ${coins(odds.half)}` : `Come back! ${coins(odds.full)}, ${odds.hits} of ${odds.of}`
  }

  function press(uid: number): void {
    if (choosing?.kind === 'tricks' && uid !== choosing.uid) {
      const { picked, offers } = choosing
      if (picked.includes(uid)) return ask(choosing.uid, picked.filter((other) => other !== uid))
      if (offers.includes(uid)) pick(uid)
      return
    }
    if (choosing) return forget()
    if (!game.dispatch({ a: 'take', uid })) ask(uid, [])
  }

  function ask(uid: number, picked: number[]): void {
    const isOption = Boolean(trickDef(game.run.haggle!.cards[uid]!.id).choose?.of)
    const next = choose(game.legal(), uid, isOption, picked)
    if (!next) return
    if ('a' in next) return void game.dispatch(next)
    choosing = next
    draw(game.run)
  }

  const pick = (n: number): void => { if (choosing) ask(choosing.uid, [...choosing.picked, n]) }
  const finish = (): void => { if (choosing) game.dispatch({ a: 'play', uid: choosing.uid, pick: choosing.picked }) }
  function forget(): void {
    choosing = undefined
    draw(game.run)
  }

  /** Over the edge of the stage it is played, over the glass it is swallowed, anywhere else it goes back. */
  function dragged(uid: number, inside: Container, { phase, x, y, dx, dy }: Drag): void {
    inside.position.set(dx, dy)
    if (phase === 'start' || phase === 'move') return
    inside.position.set(0, 0)
    if (phase === 'cancel') return
    if (Math.hypot(x - 1052, y - 666) < 60) game.dispatch({ a: 'swallow', uid })
    else if (y < 470) press(uid)
  }

  return {
    enter() {
      const cloth = new FillGradient({ type: 'linear', end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: '#4a2038' }, { offset: 0.55, color: '#c2703a' }, { offset: 1, color: '#7a3a34' }] })
      onGone(() => cloth.destroy())
      back.addChild(
        new Graphics().rect(0, 0, 1280, 460).fill(cloth), new Graphics().rect(0, 460, 1280, 260).fill(colours.houseLight),
        new Graphics().roundRect(20, 330, 210, 122, 8).fill('#4a2330'),
      )
      price.position.set(640, 68)
      person.addChild(new Graphics().ellipse(0, -52, 30, 54).circle(0, -124, 24).fill(colours.ink), new Graphics().ellipse(0, -52, 18, 40).fill(colours.turquoise))
      person.y = runner.top + 14
      ui.tag({ name: 'menu', label: '[menu]', command: 'menu', dye: 'indigo', x: 60, y: -14, press: () => void open('settings') })
      detach = game.attach(hud)
    },
    leave: () => detach(),
    command(command) {
      const slot = Number(/^swallow([1-5])$/.exec(command)?.[1] ?? 0)
      const uid = game.run.haggle?.hand[slot - 1]
      return uid !== undefined && game.dispatch({ a: 'swallow', uid })
    },
  }
}

/** The last lines of the receipt: every change of the price, and who did it. */
function receiptOf(told: readonly Told[]): Label {
  const from = told.findLastIndex(({ events }) => events.some((event) => event.e === 'enter'))
  const lines = told.slice(Math.max(0, from)).flatMap(({ events }) => events.flatMap((event) => {
    if (event.e === 'price') return [`${coins(event.from)} › ${coins(event.to)}  ${nameOf(event.by)}`]
    if (event.e === 'home') return [`${coins(event.from)} › ${coins(event.to)}  home ×${event.x}`]
    return []
  }))
  return new Label(lines.slice(-6).join('\n'), 'small')
}
