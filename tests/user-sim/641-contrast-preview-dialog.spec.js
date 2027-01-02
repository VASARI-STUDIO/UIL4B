// /create/contrast, the Preview dialog: the button opens it, the five scenes switch, "Show parts" marks the
// parts a pair fails, the legend names the pair, pinning draws rings, Escape gives focus back, and the
// dialog never scrolls as a whole (only the stage may) at five viewports in both themes.
//
//   P1  Preview opens the dialog: from the toolbar from 390 wide, from More below that
//   P2  the five scenes are tabs and the arrow keys move between them
//   P3  Show parts is off at rest; a failing pair outlines one group per real scene, a passing pair none, and no label text appears
//   P4  the legend's first chip names the pair's ratio
//   P5  pinning a chip draws rings and shows no tag
//   P6  Escape and Close shut it and focus goes back to what opened it (Preview, or More on a narrow phone)
//   P8  the Alert toast covers no text in the first view
//   P9  the toolbar button reads Preview at 800
//   P7  the dialog body never scrolls, and neither does the page behind it
//
// MUTATIONS, each to be watched going red:
//   P3  make fails() in dialogChecks.js always return false (the group test goes red)
//   P4  start the legend rows with a job instead of the pair in dialogChecks.js
//   P5  render `.ps-rtag` for pinned chips in PreviewStage
//   P7  give `.ctd-card` `overflow:auto` with a taller child
import { test, expect } from './base.js'
import { go } from './helpers.js'

const FAIL = '?fg=777777&bg=FFFFFF' // 4.48:1, fails 4.5:1 body text
const PASS = '?fg=111111&bg=FFFFFF'
const SCENES = ['Sign-up', 'Pricing', 'Alert', 'Text', 'Form']
const REAL_SCENES = SCENES.slice(0, 3)

async function open(browser, { width, height, query = FAIL, theme = 'light' }) {
  const ctx = await browser.newContext({ viewport: { width, height } })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  const page = await ctx.newPage()
  await go(page, `/create/contrast${query}`)
  await expect(page.locator('.cc-stage')).toBeVisible()
  return { ctx, page }
}
const dialog = (page) => page.getByRole('dialog', { name: 'Contrast preview' })
const previewButton = (page) => page.getByRole('group', { name: 'Contrast Checker actions' }).getByRole('button', { name: 'Preview', exact: true })
const moreButton = (page) => page.getByRole('group', { name: 'Contrast Checker actions' }).getByRole('button', { name: 'More', exact: true })
const previewItem = (page) => page.getByRole('menuitem', { name: 'Preview', exact: true })
// Under 390 wide Preview is in the More menu; from 390 it is on the toolbar.
const inMore = (page) => page.viewportSize().width < 390
async function openDialog(page) {
  if (inMore(page)) {
    await moreButton(page).click()
    await previewItem(page).click()
  } else await previewButton(page).click()
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).locator('.tp-stage').first()).toBeVisible()
}
const showParts = (page) => dialog(page).getByRole('button', { name: 'Show parts' })

for (const [width, height] of [[390, 844], [430, 746], [768, 1024], [1440, 900]]) {
  test(`P1 the Preview button opens the dialog at ${width}`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height })
    const btn = previewButton(page)
    const box = await btn.boundingBox()
    expect(box.x >= 0 && box.x + box.width <= width && box.width >= 24 && box.height >= 24, `the button sits on screen at a tappable size at ${width}`).toBe(true)
    await expect(btn).toHaveAttribute('aria-expanded', 'false')
    if (width < 768) {
      // On the toolbar, so not repeated in More.
      await moreButton(page).click()
      await expect(page.getByRole('menuitem').first()).toBeVisible()
      await expect(previewItem(page)).toHaveCount(0)
      await page.keyboard.press('Escape')
    }
    await openDialog(page)
    await expect(page.locator('.cc .tf-bar button[aria-haspopup="dialog"]', { hasText: 'Preview' })).toHaveAttribute('aria-expanded', 'true')
    await ctx.close()
  })
}

for (const width of [320, 360, 389]) {
  test(`P1 at ${width} Preview is the first More item, opens the dialog with focus inside, and focus returns to More on close`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height: 640 })
    await expect(previewButton(page)).toHaveCount(0)
    await moreButton(page).click()
    await expect(page.getByRole('menuitem').first()).toHaveAccessibleName('Preview')
    await previewItem(page).click()
    await expect(dialog(page).locator('.tp-stage').first()).toBeVisible()
    await expect.poll(() => dialog(page).evaluate((d) => d.contains(document.activeElement)), 'focus is inside the dialog').toBe(true)
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toHaveCount(0)
    await expect(moreButton(page), 'focus goes back to More').toBeFocused()
    await ctx.close()
  })
}

