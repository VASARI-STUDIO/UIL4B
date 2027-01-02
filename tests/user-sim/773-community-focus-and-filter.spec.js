// Community: the keyboard keeps its place, and the phone's filter button names what is on.
//
// MUTATIONS: take the focus effect out of ShareDialogs.jsx, the focus call out of `withdraw` in
// CommunityProfile.jsx, or put `label="Kind"` back on the phone Picker in Community.jsx.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const dialog = (page, name) => page.getByRole('dialog', { name })

test.describe('with the keyboard', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('each step of Share your work takes the focus, and Tab goes on inside it', async ({ page }) => {
    watch(page, 'a member sharing a project by keyboard')
    await signIn(page, { plan: 'free', projects: 1 })
    await go(page, '/community')
    await page.locator('.cm-head').getByRole('button', { name: 'Share your work' }).press('Enter')
    await expect(dialog(page, 'Share your work')).toBeFocused()
    await dialog(page, 'Share your work').getByRole('button', { name: 'Next' }).press('Enter')

    const step = dialog(page, 'Share a project')
    await expect(step, 'the next step has the focus').toBeFocused()
    await page.keyboard.press('Tab')
    await expect(step.getByRole('button', { name: 'Close' }), 'Tab goes on from the top of the step').toBeFocused()
    // Typing is never interrupted: the step takes the focus once, when it opens.
    const title = step.getByRole('textbox', { name: 'Title' })
    await expect(title).not.toHaveValue('')
    await title.fill('')
    await title.pressSequentially('Harbour kit')
    await expect(title).toBeFocused()
    await expect(title).toHaveValue('Harbour kit')

    await step.getByRole('button', { name: 'Back' }).press('Enter')
    await expect(dialog(page, 'Share your work'), 'Back does the same').toBeFocused()
    await dialog(page, 'Share your work').getByRole('button', { name: 'Next' }).press('Enter')
    await step.getByRole('button', { name: 'Share for review' }).press('Enter')
    await expect(dialog(page, 'Sent for review'), 'so does the last step').toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.cm-head').getByRole('button', { name: 'Share your work' }), 'closing goes back to the button').toBeFocused()
  })

  test('Withdraw hands the focus to the row beside it, then to the heading, never to the top of the page', async ({ page }) => {
    watch(page, 'a member withdrawing a design by keyboard')
    const doc = (name, createdAt) => ({
      kind: 'design', name, authorUid: 'test-uid-free', authorName: 'Freya Free', status: 'pending', createdAt,
      payload: { author: 'Freya Free', category: 'Dashboard', url: 'https://example.com/harbour', c1: '#3B82F6', c2: '#8B5CF6' },
    })
    await signIn(page, {
      plan: 'free',
      docs: { 'community-submissions/d-1': doc('First Design', '2026-10-21T09:00:00.000Z'), 'community-submissions/d-2': doc('Second Design', '2026-10-20T09:00:00.000Z') },
    })
    await go(page, '/u/me')
    const row = (name) => page.locator('#your-submissions .cm-sub', { hasText: name })
    await row('First Design').getByRole('button', { name: 'Withdraw' }).press('Enter')
    await expect(row('First Design')).toHaveCount(0)
    await expect(row('Second Design')).toBeFocused()
    await expect(row('Second Design')).toBeInViewport()
    await row('Second Design').getByRole('button', { name: 'Withdraw' }).press('Enter')
    await expect(row('Second Design')).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 2, name: 'Your submissions' })).toBeFocused()
  })
})

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true })
  for (const [width, height] of [[390, 664], [320, 568]]) {
    test(`at ${width} wide the filter button names the topic, the kind, or how many are on`, async ({ page }) => {
      watch(page, 'someone filtering Community on a phone')
      await page.setViewportSize({ width, height })
      await go(page, '/community')
      const button = page.locator('.cm-selects .cm-select').first()
      const choose = async (name) => {
        await button.click()
        await page.getByRole('menuitemradio', { name, exact: true }).click()
        await expect(page.getByRole('menuitemradio')).toHaveCount(0)
        // Mutation: give both buttons half the row again at 320.
        expect(await page.locator('.cm-selects .cm-select span').evaluateAll((all) => Math.max(...all.map((el) => el.scrollWidth - el.clientWidth))), `words cut after ${name}, px`).toBeLessThanOrEqual(0)
      }
      await expect(button).toHaveText('Kind: All')
      await choose('Dashboard')
      await expect(button).toHaveText('Topic: Dashboard')
      await choose('Kits')
      await expect(button).toHaveText('Filters: 2')
      await choose('All topics')
      await expect(button).toHaveText('Kind: Kits')
    })
  }
})
