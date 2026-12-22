// The libraries when account data is late or does not arrive, and the small fixes beside it.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { clickPaletteAction } from './palette-helpers.js'

const QUEUE_CHUNK = /\/assets\/communityQueueApi-.*\.js/
const mk = (kind, name, status, payload) => ({ kind, name, status, authorUid: 'test-uid-free', authorName: '@freya_free', payload, createdAt: '2026-10-20T09:00:00.000Z' })
const GRADIENT = { type: 'linear', angle: 135, stops: [{ color: '#1E3A8A', position: 0 }, { color: '#F97316', position: 100 }] }
const DOCS = {
  'community-submissions/g-ok': mk('gradient', 'Harbour Dusk', 'approved', GRADIENT),
  'community-submissions/g-wait': mk('gradient', 'Waiting Gradient', 'pending', GRADIENT),
  'community-submissions/p-ok': mk('palette', 'Tidepool Set', 'approved', { colors: ['#0F766E', '#14B8A6', '#F0FDFA', '#134E4A'] }),
}
const SIZES = [{ width: 390, height: 664 }, { width: 1440, height: 900 }]

for (const size of SIZES) {
  for (const library of ['gradients', 'palettes']) {
    for (const scroll of [0, 500]) {
      test(`late community items move nothing: ${library} ${size.width}, scrolled ${scroll}`, async ({ page, context }) => {
        await page.setViewportSize(size)
        await context.addInitScript(() => {
          window.__shift = 0
          new PerformanceObserver((list) => list.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__shift += e.value }))
            .observe({ type: 'layout-shift', buffered: true })
        })
        await signIn(page, { plan: 'free', docs: DOCS })
        let release
        const held = new Promise((resolve) => { release = resolve })
        await page.route(QUEUE_CHUNK, async (route) => { await held; await route.continue() })
        await go(page, `/discover/${library}`)
        await page.locator('.vpt-open').first().waitFor()
        await page.evaluate(() => document.fonts.ready)
        if (scroll) await page.mouse.wheel(0, scroll)
        await page.waitForTimeout(800)
        const before = await page.evaluate(() => { window.__shift = 0; return scrollY })
        release()
        await expect(page.locator('.vpt', { hasText: library === 'gradients' ? 'Harbour Dusk' : 'Tidepool Set' })).toBeAttached()
        await page.waitForTimeout(800)
        expect(await page.evaluate(() => window.__shift)).toBe(0)
        expect(await page.evaluate(() => scrollY)).toBe(before)
      })
    }
  }
}

test.describe('a list that cannot be read says so', () => {
  test('profile: not "Nothing shared yet", and Try again reads it', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await signIn(page, { plan: 'free', docs: DOCS })
    await page.route(QUEUE_CHUNK, (route) => route.abort())
    await go(page, '/u/me#your-submissions')
    const section = page.locator('#your-submissions')
    await expect(section.getByRole('alert')).toContainText('Your submissions didn’t load.')
    await expect(page.getByText('Nothing shared yet')).toHaveCount(0)
    await page.unroute(QUEUE_CHUNK)
    await section.getByRole('button', { name: 'Try again' }).click()
    await expect(section.getByRole('alert')).toHaveCount(0)
  })

  for (const library of ['gradients', 'palettes']) {
    test(`${library}: the community line, then Try again brings the items`, async ({ page }) => {
      await signIn(page, { plan: 'free', docs: DOCS })
      await page.route(QUEUE_CHUNK, (route) => route.abort())
      await go(page, `/discover/${library}`)
      const line = page.getByRole('alert').filter({ hasText: `Community ${library} didn’t load.` })
      await expect(line).toBeVisible()
      for (const [size, gap] of [[{ width: 390, height: 664 }, 12], [{ width: 768, height: 900 }, 16], [{ width: 1440, height: 900 }, 16]]) {
        await page.setViewportSize(size)
        await expect.poll(() => line.evaluate((el) => {
          const cards = el.parentElement.querySelectorAll('.vpt')
          const above = el.getBoundingClientRect().top - cards[cards.length - 1].getBoundingClientRect().bottom
          const [text, button] = [el.querySelector('p'), el.querySelector('button')].map((node) => node.getBoundingClientRect())
          return [Math.round(above), getComputedStyle(el).marginBottom, button.left > text.right]
        })).toEqual([gap, `${gap}px`, true])
      }
      await page.unroute(QUEUE_CHUNK)
      await line.getByRole('button', { name: 'Try again' }).click()
      await expect(page.locator('.vpt', { hasText: library === 'gradients' ? 'Harbour Dusk' : 'Tidepool Set' })).toBeAttached()
      await expect(line).toHaveCount(0)
    })
  }

  test('signed out, nothing new appears', async ({ page }) => {
    await page.route(QUEUE_CHUNK, (route) => route.abort())
    await go(page, '/discover/gradients')
    await page.locator('.vpt-open').first().waitFor()
    await expect(page.getByText('didn’t load')).toHaveCount(0)
  })
})

