// FIXED BARS: THE MAIN BUTTON CLEARS THE PHONE TAB BAR, AND A SHORT SCREEN KEEPS ITS HEIGHT.
//
// 1. Under 768 a project's export page sticks its main button ("Open export") to
//    the foot of the screen. The phone tab bar is fixed there too, so the button
//    must sit above it. The project page's own main button is in its header.
// 2. On a short screen (a phone on its side, 200% zoom) the tab bar scrolls with
//    the page instead of staying fixed, and the page no longer lifts docks by it.
//
// Set SHOTS=<dir> to also save a picture of each case (before/after evidence).
//
// ── MUTATION ────────────────────────────────────────────────────────────────
// Remove `html.has-tabbar .pjv-bar { bottom: ... }` in project-v3.css and test 1
// goes red (the button's centre lands on the tab bar). Remove the
// `(max-height:479px)` block after `html.has-tabbar{scroll-padding-bottom...}` in
// global.css and test 2 goes red (the tab bar is still position:fixed).
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const SHOTS = process.env.SHOTS

function savedProject() {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  const now = new Date().toISOString()
  return { id: 'bars', name: 'Harbour', design, createdAt: now, updatedAt: now }
}

async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` })
}

const THEMES = ['light', 'dark']

for (const [width, height] of [[390, 844], [360, 640]]) {
  for (const theme of THEMES) {
    for (const [label, path] of [['project page', '/projects/bars'], ['export page', '/projects/bars/export']]) {
      test(`the ${label} main button clears the phone tab bar at ${width}x${height} (${theme})`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await page.emulateMedia({ colorScheme: theme })
        await signIn(page, { plan: 'free', projects: [savedProject()] })
        await go(page, path)
        const go1 = page.locator(path.endsWith('/export') ? '.pjv-bar .pjv-go' : '.pj-acts .pjv-go')
        await expect(go1).toBeVisible()
        // /export opens its dialog on arrival (ProjectExport.jsx `open` starts true) and the dialog is a
        // lazy chunk, so on a slow runner it mounts AFTER the bar and covers it (xd-dock, xd-status). Measure
        // the settled page: wait for the dialog, close it, then read the bar.
        if (path.endsWith('/export')) {
          const dialog = page.getByRole('dialog')
          await expect(dialog).toBeVisible()
          await expect.poll(async () => {
            if (await dialog.count()) await page.keyboard.press('Escape')
            return dialog.count()
          }, { message: 'the export dialog closes' }).toBe(0)
        }
        await page.evaluate(() => window.scrollTo(0, 0))
        await shot(page, `${label.split(' ')[0]}-${width}x${height}-${theme}`)
        const hit = await go1.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          const tabs = document.querySelector('.pnav-tabs').getBoundingClientRect()
          return { whole: el === top || el.contains(top), bottom: r.bottom, tabsTop: tabs.top }
        })
        expect(hit.whole, 'the button is what a tap on its centre reaches').toBe(true)
        expect(hit.bottom, 'the button ends above the tab bar').toBeLessThanOrEqual(hit.tabsTop)
      })
    }
  }
}

// Short screens: only the top header stays fixed; every other bar is in the page flow.
for (const [width, height] of [[720, 450], [844, 390]]) {
  for (const theme of THEMES) {
    for (const [label, path] of [['project page', '/projects/bars'], ['export page', '/projects/bars/export'],
      ['homepage', '/'], ['Semantic Colour', '/create/semantic-color'], ['Palette', '/create/palette'], ['plans', '/plans'],
      ['icons', '/create/icons'], ['emoji', '/create/emoji'], ['type scale', '/create/type-scale'], ['font pair', '/create/font-pair']]) {
      test(`${label} at ${width}x${height} (${theme}): bars leave the screen its height`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await page.emulateMedia({ colorScheme: theme })
        await signIn(page, { plan: 'free', projects: [savedProject()] })
        await go(page, path)
        await page.waitForTimeout(500)
        await shot(page, `short-${label.replace(/ /g, '-')}-${width}x${height}-${theme}`)
        const m = await page.evaluate(() => {
          const vh = window.innerHeight
          // Every fixed or sticky bar on screen (a dock above the tab bar counts), as a share of the height.
          let bars = 0
          for (const el of document.querySelectorAll('body *')) {
            const cs = getComputedStyle(el)
            if (cs.position !== 'fixed' && cs.position !== 'sticky') continue
            const r = el.getBoundingClientRect()
            if (r.width < innerWidth * 0.9 || r.height < 24 || r.height > vh * 0.5 || cs.visibility === 'hidden' || cs.display === 'none') continue
            if (r.bottom > 0 && r.top < vh) bars += r.height
          }
          const tabs = document.querySelector('.pnav-tabs')
          return { share: bars / vh, tabsPos: tabs ? getComputedStyle(tabs).position : 'none' }
        })
        if (width < 768) expect(m.tabsPos, 'the phone tab bar scrolls with the page').not.toBe('fixed')
        expect(m.share, 'fixed and sticky bars take under a third of the height').toBeLessThan(0.34)
      })
    }
  }
}

test('Type Scale at 720x450 shows its page, not the error', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 })
  await signIn(page, { plan: 'free', projects: [savedProject()] })
  await go(page, '/create/type-scale')
  await page.waitForTimeout(800)
  await expect(page.getByText('This page stopped working')).toHaveCount(0)
  await expect(page.locator('.tsc-page')).toBeVisible()
})

test('the export page at 720x450 has no tab bar out of reach', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 })
  await signIn(page, { plan: 'free', projects: [savedProject()] })
  await go(page, '/projects/bars/export')
  await expect(page.locator('.pnav-tabs')).toBeHidden()
  await expect(page.getByRole('link', { name: 'Open project' }).first()).toBeVisible()
})
