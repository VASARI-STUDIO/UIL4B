// Onboarding on a short phone: every step's main button is on screen on arrival,
// Back and Forward move between steps, and the save step names the free limit.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { FREE_SAVE_LIMITS } from '../../src/config/plans.js'

const title = (page) => page.locator('[data-h1]')

async function open(page, height, plan = 'free') {
  await page.setViewportSize({ width: 390, height })
  await signIn(page, { onboarded: false, plan })
  await go(page, '/home')
  await go(page, '/onboarding')
  await expect(title(page)).toBeVisible()
}

async function mainButtonOnScreen(page, height, step) {
  await expect.poll(() => page.locator('[data-go]').evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2)
    return { bottom: Math.round(r.bottom), top: Math.round(r.top), tall: r.height >= 44, clear: el.contains(hit), scroll: window.scrollY }
  }), { message: `step ${step} at 390x${height}` }).toEqual(expect.objectContaining({ tall: true, clear: true, scroll: 0 }))
  const box = await page.locator('[data-go]').boundingBox()
  expect(box.y, `step ${step} top`).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height, `step ${step} bottom`).toBeLessThanOrEqual(height)
}

for (const height of [664, 600]) {
  test(`each step's main button is on screen on arrival at 390x${height}`, async ({ page }) => {
    watch(page, 'making a kit on a short phone')
    await open(page, height)
    await mainButtonOnScreen(page, height, 1)
    // Arriving from a scrolled first step still lands at the top of the next.
    await page.evaluate(() => window.scrollTo(0, 9999))
    await page.locator('[data-go]').click()
    await expect(title(page)).toHaveText('Pick your fonts')
    await mainButtonOnScreen(page, height, 2)
    await page.locator('[data-go]').click()
    await expect(title(page)).toHaveText('Name your project')
    await page.locator('#onb-name').blur()
    await page.evaluate(() => window.scrollTo(0, 0))
    await mainButtonOnScreen(page, height, 3)
  })
}

test('Back and Forward move between steps and keep the answers', async ({ page }) => {
  watch(page, 'using the phone Back button mid-onboarding')
  await open(page, 664)
  await page.locator('#onb-hex').fill('#3A6EA5')
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.locator('[role="radio"][data-pair]').nth(1).click()
  await page.locator('[data-go]').click()
  await page.locator('#onb-name').fill('Harbour kit')
  await page.goBack()
  await expect(title(page)).toHaveText('Pick your fonts')
  await expect(page.locator('[role="radio"][data-pair]').nth(1)).toHaveAttribute('aria-checked', 'true')
  await page.goBack()
  await expect(title(page)).toHaveText('Start with your brand colour')
  await expect(page.locator('#onb-hex')).toHaveValue('#3A6EA5')
  await page.goForward()
  await page.goForward()
  await expect(page.locator('#onb-name')).toHaveValue('Harbour kit')
  // The on-screen Back walks the same history.
  await page.locator('[data-back]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  // A reload keeps the step and every answer, and Back still walks the same steps.
  await page.reload()
  await expect(title(page)).toHaveText('Pick your fonts')
  await expect(page.locator('[role="radio"][data-pair]').nth(1)).toHaveAttribute('aria-checked', 'true')
  await page.goForward()
  await expect(page.locator('#onb-name')).toHaveValue('Harbour kit')
  await page.reload()
  await expect(page.locator('#onb-name')).toHaveValue('Harbour kit')
  await page.goBack()
  await page.goBack()
  await expect(page.locator('#onb-hex')).toHaveValue('#3A6EA5')
  await page.goBack()
  await expect(page).toHaveURL(/\/home$/)
})

test('a sample brand survives a reload, and the kit saved after it is the one chosen', async ({ page }) => {
  await open(page, 664)
  await page.getByRole('button', { name: 'Use this one' }).click()
  await expect(page.getByRole('radio', { name: 'UI L4B sample' })).toHaveAttribute('aria-checked', 'true')
  const colours = await page.locator('.ob-col-x').allTextContents()
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.reload()
  await expect(title(page)).toHaveText('Pick your fonts')
  expect(await page.locator('.ob-col-x').allTextContents()).toEqual(colours)
  await page.locator('[data-go]').click()
  await page.locator('[data-go]').click()
  await expect(page).toHaveURL(/\/create\/palette/)
  expect(await page.evaluate(() => sessionStorage.getItem('vs-draft-onboarding'))).toBeNull()
})

test('answers left by another account on this tab are not shown', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('vs-draft-owner')) return
    sessionStorage.setItem('vs-draft-owner', '"someone-else"')
    sessionStorage.setItem('vs-draft-onboarding', JSON.stringify({ text: '#AA2255', col: '#AA2255', start: null, sel: null, name: 'Their kit' }))
  })
  await open(page, 664)
  await expect(page.locator('#onb-hex')).toHaveValue('')
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.locator('[data-go]').click()
  await expect(page.locator('#onb-name')).not.toHaveValue('Their kit')
})