test('unliking the open item in Liked, then closing, moves focus to the next card, then the filter', async ({ page }) => {
  await signIn(page, { plan: 'free' })
  await go(page, '/discover/gradients')
  const like = page.locator('.vpt .vpt-like')
  await like.nth(0).click()
  await like.nth(1).click()
  await expect(page.locator('.vpt .vpt-like[aria-pressed="true"], .vpt .vpt-like.is-liked')).toHaveCount(2)
  const names = await page.locator('.vpt .vpt-name').allInnerTexts()
  const collection = page.locator('.lbry-toolbar .lbry-filtertrig', { hasText: /Mood/i }).first()
  await collection.click()
  await page.locator('.lbry-filtermenu .lbry-filter', { hasText: 'Liked' }).click()
  await expect(page.locator('.vpt')).toHaveCount(2)

  const unlikeOpen = async (name) => {
    await page.getByRole('button', { name: `Preview ${name}` }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: `Unlike ${name}` }).click()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  }
  await unlikeOpen(names[0])
  await expect(page.getByRole('button', { name: `Preview ${names[1]}` })).toBeFocused()
  await unlikeOpen(names[1])
  await expect.poll(() => page.evaluate(() => !!document.activeElement.closest('.lbry-toolbar'))).toBe(true)
})

test.describe('palette filters on touch', () => {
  test.use({ hasTouch: true, isMobile: true })

  test('768: Collection, Mood and Create are 44px high', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    await go(page, '/discover/palettes')
    const controls = page.locator('.pgl-page .lbry-toolbar :is(.lbry-filtertrig,.pgl-build-link)')
    await expect(controls).toHaveCount(3)
    for (const box of await controls.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))) {
      expect(box).toBeGreaterThanOrEqual(44)
    }
  })

  test('390: with community palettes the collection row stays one row and Community is in Filters', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await signIn(page, { plan: 'free', docs: DOCS })
    await go(page, '/discover/palettes')
    await expect(page.locator('.vpt', { hasText: 'Tidepool Set' })).toBeAttached()
    const tops = await page.locator('.lbry-toolbar-quick .lbry-filter').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)))
    expect(new Set(tops).size).toBe(1)
    const filters = page.locator('.lbry-filtersbtn')
    await filters.click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByRole('group', { name: 'Show' }).getByRole('button')).toHaveText(['Community'])
    await expect(sheet.getByRole('group', { name: 'Mood' }).getByRole('button', { name: 'All', exact: true })).toBeVisible()
    // The tick is at the row's right end, inside its padding, not where the touch hit area would put it.
    expect(await sheet.getByRole('button', { name: 'All', exact: true }).evaluate((el) => {
      const tick = getComputedStyle(el, '::after')
      return [tick.position, parseFloat(tick.marginLeft) > el.offsetWidth / 2, el.offsetHeight >= 44]
    })).toEqual(['static', true, true])
    await sheet.getByRole('button', { name: 'Community' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
    await expect(filters).toHaveAttribute('data-active', 'true')
    await expect(page.locator('.vpt')).toHaveCount(1)
  })
})

test('a palette link written with dashes opens like one with commas', async ({ page }) => {
  await go(page, '/create/palette?c=264653-2a9d8f-e9c46a-f4a261-e76f51')
  await expect(page.getByText(/#?264653/i).first()).toBeVisible()
  await expect(page.getByText(/#?E76F51/i).first()).toBeVisible()
})

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  for (const [tab, sel] of [['Poster', '.pps.lt'], ['Social post', '.pps.mg']]) {
    test(`a cold ${tab} preview is never drawn before its fonts`, async ({ page }) => {
      await signIn(page, { plan: 'pro' })
      await go(page, '/create/palette')
      await clickPaletteAction(page, 'Preview')
      const dialog = page.getByRole('dialog', { name: 'Palette preview' })
      await expect(dialog.locator('.pps').first()).toBeVisible()
      await page.route(/\.woff2$/, async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue() })
      // Every frame from the sheet's first: is any of its text drawn while a font is still coming?
      await page.evaluate((selector) => {
        window.__early = 0
        window.__frames = 0
        const look = () => {
          const sheet = document.querySelector(selector)
          if (sheet && document.fonts.status === 'loading') {
            window.__frames += 1
            if ([sheet, ...sheet.querySelectorAll('*')].some((el) => getComputedStyle(el).visibility === 'visible')) window.__early += 1
          }
          requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      }, sel)
      await dialog.getByRole('tab', { name: new RegExp(`^${tab}`) }).click()
      await expect(dialog.locator(sel)).toBeVisible()
      expect(await page.evaluate(() => window.__frames)).toBeGreaterThan(0)
      expect(await page.evaluate(() => window.__early)).toBe(0)
    })
  }
})
