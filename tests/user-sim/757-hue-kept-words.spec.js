// Semantic Colour says up front that a typed code gives only its hue, and the sample shop keeps showing the message
// that uses the colour being changed.
import { test, expect } from './base.js'
import { go } from './helpers.js'

for (const [width, height] of [[390, 664], [320, 568], [768, 1024], [1440, 900], [844, 390]]) {
  test(`${width}: before typing, the editor says only the hue is kept; after, which colour it used`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await go(page, '/create/semantic-color')
    await page.locator('#sc-edit-error').first().click()
    const note = page.locator('.sc-editor-note')
    await expect(note).toHaveText('Only the hue is kept. We set the shade.')
    await expect(note).toBeInViewport({ ratio: 1 })
    const code = page.locator('#sc-code-error')
    await expect(code).toHaveAccessibleDescription('Only the hue is kept. We set the shade.')
    await code.fill('#991B1B')
    await expect(note).toHaveText(/^Only the hue is kept\. We used #[0-9A-F]{6}\.$/i)
    await expect(note).toBeInViewport({ ratio: 1 })
  })
}

const MESSAGE = { Error: '.sc-order-error', Warning: '.sc-stock', Success: '.sc-shipment', Information: '.sc-deliveries' }
// How much of the message, or of the view where the message is the larger, is on show.
const shown = (page, place) => page.locator('.sc-orders').evaluate((view, at) => {
  const v = view.getBoundingClientRect()
  const m = view.querySelector(at).getBoundingClientRect()
  const wide = Math.max(0, Math.min(v.right, m.right) - Math.max(v.left, m.left)) / Math.min(m.width, v.width)
  const tall = Math.max(0, Math.min(v.bottom, m.bottom) - Math.max(v.top, m.top)) / Math.min(m.height, v.height)
  return wide * tall
}, place)

for (const [width, height] of [[768, 1024], [780, 360], [820, 1180], [844, 390]]) {
  test(`${width}: no note runs past two lines, and a shortened one is still read out in full`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const role of ['error', 'warning', 'success', 'info']) {
      await go(page, '/create/semantic-color')
      await page.locator(`#sc-edit-${role}`).first().click()
      const code = page.locator(`#sc-code-${role}`)
      for (const [typed, full] of [['', /^Only the hue is kept\. We set/], ['#991B1B', /^Only the hue is kept\. We used/], ['#808080', /^This colour is too close to grey\. Showing/], ['hello there', /^Not a colour\. Try #\w{6}, rgb\(\) or a name\.$/]]) {
        if (typed) await code.fill(typed)
        await expect(code).toHaveAccessibleDescription(full)
        const lines = await page.locator('.sc-editor-note').evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))
        expect(lines, `${role}, ${typed || 'opened'}`).toBeLessThan(2.5)
      }
    }
  })
}

const enlarge = async (page, width, height) => {
  await page.evaluate(() => document.documentElement.style.setProperty('-webkit-text-size-adjust', '200%'))
  await page.setViewportSize({ width: width - 1, height })
  await page.setViewportSize({ width, height })
  await expect(page.locator('html[data-large-text]')).toHaveCount(1)
}