test('a very long project name stops at 60 characters', async ({ page }) => {
  await open(page, 664)
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.locator('[data-go]').click()
  await page.locator('#onb-name').selectText()
  await page.keyboard.insertText('n'.repeat(300))
  await expect(page.locator('#onb-name')).toHaveValue('n'.repeat(60))
})

test('after saving, one Back does not walk through the old steps', async ({ page }) => {
  await open(page, 664)
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Name your project')
  await page.locator('[data-go]').click()
  await expect(page).toHaveURL(/\/create\/palette/)
  await page.goBack()
  await expect(page).not.toHaveURL(/onboarding|create\/palette/)
  await page.goBack()
  await expect(page).not.toHaveURL(/create\/palette/)
})

test('Back pressed before the tool has loaded does not leave the page on Saving', async ({ page }) => {
  await open(page, 664)
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Name your project')
  await page.locator('[data-go]').evaluate((button) => {
    const push = window.history.pushState
    window.history.pushState = function pushState(...args) {
      push.apply(this, args)
      window.history.pushState = push
      window.history.back()
    }
    button.click()
  })
  await expect(page).toHaveURL(/\/projects$/)
  await expect(page.getByText('Saving your kit')).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.getItem('vs-draft-onboarding'))).toBeNull()
})

for (const plan of ['free', 'pro']) {
  test(`the save step ${plan === 'free' ? 'names the free project limit' : 'says nothing about a limit to Pro'}`, async ({ page }) => {
    await open(page, 664, plan)
    await page.locator('[data-go]').click()
    await expect(title(page)).toHaveText('Pick your fonts')
    await page.locator('[data-go]').click()
    await expect(title(page)).toHaveText('Name your project')
    const line = page.getByTestId('onboarding-free-limit')
    await expect(line).toHaveCount(plan === 'free' ? 1 : 0)
    if (plan === 'free') await expect(line).toHaveText(`A free account keeps ${FREE_SAVE_LIMITS.projects} projects.`)
  })
}

// The sample is offered by name, and its chip then shows its five colours.
test('the sample says what it is, and the name field sits high on the last step', async ({ page }) => {
  watch(page, 'making a first kit on a phone')
  await open(page, 664)
  const sample = page.locator('[data-sw=uil4b]')
  await expect(sample).toHaveText('Use this one')
  await expect(page.locator('.ob-cap')).toContainText('Example: UI L4B’s own kit')
  await sample.click()
  await expect(sample).toHaveText('UI L4B sample')
  await expect(sample).toHaveAttribute('aria-checked', 'true')
  await expect(sample.locator('.ob-sw-strip i')).toHaveCount(5)
  await page.locator('[data-go]').click()
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Name your project')
  await expect.poll(async () => { const b = await page.locator('#onb-name').boundingBox(); return b.y + b.height }).toBeLessThanOrEqual(415)
})

const toLastStep = async (page) => {
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Name your project')
}

