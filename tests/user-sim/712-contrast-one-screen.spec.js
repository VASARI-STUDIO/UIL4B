// /create/contrast as one screen: what a person relies on, checked through the page itself.
// Expected numbers are worked out here from the WCAG formula, never read from the page.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { colourMenu, openPaletteTools } from './palette-helpers.js'

const PALETTE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220']
const NINE = [...PALETTE, '#9F1239', '#65A30D', '#7C2D12', '#6D28D9']
const TABLET_DESK = [[768, 1024], [900, 700], [1024, 768], [1280, 800], [1366, 1024], [1440, 900], [1920, 1080]]

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratioOf = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }

const seed = (page, colors = PALETTE) => page.addInitScript((c) => {
  if (sessionStorage.getItem('seeded')) return
  sessionStorage.setItem('seeded', '1')
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: c[0], harmony: 'auto', extraColors: c.slice(5), locked: [], activeIdx: 0, colors: c },
  }))
}, colors)
const stored = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('vs-current-design') || '{}').palette?.colors || []).map((c) => String(c).toUpperCase()))

const root = (page) => page.locator('.cc')
const query = (page) => Object.fromEntries(new URL(page.url()).searchParams)
const big = (page) => page.locator('.cc-ratio-num')
const verdictLine = (page) => page.locator('.cc-verdict small').first()
const verdictHead = (page) => page.locator('.cc-verdict-t')
const results = (page) => page.locator('.cc-check b')
const fixHex = async (row) => (await row.locator('small').textContent()).match(/#[0-9A-F]{6}/i)[0].toUpperCase()
const menuItem = (page, name) => page.getByRole('menuitem', { name, exact: true })
const more = (page) => page.getByRole('button', { name: 'More', exact: true })

// Only one colour field is on screen at a time: pick the side first.
async function side(page, which) {
  await page.locator(`#cc-pick-${which}`).click()
  const field = page.locator(which === 'text' ? '#cc-fg' : '#cc-bg')
  await expect(field).toBeVisible()
  return field
}
async function expectPair(page, fg, bg) {
  await expect(await side(page, 'text')).toHaveValue(fg)
  await expect(await side(page, 'background')).toHaveValue(bg)
}
async function setPair(page, fg, bg) {
  await (await side(page, 'text')).fill(fg)
  await (await side(page, 'background')).fill(bg)
}
const clipboard = (page) => page.addInitScript(() => {
  window.__clip = []
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__clip.push(t) } } })
})
const lastCopy = (page) => page.evaluate(() => window.__clip.at(-1))

async function phone(browser, width = 390, height = 844, theme = 'light') {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true })
  await ctx.addInitScript((t) => { localStorage.setItem('vs-t', t) }, theme)
  return { ctx, page: await ctx.newPage() }
}

// Visible controls under 44px inside a scope.
const smallTargets = (page, scope) => page.locator(scope).evaluate((host) => [...host.querySelectorAll('button, a[href], input:not([type="hidden"]), [role="menuitem"], [role="menuitemcheckbox"]')]
  .filter((el) => el.checkVisibility({ visibilityProperty: true }) && !el.closest('.sr-only'))
  .map((el) => ({ el, r: el.getBoundingClientRect() }))
  .filter(({ r }) => r.width > 1 && (r.width < 43.5 || r.height < 43.5))
  .map(({ el, r }) => `${el.getAttribute('aria-label') || el.textContent.trim() || el.className} ${Math.round(r.width)}x${Math.round(r.height)}`))

// Text under AA against what is painted behind it. The sample and the colour chips show the
// person's own pair, so they are left out.
const faintText = (page, scope) => page.locator(scope).evaluate((host) => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1
  const g = canvas.getContext('2d', { willReadFrequently: true })
  const rgba = (css) => { g.clearRect(0, 0, 1, 1); g.fillStyle = css; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]))
  const l = (c) => { const [r, gg, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * gg + 0.0722 * b }
  const out = []
  let measured = 0
  for (const el of host.querySelectorAll('*')) {
    if (el.closest('.cc-stage, .cc-fix-chip, .cc-pair-chip, .sr-only, [aria-disabled="true"], :disabled')) continue
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim()
    if (!text || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
    const chain = []
    for (let n = el; n; n = n.parentElement) {
      const paint = getComputedStyle(n)
      // Some panels are painted by a flat gradient over a clear background colour.
      const flat = paint.backgroundImage.startsWith('linear-gradient') && paint.backgroundImage.match(/(?:rgba?|color|oklab|oklch)\([^()]*\)/)?.[0]
      chain.unshift(rgba(paint.backgroundColor), ...(flat ? [rgba(flat)] : []))
    }
    const ground = chain.reduce((under, c) => over(c, under), [255, 255, 255])
    const s = getComputedStyle(el)
    const ink = over(rgba(s.color), ground)
    const [hi, lo] = [l(ink), l(ground)].sort((a, b) => b - a)
    const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700)
    measured += 1
    if ((hi + 0.05) / (lo + 0.05) < (large ? 3 : 4.5)) out.push(`${text.slice(0, 30)} ${((hi + 0.05) / (lo + 0.05)).toFixed(2)}`)
  }
  return measured ? out : ['nothing measured']
})

// Which of these are not whole on the first screen (or are missing).
const unseen = (page, selectors) => page.evaluate((list) => list.filter((s) => {
  const b = document.querySelector(s)?.getBoundingClientRect()
  return !b || !b.width || b.top < -0.5 || b.left < -0.5 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5
}), selectors)

// Opened as a modal: named by the caller, holds Tab, the page behind cannot be focused,
// Escape shuts it and focus goes back to what opened it.
async function expectModal(page, dialog, opener, { behind = true } = {}) {
  await expect(dialog).toBeVisible()
  await expect(dialog).toHaveAttribute('aria-modal', 'true')
  await expect.poll(() => dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true)
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 14; i += 1) {
      await page.keyboard.press(key)
      expect(await dialog.evaluate((d) => d.contains(document.activeElement)), `${key} ${i} left the dialog`).toBe(true)
    }
  }
  if (behind) {
    const reached = await page.evaluate(() => { const b = document.querySelector('.cc .tf-bar button'); b.focus(); return document.activeElement === b })
    expect(reached, 'the page behind can still be focused').toBe(false)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
}

test.describe('links and the address', () => {
  test('?fg=&bg= set both sides, 3-digit codes work, and a bad value is ignored for its side only', async ({ page }) => {
    watch(page, 'someone opening a shared pair')
    await go(page, '/create/contrast?fg=1F2937&bg=F8FAFC')
    await expectPair(page, '#1F2937', '#F8FAFC')
    await expect(big(page)).toHaveText('14.0:1') // 14.02:1 by the formula above
    await go(page, '/create/contrast?fg=123&bg=abc')
    await expectPair(page, '#112233', '#AABBCC')
    await go(page, '/create/contrast?fg=112233&bg=nope')
    await expectPair(page, '#112233', '#FFFFFF')
    await go(page, '/create/contrast?fg=zz&bg=EEDDCC')
    await expectPair(page, '#6B7280', '#EEDDCC')
  })

  test('a link with a colour that cannot be read says so and names what is shown instead', async ({ page }) => {
    watch(page, 'someone opening a broken link')
    const told = page.locator('.toast.show')
    await page.clock.install()
    for (const [query, words] of [
      ['fg=112233&bg=nope', 'This link’s background colour could not be read. Showing #FFFFFF.'],
      ['fg=zz&bg=EEDDCC', 'This link’s text colour could not be read. Showing #6B7280.'],
      ['fg=zz&bg=nope', 'This link’s colours could not be read. Showing #6B7280 on #FFFFFF.'],
    ]) {
      await go(page, `/create/contrast?${query}`)
      await expect(told).toContainText(words)
      // It is an error: announced at once, marked, and there for the six seconds every error gets.
      await expect(told).toHaveAttribute('role', 'alert')
      await expect(told.locator('.toast-ico')).toBeVisible()
    }
    await page.clock.runFor(5000)
    await expect(told).toBeVisible()
    await told.getByRole('button', { name: 'Dismiss' }).click()
    await expect(told).toHaveCount(0)
    await go(page, '/create/contrast?fg=112233&bg=EEDDCC')
    await expectPair(page, '#112233', '#EEDDCC')
    await expect(told).toHaveCount(0)
  })

  test('an edited pair replaces the address, survives reload and survives choosing the tool again', async ({ page }) => {
    watch(page, 'someone checking their own two colours')
    await go(page, '/create/contrast')
    const entries = await page.evaluate(() => history.length)
    await setPair(page, '#112233', '#EEDDCC')
    await expect.poll(() => [query(page).fg, query(page).bg]).toEqual(['112233', 'EEDDCC'])
    expect(await page.evaluate(() => history.length)).toBe(entries)
    await page.reload()
    await expectPair(page, '#112233', '#EEDDCC')
    await page.getByRole('button', { name: 'Tools menu', exact: true }).click()
    await page.getByRole('region', { name: 'Tools menu' }).getByRole('link', { name: /Contrast/ }).first().click()
    await expect.poll(() => [query(page).fg, query(page).bg]).toEqual(['112233', 'EEDDCC'])
  })
})

