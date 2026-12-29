// TYPE SCALE'S FONTS ON A PHONE.
//
// 1. Fonts has its own tab in the settings sheet. Heading and body both show whole, with no scroll, on short
//    phones too, and the sample stays in view above. When the font list can't load, its notice comes after them.
// 2. A family's name opens the font browser, and the choice shows in the row and in the scale.
// 3. The weight chip opens the weights inside the sheet's view.
//    Copy CSS in the bottom bar copies while the sheet is open.
//    Tab reaches Copy CSS from the sheet's last control, and the open family keeps its Heading or Body line.
//    The bar's ratio is a whole name or a whole number at any text size. On its side, the sheet lies over the bar.
// 4. Where a tab does run past the sheet's foot, it fades there; Fonts, which fits, does not.
// 5. Copy CSS copies by touch and by Tab on every tab of the sheet, at every shape the page takes; the first step stays
//    whole above the sheet on short screens and at every ratio, and closing puts the page back; the bottom bar clears
//    the tab bar. The font list stays live when the screen changes under it.
//
// BREAK: put `.tsc-fonts` back in the Settings tab, or the notice back above the rows (1); drop the name button's onClick (2); drop the tray's
// scrollIntoView (3); let useToolSheet shut every sibling when `keep` changes, or drop placeRef (5); drop `ref={scrollCue}`, or the effect that measures each tab again (4).
import fs from 'node:fs'
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } })

const CATALOGUE = JSON.parse(fs.readFileSync(new URL('../../public/data/font-catalogue.json', import.meta.url), 'utf8'))
const sheet = (page) => page.locator('#tsc-sheet')
const openFonts = async (page, list = true) => {
  await page.route('**/api/fonts', (r) => (list ? r.fulfill({ json: CATALOGUE }) : r.abort()))
  await go(page, '/create/type-scale')
  await page.locator('.tl-dock .tsc-dock-ratio').tap()
  await sheet(page).getByRole('button', { name: 'Fonts', exact: true }).tap()
  await expect(sheet(page).getByRole('group', { name: 'Heading family' })).toBeVisible()
}
const whole = (page, selector) => page.locator(selector).evaluateAll((els) => {
  const body = document.querySelector('.tsc-sheet-body').getBoundingClientRect()
  return els.map((el) => { const r = el.getBoundingClientRect(); return r.top >= body.top - 1 && r.bottom <= body.bottom + 1 && r.height >= 44 })
})