test('with a phone keyboard open, the colour being typed is in view and one press moves on', async ({ page }) => {
  await open(page, 664)
  await page.locator('#onb-hex').click()
  await page.setViewportSize({ width: 390, height: 350 })
  await page.keyboard.type('#AA2255')
  const clear = (selector) => page.locator(selector).evaluate((el) => {
    const r = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 2)) && el.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 2))
  })
  await expect.poll(() => clear('#onb-hex'), { message: 'the field is on screen, with nothing over it' }).toBe(true)
  expect(await clear('[data-go]'), 'and so is the button').toBe(true)
  const at = await page.locator('[data-go]').boundingBox()
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.locator('[data-go]').click()
  await expect(page.locator('#onb-name')).toBeFocused()
  await page.keyboard.type('Harbour')
  await expect.poll(() => clear('#onb-name'), { message: 'the name field is on screen too' }).toBe(true)
})

test('a refresh puts focus on the step it kept', async ({ page }) => {
  await open(page, 664)
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.reload()
  await expect(title(page)).toHaveText('Pick your fonts')
  await expect(title(page)).toBeFocused()
})

// Where the words are drawn, in the header row and the caption beside it.
const overlaps = (page) => page.evaluate(() => {
  const boxes = ['.ob-lock svg', '.ob-cnt-t', '.ob-skip', '.ob-cap'].map((selector) => {
    const range = document.createRange()
    range.selectNodeContents(document.querySelector(selector))
    return [selector, selector.endsWith('svg') ? document.querySelector(selector).getBoundingClientRect() : range.getBoundingClientRect()]
  })
  const out = []
  boxes.forEach(([a, r], i) => boxes.slice(i + 1).forEach(([b, s]) => {
    if (Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1) out.push(`${a} and ${b}`)
  }))
  return out
})
const doubleText = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll('body *')].filter((el) => el.style).map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
  for (const [el, size] of all) el.style.setProperty('font-size', `${size * 2}px`, 'important')
})

// Its box is on screen and nothing is over its top or its foot.
const uncovered = (page, selector) => page.locator(selector).evaluateAll((all) => all.every((el) => {
  const r = el.getBoundingClientRect()
  return [r.top + 2, r.bottom - 2].every((y) => { const at = document.elementFromPoint(r.left + r.width / 2, y); return !!at && (el.contains(at) || at.contains(el)) })
}))

for (const width of [320, 390]) {
  test(`at ${width} with text at double size the name being typed is clear of the button`, async ({ page }) => {
    await open(page, 664)
    await page.setViewportSize({ width, height: 664 })
    await toLastStep(page)
    await doubleText(page)
    await page.locator('#onb-name').click()
    await page.keyboard.type('Harbour')
    await expect.poll(() => uncovered(page, '.ob-field.is-name')).toBe(true)
  })
}

test('at 768 with text at double size every colour code and its chip is whole', async ({ page }) => {
  await open(page, 1024)
  await page.setViewportSize({ width: 768, height: 1024 })
  await toLastStep(page)
  await doubleText(page)
  const cut = await page.evaluate(() => {
    const band = document.querySelector('.ob-pal').getBoundingClientRect()
    return [...document.querySelectorAll('.ob-col-x, .ob-chip')].flatMap((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const r = range.getBoundingClientRect()
      const col = el.closest('.ob-col').getBoundingClientRect()
      return r.bottom > band.bottom + 1 || r.right > col.right + 1 ? [el.textContent] : []
    })
  })
  expect(cut).toEqual([])
  const line = await page.locator('.ob-exp-c').evaluate((el) => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect().bottom })
  expect((await page.locator('.ob-exp-f').first().boundingBox()).y, 'the pictures start below their sentence').toBeGreaterThanOrEqual(line)
})

