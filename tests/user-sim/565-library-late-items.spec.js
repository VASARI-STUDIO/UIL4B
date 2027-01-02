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
        // The first cards are there before the account is read. The full list then takes the loading line's place, which is not what is measured here.
        await expect(page.getByText(/^Loading the (palette|gradient) library/)).toHaveCount(0)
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
      // Gradients also reads the account's own list, so one line names both.
      const line = page.getByRole('alert').filter({ hasText: `Community ${library}` })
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
      await expect(page.locator('.vpt[data-id^="c-"] .vpt-open').first()).toBeFocused()
    })
  }

  test('gradients: two failed reads are one line with one button, and failing again shows it tried', async ({ page }) => {
    await signIn(page, { plan: 'free', docs: DOCS })
    await page.route(QUEUE_CHUNK, (route) => route.abort())
    await go(page, '/discover/gradients')
    const line = page.getByRole('alert').filter({ hasText: 'Community gradients and your submissions didn’t load.' })
    await expect(line).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(1)
    await line.evaluate((el) => {
      window.__said = 0
      new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => { if (n.textContent.includes('didn’t load')) window.__said += 1 })))
        .observe(el, { childList: true, subtree: true })
    })
    await line.getByRole('button').click()
    await expect(line.getByRole('button', { name: 'Trying…' })).toBeFocused()
    await expect(line.getByRole('button', { name: 'Try again' })).toBeFocused()
    expect(await page.evaluate(() => window.__said)).toBeGreaterThan(0)
  })

  test('profile says it once', async ({ page }) => {
    await signIn(page, { plan: 'free', docs: DOCS })
    await page.route(QUEUE_CHUNK, (route) => route.abort())
    await go(page, '/u/me')
    await expect(page.getByText('Your submissions didn’t load.')).toHaveCount(1)
  })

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

for (const size of SIZES) {
  test(`${size.width}: Your submissions in the count line goes to the block, clear of the bar`, async ({ page }) => {
    await page.setViewportSize(size)
    await signIn(page, { plan: 'free', docs: DOCS })
    await go(page, '/discover/gradients')
    await page.locator('.drh-head').getByRole('link', { name: 'Your submissions' }).click()
    const heading = page.getByRole('heading', { name: 'Your submissions' })
    await expect(heading).toBeFocused()
    await expect.poll(() => heading.evaluate((el) => {
      const bar = document.querySelector('.grg-toolbar').getBoundingClientRect()
      const box = el.getBoundingClientRect()
      return box.top >= Math.max(0, bar.bottom) && box.bottom <= innerHeight
    })).toBe(true)
  })
}

test('the link the generator gives lands on the block', async ({ page }) => {
  await signIn(page, { plan: 'free', docs: DOCS })
  await go(page, '/discover/gradients#your-submissions')
  await expect(page.getByRole('heading', { name: 'Your submissions' })).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Your submissions' })).toBeInViewport()
})

test('profile lists a gradient still waiting for review', async ({ page }) => {
  await signIn(page, { plan: 'free', docs: DOCS })
  await go(page, '/u/me')
  const row = page.locator('#your-submissions .cm-sub', { hasText: 'Waiting Gradient' })
  await expect(row).toContainText('Pending review')
  await expect(page.getByText('Nothing waiting for review')).toHaveCount(0)
})

