// The kit page sheet: "Download colour page" (Palette), "Download tints page" (Tints) and "Download status colours
// page" (Semantic Colour) open one sheet that downloads the tool as one 2560 x 1440 PNG page of a guideline kit.
//
// Signed out the visitor gets the Toolbook page, or on Palette the palette card, with no account. A Pro look shows a sample page,
// what Pro adds and the live price, and its primary button starts the trial, with "Use Toolbook, free" beside it. The document route is answered by
// the real handler in node (kit-page-route.js), so the PNG is the page the deploy would send.
//
// Seen to fail: against main, where the sheet and these entries do not exist. MUTATIONS: in KitPageSheet.jsx make
// the primary button always "Download PNG" (the Foundry check fails); drop the "Use Toolbook, free" button; make
// `onClose` unreachable from Escape (the Esc checks fail); in useKitPageExport.js render at `scale: 1` (the size check fails).
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { routeKitPage, pngSize } from './kit-page-route.js'
import { withAvailability } from './price-payload.js'

const TOOLS = [
  { name: 'Palette', route: '/create/palette', title: 'Download colour page', open: async (page) => {
    await page.getByRole('button', { name: 'Save or share' }).click()
    await page.getByRole('dialog', { name: 'Save or share' }).getByRole('button', { name: /Download colour page/ }).click()
  } },
  { name: 'Tints', route: '/create/tint', title: 'Download tints page', open: async (page) => {
    await page.getByRole('button', { name: 'Copy or save' }).click()
    await page.getByRole('menuitem', { name: 'Download tints page', exact: true }).click()
  } },
  { name: 'Semantic', route: '/create/semantic-color', title: 'Download status colours page', open: async (page) => {
    await page.getByRole('button', { name: 'Save or share', exact: true }).filter({ visible: true }).click()
    await page.getByRole('menuitem', { name: 'Download status colours page', exact: true }).click()
  } },
]

const sheetOf = (page, title) => page.getByRole('dialog', { name: title })

async function openSheet(page, tool) {
  watch(page, 'a signed-out designer who wants the page as a picture')
  await routeKitPage(page)
  await go(page, tool.route)
  await tool.open(page)
  const sheet = sheetOf(page, tool.title)
  await expect(sheet).toBeVisible({ timeout: 15000 })
  return sheet
}

async function downloadPng(page, sheet) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    sheet.getByRole('button', { name: 'Download PNG', exact: true }).click(),
  ])
  const file = await download.createReadStream()
  const chunks = []
  for await (const c of file) chunks.push(c)
  return { name: download.suggestedFilename(), size: pngSize(Buffer.concat(chunks)) }
}

