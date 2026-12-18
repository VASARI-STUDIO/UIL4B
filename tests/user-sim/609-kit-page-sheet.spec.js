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
  { name: 'Tints', route: '/create/tint', title: 'Download tints page', open: async (page) => {
    await page.getByRole('button', { name: 'Copy or save' }).click()
    await page.getByRole('menuitem', { name: 'Download tints page', exact: true }).click()
  } },
  { name: 'Semantic', route: '/create/semantic-color', title: 'Download colour roles page', open: async (page) => {
    await page.getByRole('button', { name: 'Download colour roles page' }).first().click()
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
