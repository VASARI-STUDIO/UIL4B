// On large screens the mega menu panel starts under its triggers, is wide enough to use, and a
// pointer that leaves a trigger and travels to a row in the panel never closes it.
// Test seam: the open panel (#pnav-mega) and the header triggers (.pnav-trigger) at /create/palette.
//
// Run: PLAYWRIGHT_PORT=4735 npx playwright test tests/user-sim/468-mega-menu-wide-screens.spec.js
//
// MUTATIONS (each should fail the named test, then be put back):
//   · Drop the pull towards the first trigger in the placement effect (PillNav.jsx, back to plain centring):
//     "left edge" fails at 2560, and at 1920 once the width test sees the panel narrower than 1400.
//   · Set `.pnav-menu` width back to a 1440px cap (v3-shell.css): "left edge" fails on width.
//   · Remove `.pnav-bridge` (v3-shell.css) and give a very slow pointer the 8px gap: "travel" can fail.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const trig = (page, name) => page.locator('.pnav-trigger', { hasText: name })
const panel = (page) => page.locator('#pnav-mega')

async function open(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 1000 } })
  const page = await ctx.newPage()
  watch(page, `wide-menu ${width}`)
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/create/palette')
  return { ctx, page }
}

const rect = (loc) => loc.evaluate((el) => {
  const r = el.getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }
})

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
    test(`left edge: the panel starts at its triggers, is wide, and stays inside the right gutter`, async ({ browser }) => {
      const { ctx, page } = await open(browser, vw)
      for (const name of ['Create', 'Discover', 'Learn']) {
        await trig(page, name).click()
        await expect(panel(page)).toBeVisible()
        await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))))
        const p = await rect(panel(page))
        const t = await rect(trig(page, name))
        const create = await rect(trig(page, 'Create'))
        // All three menus share one frame, which starts at or before the first trigger, so
        // every trigger sits over the panel and a pointer going straight down lands on it.
        const lead = create.x - p.x
        expect(lead, `${name} panel left ${p.x} vs Create trigger ${create.x}`).toBeGreaterThanOrEqual(-1)
        expect(t.x, `${name} trigger inside the panel's span`).toBeGreaterThanOrEqual(p.x)
        expect(t.x + t.w, `${name} trigger inside the panel's span`).toBeLessThanOrEqual(p.right)
        expect(p.w, `${name} panel width`).toBeGreaterThanOrEqual(1400)
        expect(p.right, `${name} right edge`).toBeLessThanOrEqual(vw - 23.5)
        await page.keyboard.press('Escape')
        await expect(panel(page)).toHaveCount(0)
      }
      await ctx.close()
    })

    test(`travel: from Create, straight down and across to a tool link, the menu stays open and the link is clicked`, async ({ browser }) => {
      const { ctx, page } = await open(browser, vw)
      const create = trig(page, 'Create')
      const tb = await rect(create)
      const start = { x: tb.x + tb.w / 2, y: tb.y + tb.h / 2 }
      await page.mouse.move(start.x - 40, start.y)
      await glide(page, { x: start.x - 40, y: start.y }, start, 8)
      await expect(panel(page)).toBeVisible()
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))))
      // A tool link in the far column of the panel, so the path is long and diagonal.
      const links = panel(page).locator('a.pnav-tool[href]')
      const target = links.nth((await links.count()) - 1)
      const lb = await rect(target)
      const end = { x: lb.x + lb.w / 2, y: lb.y + lb.h / 2 }
      // Straight down first (through the gap under the bar), then across.
      const pb = await rect(panel(page))
      await glide(page, start, { x: start.x, y: pb.y + 4 })
      await expect(panel(page), 'open after crossing the gap').toBeVisible()
      await glide(page, { x: start.x, y: pb.y + 4 }, end)
      await page.waitForTimeout(250)
      await expect(panel(page), 'open after reaching the link').toBeVisible()
      const href = await target.getAttribute('href')
      await target.click()
      await expect(page).toHaveURL(new RegExp(`${href.replace(/[/.?]/g, '\\$&')}`))
      await ctx.close()
    })

    test(`travel: a diagonal path from Create, crossing the bar's lower edge, keeps the menu open`, async ({ browser }) => {
      const { ctx, page } = await open(browser, vw)
      const tb = await rect(trig(page, 'Create'))
      const start = { x: tb.x + tb.w / 2, y: tb.y + tb.h / 2 }
      await page.mouse.move(start.x, start.y)
      await expect(panel(page)).toBeVisible()
      const pb = await rect(panel(page))
      const end = { x: pb.x + pb.w * 0.75, y: pb.y + 200 }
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
