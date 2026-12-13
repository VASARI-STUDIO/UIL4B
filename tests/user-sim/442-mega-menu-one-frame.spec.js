// The three desktop mega menus (Create, Discover, Learn) are ONE frame: same left, top,
// width and height, one shared opening origin, centred in the viewport, min(1040px, viewport - 32px) wide
// (capped at 1040px). Test seam:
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
    test(`one frame at ${vw}: same left, top, width, height and opening origin`, async ({ browser }) => {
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
      for (const name of names.slice(1)) {
        expect(near(f[name].x, f.Create.x), `${name} x ${f[name].x} vs ${f.Create.x}`).toBe(true)
        expect(near(f[name].y, f.Create.y), `${name} y`).toBe(true)
        expect(near(f[name].w, f.Create.w), `${name} width ${f[name].w} vs ${f.Create.w}`).toBe(true)
        expect(near(f[name].h, f.Create.h), `${name} height ${f[name].h} vs ${f.Create.h}`).toBe(true)
        expect(f[name].origin, `${name} transform-origin`).toBe(f.Create.origin)
      }
      for (const name of names) {
        expect(Math.abs(f[name].x - (vw - f[name].w) / 2), `${name} centred: x ${f[name].x}, width ${f[name].w}, viewport ${vw}`).toBeLessThanOrEqual(1)
        // SPEC.md: the panel keeps a 16px gutter each side (it is min(1040px, viewport - 32px) wide).
        expect(f[name].x, `${name} left edge`).toBeGreaterThanOrEqual(15.5)
        expect(f[name].right, `${name} right edge`).toBeLessThanOrEqual(vw - 15.5)
      }
      await ctx.close()
    })
  }

  test('width: 1040px when there is room, the viewport less 32px when there is not', async ({ browser }) => {
    // Hand-checked from SPEC.md: width is min(1040px, viewport - 32px). 1024 - 32 = 992.
    const expected = { 1920: 1040, 1440: 1040, 1280: 1040, 1024: 992 }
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
    expect(Math.abs(got[1920].x - (1920 - got[1920].w) / 2), 'centred at 1920').toBeLessThanOrEqual(1)
    expect(got[1024].x, 'left gutter at 1024').toBeGreaterThanOrEqual(15.5)
    expect(1024 - got[1024].right, 'right gutter at 1024').toBeGreaterThanOrEqual(15.5)
  })

  test('switching straight from Create to Discover to Learn does not move the frame', async ({ browser }) => {
    const { ctx, page } = await open(browser, 1440)
    await trig(page, 'Create').click()
    const a = await frame(page)
    await trig(page, 'Discover').hover()
    const b = await frame(page)
    await trig(page, 'Learn').click()
    const c = await frame(page)
    for (const [n, f] of [['Discover', b], ['Learn', c]]) {
      expect(near(f.x, a.x) && near(f.y, a.y) && near(f.w, a.w) && near(f.h, a.h), `${n} frame ${JSON.stringify(f)} vs ${JSON.stringify(a)}`).toBe(true)
      expect(f.origin, `${n} origin`).toBe(a.origin)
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