test.describe('the number, the verdict and the five tests', () => {
  test('the number is floored and agrees with the verdict and all five tests', async ({ page }) => {
    watch(page, 'a designer on pairs close to a threshold')
    const cases = [
      // text, background, big, small, heading, the five results
      ['#777777', '#FFFFFF', '4.4', '4.47', 'Large text and UI parts only', 'FFPFP'],
      ['#5C7E6F', '#FFFFFF', '4.4', '4.49', 'Large text and UI parts only', 'FFPFP'],
      ['#767676', '#FFFFFF', '4.5', '4.54', 'Passes AA for all text', 'PFPPP'],
      ['#000000', '#FFFFFF', '21.0', '21.00', 'Passes AAA for all text', 'PPPPP'],
      ['#808080', '#7F7F7F', '1.0', '1.01', 'Fails every WCAG check', 'FFFFF'],
    ]
    await go(page, '/create/contrast')
    for (const [fg, bg, one, two, head, marks] of cases) {
      await setPair(page, fg, bg)
      await expect(big(page)).toHaveText(`${one}:1`)
      await expect(verdictLine(page)).toContainText(`${two}:1.`)
      await expect(verdictHead(page)).toHaveText(head)
      await expect(results(page)).toHaveText([...marks].map((m) => (m === 'P' ? 'Pass' : 'Fail')))
      await expect(page.locator('.cc-check-need')).toHaveText(['4.5:1', '7:1', '3:1', '4.5:1', '3:1'])
      await expect(page.locator('.cc-check')).toContainText(['Normal text, AA', 'Normal text, AAA', 'Large text, AA', 'Large text, AAA', 'UI parts and graphics, AA'])
    }
  })

  test('the pair list never prints a number its own mark contradicts, failing pairs first', async ({ page }) => {
    watch(page, 'a designer reading the palette pairs')
    await seed(page, ['#5C7E6F', '#FFFFFF', '#0B0C0E', '#777777', '#767676'])
    await go(page, '/create/contrast')
    await page.getByRole('button', { name: 'Start from' }).click()
    const names = await page.locator('.cc-pair').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
    expect(names.length).toBeGreaterThan(3)
    const cards = names.map((n) => n.match(/, ([\d.]+) to 1, (.+)$/))
    for (const [, n, mark] of cards) expect(mark).toBe(+n >= 7 ? 'AAA' : +n >= 4.5 ? 'AA' : +n >= 3 ? 'Large only' : 'Fails')
    const ratios = cards.map((c) => +c[1])
    const failing = ratios.filter((r) => r < 4.5)
    expect(ratios.slice(0, failing.length)).toEqual([...failing].sort((a, b) => a - b))
    await expect(page.locator('.cc-pair-group h3').first()).toContainText('Fails AA')
  })

  test('the levels dialog is modal and words the thresholds correctly, with a new-tab article link', async ({ page }) => {
    watch(page, 'someone asking what the levels mean')
    await go(page, '/create/contrast')
    const opener = page.getByRole('button', { name: 'What the levels mean' })
    await opener.click()
    const dialog = page.getByRole('dialog', { name: 'What the levels mean' })
    await expect(dialog.locator('p')).toHaveText([
      'AA is the usual target: 4.5:1 for normal text, 3:1 for large text, icons and input borders.',
      'AAA is stricter: 7:1 for normal text and 4.5:1 for large text. UI parts have no AAA level.',
      /^Large text starts at 24\spx, or 18\.66\spx bold\.$/,
    ])
    await expect(dialog).not.toContainText(/\b19\s?px/)
    const link = dialog.getByRole('link', { name: 'How contrast is measured (opens in a new tab)' })
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', /noopener/)
    const colours = await link.evaluate((a) => [getComputedStyle(a).color, getComputedStyle(a.querySelector('svg')).stroke])
    expect(colours[1], 'the arrow follows the link colour').toBe(colours[0])
    await expectModal(page, dialog, opener)
  })
})

