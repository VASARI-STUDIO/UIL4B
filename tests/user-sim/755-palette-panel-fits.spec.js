// The panel for one colour holds everything in it: nothing over the colours, nothing past the edge of the screen.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { openPaletteTools } from './palette-helpers.js'
import { editPanel, editTab, openColourMenu } from './palette-helpers.js'

const URL = '/create/palette?c=1E3A5F,2A9D8F,E9C46A,F4A261,E76F51'
const outside = (panel) => panel.evaluate((el) => {
  const box = el.getBoundingClientRect()
  const scrolls = innerHeight < 400 // a small phone on its side scrolls its panel
  return [...el.querySelectorAll('button, a, input, h2')].filter((n) => n.offsetWidth > 1).flatMap((n) => {
    const r = n.getBoundingClientRect()
    const off = r.top < box.top - 1 || (!scrolls && r.bottom > Math.min(box.bottom, innerHeight) + 1) || r.left < box.left - 7 || r.right > Math.min(box.right, innerWidth) + 1
    return off ? [`${(n.getAttribute('aria-label') || n.textContent).slice(0, 40)} ${Math.round(r.top)} to ${Math.round(r.bottom)}, panel ${Math.round(box.top)} to ${Math.round(box.bottom)}`] : []
  })
})

for (const [width, height, touch] of [[1440, 900], [1280, 720], [1024, 768], [1024, 768, true], [768, 1024, true], [390, 664, true], [390, 600, true], [320, 568, true], [667, 375, true], [568, 320, true]]) {
  test.describe(`a colour's panel at ${width}x${height}${touch ? ' by touch' : ''}`, () => {
    test.use({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!touch })
    // MUTATION: let `.pal-near > *` match the hidden status line again.
    test('Edit, Tints, Values and Nearest are whole', async ({ page }) => {
      watch(page, 'a Pro designer reading one colour')
      await signIn(page, { plan: 'pro' })
      await go(page, URL)
      await (await openColourMenu(page, 1)).getByRole('menuitem', { name: /^Tints/ }).click()
      const panel = editPanel(page)
      for (const tab of ['Edit', 'Tints', 'Values', 'Nearest']) {
        await editTab(page, tab).click()
        if (tab === 'Nearest') {
          await expect(panel.locator('.pal-near button')).toHaveCount(5)
          const tops = await panel.locator('.pal-near button').evaluateAll((els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().top))).size)
          expect(tops, 'rows of matches').toBe([568, 667].includes(width) ? 5 : width < 1024 && width !== 768 ? 3 : 1)
        }
        await expect.poll(() => outside(panel), tab).toEqual([])
      }
    })
  })
}

test.describe('text at 200% on the smallest phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })
  // MUTATION: drop `position: sticky` from the large text foot, or keep Explore on the row.
  test('one toolbar line, the main actions in view, and Done whole in Adjust all', async ({ page }) => {
    watch(page, 'someone who reads with large text')
    await go(page, URL)
    await page.addStyleTag({ content: 'html { -webkit-text-size-adjust: 200% !important; text-size-adjust: 200% !important }' })
    await expect(page.locator('html')).toHaveAttribute('data-large-text')
    const tops = () => page.locator('.pal-bar button').evaluateAll((els) => new Set(els.filter((el) => el.offsetWidth).map((el) => { const r = el.getBoundingClientRect(); return Math.round((r.top + r.bottom) / 2) })).size)
    await expect.poll(tops, 'lines in the toolbar').toBe(1)
    for (const name of ['Adjust all', 'Randomise', 'Save or share']) await expect(page.locator('.pal-foot').getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 0.99 })
    await page.getByRole('button', { name: 'More tools', exact: true }).click()
    await expect(page.getByRole('menuitem', { name: /^Explore/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Adjust all', exact: true }).click()
    const panel = page.getByRole('group', { name: 'Adjust every colour' })
    await panel.getByRole('slider', { name: /^Hue/ }).fill('10')
    await expect(panel.getByRole('button', { name: /^Reset/ }).first()).toBeVisible()
    await expect.poll(() => panel.evaluate((el) => [...el.querySelectorAll('button')].filter((b) => b.offsetWidth && b.getBoundingClientRect().right > innerWidth).length), 'buttons past the edge').toBe(0)
  })
})

test.describe('high contrast colours', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  // MUTATION: drop `forced-color-adjust: none` from the palette's own colours.
  test('the palette still shows its colours', async ({ page }) => {
    watch(page, 'someone using Windows high contrast')
    await page.emulateMedia({ forcedColors: 'active' })
    await go(page, URL)
    await expect(page.locator('.pal-col').first()).toHaveCSS('background-color', 'rgb(30, 58, 95)')
    await expect(page.locator('.pal-col').last()).toHaveCSS('background-color', 'rgb(231, 111, 81)')
  })
})