for (const library of ['gradients', 'palettes']) {
  test(`${library}: unliking on the card in Liked moves focus to a neighbour's heart, then the filter`, async ({ page }) => {
    await signIn(page, { plan: 'free' })
    await go(page, `/discover/${library}`)
    const hearts = page.locator('.vpt .vpt-like')
    await hearts.nth(0).click()
    await hearts.nth(1).click()
    await expect(page.locator('.vpt .vpt-like.is-liked')).toHaveCount(2)
    if (library === 'gradients') {
      await page.locator('.lbry-toolbar .lbry-filtertrig', { hasText: /Mood/i }).first().click()
      await page.locator('.lbry-filtermenu .lbry-filter', { hasText: 'Liked' }).click()
    } else {
      await page.locator('.lbry-toolbar .lbry-filter', { hasText: 'Liked' }).first().click()
    }
    await expect(page.locator('.vpt')).toHaveCount(2)
    await hearts.nth(1).press('Enter')
    await expect(page.locator('.vpt')).toHaveCount(1)
    await expect(hearts.nth(0)).toBeFocused()
    await hearts.nth(0).press('Enter')
    await expect(page.locator('.vpt')).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => !!document.activeElement.closest('.lbry-toolbar'))).toBe(true)
  })

  test(`${library}: community items wait for a Pro library, so no card changes place`, async ({ page }) => {
    await signIn(page, { plan: 'pro', docs: DOCS })
    let release
    const held = new Promise((resolve) => { release = resolve })
    await page.route(/\/api\/ai\?library=/, async (route) => { await held; await route.fallback() })
    await go(page, `/discover/${library}`)
    await page.locator('.vpt-open').first().waitFor()
    await page.waitForTimeout(1500)
    await expect(page.locator('.vpt[data-id^="c-"]')).toHaveCount(0)
    const before = await page.locator('.vpt').evaluateAll((els) => els.map((el) => el.dataset.id))
    release()
    await expect(page.locator('.vpt[data-id^="c-"]')).toHaveCount(1)
    const after = await page.locator('.vpt').evaluateAll((els) => els.map((el) => el.dataset.id))
    expect(after.slice(0, before.length)).toEqual(before)
    expect(after.at(-1)).toMatch(/^c-/)
  })
}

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
  // Every code in the link, in its order, each one on show on its own colour.
  const codes = page.locator('.pal-col .pal-hex')
  await expect(codes).toHaveText(['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51'])
  for (const code of await codes.all()) await expect(code).toBeVisible()
})

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  for (const [tab, sel] of [['Poster', '.pps.lt'], ['Social post', '.bt-track p, .bt-track h2, .bt-track li']]) {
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
          const sheets = document.querySelectorAll(selector)
          if (sheets.length && document.fonts.status === 'loading') {
            window.__frames += 1
            if ([...sheets].flatMap((sheet) => [sheet, ...sheet.querySelectorAll('*')]).some((el) => getComputedStyle(el).visibility === 'visible')) window.__early += 1
          }
          requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      }, sel)
      await dialog.getByRole('tab', { name: new RegExp(`^${tab}`) }).click()
      await expect(dialog.locator(sel).first()).toBeVisible()
      expect(await page.evaluate(() => window.__frames)).toBeGreaterThan(0)
      expect(await page.evaluate(() => window.__early)).toBe(0)
    })
  }
})

test('gradients: picking Liked puts focus back at once, so a later focus is not taken away', async ({ page }) => {
  await signIn(page, { plan: 'free' })
  await go(page, '/discover/gradients')
  await page.locator('.vpt .vpt-like').nth(0).click()
  await page.locator('.lbry-toolbar .lbry-filtertrig', { hasText: /Mood/i }).first().click()
  // Make every frame late, so a focus queued for "next frame" lands after ours.
  await page.evaluate(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => setTimeout(() => raf(cb), 200)
  })
  await page.locator('.lbry-filtermenu .lbry-filter', { hasText: 'Liked' }).click()
  const heart = page.locator('.vpt .vpt-like').first()
  await heart.focus()
  await page.waitForTimeout(500)
  await expect(heart).toBeFocused()
})

test('gradients: Try again moves focus to the community card when the redraw is slower than two frames', async ({ page, context }) => {
  // React schedules its render on a MessageChannel; hold those messages back while __slow is set.
  await context.addInitScript(() => {
    const Real = window.MessageChannel
    window.MessageChannel = function () {
      const channel = new Real()
      const post = channel.port2.postMessage.bind(channel.port2)
      channel.port2.postMessage = (m) => (window.__slow ? setTimeout(() => post(m), 200) : post(m))
      return channel
    }
  })
  await signIn(page, { plan: 'free', docs: DOCS })
  await page.route(QUEUE_CHUNK, (route) => route.abort())
  await go(page, '/discover/gradients')
  const line = page.getByRole('alert').filter({ hasText: 'Community gradients' })
  await expect(line).toBeVisible()
  await page.unroute(QUEUE_CHUNK)
  await page.evaluate(() => { window.__slow = true })
  await line.getByRole('button', { name: 'Try again' }).click()
  await expect(line).toHaveCount(0)
  await expect(page.locator('.vpt[data-id^="c-"] .vpt-open').first()).toBeFocused()
})