test.describe('the colour picker', () => {
  test('on a phone its heading fits beside the pair and the longest result, from 320 to 430 wide', async ({ page }) => {
    watch(page, 'someone changing the background on a small phone')
    await page.setViewportSize({ width: 390, height: 664 })
    await go(page, '/create/contrast?fg=8A8A8A&bg=FFFFFF')
    await page.locator('.cc-phone-actions button').filter({ hasText: 'Background' }).click()
    await page.getByRole('button', { name: 'Pick background colour' }).click()
    const name = page.locator('.cpk-head-name')
    await expect(name).toHaveText('Background')
    await expect(page.locator('.cc-picker-result')).toContainText('3.45:1 Large only')
    for (const width of [320, 340, 360, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 664 })
      await expect.poll(() => name.evaluate((n) => n.scrollWidth - n.clientWidth), `heading cut at ${width}`).toBe(0)
      await expect(page.locator('.cc-picker-pair'), `the pair as text at ${width}`).toBeVisible()
    }
  })

  test('on a computer its heading fits beside the longest result', async ({ page }) => {
    watch(page, 'someone changing the background on a computer')
    for (const width of [1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/create/contrast?fg=8A8A8A&bg=FFFFFF')
      await page.locator('.cc-pick button').filter({ hasText: 'Background' }).click()
      await page.getByRole('button', { name: 'Pick background colour' }).click()
      await expect(page.locator('.cc-picker-result')).toContainText('3.45:1 Large only')
      const name = page.locator('.cpk-head-name')
      await expect.poll(() => name.evaluate((n) => n.scrollWidth - n.clientWidth), `heading cut at ${width}`).toBe(0)
    }
  })

  test('a code it cannot read stays in the field, marked, until it is fixed', async ({ page }) => {
    watch(page, 'someone who mistypes a colour in the picker')
    for (const [width, height] of [[1440, 900], [390, 664]]) {
      await page.setViewportSize({ width, height })
      await go(page, '/create/contrast?fg=6B7280&bg=FFFFFF')
      if (width < 768) await page.locator('.cc-phone-actions button').filter({ hasText: 'Text' }).click()
      await page.getByRole('button', { name: 'Pick text colour' }).click()
      const field = page.locator('.cpk-hex')
      await field.fill('banana!')
      await field.press('Enter')
      await expect(page.locator('.cpk-hint')).toContainText('read that')
      await expect(field, 'what was typed is still there').toHaveValue('banana!')
      await expect(field).toHaveAttribute('aria-invalid', 'true')
      if (width >= 768) await expect(page.locator('.cc-hex-input').first(), 'the other field is not blamed').toHaveAttribute('aria-invalid', 'false')
      await field.fill('#1A2B3C')
      await field.press('Enter')
      await expect(page.locator('.cpk-hint')).toHaveText('')
      await field.fill('nope')
      await field.press('Enter')
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Pick text colour' }).click()
      await expect(field, 'opening again shows the real colour').toHaveValue(/^#1a2b3c$/i)
      await page.keyboard.press('Escape')
    }
  })

  for (const [width, height] of [[320, 568], [390, 664], [1440, 900]]) {
    test(`the X closes on the first press at ${width}, whatever is in the field`, async ({ page }) => {
      watch(page, 'someone who gives up on a code')
      await page.setViewportSize({ width, height })
      await go(page, '/create/contrast?fg=6B7280&bg=FFFFFF')
      if (width < 768) await page.locator('.cc-phone-actions button').filter({ hasText: 'Text' }).click()
      for (const [typed, after] of [['nope', '6B7280'], ['', '6B7280'], ['#1A2B3C', '1A2B3C']]) {
        await page.getByRole('button', { name: 'Pick text colour' }).click()
        await page.locator('.cpk-hex').fill(typed)
        // Pressed where it rests, and held for as long as a finger does.
        await page.locator('.cc-pop').evaluate((el) => Promise.all(el.getAnimations().map((m) => m.finished)))
        const x = await page.locator('.cpk-close').boundingBox()
        await page.mouse.move(x.x + x.width / 2, x.y + x.height / 2)
        await page.mouse.down()
        await page.waitForTimeout(80)
        await page.mouse.up()
        await expect(page.locator('.cpk-hex'), `closed with "${typed}"`).toHaveCount(0)
        await expect.poll(() => new URL(page.url()).searchParams.get('fg')?.replace('#', '').toUpperCase() ?? '6B7280').toBe(after)
      }
    })
  }

  for (const [width, height] of [[320, 568], [360, 640], [390, 664]]) {
    test(`after a code it cannot read, the next tap works at ${width}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true })
      const page = await ctx.newPage()
      await go(page, '/create/contrast?fg=6B7280&bg=FFFFFF')
      await page.locator('.cc-phone-actions button').filter({ hasText: 'Text' }).tap()
      await page.getByRole('button', { name: 'Pick text colour' }).tap()
      const field = page.locator('.cpk-hex')
      for (const code of ['#444444', '#555555', '#333333']) { await field.fill(code); await field.press('Enter') }
      await expect(page.locator('.cpk-hint')).toHaveText('')
      // Every tap lands where the control was before the field was left.
      const tap = async (target) => {
        await target.scrollIntoViewIfNeeded()
        const box = await target.boundingBox()
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
      }
      const colour = () => page.evaluate(() => new URL(location.href).searchParams.get('fg')?.replace('#', '').toUpperCase())
      await expect.poll(colour, 'the address has the last code').toBe('333333')
      for (const [name, target] of [['a recent colour', page.locator('.cpk-swatches').first().getByRole('option', { name: /444444/i })], ['a preset', page.locator('.cpk-swatches').last().getByRole('option').nth(3)]]) {
        const before = await colour()
        await field.fill('nope')
        await tap(target)
        await expect.poll(colour, name).not.toBe(before)
        await expect(field, name).not.toHaveValue('nope')
        await expect(page.locator('.cpk-hint'), name).toHaveText('')
      }
      // Copy cannot copy a code it cannot read, so it says why, once the tap is over.
      await field.fill('nope')
      await tap(page.locator('.cpk-copy'))
      await expect(page.locator('.cpk-hint')).toContainText('read that')
      await field.fill('nope')
      await field.press('Enter')
      await field.fill('zzz')
      await tap(page.locator('.cpk-format'))
      await expect(page.getByRole('option', { name: 'RGB' }).or(page.getByRole('menuitemradio', { name: 'RGB' })).first()).toBeVisible()
      await ctx.close()
    })
  }

  test('on a touch tablet every control in it is 44px tall, and its heading fits', async ({ browser }) => {
    for (const [width, height] of [[768, 1024], [1024, 768]]) {
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true })
      const page = await ctx.newPage()
      await go(page, '/create/contrast?fg=8A8A8A&bg=FFFFFF')
      await page.locator('.cc-pick button').filter({ hasText: 'Background' }).tap()
      await page.getByRole('button', { name: 'Pick background colour' }).tap()
      await expect(page.locator('.cpk-hue')).toBeVisible()
      const short = await page.locator('.cc-pop').evaluate((el) => [...el.querySelectorAll('button, input')].filter((n) => n.offsetHeight && n.offsetHeight < 44).map((n) => `${n.className} ${n.offsetHeight}`))
      expect(short, `under 44px at ${width}`).toEqual([])
      const name = page.locator('.cpk-head-name')
      expect(await name.evaluate((n) => n.scrollWidth - n.clientWidth), `heading cut at ${width}`).toBe(0)
      await ctx.close()
    }
  })

  test('on the shortest phone both rows of preset colours stay in view beside a message', async ({ page }) => {
    watch(page, 'someone who mistypes a colour on a small phone')
    await page.setViewportSize({ width: 320, height: 568 })
    await go(page, '/create/contrast')
    await page.locator('.cc-phone-actions button').filter({ hasText: 'Text' }).click()
    await page.getByRole('button', { name: 'Pick text colour' }).click()
    const field = page.locator('.cpk-hex')
    await field.fill('banana!')
    await field.press('Enter')
    const hint = page.locator('.cpk-hint')
    await expect(hint).toContainText('read that')
    await expect(page.locator('.cpk-swatches button').last()).toBeInViewport({ ratio: 1 })
    const [f, h, tools] = [await field.boundingBox(), await hint.boundingBox(), await page.locator('.cpk-tools').boundingBox()]
    expect(h.y, 'the message is under its field').toBeGreaterThanOrEqual(f.y + f.height)
    expect(tools.y, 'and above the tools').toBeGreaterThanOrEqual(h.y + h.height)
  })

  test('beside the sliders its heading fits next to the ratio', async ({ page }) => {
    watch(page, 'someone changing the background on a computer')
    for (const [width, height] of [[1440, 900], [768, 1024]]) {
      await page.setViewportSize({ width, height })
      await go(page, '/create/contrast?fg=000000&bg=FFFFFF')
      await page.locator('.cc-pick button').filter({ hasText: 'Background' }).click()
      await page.getByRole('button', { name: 'Pick background colour' }).click()
      const name = page.locator('.cpk-head-name')
      await expect(name).toHaveText('Background')
      expect(await name.evaluate((n) => n.scrollWidth - n.clientWidth), `heading cut at ${width}`).toBe(0)
      await page.keyboard.press('Escape')
      await expect(name).toHaveCount(0)
    }
  })
})

test.describe('taking the result away', () => {
  test('Copy result, Copy CSS, Copy link and Copy codes put the right text on the clipboard', async ({ page, context }) => {
    watch(page, 'someone pasting the result into a ticket')
    await clipboard(page)
    await go(page, '/create/contrast?fg=767676&bg=FFFFFF')
    await more(page).click()
    await menuItem(page, 'Copy result').click()
    expect(await lastCopy(page)).toBe('Text #767676 on background #FFFFFF\nContrast 4.54:1 (WCAG 2.2)\nNormal text, AA 4.5:1: Pass\nNormal text, AAA 7:1: Fail\nLarge text, AA 3:1: Pass\nLarge text, AAA 4.5:1: Pass\nUI components and graphics, AA 3:1: Pass')
    await more(page).click()
    await menuItem(page, 'Copy CSS').click()
    expect(await lastCopy(page)).toBe('--color-text: #767676;\n--color-background: #FFFFFF; /* 4.54:1, WCAG 2.2 AA for normal text */')
    await page.getByRole('button', { name: 'Copy codes' }).click()
    expect(await lastCopy(page)).toBe('Text #767676\nBackground #FFFFFF')
    await expect(page.locator('.toast.show')).toContainText('Copied text #767676 and background #FFFFFF')
    await page.getByRole('button', { name: 'Copy link' }).click()
    const link = await lastCopy(page)
    expect(new URL(link).search).toBe('?fg=767676&bg=FFFFFF')
    const other = await context.newPage()
    await go(other, link)
    await expectPair(other, '#767676', '#FFFFFF')
  })
})

test.describe('fixes', () => {
  test('a fix for either side passes the target and leaves the other side alone', async ({ page }) => {
    watch(page, 'a designer taking the offered fix')
    for (const [which, index] of [['text', 0], ['background', 1]]) {
      await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF')
      await expect(page.locator('.cc-fixes-sec h2')).toHaveText('Change one colour to reach 4.5:1')
      await page.locator('.cc-fix-use').nth(index).click()
      const fg = await (await side(page, 'text')).inputValue()
      const bg = await (await side(page, 'background')).inputValue()
      expect(ratioOf(fg, bg), `${which} fix`).toBeGreaterThanOrEqual(4.5)
      expect(which === 'text' ? bg : fg).toBe(which === 'text' ? '#FFFFFF' : '#9CA3AF')
      await expect(results(page).first()).toHaveText('Pass')
    }
  })

  test('a pair with one dark and one saturated colour is offered two fixes, each painted as promised', async ({ page }) => {
    watch(page, 'a designer fixing a green button label')
    await go(page, '/create/contrast?fg=000099&bg=009900')
    await expect(big(page)).toHaveText('3.8:1')
    const rows = page.locator('.cc-fix')
    await expect(rows).toHaveCount(2)
    const offered = (await rows.locator('small').allTextContents()).map((t) => t.trim())
    expect(ratioOf(offered[0], '#009900')).toBeGreaterThanOrEqual(4.5)
    expect(ratioOf('#000099', offered[1])).toBeGreaterThanOrEqual(4.5)
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(offered[0].slice(i, i + 2), 16))
    expect(b, `the text fix ${offered[0]} is still blue`).toBeGreaterThan(Math.max(r, g))
    const painted = await rows.locator('.cc-fix-chip').evaluateAll((els) => {
      const hex = (c) => '#' + c.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase()
      return els.map((el) => [hex(getComputedStyle(el).color), hex(getComputedStyle(el).backgroundColor)])
    })
    expect(painted).toEqual([[offered[0], '#009900'], ['#000099', offered[1]]])
  })

  test('two greys a step apart are still offered a way out', async ({ page }) => {
    await go(page, '/create/contrast?fg=808080&bg=7F7F7F')
    await expect(page.locator('.cc-fixes-sec h2')).toHaveText('Change one colour to reach 4.5:1')
    await expect(page.locator('.cc-fix')).toHaveCount(2)
  })

  test('the fixes aim at the next level missed, and stop once AAA is met', async ({ page }) => {
    await go(page, '/create/contrast?fg=FF0000&bg=FFFFFF')
    await expect(page.locator('.cc-fixes-sec h2')).toHaveText('Change one colour to reach 4.5:1')
    await expect(page.locator('.cc-fix-use').first()).toBeVisible()
    await go(page, '/create/contrast?fg=767676&bg=FFFFFF')
    await expect(page.locator('.cc-fixes-sec h2')).toHaveText('Change one colour to reach 7:1')
    await go(page, '/create/contrast?fg=000000&bg=FFFFFF')
    await expect(results(page).first()).toHaveText('Pass')
    await expect(page.locator('.cc-fixes-sec')).toHaveCount(0)
  })

  test('a palette colour fix can be applied to the palette, and both Undos put it back', async ({ page }) => {
    watch(page, 'a designer fixing a palette colour')
    await seed(page, NINE)
    await go(page, '/create/contrast?fg=F59E0B&bg=F7F7F4')
    const row = page.locator('.cc-fix').first()
    // A palette colour's row says which side it changes on its second line.
    await expect(row.locator('small')).toHaveText(/^Text #[0-9A-F]{6}$/i)
    const hex = await fixHex(row)
    const apply = async () => {
      await row.getByRole('button', { name: /^More for #/ }).click()
      await menuItem(page, 'Apply to palette').click()
      await expect.poll(async () => (await stored(page))[1]).toBe(hex)
      await expect(await side(page, 'text')).toHaveValue(hex)
    }
    await apply()
    await page.locator('.toast.show .toast-action').click()
    await expect.poll(() => stored(page)).toEqual(NINE)
    await expect(await side(page, 'text')).toHaveValue('#F59E0B')
    await apply()
    await page.getByRole('group', { name: 'Contrast Checker actions' }).getByRole('button', { name: 'Undo' }).click()
    await expect.poll(() => stored(page)).toEqual(NINE)
    await expect(await side(page, 'text')).toHaveValue('#F59E0B')
  })

  test('a typed colour with no palette column is offered Use and Copy, never Apply', async ({ page }) => {
    await clipboard(page)
    await seed(page, NINE)
    await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF')
    const row = page.locator('.cc-fix').first()
    const hex = (await row.locator('small').textContent()).trim()
    await expect(row.getByRole('button', { name: /^Use #/ })).toBeVisible()
    await expect(row.getByRole('button', { name: /^More for #/ })).toHaveCount(0)
    await row.getByRole('button', { name: `Copy ${hex}`, exact: true }).click()
    expect(await lastCopy(page)).toBe(hex)
    await expect(page.getByRole('button', { name: /Apply to palette/ })).toHaveCount(0)
  })
})

test.describe('palette and hand-off', () => {
  test('with a palette and no pair in the address it opens on the worst failing pair, kept on reload', async ({ page }) => {
    watch(page, 'a designer opening the checker on a palette with weak pairs')
    await seed(page)
    await go(page, '/create/contrast')
    // Primary on the darkest colour, 1.75:1, is the weakest pair of this palette.
    await expectPair(page, '#1E3A8A', '#0B1220')
    await expect.poll(() => [query(page).fg, query(page).bg]).toEqual(['1E3A8A', '0B1220'])
    await page.reload()
    await expectPair(page, '#1E3A8A', '#0B1220')
    await page.getByRole('button', { name: 'Start from' }).click()
    const dialog = page.getByRole('dialog', { name: 'Start from' })
    for (const hex of [...PALETTE, '#FFFFFF', '#0B0C0E']) await expect(dialog.locator(`.cc-swatch[aria-label$=", ${hex}"]`)).toHaveCount(1)
    await expect(dialog.getByRole('heading', { name: 'Your palette' })).toBeVisible()
    // The pairs are named by the palette's own roles.
    await expect(dialog.locator('.cc-pair').first()).toContainText(/Primary|Secondary|Accent|Subtle|Deep/)
  })

  test('Check contrast from the Palette Builder keeps the pair, the role names and the way back', async ({ page }) => {
    watch(page, 'a designer checking a palette and going back to it')
    await seed(page)
    await go(page, '/create/palette')
    await expect(page.locator('.pal-col')).toHaveCount(PALETTE.length)
    const panel = await openPaletteTools(page)
    await panel.getByRole('menuitem', { name: 'Check contrast' }).or(panel.getByRole('button', { name: 'Check contrast' })).first().click()
    await expect(page).toHaveURL(/from=palette/)
    expect(query(page)).toMatchObject({ fg: '0B1220', bg: 'F7F7F4', fgRole: 'deep', bgRole: 'subtle' })
    await expect(page.locator('.cc-pick-role')).toHaveCount(2)
    const roles = await page.locator('.cc-pick-role').allTextContents()
    await page.setViewportSize({ width: 768, height: 1024 })
    await expect(page.locator('.cc-verdict-roles')).toBeVisible()
    await expect(page.locator('.cc-verdict-roles')).toHaveText(`${roles[0]} on ${roles[1].toLowerCase()}`)
    await page.reload()
    await expectPair(page, '#0B1220', '#F7F7F4')
    await expect(root(page)).toHaveAttribute('data-fg-role', 'deep')
    await page.getByRole('link', { name: 'Back to palette' }).click()
    await expect(page).toHaveURL(/\/create\/palette$/)
    expect(await stored(page)).toEqual(PALETTE)
  })

  test('a palette column opens its own colour, as text when dark and as the background when light', async ({ page }) => {
    await seed(page)
    const check = async (name) => {
      await go(page, '/create/palette')
      await page.getByRole('group', { name: new RegExp(`^${name} #`) }).getByRole('button', { name: new RegExp(`^Options for ${name}`) }).click()
      await colourMenu(page).getByRole('menuitem', { name: 'Check contrast' }).click()
      await expect(page).toHaveURL(/\/create\/contrast\?/)
    }
    await check('Primary')
    await expectPair(page, '#1E3A8A', '#F7F7F4')
    await check('Secondary')
    await expectPair(page, '#0B0C0E', '#F59E0B')
  })

  test('an 8th colour handed off is still named', async ({ page }) => {
    await seed(page, NINE)
    await go(page, '/create/contrast?fg=7C2D12&bg=FFFFFF&from=palette&fgRole=alt-3&bgRole=canvas')
    await expect(root(page)).toHaveAttribute('data-fg-role', 'alt-3')
    await expect(page.locator('#cc-pick-text .cc-pick-role')).toBeVisible()
  })

  test('a forged role is ignored, with a palette and without one, and no palette is claimed without one', async ({ page }) => {
    const forged = '/create/contrast?fg=A78BFA&bg=E5E7EB&from=palette&fgRole=primary&bgRole=secondary'
    await go(page, forged)
    await expect(page.locator('.cc-pick-role, .cc-verdict-roles')).toHaveCount(0)
    await expect(root(page)).not.toHaveAttribute('data-fg-role', /./)
    await page.getByRole('button', { name: 'Start from' }).click()
    await expect(page.getByRole('dialog', { name: 'Start from' }).getByRole('heading', { name: 'Sample colours' })).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Start from' })).not.toContainText('Your palette')
    await page.keyboard.press('Escape')
    await more(page).click()
    await expect(menuItem(page, 'Copy result')).toBeVisible()
    await expect(page.getByRole('menuitemcheckbox', { name: 'Use palette colours in Preview' })).toHaveCount(0)
    await seed(page)
    await page.evaluate(() => sessionStorage.clear())
    await go(page, forged)
    await expect(page.locator('.cc-pick-role, .cc-verdict-roles')).toHaveCount(0)
  })

  test('swatches and pairs are picked from Start from by keyboard, which is modal', async ({ page }) => {
    watch(page, 'a keyboard user starting from the palette')
    await seed(page)
    await go(page, '/create/contrast?fg=112233&bg=EEDDCC')
    const opener = page.getByRole('button', { name: 'Start from' })
    const dialog = page.getByRole('dialog', { name: 'Start from' })
    await opener.click()
    await expectModal(page, dialog, opener)
    // A swatch sets the side chosen in the dialog, and only that side.
    await opener.click()
    await dialog.getByRole('group', { name: 'Swatches change the' }).getByRole('button', { name: 'Background' }).click()
    await dialog.getByRole('button', { name: /, #F59E0B$/ }).click()
    await expectPair(page, '#112233', '#F59E0B')
    for (const key of ['Enter', 'Space']) {
      await opener.click()
      const pair = dialog.locator('.cc-pair[aria-pressed="false"]').first()
      const want = (await pair.getAttribute('aria-label')).match(/, ([\d.]+) to 1/)[1]
      await pair.focus()
      await page.keyboard.press(key)
      await expect(dialog).toHaveCount(0)
      await expect(verdictLine(page)).toContainText(`${want}:1.`)
      // The chosen pair is what the address holds, and what a reload shows.
      const chosen = [await (await side(page, 'text')).inputValue(), await (await side(page, 'background')).inputValue()]
      await expect.poll(() => [query(page).fg, query(page).bg]).toEqual(chosen.map((c) => c.slice(1)))
      await page.reload()
      await expectPair(page, ...chosen)
    }
  })
})

test.describe('typing and swapping', () => {
  test('Swap exchanges the colours and swaps back', async ({ page }) => {
    await go(page, '/create/contrast?fg=112233&bg=EEDDCC')
    const swap = page.getByRole('button', { name: 'Swap text and background' })
    const ratio = await verdictLine(page).textContent()
    await swap.click()
    await expectPair(page, '#EEDDCC', '#112233')
    await expect(verdictLine(page)).toHaveText(ratio)
    await swap.click()
    await expectPair(page, '#112233', '#EEDDCC')
  })

  test('half typed stays quiet, a wrong code is named and kept, Escape restores, and rgb, hsl and names are read', async ({ page }) => {
    watch(page, 'someone typing a colour by hand')
    await go(page, '/create/contrast')
    const field = await side(page, 'text')
    const hint = page.locator('#cc-fg-hint')
    await field.fill('#6B')
    await expect(hint).toHaveText('')
    await expect(field).toHaveAttribute('aria-invalid', 'false')
    await field.fill('#GGGGGG')
    await expect(hint).toHaveText('Try #1A2B3C, rgb() or a name.')
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await field.blur()
    await expect(hint).toHaveText('“#GGGGGG” is not a colour. Try #1A2B3C, rgb() or a name.')
    await expect(field).toHaveValue('#GGGGGG')
    await field.focus()
    await field.press('Escape')
    await expect(field).toHaveValue('#6B7280')
    await expect(hint).toHaveText('')
    for (const [typed, hex] of [['rgb(17, 34, 51)', '#112233'], ['hsl(0, 100%, 50%)', '#FF0000'], ['rebeccapurple', '#663399']]) {
      await field.fill(typed)
      await field.press('Enter')
      await expect(field).toHaveValue(hex)
      await expect(field).toBeFocused()
      await expect(hint).toHaveText('')
    }
    await field.fill('#abc')
    await field.blur()
    await expect(field).toHaveValue('#AABBCC')
  })
})

test.describe('the page itself', () => {
  test('its own text is AA in light and dark while the pair fails, dialogs included', async ({ browser }) => {
    for (const theme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      await ctx.addInitScript((t) => { localStorage.setItem('vs-t', t) }, theme)
      const page = await ctx.newPage()
      await seed(page)
      await go(page, '/create/contrast?fg=EEEEEE&bg=FFFFFF')
      await expect(page.locator('.cc-fix').first()).toBeVisible()
      expect(await faintText(page, '.cc'), `${theme} page`).toEqual([])
      await page.getByRole('button', { name: 'Start from' }).click()
      await expect(page.locator('.cc-start-dialog')).toBeVisible()
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getComputedTiming().endTime === Infinity))
      expect(await faintText(page, '.cc-start-dialog'), `${theme} Start from`).toEqual([])
      await ctx.close()
    }
  })

  test('no page scroll and one toolbar row at tablet and desktop, and the height holds across pairs', async ({ page }) => {
    watch(page, 'someone on a tablet or laptop')
    await seed(page)
    for (const [width, height] of TABLET_DESK) {
      await page.setViewportSize({ width, height })
      for (const pair of ['fg=EEEEEE&bg=FFFFFF', 'fg=000000&bg=FFFFFF']) {
        await go(page, `/create/contrast?${pair}`)
        const at = await page.evaluate(() => ({
          extra: document.documentElement.scrollHeight - innerHeight,
          wide: document.documentElement.scrollWidth - innerWidth,
          stage: document.querySelector('.cc-stage').getBoundingClientRect().height,
          rows: new Set([...document.querySelectorAll('.cc .tf-bar > :is(a, button)')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => Math.round((b.getBoundingClientRect().top + b.getBoundingClientRect().bottom) / 20))).size,
          cut: (() => {
            const s = document.querySelector('.cc-stage')
            const b = s.getBoundingClientRect()
            return [...s.querySelectorAll('.cc-sample > div')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > b.right + 1 || r.left < b.left - 1 || (s.tabIndex !== 0 && r.bottom > b.bottom + 1) }).map((e) => e.className)
          })(),
        }))
        expect(at, `${width}x${height} ${pair}`).toMatchObject({ extra: 0, wide: 0, rows: 1, cut: [] })
        expect(at.stage).toBeGreaterThanOrEqual(280)
      }
    }
  })

  test('phones: no sideways scroll, no page scroll, the sample is seen, the dock keeps its words', async ({ browser }) => {
    for (const [width, height] of [[320, 640], [360, 640], [390, 844], [430, 746], [480, 800], [640, 900]]) {
      const { ctx, page } = await phone(browser, width, height)
      await clipboard(page)
      await seed(page)
      await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF&from=palette')
      const at = await page.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect()
        const tabs = document.querySelector('.pnav-tabs')
        return {
          extra: document.documentElement.scrollHeight - innerHeight,
          wide: document.documentElement.scrollWidth - innerWidth,
          stage: r('.cc-stage').height,
          covered: r('.cc-phone-actions').bottom - (tabs && tabs.checkVisibility() ? tabs.getBoundingClientRect().top : innerHeight),
          offside: [...document.querySelectorAll('.cc :is(.tf-bar, .cc-phone-actions) > *, .cc-details')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + 0.5 || b.left < -0.5) }).map((e) => e.className),
          clipped: [...document.querySelectorAll('.cc-phone-actions :is(button, .cc-pick-code)')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
          rows: new Set([...document.querySelectorAll('.cc .tf-bar > :is(a, button)')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => Math.round((b.getBoundingClientRect().top + b.getBoundingClientRect().bottom) / 20))).size,
        }
      })
      expect(at, `${width}x${height}`).toMatchObject({ extra: 0, wide: 0, offside: [], clipped: [], rows: 1 })
      expect(at.covered, `${width}x${height} dock under the tab bar`).toBeLessThanOrEqual(1)
      expect(at.stage, `${width}x${height} sample height`).toBeGreaterThanOrEqual(180)
      expect(await unseen(page, ['.cc-ratio-num', '.cc-sample-large', '#cc-pick-text', '#cc-pick-background', '.cc-copy-codes']), `${width}x${height} on screen at arrival`).toEqual([])
      const gaps = await page.locator('.cc-phone-actions > button').evaluateAll((els) => els.slice(1).map((e, i) => e.getBoundingClientRect().left - els[i].getBoundingClientRect().right))
      expect(gaps.length).toBe(2)
      expect(Math.min(...gaps), `${width}x${height} dock controls too close`).toBeGreaterThanOrEqual(3.5)
      await page.locator('.cc-copy-codes').click()
      await expect(page.locator('.toast.show')).toBeVisible()
      await expect.poll(() => page.evaluate(() => document.querySelector('.toast.show').getBoundingClientRect().bottom - document.querySelector('.cc-phone-actions').getBoundingClientRect().top), `${width}x${height} toast over the dock`).toBeLessThanOrEqual(1)
      await ctx.close()
    }
  })

  test('very short screens: the number is seen on arrival, nothing is cut sideways and the dock can be reached', async ({ browser }) => {
    for (const [width, height, scrolls] of [[320, 568, false], [390, 450, true], [844, 390, true]]) {
      const { ctx, page } = await phone(browser, width, height)
      await seed(page)
      await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF')
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}x${height} sideways`).toBe(0)
      if (!scrolls) expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `${width}x${height} page scroll`).toBeLessThanOrEqual(0)
      expect(await unseen(page, ['.cc-ratio-num']), `${width}x${height}`).toEqual([])
      const last = width <= 767 ? page.locator('.cc-copy-codes') : page.locator('.cc-levels')
      await last.scrollIntoViewIfNeeded()
      await last.click({ trial: true })
      await ctx.close()
    }
  })

  test('The size labels name both limits over the field and button, and says which the pair misses at every width', async ({ browser, page }) => {
    const caption = (p) => p.locator('.cc-sample-form .cc-cap')
    // 2.54:1 misses both limits, 4.47:1 only the one for words, 18.88:1 neither.
    for (const [fg, tail] of [['9CA3AF', '. Fails'], ['777777', '. Words fail'], ['111111', '']]) {
      const { ctx, page: small } = await phone(browser)
      await go(small, `/create/contrast?fg=${fg}&bg=FFFFFF`)
      await expect(caption(small), fg).toHaveText(`Edges need 3:1, words 4.5:1${tail}`)
      await go(page, `/create/contrast?fg=${fg}&bg=FFFFFF`)
      await expect(caption(page), `${fg} on a desktop`).toHaveText(`Edges need 3:1, words 4.5:1${tail}`)
      await ctx.close()
    }
  })

  // The wait More starts when its menu closes is for focus that was never handed on. Once it has been, More leaves it alone.
  test('focus that has moved on from the More menu is not pulled back to it', async ({ page }) => {
    await go(page, '/create/contrast')
    await expect(root(page)).toBeVisible()
    const landed = await page.evaluate(async () => {
      const wait = (ms) => new Promise((done) => { setTimeout(done, ms) })
      const until = async (ready) => { for (let i = 0; i < 1000 && !ready(); i += 1) await wait(5) }
      const named = (name) => [...document.querySelectorAll('button')].find((b) => b.checkVisibility() && (b.getAttribute('aria-label') || b.textContent.trim()) === name)
      const more = named('More')
      more.focus()
      more.click()
      await until(() => document.activeElement.closest('[role="menu"]'))
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await until(() => more.getAttribute('aria-expanded') === 'false')
      const back = document.activeElement === more
      named('Preview').focus()
      named('Preview').blur()
      await wait(400)
      return { back, end: document.activeElement === document.body ? 'nothing' : document.activeElement.getAttribute('aria-label') }
    })
    expect(landed).toEqual({ back: true, end: 'nothing' })
  })
  test('Tab and Shift+Tab close the More menu, Escape returns focus to More', async ({ page }) => {
    for (const [width, height] of [[390, 664], [1440, 900]]) {
      await page.setViewportSize({ width, height })
      await go(page, '/create/contrast')
      for (const key of ['Tab', 'Shift+Tab', 'Escape']) {
        await more(page).focus()
        await page.keyboard.press('Enter')
        await expect(page.getByRole('menu')).toBeVisible()
        await page.keyboard.press(key)
        await expect(page.getByRole('menu')).toHaveCount(0)
        await expect(more(page)).toHaveAttribute('aria-expanded', 'false')
        if (key === 'Escape') await expect(more(page)).toBeFocused()
        else await expect(more(page)).not.toBeFocused()
      }
    }
  })

  test('phone controls are 44px: page, details, edit panel, More and Start from', async ({ browser }) => {
    for (const width of [320]) {
      const narrow = await phone(browser, width, 640)
      await seed(narrow.page)
      await go(narrow.page, '/create/contrast?fg=9CA3AF&bg=FFFFFF&from=palette')
      expect(await smallTargets(narrow.page, '.cc'), `page at ${width}`).toEqual([])
      await narrow.ctx.close()
    }
    const { ctx, page } = await phone(browser, 390)
    await seed(page)
    await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF&from=palette')
    expect(await smallTargets(page, '.cc'), 'page').toEqual([])
    await page.locator('.cc-details').click()
    expect(await smallTargets(page, '.cc'), 'details panel').toEqual([])
    await page.getByRole('button', { name: 'Done' }).click()
    await page.locator('#cc-pick-text').click()
    expect(await smallTargets(page, '.cc .tf-panel-h'), 'edit panel head').toEqual([])
    const sizes = await page.locator('#cc-fg').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    expect(sizes, 'under 16px the phone zooms on focus').toBeGreaterThanOrEqual(16)
    await page.getByRole('button', { name: 'Done' }).click()
    await page.getByRole('button', { name: 'Start from' }).click()
    expect(await smallTargets(page, '.cc-start-dialog'), 'Start from').toEqual([])
    await ctx.close()
  })

  test('phone Details and edit panels are named, take focus, and Escape or Done returns it', async ({ browser }) => {
    const { ctx, page } = await phone(browser)
    await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF')
    await page.locator('.cc-details').click()
    await expect(page.getByRole('region', { name: 'Fails every WCAG check' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Done' })).toBeFocused()
    await expect(page.locator('.cc-check')).toHaveCount(5)
    await page.keyboard.press('Escape')
    await expect(page.locator('#cc-details')).toBeFocused()
    await page.locator('#cc-pick-background').click()
    await expect(page.getByRole('region', { name: 'Background' })).toBeVisible()
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(page.locator('#cc-pick-background')).toBeFocused()
    await ctx.close()
  })

  test('a colour changed in a phone panel is still in the address after it closes', async ({ browser }) => {
    const { ctx, page } = await phone(browser)
    await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF')
    await page.locator('.cc-details').click()
    await page.getByRole('button', { name: /^Use #[0-9A-F]{6} for the text/ }).click()
    await expect.poll(() => query(page).fg).not.toBe('9CA3AF')
    const chosen = query(page).fg
    await page.getByRole('button', { name: 'Done' }).click()
    await page.waitForTimeout(500) // the panel's own history step back lands after it has gone
    expect(query(page).fg).toBe(chosen)
    await ctx.close()
  })

  test('phone More menu: first item focused, arrows wrap, Escape returns focus to More', async ({ browser }) => {
    const { ctx, page } = await phone(browser)
    await go(page, '/create/contrast')
    await more(page).focus()
    await page.keyboard.press('Enter')
    const first = menuItem(page, 'Copy result')
    await expect(first).toBeFocused()
    await expect(menuItem(page, 'Preview'), 'Preview is on the toolbar here').toHaveCount(0)
    await page.keyboard.press('ArrowUp')
    await expect(menuItem(page, 'Send feedback')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(first).toBeFocused()
    await expect(menuItem(page, 'Copy link')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(first).toHaveCount(0)
    await expect(more(page)).toBeFocused()
    await ctx.close()
  })

  test('phone colour picker sits above the tab bar, with a 24px hue slider and the result in its heading', async ({ browser }) => {
    const { ctx, page } = await phone(browser)
    await go(page, '/create/contrast?fg=767676&bg=FFFFFF')
    await page.locator('#cc-pick-text').click()
    await page.getByRole('button', { name: 'Pick text colour' }).click()
    const pop = page.locator('.cc-pop')
    await expect(pop).toBeVisible()
    await expect(pop.locator('.cc-picker-result')).toContainText('4.54:1')
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getComputedTiming().endTime === Infinity))
    const at = await page.evaluate(() => {
      const box = document.querySelector('.cc-pop').getBoundingClientRect()
      const tabs = document.querySelector('.pnav-tabs')
      const hue = [...document.querySelectorAll('.cc-pop :is(input[type="range"], [role="slider"])')].filter((e) => /hue/i.test(e.getAttribute('aria-label') || e.className))[0]
      return { over: box.bottom - (tabs && tabs.checkVisibility() ? tabs.getBoundingClientRect().top : innerHeight), hue: hue?.getBoundingClientRect().height }
    })
    expect(at.over).toBeLessThanOrEqual(1)
    expect(at.hue).toBeGreaterThanOrEqual(24)
    await ctx.close()
  })

  test('the sample and the result are named and add no headings of their own', async ({ page }) => {
    await go(page, '/create/contrast?fg=112233&bg=EEDDCC')
    await expect(page.getByRole('region', { name: /#112233 text on #EEDDCC, [\d.]+ to 1/ })).toBeVisible()
    await expect(page.getByRole('complementary', { name: 'Contrast result' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: 'Contrast Checker' })).toHaveCount(1)
    await expect(page.locator('.cc-stage :is(h1,h2,h3,h4,h5,h6)')).toHaveCount(0)
  })
})

test.describe('Preview', () => {
  test('it is modal, shows all five scenes with a legend that agrees, and returns focus', async ({ page }) => {
    watch(page, 'a designer previewing a pair')
    await go(page, '/create/contrast?fg=777777&bg=FFFFFF')
    const opener = page.getByRole('group', { name: 'Contrast Checker actions' }).getByRole('button', { name: 'Preview', exact: true })
    const dialog = page.getByRole('dialog', { name: 'Contrast preview' })
    await opener.click()
    await expect(dialog.getByRole('tab')).toHaveCount(5)
    for (let i = 0; i < 5; i += 1) {
      await dialog.getByRole('tab').nth(i).click()
      await expect(dialog.getByRole('tab').nth(i)).toHaveAttribute('aria-selected', 'true')
      await expect.poll(() => dialog.locator('.tp-stage').evaluate((s) => s.getBoundingClientRect().height > 200 && s.innerText.trim().length > 20)).toBe(true)
      await expect(dialog.locator('.ps-flag')).toContainText('4.4:1')
      // At 4.47:1 every scene has a job that fails and one that passes.
      await expect(dialog.locator('.ctd-lg-f').first()).toHaveText('Fail')
      await expect(dialog.locator('.ctd-lg-p').first()).toHaveText('Pass')
    }
    const over = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    expect(over).toBe(0)
    // The preview holds Tab inside itself; it does not make the page inert.
    await expectModal(page, dialog, opener, { behind: false })
  })

  test('on a phone it opens from the toolbar, Escape returns focus to Preview', async ({ browser }) => {
    const { ctx, page } = await phone(browser)
    await go(page, '/create/contrast')
    const opener = page.getByRole('button', { name: 'Preview', exact: true })
    await opener.click()
    const dialog = page.getByRole('dialog', { name: 'Contrast preview' })
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(opener).toBeFocused()
    await ctx.close()
  })

  test('with reduced motion nothing animates when panels and dialogs open', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await go(page, '/create/contrast')
    const moving = () => page.evaluate(() => document.getAnimations()
      .filter((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 100)
      .map((a) => `${a.animationName || a.transitionProperty} on ${a.effect.target?.className}`))
    for (const name of ['Start from', 'What the levels mean', 'Preview']) {
      await page.getByRole('button', { name, exact: true }).click()
      await expect(page.getByRole('dialog').first()).toBeVisible()
      expect(await moving(), name).toEqual([])
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
    await ctx.close()
  })
})

test.describe('the phone dock', () => {
  // BREAK: take var(--tf-kb) out of the frame height in tool-frame.css.
  test('the keyboard does not cover the field being typed in, and the dock comes back', async ({ browser }) => {
    const { ctx, page } = await phone(browser)
    // Headless Chromium has no on-screen keyboard: a visual viewport the test can shrink stands in.
    await page.addInitScript(() => {
      const fake = new EventTarget()
      let lost = 0
      Object.defineProperties(fake, { height: { get: () => window.innerHeight - lost }, width: { get: () => window.innerWidth }, scale: { get: () => 1 }, offsetTop: { get: () => 0 }, offsetLeft: { get: () => 0 } })
      Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => fake })
      window.__keyboard = (px) => { lost = px; fake.dispatchEvent(new Event('resize')) }
    })
    await go(page, '/create/contrast?fg=767676&bg=FFFFFF')
    const field = await side(page, 'text')
    await field.tap()
    await page.evaluate(() => window.__keyboard(300))
    const bottom = (locator) => locator.evaluate((el) => el.getBoundingClientRect().bottom)
    await expect.poll(() => bottom(field), 'the field is under the keyboard').toBeLessThanOrEqual(844 - 300)
    await expect.poll(() => bottom(page.getByRole('button', { name: 'Done' })), 'Done is under the keyboard').toBeLessThanOrEqual(844 - 300)
    await page.evaluate(() => window.__keyboard(0))
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(page.locator('.cc-copy-codes')).toBeInViewport({ ratio: 1 })
    await ctx.close()
  })

  // BREAK: give .cc-phone-actions a z-index above the site sheet.
  test('the tab bar\'s own sheet covers the dock', async ({ browser }) => {
    const { ctx, page } = await phone(browser)
    await go(page, '/create/contrast')
    const dock = await page.locator('.cc-copy-codes').boundingBox()
    await page.locator('.pnav-tabs').getByRole('button', { name: 'You', exact: true }).tap()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    await expect.poll(() => page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.pnav-sheet'), [dock.x + dock.width / 2, dock.y + dock.height / 2]), 'the dock shows through the sheet').toBe(true)
    await ctx.close()
  })
})

test.describe('the More menu on a phone and a desktop', () => {
  const ringed = (page) => page.evaluate(() => {
    const a = document.activeElement
    const paint = getComputedStyle(a)
    return a.matches(':focus-visible') || (paint.outlineStyle !== 'none' && parseFloat(paint.outlineWidth) > 0)
  })

  for (const [kind, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]]) {
    // BREAK: in the shared Menu, move focus to the wrong end on open, or drop the Home and End keys.
    test(`${kind}: Home, End and the arrows reach every row, a tap shows no ring and a tap outside closes it`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: kind === 'phone', hasTouch: kind === 'phone' })
      const page = await ctx.newPage()
      await go(page, '/create/contrast')
      const press = () => (kind === 'phone' ? more(page).tap() : more(page).click())
      await page.evaluate(() => {
        window.__focused = []
        document.addEventListener('focusin', (e) => { if (e.target.closest('[role="menu"]') && e.target.getAttribute('role') !== 'menu') window.__focused.push(e.target.textContent.trim()) })
      })
      await press()
      const rows = page.locator('.v3m [data-menu-row]')
      await expect(rows.first()).toBeVisible()
      // The shared menu keeps focus on itself after a tap or click: no row is picked out, so no ring.
      await expect.poll(() => page.evaluate(() => !!document.activeElement.closest('.v3m') || !!document.activeElement.querySelector('[role="menuitem"]')), 'focus stayed outside the menu').toBe(true)
      expect(await ringed(page), 'a ring after a tap or click').toBe(false)
      expect(await page.evaluate(() => window.__focused.length), 'a row took focus on a tap or click').toBe(0)
      await page.mouse.click(5, height / 2)
      await expect(page.getByRole('menu')).toHaveCount(0)

      await more(page).focus()
      await page.keyboard.press('Enter')
      await expect(rows.first()).toBeFocused()
      expect(await ringed(page), 'no ring after a keyboard open').toBe(true)
      await page.keyboard.press('End')
      await expect(rows.last()).toBeFocused()
      await page.keyboard.press('Home')
      await expect(rows.first()).toBeFocused()
      const count = await rows.count()
      expect(count).toBeGreaterThan(3)
      for (let i = 1; i < count; i += 1) {
        await page.keyboard.press('ArrowDown')
        await expect(rows.nth(i)).toBeFocused()
      }
      await page.keyboard.press('Escape')
      await expect(more(page)).toBeFocused()
      await ctx.close()
    })
  }
})

test.describe('the sample and the result hold still', () => {
  // 21.00, 4.54, 3.03 and 2.32 to 1 on white: one pair for each verdict.
  const FOUR = ['#000000', '#767676', '#949494', '#AAAAAA']
  for (const [width, height] of [[1440, 900], [390, 844], [320, 640]]) {
    test(`at ${width}x${height} no block changes size between verdicts, the number stays inside the sample and nothing is cut`, async ({ browser }) => {
      const isPhone = width < 768
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: isPhone, hasTouch: isPhone })
      const page = await ctx.newPage()
      watch(page, 'someone trying colours one after another')
      await go(page, '/create/contrast')
      const seen = []
      for (const fg of FOUR) {
        for (const [which, value] of [['text', fg], ['background', '#FFFFFF']]) {
          await (await side(page, which)).fill(value)
          // A phone edits in a panel that takes the dock's place until Done.
          if (isPhone) await page.getByRole('button', { name: 'Done' }).click()
        }
        seen.push(await page.evaluate(() => {
          const box = (s) => document.querySelector(s)?.getBoundingClientRect()
          const stage = document.querySelector('.cc-stage')
          const b = stage.getBoundingClientRect()
          const num = box('.cc-ratio-num')
          return {
            sizes: ['.cc-stage', '.cc-verdict', '.cc-tests', '.cc-details'].map((s) => Math.round(box(s)?.height || 0)),
            page: document.documentElement.scrollHeight,
            number: num.top >= b.top && num.left >= b.left && num.right <= b.right && num.bottom <= b.bottom,
            cut: [...stage.querySelectorAll('.cc-sample > div')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > b.right + 1 || r.left < b.left - 1 || (stage.tabIndex !== 0 && r.bottom > b.bottom + 1) }).map((e) => e.className),
          }
        }))
      }
      for (const one of seen) expect(one).toMatchObject({ number: true, cut: [], page: seen[0].page })
      expect(seen[0].sizes[0], 'the sample was measured').toBeGreaterThan(100)
      seen[0].sizes.forEach((size, i) => {
        const all = seen.map((one) => one.sizes[i])
        expect(Math.max(...all) - Math.min(...all), `block ${i} across the four pairs: ${all}`).toBeLessThanOrEqual(1)
      })
      await ctx.close()
    })
  }

  test('the sample is painted in the two colours only, and changing them animates nothing inside it', async ({ page }) => {
    watch(page, 'a designer checking the pair is not corrected')
    await go(page, '/create/contrast')
    await setPair(page, '#777777', '#FFFFFF')
    const animations = await page.evaluate(() => document.getAnimations().filter((a) => a.constructor.name === 'CSSAnimation' && a.effect?.target?.closest?.('.cc-stage')).map((a) => a.animationName))
    expect(animations).toEqual([])
    // The size captions are the page's own words, in black or white, so they are left out.
    const painted = () => page.locator('.cc-stage').evaluate((stage) => {
      const allowed = new Set(['rgb(119, 119, 119)', 'rgb(255, 255, 255)', 'rgba(0, 0, 0, 0)'])
      const wrong = []
      let words = 0
      for (const el of [stage, ...stage.querySelectorAll('*')]) {
        if (el.closest('.cc-cap, .sr-only, svg')) continue
        const s = getComputedStyle(el)
        const found = [['fill', s.backgroundColor], ...(parseFloat(s.borderTopWidth) ? [['edge', s.borderTopColor]] : [])]
        if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) { words += 1; found.push(['text', s.color]) }
        for (const [kind, colour] of found) if (!allowed.has(colour)) wrong.push(`${el.className} ${kind} ${colour}`)
      }
      return { wrong, words: words > 3 }
    })
    await expect.poll(painted).toEqual({ wrong: [], words: true })
  })

  test('Show size labels turns the size captions off and on again', async ({ page }) => {
    await go(page, '/create/contrast?fg=777777&bg=FFFFFF')
    const captions = page.locator('.cc-stage .cc-cap')
    await expect(captions).toHaveCount(4)
    for (const count of [0, 4]) {
      await more(page).click()
      await page.getByRole('menuitemcheckbox', { name: 'Show size labels' }).click()
      await page.keyboard.press('Escape')
      await expect(captions).toHaveCount(count)
    }
  })

  for (const [width, height] of [[1440, 900], [1280, 800], [768, 1024]]) {
    test(`at ${width}x${height} the last thing in the result column can be brought into view without moving the page`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await go(page, '/create/contrast?fg=AAAAAA&bg=FFFFFF')
      const tall = () => page.evaluate(() => document.documentElement.scrollHeight)
      const before = await tall()
      const last = page.getByRole('button', { name: 'What the levels mean' })
      await last.scrollIntoViewIfNeeded()
      await expect(last).toBeInViewport({ ratio: 1 })
      expect(await tall()).toBe(before)
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
    })
  }

  test('the levels dialog stays inside a 320px screen', async ({ browser }) => {
    const { ctx, page } = await phone(browser, 320, 568)
    await go(page, '/create/contrast')
    await more(page).click()
    await menuItem(page, 'What the levels mean').click()
    const dialog = page.getByRole('dialog', { name: 'What the levels mean' })
    await expect(dialog).toBeVisible()
    const out = await dialog.evaluate((d) => ({
      past: [d, ...d.querySelectorAll('p, a')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5 || e.getBoundingClientRect().left < -0.5).map((e) => e.tagName),
      sideways: d.scrollWidth - d.clientWidth,
      page: document.documentElement.scrollWidth - innerWidth,
    }))
    expect(out).toEqual({ past: [], sideways: 0, page: 0 })
    await ctx.close()
  })
})

test.describe('shape and naming', () => {
  test('buttons are pills, the hex field is not, and the result and colour controls are named', async ({ page }) => {
    await go(page, '/create/contrast')
    const bar = page.getByRole('group', { name: 'Contrast Checker actions' })
    await expect(bar).toBeVisible()
    await expect(page.getByRole('complementary', { name: 'Contrast result' }).locator('.cc-check')).toHaveCount(5)
    await expect(page.getByRole('textbox', { name: 'Text colour' })).toHaveCount(1)
    const shapes = await page.locator('.cc').evaluate((host) => [...host.querySelectorAll('.tf-bar button, .cc-fix-use, .cc-copy-codes, input[type="text"]')]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => ({ tag: el.tagName, name: el.getAttribute('aria-label') || el.textContent.trim(), pill: parseFloat(getComputedStyle(el).borderTopLeftRadius) + 0.5 >= Math.min(el.getBoundingClientRect().width, el.getBoundingClientRect().height) / 2 })))
    expect(shapes.filter((s) => s.tag === 'BUTTON').length).toBeGreaterThan(5)
    expect(shapes.filter((s) => s.tag === 'BUTTON' && !s.pill), 'buttons that are not pills').toEqual([])
    expect(shapes.filter((s) => s.tag === 'INPUT' && s.pill), 'fields drawn as pills').toEqual([])
  })
})

test.describe('the whole palette and its fixes', () => {
  const FAILING = '/create/contrast?fg=F59E0B&bg=F7F7F4&from=palette&fgRole=secondary&bgRole=subtle'
  const applyRow = async (page, index) => {
    await page.locator('.cc-fix').nth(index).getByRole('button', { name: /^More for #/ }).click()
    await menuItem(page, 'Apply to palette').click()
    await expect(page.getByRole('menu')).toHaveCount(0)
  }
  const undoOnToast = (page) => page.locator('.toast.show .toast-action')

  test('every colour of a nine-colour palette is a swatch, with white and near black', async ({ page }) => {
    await seed(page, NINE)
    await go(page, '/create/contrast')
    await page.getByRole('button', { name: 'Start from' }).click()
    const swatches = page.getByRole('dialog', { name: 'Start from' }).locator('.cc-swatch')
    await expect(swatches).toHaveCount(NINE.length + 2)
    for (const hex of NINE) await expect(page.locator(`.cc-swatch[aria-label$=", ${hex}"]`)).toBeVisible()
  })

  test('a fix is a step of the colour\'s own tints, and the builder can undo it once applied', async ({ page }) => {
    watch(page, 'a designer fixing Secondary on the page ground')
    await seed(page, NINE)
    await go(page, FAILING)
    const row = page.locator('.cc-fix').first()
    await expect(row.locator('.cc-fix-desc > span')).toHaveText(/^.+\s(50|[1-9]00|950)$/)
    await expect(row.locator('small')).toHaveText(/^Text #[0-9A-F]{6}$/i)
    const hex = await fixHex(row)
    await applyRow(page, 0)
    const back = page.getByRole('link', { name: 'Back to palette' })
    await expect(back).toHaveAttribute('title', 'Back to your palette. 1 change applied.')
    await back.click()
    const second = page.locator('.pal-col').nth(1).locator('.pal-hex').first()
    await expect(second).toHaveText(new RegExp(hex.slice(1), 'i'))
    await page.locator('.plb').getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(second).toHaveText(/F59E0B/i)
  })

  test('two applies and two undos each return the palette as it was', async ({ page }) => {
    await seed(page, NINE)
    await go(page, FAILING)
    for (let round = 0; round < 2; round += 1) {
      await applyRow(page, 0)
      await expect.poll(() => stored(page), `round ${round + 1} applied`).not.toEqual(NINE)
      await undoOnToast(page).click()
      await expect.poll(() => stored(page), `round ${round + 1} undone`).toEqual(NINE)
    }
  })

  test('after two fixes, one Undo takes back the newest only', async ({ page }) => {
    watch(page, 'a designer applying two fixes in a row')
    await seed(page, NINE)
    await go(page, FAILING)
    // The background goes first: the text colour is still the handed-off one, so it can still be applied.
    await applyRow(page, 1)
    await expect.poll(() => stored(page)).not.toEqual(NINE)
    const afterFirst = await stored(page)
    await applyRow(page, 0)
    await expect.poll(() => stored(page)).not.toEqual(afterFirst)
    await undoOnToast(page).click()
    await expect.poll(() => stored(page)).toEqual(afterFirst)
  })
})

test.describe('Preview on arrival', () => {
  const dialogOf = (page) => page.getByRole('dialog', { name: 'Contrast preview' })
  const openPreview = async (page) => {
    await go(page, '/create/contrast?fg=777777&bg=FFFFFF')
    await page.getByRole('group', { name: 'Contrast Checker actions' }).getByRole('button', { name: 'Preview', exact: true }).click()
  }
  for (const [width, height, device] of [[900, 800, 'Phone'], [1024, 768, 'Tablet'], [1180, 820, 'Tablet'], [1279, 800, 'Tablet'], [1280, 800, 'Desktop']]) {
    test(`at ${width}x${height} it opens on ${device}, with the product screens grouped`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openPreview(page)
      const devices = dialogOf(page).getByRole('group', { name: 'Device' })
      await expect(devices.getByRole('button', { name: device })).toHaveAttribute('aria-pressed', 'true')
      await expect(devices.locator('[aria-pressed="true"]')).toHaveCount(1)
      await expect(dialogOf(page).locator('.ps-glabel')).toHaveText(['Product screens', 'Plain pages'])
      for (const scene of ['Sign-up', 'Pricing', 'Alert']) await expect(dialogOf(page).getByRole('tab', { name: new RegExp(`^${scene}`) })).toHaveAccessibleDescription('Product screens')
    })
  }

  test('on a phone the legend is behind a Parts button', async ({ browser }) => {
    const { ctx, page } = await phone(browser)
    await go(page, '/create/contrast?fg=777777&bg=FFFFFF')
    await page.getByRole('button', { name: 'Preview', exact: true }).click()
    const parts = dialogOf(page).getByRole('button', { name: 'Parts', exact: true })
    await expect(parts).toBeVisible()
    await parts.click()
    await expect(page.locator('.ctd-lg').first()).toBeVisible()
    await ctx.close()
  })
})

test.describe('the handle in the colour square', () => {
  for (const [width, height] of [[390, 664], [1440, 900]]) {
    for (const [name, hex, x, y] of [['white', 'FFFFFF', 0, 0], ['black', '000000', 0, 1], ['full red', 'FF0000', 1, 0], ['grey', '808080', 0, null]]) {
      test(`on ${name} at ${width} the whole handle is inside the square`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await go(page, `/create/contrast?fg=1E3A8A&bg=${hex}`)
        await page.locator('#cc-pick-background').click()
        await page.locator('.cc .cc-picker').first().click()
        const pad = page.locator('.cpk-pad')
        await expect(pad).toBeVisible()
        const gap = await pad.evaluate((el) => {
          const p = el.getBoundingClientRect(); const h = el.querySelector('.cpk-pad-thumb').getBoundingClientRect()
          return { left: h.left - p.left, right: p.right - h.right, top: h.top - p.top, bottom: p.bottom - h.bottom }
        })
        for (const edge of Object.values(gap)) expect(edge).toBeGreaterThanOrEqual(0.5)
        // Still in the right corner, not just somewhere inside.
        expect(x ? gap.right : gap.left).toBeLessThanOrEqual(2)
        if (y !== null) expect(y ? gap.bottom : gap.top).toBeLessThanOrEqual(2)
      })
    }
  }
})
