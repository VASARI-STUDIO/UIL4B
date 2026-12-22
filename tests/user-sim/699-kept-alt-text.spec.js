// Alt Text keeps the pictures and the written text through a reload and Back,
// without asking the AI again, and forgets them when removed or on an account
// change.
//
// MUTATIONS these must catch: skip the loadAltKept effect in
// AltTextGenerator.jsx (rows gone); skip saveAltKept (same); remove the owner
// check in loadAltKept (the last test).
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'

const ALT = 'A solid blue rectangle'

/** A 320x200 PNG made in the page: a real image the tool has to decode. */
async function addPicture(page) {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200
    const x = c.getContext('2d'); x.fillStyle = '#1c40f2'; x.fillRect(0, 0, 320, 200)
    return c.toDataURL('image/png').split(',')[1]
  })
  await page.locator('.alt-dropzone input[type="file"]')
    .setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') })
  await expect(page.locator('.alt-row-ready')).toHaveCount(1, { timeout: 10000 })
}

async function survives(page, text) {
  for (const leave of [() => page.reload(), async () => { await go(page, '/terms'); await page.goBack() }]) {
    await leave()
    await expect(page.locator('.alt-row img')).toHaveAttribute('src', /^data:image\/jpeg/)
    await expect(page.locator('textarea.alt-row-text')).toHaveValue(text)
  }
}

for (const width of [390, 1440]) {
  test(`${width}px signed in: written alt text comes back without a second request`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await signIn(page, { plan: 'free' })
    let calls = 0
    await page.route('**/api/ai', (route) => {
      calls += 1
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ altText: ALT }) })
    })
    await go(page, '/create/alt-text')
    await addPicture(page)
    const home = width < 768 ? '[data-tl-dock]' : '[data-tool-toolbar]'
    await page.locator(home).getByRole('button', { name: /^Write alt text/ }).click()
    await expect(page.locator('textarea.alt-row-text')).toHaveValue(ALT, { timeout: 10000 })
    await survives(page, ALT)
    expect(calls).toBe(1)

    await page.getByRole('button', { name: 'Remove photo.png' }).click()
    await expect(page.locator('.alt-row img')).toHaveCount(0)
    await page.reload()
    await expect(page.locator('.alt-dropzone')).toBeVisible()
    await expect(page.locator('textarea.alt-row-text')).toHaveCount(0)
  })

  test(`${width}px signed out: an added picture comes back`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/create/alt-text')
    await addPicture(page)
    await page.reload()
    await expect(page.locator('.alt-row-ready')).toHaveCount(1)
    await go(page, '/terms')
    await page.goBack()
    await expect(page.locator('.alt-row-ready')).toHaveCount(1)
  })
}

test('another account does not see what was kept', async ({ page }) => {
  await go(page, '/create/alt-text')
  await addPicture(page)
  // Mark the kept rows as some other account's.
  await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('uil4b-alt-text')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const tx = req.result.transaction('rows', 'readwrite')
      const store = tx.objectStore('rows')
      const get = store.get('current')
      get.onsuccess = () => store.put({ ...get.result, owner: 'someone-else' }, 'current')
      tx.oncomplete = () => { req.result.close(); resolve() }
    }
  }))
  await page.reload()
  await expect(page.locator('.alt-dropzone')).toBeVisible()
  await expect(page.locator('.alt-row img')).toHaveCount(0)
})

test('Clear data in Settings removes the kept pictures and the drafts', async ({ page }) => {
  await go(page, '/feedback')
  await page.locator('textarea.fb-textarea').fill('A draft to clear')
  await go(page, '/create/alt-text')
  await addPicture(page)
  await page.reload()
  await expect(page.locator('.alt-row-ready')).toHaveCount(1)
  await go(page, '/settings')
  await page.locator('#settab-data').click()
  await page.locator('#set-data').getByRole('button', { name: 'Clear data' }).click()
  // Mutation: drop the dropAltKept or dropDrafts call in Settings.jsx deleteAllData.
  await page.getByRole('button', { name: 'Confirm clear' }).click()
  await expect(page.getByRole('button', { name: 'Clear data' })).toBeVisible()
  await go(page, '/create/alt-text')
  await expect(page.locator('.alt-dropzone')).toBeVisible()
  await expect(page.locator('.alt-row img')).toHaveCount(0)
  await go(page, '/feedback')
  await expect(page.locator('textarea.fb-textarea')).toHaveValue('')
})