test('P2 the five scenes are tabs and the arrow keys move between them', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900 })
  await openDialog(page)
  const tabs = dialog(page).getByRole('tab')
  await expect(tabs).toHaveCount(5)
  for (let i = 0; i < 5; i++) await expect(tabs.nth(i)).toContainText(SCENES[i])
  await expect(tabs.nth(0), 'the Sign-up form is the scene at rest').toHaveAttribute('aria-selected', 'true')
  await tabs.nth(0).focus()
  for (let i = 1; i < 5; i++) {
    await page.keyboard.press('ArrowDown')
    await expect(tabs.nth(i), `ArrowDown reaches ${SCENES[i]}`).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
    await expect(dialog(page).getByRole('tabpanel', { name: SCENES[i] })).toBeVisible()
  }
  for (let i = 0; i < 5; i++) {
    await tabs.nth(i).click()
    await expect(dialog(page).getByRole('tabpanel', { name: SCENES[i] })).toBeVisible()
  }
  await ctx.close()
})

test('P2 on a phone a scene is picked from the Previews sheet', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 390, height: 844 })
  await openDialog(page)
  await dialog(page).locator('.ps-pick').click()
  const sheet = page.getByRole('dialog', { name: 'Previews' })
  await expect(sheet.getByRole('tab')).toHaveCount(5)
  await sheet.getByRole('tab', { name: /^Pricing/ }).click()
  await expect(dialog(page).getByRole('tabpanel', { name: 'Pricing' })).toBeVisible()
  await ctx.close()
})

const pickScene = (page, scene) => dialog(page).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
const rings = (page) => dialog(page).locator('.ps-ring')
const chosen = (page) => dialog(page).locator('.ps-chips .ps-lg[aria-pressed="true"]')
// What a person can read on the stage: the scenes' text, whatever the toggle says.
const stageText = (page) => dialog(page).locator('.tp-stage').first().innerText()

test('P3 Show parts is off at rest, then outlines the kind of part that fails in each real scene', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: FAIL })
  await openDialog(page)
  await expect(showParts(page)).toHaveAttribute('aria-pressed', 'false')
  const each = async (check) => {
    for (const scene of REAL_SCENES) {
      await pickScene(page, scene)
      await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
      await check(scene)
    }
  }
  await each((scene) => expect(rings(page), `${scene}: nothing is outlined with Show parts off`).toHaveCount(0))
  await showParts(page).click()
  await expect(showParts(page)).toHaveAttribute('aria-pressed', 'true')
  await each(async (scene) => {
    await expect(rings(page).first(), `${scene}: a failing part is outlined`).toBeVisible()
    await expect(chosen(page), `${scene}: the footer names the kind`).toHaveText(/^Normal text.*Fail$/)
  })
  await showParts(page).click()
  await each((scene) => expect(rings(page), `${scene}: switching Show parts off clears every outline`).toHaveCount(0))
  await ctx.close()
})

test('P3 with a passing pair Show parts outlines one kind of part in every scene', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: PASS })
  await openDialog(page)
  await showParts(page).click()
  for (const scene of SCENES) {
    await pickScene(page, scene)
    await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
    await expect(rings(page).first(), `${scene}: the switch shows where the parts are`).toBeVisible()
    await expect(chosen(page), `${scene}: one kind is named`).toHaveCount(1)
    await expect(chosen(page)).toHaveText(/Pass$/)
  }
  await ctx.close()
})

test('P3 choosing another kind moves the outlines to it, and choosing it again turns Show parts off', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: FAIL })
  await openDialog(page)
  const boxes = () => rings(page).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width)] }).join('|'))
  await showParts(page).click()
  await expect(rings(page).first()).toBeVisible()
  const normal = await boxes()
  const large = dialog(page).locator('.ps-lg').filter({ hasText: /^Large text/ })
  await large.click()
  await expect(large).toHaveAttribute('aria-pressed', 'true')
  await expect(chosen(page)).toHaveCount(1)
  await expect.poll(boxes, 'the outlines moved').not.toBe(normal)
  await large.click()
  await expect(rings(page)).toHaveCount(0)
  await expect(showParts(page)).toHaveAttribute('aria-pressed', 'false')
  await ctx.close()
})

test('P3 an outline round words holds the words and stays clear of its neighbours in the price table', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: PASS })
  await openDialog(page)
  await pickScene(page, 'Pricing')
  await showParts(page).click()
  await expect(rings(page).first()).toBeVisible()
  const crossed = () => rings(page).evaluateAll((els) => {
    const b = els.map((e) => e.getBoundingClientRect())
    return b.flatMap((x, i) => b.slice(i + 1).filter((y) => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2)).length
  })
  await expect.poll(crossed, 'outlines that run through each other').toBe(0)
  expect(await rings(page).count(), 'the table has its outlines').toBeGreaterThan(8)
  await ctx.close()
})

