// On a phone, the Save or share sheet with more rows than room ends part way through a line of
// words, so nobody takes what shows for the whole list. It used to end between two rows at some sizes, and a
// row on two lines, or a name with small words under it, cut between them looks finished too.
//
// MUTATION: take the sheetEdge effect out of SavePanel.jsx, or the fade out of SaveShare.css, and the size
// tests fail.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const LARGE = () => document.addEventListener('DOMContentLoaded', () => {
  const style = document.createElement('style')
  style.textContent = 'html{-webkit-text-size-adjust:200%!important;text-size-adjust:200%!important}'
  document.head.append(style)
})
const AT = '2026-01-01T00:00:00.000Z'
const NAMES = ['Spring website', 'Harbour Coffee', 'Fernhill Studio', 'Corner bakery', 'Night market', 'Surf club', 'Book fair', 'Garden shop', 'Choir tour']
const projects = NAMES.map((name, i) => ({ id: `p${i}`, name, createdAt: AT, updatedAt: AT, design: structuredClone(DEFAULT_DESIGN) }))

const measure = (sheet) => sheet.evaluate((el) => {
  el.scrollTop = 0
  const edge = el.getBoundingClientRect().bottom
  const all = [...el.querySelectorAll('.sav-mi, .sav-pj, .sav-sizes')]
  const lines = [...el.querySelectorAll('.sav-label, .sav-mi small, .sav-pjname b, .sav-pjname small, .sav-sizes label')].flatMap((label) => {
    const range = document.createRange()
    range.selectNodeContents(label)
    return [...range.getClientRects()].map((r) => (edge - r.top) / r.height)
  })
  const flag = el.dataset.more
  const top = el.getBoundingClientRect().top
  el.scrollTop = el.scrollHeight
  const last = all.at(-1).getBoundingClientRect()
  const whole = last.bottom <= edge + 1 && last.top >= top
  el.scrollTop = 0
  return { rows: all.length, hidden: lines.some((s) => s < 0.98), partWay: lines.some((s) => s >= 0.25 && s < 0.7), flag, top, whole }
})

// The sheet's bottom edge, drawn with its fade and without: what is under it must look different.
async function fadeShows(page, sheet) {
  const box = await sheet.boundingBox()
  const clip = { x: Math.ceil(box.x), y: Math.floor(box.y + box.height) - 14, width: Math.floor(box.width) - 1, height: 14 }
  const shot = () => page.screenshot({ clip, animations: 'disabled' })
  const first = await shot()
  const off = await page.addStyleTag({ content: '.sav::after{background:none!important}' })
  const plain = await shot()
  await off.evaluate((el) => el.remove())
  expect((await shot()).equals(first), 'the sheet stands still while it is compared').toBe(true)
  return !first.equals(plain)
}

// Every height a phone's bars leave, on one open sheet.
async function everyHeight(page, width) {
  const sheet = page.locator('.sav')
  let cut = 0
  for (let height = 480; height <= 700; height += 10) {
    const at = `at ${width}x${height}`
    await page.setViewportSize({ width, height })
    // The sheet and its fade follow the new height a frame later.
    await expect.poll(async () => { const m = await measure(sheet); return m.top >= 55 && (!m.hidden || (m.partWay && m.flag === 'true')) }, `more rows below, and the edge does not show it ${at}`).toBe(true)
    const now = await measure(sheet)
    expect(now.rows, 'the rows were found').toBeGreaterThan(1)
    if (now.hidden) {
      expect(now.flag, `the edge fades ${at}`).toBe('true')
      if (!cut) expect(await fadeShows(page, sheet), `the fade falls on a row ${at}`).toBe(true)
      cut++
    }
    expect(now.whole, `the last row can be read whole ${at}`).toBe(true)
    expect(now.top, `the sheet stays under the header ${at}`).toBeGreaterThanOrEqual(55)
  }
  return cut
}

for (const width of [320, 360, 390, 430]) {
  for (const large of [false, true]) {
    test.describe(`${width} wide${large ? ', 200% text' : ''}`, () => {
      test.use({ viewport: { width, height: 664 }, hasTouch: true, isMobile: true })
      test.beforeEach(async ({ page }) => { if (large) await page.addInitScript(LARGE) })

      for (const tool of ['palette', 'gradient']) {
        test(`${tool}: the first step`, async ({ page }) => {
          watch(page, `someone saving a ${tool} on a phone`)
          await go(page, `/create/${tool}`)
          await page.getByRole('button', { name: 'Save or share', exact: true }).filter({ visible: true }).first().tap()
          await expect(page.locator('.sav')).toBeVisible()
          const cut = await everyHeight(page, width)
          if (large) expect(cut, 'some of these sizes hold more than fits').toBeGreaterThan(0)
        })
      }

      // A short list too: there the small words under the last name are what gets lost.
      for (const count of [2, 3, 4, NAMES.length]) {
        test(`a list of ${count} projects`, async ({ page }) => {
          watch(page, `someone with ${count} projects saving on a phone`)
          await signIn(page, { plan: 'pro', projects: projects.slice(0, count) })
          await go(page, '/create/palette')
          await page.getByRole('button', { name: 'Save or share', exact: true }).filter({ visible: true }).first().tap()
          await page.locator('.sav').getByRole('button', { name: 'Save to a project' }).tap()
          await expect(page.locator('.sav .sav-pj')).toHaveCount(count)
          const cut = await everyHeight(page, width)
          if (count === NAMES.length) expect(cut, 'nine projects never fit').toBeGreaterThan(0)
        })
      }
    })
  }
}

test.describe('the edge follows the rows', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })
  test('scrolling stays where it was when the screen changes height', async ({ page }) => {
    watch(page, 'someone scrolling the sheet as the browser bar hides')
    await page.addInitScript(LARGE)
    await go(page, '/create/palette')
    await page.getByRole('button', { name: 'Save or share', exact: true }).filter({ visible: true }).first().tap()
    const sheet = page.locator('.sav')
    await expect(sheet).toBeVisible()
    await sheet.evaluate((el) => { el.scrollTop = 60 })
    await page.setViewportSize({ width: 320, height: 560 })
    await expect.poll(() => sheet.evaluate((el) => el.scrollTop)).toBe(60)
  })
})
