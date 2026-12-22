// CONTRAST CHECKER, SHORT PHONES (CON-05): the two colours can be seen, and the page barely scrolls.
//
// On a phone (<=767 wide) the preview is full or compact by the room left in the small viewport (100svh),
// not by a height breakpoint. Without FULL_PEEK plus the dock under the frame's top it is compact: the sample
// drops its header bar and turns the "More below" band into a round button, and the frame is never shorter than COMPACT_PEEK plus the
// dock. That covers phones up to 840px tall. The floor is 72px of the
// chosen background on screen. What is measured is what a person sees: the part of the first colour block,
// and of its text, that is inside the sample's scroll box, the screen and the space above the preview's dock.
// The frame's own height proves nothing, because a header bar can fill it. 390x844 keeps the header bar, the
// band and a frame of 320px or more, and so does the Preview dialog at any size.
//
// BREAK: set COMPACT_PEEK to 72 in src/pages/ContrastChecker.jsx, or remove the `.cs-top`
// display:none rule from src/styles/pages/contrast.css; colour-block tests fail.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PALETTE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220']
const URL = '/create/contrast?fg=0B0C0E&bg=F59E0B&from=palette&fgRole=near-black&bgRole=secondary'

const open = async (browser, { width, height }, theme, saved) => {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, colorScheme: theme })
  await ctx.addInitScript(([t, colors, withPalette]) => {
    try { localStorage.setItem('vs-t', t) } catch { /* private mode */ }
    if (withPalette) {
      localStorage.setItem('vs-current-design', JSON.stringify({
        palette: { base: colors[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors },
      }))
    }
  }, [theme, PALETTE, saved])
  const page = await ctx.newPage()
  watch(page, `a ${width}x${height} phone, ${theme}, ${saved ? 'saved palette' : 'no palette'}`)
  await go(page, saved ? URL : '/create/contrast?fg=0B0C0E&bg=F59E0B')
  await page.evaluate(() => document.fonts.ready)
  if (width < 768) await expect(page.locator('.cc .ps-dock')).toBeVisible() // the picker row is phone only
  await expect(page.locator('html'), 'the theme under test is applied').toHaveAttribute('data-theme', theme)
  await page.waitForTimeout(150) // frame height is set in a layout effect plus one resize pass
  return { ctx, page }
}

const measure = (page) => page.evaluate(() => {
  const dock = document.querySelector('.cc .ps-dock').getBoundingClientRect()
  const frame = document.querySelector('.cc .cc-frame').getBoundingClientRect()
  return {
    sh: document.documentElement.scrollHeight, ih: window.innerHeight,
    dockTop: dock.top, dockBottom: dock.bottom, dockLeft: dock.left, dockRight: dock.right, iw: window.innerWidth,
    frameH: frame.height,
  }
})

// How much of the sample is on screen: the first colour block's visible height, and whether one whole line
// of its text is. The clip is the sample's scroll box, cut to the screen and to the top of its dock.
const seen = (page) => page.evaluate(() => {
  const stage = document.querySelector('.cc .cc-stage .tp-stage').getBoundingClientRect()
  const dock = document.querySelector('.cc .ps-dock').getBoundingClientRect()
  const top = Math.max(stage.top, 0)
  const bottom = Math.min(stage.bottom, window.innerHeight, dock.top)
  const cell = document.querySelector('.cc .cc-stage .cs-cell').getBoundingClientRect()
  const wholeLine = [...document.querySelectorAll('.cc .cc-stage :is(.cs-t, .cs-h2)')].some((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return [...range.getClientRects()].some((r) => r.width > 0 && r.height > 0 && r.top >= top - 0.5 && r.bottom <= bottom + 0.5)
  })
  return { cell: Math.max(0, Math.min(cell.bottom, bottom) - Math.max(cell.top, top)), wholeLine }
})