test('P3 on phones the name of the outlined part is whole or gives way, never cut', async ({ browser }) => {
  for (const query of [PASS, FAIL]) for (const width of [320, 360, 390]) {
    const { ctx, page } = await open(browser, { width, height: 664, query })
    await openDialog(page)
    await dialog(page).locator('.ps-dock .ps-quiet').click()
    await page.locator('.ps-sheet .ps-lg').first().click()
    await expect(rings(page).first()).toBeVisible()
    const cut = await dialog(page).locator('.ps-info .ps-tr-n').first().evaluate((n) => (n.checkVisibility() ? n.scrollWidth - n.clientWidth : 0))
    expect(cut, `name cut at ${width}`).toBeLessThanOrEqual(0)
    await ctx.close()
  }
})

// The first view ends above "More below", between two lines and never through one.
// `wider` is a machine that draws text wider than this one, which wraps lines sooner.
const WIDER = '*{letter-spacing:.3px !important}'
for (const [width, height, wider] of [[390, 664], [390, 600], [768, 1024], [1440, 900], [390, 664, true], [390, 600, true]]) {
  test(`P10 no line of any scene is cut above "More below" at ${width}x${height}${wider ? ' with wider text' : ''}`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height, query: PASS })
    if (wider) await page.addStyleTag({ content: WIDER })
    await openDialog(page)
    let held = 0
    for (const scene of SCENES) {
      if (width < 768) {
        await dialog(page).locator('.ps-pick').click()
        await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
      } else await pickScene(page, scene)
      await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const cut = () => page.evaluate(() => {
        const card = document.querySelector('.ctd-card')
        if (!card.hasAttribute('data-opening')) return null
        const stage = card.querySelector('.tp-stage')
        const y = stage.getBoundingClientRect().bottom - card.querySelector('.tp-more-band').getBoundingClientRect().height
        const words = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT)
        const range = document.createRange()
        const out = []
        while (words.nextNode()) {
          const n = words.currentNode
          if (!n.data.trim() || n.parentElement.closest('.al-lane')) continue
          range.selectNodeContents(n)
          for (const r of range.getClientRects()) if (r.height && r.top < y - 1 && r.bottom > y + 1) out.push(n.data.slice(0, 30))
        }
        // Half a field or half a card reads as a mistake too.
        for (const el of stage.querySelectorAll('.su-in, .fm-in, .al-alert, .pc-seg')) {
          const r = el.getBoundingClientRect()
          if (r.top < y - 1 && r.bottom > y + 1) out.push(el.className)
        }
        return out
      })
      // A scene that fits has no such edge, and a scene that has just landed may lose its edge as it settles.
      await expect.poll(async () => (await cut()) ?? [], `${scene}: lines the page ends through`).toEqual([])
      if (await cut() !== null) held++
    }
    expect(held, 'scenes that run past the first view').toBeGreaterThan(2)
    await ctx.close()
  })
}

for (const width of [393, 412, 430, 440]) {
  test(`P14 the page reaches both edges of a ${width} wide phone, and the alert shows without a scroll`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height: 664, query: PASS })
    await page.addStyleTag({ content: WIDER })
    await openDialog(page)
    for (const scene of SCENES) {
      await dialog(page).locator('.ps-pick').click()
      await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
      await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
      const at = await page.evaluate(() => { const v = document.querySelector('.ctd .tp-viewport').getBoundingClientRect(); return [Math.round(v.left), Math.round(v.right), document.querySelector('.ctd .tp-stage').scrollWidth] })
      expect(at, scene).toEqual([0, width, width])
      if (scene !== 'Alert') continue
      await expect.poll(() => page.evaluate(() => document.querySelector('.ctd .al-alert').getBoundingClientRect().bottom <= document.querySelector('.ctd .tp-more').getBoundingClientRect().top)).toBe(true)
      await expect.poll(() => page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.ctd-card')).getPropertyValue('--ctd-cover')))).toBeLessThan(180)
    }
    await ctx.close()
  })
}

