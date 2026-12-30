// The phone sheets with the phone's text at double size: every word is on screen, whole, and clear of the words
// beside it, and nothing pinned covers what is being read.
// Seen to fail: on Aspect ratio with the toolbar's height not measured; in the filters with three fixed columns
// or line heights in px; in onboarding with `.ob-skip` kept on one line; on Tint and Type Scale with rows that
// cannot wrap.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })
const SIZES = [[320, 600], [360, 664], [390, 664]]

const doubleText = (page) => page.evaluate(() => {
  for (const el of document.querySelectorAll('body *')) el.style?.removeProperty('font-size')
  const all = [...document.querySelectorAll('body *')].filter((el) => el.style).map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
  for (const [el, size] of all) el.style.setProperty('font-size', `${size * 2}px`, 'important')
})

// Words inside `scope` that run off the screen, or lie over one another.
const faults = (scope) => scope.evaluate((root) => {
  const out = []
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const words = []
  while (walk.nextNode()) {
    const el = walk.currentNode.parentElement
    if (!walk.currentNode.data.trim() || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
    let clipped = false, pinned = false
    for (let up = el; up && up !== root.parentElement; up = up.parentElement) {
      const cs = getComputedStyle(up)
      if (cs.position === 'fixed' || cs.position === 'sticky') pinned = up
      // Words kept for a screen reader alone are a 1px box.
      if (cs.position === 'absolute' && up.offsetWidth <= 1) clipped = true
    }
    if (clipped) continue
    const range = document.createRange()
    range.selectNodeContents(walk.currentNode)
    for (const r of range.getClientRects()) if (r.width > 1) words.push([walk.currentNode.data.trim().slice(0, 24), r, pinned])
  }
  for (const [name, r] of words) if (r.right > innerWidth + 1 || r.left < -1) out.push(`${name} runs off the screen`)
  words.forEach(([a, r, pa], i) => words.slice(i + 1).forEach(([b, s, pb]) => {
    // The page scrolls behind a pinned bar.
    if (pa !== pb) return
    const x = Math.min(r.right, s.right) - Math.max(r.left, s.left), y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top)
    if (x > 2 && y > Math.min(r.height, s.height) * 0.35) out.push(`${a} is over ${b}`)
  }))
  return [...new Set(out)]
})

// Words whose own lines are closer than the letters are tall, so a second line prints into the first.
const tightLines = (scope) => scope.evaluateAll((all) => all.filter((el) => el.checkVisibility() && parseFloat(getComputedStyle(el).lineHeight) < parseFloat(getComputedStyle(el).fontSize) * 1.15).map((el) => el.textContent.slice(0, 40)))

// A field whose value is wider than the field.
const cutValues = (fields) => fields.evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.value))

