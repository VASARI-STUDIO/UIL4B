// Alt Text keeps the pictures and the written text through a reload and Back,
// without asking the AI again, and forgets them when removed or on an account
// change.
//
// MUTATIONS these must catch: skip keeper.load in AltTextGenerator.jsx (rows
// gone); skip keeper.save (same). Each later test names its own.
import { test, expect } from './base.js'
import { accountReady, go, signIn } from './helpers.js'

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
    await accountReady(page)
    await addPicture(page)
    const home = width < 768 ? '[data-tl-dock]' : '[data-tool-toolbar]'
    await page.locator(home).getByRole('button', { name: /^Write alt text/ }).click()
    await expect(page.locator('textarea.alt-row-text')).toHaveValue(ALT, { timeout: 10000 })
    await survives(page, ALT)
    expect(calls).toBe(1)

    await page.getByRole('button', { name: 'Remove photo.png' }).click()
    await expect(page.locator('.alt-row img')).toHaveCount(0)
    // The delete is on its way: a reload in the same instant can beat it.
    await expect.poll(() => stored(page)).toBe(0)
    await page.reload()
    await expect(page.locator('.alt-dropzone')).toBeVisible()
    await expect(page.locator('textarea.alt-row-text')).toHaveCount(0)
  })

  test(`${width}px signed out: an added picture comes back`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/create/alt-text')
    await addPicture(page)
    // The row shows before the browser has finished storing it: a reload in the same instant loses it.
    await expect.poll(() => stored(page)).toBe(1)
    await page.reload()
    await expect(page.locator('.alt-row-ready')).toHaveCount(1)
    await go(page, '/terms')
    await page.goBack()
    await expect(page.locator('.alt-row-ready')).toHaveCount(1)
  })
}

/** Marks every kept picture as belonging to some other account. */
const giveAway = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const req = indexedDB.open('uil4b-alt-text')
  req.onerror = () => reject(req.error)
  req.onsuccess = () => {
    const tx = req.result.transaction('pictures', 'readwrite')
    const store = tx.objectStore('pictures')
    const all = store.getAll()
    all.onsuccess = () => all.result.forEach(row => store.put({ ...row, owner: 'someone-else' }))
    tx.oncomplete = () => { req.result.close(); resolve() }
  }
}))

const stored = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const req = indexedDB.open('uil4b-alt-text')
  req.onerror = () => reject(req.error)
  req.onsuccess = () => {
    const count = req.result.transaction('pictures').objectStore('pictures').count()
    count.onsuccess = () => { req.result.close(); resolve(count.result) }
  }
}))

// MUTATION: in load(), show every row (drop the owner filter), or delete other
// owners' rows even when `owner` is null.
test('a signed-out load hides a signed-in account\'s pictures and keeps them', async ({ page }) => {
  await go(page, '/create/alt-text')
  await addPicture(page)
  await expect.poll(() => stored(page)).toBe(1)
  await giveAway(page)
  await page.reload()
  await expect(page.locator('.alt-dropzone')).toBeVisible()
  await expect(page.locator('.alt-row img')).toHaveCount(0)
  expect(await stored(page)).toBe(1)
})

// MUTATION: make save() delete the rows that are not in its own list.
test('two tabs keep each other\'s pictures', async ({ context, page }) => {
  await go(page, '/create/alt-text')
  const other = await context.newPage()
  await go(other, '/create/alt-text')
  await addPicture(page)
  await addPicture(other)
  await expect.poll(() => stored(page)).toBe(2)
  await page.reload()
  await expect(page.locator('.alt-row img')).toHaveCount(2)
})

// MUTATION: remove the postMessage in dropAltKept.
test('Clear data empties a second tab, which does not write back', async ({ context, page }) => {
  await go(page, '/create/alt-text')
  await addPicture(page)
  const settings = await context.newPage()
  await go(settings, '/settings')
  await settings.locator('#settab-data').click()
  await settings.getByRole('button', { name: 'Clear this browser' }).click()
  await settings.locator('.settings-danger-go').click()
  await expect(page.locator('.alt-row')).toHaveCount(0)
  await addPicture(page)
  await expect.poll(() => stored(page)).toBe(1)
})

// MUTATION: remove the dropAltKept call in App.jsx and the postMessage.
test('signing out in a second tab empties this one', async ({ context, page }) => {
  await signIn(page, { plan: 'free' })
  await go(page, '/create/alt-text')
  await accountReady(page)
  await addPicture(page)
  const other = await context.newPage()
  await signIn(other, { plan: 'free' })
  await go(other, '/create/alt-text')
  await accountReady(other)
  await expect(other.locator('.alt-row img')).toHaveCount(1)
  await go(other, '/settings')
  await other.locator('#set-account').getByRole('button', { name: 'Log out' }).click()
  await expect(page.locator('.alt-row')).toHaveCount(0)
  await expect.poll(() => stored(page)).toBe(0)
})