for (const height of [600, 664, 740, 844]) {
  test(`P15 with text at 200% the first view shows the headline, no line cut, at 390x${height}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height }, isMobile: true, hasTouch: true })
    const page = await ctx.newPage()
    await go(page, `/create/contrast${PASS}`)
    await expect(page.locator('.cc-stage')).toBeVisible()
    await page.evaluate(() => document.documentElement.style.setProperty('text-size-adjust', '200%', 'important'))
    // With enlarged text Preview is in the More menu, so the toolbar keeps one row.
    await expect(previewButton(page)).toHaveCount(0)
    await moreButton(page).click()
    await previewItem(page).click()
    await expect(dialog(page)).toBeVisible()
    for (const scene of SCENES) {
      await dialog(page).locator('.ps-pick').click()
      await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
      await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
      // The headline's first line shows unless it starts too low to fit, and the band never slices a line in half.
      await expect.poll(() => page.evaluate(() => {
        const head = document.querySelector('.ctd .tp-viewport :is(h1,h2)')
        const band = document.querySelector('.ctd .tp-more-band')
        if (!head || !band?.getClientRects().length) return 'seen'
        const words = document.createRange()
        words.selectNodeContents(head)
        // From the top of an h to the tail of a g, as this face draws them.
        const ctx = document.createElement('canvas').getContext('2d')
        const { fontStyle, fontWeight, fontFamily } = getComputedStyle(head)
        ctx.font = `${fontStyle} ${fontWeight} 100px ${fontFamily}`
        const m = ctx.measureText('dhlgpy')
        const box = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent
        const lines = [...words.getClientRects()].filter((r) => r.height).map((r) => [
          r.top + (r.height * (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent)) / box,
          r.bottom - (r.height * (m.fontBoundingBoxDescent - m.actualBoundingBoxDescent)) / box])
        const end = band.getBoundingClientRect().top
        if (lines.some(([top, bottom]) => top < end - 1 && bottom > end + 1.5)) return 'cut'
        const cue = document.querySelector('.ctd .tp-more').getBoundingClientRect()
        return lines[0][1] > cue.top - 8 || lines[0][1] <= end + 1 ? 'seen' : 'covered'
      }), scene).toBe('seen')
    }
    await ctx.close()
  })
}

test('P4 from 1280 the footer lists every kind of part in every scene, and none waits behind "+1 more"', async ({ browser }) => {
  const kinds = [3, 3, 3, 3, 3]
  for (const [query, width, wider] of [[FAIL, 1280], [FAIL, 1440], [PASS, 1440], [FAIL, 1600], [FAIL, 1280, true], [FAIL, 1440, true]]) {
    const { ctx, page } = await open(browser, { width, height: 900, query })
    if (wider) await page.addStyleTag({ content: WIDER })
    await openDialog(page)
    for (const [i, scene] of SCENES.entries()) {
      await pickScene(page, scene)
      await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
      await expect(dialog(page).locator('.ps-lg:visible'), `${scene} at ${width}${wider ? ' with wider text' : ''}: kinds listed`).toHaveCount(kinds[i])
      await expect(dialog(page).getByRole('button', { name: /^\+\d+ more/ })).toHaveCount(0)
    }
    await ctx.close()
  }
})

test('P12 a scene waits for its photo, then shows whole; a photo that never comes does not hold it for good', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: PASS })
  let send
  const held = new Promise((r) => { send = r })
  await page.route(/\/samples\/from-image\/coast/, async (route) => { await held; await route.continue().catch(() => {}) })
  await openDialog(page)
  const heading = dialog(page).locator('.ctd-pg h1')
  const shown = () => heading.evaluate((h) => { let o = 1; for (let n = h; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o })
  expect(await shown(), 'nothing half drawn while the photo loads').toBe(0)
  await expect.poll(shown, 'the scene shows even with no photo').toBe(1)
  send()
  await ctx.close()
})

test('P13 a part reads apart when pointed at, pressed and chosen', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: PASS })
  await openDialog(page)
  const chip = dialog(page).locator('.ps-lg').nth(1)
  const look = () => chip.evaluate((el) => { const c = getComputedStyle(el); return `${c.backgroundColor} ${c.boxShadow}` })
  const settled = async () => { await page.waitForTimeout(300); return look() }
  await page.mouse.move(5, 5)
  const looks = [await settled()]
  await chip.hover(); looks.push(await settled())
  await page.mouse.down(); looks.push(await settled())
  await page.mouse.up(); await page.mouse.move(5, 5); looks.push(await settled())
  expect(new Set(looks).size, looks.join(' | ')).toBe(4)
  await ctx.close()
})

test('P13 the open parts list never cuts "More below"', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1024, height: 768, query: PASS })
  await openDialog(page)
  await pickScene(page, 'Text')
  const more = dialog(page).locator('.tp-more-band .tp-more')
  await expect(more).toBeVisible()
  await dialog(page).getByRole('button', { name: 'parts checked' }).click()
  await expect(dialog(page).locator('.ps-pop')).toBeVisible()
  await expect(more).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(more).toBeVisible()
  await ctx.close()
})

test('P13 on a tablet the parts button shows it opens, and the brands note is there', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 768, height: 1024, query: PASS })
  await openDialog(page)
  await expect(dialog(page).getByText('Branding projects. Sample content.')).toBeVisible()
  const button = dialog(page).getByRole('button', { name: 'parts checked' })
  const fill = () => button.evaluate((el) => getComputedStyle(el).backgroundColor)
  expect(await button.evaluate((el) => getComputedStyle(el, '::after').width), 'the up and down marks').toBe('16px')
  await page.mouse.move(5, 5)
  const closed = await fill()
  await button.press('Enter')
  await expect(dialog(page).locator('.ps-pop')).toBeVisible()
  await expect.poll(fill, 'filled while the list is open').not.toBe(closed)
  await ctx.close()
})

test('P14 on a phone the footer gives the chosen part its own result', async ({ browser }) => {
  for (const width of [320, 390]) {
    const { ctx, page } = await open(browser, { width, height: 664, query: '?fg=8A919E&bg=FFFFFF' })
    await openDialog(page)
    const info = dialog(page).locator('.ps-info')
    for (const [part, words] of [['UI parts', /Pass at 3\.1\d?:1, needs 3:1/], ['Normal text', /Normal text fails at 3\.1\d?:1, needs 4\.5:1/]]) {
      await dialog(page).locator('.ps-dock .ps-quiet').click()
      await dialog(page).locator('.ps-sheet .ps-lg').filter({ hasText: part }).click()
      await expect(info.locator('.ps-flag'), `${part} at ${width}`).toHaveText(words)
      const box = await info.evaluate((n) => n.scrollWidth - n.clientWidth)
      expect(box, `${part} fits at ${width}`).toBeLessThanOrEqual(0)
    }
    await ctx.close()
  }
})

test('P14 zoomed in or on its side, the page sits in the middle', async ({ browser }) => {
  for (const [width, height] of [[720, 450], [932, 430]]) {
    const { ctx, page } = await open(browser, { width, height })
    await openDialog(page)
    const box = await dialog(page).locator('.tp-fitted').boundingBox()
    expect(Math.abs(box.x + box.width / 2 - width / 2), `centred at ${width}`).toBeLessThanOrEqual(8)
    // The page is covered from the cue's band down, so the button never lies on words.
    await expect(dialog(page).locator('.tp-more-band .tp-more'), `the cue has its own band at ${width}`).toBeVisible()
    await ctx.close()
  }
})

test('P14 Show parts never moves a word', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: PASS })
  await openDialog(page)
  const places = () => dialog(page).locator('.tp-viewport [data-role]').evaluateAll((ns) => ns.filter((n) => n.getClientRects().length).map((n) => {
    const r = document.createRange()
    r.selectNodeContents(n)
    return [...r.getClientRects()].map((q) => `${Math.round(q.left)},${Math.round(q.top)},${Math.round(q.width)}`).join(' ')
  }))
  for (const scene of SCENES) {
    await dialog(page).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
    await expect(dialog(page).locator('.ctd-card, .tp-viewport').first()).toBeVisible()
    await page.waitForTimeout(400)
    const off = await places()
    await dialog(page).locator('.ps-tog').first().click()
    await expect(dialog(page).locator('.ps-ring').first()).toBeVisible()
    expect(await places(), scene).toEqual(off)
    await dialog(page).locator('.ps-tog').first().click()
    await expect(dialog(page).locator('.ps-ring')).toHaveCount(0)
  }
  await ctx.close()
})

test('P13 the phone scene sheet gives every scene one full row', async ({ browser }) => {
  for (const [width, height] of [[320, 568], [390, 664]]) {
    const { ctx, page } = await open(browser, { width, height, query: PASS })
    await openDialog(page)
    await dialog(page).locator('.ps-pick').click()
    const sheet = page.getByRole('dialog', { name: 'Previews' })
    const rows = await sheet.getByRole('tab').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width), Math.round(r.height)] }))
    expect(rows).toHaveLength(5)
    expect(new Set(rows.map(String)).size, JSON.stringify(rows)).toBe(1)
    expect(rows[0][2]).toBeGreaterThanOrEqual(44)
    await expect(sheet.getByText('Branding projects. Sample content.')).toBeInViewport()
    await ctx.close()
  }
})

test('P12 every outline is closed: none runs under the end of the page', async ({ browser }) => {
  for (const [width, height] of [[390, 664], [768, 1024], [1440, 900]]) {
    const { ctx, page } = await open(browser, { width, height, query: PASS })
    await openDialog(page)
    if (width < 768) {
      await dialog(page).locator('.ps-pick').click()
      await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: /^Text/ }).click()
      await dialog(page).locator('.ps-dock .ps-quiet').click()
      await page.locator('.ps-sheet .ps-lg').filter({ hasText: /^Normal text/ }).click()
    } else { await pickScene(page, 'Text'); await showParts(page).click() }
    await expect(rings(page).first()).toBeVisible()
    await expect.poll(() => page.evaluate(() => {
      const y = document.querySelector('.ctd .tp-more-band').getBoundingClientRect().top
      return [...document.querySelectorAll('.ctd .ps-ring')].filter((r) => r.getBoundingClientRect().bottom > y + 6).length
    }), `open outlines at ${width}`).toBe(0)
    await ctx.close()
  }
})

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test(`P11 a "Copied" message does not cover the Preview window at ${width}, and a failure still shows`, async ({ browser }) => {
    for (const works of [true, false]) {
      const { ctx, page } = await open(browser, { width, height, query: PASS })
      await page.evaluate((ok) => {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => (ok ? Promise.resolve() : Promise.reject(new Error('blocked'))) } })
        if (!ok) document.execCommand = () => false
      }, works)
      await page.getByRole('button', { name: 'Copy codes' }).click()
      const message = page.locator('.toast.show')
      await expect(message).toBeVisible()
      await openDialog(page)
      if (works) await expect(message).toBeHidden()
      else {
        await expect(message).toBeVisible()
        const [m, x] = await Promise.all([message.boundingBox(), dialog(page).getByRole('button', { name: 'Close preview' }).boundingBox()])
        expect(m.y, 'the message is clear of the window header').toBeGreaterThanOrEqual(x.y + x.height)
      }
      await ctx.close()
    }
  })
}

// The Alert toast sits in a sticky lane at the foot of the visible stage; in the first view it must not
// lie over any text of the page.
for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`P8 the Alert toast covers no text in the first view at ${width}`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height, query: FAIL })
    await openDialog(page)
    if (width < 768) {
      await dialog(page).locator('.ps-pick').click()
      await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: /^Alert/ }).click()
    } else {
      await pickScene(page, 'Alert')
    }
    await expect(dialog(page).getByRole('tabpanel', { name: 'Alert' })).toBeVisible()
    await expect(dialog(page).locator('.al-toast')).toBeVisible()
    const r = await page.evaluate(() => {
      const stage = document.querySelector('.ctd .tp-stage').getBoundingClientRect()
      const toast = document.querySelector('.ctd .al-toast').getBoundingClientRect()
      const hit = []
      let seen = 0
      for (const el of document.querySelectorAll('.ctd-pg--alert *')) {
        if (el.closest('.al-toast') || el.closest('svg') || el.closest('.al-lane')) continue
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
        if (!own) continue
        const b = el.getBoundingClientRect()
        if (!b.width || !b.height || b.bottom <= stage.top || b.top >= stage.bottom) continue // not in the first view
        seen++
        const x = Math.min(b.right, toast.right) - Math.max(b.left, toast.left)
        const y = Math.min(b.bottom, toast.bottom) - Math.max(b.top, toast.top)
        if (x > 1 && y > 1) hit.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}"`)
      }
      return { hit, seen, toastInView: toast.top >= stage.top && toast.bottom <= stage.bottom + 1 }
    })
    expect(r.seen, 'the first view holds text to be covered').toBeGreaterThan(3)
    expect(r.toastInView, 'the toast is held inside the visible stage').toBe(true)
    expect(r.hit, 'text under the toast').toEqual([])
    await ctx.close()
  })
}