test.describe('Palette: the sheet', () => {
  const tool = TOOLS[0]

  test('opens on Toolbook with five looks, and Foundry signed out shows the sample and the trial button', async ({ page }) => {
    const sheet = await openSheet(page, tool)
    await expect(sheet.getByRole('radio')).toHaveCount(5)
    await expect(sheet.getByRole('radio', { name: /Toolbook/ })).toBeChecked()
    await expect(sheet.getByRole('button', { name: 'Download PNG', exact: true })).toBeVisible()

    await sheet.getByRole('radio', { name: /Foundry/ }).check({ force: true })
    await expect(sheet.getByRole('region', { name: 'Preview' }).getByText('Sample, in our brand')).toBeVisible()
    await expect(sheet.getByText('In your colours and type', { exact: true })).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'Start 7-day free trial' })).toBeVisible()
    await expect(sheet.getByRole('link', { name: 'All plans' })).toHaveAttribute('href', '/plans')
    await expect(sheet.getByRole('button', { name: 'Download PNG', exact: true }), 'no PNG of a Pro look for a signed-out visitor').toHaveCount(0)

    await sheet.getByRole('button', { name: 'Use Toolbook, free' }).click()
    await expect(sheet.getByRole('radio', { name: /Toolbook/ })).toBeChecked()
    await expect(sheet.getByRole('button', { name: 'Download PNG', exact: true })).toBeVisible()
  })

  // MUTATION: type the price instead of reading `offer`.
  test('the price beside the trial is the live one, and is left out when there is none', async ({ page }) => {
    let prices = { monthly: { usd: 9 }, yearly: { usd: 60 } }
    await page.route('**/api/get-prices*', (r) => (prices ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(prices)) }) : r.abort()))
    const sheet = await openSheet(page, tool)
    await sheet.getByRole('radio', { name: /Foundry/ }).check({ force: true })
    await expect(sheet.locator('.kps-price')).toContainText('US$5')
    await expect(sheet.locator('.kps-price')).toContainText('a month, billed yearly')
    const first = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 7); return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'long' }) })
    await expect(sheet.locator('.kps-terms')).toContainText(`US$0 today, then US$60 a year from ${first}.`)
    prices = null
    await page.reload()
    await tool.open(page)
    await sheet.getByRole('radio', { name: /Foundry/ }).check({ force: true })
    await expect(sheet.locator('.kps-terms')).toContainText('7 days free, then a paid plan.')
    await expect(sheet.locator('.kps-foot')).not.toContainText('$')
  })

  test('All plans opens the plans page, and Back returns to the palette with no sheet over it', async ({ page }) => {
    const sheet = await openSheet(page, tool)
    await sheet.getByRole('radio', { name: /Foundry/ }).check({ force: true })
    await sheet.getByRole('link', { name: 'All plans' }).click()
    await expect(page).toHaveURL(/\/plans$/)
    await expect(page.locator('.kps-layer')).toHaveCount(0)
    await page.goBack()
    await expect(page).toHaveURL(/\/create\/palette/)
    await expect(page.locator('.kps-layer')).toHaveCount(0)
  })

  test('the trial button opens the Pro offer, and asks the server for no Pro page', async ({ page }) => {
    watch(page, 'a signed-out designer who likes a Pro look')
    const asked = await routeKitPage(page)
    await go(page, tool.route)
    await tool.open(page)
    const sheet = sheetOf(page, tool.title)
    await sheet.getByRole('radio', { name: /Foundry/ }).check({ force: true })
    await sheet.getByRole('button', { name: 'Start 7-day free trial' }).click()
    await expect(page.getByRole('dialog', { name: /Download it in every look/ })).toBeVisible()
    expect(asked.map((a) => a.theme).filter((t) => t !== '45-uil4b')).toEqual([])
  })

  // The card is drawn in the browser. MUTATIONS: drop CARD from `allowed` (the trial button takes the place of Download); send the card through
  // exporter.run (the server is down here, so nothing downloads).
  test('the palette card downloads at 1200 by 630 with no account, even while the pages can’t be drawn', async ({ page }) => {
    watch(page, 'a signed-out designer who wants only the colours')
    await page.route(/\/api\/ai\?export=document/, (r) => r.abort())
    await go(page, tool.route)
    await tool.open(page)
    const sheet = sheetOf(page, tool.title)
    await sheet.getByRole('radio', { name: 'Palette card, free' }).check({ force: true })
    await expect(sheet.getByRole('img', { name: /^Palette card: #/ })).toBeVisible()
    await expect(sheet.getByText('Free, no account needed. Has a small UI L4B credit.')).toBeVisible()
    const out = await downloadPng(page, sheet)
    expect(out.name).toBe('untitled-palette.png')
    expect(out.size).toEqual({ width: 1200, height: 630 })
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    await expect(sheet).toBeHidden()
  })

  // MUTATION: draw the card's credit whatever the plan is; the corner keeps the credit's grey.
  test('the card carries the credit on Free and none on Pro', async ({ page }) => {
    const corner = async (sheet) => {
      await sheet.getByRole('radio', { name: /Palette card/ }).check({ force: true })
      const img = sheet.getByRole('img', { name: /^Palette card: #/ })
      await expect(img).toBeVisible()
      // One point inside the credit and one under it, in the same column.
      return img.evaluate(async (el) => {
        await el.decode()
        const c = document.createElement('canvas'); c.width = el.naturalWidth; c.height = el.naturalHeight
        const g = c.getContext('2d'); g.drawImage(el, 0, 0)
        const at = (x, y) => [...g.getImageData(x * (c.width / 1200), y * (c.height / 630), 1, 1).data].join()
        return [at(1170, 26), at(1170, 200)]
      })
    }
    const free = await corner(await openSheet(page, tool))
    expect(free[0], 'the credit is drawn').not.toBe(free[1])
    await page.keyboard.press('Escape')
    await signIn(page, { plan: 'pro' })
    await routeKitPage(page, { plan: { id: 'pro' } })
    await go(page, tool.route)
    await tool.open(page)
    const sheet = sheetOf(page, tool.title)
    await expect(sheet.getByText('Free', { exact: true })).toHaveCount(0)
    const pro = await corner(sheet)
    expect(pro[0], 'no credit on Pro').toBe(pro[1])
    await sheet.getByRole('radio', { name: 'Foundry' }).check({ force: true })
    await expect(sheet.getByRole('button', { name: 'Download PNG', exact: true })).toBeVisible()
    await expect(sheet.locator('.kps-preview iframe')).toBeVisible({ timeout: 30000 })
  })

  test('a signed-out visitor downloads the Toolbook PNG at 2560 by 1440, no sign-in', async ({ page }) => {
    const sheet = await openSheet(page, tool)
    const out = await downloadPng(page, sheet)
    expect(out.name, 'no project name: the page is said once').toBe('untitled-palette-toolbook.png')
    expect(out.size, 'the file is a PNG').not.toBeNull()
    expect(out.size).toEqual({ width: 2560, height: 1440 })
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    await expect(sheet, 'the sheet closes after a download').toBeHidden()
  })

  test('Escape closes the sheet', async ({ page }) => {
    const sheet = await openSheet(page, tool)
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
  })
})

test.describe('Palette: the sheet at 390 on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('the close button is at least 44px and closes the sheet', async ({ page }) => {
    const sheet = await openSheet(page, TOOLS[0])
    const close = sheet.getByRole('button', { name: 'Close' })
    const box = await close.boundingBox()
    expect(box.width, 'close is 44px wide').toBeGreaterThanOrEqual(44)
    expect(box.height, 'close is 44px tall').toBeGreaterThanOrEqual(44)
    await close.click()
    await expect(sheet).toBeHidden()
  })

  // MUTATION: drop useCloseOnBack from KitPageSheet.jsx; Back leaves the tool with the sheet still up.
  for (const tool of TOOLS) {
    test(`${tool.name}: Back closes the sheet and stays on the tool`, async ({ page }) => {
      const sheet = await openSheet(page, tool)
      await page.goBack()
      await expect(sheet).toBeHidden()
      expect(new URL(page.url()).pathname).toBe(tool.route)
    })
  }
})

