// The three desktop menus (Tools, Discover, Learn) share ONE frame origin: the same left (the logo edge),
// the same top (8px under the bar) and one opening origin. Width differs by design: Tools and Learn are
// min(1680px, viewport - 64px), Discover is capped at 1000px; height hugs each panel's content. Test seam:
// the open panel (#pnav-mega) under the header triggers (.pnav-dest-arrow) at /create/palette.
//
// Run: LANE=onef PLAYWRIGHT_PORT=4330 npx playwright test -c pw-lane.config.js tests/user-sim/442-mega-menu-one-frame.spec.js
//
// MUTATIONS (each should fail the named test, then be put back):
//   · Set the panel's left again from the open trigger, or right-anchor it (PillNav.jsx placement
//     effect): "one frame" fails on x, and "centred" fails at 1440 and 1280.
//   · Set `panel.style.transformOrigin` from the trigger again: "one frame" fails on transform-origin.
//   · Change `.pnav-menu.mx-panel` width in menu-stage.css to `min(1264px,...)`: "width" fails at 1440.
//   · Drop the `grid-template-rows:minmax(536px,auto)` floor on `.mx-panel-in`: "one frame" can fail on height.
//   · Give `.pnav-menu` `transition:all`: "the panel names what it transitions" fails.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const NAMES = ['Create', 'Discover', 'Learn']
// The arrow beside each destination link opens its menu (aria-label "<Label> menu"); "Create" is now "Tools".
const trig = (page, name) => page.locator(`.pnav-dest-arrow[aria-label="${name === 'Create' ? 'Tools' : name} menu"]`)
const panel = (page) => page.locator('#pnav-mega')

async function open(browser, width, theme = 'light') {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } })
  const page = await ctx.newPage()
  watch(page, `one-frame ${width}`)
  await page.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* blocked */ } }, theme)
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/create/palette')
  // A server-rendered trigger does nothing until React has attached; a React-bound prop is the signal.
  await page.waitForFunction(() => {
    const el = document.querySelector('.pnav-dest-arrow')
    return !!el && Object.keys(el).some((key) => key.startsWith('__reactProps$'))
  })
  return { ctx, page }
}

// Wait for every animation to finish, then read the frame.
async function frame(page) {
  await expect(panel(page)).toBeVisible()
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))))
  return panel(page).evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, origin: getComputedStyle(el).transformOrigin, transform: getComputedStyle(el).transform }
  })
}

const near = (a, b) => Math.abs(a - b) <= 1

test.describe('one frame for the three menus', () => {
  for (const vw of [1440, 1280, 1024]) {
    test(`one frame at ${vw}: same left, top and opening origin`, async ({ browser }) => {
      const { ctx, page } = await open(browser, vw)
      const f = {}
      // Under 1100 Learn is inside More and has no arrow, so only Tools and Discover share a frame there.
      const names = NAMES.filter((n) => n !== 'Learn' || vw >= 1100)
      for (const name of names) {
        await trig(page, name).click()
        f[name] = await frame(page)
        await page.keyboard.press('Escape')
        await expect(panel(page)).toHaveCount(0)
      }
      const gutter = vw >= 1100 ? 32 : 24
      for (const name of names.slice(1)) {
        expect(near(f[name].x, f.Create.x), `${name} x ${f[name].x} vs ${f.Create.x}`).toBe(true)
        expect(near(f[name].y, f.Create.y), `${name} y`).toBe(true)
        expect(f[name].origin.split(' ')[1], `${name} transform-origin top`).toBe(f.Create.origin.split(' ')[1])
        expect(near(parseFloat(f[name].origin), f[name].w / 2), `${name} opens from its own top centre`).toBe(true)
      }
      for (const name of names) {
        // The left edge is the page gutter (the logo edge), not the centre of the screen.
        expect(near(f[name].x, gutter), `${name} left edge ${f[name].x} should be ${gutter}`).toBe(true)
        expect(f[name].right, `${name} right edge`).toBeLessThanOrEqual(vw - gutter + 1)
      }
      if (names.includes('Learn')) expect(near(f.Learn.w, f.Create.w), `Learn width ${f.Learn.w} vs ${f.Create.w}`).toBe(true)
      expect(f.Discover.w, 'Discover is capped at 1000px').toBeLessThanOrEqual(1000.5)
      await ctx.close()
    })
  }

  test('width: 1680px when there is room, the viewport less 64px (48px under 1100) when there is not', async ({ browser }) => {
    // Hand-checked from the panel rule: min(1680px, viewport - 64px) from 1100 up, viewport - 48px below.
    const expected = { 2560: 1680, 1920: 1680, 1440: 1376, 1280: 1216, 1100: 1036, 1024: 976 }
    const got = {}
    for (const vw of Object.keys(expected).map(Number)) {
      const { ctx, page } = await open(browser, vw)
      await trig(page, 'Create').click()
      got[vw] = await frame(page)
      await ctx.close()
    }
    for (const [vw, width] of Object.entries(expected)) {
      expect(Math.round(got[vw].w), `width at ${vw}`).toBe(width)
    }
    expect(got[1024].x, 'left gutter at 1024').toBeGreaterThanOrEqual(23.5)
    expect(1024 - got[1024].right, 'right gutter at 1024').toBeGreaterThanOrEqual(23.5)
  })

  test('switching straight from Create to Discover to Learn keeps the left, top and origin', async ({ browser }) => {
    const { ctx, page } = await open(browser, 1440)
    await trig(page, 'Create').click()
    const a = await frame(page)
    await trig(page, 'Discover').hover()
    const b = await frame(page)
    await trig(page, 'Learn').click()
    const c = await frame(page)
    for (const [n, f] of [['Discover', b], ['Learn', c]]) {
      expect(near(f.x, a.x) && near(f.y, a.y), `${n} frame ${JSON.stringify(f)} vs ${JSON.stringify(a)}`).toBe(true)
      expect(near(parseFloat(f.origin), f.w / 2), `${n} opens from its own top centre`).toBe(true)
    }
    await ctx.close()
  })

  test('the panel names what it transitions: no transition:all', async ({ browser }) => {
    const { ctx, page } = await open(browser, 1440)
    await trig(page, 'Create').click()
    await frame(page)
    const tp = await panel(page).evaluate((el) => getComputedStyle(el).transitionProperty)
    expect(tp.split(',').map((s) => s.trim()), 'panel transition-property').not.toContain('all')
    await ctx.close()
  })
})