test('P9 at 800 the toolbar button reads Preview', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 800, height: 900 })
  await expect(previewButton(page)).toHaveText('Preview')
  await ctx.close()
})

test('P3 Show parts adds no text to the page', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: FAIL })
  await openDialog(page)
  for (const scene of REAL_SCENES) {
    await pickScene(page, scene)
    await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
    const off = await stageText(page)
    await showParts(page).click()
    await expect(rings(page).first()).toBeVisible()
    expect(await stageText(page), `${scene}: the words on the page with Show parts on`).toBe(off)
    await showParts(page).click()
    await expect(rings(page)).toHaveCount(0)
  }
  await ctx.close()
})

test('P3 on a phone Show parts is in the dialog header More menu and outlines the failing parts until it is switched off', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 390, height: 844, query: FAIL })
  await openDialog(page)
  await expect(rings(page)).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'More', exact: true }).click()
  const more = page.getByRole('dialog', { name: 'More' })
  const toggle = more.getByRole('button', { name: 'Show parts' })
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await toggle.click()
  await expect(more, 'turning Show parts on closes the sheet so the page is in view').toBeHidden()
  await expect(dialog(page), 'the dialog stays open').toBeVisible()
  await expect(rings(page).first()).toBeVisible()
  await dialog(page).locator('.ps-dock .ps-quiet').click()
  await page.locator('.ps-sheet .ps-lg').filter({ hasText: /^Large text/ }).click()
  await expect(rings(page).first()).toBeVisible()
  await page.waitForTimeout(3500) // outlines used to leave by themselves after three seconds
  await expect(rings(page).first(), 'the outlines stay').toBeVisible()
  await ctx.close()
})