for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768], [961, 700], [768, 1024], [844, 390], [390, 664]]) {
  // Being "visible" is not enough here: the picker was in the page but clipped by the toolbar, so what is on top is read.
  // MUTATION: take `portal` off the picker in seedChip.
  test(`Start from opens a picker that can be seen and pressed at ${width}x${height}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000 })
    const page = await context.newPage()
    watch(page, 'someone starting from their own colour')
    await go(page, URL)
    await page.locator('.pal-bar .plb-seedchip').click()
    const picker = page.locator('.plb-seed-pop')
    await expect(picker).toBeVisible()
    await expect.poll(() => picker.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const bottom = Math.min(r.bottom, innerHeight)
      return [[0.5, 0.1], [0.2, 0.5], [0.8, 0.5], [0.5, 0.9]].map(([x, y]) => el.contains(document.elementFromPoint(r.left + r.width * x, r.top + (bottom - r.top) * y)))
    }), 'part of the picker is hidden or covered').toEqual([true, true, true, true])
    await context.close()
  })
}

// A held arrow key can send steps faster than the page finishes them. Work queued behind each
// step used to pile up until the page stopped with "Maximum update depth exceeded".
// MUTATION: take startTransition off registerExport in PaletteBuilder.
test('holding an arrow key on one colour never breaks the page', async ({ page }) => {
  watch(page, 'someone holding an arrow key on Hue')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, URL)
  await page.locator('[data-pal="more"]').nth(1).click()
  await page.getByRole('menuitem', { name: /^Edit/ }).click()
  const hue = page.locator('.pal-dock').getByRole('slider', { name: /^Hue/ })
  await hue.focus()
  await page.keyboard.press('Home')
  await Promise.all(Array.from({ length: 300 }, () => page.keyboard.press('ArrowRight')))
  await expect(hue).toHaveValue('300')
})

// The longest names there are, 21 to 25 letters. MUTATION: take the "narrowest rows" rule out of palette-new.css.
const LONG = ['54B976', '9FCC3E', '46FBAF', '65C061', '8AEE16', '4BEEA8', '86B757', '64BB97', 'C6E1AC', '43E65A']
const cutNames = (page) => page.evaluate(() => [...document.querySelectorAll('.pal-col')].flatMap((col) => {
  const c = col.getBoundingClientRect()
  const nm = col.querySelector('.pal-nm')
  const id = col.querySelector('.pal-id').getBoundingClientRect()
  const range = document.createRange()
  range.selectNodeContents(nm.querySelector('span'))
  const line = nm.querySelector('span').getBoundingClientRect()
  const text = range.getBoundingClientRect() // a font's own box is taller than a tight line, so the line's top and bottom count
  const r = line.height ? { left: text.left, right: text.right, top: Math.max(text.top, line.top), bottom: Math.min(text.bottom, line.top + Math.max(line.height, nm.querySelector('span').scrollHeight)) } : text
  const ct = col.querySelector('.pal-ct').getBoundingClientRect()
  const box = nm.getBoundingClientRect()
  const code = document.createRange()
  code.selectNodeContents(col.querySelector('.pal-hex'))
  const hex = code.getBoundingClientRect() // the code as it is read; its button reaches further for a finger
  const bad = []
  // Rows only: columns set their names in one size already.
  if (col.closest('.is-ph, .is-side')) {
    const first = document.querySelector('.pal-nm span')
    if (getComputedStyle(nm.querySelector('span')).fontSize !== getComputedStyle(first).fontSize) bad.push('another size than the first name')
    const figures = [...col.querySelector('.pal-ct').children].filter((x) => x.getBoundingClientRect().width).pop()
    const f = figures.getBoundingClientRect()
    if (figures.scrollWidth > figures.clientWidth + 1 && getComputedStyle(figures).display !== 'inline') bad.push('figure cut')
    if (f.right > ct.right + 0.5) bad.push('figure cut')
    if (f.right > hex.left && f.bottom > hex.top && f.top < hex.bottom) bad.push('figure under the code')
    if (line.top - c.top < 3 || c.bottom - ct.bottom < 3) bad.push(`touching the edge of its row (${(line.top - c.top).toFixed(1)}, ${(c.bottom - ct.bottom).toFixed(1)})`)
  }
  if (r.right > box.right + 1 || r.bottom > box.bottom + 2) bad.push('cut')
  if (r.bottom > ct.top + 2) bad.push('over the contrast line')
  if (Math.min(r.top, id.top) < c.top - 1 || Math.max(ct.bottom, id.bottom) > c.bottom + 1) bad.push('out of its colour')
  if (r.right > hex.left + 1 && r.left < hex.left && r.bottom > hex.top + 4 && r.top < hex.bottom - 4) bad.push('under the code')
  return bad.length ? [`${nm.textContent}: ${bad.join(', ')}`] : []
}))
for (const [width, height] of [[320, 568], [360, 640], [375, 553], [390, 600], [390, 664], [430, 739], [568, 320], [667, 375], [740, 360], [844, 390], [768, 1024], [961, 700], [1024, 768], [1280, 720], [1440, 900]]) {
  test(`the longest colour names are whole at ${width}x${height}, with a panel open and with ten colours`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000 })
    const page = await context.newPage()
    watch(page, 'someone with long colour names')
    await signIn(page, { plan: 'pro' })
    for (const n of [5, 10]) {
      await go(page, `/create/palette?c=${LONG.slice(0, n).join(',')}`)
      await expect(page.locator('.pal-col')).toHaveCount(n)
      await expect.poll(() => cutNames(page), `${n} colours`).toEqual([])
      // The edit icon is beside every name in a list, or beside none.
      const icons = await page.locator('.pal-nm').evaluateAll((els) => els.map((el) => { const s = el.querySelector('svg')?.getBoundingClientRect(); return !!s?.width && s.bottom <= el.getBoundingClientRect().bottom + 1 }))
      expect(new Set(icons).size, 'rows with and without the edit icon').toBe(1)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/nm-${width}-${n}.png` })
      await page.locator('[data-pal="more"]').first().click()
      await page.getByRole('menuitem', { name: /^Edit/ }).click()
      await expect(page.locator('.pal-dock.one')).toBeVisible()
      await expect.poll(() => cutNames(page), `${n} colours, Edit open`).toEqual([])
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/nm-${width}-${n}-edit.png` })
    }
    await context.close()
  })
}
// MUTATION: take the max-width 374.98px rule out of loadingMarkup.js.
for (const [width, height] of [[320, 568], [360, 640], [390, 664], [1024, 768], [1100, 768], [1180, 800], [1280, 800], [1440, 900]]) {
  test(`the loading page keeps its bars whole at ${width}x${height}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000, javaScriptEnabled: false })
    const page = await context.newPage()
    // The page as it is served, before any script has run.
    const served = await context.request.get('/create/palette/')
    await page.setContent((await served.text()).replace('<head>', `<head><base href="${new globalThis.URL(served.url()).origin}/">`))
    await expect(page.locator(width < 1000 ? '.plk-foot' : '.plk-dock')).toBeVisible()
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/load-${width}.png` })
    const wrong = await page.evaluate(() => [...document.querySelectorAll('.plk-bar .plk-b, .plk-foot .plk-b')].filter((b) => b.offsetWidth).flatMap((b) => {
      const r = b.getBoundingClientRect()
      const svg = b.querySelector('svg')?.getBoundingClientRect()
      const bad = []
      if (r.left < 0 || r.right > innerWidth + 1) bad.push('off the screen')
      if (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) bad.push('cut')
      if (svg && Math.round(svg.width) !== 18) bad.push(`icon ${svg.width} wide`)
      return bad.length ? [`${b.textContent || b.className}: ${bad.join(', ')}`] : []
    }))
    expect(wrong).toEqual([])
    await context.close()
  })
}

// MUTATION: drop holdTab from ColorPickerPop.
for (const [width, height] of [[390, 664], [844, 390], [568, 320]]) test(`Tab stays inside the Start from picker at ${width}x${height} and Escape goes back to its button`, async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  watch(page, 'someone with a keyboard on a phone')
  await go(page, URL)
  await page.locator('.pal-bar .plb-seedchip').click()
  const sheet = page.locator('.plb-seed-pop')
  await expect(sheet).toBeVisible()
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press(key)
      expect(await sheet.evaluate((el) => el.contains(document.activeElement)), `${key} ${i + 1} left the sheet`).toBe(true)
    }
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('.pal-bar .plb-seedchip')).toBeFocused()
  await context.close()
})

// MUTATION: take the focus call out of the History entry's onSelect.
test('choosing an earlier palette from History leaves the keyboard on the toolbar', async ({ page }) => {
  watch(page, 'someone going back through History by keyboard')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, URL)
  const onMore = () => expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('.pal-b--more')))).toBe(true)
  const history = page.getByRole('menu', { name: 'Palette history' })
  const open = async () => (await openPaletteTools(page)).getByRole('menuitem', { name: 'History' }).click()
  // Nothing to go back to yet: its one button closes the menu too.
  await open()
  await history.getByRole('menuitem', { name: 'Randomise' }).click()
  await onMore()
  await page.waitForTimeout(1500) // a palette is kept once it has stayed a moment
  await page.locator('.pal-bar').getByRole('button', { name: /^Randomise/ }).click()
  await open()
  await history.locator('.plb-varrow').last().click()
  await onMore()
})

// MUTATION: put the 24px slider tracks back.
for (const [width, height] of [[320, 568], [390, 664], [568, 320], [667, 375], [768, 1024]]) {
  test(`every control beside the colours is a finger wide at ${width}x${height}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true })
    const page = await context.newPage()
    watch(page, 'someone using a thumb')
    await go(page, URL)
    const small = () => page.evaluate(() => [...document.querySelectorAll('.pal-bar button, .pal-dock button, .pal-dock input[type=range], .pal-foot button')]
      .filter((el) => el.offsetWidth && getComputedStyle(el).visibility !== 'hidden' && !el.disabled)
      .flatMap((el) => { const r = el.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5 ? [`${el.getAttribute('aria-label') || el.textContent}: ${Math.round(r.width)}x${Math.round(r.height)}`] : [] }))
    expect(await small(), 'the page').toEqual([])
    await page.locator('[data-pal="more"]').first().click()
    await page.getByRole('menuitem', { name: /^Edit/ }).click()
    await expect(page.locator('.pal-dock.one')).toBeVisible()
    await expect.poll(small, 'Edit open').toEqual([])
    await context.close()
  })
}