for (const [width, height] of SIZES) {
  test.describe(`${width}x${height}, text at double size`, () => {
    test.use({ viewport: { width, height } })

    // BREAK: keep Remove's word on a narrow large-text phone. (The tab bar's words are spec 725's to watch.)
    test('Gradient: the chosen colour and Remove do not overlap', async ({ page }) => {
      watch(page, 'someone with large phone text changing a gradient colour')
      await go(page, '/create/gradient')
      await expect(page.locator('.grd-chosen .grd-rm')).toBeVisible()
      await doubleText(page)
      // The widest colour code there is, in place of the one that happens to be chosen.
      await page.locator('.grd-chosen-pick b').evaluate((el) => { el.textContent = '#DDDDDD' })
      await expect.poll(async () => {
        const pick = page.locator('.grd-chosen-pick')
        const rm = await page.locator('.grd-chosen .grd-rm').boundingBox()
        const box = await pick.boundingBox()
        const spill = await pick.evaluate((el) => el.scrollWidth - el.clientWidth)
        return Math.max(box.x + box.width - rm.x, rm.x + rm.width - page.viewportSize().width, spill)
      }).toBeLessThanOrEqual(1)
    })

    // BREAK: give the preset names or the Save title a line height in px.
    test('Gradient: the presets and the Save title keep their lines apart', async ({ page }) => {
      watch(page, 'someone with large phone text picking a preset')
      await go(page, '/create/gradient')
      await page.getByRole('button', { name: 'More', exact: true }).first().click()
      await page.getByRole('menuitem', { name: 'Presets' }).click()
      await expect(page.locator('.grd-ps-tile').first()).toBeVisible()
      await doubleText(page)
      await expect(page.locator('html')).toHaveAttribute('data-large-text', '')
      await expect.poll(() => tightLines(page.locator('.grd-ps-name, .grd-ps-tile small, .grd-ps .grd-gh'))).toEqual([])
      // The strip runs on past the right edge, so only words lying over words count.
      await expect.poll(async () => (await faults(page.locator('.grd-ps'))).filter((f) => f.includes(' is over '))).toEqual([])
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: /^Save/ }).first().click()
      await expect(page.locator('.sav-head h2')).toBeVisible()
      await doubleText(page)
      await expect.poll(() => tightLines(page.locator('.sav-head h2'))).toEqual([])
    })

    // BREAK: let More options' press area spread over the sheet.
    test('Gradient: a choice in Random settings can be tapped', async ({ page }) => {
      watch(page, 'someone with large phone text choosing warm colours for Random')
      await go(page, '/create/gradient')
      await page.getByRole('button', { name: 'Random settings', exact: true }).click()
      await expect(page.locator('.grd-sheet--random')).toBeVisible()
      await doubleText(page)
      const warm = page.locator('.grd-sheet--random').getByText('Warm', { exact: true })
      await warm.click({ timeout: 5000 })
      await expect(warm).toHaveClass(/is-on/)
    })

    // BREAK: let the noise address wrap, or keep the shape fields on one row.
    test('Gradient: the shape fields and the code read whole', async ({ page }) => {
      watch(page, 'someone with large phone text checking the shape and the code')
      await go(page, '/create/gradient')
      await page.locator('.grd-m--shape').click()
      await expect(page.locator('.grd-sheet--shape')).toBeVisible()
      await doubleText(page)
      await expect.poll(() => cutValues(page.locator('.grd-sheet--shape .grd-num'))).toEqual([])
      await expect.poll(() => faults(page.locator('.grd-sheet--shape'))).toEqual([])
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'More', exact: true }).first().click()
      await page.getByRole('menuitem', { name: 'See the code' }).click()
      await expect(page.locator('.grd-code-url')).toBeVisible()
      await doubleText(page)
      await expect.poll(() => page.locator('.grd-code-url').evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).fontSize))).toBeLessThan(2)
      await expect.poll(() => tightLines(page.locator('.grd-sheet .grd-code-text'))).toEqual([])
    })

    // BREAK: give a row in the Points or Stops sheet a set height, or its words a line height in px.
    test('Gradient: every row of the points, the colours and Keep reads whole', async ({ page }) => {
      watch(page, 'someone with large phone text changing points')
      await go(page, '/create/gradient')
      for (const type of ['Mesh', 'Linear']) {
        await page.locator('.grd-m--shape').click()
        await page.locator('.grd-sheet .grd-tabs button', { hasText: type }).click()
        await page.locator('.grd-sheet-x').click()
        await page.locator('.grd-m').first().click()
        await expect(page.locator('.grd-sheet--stops')).toBeVisible()
        await doubleText(page)
        await expect.poll(() => faults(page.locator('.grd-sheet .grd-paint-sec'))).toEqual([])
        await expect.poll(() => faults(page.locator('.grd-sheet .grd-keeprow').last())).toEqual([])
        await expect.poll(() => faults(page.locator('.grd-sheet .grd-lst'))).toEqual([])
        await expect.poll(() => tightLines(page.locator('.grd-sheet .grd-keep-words, .grd-sheet .grd-sub, .grd-sheet .grd-st-role'))).toEqual([])
        await expect.poll(() => cutValues(page.locator('.grd-sheet .grd-lst input:not([type=checkbox])'))).toEqual([])
        const add = await page.locator('.grd-sheet .grd-add').boundingBox()
        expect(Math.min(add.width, add.height)).toBeGreaterThanOrEqual(43.9)
        await page.locator('.grd-sheet-x, .grd-sheet [aria-label="Close"]').first().click()
        await page.evaluate(() => { for (const el of document.querySelectorAll('body *')) el.style?.removeProperty('font-size') })
      }
    })

    test('Aspect ratio: the message for an empty field sits whole under the toolbar', async ({ page }) => {
      watch(page, 'someone with large phone text finding a size')
      await go(page, '/create/aspect-ratio')
      await doubleText(page)
      await page.locator('.rc-known input').first().fill('')
      const message = page.locator('.rc-result-dims--empty')
      await expect(message).toBeVisible()
      await expect.poll(async () => {
        const bar = await page.locator('.arc-page .tl-toolbar').boundingBox()
        const box = await message.boundingBox()
        return Math.round(box.y - bar.y - bar.height)
      }).toBeGreaterThanOrEqual(-1)
      expect(await message.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
      expect(await cutValues(page.locator('.rc-ratio-row input'))).toEqual([])
      expect(await faults(page.locator('.arc-sides'))).toEqual([])
    })

    test('Font filters: every choice reads whole', async ({ page }) => {
      watch(page, 'someone with large phone text narrowing the fonts')
      await go(page, '/create/font-gallery')
      await page.getByRole('button', { name: /^Filters/ }).first().click()
      await expect(page.locator('.fg-sheet-body')).toBeVisible()
      await doubleText(page)
      expect(await faults(page.locator('.fg-sheet-body'))).toEqual([])
      const show = page.locator('.fg-sheet-btn--primary')
      expect(await show.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0])
    })

    test('Tint: the controls and the dock stay on screen', async ({ page }) => {
      watch(page, 'someone with large phone text making tints')
      await go(page, '/create/tint')
      await doubleText(page)
      // The page sees the larger text a frame later and gives the hex the screen's width.
      await expect.poll(() => cutValues(page.locator('.tn .tn-entry input'))).toEqual([])
      expect(await faults(page.locator('.tn-yours'))).toEqual([])
      expect(await faults(page.locator('.tn-foot'))).toEqual([])
      for (const name of ['Add a colour', 'More', 'Adjust', /Copy or save/]) {
        const box = await page.getByRole('button', { name }).first().boundingBox()
        expect(box.x, String(name)).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, String(name)).toBeLessThanOrEqual(width)
      }
      await page.getByRole('button', { name: 'Adjust', exact: true }).click()
      await expect(page.locator('.tn .tf-panel')).toBeVisible()
      await doubleText(page)
      expect(await faults(page.locator('.tn .tf-panel'))).toEqual([])
    })

    test('Type Scale: the width choices, the sheet head and Done stay on screen', async ({ page }) => {
      watch(page, 'someone with large phone text setting a scale')
      await go(page, '/create/type-scale')
      await doubleText(page)
      expect(await faults(page.locator('.tsc-width-seg'))).toEqual([])
      await page.locator('.tl-dock button[aria-controls], .tl-dock button[aria-expanded]').first().click()
      await expect(page.locator('.tsc-sheet')).toBeVisible()
      await doubleText(page)
      expect(await faults(page.locator('.tsc-sheet-head'))).toEqual([])
      const done = await page.locator('.tsc-sheet-done').boundingBox()
      expect(done.x + done.width).toBeLessThanOrEqual(width)
    })

    test('Onboarding: the top row and each step read whole', async ({ page }) => {
      watch(page, 'someone with large phone text making a first kit')
      await signIn(page, { onboarded: false, plan: 'free' })
      await go(page, '/home')
      await go(page, '/onboarding')
      for (const step of [1, 2, 3]) {
        await expect(page.locator(`.ob[data-beat="${step}"]`)).toBeVisible()
        await doubleText(page)
        expect(await faults(page.locator('.ob-bar')), `top row, step ${step}`).toEqual([])
        expect(await faults(page.locator('.ob-left')), `step ${step}`).toEqual([])
        expect(await page.locator('.ob-col-h').evaluateAll((all) => all.filter((el) => el.closest('.ob-col-t').offsetWidth > 1 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)).map((el) => el.textContent)), `colour names, step ${step}`).toEqual([])
        if (step < 3) await page.locator('[data-go]').click()
      }
    })

    test('Search: names and descriptions read whole, beside their picture', async ({ page }) => {
      watch(page, 'someone with large phone text searching for a tool')
      await go(page, '/create/tint')
      await page.getByRole('button', { name: /^Search/ }).first().click()
      const panel = page.locator('.cp-panel')
      await expect(panel).toBeVisible()
      for (const typed of ['', 'colour', 'zzzz']) {
        await panel.locator('.cp-input').fill(typed)
        if (typed === 'zzzz') await expect(panel.locator('.cp-empty')).toBeVisible()
        await doubleText(page)
        const words = panel.locator('.cp-item-label, .cp-item-desc, .cp-item-cat, .cp-empty, .cp-clear')
        expect(await words.count(), typed).toBeGreaterThan(3)
        expect(await tightLines(words), typed).toEqual([])
        // The name starts on the picture's row, never on a line under it.
        expect(await panel.locator('.cp-item').evaluateAll((rows) => rows.filter((row) => {
          const art = row.querySelector('.cp-item-icon').getBoundingClientRect(), body = row.querySelector('.cp-item-body').getBoundingClientRect()
          return body.top >= art.bottom || body.left < art.right || body.right > innerWidth
        }).map((row) => row.textContent.slice(0, 30))), typed).toEqual([])
      }
    })

    test('Export with nothing to export: the message and both buttons read whole', async ({ page }) => {
      watch(page, 'someone with large phone text pressing Export too early')
      await go(page, '/create/font-gallery')
      await page.getByRole('button', { name: 'Export', exact: true }).first().click()
      const sheet = page.locator('#pnav-export-pop')
      await expect(sheet).toContainText('Nothing to export here yet')
      await doubleText(page)
      expect(await tightLines(sheet.locator('.pnav-pop-note, .pnav-pop-note b, .pnav-pop-cta'))).toEqual([])
      expect(await faults(sheet)).toEqual([])
    })

    test('More on a type tool: the labels keep the bottoms of their letters', async ({ page }) => {
      watch(page, 'someone with large phone text changing the ground')
      await go(page, '/create/font-gallery')
      await page.locator('.tl-more-btn').first().click()
      const labels = page.locator('.ttb-menu-label').filter({ visible: true })
      await expect(labels.first()).toBeVisible()
      await doubleText(page)
      expect(await tightLines(labels)).toEqual([])
    })

    test('Report: the support link is clear of the pinned buttons when it takes focus', async ({ page }) => {
      watch(page, 'someone with large phone text reporting a design')
      await go(page, '/community')
      await page.getByRole('button', { name: /^Actions for / }).first().click()
      await page.getByRole('menuitem', { name: 'Report', exact: true }).click()
      const form = page.getByRole('dialog', { name: 'Report content' })
      await expect(form).toBeVisible()
      await doubleText(page)
      const link = form.getByRole('link', { name: /support@/ })
      for (let i = 0; i < 16 && !(await link.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
      await expect(link).toBeFocused()
      await expect.poll(async () => {
        const at = await link.boundingBox(), bar = await form.locator('.fb-actions').boundingBox()
        return Math.round(bar.y - at.y - at.height)
      }).toBeGreaterThanOrEqual(0)
    })
  })
}