for (const [width, height] of [[390, 664], [390, 600], [320, 568]]) {
  test(`${width}x${height}: both families show whole, with nothing to scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone looking for the fonts on a phone')
    await openFonts(page)
    expect(await whole(page, '.tsc-fr button')).toEqual([true, true, true, true])
    const body = page.locator('.tsc-sheet-body')
    expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0)
    await expect(body).toHaveAttribute('data-more', 'false')
    const row = await page.locator('.tsc-row').first().boundingBox()
    expect((await sheet(page).boundingBox()).y - row.y, 'the sample shows above the sheet').toBeGreaterThanOrEqual(48)
  })
}

test('when the font list cannot load, both families still show and the notice follows them', async ({ page }) => {
  watch(page, 'someone looking for the fonts with a bad connection')
  await openFonts(page, false)
  await expect(page.locator('.tsc-fonts .typ-notice')).toBeAttached()
  expect(await whole(page, '.tsc-fr button')).toEqual([true, true, true, true])
  await expect(page.locator('.tsc-sheet-body')).toHaveAttribute('data-more', 'true')
})

test('the name opens the browser, and the choice shows in the row and the scale', async ({ page }) => {
  watch(page, 'someone changing the heading font on a phone')
  await openFonts(page)
  await sheet(page).getByRole('button', { name: /^Browse heading family/ }).tap()
  const dialog = page.locator('.fbd-dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Search font families').fill('Merriweather')
  await dialog.locator('.fbd-card', { hasText: 'Merriweather' }).first().locator('.fbd-tile').click()
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: /^(Use|Done|Choose)/ }).first().click()
  await expect(dialog).toHaveCount(0)
  await expect(sheet(page).getByRole('button', { name: /^Browse heading family, Merriweather, Serif, \d+ weights$/ })).toBeVisible()
  await expect(page.locator('.tsc-row-text--heading').first()).toHaveCSS('font-family', /Merriweather/)
})

const pick = async (page, slot, family) => {
  await sheet(page).getByRole('button', { name: new RegExp(`^Browse ${slot} family`) }).tap()
  const dialog = page.locator('.fbd-dialog')
  await dialog.getByLabel('Search font families').fill(family)
  await dialog.locator('.fbd-card', { hasText: family }).first().locator('.fbd-tile').click()
  await expect(dialog).toHaveCount(0)
}
for (const [width, height] of [[390, 664], [320, 568]]) {
  test(`${width}x${height}: long names and nine weights stay whole too`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone using fonts with long names on a phone')
    await openFonts(page)
    await pick(page, 'heading', 'Atkinson Hyperlegible Mono')
    await pick(page, 'body', 'Big Shoulders Inline')
    expect(await whole(page, '.tsc-fr button')).toEqual([true, true, true, true])
    const body = page.locator('.tsc-sheet-body')
    expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0)
    await sheet(page).getByRole('button', { name: /^Body weight/ }).tap()
    await expect(page.locator('.tsc-fr-opt')).toHaveCount(9)
    expect(await whole(page, '.tsc-fr:has(.tsc-fr-tray) button')).not.toContain(false)
    // The weights are put away with the tab, and the other family is back.
    await sheet(page).getByRole('button', { name: 'Settings', exact: true }).tap()
    await sheet(page).getByRole('button', { name: 'Fonts', exact: true }).tap()
    await expect(page.locator('.tsc-fr-tray')).toHaveCount(0)
    expect(await whole(page, '.tsc-fr button')).toEqual([true, true, true, true])
  })
}

test('Copy CSS in the bottom bar copies with the sheet open, and the sheet stays', async ({ page, context }) => {
  watch(page, 'someone copying from the open settings')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openFonts(page)
  await page.locator('.tl-dock .tsc-copy-primary').tap()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('--text-base')
  await expect(sheet(page)).toBeVisible()
})

test('the weights open in view, and picking one keeps the tab', async ({ page }) => {
  watch(page, 'someone changing a weight on a phone')
  await openFonts(page)
  await sheet(page).getByRole('button', { name: /^Body weight/ }).tap()
  expect(await whole(page, '.tsc-fr-tray button')).not.toContain(false)
  // At the end of the scroll, so the fade is not over the weights.
  await expect(page.locator('.tsc-sheet-body')).toHaveAttribute('data-more', 'false')
  await page.locator('.tsc-fr-tray').getByRole('option', { name: '500' }).tap()
  await expect(sheet(page).getByRole('button', { name: 'Body weight: 500' })).toBeFocused()
})

test('a tablet has room for both in Settings, so it has no Fonts tab', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  watch(page, 'someone looking for the fonts on a tablet')
  await go(page, '/create/type-scale')
  await page.locator('[aria-controls="tsc-sheet"]:visible').first().tap()
  await expect(sheet(page).getByRole('group', { name: 'Heading family' })).toBeVisible()
  await expect(sheet(page).getByRole('button', { name: 'Fonts', exact: true })).toHaveCount(0)
  await expect(sheet(page).getByRole('button', { name: 'Fine tuning', exact: true })).toBeVisible()
})

test('opening Fine tuning brings its controls into the sheet', async ({ page }) => {
  watch(page, 'someone opening the fine tuning on a phone')
  await go(page, '/create/type-scale')
  await page.locator('.tl-dock .tsc-dock-ratio').tap()
  await sheet(page).getByRole('button', { name: 'Fine tuning', exact: true }).tap()
  await expect.poll(async () => {
    const body = await page.locator('.tsc-sheet-body').boundingBox()
    const first = await page.locator('#tsc-tuning legend, #tsc-tuning .tsc-slider-row').first().boundingBox()
    return body.y + body.height - first.y
  }).toBeGreaterThan(60)
})

test('Settings fades where it runs on', async ({ page }) => {
  watch(page, 'someone looking for the preview text on a phone')
  await go(page, '/create/type-scale')
  await page.locator('.tl-dock .tsc-dock-ratio').tap()
  await expect(page.locator('.tsc-sheet-body')).toHaveAttribute('data-more', 'true')
  const label = await page.locator('.tsc-words-field label').boundingBox()
  const body = await page.locator('.tsc-sheet-body').boundingBox()
  expect(label.y, 'the next setting starts to show').toBeLessThan(body.y + body.height - 6)
})

test('with its weights open, a font still says whether it is the heading or the body', async ({ page }) => {
  watch(page, 'someone changing one weight of two fonts that look alike')
  await openFonts(page)
  for (const slot of ['Heading', 'Body']) {
    const chip = sheet(page).getByRole('button', { name: new RegExp(`^${slot} weight`) })
    await chip.tap()
    await expect(page.locator('.tsc-fr-meta:visible')).toHaveCount(1)
    await expect(page.locator('.tsc-fr-meta:visible')).toContainText(slot)
    await chip.tap()
  }
})

test('Tab goes from the sheet to Copy CSS in the bottom bar and round again, both ways', async ({ page }) => {
  watch(page, 'someone using a keyboard with the sheet open')
  await openFonts(page)
  const copy = page.locator('.tl-dock .tsc-copy-primary')
  const first = sheet(page).getByRole('button', { name: 'Settings', exact: true })
  const last = sheet(page).getByRole('button', { name: /^Body weight/ })
  await last.focus()
  await page.keyboard.press('Tab')
  await expect(copy).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(first).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(copy).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(last).toBeFocused()
  // The sheet does not claim to be the only live thing on the screen while Copy is live too.
  await expect(sheet(page)).not.toHaveAttribute('aria-modal', 'true')
})

for (const [width, height, large] of [[320, 568, false], [390, 664, false], [320, 600, true], [390, 664, true]]) {
  test(`${width}x${height}${large ? ' with double-size text' : ''}: the bar never cuts the ratio`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone stepping through the ratios on a phone')
    await openFonts(page)
    await sheet(page).getByRole('button', { name: 'Settings', exact: true }).tap()
    if (large) await page.addStyleTag({ content: '.tl-dock .tsc-dock-ratio, .tl-dock .tsc-dock-ratio b { font-size: 28px !important } .tl-dock .tsc-dock-ratio-v { font-size: 26px !important } .tl-dock .tsc-copy-primary { font-size: 28px !important }' })
    const next = sheet(page).getByRole('button', { name: 'Next ratio' })
    const cut = () => page.locator('.tsc-dock-ratio-t').evaluate((box) => {
      return [...box.children].filter((el) => getComputedStyle(el).visibility !== 'hidden').filter((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        const text = range.getBoundingClientRect()
        const edge = box.getBoundingClientRect()
        return !text.width || text.left < edge.left - 1 || text.right > edge.right + 1
      }).map((el) => el.textContent)
    })
    for (let i = 0; i < 6; i++) {
      await expect.poll(cut).toEqual([])
      await next.tap()
    }
    await expect.poll(cut).toEqual([])
    // Whatever is put away, the arrow that says the pill opens something stays, clear of the text.
    const arrow = await page.locator('.tsc-dock-ratio svg').boundingBox()
    const text = await page.locator('.tsc-dock-ratio-t').boundingBox()
    await expect(page.locator('.tsc-dock-ratio svg')).toHaveCSS('visibility', 'visible')
    expect(arrow.x).toBeGreaterThanOrEqual(text.x + text.width)
  })
}

test('on its side: the sheet leaves the first step whole, lies over the bar and carries Copy', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize({ width: 664, height: 390 })
  watch(page, 'someone holding the phone on its side')
  await openFonts(page)
  const box = await sheet(page).boundingBox()
  expect(Math.round(box.height)).toBe(164)
  await expect(sheet(page)).toHaveAttribute('aria-modal', 'true')
  const step = await page.locator('.tsc-row').first().locator('.is-first, .tsc-row-s, p, span').last().boundingBox()
  expect(step.y + step.height).toBeLessThanOrEqual(box.y)
  // Nothing covers the sheet's own controls.
  await sheet(page).getByRole('button', { name: /^Heading weight/ }).tap()
  await expect(page.locator('.tsc-fr-opt').first()).toBeVisible()
  await sheet(page).getByRole('button', { name: /^Copy CSS/ }).tap()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('--text-base')
  await expect(sheet(page)).toBeVisible()
})

// Every shape the page takes: upright and sideways phones, short narrow screens, and tablets.
for (const [width, height] of [[320, 568], [390, 600], [390, 460], [480, 320], [540, 360], [664, 390], [767, 479], [767, 480], [768, 1024], [844, 390], [900, 700], [1023, 470]]) {
  test(`${width}x${height}: Copy CSS copies with the sheet open, by touch and by Tab, on every tab`, async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.setViewportSize({ width, height })
    watch(page, 'someone copying with the settings open')
    await go(page, '/create/type-scale')
    await page.locator('.tsc-dock-ratio').tap()
    await expect(sheet(page)).toHaveAttribute('data-open', 'true')
    const copy = page.locator('.tsc-copy-primary:not([inert] *)')
    await expect(copy).toHaveCount(1)
    for (const tab of await sheet(page).locator('.tsc-sheet-tab').all()) {
      await tab.tap()
      await page.evaluate(() => navigator.clipboard.writeText(''))
      await copy.tap()
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('--text-base')
      await expect(sheet(page)).toBeVisible()
    }
    // A sheet that says it is the only live thing on the screen has to be.
    const inside = await copy.evaluate((el) => !!el.closest('.tsc-sheet'))
    if (inside) await expect(sheet(page)).toHaveAttribute('aria-modal', 'true')
    else await expect(sheet(page)).not.toHaveAttribute('aria-modal', 'true')
    await sheet(page).locator('.tsc-sheet-done').focus()
    await expect.poll(async () => {
      await page.keyboard.press('Shift+Tab')
      return copy.evaluate((el) => el === document.activeElement)
    }, { intervals: [0] }).toBe(true)
    await page.keyboard.press('Escape')
    await expect(page.locator('.tsc-dock-ratio')).toBeFocused()
  })
}

for (const [width, height] of [[320, 568], [390, 460], [480, 320], [540, 360], [568, 320], [664, 390], [740, 360], [768, 600], [768, 701], [812, 375], [844, 390], [900, 800], [932, 430]]) {
  test(`${width}x${height}: the first step stays whole above the open sheet, and the page goes back after`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone changing the scale on a short screen')
    await go(page, '/create/type-scale')
    await page.locator('.tsc-dock-ratio').scrollIntoViewIfNeeded()
    const from = await page.evaluate(() => window.scrollY)
    await page.locator('.tsc-dock-ratio').tap()
    await expect(sheet(page)).toHaveAttribute('data-open', 'true')
    const room = () => page.evaluate(() => {
      const range = document.createRange()
      range.selectNodeContents(document.querySelector('.tsc-row .tsc-row-text'))
      const text = range.getBoundingClientRect()
      return {
        above: Math.round(text.top - document.querySelector('.tl-toolbar').getBoundingClientRect().bottom),
        below: Math.round(document.querySelector('.tsc-sheet').getBoundingClientRect().top - text.bottom),
      }
    })
    await expect.poll(async () => { const r = await room(); return Math.min(r.above, r.below) }).toBeGreaterThanOrEqual(0)
    await sheet(page).locator('.tsc-sheet-done').tap()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(from)
  })
}

for (const [from, to] of [[[390, 664], [664, 390]], [[664, 390], [390, 664]], [[430, 932], [932, 430]]]) {
  test(`turned from ${from.join('x')} to ${to.join('x')} with the sheet open: the first step shows, Copy works, focus stays in and goes back to the button`, async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.setViewportSize({ width: from[0], height: from[1] })
    watch(page, 'someone turning the phone with the settings open')
    await go(page, '/create/type-scale')
    await page.locator('.tsc-dock-ratio').press('Enter')
    await expect(sheet(page)).toHaveAttribute('data-open', 'true')
    await sheet(page).locator('.tsc-sheet-done').focus()
    await page.setViewportSize({ width: to[0], height: to[1] })
    await expect.poll(() => page.evaluate(() => {
      const text = document.querySelector('.tsc-row .tsc-row-text').getBoundingClientRect()
      const under = text.top - document.querySelector('.tl-toolbar').getBoundingClientRect().bottom
      const over = document.querySelector('.tsc-sheet').getBoundingClientRect().top - text.bottom
      return Math.min(under, over)
    })).toBeGreaterThanOrEqual(0)
    expect(await sheet(page).evaluate((el) => el.contains(document.activeElement))).toBe(true)
    await page.locator('.tsc-copy-primary:not([inert] *)').tap()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('--text-base')
    await expect(sheet(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.tsc-dock-ratio')).toBeFocused()
  })
}

for (const [width, height] of [[320, 568], [390, 664], [768, 600]]) {
  test(`${width}x${height}: the scale's own scroll is where it was left, however often the sheet opens`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone part way down the scale, opening the settings again and again')
    await go(page, '/create/type-scale')
    await expect(page.locator('.tsc-row-text.is-loading')).toHaveCount(0)
    const view = page.locator('.tsc-view')
    const from = await view.evaluate((el) => { el.scrollTop = 120; return el.scrollTop })
    expect(from).toBeGreaterThan(40)
    for (let i = 0; i < 3; i++) {
      await page.locator('.tsc-dock-ratio').tap()
      await expect(sheet(page)).toHaveAttribute('data-open', 'true')
      await expect.poll(() => view.evaluate((el) => el.scrollTop)).not.toBe(from)
      await sheet(page).locator('.tsc-sheet-done').tap()
      await expect(sheet(page)).toHaveAttribute('data-open', 'false')
      await expect.poll(() => view.evaluate((el) => el.scrollTop)).toBe(from)
      // It stays there once the step back in history has settled.
      await page.waitForTimeout(250)
      expect(await view.evaluate((el) => el.scrollTop)).toBe(from)
    }
  })
}