const expectColourSeen = async (page, min, when) => {
  await expect.poll(async () => (await seen(page)).cell, { message: `${when}: visible height of the first colour block` }).toBeGreaterThanOrEqual(min - 1)
  expect((await seen(page)).wholeLine, `${when}: one whole line of text is on screen`).toBe(true)
}

// The phone picks its scene from the Previews sheet.
const pickScene = async (page, scene) => {
  await page.locator('.cc .ps-pick').click()
  const sheet = page.getByRole('dialog', { name: 'Previews' })
  await sheet.getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.locator('.cc .cc-frame')).toHaveAttribute('data-scene', scene.toLowerCase())
}

const SHORT = [{ width: 320, height: 640 }, { width: 360, height: 740 }, { width: 390, height: 740 }]

test.describe('Contrast fits short phones', () => {
  for (const vp of SHORT) {
    for (const theme of ['light', 'dark']) {
      for (const saved of [false, true]) {
        test(`${vp.width}x${vp.height} ${theme}, ${saved ? 'with' : 'without'} a saved palette: no scroll, dock in view, colour seen`, async ({ browser }) => {
          const { ctx, page } = await open(browser, vp, theme, saved)
          const m = await measure(page)
          expect(m.sh, `scrollHeight ${m.sh} in innerHeight ${m.ih}`).toBeLessThanOrEqual(m.ih + 1)
          expect(m.dockTop, 'dock top inside the viewport').toBeGreaterThanOrEqual(0)
          expect(m.dockBottom, 'dock bottom inside the viewport').toBeLessThanOrEqual(m.ih + 0.5)
          expect(m.dockLeft).toBeGreaterThanOrEqual(0)
          expect(m.dockRight).toBeLessThanOrEqual(m.iw + 0.5)
          await expectColourSeen(page, vp.width <= 340 ? 72 : 55, 'at first paint')

          // Inputs, ratio and pass/fail are on screen (not just in the DOM).
          for (const sel of ['.cc-hex-input', '.cc-ratio-num', '.cc-ratio-verdict']) {
            const boxes = await page.locator(`.cc ${sel}`).evaluateAll((els) => els
              .map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
              .map((r) => ({ t: r.top, b: r.bottom, l: r.left, r: r.right })))
            expect(boxes.length, `${sel} rendered`).toBeGreaterThan(0)
            for (const b of boxes) {
              expect(b.t, `${sel} top`).toBeGreaterThanOrEqual(0)
              expect(b.b, `${sel} bottom`).toBeLessThanOrEqual(m.ih)
              expect(b.l).toBeGreaterThanOrEqual(0)
              expect(b.r).toBeLessThanOrEqual(m.iw + 0.5)
            }
          }
          await expect(page.locator('.cc .cc-hex-input').first()).toBeVisible()
          await expect(page.locator('.cc .cc-ratio-num')).toBeVisible()
          await expect(page.locator('.cc .cc-ratio-verdict')).toBeVisible()

          const targets = await page.locator('.cc .ps-dock button:visible').evaluateAll((els) => els.map((e) => {
            const r = e.getBoundingClientRect()
            return { name: e.getAttribute('aria-label') || e.textContent.trim(), w: r.width, h: r.height }
          }))
          expect(targets.length, 'dock has buttons').toBeGreaterThan(0)
          for (const t of targets) {
            expect(t.w, `${t.name} width`).toBeGreaterThanOrEqual(43.5)
            expect(t.h, `${t.name} height`).toBeGreaterThanOrEqual(43.5)
          }
          await ctx.close()
        })
      }
    }
  }

  test('320x568 scrolls 40px at most', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 320, height: 568 }, 'light', true)
    const m = await measure(page)
    expect(m.sh - m.ih, `scroll ${m.sh - m.ih}px`).toBeLessThanOrEqual(40)
    await ctx.close()
  })

  // `parts` is the dock's toggle: 'true' is on. 390x701 and 320x780 are taller than 700px and still compact.
  const BOTH = ['true', 'false']
  const COMPACT = [
    ...[{ width: 320, height: 568 }, { width: 320, height: 640 }, { width: 390, height: 450 }]
      .flatMap((vp) => ['Text', 'Form'].map((scene) => ({ vp, scene, parts: BOTH }))),
    { vp: { width: 390, height: 701 }, scene: 'Form', parts: BOTH },
    { vp: { width: 320, height: 780 }, scene: 'Form', parts: BOTH },
    { vp: { width: 390, height: 701 }, scene: 'Text', parts: ['true'] },
  ]
  for (const { vp, scene, parts } of COMPACT) {
    const shown = parts.length > 1 ? 'parts shown or not' : 'parts shown'
    test(`${vp.width}x${vp.height} ${scene}: a block of the two colours and a line of text are on screen, ${shown}`, async ({ browser }) => {
      const { ctx, page } = await open(browser, vp, 'light', true)
      if (scene === 'Form') await pickScene(page, scene)
      // 450 tall is too short for the whole page, so look once the preview has been scrolled to.
      if (vp.height < 500) await page.locator('.cc .cc-frame').evaluate((el) => el.scrollIntoView({ block: 'end' }))

      const toggle = page.locator('.cc .ps-dock .ps-tog')
      for (const pressed of parts) {
        if ((await toggle.getAttribute('aria-pressed')) !== pressed) await toggle.click()
        await expect(toggle).toHaveAttribute('aria-pressed', pressed)
        await expectColourSeen(page, 72, `${scene}, check ${pressed === 'true' ? 'on' : 'off'}`)
        // The header bar is gone, the band takes no row, and the sample is still a named scroll region.
        await expect(page.locator('.cc .cc-stage .cs-top')).toHaveCSS('display', 'none')
        await expect(page.locator('.cc .cc-stage .tp-more-band')).toHaveCSS('position', 'absolute')
        const stage = page.locator('.cc .cc-stage .tp-stage')
        await expect(stage).toHaveAttribute('tabindex', '0')
        await expect(stage).toHaveAttribute('aria-label', /, scrolls$/)
      }
      await ctx.close()
    })
  }

  test('390x844 keeps the header bar, the "More below" band and a 320px frame floor', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 390, height: 844 }, 'light', true)
    const m = await measure(page)
    expect(m.frameH, `frame ${m.frameH}`).toBeGreaterThanOrEqual(320)
    await expect(page.locator('.cc .cc-stage .cs-top')).toBeVisible()
    await expect(page.locator('.cc .cc-stage .tp-more-band')).toBeVisible()
    await ctx.close()
  })

  // The compact rules are for the page's own sample only.
  for (const vp of [{ width: 320, height: 640 }, { width: 390, height: 844 }]) {
    test(`${vp.width}x${vp.height}: every Preview dialog scene keeps its header bar and "More below"`, async ({ browser }) => {
      const { ctx, page } = await open(browser, vp, 'light', true)
      if (vp.width < 360) {
        await page.locator('[data-tool-toolbar]').getByRole('button', { name: 'More', exact: true }).click()
        await page.getByRole('dialog', { name: 'More' }).getByText('Preview on real screens').click()
      } else await page.locator('.cc-preview-btn:visible').click()
      const dialog = page.getByRole('dialog', { name: 'Contrast preview' })
      await expect(dialog).toBeVisible()

      await dialog.locator('.ps-pick').click()
      const names = await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab').allTextContents()
      expect(names.length, 'the dialog lists its scenes').toBeGreaterThanOrEqual(5)
      for (let i = 0; i < names.length; i++) {
        if (i > 0) await dialog.locator('.ps-pick').click()
        await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab').nth(i).click()
        await expect(page.getByRole('dialog', { name: 'Previews' })).toHaveCount(0)
        await expect(dialog.locator('.pg-top'), `${names[i]}: header bar`).toBeVisible()
        await expect(dialog.getByRole('button', { name: 'Scroll the preview down' }), `${names[i]}: More below`).toBeVisible()
      }
      await ctx.close()
    })
  }
})