for (const [width, height] of [[780, 360], [844, 390], [768, 1024], [1024, 768], [1366, 600]]) {
  test.describe(`${width}x${height}, the side panel with text at double size`, () => {
    test.use({ viewport: { width, height } })

    // BREAK: give a toolbar button a set width, or a side panel row a set height.
    test('Gradient: the toolbar and the side panel read whole', async ({ page }) => {
      watch(page, 'someone with large text on a wider screen')
      await go(page, '/create/gradient')
      await expect(page.locator('.grd-side')).toBeVisible()
      await doubleText(page)
      await expect.poll(() => faults(page.locator('.grd-bar'))).toEqual([])
      await expect.poll(() => faults(page.locator('.grd-pcol--a'))).toEqual([])
      await expect.poll(() => faults(page.locator('.grd-paint-sec'))).toEqual([])
      await expect.poll(() => cutValues(page.locator('.grd-side input:not([type=checkbox])'))).toEqual([])
      const copy = await page.locator('.grd-bar-copy').boundingBox()
      expect(copy.x + copy.width).toBeLessThanOrEqual(width)
      expect(await page.locator('.grd-points span').first().evaluate((el) => {
        const word = document.createRange()
        word.selectNodeContents(el)
        const a = word.getBoundingClientRect(), b = el.closest('button').getBoundingClientRect()
        return Math.round(Math.abs((a.left + a.right - b.left - b.right) / 2))
      }), 'a number sits in the middle of its colour').toBeLessThanOrEqual(2)
    })

    // BREAK: keep a name in the Fill style or Presets panel on one line, or let it break inside a word.
    test('Gradient: the fills, the presets and Random settings read whole', async ({ page }) => {
      watch(page, 'someone with large text choosing a look')
      await go(page, '/create/gradient')
      const cut = (all) => all.evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent))
      await page.locator('.grd-fill-trigger').first().click()
      await expect(page.locator('.grd-drill .grd-fill-name').first()).toBeVisible()
      await doubleText(page)
      await expect.poll(() => cut(page.locator('.grd-drill .grd-fill-name'))).toEqual([])
      await expect.poll(() => faults(page.locator('.grd-drill'))).toEqual([])
      await page.getByRole('button', { name: 'Presets', exact: true }).first().click()
      await expect(page.locator('.grd-ps-tile').first()).toBeVisible()
      await doubleText(page)
      await expect.poll(() => cut(page.locator('.grd-ps-name, .grd-ps-tile small'))).toEqual([])
      await expect.poll(() => faults(page.locator('.grd-ps'))).toEqual([])
      await page.getByRole('button', { name: 'Random settings', exact: true }).click()
      await expect(page.locator('.grd-rs')).toBeVisible()
      await doubleText(page)
      await expect.poll(() => faults(page.locator('.grd-rs'))).toEqual([])
    })
  })
}

