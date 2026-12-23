import { afterEach, describe, expect, it } from 'vitest'
import { act, newWeek } from '../../src/core/index.ts'
import { click, look, openPage, perform, reload } from '../../tools/page.mjs'
import { planFor } from '../../tools/plan.mjs'

const opened = []
afterEach(async () => {
  for (const one of opened.splice(0)) {
    const { errors } = await look(one.page)
    await one.close()
    expect([...one.problems, ...errors]).toEqual([])
  }
})

async function open(seed, options = {}) {
  const one = await openPage({ size: '800x450', ...options, query: { seed, speed: '8', mute: '' } })
  opened.push(one)
  return one.page
}

const plain = (value) => JSON.parse(JSON.stringify(value))
const stateOf = (page) => page.evaluate(() => window.__fo.state())
const namesOf = async (page) => (await look(page)).rects.map(({ name }) => name)

async function playOn(page, actions) {
  for (const [i, action] of actions.entries()) await perform(page, action, i % 2 ? 'keys' : 'mouse')
}

describe('a haggle by mouse and keys', () => {
  it('ends, after two reloads in the middle, exactly where the core ends', async () => {
    const { setup, steps } = planFor('e2e', 60)
    const end = steps.findIndex(({ state }) => state.haggle?.phase === 'done')
    const actions = steps.slice(0, end + 1).map(({ action }) => action)
    expect(actions.length).toBeGreaterThan(8)
    const third = Math.floor(actions.length / 3)

    const page = await open('e2e')
    await playOn(page, actions.slice(0, third))
    await reload(page)
    await playOn(page, actions.slice(third, 2 * third))
    // Not even time to finish the movement.
    await reload(page)
    await playOn(page, actions.slice(2 * third))

    const { actions: done, state, shown } = await look(page)
    const run = newWeek(setup)
    for (const action of done) act(run, action)
    expect(state).toEqual(plain(run))
    expect(state).toEqual(plain(steps[end].state))
    expect(state.sales).toHaveLength(1)
    expect(shown?.tile).toBe(run.haggle.tile)
  })
})

describe('the run', () => {
  it('goes on from the copy before it when the newest one is torn', async () => {
    const { steps } = planFor('e2e', 5)
    const page = await open('e2e')
    await playOn(page, steps.map(({ action }) => action))
    await page.evaluate(() => localStorage.setItem('fo.run', localStorage.getItem('fo.run').slice(0, 500)))
    await reload(page)
    expect(await stateOf(page)).toEqual(plain(steps[3].state))
  })

  it('is followed by a second tab', async () => {
    const page = await open('e2e')
    const other = await page.context().newPage()
    await other.goto(page.url())
    await other.waitForFunction(() => window.__booted === true)
    const { steps } = planFor('e2e', 2)
    await playOn(page, steps.map(({ action }) => action))
    await other.waitForFunction(() => window.__fo.actions().length === 2)
    expect((await look(other)).state).toEqual(await stateOf(page))
  })

  it('can be taken along as text and brought back', async () => {
    const { steps } = planFor('e2e', 4)
    const page = await open('e2e')
    await playOn(page, steps.map(({ action }) => action))
    const before = await stateOf(page)
    await click(page, 'menu')
    await look(page)
    await click(page, 'copy')
    const text = await page.locator('textarea').inputValue()
    expect(JSON.parse(text).data.actions).toHaveLength(4)
    await page.keyboard.press('Escape')
    await click(page, 'newrun')
    expect(await stateOf(page)).toEqual(before)
    await click(page, 'newrun')
    expect((await look(page)).actions).toHaveLength(0)

    await click(page, 'menu')
    await look(page)
    await click(page, 'bring')
    await page.locator('textarea').fill(text.slice(5))
    await page.getByText('Open it').click()
    expect(await page.locator('dialog p').innerText()).toContain('Nobody here can read this')
    await page.locator('textarea').fill(`  ${text}\n`)
    await page.getByText('Open it').click()
    expect(await stateOf(page)).toEqual(before)
    expect(await namesOf(page)).toContain('menu')
  })

  it('is handed to the next version of the page', async () => {
    const { steps } = planFor('e2e', 4)
    const page = await open('e2e', {
      async prepare(fresh) {
        await fresh.addInitScript(() => {
          const kept = window.name
          Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied') } })
          window.claude = { hot: {
            ready: (start) => start(kept ? JSON.parse(kept) : undefined),
            snapshot: (keep) => { window.kept = keep },
          } }
        })
      },
    })
    // Without storage the game says so, once, and offers the run.
    expect((await look(page)).rects.map(({ name }) => name).sort()).toEqual(['copy', 'on'])
    await click(page, 'on')
    await look(page)
    await playOn(page, steps.map(({ action }) => action))
    const before = await stateOf(page)
    await page.evaluate(() => { window.name = JSON.stringify(window.kept()) })
    await reload(page)
    expect(await stateOf(page)).toEqual(before)
  })
})

describe('settings', () => {
  it('work at once, by mouse and keyboard, and after a reload', async () => {
    const page = await open('e2e')
    await page.keyboard.press('m')
    await look(page)
    await click(page, 'largetext')
    await click(page, 'noflash')
    await click(page, 'volume:music')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Escape')
    expect(await namesOf(page)).toContain('go')
    const settings = () => page.evaluate(() => JSON.parse(localStorage.getItem('fo.settings')).data)
    const before = await settings()
    expect(before).toMatchObject({ largeText: true, noFlash: true })
    expect(before.volumes.music).toBeLessThan(0.6)
    await reload(page)
    expect(await settings()).toEqual(before)
  })
})