for (const tool of TOOLS.slice(1)) {
  test.describe(`${tool.name}: the sheet`, () => {
    test('opens on Toolbook with four looks, and downloads a 2560 by 1440 PNG signed out', async ({ page }) => {
      const sheet = await openSheet(page, tool)
      await expect(sheet.getByRole('radio')).toHaveCount(4)
      await expect(sheet.getByRole('radio', { name: /Toolbook/ })).toBeChecked()
      const out = await downloadPng(page, sheet)
      expect(out.size).toEqual({ width: 2560, height: 1440 })
      await expect(sheet).toBeHidden()
    })

    test('Escape closes the sheet', async ({ page }) => {
      const sheet = await openSheet(page, tool)
      await page.keyboard.press('Escape')
      await expect(sheet).toBeHidden()
    })
  })
}

// A page the server will not draw because the colours cannot reach the contrast it needs answers 422
// { code: 'contrast' }. Trying again gives the same answer, so the sheet says what to change and offers no retry.
// MUTATIONS: in useKitPageExport.js stop mapping 'low-contrast' to KIT_PAGE_CONTRAST_LINE (the download test fails);
// in exportRefusal.js change KIT_PAGE_CONTRAST_LINE (both tests fail).
const CAPTURE_DIR = process.env.KIT_PAGE_CAPTURE_DIR
const CONTRAST_LINE = /Some of your colours are too close on this look’s page\. Change a status colour in Semantic Colour or a colour in Palette, or pick another look\./