test('P4 the result and the legend carry the ratio once, then a verdict per job', async ({ browser }) => {
  const at = async (width, query) => {
    const opened = await open(browser, { width, height: 900, query })
    await openDialog(opened.page)
    return { ...opened, chips: dialog(opened.page).locator('.ps-lg'), flag: dialog(opened.page).locator('.ps-flag') }
  }
  // The result carries the ratio, so the legend has no ratio row.
  const wide = await at(1440, FAIL)
  await expect(wide.flag).toHaveText(/^Normal text fails at [\d.]+:1$/)
  await expect(wide.chips.filter({ hasText: /^\s*Pair/ })).toHaveCount(0)
  await expect(wide.chips.filter({ hasText: /Normal text.*4\.5:1.*Fail$/ })).toHaveCount(1)
  await wide.ctx.close()
  // Below 1280 one button lists the parts.
  const mid = await at(1024, FAIL)
  await expect(mid.flag).toContainText(/at [\d.]+:1/)
  await dialog(mid.page).getByRole('button', { name: /^\d+ parts checked$/ }).click()
  const list = mid.page.getByRole('dialog', { name: 'Parts in this scene' })
  await expect(list).toContainText(/Normal text.*4\.5:1.*Fail/)
  await expect(list).not.toContainText(/\bPair\b/)
  await mid.ctx.close()
  // 2.54:1 misses every limit.
  const none = await at(1440, '?fg=9CA3AF&bg=FFFFFF')
  await expect(none.flag).toHaveText('All fail at 2.5:1')
  await none.ctx.close()
  const pass = await at(1440, PASS)
  await expect(pass.chips.filter({ hasText: /Normal text.*Pass$/ })).toHaveCount(1)
  await pass.ctx.close()
})