// MUTATION: give the names in Nearest one fixed line again.
for (const [width, height] of [[320, 568], [390, 664], [568, 320], [667, 375], [768, 1024], [1440, 900]]) {
  test(`Pro: every match in Nearest reads whole at ${width}x${height}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000 })
    const page = await context.newPage()
    watch(page, 'a Pro member matching a colour')
    await signIn(page, { plan: 'pro' })
    await go(page, URL)
    await (await openColourMenu(page, 1)).getByRole('menuitem', { name: /^Nearest/ }).click()
    const near = page.locator('.pal-near > button')
    await expect(near).toHaveCount(5)
    await expect(near.filter({ hasText: 'Vivid bluish green' })).toBeVisible()
    expect(await near.evaluateAll((els) => els.flatMap((el) => {
      const box = (s) => el.querySelector(s).getBoundingClientRect()
      const [n, m, all] = [box('.n'), box('.m'), el.getBoundingClientRect()]
      const cut = [...el.querySelectorAll('.n, .m')].some((x) => x.scrollWidth > x.clientWidth + 1)
      return cut || n.bottom > m.top + 1 || m.bottom > all.bottom + 1 ? [el.textContent] : []
    }))).toEqual([])
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/near-${width}.png` })
    await context.close()
  })
}

// MUTATION: let the opening palette wait 900ms like every later one.
for (const how of ['Space', 'the button']) {
  test(`the first change, made with ${how} straight away, can be undone`, async ({ page }) => {
    watch(page, 'someone pressing before they have looked')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, URL)
    const codes = () => page.locator('.pal-hex').allTextContents()
    await expect(page.locator('.pal-col')).toHaveCount(5)
    if (how === 'Space') { await page.locator('body').press('Space') } else await page.locator('.pal-bar').getByRole('button', { name: /^Randomise/ }).click()
    await expect.poll(async () => (await codes()).join()).not.toContain('1E3A5F')
    await page.locator('.pal-bar').getByRole('button', { name: /^Undo/ }).click()
    await expect.poll(async () => (await codes()).map((c) => c.slice(1)).join()).toBe('1E3A5F,2A9D8F,E9C46A,F4A261,E76F51')
  })
}