test.describe('the narrowest phone, at the usual text size', () => {
  test.use({ viewport: { width: 320, height: 600 } })

  // BREAK: keep a point's place on one line at 320.
  test('Gradient: every point says where it is, whole', async ({ page }) => {
    watch(page, 'someone on a small phone reading where the points are')
    await go(page, '/create/gradient')
    await page.locator('.grd-m').first().click()
    await expect(page.locator('.grd-sheet .grd-st-at').first()).toBeVisible()
    expect(await page.locator('.grd-sheet .grd-st-at').evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent))).toEqual([])
    const arrow = await page.getByRole('button', { name: 'Random settings', exact: true }).boundingBox()
    expect(arrow.width).toBeGreaterThanOrEqual(43.9)
  })
})

test.describe('every phone width, at the usual text size', () => {
  test.use({ viewport: { width: 390, height: 740 } })
  const WIDTHS = Array.from({ length: 23 }, (_, i) => 320 + i * 5)

  // BREAK: give the toolbar's buttons more room than a 360 phone has.
  test('Gradient: the toolbar and the bottom row stay on the screen', async ({ page }) => {
    watch(page, 'someone on a phone of any width')
    await go(page, '/create/gradient')
    await expect(page.locator('.grd-pbar')).toBeVisible()
    // Letters a little wider than the site's own, as a stand-in font draws them.
    await page.addStyleTag({ content: '.grd-pbar *{letter-spacing:.3px!important}' })
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 740 })
      const past = () => page.locator('.grd-pbar button, .grd-modes button').evaluateAll((all) => all.filter((el) => el.checkVisibility() && el.getBoundingClientRect().right > window.innerWidth).map((el) => el.textContent || el.ariaLabel))
      await expect.poll(past, `${width}px`).toEqual([])
      // With the site's own font or a stand-in, the top row is never on the edge.
      const spare = () => page.locator('.grd-pbar').evaluate((bar) => {
        const [back, next, ...rest] = [...bar.querySelectorAll('button, a')].filter((el) => el.checkVisibility()).map((el) => el.getBoundingClientRect())
        return window.innerWidth - rest.at(-1).right + next.left - back.right
      })
      await expect.poll(spare, `${width}px`).toBeGreaterThanOrEqual(8)
    }
  })

  // BREAK: put the row gap in Points back to 7px, or keep a place on one line at 320.
  test('Gradient: a point says its whole place', async ({ page }) => {
    watch(page, 'someone on a phone of any width reading where a point is')
    await go(page, '/create/gradient')
    await page.locator('.grd-m').first().click()
    await expect(page.locator('.grd-sheet .grd-st-at').first()).toBeVisible()
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 740 })
      const cutOff = () => page.locator('.grd-sheet .grd-st-at').evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent))
      await expect.poll(cutOff, `${width}px`).toEqual([])
    }
  })

  // BREAK: hide the name under 360 and keep its room, or let one row of places wrap and not the rest.
  test('Gradient: the tool says its name or shows the arrow alone, and every place breaks alike', async ({ page }) => {
    watch(page, 'someone on a phone of any width, with text a little larger than usual')
    await go(page, '/create/gradient')
    await page.locator('.grd-m').first().click()
    await expect(page.locator('.grd-sheet .grd-st-at').first()).toBeVisible()
    // The longest place there is, beside short ones.
    await page.locator('.grd-sheet .grd-st-at').nth(1).evaluate((el) => { el.children[0].textContent = '100 across,'; el.children[1].textContent = '100 down' })
    const wrong = () => page.evaluate(() => {
      const out = []
      const back = [...document.querySelectorAll('.grd-pbar-back a')].find((el) => el.checkVisibility()).getBoundingClientRect()
      const name = [...document.querySelectorAll('.grd-pbar-back .tl-btn-label')].find((el) => el.checkVisibility())?.getBoundingClientRect()
      if (name ? name.right > back.right + 1 : back.width > 46) out.push('back button')
      const places = [...document.querySelectorAll('.grd-sheet .grd-st-at')]
      if (new Set(places.map((el) => el.children[0].getBoundingClientRect().top === el.children[1].getBoundingClientRect().top)).size > 1) out.push('places')
      if (places.some((el) => el.getBoundingClientRect().right > el.closest('.grd-stop-select').getBoundingClientRect().right + 1)) out.push('place cut')
      return out
    })
    for (const grown of [1, 1.25]) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 740 })
        await page.evaluate((times) => {
          const all = [...document.querySelectorAll('body *')].filter((el) => el.style)
          for (const el of all) el.style.removeProperty('font-size')
          if (times === 1) return
          document.documentElement.setAttribute('data-text-grown', '')
          for (const [el, size] of all.map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])) el.style.setProperty('font-size', `${size * times}px`, 'important')
        }, grown)
        await expect.poll(wrong, `${width}px at ${grown * 100}%`).toEqual([])
      }
    }
  })

  // BREAK: take a data-text-grown rule for .grd-m-long, .grd-sheet-more or .grd-tg out of gradient-large-text.css.
  test('Gradient: with text a little larger, no words run together and no icon is squashed', async ({ page }) => {
    watch(page, 'someone on a phone of any width, with text a little larger than usual')
    const grow = () => page.evaluate(() => {
      const all = [...document.querySelectorAll('body *')].filter((el) => el.style)
      for (const el of all) el.style.removeProperty('font-size')
      document.documentElement.setAttribute('data-text-grown', '')
      for (const [el, size] of all.map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])) el.style.setProperty('font-size', `${size * 1.25}px`, 'important')
    })
    const wrong = () => page.evaluate(() => {
      const words = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect() }
      const out = []
      const row = [...document.querySelectorAll('.grd-modes .grd-m, .grd-dock-copy')].filter((el) => el.checkVisibility()).map((el) => words([...el.children].findLast((c) => c.matches('span') && c.textContent.trim()) || el))
      if (row.some((box, i) => i && row[i - 1].right > box.left)) out.push('bottom row')
      const title = document.querySelector('.grd-sheet-t'), more = document.querySelector('.grd-sheet-more')
      if (title && more) {
        const [t, m] = [words(title), words(more)]
        if (t.right > m.left && t.bottom > m.top + 4) out.push('sheet title')
      }
      if ([...document.querySelectorAll('.grd-sheet .grd-tg > svg')].some((el) => el.getBoundingClientRect().width < 13)) out.push('lock')
      return out
    })
    for (const open of ['nothing', 'points', 'random']) {
      await page.setViewportSize({ width: 390, height: 740 })
      await go(page, '/create/gradient')
      if (open === 'points') {
        await page.locator('.grd-m').first().click()
        await expect(page.locator('.grd-sheet .grd-tg > svg').first()).toBeAttached()
      } else if (open === 'random') {
        await page.getByRole('button', { name: 'Random settings', exact: true }).click()
        await expect(page.locator('.grd-sheet-more')).toBeVisible()
      } else await expect(page.locator('.grd-dock-copy')).toBeVisible()
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 740 })
        await grow()
        await expect.poll(wrong, `${open} open at ${width}px`).toEqual([])
      }
    }
  })

  // BREAK: widen the choices, so the last one drops to a row alone.
  test('Gradient: no choice in Random settings stands alone on a row', async ({ page }) => {
    watch(page, 'someone on a phone of any width setting up Random')
    await go(page, '/create/gradient')
    await page.getByRole('button', { name: 'Random settings', exact: true }).click()
    await page.getByRole('button', { name: 'More options' }).click()
    await expect(page.locator('.grd-rs .grd-gen-chips').first()).toBeVisible()
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 740 })
      const alone = () => page.locator('.grd-rs :is(.grd-gen-chips, .tl-pills)').evaluateAll((all) => all.filter((row) => {
        const tops = [...row.querySelectorAll('button')].filter((el) => el.checkVisibility()).map((el) => Math.round(el.getBoundingClientRect().top))
        return tops[0] !== tops.at(-1) && tops.filter((t) => t === tops.at(-1)).length === 1
      }).map((row) => row.textContent))
      await expect.poll(alone, `${width}px`).toEqual([])
    }
  })
})

