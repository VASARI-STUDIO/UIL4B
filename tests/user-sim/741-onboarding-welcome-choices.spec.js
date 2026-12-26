// Onboarding's choices: the try colours, what the last button promises, a save
// that fails and is tried again, very large text on a narrow phone, and where
// focus goes as the browser's Back and Forward move between steps.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { FREE_SAVE_LIMITS } from '../../src/config/plans.js'
import { refuseSaves } from './fixtures/refuse-saves.js'

const PHONE = { width: 390, height: 664 }
const RESUME_KEY = 'vs-resume-after-onboarding'

const title = (page) => page.locator('[data-h1]')
const main = (page) => page.locator('[data-go]')
const field = (page) => page.locator('#onb-hex')
const codes = (page) => page.locator('.ob-col-x')
const swatch = (page, hex) => page.locator(`[data-try="${hex}"]`)

async function open(page, account = {}, stash = null) {
  await signIn(page, { onboarded: false, plan: 'free', ...account })
  await go(page, '/home')
  if (stash) await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [RESUME_KEY, stash])
  await go(page, '/onboarding')
  await expect(title(page)).toBeVisible()
}

async function toLastStep(page) {
  await main(page).click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await main(page).click()
  await expect(title(page)).toHaveText('Name your project')
}

/** The colour is chosen: its swatch alone is checked, and the field and preview carry it. */
async function chosen(page, hex) {
  await expect(swatch(page, hex)).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('[role="radio"][aria-checked="true"]')).toHaveCount(1)
  await expect(field(page)).toHaveValue(hex)
  await expect(codes(page).first()).toHaveText(hex)
  await expect(page.locator('.ob-cap')).toHaveText('Your colours so far')
}

test.describe('try colours on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true })

  test('a tap picks a colour, and the sample button gives way to the sample chip', async ({ page }) => {
    watch(page, 'someone with no brand colour yet')
    await open(page)
    await expect(page.locator('[data-sw=uil4b]')).toHaveText('Use this one')
    await expect(page.getByRole('radio', { name: 'UI L4B sample' })).toHaveCount(0)
    await swatch(page, '#0A7F5E').tap()
    await chosen(page, '#0A7F5E')
    await expect(page.locator('[data-sw=uil4b]')).toHaveCount(1)
    await expect(page.getByRole('radio', { name: 'UI L4B sample' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Use this one' })).toHaveCount(0)
  })

  test('arrows, Home and End move focus through the colours and pick as they go', async ({ page }) => {
    watch(page, 'choosing a colour from a keyboard')
    await open(page)
    await swatch(page, '#0A7F5E').tap()
    await swatch(page, '#0A7F5E').focus()
    for (const [key, hex] of [['ArrowRight', '#0F6FDE'], ['ArrowLeft', '#0A7F5E'], ['ArrowDown', '#0F6FDE'], ['ArrowUp', '#0A7F5E'], ['Home', '#D9472B']]) {
      await page.keyboard.press(key)
      await chosen(page, hex)
      await expect(swatch(page, hex)).toBeFocused()
    }
    // The last radio in the group is the sample.
    await page.keyboard.press('End')
    const sample = page.getByRole('radio', { name: 'UI L4B sample' })
    await expect(sample).toBeFocused()
    await expect(sample).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('.ob-cap')).toHaveText('UI L4B, a sample kit')
    await expect(codes(page).first()).not.toHaveText('#D9472B')
  })
})

for (const { stash, words, lands } of [
  { stash: null, words: 'Save and open in Palette', lands: /\/create\/palette$/ },
  { stash: '/create/type-scale', words: 'Save and open in Type Scale', lands: /\/create\/type-scale$/ },
  { stash: '/checkout?plan=monthly', words: 'Save and go to checkout', lands: /\/checkout\?plan=monthly$/ },
  { stash: '/plans', words: 'Save project', lands: /\/plans$/ },
]) {
  test(`the last button says "${words}" and goes there`, async ({ page }) => {
    watch(page, `a new account saving with ${stash || 'nothing'} waiting`)
    await open(page, {}, stash)
    await toLastStep(page)
    await expect(main(page)).toHaveText(words)
    await main(page).click()
    await expect(page).toHaveURL(lands)
  })
}

test('a save that fails says so, keeps the choices, and works when tried again', async ({ page }) => {
  watch(page, 'saving a first kit while the save is refused')
  await open(page)
  await refuseSaves(page)
  await swatch(page, '#6B3FD4').click()
  await main(page).click()
  await page.locator('[data-pair=p2]').click()
  await main(page).click()
  await page.locator('#onb-name').fill('Harbour kit')
  await main(page).click()
  await expect(page.getByRole('alert')).toHaveText('Your project didn’t save. Check your connection and try again. Your choices are still here.')
  await expect(main(page)).toHaveText('Try again')
  await expect(page).toHaveURL(/\/onboarding$/)
  await expect(page.locator('#onb-name')).toHaveValue('Harbour kit')
  await refuseSaves(page, false)
  await main(page).click()
  await expect(page).toHaveURL(/\/create\/palette$/)
  const saved = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('vs-projects'))).flat().find((p) => p.name === 'Harbour kit'))
  expect(saved?.design.palette.base).toBe('#6B3FD4')
  expect(saved?.design.fonts.heading.family).toBe('Playfair Display')
})

