// FILE CONVERTER: A FILE IS NAMED FOR WHAT IT HOLDS, AND NOTHING IS LOST.
//
// MUTATIONS (each makes a test below go red):
//   - FileConverter.jsx, downloadOne(): name the file from the current `fmt` -> "keeps the format it was made in".
//   - FileConverter.jsx, panel: mount only the active mode -> "survive a tab round trip".
//   - FileConverter.jsx, probe catch: swallow the error -> "says so on its card".
//   - FileConverter.jsx, VideoFrames: drop `onError` -> "says so and can be swapped".
//   - FileConverter.jsx, removeItem(): drop the focus move -> "focus stays in the queue".
//   - file-converter.css: drop the bench column rule -> "long file name".
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'someone converting a few files and changing their mind'

async function png(page) {
  const bytes = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 80; c.height = 60
    const x = c.getContext('2d'); x.fillStyle = '#b84a2a'; x.fillRect(0, 0, 80, 60)
    const b = await new Promise((r) => c.toBlob(r, 'image/png'))
    return Array.from(new Uint8Array(await b.arrayBuffer()))
  })
  return Buffer.from(bytes)
}
const input = (page) => page.locator('.fc-drop input[type="file"]:visible, .fc-drop:visible input[type="file"]').first()
const queue = (page) => page.getByRole('list', { name: 'Queued images' })

async function open(page, width = 1440) {
  watch(page, PERSONA)
  await page.setViewportSize({ width, height: 900 })
  await go(page, '/create/file-converter')
}
async function add(page, ...names) {
  const buffer = await png(page)
  await input(page).setInputFiles(names.map((name) => ({ name, mimeType: 'image/png', buffer })))
  await expect(queue(page).getByRole('listitem')).toHaveCount(names.length)
}

test('a converted file keeps the format it was made in, and the page says the settings moved on', async ({ page }) => {
  await open(page)
  await add(page, 'alpha.png')
  await page.getByRole('button', { name: 'Convert 1 image' }).click()
  const card = queue(page).getByRole('listitem').first()
  await expect(card.getByRole('button', { name: 'Download WebP' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Output format' }).or(page.locator('#fc-img-format')).first().click()
  await page.getByRole('option', { name: 'JPEG' }).click()
  await expect(card.getByRole('button', { name: 'Download WebP' })).toBeVisible()
  await expect(page.getByText('Settings changed since these were made')).toBeVisible()
})

test('queued files survive a tab round trip', async ({ page }) => {
  await open(page)
  await add(page, 'alpha.png', 'beta.png')
  await page.getByRole('tab', { name: 'Video', exact: true }).click()
  await page.getByRole('tab', { name: 'Image', exact: true }).click()
  await expect(queue(page).getByRole('listitem')).toHaveCount(2)
})

test('a broken image says so on its card as soon as it lands', async ({ page }) => {
  await open(page)
  await input(page).setInputFiles({ name: 'corrupt.png', mimeType: 'image/png', buffer: Buffer.from('not an image at all') })
  await expect(queue(page).getByText('This file could not be read as an image')).toBeVisible()
})

test('a broken video in Extract frames says so and can be swapped', async ({ page }) => {
  await open(page)
  await page.getByRole('tab', { name: /^Extract frames$/i }).click()
  await input(page).setInputFiles({ name: 'corrupt.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') })
  await expect(page.getByText('This file could not be read as a video')).toBeVisible({ timeout: 10000 })
  await expect(page.getByRole('button', { name: 'Choose different file' })).toBeVisible()
})

test('removing an image leaves focus in the queue', async ({ page }) => {
  await open(page)
  await add(page, 'alpha.png', 'beta.png')
  await page.getByRole('button', { name: 'Remove alpha.png' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Remove beta.png' })).toBeFocused()
})

test('a long file name does not push the queue off a phone', async ({ page }) => {
  await open(page, 390)
  await add(page, `${'a-very-long-holiday-photo-name-'.repeat(3)}.png`)
  for (const sel of ['.fc-grid', '.fc-drop--compact']) {
    const box = await page.locator(sel).first().boundingBox()
    expect(box.x + box.width, sel).toBeLessThanOrEqual(390)
  }
})