// A keyboard takes half the screen (index.html lets it shrink the page), and a phone turns with the list open.
for (const [from, to] of [[[390, 664], [390, 360]], [[390, 664], [664, 390]], [[664, 390], [390, 664]], [[430, 932], [932, 430]]]) {
  test(`${from.join('x')} to ${to.join('x')} with the font list open: the list stays live, and the sheet comes back after it`, async ({ page }) => {
    await page.setViewportSize({ width: from[0], height: from[1] })
    watch(page, 'someone searching for a font as the screen changes')
    await openFonts(page)
    await sheet(page).getByRole('button', { name: /^Browse heading/ }).tap()
    const list = page.locator('.fbd-overlay')
    const search = list.locator('input').first()
    await search.tap()
    await page.keyboard.type('In')
    await page.setViewportSize({ width: to[0], height: to[1] })
    // The page has taken its new shape once the sheet has.
    await expect.poll(() => page.evaluate(() => window.innerHeight)).toBe(to[1])
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    await page.keyboard.type('t')
    await expect(search).toHaveValue('Int')
    await expect(page.locator('.fbd-overlay[inert]')).toHaveCount(0)
    await page.setViewportSize({ width: from[0], height: from[1] })
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    await page.keyboard.type('e')
    await expect(search).toHaveValue('Inte')
    // Closing the list by its own button leaves the sheet open, live and holding focus; the page behind stays shut.
    await list.getByRole('button', { name: /close/i }).first().tap()
    await expect(list).toHaveCount(0)
    await expect(sheet(page)).toBeVisible()
    await expect.poll(() => sheet(page).evaluate((el) => el.contains(document.activeElement))).toBe(true)
    expect(await page.locator('.tsc-row').first().evaluate((el) => !!el.closest('[inert]'))).toBe(true)
  })
}

