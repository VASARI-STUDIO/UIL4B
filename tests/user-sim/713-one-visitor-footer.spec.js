// Every visitor page closes with the same footer; pages inside the app keep the quiet one.
// On a phone the link columns are rows that open, on every page.
//
// MUTATION: in SpectrumFooter.jsx draw <Sky /> or the wordmark on `home` alone, or add a column,
// and the pages fail. Put an icon back in `.sp-footer-cta` and the plain-button
// check fails.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'

const VISITOR = ['/', '/plans', '/tools', '/learn', '/learn/help', '/discover', '/sitemap', '/privacy']
const HAS_ITS_OWN_CALL = new Set(['/', '/plans', '/tools'])

// Seen to fail: in SpectrumFooter.jsx fold the links on the homepage alone.
async function linksAreDrawn(footer, width) {
  if (width > 767) {
    await expect(footer.locator('.sp-footer-col-h')).toHaveText(['Tools', 'Product', 'Learn', 'Support', 'Legal'])
    return
  }
  const rows = footer.locator('.sp-fold h3 button')
  await expect(rows).toHaveText(['Tools', 'Learn', 'Community', 'Support'])
  await rows.first().click()
  const link = footer.locator('#sp-fold-Tools').getByRole('link', { name: 'All tools' })
  await expect(link).toHaveAttribute('href', '/tools')
  // The words read against the footer's own ground in either theme.
  const ink = await link.evaluate((el) => getComputedStyle(el).color)
  const ground = await footer.evaluate((el) => getComputedStyle(el).backgroundColor)
  const light = (c) => Number(c.match(/\d+/)[0]) > 128
  expect(light(ink), `${ink} on ${ground}`).toBe(!light(ground))
  const box = await footer.locator('.sp-fold').boundingBox()
  expect([Math.round(box.x), Math.round(box.x + box.width)]).toEqual([16, width - 16])
}

for (const [width, height] of [[1440, 900], [390, 664]]) {
  test.describe(`visitor footer at ${width}`, () => {
    test.use({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500 })

    for (const route of VISITOR) {
      test(`${route} closes with the one footer`, async ({ page }) => {
        watch(page, 'a visitor at the foot of a page')
        await go(page, route)
        const footer = page.getByRole('contentinfo')
        await expect(footer).toHaveCount(1)
        await linksAreDrawn(footer, width)
        if (route !== '/' || width > 767) await expect(footer.locator('.sp-footer-say')).toBeVisible()
        await expect(footer.locator('.sp-footer-mark')).toHaveCount(1)
        const button = footer.getByRole('link', { name: 'Open the toolkit' })
        if (HAS_ITS_OWN_CALL.has(route)) {
          await expect(button).toHaveCount(0)
          return
        }
        await expect(button).toHaveAttribute('href', '/projects')
        await expect(button.locator('svg'), 'a plain button').toHaveCount(0)
        expect(await button.evaluate((el) => getComputedStyle(el, '::before').content), 'a filled button wears no ring').toBe('none')
        const pad = await button.evaluate((el) => { const c = getComputedStyle(el); return [c.paddingLeft, c.paddingRight, el.getBoundingClientRect().height] })
        expect(pad[0], 'the words are centred').toBe(pad[1])
        expect(pad[2]).toBeGreaterThanOrEqual(44)
        // The links stay inside the page's margin at every width.
        const edge = await footer.locator('.sp-footer-inner').evaluate((el) => getComputedStyle(el).paddingLeft)
        expect(edge).toBe(width < 500 ? '16px' : '52px')
      })
    }

    test('a page inside the app keeps links and small print only', async ({ page }) => {
      watch(page, 'someone working in their projects')
      await go(page, '/projects')
      const footer = page.getByRole('contentinfo')
      await linksAreDrawn(footer, width)
      await expect(footer.locator('.sp-footer-say')).toHaveCount(0)
      await expect(footer.locator('.sp-footer-mark')).toHaveCount(0)
    })
  })
}

