// /create/contrast where room is short: a phone with its text enlarged, a phone on its side, and the
// menu beside the results. Everything is measured on the page a person sees.
import { test, expect } from './base.js'
import { go } from './helpers.js'

const URL_ = '/create/contrast?fg=6B7280&bg=FFFFFF'
// Letters wider than the site's own, as before its font arrives or where the stand-in is a wider face.
const WIDER = "@font-face{font-family:'Switzer Fallback';font-weight:100 599;src:local('Arial'),local('Liberation Sans');size-adjust:107%}@font-face{font-family:'Switzer Fallback';font-weight:600 900;src:local('Arial Bold'),local('Liberation Sans Bold');size-adjust:102%}"
const LETTERS = [['', false], [', with wider letters', true]]
const SAMPLES = ['.cc-ratio-num', '.cc-sample-large', '.cc-sample-bold', '.cc-sample-body', '.cc-sample-form']

async function open(browser, width, height, { big = false, url = URL_, palette = '', wider = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true })
  if (palette) await ctx.addInitScript((d) => localStorage.setItem('vs-current-design', d), palette)
  if (big) {
    await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend',
      '<style>html{-webkit-text-size-adjust:200%!important;text-size-adjust:200%!important}</style>')))
  }
  if (wider) {
    await ctx.route('**/fonts/switzer/**', (route) => route.abort())
    await ctx.addInitScript((css) => document.addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`)), WIDER)
  }
  const page = await ctx.newPage()
  await go(page, url)
  if (big) await expect(page.locator('.cc')).toHaveCSS('text-size-adjust', '200%')
  return { ctx, page }
}

// Words that leave the button they belong to, and controls that leave the screen.
const loose = (page, scope) => page.evaluate((s) => {
  const out = []
  for (const b of document.querySelectorAll(`${s} button`)) {
    const box = b.getBoundingClientRect()
    if (!box.width) continue
    if (box.left < -1 || box.right > innerWidth + 1) out.push(`${b.getAttribute('aria-label') || b.textContent} off screen`)
    const words = document.createRange()
    words.selectNodeContents(b)
    for (const r of words.getClientRects()) {
      if (r.width > 1 && (r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.right > box.right + 1)) { out.push(`${b.textContent} spills`); break }
    }
  }
  return out
}, scope)
const barRows = (page) => page.evaluate(() => new Set([...document.querySelectorAll('.cc .tf-bar > :is(a, button)')]
  .map((b) => b.getBoundingClientRect()).filter((r) => r.width).map((r) => Math.round((r.top + r.bottom) / 20))).size)
const inView = (page, list) => page.evaluate((all) => all.filter((s) => {
  const r = document.querySelector(s)?.getBoundingClientRect()
  return !r || !r.height || r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1
}), list)

for (const [letters, wider] of LETTERS) for (const [width, height] of [[320, 568], [390, 600], [390, 664], [768, 1024]]) {
  test(`text at 200%, ${width}x${height}${letters}: one toolbar row, words inside their buttons, the page holds still`, async ({ browser }) => {
    const { ctx, page } = await open(browser, width, height, { big: true, wider })
    await expect.poll(() => barRows(page)).toBe(1)
    expect(await loose(page, '.cc')).toEqual([])
    expect(await page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth])).toEqual([0, 0])
    // The number is its own block: no sample sits on it.
    const over = await page.evaluate((s) => {
      const [n, ...rest] = s.map((q) => document.querySelector(q).getBoundingClientRect())
      return rest.filter((r) => r.top < n.bottom - 2 && r.bottom > n.top && r.left < n.right && r.right > n.left).length
    }, SAMPLES)
    expect(over).toBe(0)
    // The address in the sample field is whole.
    expect(await page.locator('.cc-sample-field').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    // Every sample can be scrolled to, and none is cut at the sides.
    expect(await page.evaluate((s) => s.filter((q) => { const e = document.querySelector(q); const b = document.querySelector('.cc-stage').getBoundingClientRect(); return e.getBoundingClientRect().right > b.right + 1 }), SAMPLES)).toEqual([])
    await ctx.close()
  })
}

test('text at 200%: what left the toolbar is in the More menu, and works', async ({ browser }) => {
  const { ctx, page } = await open(browser, 320, 568, { big: true })
  await page.getByRole('button', { name: 'Swap text and background' }).click()
  await expect(page.locator('#cc-pick-text')).toContainText('#FFFFFF')
  const more = page.getByRole('button', { name: 'More', exact: true })
  await more.click()
  for (const name of ['Preview', 'Copy link', 'Undo', 'Redo']) await expect(page.getByRole('menuitem', { name, exact: true })).toBeAttached()
  await expect(page.getByRole('menuitem', { name: 'Redo', exact: true })).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('menuitem', { name: 'Undo', exact: true }).click()
  await expect(page.locator('#cc-pick-text')).toContainText('#6B7280')
  await ctx.close()
})

for (const [width, height] of [[320, 568], [390, 664]]) {
  test(`text at 200%, ${width}x${height}: Details, the colour panel and the picker keep their words and their way out`, async ({ browser }) => {
    const { ctx, page } = await open(browser, width, height, { big: true })
    await page.locator('#cc-details').click()
    const parts = await page.evaluate(() => [...document.querySelector('.cc-details-panel').children].map((e) => e.getBoundingClientRect()).map((r) => [r.top, r.bottom]))
    parts.slice(1).forEach(([top], i) => expect(top, `part ${i + 1} starts under part ${i}`).toBeGreaterThanOrEqual(parts[i][1] - 1))
    await page.getByRole('button', { name: 'Done' }).click()
    await page.locator('#cc-pick-background').click()
    expect(await loose(page, '.tf-panel')).toEqual([])
    expect((await page.locator('.cc-stage').boundingBox()).height).toBeGreaterThanOrEqual(120)
    await page.locator('.cc-picker').click()
    const x = page.locator('.cc-pop .cpk-close--x')
    await expect(x).toBeInViewport({ ratio: 1 })
    await x.click()
    await expect(page.locator('.cc-pop')).toHaveCount(0)
    await ctx.close()
  })
}

// A saved palette adds a row to the More menu and names to the suggested colours.
const PALETTE = JSON.stringify({ palette: { base: '#1E3A8A', harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors: ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220'] } })
for (const [width, height] of [[390, 664], [768, 1024], [1024, 1366], [1180, 820]]) {
  test(`text at 200%, ${width}x${height}, with a saved palette: menu, suggestions, picker, Preview and message keep their words`, async ({ browser }) => {
    const { ctx, page } = await open(browser, width, height, { big: true, palette: PALETTE, url: '/create/contrast?fg=1E3A8A&bg=0B1220' })
    const cut = (list) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1)).map((e) => e.textContent), list)
    await expect.poll(() => barRows(page)).toBe(1)
    await page.getByRole('button', { name: 'More', exact: true }).click()
    await expect(page.getByRole('menuitemcheckbox', { name: 'Use palette colours in Preview' })).toBeVisible()
    expect(await cut('.v3m .v3m-l')).toEqual([])
    await page.keyboard.press('Escape')
    if (width < 768) await page.locator('#cc-details').click()
    await expect(page.locator('.cc-fix').first()).toBeVisible()
    expect(await cut('.cc-fix-desc, .cc-fix-desc *')).toEqual([])
    if (width < 768) { await page.getByRole('button', { name: 'Done' }).click(); await page.locator('#cc-pick-text').click() }
    await page.locator('.cc-picker').click()
    await expect(page.locator('.cc-pop .cpk-close--x')).toBeInViewport({ ratio: 1 })
    expect(await cut('.cc-pop .cpk-format .menu-select-text')).toEqual([])
    await page.locator('.cc-pop .cpk-close--x').click()
    if (width < 768) await page.getByRole('button', { name: 'Done' }).click()
    await page.getByRole('button', { name: 'Copy codes' }).click()
    await expect(page.locator('.toast.show')).toBeInViewport({ ratio: 1 })
    if (width < 768) {
      await page.getByRole('button', { name: 'More', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Preview', exact: true }).click()
    } else await page.getByRole('button', { name: 'Preview', exact: true }).click()
    const preview = page.getByRole('dialog', { name: 'Contrast preview' })
    await expect(preview).toBeVisible()
    for (const name of ['Light', 'Dark']) await expect(preview.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 })
    await preview.getByRole('button', { name: 'Dark', exact: true }).click()
    await expect(preview).toHaveAttribute('data-theme', 'dark')
    await preview.getByRole('button', { name: /^Close/ }).click()
    await expect(preview).toHaveCount(0)
    await ctx.close()
  })
}

for (const [letters, wider] of LETTERS) for (const [width, height, controls] of [
  [640, 360, ['.cc-details', '#cc-pick-text', '#cc-pick-background', '.cc-copy-codes']],
  [667, 375, ['.cc-details', '#cc-pick-text', '#cc-pick-background', '.cc-copy-codes']],
  [844, 390, ['.cc-verdict-t', '.cc-copy-codes']],
]) {
  test(`a phone on its side, ${width}x${height}${letters}: every sample and the result are on the first screen`, async ({ browser }) => {
    const { ctx, page } = await open(browser, width, height, { wider })
    await expect.poll(() => inView(page, [...SAMPLES, ...controls])).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    await ctx.close()
  })
}

test('a phone on its side: the Copied message leaves the samples and the results uncovered', async ({ browser }) => {
  for (const [width, height] of [[667, 375], [844, 390]]) {
    const { ctx, page } = await open(browser, width, height)
    await page.getByRole('button', { name: 'Copy codes' }).click()
    const said = page.locator('.toast.show')
    await expect(said).toBeInViewport({ ratio: 1 })
    await expect.poll(async () => { const b = await said.boundingBox(); return b.y + b.height - (await page.locator('.cc-stage').boundingBox()).y }).toBeLessThanOrEqual(0)
    await ctx.close()
  }
})

test('a phone on its side: the sample stays in view while a colour is changed', async ({ browser }) => {
  const small = await open(browser, 667, 375)
  await small.page.locator('#cc-pick-text').click()
  await expect.poll(() => inView(small.page, ['.cc-ratio-num', '.tf-panel .tf-slide:last-of-type', '.tf-done'])).toEqual([])
  await small.ctx.close()
  const { ctx, page } = await open(browser, 844, 390)
  const light = page.getByRole('slider', { name: 'Text lightness' })
  await light.scrollIntoViewIfNeeded()
  await expect.poll(() => inView(page, ['.cc-ratio-num', '.cc-sample-large'])).toEqual([])
  const before = await page.locator('.cc-ratio-num').textContent()
  await light.focus()
  for (let i = 0; i < 10; i += 1) await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.cc-ratio-num')).not.toHaveText(before)
  await ctx.close()
})

for (const width of [1024, 1440]) {
  test(`at ${width} the open More menu leaves the results uncovered`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await go(page, URL_)
    await page.getByRole('button', { name: 'More', exact: true }).click()
    const menu = await page.getByRole('menu').boundingBox()
    for (const part of ['.cc-verdict', '.cc-tests']) {
      const box = await page.locator(part).boundingBox()
      expect(menu.x + menu.width, part).toBeLessThanOrEqual(box.x)
    }
  })
}

test('Preview at 320 still says its size when every part fails', async ({ browser }) => {
  const { ctx, page } = await open(browser, 320, 568, { url: '/create/contrast?fg=D9DBDF&bg=FFFFFF' })
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Preview', exact: true }).click()
  const label = page.locator('.ctd .ps-info [data-scale-label]')
  await expect(label).toHaveText(/%|Actual size/)
  expect((await label.boundingBox()).width).toBeGreaterThan(40)
  await ctx.close()
})
