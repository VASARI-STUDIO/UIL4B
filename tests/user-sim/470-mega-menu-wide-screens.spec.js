// On large screens the mega menu panel is centred at its 1040px cap, and a pointer that leaves a trigger and
// travels to a row in the panel never closes it.
// Test seam: the open panel (#pnav-mega) and the header triggers (.pnav-dest-arrow) at /create/palette.
//
// Run: LANE=t83 PLAYWRIGHT_PORT=4183 npx playwright test -c pw-lane.config.js tests/user-sim/470-mega-menu-wide-screens.spec.js
//
// The "Index and stage" menu (SPEC.md, 06_mega_menu) is min(1040px, viewport - 32px) wide and centred, so on a
// wide screen it no longer starts at the first trigger and no longer grows past 1040px. The old "starts under
// its triggers" and "at least 1400 wide" checks are dropped on purpose; what stays is what a person can do:
// the panel is whole and inside the screen, a pointer can travel from the trigger to a row, and leaving closes.
//
// MUTATIONS (each should fail the named test, then be put back):
//   · Set `.pnav-menu.mx-panel` width to `min(1400px,...)` (menu-stage.css): "frame" fails on 1040.
//   · Remove `.pnav-bridge` (v3-shell.css) and give a very slow pointer the 8px gap: "travel" can fail.
//   · Close the menu on the trigger's pointerleave with no grace (PillNav.jsx onMouseLeave): "travel" fails.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

// The arrow beside each destination link opens its menu (aria-label "<Label> menu"); "Create" is now "Tools".
const trig = (page, name) => page.locator(`.pnav-dest-arrow[aria-label="${name === 'Create' ? 'Tools' : name} menu"]`)
const panel = (page) => page.locator('#pnav-mega')

async function open(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 1000 } })
  const page = await ctx.newPage()
  watch(page, `wide-menu ${width}`)
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/create/palette')
  // A server-rendered trigger does nothing until React has attached; a React-bound prop is the signal.
  await page.waitForFunction(() => {
    const el = document.querySelector('.pnav-dest-arrow')
    return !!el && Object.keys(el).some((key) => key.startsWith('__reactProps$'))
  })
  return { ctx, page }
}

const rect = (loc) => loc.evaluate((el) => {
  const r = el.getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }
})

const settled = (page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))))

// Move the pointer in small steps, as a hand does.
async function glide(page, from, to, steps = 40) {
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps
    await page.mouse.move(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t)
    await page.waitForTimeout(12)
  }
}

for (const vw of [1920, 2560]) {
  test.describe(`mega menu at ${vw}`, () => {
    test('frame: Tools and Learn are 1680px, Discover 1000px, all at the logo edge and under the bar', async ({ browser }) => {
      const { ctx, page } = await open(browser, vw)
      const bar = await rect(page.locator('.pnav').first())
      const logo = await rect(page.locator('.pnav-logo svg:visible').first())
      for (const name of ['Create', 'Discover', 'Learn']) {
        await trig(page, name).click()
        await expect(panel(page)).toBeVisible()
        await settled(page)
        const p = await rect(panel(page))
        expect(Math.round(p.w), `${name} panel width`).toBe(name === 'Discover' ? 1000 : 1680)
        expect(Math.abs(p.x - logo.x), `${name} panel at the logo edge: x ${p.x}, logo ${logo.x}`).toBeLessThanOrEqual(1)
        expect(p.y, `${name} panel starts below the bar`).toBeGreaterThanOrEqual(bar.bottom - 1)
        await page.keyboard.press('Escape')
        await expect(panel(page)).toHaveCount(0)
      }
      await ctx.close()
    })

    test('travel: from Create, across to a tool row, the menu stays open and the row is clicked', async ({ browser }) => {
      const { ctx, page } = await open(browser, vw)
      const tb = await rect(trig(page, 'Create'))
      const start = { x: tb.x + tb.w / 2, y: tb.y + tb.h / 2 }
      await page.mouse.move(start.x - 40, start.y)
      await glide(page, { x: start.x - 40, y: start.y }, start, 8)
      await expect(panel(page)).toBeVisible()
      await settled(page)
      // The last tool row of the index, so the path is long and diagonal.
      const rows = panel(page).locator('.mx-row[href]')
      const target = rows.nth((await rows.count()) - 1)
      const lb = await rect(target)
      const end = { x: lb.x + lb.w / 2, y: lb.y + lb.h / 2 }
      await glide(page, start, end, 60)
      await page.waitForTimeout(250)
      await expect(panel(page), 'open after reaching the row').toBeVisible()
      const href = await target.getAttribute('href')
      await target.click()
      await expect(page).toHaveURL(new RegExp(`${href.replace(/[/.?]/g, '\\$&')}`))
      await ctx.close()
    })

    test('travel: a diagonal path from Create, crossing the bar\'s lower edge, keeps the menu open', async ({ browser }) => {
      const { ctx, page } = await open(browser, vw)
      const tb = await rect(trig(page, 'Create'))
      const start = { x: tb.x + tb.w / 2, y: tb.y + tb.h / 2 }
      await page.mouse.move(start.x, start.y)
      await expect(panel(page)).toBeVisible()
      const pb = await rect(panel(page))
      const end = { x: pb.x + pb.w * 0.4, y: pb.y + 200 }
      await glide(page, start, end, 60)
      await page.waitForTimeout(250)
      await expect(panel(page)).toBeVisible()
      await ctx.close()
    })

    test('leaving the whole area still closes the menu', async ({ browser }) => {
      const { ctx, page } = await open(browser, vw)
      const tb = await rect(trig(page, 'Create'))
      await page.mouse.move(tb.x + tb.w / 2, tb.y + tb.h / 2)
      await expect(panel(page)).toBeVisible()
      await page.mouse.move(vw - 100, 960, { steps: 10 })
      await expect(panel(page)).toHaveCount(0)
      await ctx.close()
    })
  })
}