// The sample's height on screen on arrival: its scroll box, cut to the Details and Copy bar and its own scene row.
const arrival = (page) => page.evaluate(() => {
  const stage = document.querySelector('.cc .cc-stage .tp-stage').getBoundingClientRect()
  const row = document.querySelector('.cc .ps-dock').getBoundingClientRect()
  const bar = document.querySelector('.cc .cc-details').closest('.tl-dock').getBoundingClientRect()
  const field = document.querySelector('.cc .cc-stage .cs-in')?.getBoundingClientRect()
  return { sample: Math.min(stage.bottom, row.top, bar.top) - stage.top, rowBottom: row.bottom, barTop: bar.top, fieldBottom: field?.bottom }
})

test('320x568 Form: at least 180px of sample on arrival, with its first field in view', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 320, height: 568 }, 'light', false)
  await pickScene(page, 'Form')
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(async () => (await arrival(page)).sample).toBeGreaterThanOrEqual(180)
  const a = await arrival(page)
  expect(a.fieldBottom, 'the first field ends above the Details bar').toBeLessThanOrEqual(a.barTop + 0.5)
  await ctx.close()
})

test('360x560: the scene picker and "Check sizes" row is clear of the Details bar without scrolling', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 360, height: 560 }, 'light', true)
  const a = await arrival(page)
  expect(a.rowBottom).toBeLessThanOrEqual(a.barTop + 0.5)
  expect(a.sample).toBeGreaterThanOrEqual(100)
  await ctx.close()
})