test.describe('a small phone on its side', () => {
  test.use({ viewport: { width: 640, height: 360 } })

  // BREAK: leave a sheet under the fold when it opens.
  test('Gradient: a sheet opens where it can be seen', async ({ page }) => {
    watch(page, 'someone holding a small phone sideways')
    await go(page, '/create/gradient')
    await page.getByRole('button', { name: 'Random settings', exact: true }).click()
    await expect.poll(async () => { const b = await page.locator('.grd-sheet').boundingBox(); return b.y + b.height }).toBeLessThanOrEqual(300)
  })

  // BREAK: give More options a row of its own here.
  test('Gradient: Random settings keeps room for its choices at double size', async ({ page }) => {
    watch(page, 'someone with large phone text holding a small phone sideways')
    await go(page, '/create/gradient')
    await page.getByRole('button', { name: 'Random settings', exact: true }).click()
    await expect(page.locator('.grd-sheet')).toBeVisible()
    await doubleText(page)
    await expect.poll(() => page.locator('.grd-sheet-body').evaluate((el) => el.clientHeight)).toBeGreaterThanOrEqual(130)
    const title = await page.locator('.grd-sheet-t').evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right })
    expect((await page.locator('.grd-sheet-more').boundingBox()).x).toBeGreaterThanOrEqual(title)
  })
})
