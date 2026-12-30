// The save window stays where it belongs while the screen changes under it: a phone turned, a browser dragged across
// the phone and tablet widths, with a message showing or not, with and without reduced motion. On a phone it is a sheet
// on the bottom edge; from a tablet up it hangs from its button, or against the screen's edge in Gradient.
//
// GitHub runs a cross-section. SAVE_GRID=1 runs every journey.
//
// BREAK: in SaveShare.css drop the `anchor()` rule or `transition-property:none`; in the tool, drop `data-sav-opener`.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const FULL = !!process.env.SAVE_GRID
const TURNS = [[[390, 664], [664, 390], [390, 664]], [[430, 932], [932, 430], [430, 932]], [[844, 390], [390, 844], [844, 390]]]
const DRAGS = [[[390, 664], [767, 800], [768, 1024], [1440, 900]], [[1440, 900], [1199, 800], [768, 700], [767, 700], [320, 568]]]
const JOURNEYS = [...TURNS.map((sizes) => ['turned', sizes]), ...DRAGS.map((sizes) => ['dragged', sizes])]
const AT = '2026-09-01T09:00:00.000Z'
const design = {
  ...structuredClone(DEFAULT_DESIGN),
  palette: { ...structuredClone(DEFAULT_DESIGN.palette), base: '#2A60E8', colors: ['#2A60E8', '#F3B6CF'] },
  gradient: { type: 'Linear', angle: 90, stops: [{ color: '#ff0000', position: 0 }, { color: '#0000ff', position: 100 }] },
}
const projects = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, name: `Project ${i + 1}`, createdAt: AT, updatedAt: AT, design }))
const TOOLS = [
  { name: 'Palette', url: '/create/palette?c=7A1FA2,FFC107,123456,EFE9DC,2A9D8F' },
  { name: 'Gradient', url: '/create/gradient?gs=1F4B8E-0_3FA9A0-100&gt=linear&ga=135&gi=srgb' },
]
const panel = (page) => page.locator('.sav')
const say = (page) => page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message: 'Link copied', type: 'success' } })))

/** What is wrong with the window's place, in words. Installed in the page so it can also run on every frame. */
const install = (page, edge) => page.evaluate((atEdge) => {
  window.misplaced = () => {
    const el = document.querySelector('.sav')
    if (!el) return ['the window has closed']
    const out = []
    const w = el.getBoundingClientRect()
    const at = `${innerWidth}x${innerHeight}: ${[w.left, w.top, w.width, w.height].map(Math.round)}`
    if (w.left < 0 || w.top < 0 || w.right > innerWidth + 1 || w.bottom > innerHeight + 1) out.push(`${at}, off the screen`)
    if (innerWidth < 768) {
      if (Math.round(w.bottom) !== innerHeight || Math.round(w.width) !== document.documentElement.clientWidth) out.push(`${at}, not a sheet on the bottom edge`)
      return out
    }
    const button = [...document.querySelectorAll('button[aria-haspopup="dialog"]')].find((b) => b.offsetWidth && /^Save or share$/.test(b.ariaLabel || b.innerText.replace(/\s+/g, ' ').trim()))?.getBoundingClientRect()
    if (!button || Math.abs(w.top - button.bottom - 8) > 1) out.push(`${at}, ${Math.round(w.top - (button?.bottom ?? 0))}px under its button, not 8`)
    const right = atEdge ? innerWidth - (innerWidth >= 1200 ? 8 : 16) : Math.min(button?.right ?? 0, innerWidth - 8)
    if (Math.abs(w.right - right) > 1.5) out.push(`${at}, right edge at ${Math.round(w.right)}, not ${Math.round(right)}`)
    return out
  }
}, edge)
const right = (page, where) => expect.poll(() => page.evaluate(() => window.misplaced()), where).toEqual([])

for (const tool of TOOLS) {
  for (const reduced of [false, true]) {
    for (const [kind, sizes] of FULL ? JOURNEYS : [JOURNEYS[1], JOURNEYS[3]]) {
      test.describe(`${tool.name} ${kind} from ${sizes[0].join('x')}${reduced ? ', reduced motion' : ''}`, () => {
        test.use({ viewport: { width: sizes[0][0], height: sizes[0][1] }, isMobile: kind === 'turned', hasTouch: kind === 'turned', contextOptions: { reducedMotion: reduced ? 'reduce' : 'no-preference' } })
        for (const step of ['first step', 'list', 'question']) {
          test(`${step}: the window stays in its place`, async ({ page }) => {
            watch(page, 'someone who turns a phone or resizes a browser part way through saving')
            await signIn(page, { plan: 'pro', projects })
            await go(page, tool.url)
            await page.getByRole('button', { name: 'Save or share', exact: true }).filter({ visible: true }).first().click()
            await install(page, tool.name === 'Gradient')
            if (step !== 'first step') await panel(page).getByRole('button', { name: 'Save to a project' }).click()
            if (step === 'question') { await panel(page).locator('.sav-pj').last().click(); await expect(panel(page).locator('.sav-ask')).toBeVisible() }
            for (const [i, [width, height]] of sizes.entries()) {
              if (i) await page.setViewportSize({ width, height })
              await right(page, `${step} at ${width}x${height}`)
              if (i % 2) await say(page)
              await right(page, `${step} at ${width}x${height}, a message came or stayed`)
            }
          })
        }
      })
    }
  }

  test(`${tool.name}, reduced motion: the window is in its place on every frame of a resize`, async ({ page }) => {
    watch(page, 'someone who asked for less movement')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 390, height: 664 })
    await signIn(page, { plan: 'pro', projects: [] })
    await go(page, tool.url)
    await page.getByRole('button', { name: 'Save or share', exact: true }).filter({ visible: true }).first().click()
    await install(page, tool.name === 'Gradient')
    await right(page, 'open')
    // The page itself can settle a frame late, and its button with it: only the window's own height and size are timed here.
    await page.evaluate(() => {
      window.wrong = []
      const look = () => { window.wrong.push(...window.misplaced().filter((one) => !one.includes('right edge'))); requestAnimationFrame(look) }
      look()
    })
    for (const [width, height] of [[664, 390], [390, 664], [768, 1024], [1440, 900], [768, 1024], [390, 664]]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(200)
    }
    expect(await page.evaluate(() => window.wrong)).toEqual([])
  })
}
