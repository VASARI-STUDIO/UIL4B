// The clip tools on a phone: extracted frames carry distinct times, and a
// finished video conversion leads with Download.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { add, shown, clip, serveCore, expectWhollyShown, expectLeads } from './converter-phone-helpers.js'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } })

// BREAK: label frames with `formatTime(f.time)` again in FileConverter.jsx.
test('extracted frames show distinct times', async ({ page }) => {
  watch(page, 'someone pulling stills out of a short clip')
  await go(page, '/create/file-converter')
  await page.getByRole('tab', { name: 'Extract frames', exact: true }).tap()
  await add(page, await clip(page))
  await shown(page).getByRole('button', { name: 'Extract Frames' }).tap()
  const meta = shown(page).locator('.fc-card--btn .fc-meta')
  await expect(meta.nth(1)).toBeVisible({ timeout: 30_000 })
  const times = (await meta.allTextContents()).map(t => t.split('·').pop().trim())
  expect(new Set(times).size).toBe(times.length)
  expect(times[0]).toBe('0:00.00')
})

// BREAK: in FileConverter.jsx set `const downloadInBar = false` in VideoMode.
test('after Video to GIF, Download GIF leads and is on screen', async ({ page }) => {
  test.setTimeout(150_000)
  watch(page, 'someone turning a clip into a GIF')
  await serveCore(page)
  await go(page, '/create/file-converter')
  await page.getByRole('tab', { name: 'Video', exact: true }).tap()
  await add(page, await clip(page))
  await shown(page).getByRole('button', { name: 'Convert to GIF' }).tap()
  const bar = shown(page).locator('.fc-actionbar-row')
  const download = bar.getByRole('button', { name: /^Download GIF/ })
  await expect(download).toBeVisible({ timeout: 120_000 })
  await expectLeads(download, bar.getByRole('button', { name: 'Convert again' }))
  await expectWhollyShown(download)
})
