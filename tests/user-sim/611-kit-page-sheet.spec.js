// The kit page sheet: "Download colour page" (Palette), "Download tints page" (Tints) and "Download colour roles
// page" (Semantic Colour) open one sheet that downloads the tool as one 2560 x 1440 PNG page of a guideline kit.
//
// Signed out the visitor gets the Toolbook page with no account. A Pro look shows a sample page and the Pro line,
// and its primary button starts the trial, with "Use Toolbook PNG" beside it. The document route is answered by
// the real handler in node (kit-page-route.js), so the PNG is the page the deploy would send.
//
// Seen to fail: against main, where the sheet and these entries do not exist. MUTATIONS: in KitPageSheet.jsx make
// the primary button always "Download PNG" (the Foundry check fails); drop the "Use Toolbook PNG" button; make
// `onClose` unreachable from Escape (the Esc checks fail); in useKitPageExport.js render at `scale: 1` (the size check fails).
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { routeKitPage, pngSize } from './kit-page-route.js'

const TOOLS = [
  { name: 'Palette', route: '/create/palette', title: 'Download colour page', open: async (page) => {
    await page.getByRole('button', { name: 'Save or share' }).click()
    await page.getByRole('dialog', { name: 'Save, share and export this palette' }).getByRole('button', { name: /Download colour page/ }).click()
  } },
  { name: 'Tints', route: '/create/tint', title: 'Download “Colour roles” page', open: async (page) => {
    await page.getByRole('button', { name: 'Copy or save' }).click()
    await page.getByRole('menuitem', { name: 'Download tints page', exact: true }).click()
  } },
  { name: 'Semantic', route: '/create/semantic-color', title: 'Download colour roles page', open: async (page) => {
    await page.getByRole('button', { name: /^Download (colour roles page|page, colour roles)$/ }).first().click()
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

async function downloadToolbook(page, sheet) {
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

  test('opens on Toolbook with four looks, and Foundry signed out shows the sample and the trial button', async ({ page }) => {
    const sheet = await openSheet(page, tool)
    await expect(sheet.getByRole('radio')).toHaveCount(4)
    await expect(sheet.getByRole('radio', { name: /Toolbook/ })).toBeChecked()
    await expect(sheet.getByRole('button', { name: 'Download PNG', exact: true })).toBeVisible()

    await sheet.getByRole('radio', { name: /Foundry/ }).check({ force: true })
    await expect(sheet.getByText('Sample: UI L4B')).toBeVisible()
    await expect(sheet.getByText(/This is a sample page\. Pro draws Foundry in your own colours/)).toBeVisible()
    await expect(sheet.getByRole('button', { name: /Start the 7-day free trial/ })).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'Use Toolbook PNG' })).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'Download PNG', exact: true }), 'no PNG of a Pro look for a signed-out visitor').toHaveCount(0)

    await sheet.getByRole('button', { name: 'Use Toolbook PNG' }).click()
    await expect(sheet.getByRole('radio', { name: /Toolbook/ })).toBeChecked()
    await expect(sheet.getByRole('button', { name: 'Download PNG', exact: true })).toBeVisible()
  })

  test('a signed-out visitor downloads the Toolbook PNG at 2560 by 1440, no sign-in', async ({ page }) => {
    const sheet = await openSheet(page, tool)
    const out = await downloadToolbook(page, sheet)
    expect(out.name).toMatch(/\.png$/)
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
      const out = await downloadToolbook(page, sheet)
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
