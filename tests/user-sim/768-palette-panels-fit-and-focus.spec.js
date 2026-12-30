// PANELS THAT FIT, AND FOCUS THAT COMES BACK.
//
// Closing a panel by key or by Back leaves a person where they opened it, and no panel cuts a
// control, its own heading, or ends a list exactly between two rows, at any phone height.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { colourMenu, colourMoreButton } from './palette-helpers.js'

const LARGE = () => document.addEventListener('DOMContentLoaded', () => { document.head.insertAdjacentHTML('beforeend', '<style>html{-webkit-text-size-adjust:200%!important;text-size-adjust:200%!important}</style>') })
const dock = (page) => page.locator('.pal-dock.one')
const swatch = (page) => page.locator('.pal-col').nth(1).locator('[data-pal=hit]')

/** The panel's bottom edge, drawn with its fade and without: the words under it must look different. */
async function fadeShows(page, panel) {
  const box = await panel.boundingBox()
  const clip = { x: Math.ceil(box.x), y: Math.floor(box.y + box.height) - 24, width: Math.floor(box.width) - 1, height: 24 }
  const shot = () => page.screenshot({ clip })
  // Two pictures alike: the panel has settled.
  let first = await shot()
  await expect.poll(async () => { const before = first; first = await shot(); return first.equals(before) }, 'the panel settles').toBe(true)
  const off = await page.addStyleTag({ content: '.bkit-card--steps::after{background:none!important}' })
  const plain = await shot()
  await off.evaluate((el) => el.remove())
  return !first.equals(plain)
}

async function openEdit(page) {
  await colourMoreButton(page, 1).click()
  await colourMenu(page).getByRole('menuitem', { name: /^Edit/ }).first().click()
  await expect(dock(page)).toBeVisible()
}

// BREAK: in PaletteBuilder.jsx make pickerHome return at its first line.
test('on a computer, Escape from a slider or the code field in Edit goes back to the colour', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  watch(page, 'someone editing a colour by keyboard')
  await go(page, '/create/palette')
  for (const sel of ['input[type=range]', '.pal-field input']) {
    await openEdit(page)
    await dock(page).locator(sel).first().focus()
    await page.keyboard.press('Escape')
    await expect(dock(page)).toHaveCount(0)
    await expect(swatch(page), sel).toBeFocused()
  }
})

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } })

  test('Back from Edit goes back to the colour, and Back from the picker to its button', async ({ page }) => {
    watch(page, 'someone using Back on a phone')
    await go(page, '/create/palette')
    await openEdit(page)
    await dock(page).locator('.pal-dot').tap()
    await expect(page.locator('.pal-pick-pop')).toBeVisible()
    await page.goBack()
    await expect(page.locator('.pal-pick-pop')).toHaveCount(0)
    await expect(dock(page).locator('.pal-dot')).toBeFocused()
    await page.goBack()
    await expect(dock(page)).toHaveCount(0)
    await expect(swatch(page)).toBeFocused()
  })

  // BREAK: in PaletteBuilder.jsx drop the Escape listener for Adjust all.
  test('Escape closes Adjust all and goes back to its button', async ({ page }) => {
    watch(page, 'someone adjusting every colour with a keyboard attached')
    await go(page, '/create/palette')
    const button = page.getByRole('button', { name: 'Adjust all' })
    await button.tap()
    await expect(page.locator('.pal-dock.all')).toBeFocused()
    await page.locator('.pal-dock.all input[type=range]').first().focus()
    await page.keyboard.press('Escape')
    await expect(page.locator('.pal-dock.all')).toHaveCount(0)
    await expect(button).toBeFocused()
  })
})

