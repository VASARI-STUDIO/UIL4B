// THE KIT EDITOR, END TO END: type a colour name, turn a page off, export, reload, and reach everything on a phone.
//
// Path: a saved project's tool page -> Export -> Toolbook -> "Edit words and pages" -> the page colour field ("Colour name · The page")
// gets "Sandbar" -> the frame's page shows it -> the Pages tab turns one page off -> the tab count, the strip and (on a phone) the pager
// agree -> reload: the edits are still there -> the website zip from the real handler contains "Sandbar" -> at 390 the tabs, the pager
// and the foot can all be reached.
//
// MUTATIONS (each must fail the step named after it):
//   - EditStage: stop posting echoText / drop the server redraw       -> "the frame's page shows Sandbar"
//   - useEditor.togglePage: call store.setPageOn with the wrong flag  -> "the tab, the strip and the pager agree"
//   - store.write: skip storage.setItem                               -> "the edits survive a reload"
//   - useKitEdits / live-preview body: leave kitEdits out of the document request -> "the zip carries Sandbar"
//   - CSS: .xk[data-kit-editing] .xk-ft{display:none} on a phone      -> "at 390 the tabs and the foot are reachable"
// Viewport shots only (fullPage turns touch off in mobile contexts).
import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { chooseKit, exportPanel, kitCard, primaryButton } from './export-rows.js'
import { serveExportRoutes } from './export-live.js'

function savedProject() {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27']
  const now = new Date().toISOString()
  return { id: 'kerbside', name: 'Kerbside', design, createdAt: now, updatedAt: now }
}

async function openExport(page) {
  await go(page, '/projects/kerbside')
  await page.locator('.pjv-go').first().click()
  await expect(page).not.toHaveURL(/\/projects\//)
  await page.getByRole('button', { name: /^Export/ }).first().click()
  const panel = exportPanel(page)
  await expect(panel).toBeVisible()
  await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
  return panel
}
const openEdit = async (panel) => {
  await kitCard(panel, 'Toolbook').click()
  await panel.getByRole('button', { name: 'Edit words and pages' }).click()
  await expect(panel.getByRole('tab', { name: /^Words/ })).toBeVisible()
}
const counts = async (panel) => {
  const t = await panel.getByRole('tab', { name: /^Pages/ }).innerText()
  const m = /(\d+)\/(\d+)/.exec(t)
  return { on: Number(m[1]), all: Number(m[2]) }
}
const shown = (page) => page.frameLocator('.xk-ef-box iframe:not(.is-pending)').locator('[data-slot="palette.text-b"]').first()

test('the kit editor: edit, switch a page off, reload, export, phone', async ({ page }) => {
  watch(page, 'the kit editor end to end')
  await serveExportRoutes(page)
  await signIn(page, { plan: 'pro', projects: [savedProject()] })
  let panel = await openExport(page)
  await openEdit(panel)

  await test.step('the frame\'s page shows Sandbar', async () => {
    await panel.getByLabel('Colour name · The page').fill('Sandbar')
    await expect(shown(page)).toHaveText('Sandbar', { timeout: 15_000 })
  })

  let before
  await test.step('the tab, the strip and the pager agree', async () => {
    await panel.getByRole('tab', { name: /^Pages/ }).click()
    before = await counts(panel)
    expect(before.on).toBe(before.all)
    await panel.getByRole('switch', { name: /in the book$/ }).last().click()
    const after = await counts(panel)
    expect(after.on).toBe(before.on - 1)
    await expect(panel.locator('.xk-strip').getByRole('button', { name: /, off$/ })).toHaveCount(1)
    await expect(panel.getByRole('status').filter({ hasText: /is off\. \d+ pages\.$/ })).toHaveCount(1)
  })

  await test.step('the edits survive a reload', async () => {
    await page.reload()
    panel = await openExport(page)
    await openEdit(panel)
    await expect(panel.getByLabel('Colour name · The page')).toHaveValue('Sandbar')
    await panel.getByRole('tab', { name: /^Pages/ }).click()
    expect((await counts(panel)).on).toBe(before.on - 1)
    await panel.getByRole('tab', { name: /^Words/ }).click()
  })

  await test.step('at 390 the tabs and the foot are reachable', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    const tabs = panel.getByRole('tab', { name: /^Pages/ })
    await expect(tabs).toBeVisible()
    expect((await tabs.boundingBox()).height).toBeGreaterThanOrEqual(44)
    const pager = panel.locator('.xk-pager')
    await expect(pager).toContainText(`of ${before.on - 1}`)
    const foot = primaryButton(page)
    await expect(foot).toBeVisible()
    const box = await foot.boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual(844)
    expect(box.height).toBeGreaterThanOrEqual(44)
    await page.screenshot({ path: 'test-results/626-phone-390.png' })
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  await test.step('the zip carries Sandbar', async () => {
    await panel.getByRole('button', { name: 'Back to export options' }).click()
    await chooseKit(panel, 'Toolbook', 'guidelines-html')
    const [download] = await Promise.all([page.waitForEvent('download'), primaryButton(page).click()])
    const zip = await JSZip.loadAsync(await readFile(await download.path()))
    let text = ''
    for (const f of Object.values(zip.files)) if (!f.dir && /\.(html|css|json|svg|txt)$/i.test(f.name)) text += await f.async('string')
    expect(text).toContain('Sandbar')
  })
})