// MUTATION: take the pal-col container rules out of palette-new.css.
for (const [width, n] of [[1024, 5], [1024, 8], [1024, 10], [1100, 10], [1280, 8], [1280, 10], [1440, 6], [1440, 8], [1440, 10]]) {
  test(`${n} columns at ${width}: roles and codes whole, and Move and Remove side by side`, async ({ page }) => {
    watch(page, 'a Pro member with a wide palette')
    await page.setViewportSize({ width, height: 800 })
    await signIn(page, { plan: 'pro' })
    await go(page, `/create/palette?c=${LONG.slice(0, n).join(',')}`)
    await expect(page.locator('.pal-col')).toHaveCount(n)
    await page.locator('.pal-col').nth(1).hover({ position: { x: 30, y: 300 } })
    expect(await page.locator('.pal-col').evaluateAll((els) => els.flatMap((col) => {
      const c = col.getBoundingClientRect()
      const bad = []
      const role = col.querySelector('.pal-role')
      if (role.scrollWidth > role.clientWidth) bad.push('role cut')
      if (col.querySelector('.pal-hex svg').getBoundingClientRect().right > c.right) bad.push('copy icon cut')
      const hov = [...col.querySelectorAll('.pal-hov .pal-i')].filter((b) => b.offsetWidth).map((b) => b.getBoundingClientRect())
      if (new Set(hov.map((r) => Math.round(r.top))).size > 1) bad.push('icons on two lines')
      const more = col.querySelector('.pal-i--more').getBoundingClientRect()
      if (hov.some((r) => r.right > c.right || (r.right > more.left && r.top < more.bottom))) bad.push('icons collide')
      return bad.length ? [`${role.textContent}: ${bad.join(', ')}`] : []
    }))).toEqual([])
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/cols-${width}-${n}.png` })
  })
}

// MUTATION: take the data-large-text rules for .pal-near out of palette-new.css.
for (const width of [320, 360, 390]) {
  test(`Pro: Nearest at ${width} with text at 200% keeps every figure and name whole`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 664 }, isMobile: true, hasTouch: true })
    const page = await context.newPage()
    watch(page, 'a Pro member with large text')
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.head.insertAdjacentHTML('beforeend', '<style>html{-webkit-text-size-adjust:200%!important;text-size-adjust:200%!important}</style>') }))
    await signIn(page, { plan: 'pro' })
    await go(page, URL)
    await (await openColourMenu(page, 1)).getByRole('menuitem', { name: /^Nearest/ }).click()
    const near = page.locator('.pal-near > button')
    await expect(near).toHaveCount(5)
    await expect.poll(() => near.evaluateAll((els) => els.flatMap((el) => [...el.querySelectorAll('.pair i, .n, .m')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent)))).toEqual([])
    await near.first().scrollIntoViewIfNeeded()
    await near.last().scrollIntoViewIfNeeded()
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/near200-${width}.png` })
    await context.close()
  })
}

test('ten colours on the shortest sideways phone: the last row in view is cut part way, so the list looks like it goes on', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 568, height: 320 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  watch(page, 'a Pro member with a small phone on its side')
  await signIn(page, { plan: 'pro' })
  await go(page, `/create/palette?c=${LONG.join(',')}`)
  await expect(page.locator('.pal-col')).toHaveCount(10)
  // MUTATION: put the rows back to 44px, which ends the view on a whole row.
  await expect.poll(() => page.evaluate(() => {
    const row = document.querySelector('.pal-col').getBoundingClientRect().height
    const shown = document.querySelector('.pal-board').clientHeight / row
    return shown % 1 > 0.25 && shown % 1 < 0.8
  })).toBe(true)
  await page.locator('.pal-col').last().scrollIntoViewIfNeeded()
  await expect(page.locator('.pal-col').last()).toBeInViewport({ ratio: 0.95 })
  await context.close()
})