async function openRefused(page) {
  watch(page, 'a designer whose colours the page cannot be drawn in')
  await routeKitPage(page)
  // Registered after the real handler, so it answers first.
  await page.route(/\/api\/ai\?export=document/, (route) => route.fulfill({
    status: 422, contentType: 'application/json', body: JSON.stringify({ code: 'contrast' }),
  }))
  await go(page, TOOLS[0].route)
  await TOOLS[0].open(page)
  const sheet = sheetOf(page, TOOLS[0].title)
  await expect(sheet).toBeVisible({ timeout: 15000 })
  return sheet
}

for (const width of [390, 1440]) {
  test.describe(`Palette: a contrast refusal at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 }, hasTouch: width === 390 })

    test('a refused download says what to change', async ({ page }) => {
      const sheet = await openRefused(page)
      await sheet.getByRole('button', { name: 'Download PNG', exact: true }).click()
      // The preview panel already shows the line, so the sheet does not repeat it in an alert: it shows exactly once.
      await expect(sheet.getByText(CONTRAST_LINE)).toHaveCount(1, { timeout: 15000 })
      await expect(sheet.getByText(CONTRAST_LINE)).toBeVisible()
      await expect(sheet.getByRole('alert'), 'the alert would repeat the line').toHaveCount(0)
      await expect(sheet.getByRole('button', { name: 'Try again' }), 'the same answer would come back').toHaveCount(0)
      await expect(sheet, 'a refusal keeps the sheet open').toBeVisible()
      if (CAPTURE_DIR) await page.screenshot({ path: `${CAPTURE_DIR}/contrast-${width}.png` })
    })

    // The preview panel shows the same line with no "Try again".
    test('the preview panel shows the contrast line and no Try again', async ({ page }) => {
      const sheet = await openRefused(page)
      await expect(sheet.getByText(CONTRAST_LINE)).toBeVisible({ timeout: 15000 })
      await expect(sheet.getByRole('button', { name: 'Try again' }), 'the same answer would come back').toHaveCount(0)
    })
  })
}

// MUTATIONS: in KitPageSheet.jsx drop the `.focus()` in the retry effect (the focus test fails); drop its
// `clearError()` (the failure line test fails).
test.describe('Palette: a preview that failed and then arrived', () => {
  async function failThenRetry(page) {
    watch(page, 'a designer on a connection that drops and comes back')
    await routeKitPage(page)
    let down = true
    await page.route(/\/api\/ai\?export=document/, (route) => (down ? route.abort() : route.fallback()))
    await go(page, TOOLS[0].route)
    await TOOLS[0].open(page)
    const sheet = sheetOf(page, TOOLS[0].title)
    await expect(sheet.getByRole('button', { name: 'Try again' })).toBeVisible({ timeout: 15000 })
    await sheet.getByRole('button', { name: 'Download PNG', exact: true }).click()
    await expect(sheet.getByRole('alert')).toBeVisible()
    down = false
    await sheet.getByRole('button', { name: 'Try again' }).click()
    await expect(sheet.locator('.kps-preview iframe')).toBeVisible({ timeout: 20000 })
    return sheet
  }

  test('focus stays in the sheet, on the picked look', async ({ page }) => {
    const sheet = await failThenRetry(page)
    await expect(sheet.getByRole('radio', { name: /Toolbook/ })).toBeFocused()
  })

  test('the old failure line goes', async ({ page }) => {
    const sheet = await failThenRetry(page)
    await expect(sheet.getByRole('alert')).toHaveCount(0)
  })
})

// MUTATION: in kit-page-sheet.css drop the `body:has(.kps-layer) .toast` rule; the message sits over the sheet.
for (const [width, height] of [[390, 600], [390, 664], [768, 1024], [1440, 900]]) {
  test.describe(`Palette: the sheet at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1200 })

    // MUTATION: in kit-page-sheet.css give .kps-sheet `max-height: 760px`; at 390x600 its head is above the screen.
    test('the preview, the looks, Close and Download are all reachable', async ({ page }) => {
      const sheet = await openSheet(page, TOOLS[0])
      for (const part of [sheet.getByRole('button', { name: 'Close' }), sheet.locator('.kps-preview .kps-page'), sheet.locator('.kps-grid'), sheet.getByRole('button', { name: 'Download PNG', exact: true })]) {
        await part.scrollIntoViewIfNeeded()
        await expect(part).toBeInViewport({ ratio: 0.99 })
        await part.click({ trial: true })
      }
    })

    test('a message from the page waits behind the sheet and shows after it closes', async ({ page }) => {
      const sheet = await openSheet(page, TOOLS[0])
      await expect(sheet.locator('.kps-preview iframe')).toBeVisible({ timeout: 20000 })
      // The toast takes no pointer, so it is given one here: the hit test then says what is painted on top.
      await page.addStyleTag({ content: '.toast { pointer-events: auto !important; }' })
      await page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message: 'Opened the shared palette.', type: 'success' } })))
      const toast = page.locator('.toast.show')
      await expect(toast).toBeVisible()
      const onTop = () => toast.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      })
      await expect.poll(onTop, 'nothing of the sheet is under the message').toBe(false)
      // MUTATION: in KitPageSheet.jsx drop cover(true); this message lasts 2.3 seconds, so it is gone by now.
      await page.waitForTimeout(3500)
      await page.keyboard.press('Escape')
      await expect(sheet).toBeHidden()
      await expect.poll(onTop, 'the message is seen once the sheet has gone').toBe(true)
      await expect(page.locator('.toast.show'), 'its clock starts again').toHaveCount(0, { timeout: 6000 })
    })
  })
}