test('P5 pinning a chip draws rings and no tag', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: FAIL })
  await openDialog(page)
  await expect(rings(page)).toHaveCount(0)
  await dialog(page).locator('.ps-lg').filter({ hasText: /Normal text/ }).click()
  await expect(dialog(page).locator('.ps-ring').first()).toBeVisible()
  await expect(dialog(page).locator('.ps-rtag:visible')).toHaveCount(0)
  await ctx.close()
})

for (const [width, height, how] of [[1440, 900, 'Escape'], [1440, 900, 'Close'], [390, 844, 'Escape']]) {
  test(`P6 ${how} shuts the dialog at ${width} and focus returns to what opened it`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height })
    await openDialog(page)
    if (how === 'Escape') await page.keyboard.press('Escape')
    else await dialog(page).getByRole('button', { name: 'Close' }).first().click()
    await expect(dialog(page)).toBeHidden()
    await expect(width < 390 ? moreButton(page) : previewButton(page)).toBeFocused()
    await ctx.close()
  })
}

const SIZES = [[390, 844], [768, 1024], [1024, 768], [1366, 768], [1440, 900]]
for (const theme of ['light', 'dark']) {
  for (const [width, height] of SIZES) {
    test(`P7 ${width}x${height} ${theme}: only the stage scrolls, never the dialog or the page`, async ({ browser }) => {
      const { ctx, page } = await open(browser, { width, height, theme })
      const pageScrolls = () => page.evaluate(() => {
        const d = document.documentElement
        return { doc: d.scrollHeight - innerHeight, body: document.body.scrollHeight - innerHeight, x: d.scrollWidth - innerWidth }
      })
      const before = await pageScrolls()
      expect(before.doc, 'the page scrolls with the dialog shut').toBeLessThanOrEqual(1)
      expect(before.x).toBeLessThanOrEqual(1)
      await openDialog(page)
      for (const scene of SCENES) {
        if (width < 768) {
          await dialog(page).locator('.ps-pick').click()
          await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
          await expect(page.getByRole('dialog', { name: 'Previews' })).toBeHidden()
        } else {
          await dialog(page).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
        }
        await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
        const bad = await page.evaluate(() => {
          const root = document.querySelector('.ctd')
          const out = []
          for (const el of [root, ...root.querySelectorAll('*')]) {
            if (el.closest('.tp-stage')) continue
            const cs = getComputedStyle(el)
            if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) out.push(`${el.className} y ${el.scrollHeight}>${el.clientHeight}`)
            if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) out.push(`${el.className} x ${el.scrollWidth}>${el.clientWidth}`)
          }
          const r = root.getBoundingClientRect()
          if (r.width > innerWidth + 1 || r.height > innerHeight + 1) out.push('dialog larger than the viewport')
          return out
        })
        expect(bad, `${scene}: parts of the dialog outside the stage scroll`).toEqual([])
      }
      await page.keyboard.press('Escape')
      await expect(dialog(page)).toBeHidden()
      const after = await pageScrolls()
      expect(after.doc, 'the page scrolls once the dialog is shut').toBeLessThanOrEqual(1)
      expect(after.x).toBeLessThanOrEqual(1)
      await ctx.close()
    })
  }
}