for (const width of [320, 360, 390]) {
  for (const large of [false, true]) {
    const what = `${width}px${large ? ' with text at 200%' : ''}`
    // BREAK: in boardFit.js drop the line that gives a thin strip to the rows; in BoardRows.jsx drop
    // the second scrollIntoView.
    if (width < 390) test(`${what}: Edit cuts neither its heading nor the picture's button, from 480 to 700 high`, async ({ browser }) => {
      test.setTimeout(90000)
      const ctx = await browser.newContext({ viewport: { width, height: 568 }, isMobile: true, hasTouch: true })
      if (large) await ctx.addInitScript(LARGE)
      const page = await ctx.newPage()
      watch(page, `someone editing one colour at ${what}`)
      await go(page, '/create/palette')
      for (const height of [480, 520, 568, 600, 624, 640, 664, 700]) {
        await page.setViewportSize({ width, height })
        await openEdit(page)
        await expect.poll(() => page.evaluate((large) => {
          const box = (s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r?.height ? r : null }
          const [panel, title, mark, pic, board] = ['.pal-dock.one', '.pal-dock.one h2', '.pal-mk', '.pal-pic', '.pal-board'].map(box)
          const bad = []
          if (title.top < 0 || title.bottom > innerHeight) bad.push('heading off the screen')
          if (!large && mark && (mark.bottom > panel.top || mark.top < pic.top + 7)) bad.push('button cut')
          if (!large && !pic && panel.top - board.bottom > 8) bad.push('an empty band over the panel')
          return bad
        }, large), `${height} high`).toEqual([])
        await dock(page).locator('.pal-done').tap()
        await expect(dock(page)).toHaveCount(0)
      }
      await ctx.close()
    })

    // BREAK: in menuModel.js make panelCut return 0; or in tool-shell.css drop the panel's fade.
    test(`${what}: the walkthrough's list ends part way through a row while there is more, from 480 to 700 high`, async ({ browser }) => {
      test.setTimeout(120000)
      // Reduced motion too: its near-zero transitions once made the sheet measure its old height.
      const ctx = await browser.newContext({ viewport: { width, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
      if (large) await ctx.addInitScript(LARGE)
      await ctx.addInitScript(() => { localStorage.setItem('vs-uikit-guide', '1'); localStorage.setItem('vs-uikit-guide-seen', '1') })
      const page = await ctx.newPage()
      watch(page, `someone in the walkthrough at ${what}`)
      for (const route of ['palette', 'semantic-color', 'font-pair', 'icons', 'type-scale']) {
        await go(page, `/create/${route}`)
        await page.locator('.bkit-rail-steps').tap()
        const panel = page.locator('.bkit-card--steps')
        await expect(panel).toBeVisible()
        await expect(page.locator('.pnav'), 'the site header is what the panel stays under').toBeVisible()
        let faded = false
        for (const height of [480, 520, 560, 568, 600, 640, 664, 700]) {
          await page.setViewportSize({ width, height })
          await expect.poll(() => panel.evaluate((el) => {
            const edge = el.getBoundingClientRect().bottom
            const part = (row) => { const r = row.getBoundingClientRect(); return (edge - r.top) / r.height }
            const steps = [...el.querySelectorAll('.bkit-card-steps li')].map(part)
            const shown = [...steps, part(el.querySelector('.bkit-sheet-close'))]
            if (!steps.some((x) => x > 0.3)) return false
            const whole = shown.at(-1) > 0.98
            const more = el.hasAttribute('data-more')
            return whole ? !more : more && shown.some((x) => x > 0.3 && x < 0.75)
          }), `${route}, ${height} high`).toBe(true)
          if (!faded && await panel.evaluate((el) => el.hasAttribute('data-more'))) {
            expect(await fadeShows(page, panel), `${route}, ${height} high: the fade can be seen over the cut row`).toBe(true)
            faded = true
          }
          // At the end of the list its last button is whole, however short the screen.
          expect(await panel.evaluate((el) => {
            el.scrollTop = el.scrollHeight
            const [a, b] = [el, el.querySelector('.bkit-sheet-close')].map((x) => x.getBoundingClientRect())
            el.scrollTop = 0
            const header = document.querySelector('.pnav')?.getBoundingClientRect().bottom || 0
            return a.top >= header - 1 && b.top >= a.top - 1 && b.bottom <= a.bottom + 1
          }), `${route}, ${height} high: Close the walkthrough is whole, and the panel stays under the header`).toBe(true)
        }
        await expect.poll(() => panel.evaluate((el) => { el.scrollTop = el.scrollHeight; return el.hasAttribute('data-more') }), `${route}: the fade goes at the end of the list`).toBe(false)
        await expect(panel.getByRole('button', { name: /^Close the walkthrough/ })).toBeInViewport({ ratio: 0.95 })
      }
      await ctx.close()
    })
  }
}