test('a full free account is told so, with a way to Pro and a way out, not to check its connection', async ({ page }) => {
  watch(page, 'naming a project with no room left on the free plan')
  await open(page, { projects: FREE_SAVE_LIMITS.projects })
  await toLastStep(page)
  await main(page).click()
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Your free account is full.')
  await expect(alert).not.toContainText('connection')
  await expect(alert.getByRole('link', { name: 'See Pro' })).toHaveAttribute('href', '/plans')
  await expect(main(page)).toHaveText('Save and open in Palette')
  await expect(page.getByRole('link', { name: 'Skip to Dashboard' })).toBeVisible()
})

test('a pasted code with spaces around it is taken', async ({ page }) => {
  watch(page, 'pasting a colour code copied with a space')
  await open(page)
  await field(page).evaluate((el) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text', ' #0a7f5e ')
    el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }))
  })
  await expect(field(page)).toHaveValue('#0A7F5E')
  await expect(codes(page).first()).toHaveText('#0A7F5E')
  // Typing inside a full code changes nothing, as a full field does anywhere.
  await field(page).evaluate((el) => { el.focus(); el.setSelectionRange(1, 1) })
  await page.keyboard.type('1')
  await expect(field(page)).toHaveValue('#0A7F5E')
})

for (const [width, height] of [[320, 568], [390, 600], [390, 664]]) {
  test(`at ${width}x${height} every control reached with Tab is clear of the button bar`, async ({ page }) => {
    watch(page, 'going through the first step with a keyboard on a small screen')
    await page.setViewportSize({ width, height })
    await open(page)
    await title(page).focus()
    const seen = []
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab')
      const at = await page.evaluate(() => {
        const el = document.activeElement
        if (!el.closest('.ob-left')) return null
        const r = el.getBoundingClientRect()
        const bar = document.querySelector('.ob-foot')
        return { name: el.id || el.textContent.trim() || el.getAttribute('aria-label'), hidden: !bar.contains(el) && Math.round(r.bottom - bar.getBoundingClientRect().top) }
      })
      if (!at) break
      seen.push(at)
    }
    expect(seen.map((s) => s.name)).toContain('See what Pro adds')
    expect(seen.filter((s) => s.hidden > 0)).toEqual([])
  })
}