// BREAK: give the toast back its 200px width on a phone and it covers the card's button.
for (const [width, height] of [[320, 568], [360, 640], [390, 600], [390, 664]]) {
  test(`at ${width}x${height} the Alert scene's toast leaves the card's button clear`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height, query: PASS })
    await openDialog(page)
    await dialog(page).locator('.ps-dock button').first().click()
    await dialog(page).locator('.ps-sheet button').filter({ hasText: 'Alert' }).first().click()
    await expect(dialog(page).locator('.al-toast')).toBeVisible()
    await page.waitForTimeout(400)
    const toast = await dialog(page).locator('.al-toast').boundingBox()
    const button = await dialog(page).locator('.al-act').boundingBox()
    expect(button.y + button.height).toBeLessThanOrEqual(toast.y)
    // Scrolled to the end, it leaves the total clear too.
    await dialog(page).locator('.tp-stage').first().evaluate((el) => { el.scrollTop = el.scrollHeight })
    await page.waitForTimeout(200)
    const end = await dialog(page).locator('.al-toast').boundingBox()
    const total = await dialog(page).locator('.al-sum .is-tot').boundingBox()
    expect(total.y + total.height).toBeLessThanOrEqual(end.y)
    await ctx.close()
  })
}

for (const [width, height] of [[320, 640], [390, 844]]) {
  test(`at ${width}x${height} every Preview scene keeps its header bar and "Scroll the preview down"`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height })
    await openDialog(page)
    await dialog(page).locator('.ps-pick').click()
    const sheet = page.getByRole('dialog', { name: 'Previews' })
    const names = await sheet.getByRole('tab').allTextContents()
    expect(names.length, 'the dialog lists its scenes').toBeGreaterThanOrEqual(5)
    for (let i = 0; i < names.length; i++) {
      if (i > 0) await dialog(page).locator('.ps-pick').click()
      await sheet.getByRole('tab').nth(i).click()
      await expect(sheet).toHaveCount(0)
      await expect(dialog(page).locator('.pg-top'), `${names[i]}: header bar`).toBeVisible()
      await expect(dialog(page).getByRole('button', { name: 'Scroll the preview down' }), `${names[i]}: more below`).toBeVisible()
    }
    await ctx.close()
  })
}

test('at 800 the footer gives the result in words and leaves the size note to screen readers', async ({ browser }) => {
  for (const [query, words] of [[FAIL, /^Normal text fails at [\d.]+:1$/], [PASS, /^Every part passes, [\d.]+:1$/]]) {
    const { ctx, page } = await open(browser, { width: 800, height: 900, query })
    await openDialog(page)
    const foot = dialog(page).locator('.ps-foot')
    const shown = query === FAIL ? foot.locator('.ctd-flag-short') : foot.locator('.ps-flag-short')
    await expect(shown).toHaveText(words)
    await expect(shown).toBeVisible()
    expect((await shown.boundingBox()).width, 'the words are on screen').toBeGreaterThan(20)
    await expect(foot).not.toContainText('Pass as text')
    const note = foot.locator('.ps-label')
    await expect(note).toContainText('px wide')
    expect((await note.boundingBox()).width, 'the size note takes no room').toBeLessThanOrEqual(1)
    await ctx.close()
  }
})

test('a page narrower than the stage sits in its middle', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900 })
  await openDialog(page)
  await pickScene(page, 'Form')
  const middle = () => dialog(page).locator('.tp-fitted').first().evaluate((n) => { const r = n.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.left + r.width / 2)] })
  const [wide, centre] = await middle() // Desktop fills the stage.
  for (const device of ['Phone', 'Tablet']) {
    await dialog(page).getByText(device, { exact: true }).first().click()
    await expect.poll(async () => { const [width, at] = await middle(); return width < wide - 100 && Math.abs(at - centre) <= 1 }, `${device} is off centre`).toBe(true)
  }
  await ctx.close()
})

test('the opening view ends above "More below", and both go once the preview is scrolled', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 800, height: 700 })
  await openDialog(page)
  const stage = dialog(page).locator('.tp-stage').first()
  const more = dialog(page).getByRole('button', { name: 'Scroll the preview down' })
  const band = dialog(page).locator('.tp-more-band')
  await expect(more).toBeVisible()
  // The page's own colour lies over its foot, so no line is left cut under the button.
  await expect(band).toHaveCSS('position', 'absolute')
  await expect(band).toHaveCSS('background-image', /linear-gradient/)
  const [over, under] = [await band.boundingBox(), await stage.boundingBox()]
  expect(over.y, 'the page ends above the button').toBeLessThan(under.y + under.height - 40)
  await more.focus()
  await stage.evaluate((s) => s.scrollTo({ top: 60 }))
  await expect(band).toBeHidden()
  await expect(stage, 'the keyboard keeps its place').toBeFocused()
  await stage.evaluate((s) => s.scrollTo({ top: 0 }))
  await expect(more, 'back at the top').toBeVisible()
  await ctx.close()
})