// The failure line sits with the button. MUTATION: move it back into `.kps-body` and it is below the fold on a short phone.
for (const tool of TOOLS) {
  test.describe(`${tool.name}: a download that fails on a short phone`, () => {
    test.use({ viewport: { width: 390, height: 600 }, hasTouch: true })

    test('the message and the button are both on screen, and it can be tried again', async ({ page }) => {
      const sheet = await openSheet(page, tool)
      await expect(sheet.locator('.kps-preview iframe')).toBeVisible({ timeout: 30000 })
      await page.route(/\/api\/ai\?export=document/, (r) => r.abort())
      const button = sheet.getByRole('button', { name: 'Download PNG', exact: true })
      await button.click()
      await expect(sheet.getByRole('alert')).toBeInViewport({ ratio: 1 })
      await expect(button).toBeInViewport({ ratio: 1 })
      await expect(button).toBeEnabled()
    })
  })
}

test.describe('Palette: Bigger on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true })

  // MUTATIONS: give the big view the sheet's own onClose (the sheet goes too); give .kps-big-page `width: 100%` (it is no bigger).
  for (const way of ['Close', 'Back', 'Escape']) {
    test(`the page opens larger, and ${way} returns to the sheet`, async ({ page }) => {
      const sheet = await openSheet(page, TOOLS[0])
      await sheet.getByRole('radio', { name: /Foundry/ }).check({ force: true })
      const usual = (await sheet.locator('.kps-preview .kps-page').boundingBox()).width
      await sheet.getByRole('button', { name: 'Bigger' }).click()
      const big = page.getByRole('dialog', { name: 'Foundry, bigger' })
      await expect(big).toBeVisible()
      expect((await big.locator('.kps-page').boundingBox()).width).toBeGreaterThan(usual * 2)
      if (way === 'Close') await big.getByRole('button', { name: 'Close' }).click()
      else if (way === 'Back') await page.goBack()
      else await page.keyboard.press('Escape')
      await expect(big).toBeHidden()
      await expect(sheet).toBeVisible()
      await expect(sheet.getByRole('button', { name: 'Bigger' })).toBeFocused()
    })
  }
})