for (const width of [1200, 1280, 1440, 1920]) {
  test(`at ${width} a long name, and text at double size, leave the header readable`, async ({ page }) => {
    await open(page, 900)
    await page.setViewportSize({ width, height: 900 })
    await toLastStep(page)
    await page.locator('#onb-name').fill('Harbour and Wharf Brand Refresh Kit for Summer Season 2026 x')
    expect(await overlaps(page), 'a 60-character name').toEqual([])
    await doubleText(page)
    expect(await overlaps(page), 'text at double size').toEqual([])
  })
}

// ── One person's answers are never seen by the next person on the same device ──
const NEXT = { uid: 'test-uid-next', email: 'next.person@uil4b.test', displayName: 'Noor Next' }
const THEIRS = ['Harbour', '#AA2255']

/** Fills in all three steps, then watches every paint from here on for those answers. */
async function answered(page) {
  const seen = []
  await page.exposeFunction('sawAnswer', (what) => { seen.push(what) })
  await page.addInitScript((words) => {
    const look = () => {
      if (window.name === 'next person') {
        const shown = [document.body?.innerText || '', ...[...document.querySelectorAll('input')].map((el) => el.value)].join('\n').toUpperCase()
        for (const word of words) if (shown.includes(word.toUpperCase())) window.sawAnswer(`${word} at ${window.location.pathname}`)
      }
      requestAnimationFrame(look)
    }
    look()
  }, THEIRS)
  await open(page, 664)
  await page.locator('#onb-hex').fill('#AA2255')
  await toLastStep(page)
  await page.locator('#onb-name').fill('Harbour')
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('vs-draft-onboarding'))).toContain('Harbour')
  return seen
}
const left = (page) => page.evaluate((words) => [...Object.entries(sessionStorage), ...Object.entries(localStorage)]
  .filter(([, value]) => words.some((word) => value.includes(word))).map(([key]) => key), THEIRS)
async function blankForNext(page, seen) {
  await go(page, '/onboarding')
  await expect(page.locator('#onb-hex')).toHaveValue('')
  await toLastStep(page)
  await expect(page.locator('#onb-name')).not.toHaveValue('Harbour')
  expect(await left(page), 'nothing of theirs is stored').toEqual([])
  expect(seen, 'and it was never on screen').toEqual([])
}

test('the watcher sees the answers of the person who typed them', async ({ page }) => {
  const seen = await answered(page)
  await page.evaluate(() => { window.name = 'next person' })
  await expect.poll(() => seen.length).toBeGreaterThan(0)
})

test('signing out, then another person signing in, shows none of the last answers', async ({ page }) => {
  const seen = await answered(page)
  await page.evaluate(() => { window.__UIL4B_TEST_AUTH__.signOutNow() })
  await expect.poll(() => left(page)).toEqual([])
  await page.evaluate((next) => { window.name = 'next person'; window.__UIL4B_TEST_AUTH__.switchTo(next) }, NEXT)
  await signIn(page, { ...NEXT, onboarded: false, plan: 'free' })
  await blankForNext(page, seen)
})

test('switching straight to another account with the page open shows none of the last answers', async ({ page }) => {
  const seen = await answered(page)
  await page.evaluate((next) => { window.__UIL4B_TEST_AUTH__.switchTo(next) }, NEXT)
  await expect.poll(() => left(page)).toEqual([])
  await page.evaluate(() => { window.name = 'next person' })
  await signIn(page, { ...NEXT, onboarded: false, plan: 'free' })
  await blankForNext(page, seen)
})

for (const slow of [false, true]) {
  test(`the page loading for another account shows none of the last answers${slow ? ', while its sign-in is slow' : ''}`, async ({ page }) => {
    const seen = await answered(page)
    // The account changed while this tab was away, so it hears of it only as it loads.
    await signIn(page, { ...NEXT, onboarded: false, plan: 'free', ...(slow ? { authDelay: 1500, slowReads: [{ path: 'users/', ms: 1500 }] } : null) })
    await page.addInitScript(() => { window.name = 'next person' })
    await page.reload()
    await expect(title(page)).toBeVisible()
    await expect(page.locator('#onb-hex')).toHaveValue('')
    await blankForNext(page, seen)
  })
}
