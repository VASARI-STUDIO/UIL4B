// /create/contrast — typing a colour by hand, and the article link.
//
// The number and verdict, shared links, the copy rows, the fixes, Swap, the
// levels wording and the 44px targets are held in 712-contrast-one-screen.
// What stays here is the finer detail of a hex that is not finished or not
// right, what Copy CSS says about a failing pair, and the narrowest phone.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const fgInput = (page) => page.locator('#cc-fg')
const bgInput = (page) => page.locator('#cc-bg')
// One colour field is on screen at a time: pick the side first.
const pick = (page, side) => page.locator(`#cc-pick-${side}`).click()

test.describe('Contrast Checker · a hex that is not finished or not right', () => {
  const hint = (page, side) => page.locator(`#cc-${side}-hint`)

  // MUTATION: in ContrastChecker.jsx delete the aria-describedby from the input;
  // the accessible-description expectation goes red.
  test('a finished-looking wrong code names the field and the colour still in use', async ({ page }) => {
    watch(page, 'someone mistyping a hex')
    await go(page, '/create/contrast')
    await fgInput(page).fill('#6B72Z')
    await expect(hint(page, 'fg')).toHaveText('Try #1A2B3C, rgb() or a name.')
    await expect(fgInput(page)).toHaveAttribute('aria-invalid', 'true')
    await expect(fgInput(page)).toHaveAccessibleDescription(/Try #1A2B3C, rgb\(\) or a name/)
    // It speaks politely, not as an alert.
    await expect(hint(page, 'fg')).toHaveAttribute('aria-live', 'polite')
    await expect(page.locator('.cc [role="alert"]')).toHaveCount(0)
    // And the result never blanks: it is still the last valid pair.
    await expect(page.locator('.cc-ratio-num')).toHaveText('4.8:1')

    await pick(page, 'background')
    await bgInput(page).fill('#GGGGGG')
    await expect(hint(page, 'bg')).toHaveText('Try #1A2B3C, rgb() or a name.')
  })

  // An unread value is left where it was typed, so it can be corrected.
  //
  // MUTATION: in ContrastChecker.jsx put the last good colour back when the field
  // is left, and the blur test's kept-value expectation goes red.
  // BREAK: drop the hex part of stillTyping and "#1a2b" is called wrong on the way to "#1a2b3c".
  test('a hex is never called wrong while it is being typed', async ({ page }) => {
    watch(page, 'someone typing a hex one key at a time')
    await go(page, '/create/contrast')
    await fgInput(page).fill('')
    for (const key of '#1a2b3c') {
      await fgInput(page).press(key)
      await expect(hint(page, 'fg'), await fgInput(page).inputValue()).toHaveText('')
    }
  })

  // BREAK: keep the last colour read ("dee" in "deeppurple") and the pair's text turns #DDEEEE.
  test('a refused word stays to be corrected, and Escape puts back the colour from before typing', async ({ page }) => {
    watch(page, 'someone typing a colour name that does not exist')
    await go(page, '/create/contrast?fg=112233&bg=FFFFFF')
    const ratio = await page.locator('.cc-ratio-num').textContent()
    await fgInput(page).fill('')
    await fgInput(page).pressSequentially('deeppurple')
    await fgInput(page).press('Enter')
    await expect(fgInput(page)).toHaveValue('deeppurple')
    await expect(fgInput(page)).toHaveAttribute('aria-invalid', 'true')
    expect(await fgInput(page).evaluate((i) => [i.selectionStart, i.selectionEnd]), 'selected, ready to type over').toEqual([0, 10])
    await expect(hint(page, 'fg')).toHaveText('“deeppurple” is not a colour. Try #1A2B3C, rgb() or a name.')
    await expect(page.locator('.cc-ratio-num'), 'the pair never changes').toHaveText(ratio)
    await expect(page).toHaveURL(/fg=112233/)
    await fgInput(page).press('Escape')
    await expect(fgInput(page)).toHaveValue('#112233')
    await expect(hint(page, 'fg')).toHaveText('')
  })

  // BREAK: read only hex on blur and each of these is refused.
  test('rgb(), hsl(), a name and a short hex are read when the field is left', async ({ page }) => {
    watch(page, 'someone pasting a colour from a stylesheet')
    await go(page, '/create/contrast')
    for (const [typed, hex] of [['rgb(0, 0, 0)', '#000000'], ['hsl(0 100% 25%)', '#800000'], ['navy', '#000080'], ['abc', '#AABBCC']]) {
      await fgInput(page).fill(typed)
      await expect(hint(page, 'fg'), `${typed} is not called wrong while typing`).toHaveText('')
      await fgInput(page).press('Enter')
      await expect(fgInput(page)).toHaveValue(hex)
      await expect(hint(page, 'fg')).toHaveText('')
    }
    await fgInput(page).fill('rgb(0 0 0 / 50%)')
    await fgInput(page).press('Enter')
    await expect(hint(page, 'fg')).toHaveText('That colour is see-through. Use a solid one.')
    for (const typed of ['#12', 'reddish']) {
      await fgInput(page).fill(typed)
      await fgInput(page).press('Enter')
      await expect(hint(page, 'fg'), typed).toHaveText(`“${typed}” is not a colour. Try #1A2B3C, rgb() or a name.`)
    }
  })

  test('on blur an unread value stays in the field with its hint until a value reads', async ({ page }) => {
    watch(page, 'someone tabbing away from a typo')
    await go(page, '/create/contrast')
    await fgInput(page).fill('#6B72Z')
    await expect(hint(page, 'fg')).not.toHaveText('')
    await page.locator('#cc-pick-text').focus()
    await expect(fgInput(page)).toHaveValue('#6B72Z')
    // The page keeps the last good colour, and the field stays marked while it cannot be read.
    await expect(page.locator('.cc-ratio-num')).toHaveText('4.8:1')
    await expect(fgInput(page)).toHaveAttribute('aria-invalid', 'true')
    await expect(hint(page, 'fg')).toHaveText('“#6B72Z” is not a colour. Try #1A2B3C, rgb() or a name.')

    // A valid edit survives a blur untouched, and clears the hint.
    await fgInput(page).fill('#1F2937')
    await expect(hint(page, 'fg')).toHaveText('')
    await page.locator('#cc-pick-text').focus()
    await expect(fgInput(page)).toHaveValue('#1F2937')

    // Enter commits the same way a blur does.
    await fgInput(page).fill('nope!')
    await expect(hint(page, 'fg')).not.toHaveText('')
    await fgInput(page).press('Enter')
    await expect(fgInput(page)).toHaveValue('nope!')
    await expect(hint(page, 'fg')).toHaveText('“nope!” is not a colour. Try #1A2B3C, rgb() or a name.')

    // A long refusal is cut short, so the message stays one thought.
    await fgInput(page).fill('banana-yellowish')
    await fgInput(page).press('Enter')
    await expect(hint(page, 'fg')).toHaveText('“banana-yellow…” is not a colour. Try #1A2B3C, rgb() or a name.')
  })
})

test.describe('Contrast Checker · a failing pair and a way out', () => {
  // BREAK: always write "WCAG 2.2 AA for normal text" in the CSS comment.
  test('Copy CSS says when the pair is below AA instead of naming a level it misses', async ({ page }) => {
    watch(page, 'a developer taking a weak pair into a stylesheet')
    await page.addInitScript(() => {
      window.__clip = []
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__clip.push(t) } } })
    })
    await go(page, '/create/contrast?fg=777777&bg=FFFFFF')
    await page.getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Copy CSS', exact: true }).click()
    await expect.poll(() => page.evaluate(() => window.__clip)).toEqual([
      '--color-text: #777777;\n--color-background: #FFFFFF; /* 4.47:1, below WCAG 2.2 AA for normal text */',
    ])
  })

  // BREAK: drop target="_blank" from the link in the levels dialog.
  test('the article link opens a new tab and leaves the checker where it was', async ({ page, context }) => {
    watch(page, 'someone who wants the theory')
    await go(page, '/create/contrast?fg=1F2937&bg=F8FAFC')
    await page.getByRole('button', { name: 'What the levels mean' }).click()
    const link = page.getByRole('link', { name: 'How contrast is measured (opens in a new tab)' })
    await expect(link.locator('svg')).toHaveCount(1)
    const [article] = await Promise.all([context.waitForEvent('page'), link.click()])
    await article.waitForLoadState('domcontentloaded')
    expect(new URL(article.url()).pathname).toBe('/learn/colour-contrast')
    expect(new URL(page.url()).pathname).toBe('/create/contrast')
    await expect(fgInput(page)).toHaveValue('#1F2937')
  })

  // BREAK: give .cc-hint a min-width of 400px and the page runs sideways.
  test('nothing runs sideways at 320, with a hint showing and two fixes listed', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true })
    const page = await ctx.newPage()
    watch(page, 'someone on the narrowest phone')
    await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF')
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    await page.locator('#cc-details').click()
    await expect(page.locator('.cc-fix-use')).toHaveCount(2)
    expect(await sideways(), 'two fixes').toBeLessThanOrEqual(0)
    await page.getByRole('button', { name: 'Done' }).click()
    await pick(page, 'text')
    await fgInput(page).fill('#6B72Z')
    const hint = page.locator('#cc-fg-hint')
    await expect(hint).not.toHaveText('')
    expect(await sideways(), 'with a hint').toBeLessThanOrEqual(0)
    const box = await hint.boundingBox()
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
    await ctx.close()
  })
})

// Seen to fail: print `ratioText` in `.cc-row-ratio` again.
test.describe('390, the figure and the row under it', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })
  test('print the same decimals, rounded down', async ({ page }) => {
    watch(page, 'someone checking a grey on white')
    await go(page, '/create/contrast?fg=777777&bg=FFFFFF')
    await expect(page.locator('.cc-ratio-num')).toHaveText('4.4:1')
    await expect(page.locator('.cc-row-ratio')).toHaveText('4.4:1')
  })
})