// MUTATION: `align-items: center` on .kps-big-scroll; the top of the page is above the scroll area, out of reach.
test.describe('Bigger with text at 200% on the smallest phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })
  test('the top of the page can be reached', async ({ page }) => {
    const sheet = await openSheet(page, TOOLS[0])
    await page.addStyleTag({ content: '.kps-sheet, .kps-sheet * { -webkit-text-size-adjust: 200% !important; text-size-adjust: 200% !important }' })
    await expect(sheet).toHaveAttribute('data-large')
    await sheet.getByRole('button', { name: 'Bigger' }).click()
    const above = await page.locator('.kps-big-scroll').evaluate((el) => { el.scrollTop = 0; return el.getBoundingClientRect().top - el.querySelector('.kps-page').getBoundingClientRect().top })
    expect(above).toBeLessThanOrEqual(0)
  })
})

// Every part of the sheet is inside it, on a Free plan with a Pro look picked, which is the fullest state.
// MUTATIONS: let .kps-foot wrap its two buttons; drop the [data-flow] rules (1024x500 and enlarged text are cut).
const cutOff = (sheet) => sheet.evaluate((el) => {
  const flow = el.hasAttribute('data-flow'), box = el.getBoundingClientRect(), out = []
  for (const part of el.querySelectorAll('h2, h3, button, a, .kps-preview, .kps-cap, .kps-price, .kps-terms span, .kps-look-name, .kps-gives li')) {
    const r = part.getBoundingClientRect()
    if (!r.width || !r.height) continue
    const says = (part.textContent || part.className).trim().slice(0, 24)
    if (r.right > box.right + 1 || r.left < box.left - 1 || (!flow && (r.bottom > box.bottom + 1 || r.top < box.top - 1))) out.push(`${says} is outside`)
    if (getComputedStyle(part).display !== 'inline' && part.scrollWidth > part.clientWidth + 1) out.push(`${says} is cut`)
  }
  const stage = el.querySelector('.kps-stage').getBoundingClientRect()
  for (const part of el.querySelectorAll('.kps-mid > *')) if (part.getBoundingClientRect().height && part.getBoundingClientRect().bottom > stage.bottom + 1) out.push('the page runs under the looks')
  const two = el.querySelector('.kps-two')
  if (two) for (const b of two.children) if (b.getBoundingClientRect().left < two.getBoundingClientRect().left - 1) out.push(`${b.textContent} is past the margin`)
  return out
})
for (const [width, height, percent, font] of [[320, 568], [320, 568, 0, 'Arial, "Liberation Sans"'], [360, 640, 0, 'Arial, "Liberation Sans"'], [390, 600], [390, 664], [768, 1024], [1024, 640], [1024, 500], [844, 390], [1440, 900], [390, 664, 200]]) {
  test.describe(`nothing is cut off at ${width}x${height}${percent ? ` with text at ${percent}%` : ''}${font ? ' in a wider font' : ''}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1000, isMobile: !!percent })

    for (const tool of TOOLS) {
      test(tool.name, async ({ page }) => {
        await openSheet(page, tool)
        const sheet = page.locator('.kps-sheet') // its title names the page, which changes with the look
        if (font) await page.addStyleTag({ content: `.kps-layer, .kps-layer button { font-family: ${font} !important }` })
        if (percent) {
          await page.addStyleTag({ content: `.kps-sheet, .kps-sheet * { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important }` })
          await expect(sheet).toHaveAttribute('data-large')
        }
        for (const look of [/Toolbook/, /Foundry/]) {
          await sheet.getByRole('radio', { name: look }).check({ force: true })
          await page.waitForTimeout(400)
          expect(await cutOff(sheet)).toEqual([])
        }
        const start = sheet.getByRole('button', { name: 'Start 7-day free trial' })
        await start.scrollIntoViewIfNeeded()
        await expect(start).toBeInViewport({ ratio: 0.99 })
      })
    }
  })
}
