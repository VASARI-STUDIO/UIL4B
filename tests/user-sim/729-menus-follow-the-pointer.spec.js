// THE MENUS UNDER A MOVING POINTER: the right one opens, and stays while the hand travels to it.
//
// MUTATION: drop the turnedDown() check in PillNav's triggerLeave: the first test goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const NAMES = { create: 'Tools', discover: 'Discover', learn: 'Learn' }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** A pointer that travels: many small steps, never a jump. */
async function hand(page) {
  const middle = async (n) => { const b = await page.locator('.pnav-dest--menu').nth(n).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
  // The names move until the bar has its typeface and its account buttons, so take them once they hold still.
  await page.evaluate(() => document.fonts.ready)
  let last = ''
  await expect.poll(async () => { const now = String(await middle(2)); const still = now === last; last = now; return still }, { intervals: [400] }).toBe(true)
  const [T, D, L] = [await middle(0), await middle(1), await middle(2)]
  let at = [960, 560]
  await page.mouse.move(...at)
  const to = async (end, ms, least = 0) => {
    const steps = least || Math.max(4, Math.round(ms / 16))
    const start = at
    const from = Date.now()
    for (let i = 1; i <= steps; i += 1) {
      await page.mouse.move(start[0] + ((end[0] - start[0]) * i) / steps, start[1] + ((end[1] - start[1]) * i) / steps)
      const left = from + (ms * i) / steps - Date.now()
      if (left > 0) await sleep(left)
    }
    at = end
  }
  const shown = () => page.evaluate(() => document.querySelector('#pnav-mega:not([data-closing])')?.dataset.menu || 'none').then((id) => NAMES[id] || id)
  const rest = async (on, name) => { await to([on[0], 80], 60); await to(on, 50); await expect.poll(shown).toBe(name) }
  return { T, D, L, to, shown, rest, clear: async () => { await to([960, 880], 120); await page.keyboard.press('Escape'); await expect.poll(shown).toBe('none') } }
}

const PATHS = [
  ['Learn open, across to Tools and quickly down', 'Tools', async (h) => { await h.rest(h.L, 'Learn'); await h.to(h.T, 160); await h.to([h.T[0] + 60, 160], 70); await h.to([600, 200], 120) }],
  ['Learn open, a short stop on Tools, then down', 'Tools', async (h) => { await h.rest(h.L, 'Learn'); await h.to(h.T, 160); await sleep(60); await h.to([h.T[0], 160], 90) }],
  ['Learn open, back to Discover and straight down', 'Discover', async (h) => { await h.rest(h.L, 'Learn'); await h.to(h.D, 90); await h.to([h.D[0] + 10, 200], 90) }],
  ['Tools open, across to Learn and straight down', 'Learn', async (h) => { await h.rest(h.T, 'Tools'); await h.to(h.L, 160); await h.to([h.L[0] + 10, 200], 90) }],
  ['Tools open, diagonal to a far row over the other names', 'Tools', async (h) => { await h.rest(h.T, 'Tools'); await h.to([900, 240], 260) }],
  ['Tools open, a slow diagonal to a far row', 'Tools', async (h) => { await h.rest(h.T, 'Tools'); await h.to([1200, 260], 700) }],
  ['Discover open, diagonal down and back to its first rows', 'Discover', async (h) => { await h.rest(h.D, 'Discover'); await h.to([h.D[0] - 20, 330], 220) }],
  ['back and forth quickly, resting on Discover', 'Discover', async (h) => { await h.rest(h.T, 'Tools'); for (const p of [h.L, h.T, h.L, h.T, h.D]) await h.to(p, 90) }],
  ['back and forth slowly, resting on Learn', 'Learn', async (h) => { await h.rest(h.T, 'Tools'); for (const p of [h.D, h.L, h.D, h.T, h.D, h.L]) await h.to(p, 260) }],
  ['off the panel and straight back', 'Tools', async (h) => { await h.rest(h.T, 'Tools'); await h.to([300, 300], 150); await h.to([20, 500], 60); await h.to([300, 300], 50) }],
  ['gone, then back to the name while it closes', 'Tools', async (h) => { await h.rest(h.T, 'Tools'); await h.to([300, 300], 150); await h.to([20, 500], 60); await sleep(120); await h.to(h.T, 120) }],
  ['on past the names to a page with no menu', 'none', async (h) => { await h.rest(h.T, 'Tools'); await h.to([h.L[0] + 110, h.L[1]], 240) }],
  ['across the bar without stopping', 'none', async (h) => { await h.to([960, 100], 40); await h.to([960, 28], 40); await h.to([20, 28], 160); await h.to([20, 500], 80) }],
  ['over the bar and off the top of the page', 'none', async (h) => { await h.to([h.T[0], 300], 60); await h.to([h.T[0], 0], 80); await sleep(30); await h.to([1500, 300], 100) }],
  ['up from a picture to Discover and down again', 'Discover', async (h) => { await h.rest(h.T, 'Tools'); await h.to([500, 300], 150); await h.to(h.D, 140); await h.to([h.D[0] + 20, 240], 110) }],
]

test.describe('a mouse on the bar at 1920', () => {
  test.use({ viewport: { width: 1920, height: 950 } })

  test('fifteen ways of moving each end on the menu that was meant', async ({ page }) => {
    test.setTimeout(120_000)
    watch(page, 'someone reaching for a menu')
    await go(page, '/tools')
    const h = await hand(page)
    const wrong = []
    for (const [name, want, move] of PATHS) {
      await h.clear()
      await move(h)
      await sleep(450)
      const got = await h.shown()
      if (got !== want) wrong.push(`${name}: wanted ${want}, got ${got}`)
    }
    expect(wrong).toEqual([])
  })

  test('turning down into a menu works from any height on its name', async ({ page }) => {
    test.setTimeout(60_000)
    watch(page, 'someone who crosses the names low or high')
    await go(page, '/tools')
    const h = await hand(page)
    const wrong = []
    for (const off of [-16, -8, 0, 8, 16]) {
      await h.clear()
      await h.rest(h.T, 'Tools')
      await h.to([h.T[0], h.T[1] + off], 60)
      await h.to([h.D[0], h.D[1] + off], 110)
      // A step every few pixels, as a mouse reports, so nothing lying over the name's edge is jumped.
      await h.to([h.D[0] + 1, 64], 50, 9)
      await h.to([h.D[0] + 6, 200], 90)
      await sleep(450)
      if (await h.shown() !== 'Discover') wrong.push(off)
    }
    expect(wrong).toEqual([])
    // Nothing lies over the names while a menu is open.
    const covered = await page.evaluate(() => [...document.querySelectorAll('.pnav-dest--menu')].filter((el) => {
      const b = el.getBoundingClientRect()
      return !el.contains(document.elementFromPoint(b.left + b.width / 2, b.bottom - 2))
    }).length)
    expect(covered).toBe(0)
  })

  test('a slow line to a far row keeps the menu, and stopping on a name still swaps it', async ({ page }) => {
    watch(page, 'a slow hand')
    await go(page, '/tools')
    const h = await hand(page)
    await h.rest(h.T, 'Tools')
    await h.to([h.T[0] + 760, 150], 2600, 220)
    expect(await h.shown()).toBe('Tools')
    await h.to([h.T[0], h.T[1]], 300)
    await h.to([h.D[0], h.D[1]], 500)
    await expect.poll(h.shown).toBe('Discover')
  })

  test('a menu does not cover the page its own name just opened', async ({ page }) => {
    watch(page, 'someone who clicks a name and holds still')
    await go(page, '/home')
    const h = await hand(page)
    for (const [on, name, url] of [[h.D, 'Discover', '/discover'], [h.T, 'Tools', '/tools']]) {
      await h.rest(on, name)
      await page.mouse.down()
      await page.mouse.up()
      await expect(page).toHaveURL(new RegExp(`${url}$`))
      await sleep(1000)
      expect(await h.shown()).toBe('none')
      await h.clear()
    }
  })

  test('Escape calls off a menu that was about to open', async ({ page }) => {
    watch(page, 'someone who changes their mind')
    await go(page, '/tools')
    const h = await hand(page)
    await h.rest(h.T, 'Tools')
    await h.to(h.D, 60)
    await page.keyboard.press('Escape')
    await sleep(500)
    expect(await h.shown()).toBe('none')
  })

  test('coming back to a name while a menu is closing always opens one', async ({ page }) => {
    test.setTimeout(60_000)
    watch(page, 'someone who left a menu and changed their mind')
    await go(page, '/tools')
    const h = await hand(page)
    let missed = 0
    for (let i = 0; i < 6; i += 1) {
      const [on, name] = [[h.T, 'Tools'], [h.D, 'Discover'], [h.L, 'Learn']][i % 3]
      await h.rest(on, name)
      // Rest on the strip between the bar and the panel, close the menu, and go back up as it leaves the page.
      await h.to([on[0], 68], 40)
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !document.querySelector('.pnav-bridge'))
      await page.mouse.move(on[0], on[1])
      await sleep(400)
      if (await h.shown() === 'none') missed += 1
      await h.clear()
    }
    expect(missed, 'arrivals at a name that opened nothing').toBe(0)
  })

})