test.describe('a phone held upright', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  for (const [width, height, large] of [[320, 568], [320, 568, true], [360, 640, true], [390, 664, true]]) {
    test(`${width}${large ? ', text at 200%' : ''}: a refused code never makes the editor taller, so it covers no more of the preview`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      // Our own font may be late or missing, and what stands in for it is drawn wider.
      await page.addInitScript(() => addEventListener('DOMContentLoaded', () => { const css = document.createElement('style'); css.textContent = '.sc-editor-note { font-family: Verdana, "DejaVu Sans", sans-serif !important }'; document.head.append(css) }))
      for (const role of ['error', 'warning', 'success', 'info']) {
        await go(page, '/create/semantic-color')
        if (large) await enlarge(page, width, height)
        await page.locator(`#sc-edit-${role}`).first().click()
        const tall = () => page.locator('.sc-phone-editor').evaluate((el) => Math.round(el.getBoundingClientRect().height))
        await expect(page.locator('.sc-editor-note')).toBeVisible()
        const open = await tall()
        for (const typed of ['#991B1B', '#808080', 'hello there']) {
          await page.locator(`#sc-code-${role}`).fill(typed)
          await expect(page.locator('.sc-editor-note')).not.toHaveText('Only the hue is kept. We set the shade.')
          expect(await tall(), `${role}, ${typed}`).toBeLessThanOrEqual(open)
        }
      }
    })
  }
})

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })

  for (const reducedMotion of ['no-preference', 'reduce']) for (const large of [false, true]) {
    test(`motion ${reducedMotion}${large ? ', text at 200%' : ''}: the shop shows the message for whichever colour is opened`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      for (const [name, place] of Object.entries(MESSAGE)) {
        await go(page, '/create/semantic-color')
        if (large) await enlarge(page, 844, 390)
        await page.locator('.sc-colour', { hasText: name }).locator('button').first().click()
        await expect(page.locator('.sc-colour[data-selected]')).toContainText(name)
        await expect.poll(() => shown(page, place), name).toBeGreaterThan(0.9)
        // Its title wears the colour, so that is the part that must never be cut off.
        await expect.poll(() => shown(page, `${place} .sc-message-copy b`), `${name}, title`).toBeGreaterThan(0.95)
      }
    })
  }

  for (const reducedMotion of ['no-preference', 'reduce']) {
    test(`motion ${reducedMotion}: the message stays in view when the height changes while a colour is open`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      for (const [name, place] of Object.entries(MESSAGE)) {
        await page.setViewportSize({ width: 844, height: 390 })
        await go(page, '/create/semantic-color')
        await page.locator('.sc-colour', { hasText: name }).locator('button').first().click()
        await expect.poll(() => shown(page, place), name).toBeGreaterThan(0.9)
        for (const height of [380, 412, 370]) {
          const was = await page.locator('.sc-orders').evaluate((el) => el.clientHeight)
          await page.setViewportSize({ width: 844, height })
          await expect.poll(() => page.locator('.sc-orders').evaluate((el) => el.clientHeight)).not.toBe(was)
          // The view is placed again a frame after its size changes.
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
          await expect.poll(() => shown(page, place), `${name} at ${height}`).toBeGreaterThan(0.9)
        }
      }
    })
  }

  for (const reducedMotion of ['no-preference', 'reduce']) for (const [width, height, large] of [[844, 390], [780, 360], [768, 390], [915, 412], [844, 390, true]]) {
    test(`${width}, motion ${reducedMotion}${large ? ', text at 200%' : ''}: the message is still in view after the phone is turned upright and back`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      for (const [name, place] of Object.entries(MESSAGE)) {
        await page.setViewportSize({ width, height })
        await go(page, '/create/semantic-color')
        if (large) await enlarge(page, width, height)
        await page.locator('.sc-colour', { hasText: name }).locator('button').first().click()
        await expect.poll(() => shown(page, place), name).toBeGreaterThan(0.9)
        await page.setViewportSize({ width: height, height: width })
        await expect(page.locator('.sc-orders')).toHaveCount(0)
        // As long as a person takes: turned straight back, the shop is still measured in time.
        await page.waitForTimeout(700)
        await page.setViewportSize({ width, height })
        await expect(page.locator('.sc-orders')).toHaveCount(1)
        // The shop is drawn afresh and its table finishes a few frames later, which is when the message could move away.
        await page.evaluate(() => new Promise((done) => { let n = 20; const next = () => (n-- ? requestAnimationFrame(next) : done()); next() }))
        await expect.poll(() => shown(page, place), `${name}, turned back`).toBeGreaterThan(0.9)
        // So is its colour in the list, with the way back to all four at a finger's size.
        const row = page.locator('.sc-colour[data-selected]')
        await expect(row).toContainText(name)
        await expect.poll(() => row.evaluate((el) => {
          const list = el.closest('.sc-colours').getBoundingClientRect()
          return Math.max(...[el, el.querySelector('.sc-all-four')].map((x) => { const b = x.getBoundingClientRect(); return Math.max(list.top - b.top, b.bottom - list.bottom) }))
        }), `${name}, its colour cut off by`).toBeLessThanOrEqual(1)
        const back = await row.locator('.sc-all-four').boundingBox()
        expect(Math.min(back.width, back.height)).toBeGreaterThanOrEqual(44)
      }
    })
  }
  test('780, text at 200%, on the shortest view: the title of the open message is whole', async ({ page }) => {
    await page.setViewportSize({ width: 780, height: 360 })
    for (const [name, place] of Object.entries(MESSAGE)) {
      await go(page, '/create/semantic-color')
      await enlarge(page, 780, 340)
      await page.locator('.sc-colour', { hasText: name }).locator('button').first().click()
      await expect.poll(() => shown(page, `${place} .sc-message-copy b`), name).toBeGreaterThan(0.95)
    }
  })

  for (const [width, height, large] of [[844, 390], [780, 360], [768, 390], [915, 412], [844, 390, true]]) {
    test(`${width}${large ? ', text at 200%' : ''}: every message in the shop holds all of its words`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await go(page, '/create/semantic-color')
      if (large) await enlarge(page, width, height)
      for (const [name, place] of Object.entries(MESSAGE)) {
        await expect.poll(() => page.locator(`.sc-orders ${place}`).evaluate((box) => {
          const end = box.getBoundingClientRect().bottom
          return Math.max(...[...box.querySelectorAll('*')].map((el) => el.getBoundingClientRect().bottom - end))
        }), name).toBeLessThanOrEqual(0.5)
      }
    })
  }
})