// BREAK: in home-footer.css make `.sp-fold ul` a grid of two equal columns again.
// Opens every row, doubles the text, and returns whatever a visitor would see cut off or overlapping.
async function faultsAtDoubleText(page) {
  for (const row of await page.locator('.sp-fold button').all()) await row.click()
  return page.locator('.sp-footer').evaluate((foot) => {
    const all = [...foot.querySelectorAll('*')].map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
    for (const [el, size] of all) el.style.fontSize = `${size * 2}px`
    const out = []
    const links = [...foot.querySelectorAll('a, button')].map((el) => {
      const text = document.createRange(), hidden = el.querySelector('.sr-only')
      text.selectNodeContents(el)
      if (hidden) {
        // Words kept for a screen reader alone: skipped only while they really are a 1px clipped box.
        const b = hidden.getBoundingClientRect()
        if (b.width > 1 || b.height > 1) out.push(`${hidden.textContent.trim()} is on screen`)
        text.setEndBefore(hidden)
      }
      const name = el.textContent.trim(), r = text.getBoundingClientRect()
      if (name && (!r.width || !el.checkVisibility())) out.push(`${name} is not drawn`)
      for (let box = el; box && box !== document.body; box = box.parentElement) {
        const cs = getComputedStyle(box), b = box.getBoundingClientRect()
        if ((cs.overflowX !== 'visible' && (r.right > b.right + 1 || r.left < b.left - 1))
          || (cs.overflowY !== 'visible' && (r.bottom > b.bottom + 1 || r.top < b.top - 1))) { out.push(`${name} is clipped`); break }
      }
      return [name, r]
    })
    out.push(...links.filter(([, r]) => r.right > innerWidth || r.left < 0).map(([name]) => `${name} is cut off`))
    links.forEach(([a, r], i) => links.slice(i + 1).forEach(([b, s]) => {
      if (r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 8 && s.top < r.bottom - 8) out.push(`${a} is over ${b}`)
    }))
    return out
  })
}
for (const width of [320, 360, 390]) {
  test(`${width}: the footer reads whole with text at double size`, async ({ page }) => {
    watch(page, 'someone whose phone draws text twice as large')
    await page.setViewportSize({ width, height: 664 })
    for (const route of ['/tools', '/create/emoji']) {
      await go(page, route)
      expect(await faultsAtDoubleText(page), route).toEqual([])
    }
  })
}
// The check itself: a visible word that is cut, by the screen or by its own box, is reported.
for (const [how, css, fault] of [
  ['running off the screen', '.sp-fold li a { width: max-content; margin-left: 300px }', /is cut off/],
  ['clipped by its own row', '.sp-fold li { overflow: hidden; max-width: 60px }', /is clipped/],
  ['a maker name running off the screen', '.sp-footer a:has(.sr-only) { position: relative; left: 300px }', /is cut off/],
]) {
  test(`the double size check catches a word ${how}`, async ({ page }) => {
    watch(page, 'someone whose phone draws text twice as large')
    await page.setViewportSize({ width: 390, height: 664 })
    await go(page, '/create/emoji')
    await page.addStyleTag({ content: css })
    expect((await faultsAtDoubleText(page)).filter((line) => fault.test(line)).length).toBeGreaterThan(0)
  })
}

// Seen to fail on /, /learn, /privacy and /tools with `overflow-anchor: none` taken off `.sp-footer`.
for (const [width, height] of [[390, 664], [320, 600]]) {
  test(`${width}x${height}: a footer row stays where it was tapped`, async ({ page }) => {
    watch(page, 'someone opening the footer rows on a phone')
    test.setTimeout(90000)
    await page.setViewportSize({ width, height })
    for (const route of ['/', '/learn', '/privacy', '/tools', '/create/emoji']) {
      await go(page, route)
      // What fills in after the page opens: the homepage's lower sections and the emoji grid.
      if (route === '/') await homeSectionsLoaded(page)
      if (route === '/create/emoji') await expect(page.locator('.emoji-cell').first()).toBeVisible({ timeout: 20000 })
      for (const name of ['Tools', 'Learn', 'Community', 'Support']) {
        const row = page.locator('.sp-fold').getByRole('button', { name })
        // Where the row is on the screen, and how tall the page is above the footer (the footer is sticky, so its own place cannot say).
        const places = () => row.evaluate((el) => [el.getBoundingClientRect().top, document.documentElement.scrollHeight - el.closest('.sp-footer').offsetHeight])
        let moved
        // A page still loading grows above the footer and takes every row with it. That is not the row opening, so it is measured again.
        await expect(async () => {
          if (await row.getAttribute('aria-expanded') === 'true') await row.press('Enter')
          await expect(row).toHaveAttribute('aria-expanded', 'false')
          // At the foot of the page, where the text under the rows is on screen too.
          await page.evaluate(() => { window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }) })
          if ((await row.boundingBox()).y < 70) await row.evaluate((el) => window.scrollBy({ top: el.getBoundingClientRect().top - 200, behavior: 'instant' }))
          await row.focus()
          const [before, above] = await places()
          await page.keyboard.press('Enter')
          await expect(row).toHaveAttribute('aria-expanded', 'true')
          await page.waitForTimeout(150)
          const [after, aboveNow] = await places()
          expect(Math.abs(aboveNow - above), `${route} was still loading above the footer`).toBeLessThanOrEqual(1)
          moved = Math.abs(after - before)
        }).toPass({ timeout: 20000 })
        expect(moved, `${name} on ${route}`).toBeLessThanOrEqual(2)
      }
    }
  })
}

// Seen to fail with `.sp-footer--app .sp-footer-inner` back at its old width.
test('at 1440 every footer starts 52px in, and the small print is one weight', async ({ page }) => {
  watch(page, 'someone moving between a page and a tool')
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const route of ['/learn', '/discover', '/community', '/create/emoji']) {
    await go(page, route)
    const foot = page.locator('.sp-footer')
    expect(await foot.locator('.sp-footer-inner').evaluate((el) => Math.round(el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft))), route).toBe(52)
    const weights = await foot.locator('.sp-footer-legal a, .app-footer-note').evaluateAll((all) => [...new Set(all.map((el) => getComputedStyle(el).fontWeight))])
    expect(weights, route).toEqual(['400'])
  }
})

// Seen to fail with six tracks for the five columns.
for (const width of [1024, 1280, 1440]) {
  test(`app footer at ${width}: the columns fill the row`, async ({ page }) => {
    watch(page, 'someone at the foot of a tool')
    await page.setViewportSize({ width, height: 900 })
    for (const route of ['/create/emoji', '/community']) {
      await go(page, route)
      const spare = await page.locator('.sp-footer-grid').evaluate((grid) => {
        const cols = [...grid.querySelectorAll('.sp-footer-col')].filter((el) => el.checkVisibility())
        return Math.round(grid.getBoundingClientRect().right - Math.max(...cols.map((el) => el.getBoundingClientRect().right)))
      })
      expect(Math.abs(spare), route).toBeLessThanOrEqual(1)
    }
  })
}