for (const [width, height] of [[320, 568], [390, 664], [390, 500], [568, 320], [640, 340], [767, 480], [768, 701], [812, 340]]) {
  test(`${width}x${height}: the first step stays whole above the sheet at every ratio`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone stepping through the ratios')
    await go(page, '/create/type-scale')
    await expect(page.locator('.tsc-row-text.is-loading')).toHaveCount(0)
    await page.locator('.tsc-dock-ratio').tap()
    await expect(sheet(page)).toHaveAttribute('data-open', 'true')
    const room = () => page.evaluate(() => {
      const text = document.querySelector('.tsc-row .tsc-row-text').getBoundingClientRect()
      return Math.round(Math.min(text.top - document.querySelector('.tl-toolbar').getBoundingClientRect().bottom, document.querySelector('.tsc-sheet').getBoundingClientRect().top - text.bottom))
    })
    const next = sheet(page).getByRole('button', { name: /next ratio/i })
    for (let i = 0; i < 9; i++) {
      await expect.poll(room).toBeGreaterThanOrEqual(0)
      if (await next.isDisabled()) break
      await next.tap()
    }
  })
}

test('on its side: the bottom bar and the tab bar each have their own place at the foot of the page', async ({ page }) => {
  await page.setViewportSize({ width: 664, height: 390 })
  watch(page, 'someone at the foot of the page, phone on its side')
  await go(page, '/create/type-scale')
  await page.locator('.tl-dock').waitFor()
  const gap = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight)
    return document.querySelector('.pnav-tabs').getBoundingClientRect().top - document.querySelector('.tl-dock').getBoundingClientRect().bottom
  })
  expect(gap).toBeGreaterThanOrEqual(0)
})