test('a double tap on the main button moves one step, not two', async ({ page }) => {
  watch(page, 'tapping twice on Next')
  await page.setViewportSize(PHONE)
  await open(page)
  await main(page).click()
  await expect(title(page)).toHaveText('Pick your fonts')
  const at = await main(page).boundingBox()
  await expect(main(page)).toBeEnabled()
  const x = at.x + at.width / 2
  const y = at.y + 8
  await page.mouse.click(x, y)
  await page.waitForTimeout(150)
  await page.mouse.click(x, y)
  await expect(title(page)).toHaveText('Name your project')
  await expect(main(page)).toBeEnabled()
  await expect(page).toHaveURL(/\/onboarding$/)
  await expect(title(page)).toHaveText('Name your project')
})

test('Enter pressed twice on the fonts step stops at the name', async ({ page }) => {
  watch(page, 'moving on with the keyboard, pressing twice')
  await open(page)
  await main(page).click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await main(page).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(title(page)).toHaveText('Name your project')
  await expect(main(page)).toBeEnabled()
  await expect(title(page)).toHaveText('Name your project')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/create\/palette$/)
})

test('at 320 with very large text a failed save puts the button bar into the page, message in view', async ({ page }) => {
  watch(page, 'a failed save with very large text')
  await page.setViewportSize({ width: 320, height: 664 })
  await open(page)
  await toLastStep(page)
  await page.addStyleTag({ content: 'html{font-size:200%!important}' })
  await refuseSaves(page)
  await main(page).click()
  await expect(page.locator('.ob-foot')).toHaveCSS('position', 'static')
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
  await expect(main(page)).toBeInViewport({ ratio: 1 })
})

/** Colour codes on screen that are cut off by their own box, their column or the window. */
const clippedCodes = (page) => page.locator('.ob-col-x').evaluateAll((all) => {
  const shown = all.filter((el) => el.closest('.ob-col-t').offsetWidth > 1 && el.getClientRects().length)
  return {
    shown: shown.length,
    cut: shown.filter((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const r = range.getBoundingClientRect()
      const col = el.closest('.ob-col').getBoundingClientRect()
      return el.scrollWidth > el.clientWidth + 1 || r.left < Math.max(0, col.left) - 1
        || r.right > Math.min(window.innerWidth, col.right) + 1 || r.bottom > col.bottom + 1
    }).map((el) => el.textContent),
  }
})

test('at 320 with text at double size nothing scrolls sideways and no colour code is cut', async ({ page }) => {
  watch(page, 'a narrow phone with very large text')
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page)
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  for (const [step, heading] of [[1, 'Start with your brand colour'], [2, 'Pick your fonts'], [3, 'Name your project']]) {
    await expect(title(page)).toHaveText(heading)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `sideways scroll, step ${step}`).toBeLessThanOrEqual(0)
    const { shown, cut } = await clippedCodes(page)
    if (step === 1) expect(shown, 'colour codes are on screen to check').toBeGreaterThan(0)
    expect(cut, `colour codes, step ${step}`).toEqual([])
    if (step < 3) await main(page).click()
  }
})

test('browser Back and Forward keep the answers and put focus on each step', async ({ page }) => {
  watch(page, 'moving between steps with the browser buttons')
  await page.setViewportSize(PHONE)
  await open(page)
  await field(page).fill('#3A6EA5')
  await toLastStep(page)
  await page.locator('#onb-name').fill('Harbour kit')
  // Going back lands on the button that moves forward again; going forward, on the new step.
  await page.goBack()
  await expect(title(page)).toHaveText('Pick your fonts')
  await expect(main(page)).toBeFocused()
  await page.goBack()
  await expect(title(page)).toHaveText('Start with your brand colour')
  await expect(main(page)).toBeFocused()
  await expect(field(page)).toHaveValue('#3A6EA5')
  await page.goForward()
  await expect(title(page)).toHaveText('Pick your fonts')
  await expect(title(page)).toBeFocused()
  await page.goForward()
  await expect(page.locator('#onb-name')).toBeFocused()
  await expect(page.locator('#onb-name')).toHaveValue('Harbour kit')
})