for (const vp of [{ width: 320, height: 568 }, { width: 768, height: 1024 }]) {
  for (const theme of ['light', 'dark']) {
    test(`${vp.width}x${vp.height} ${theme}: Details and Copy look switched off while the sheet is open`, async ({ browser }) => {
      const { ctx, page } = await open(browser, vp, theme, true)
      const copy = page.locator('.cc .tl-export-btn:visible')
      await expect(copy).toHaveCSS('opacity', '1')
      await page.locator('.cc .cc-details').click()
      await expect(copy).toHaveCSS('opacity', '0.35')
      await expect(page.locator('.cc .cc-details')).toHaveCSS('opacity', '0.35')
      await page.getByRole('button', { name: /^Close/ }).click()
      await expect(copy).toHaveCSS('opacity', '1')
      await ctx.close()
    })
  }
}

// Guards behaviour the shared Menu already has: no open menu is left with focus behind it.
for (const vp of [{ width: 390, height: 664 }, { width: 1440, height: 900 }]) {
  test(`${vp.width}x${vp.height}: Tab and Shift+Tab close the Copy menu, Escape returns focus to Copy`, async ({ page }) => {
    await page.setViewportSize(vp)
    await go(page, '/create/contrast?fg=0B0C0E&bg=F59E0B')
    const copy = page.locator('.cc .tl-export-btn:visible')
    for (const key of ['Tab', 'Shift+Tab', 'Escape']) {
      await copy.press('Enter')
      await expect(page.getByRole('menu')).toBeVisible()
      await page.keyboard.press(key)
      await expect(page.getByRole('menu')).toHaveCount(0)
      await expect(copy).toHaveAttribute('aria-expanded', 'false')
      if (key === 'Escape') await expect(copy).toBeFocused()
      else await expect(copy).not.toBeFocused()
    }
  })
}

test('"Secondary" stays on one line among the palette colours, at 320 and 1440', async ({ browser }) => {
  for (const vp of [{ width: 320, height: 640 }, { width: 1440, height: 900 }]) {
    const phone = vp.width < 768
    const ctx = await browser.newContext({ viewport: vp, isMobile: phone, hasTouch: phone })
    await ctx.addInitScript((colors) => {
      localStorage.setItem('vs-current-design', JSON.stringify({
        palette: { base: colors[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors },
      }))
    }, PALETTE)
    const page = await ctx.newPage()
    await go(page, '/create/contrast')
    if (phone) await page.locator('.cc .cc-details').click()
    else await page.getByRole('button', { name: 'Colours and pairs' }).click()
    const name = page.locator('.cc .cc-swatch-name', { hasText: /^Secondary$/ })
    await expect(name).toBeVisible()
    const lines = await name.evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getClientRects().length
    })
    expect(lines, `${vp.width}: lines`).toBe(1)
    await ctx.close()
  }
})

