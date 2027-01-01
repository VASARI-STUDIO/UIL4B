// THE PROJECT PAGE'S UPGRADE LINE: ONE LINK TO /plans, THE PRICE UNDER IT, IN ONE PLACE.
//
// For a free account the page ends with a sentence and a "See what Pro adds" link to /plans.
// The price has its own line under the sentence. The link carries no price, so it reads the same while the price service has not
// answered, when it has nothing live and when it has a live price, and it keeps one
// place in every state: at the end of its sentence.
// A Pro account sees neither.
// Until the account's plan is known the page says nothing about plans: no link and no
// count of free projects. When a free plan arrives, both appear and nothing on the page moves.
//
// ── MUTATION ────────────────────────────────────────────────────────────────
// Pointing the link at a price label in ProjectDetail.jsx (the old
// "Upgrade for A$4.92/mo") fails the text assertion in the priced step.
// Reading `loading` instead of `planKnown` for the link or for the count fails the held-plan
// tests, and a fixed height for .pjv-planroom fails the wider-letters and 200% ones.
// `loading` is already false while a signed-in account's plan is on its way.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { withAvailability } from './price-payload.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const LIVE_AUD = {
  source: { monthly: 'live', yearly: 'live' },
  monthly: { usd: 4.99, aud: 6.99 },
  yearly: { usd: 48, aud: 59 },
}

const answer = (body) => (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(body)) })

function savedProject() {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  const now = new Date().toISOString()
  return { id: 'upgrade-link', name: 'Harbour', design, createdAt: now, updatedAt: now }
}

test.use({ locale: 'en-AU' })

for (const { width, height } of [{ width: 390, height: 844 }, { width: 768, height: 900 }, { width: 1440, height: 900 }]) {
  test(`the upgrade link goes to /plans and keeps its place with and without a live price at ${width}`, async ({ page }) => {
    watch(page, 'a free designer reading the foot of a project page')
    await page.setViewportSize({ width, height })
    await signIn(page, { plan: 'free', projects: [savedProject()] })

    const link = page.locator('.pjv-plan a')
    const place = async () => {
      const [line, anchor] = [await page.locator('.pjv-plan').boundingBox(), await link.boundingBox()]
      return [Math.round(anchor.x - line.x), Math.round(anchor.y - line.y)]
    }

    await page.route('**/api/get-prices*', answer({ ...LIVE_AUD, source: { monthly: 'fallback', yearly: 'fallback' } }))
    await go(page, '/projects/upgrade-link')
    await expect(link).toHaveText('See what Pro adds')
    await expect(link).toHaveAttribute('href', '/plans')
    const noPrice = await place()

    await page.unroute('**/api/get-prices*')
    await page.route('**/api/get-prices*', answer(LIVE_AUD))
    await page.reload()
    await expect(link).toHaveText('See what Pro adds')
    expect(await place()).toEqual(noPrice)
  })
}

test('the price line doubles with the sentence above it when the browser text size is doubled', async ({ page }) => {
  watch(page, 'a designer who sets larger text in the browser')
  await page.setViewportSize({ width: 390, height: 664 })
  await page.route('**/api/get-prices*', answer(LIVE_AUD))
  await signIn(page, { plan: 'free', projects: [savedProject()] })
  await go(page, '/projects/upgrade-link')
  const price = page.locator('.pjv-price .pro-price').filter({ hasText: 'a month' })
  await expect(price).toBeVisible()
  const size = () => price.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  const before = await size()
  await page.addStyleTag({ content: 'html{font-size:200%!important}' })
  expect(await size()).toBeCloseTo(before * 2, 1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'the page scrolled sideways').toBeLessThanOrEqual(0)
})

// The line and the count wrap to more rows in a wider font or at a larger text size, and their room has to grow with them.
const WIDE = { name: 'wider letters', css: '.pj :is(.pjv-planroom,.pj-sec){letter-spacing:.08em}' }
const DOUBLE = { name: 'text at 200%', css: '.pj :is(.pjv-planroom>p,.pj-sec span){font-size:28px;line-height:40px}.pj .pj-sec h2{font-size:36px;line-height:48px}.pj .pjv-price .pro-price{font-size:26px;line-height:39px}' }

for (const plan of ['pro', 'free']) {
  for (const { width, height, text } of [{ width: 320, height: 600 }, { width: 320, height: 600, text: WIDE }, { width: 390, height: 844 }, { width: 390, height: 844, text: DOUBLE }, { width: 1440, height: 900 }]) {
    test(`the page says nothing about plans until a ${plan} account's plan is known at ${width}${text ? `, ${text.name}` : ''}`, async ({ page }) => {
      watch(page, `a ${plan} designer opening a project before the plan has answered`)
      await page.setViewportSize({ width, height })
      const projects = [savedProject(), { ...savedProject(), id: 'second', name: 'Tenner' }]
      await page.route('**/api/get-prices*', answer(LIVE_AUD))
      await signIn(page, { plan, projects, slowReads: [{ path: `users/test-uid-${plan}`, hold: true }] })
      await go(page, '/projects/upgrade-link')

      if (text) await page.addStyleTag({ content: text.css })

      const heading = page.getByRole('heading', { name: 'Other projects' })
      const line = page.locator('.pjv-plan')
      const count = page.getByText(/free projects used/)
      await expect(heading).toBeVisible()
      const price = page.locator('.pjv-price b').filter({ hasText: 'a month' })
      await expect(line).toHaveCount(0)
      await expect(count).toHaveCount(0)
      await expect(price).toHaveCount(0)

      // Where the parts already on the page sit, read again once the plan has arrived.
      await page.evaluate(() => document.fonts.ready)
      const places = () => page.evaluate(() => [...document.querySelectorAll('.pj h1, .pj h2, .pj .ws-covers > li, footer')]
        .map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top + window.scrollY)] }))
      await expect(page.locator('footer')).toHaveCount(1)
      const before = await places()
      expect(before.length).toBeGreaterThan(2)
      await page.evaluate(() => window.__UIL4B_TEST_HOLD__.release())

      if (plan === 'free') {
        await expect(line.locator('a')).toHaveText('See what Pro adds')
        await expect(count).toHaveText('2 of 3 free projects used')
        await expect(price).toBeVisible()
      } else {
        // The mark on the account button is what shows the Pro plan has arrived.
        await expect(page.locator('.pnav-avatar-btn')).toHaveClass(/is-pro/)
        await expect(line).toHaveCount(0)
        await expect(count).toHaveCount(0)
        await expect(price).toHaveCount(0)
      }
      expect(await places()).toEqual(before)
    })
  }
}