for (const width of [320, 360, 390, 430]) {
  test(`${width}x740: Details and Copy have at least 8px between them`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height: 740 }, 'light', false)
    const details = await page.locator('.cc .cc-details').boundingBox()
    const copy = await page.locator('.cc .tl-export-btn:visible').boundingBox()
    expect(copy.x - (details.x + details.width)).toBeGreaterThanOrEqual(7.5)
    await ctx.close()
  })
}

// BREAK: put a mask back on the compact stage, or hide .tp-more there: this fails.
test('390x664: nothing tints the compact sample, and a round button says there is more until the end', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 390, height: 664 }, 'light', false)
  const stage = page.locator('.cc .cc-stage .tp-stage')
  const more = page.locator('.cc .cc-stage').getByRole('button', { name: 'Scroll the preview down' })
  await expect(stage).toHaveCSS('mask-image', 'none')
  const box = await more.boundingBox()
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  const covered = await page.locator('.cc .cc-stage .cs-t--body').first().evaluate((el, b) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return [...range.getClientRects()].some((r) => r.right > b.x && r.bottom > b.y && r.top < b.y + b.height)
  }, box)
  expect(covered, 'the button covers no words').toBe(false)
  await stage.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
  await expect(more).toHaveCount(0)
  await ctx.close()
})

// BREAK: align the short-phone pair bar to its end again: the two fields part by the message's height.
test('390x664: a wrong hex leaves the two fields and Swap on one row', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 390, height: 664 }, 'light', false)
  const input = page.locator('.cc .cc-hex-input').last()
  await input.fill('zzz')
  await input.blur()
  await expect(page.locator('.cc .cc-hint--bad:not(:empty)')).toBeVisible()
  const tops = await page.locator('.cc .cc-hex-input, .cc .cc-swap').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))
  expect(tops).toHaveLength(3)
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1)
  await ctx.close()
})

// 840 is the tallest the closed-up chrome runs to.
for (const vp of [{ width: 360, height: 640 }, { width: 390, height: 664 }, { width: 360, height: 701 }, { width: 390, height: 721 }, { width: 430, height: 746 }, { width: 390, height: 840 }]) {
  for (const scene of ['Text', 'Form']) {
    test(`${vp.width}x${vp.height} ${scene}: at least 180px of sample on arrival, no page scroll`, async ({ browser }) => {
      const { ctx, page } = await open(browser, vp, 'light', false)
      if (scene === 'Form') await pickScene(page, scene)
      await page.evaluate(() => window.scrollTo(0, 0))
      await expect.poll(async () => (await arrival(page)).sample).toBeGreaterThanOrEqual(180)
      const m = await measure(page)
      expect(m.sh).toBeLessThanOrEqual(m.ih + 1)
      // Text shows its 16px line, Form its first field: each whole, above the foot of the sample.
      const cut = await page.evaluate((form) => {
        const foot = document.querySelector('.cc .cc-stage .tp-stage').getBoundingClientRect().bottom
        const el = form
          ? document.querySelector('.cc .cc-stage .cs-in')
          : document.querySelector('.cc .cc-stage .cs-t--body')
        const range = document.createRange()
        range.selectNodeContents(el)
        const first = form ? el.getBoundingClientRect() : range.getClientRects()[0]
        return first.bottom - foot
      }, scene === 'Form')
      expect(cut).toBeLessThanOrEqual(0.5)
      await ctx.close()
    })
  }
}
