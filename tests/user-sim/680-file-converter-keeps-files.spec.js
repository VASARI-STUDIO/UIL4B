// /create/file-converter on a phone: added files, settings and results are kept
// for the visit, so leaving (Back from the sign-up dialog, say) and returning
// loses nothing. Memory only, one account at a time.
import { test, expect } from './base.js'
import { go, watch, signIn, homeSectionsLoaded } from './helpers.js'

const PERSONA = 'a shop owner converting a photo on a phone'
const ROUTE = '/create/file-converter'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } })

// Counts the object URLs still alive, so "removed" can mean freed.
const trackUrls = (page) => page.addInitScript(() => {
  const live = new Set()
  window.__liveUrls = live
  const make = URL.createObjectURL.bind(URL)
  const drop = URL.revokeObjectURL.bind(URL)
  URL.createObjectURL = (b) => { const u = make(b); live.add(u); return u }
  URL.revokeObjectURL = (u) => { live.delete(u); drop(u) }
})
const liveUrls = (page) => page.evaluate(() => window.__liveUrls.size)

// In-app navigation: a real reload would empty memory, which is not the case under test.
const visit = (page, path) => page.evaluate((to) => {
  window.history.pushState({}, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}, path)
const leave = async (page) => {
  await visit(page, '/info')
  await expect(page.locator('.fc-panel')).toHaveCount(0)
}
const comeBack = async (page) => {
  await visit(page, ROUTE)
  await expect(page.locator('.fc-panel').first()).toBeVisible()
}

const shown = (page) => page.locator('.fc-mode:not([hidden])')
const names = (page) => shown(page).locator('.fc-card .fc-name')

async function photo(page, name = 'shop.png') {
  const data = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 1200
    c.height = 900
    const x = c.getContext('2d')
    x.fillStyle = '#2b6'
    x.fillRect(0, 0, 1200, 900)
    return c.toDataURL('image/png').split(',')[1]
  })
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
}

async function clip(page) {
  const data = await page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 160
    c.height = 90
    const x = c.getContext('2d')
    const rec = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm' })
    const parts = []
    rec.ondataavailable = e => parts.push(e.data)
    const done = new Promise(r => { rec.onstop = r })
    rec.start()
    for (let i = 0; i < 16; i++) {
      x.fillStyle = i % 2 ? '#c33' : '#33c'
      x.fillRect(0, 0, 160, 90)
      await new Promise(r => setTimeout(r, 60))
    }
    rec.stop()
    await done
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer())
    return btoa(String.fromCharCode(...bytes))
  })
  return { name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(data, 'base64') }
}

const add = (page, files) => shown(page).locator('input[type=file]').first().setInputFiles(files)

async function convertPhoto(page) {
  await add(page, await photo(page))
  await shown(page).getByRole('button', { name: 'Convert 1 image' }).tap()
  await expect(shown(page).locator('.fc-dl')).toBeVisible()
}

async function open(page, session) {
  watch(page, PERSONA)
  await trackUrls(page)
  if (session) await signIn(page, session)
  await go(page, '/info')
  await comeBack(page)
}

test('Back from the sign-up dialog and returning keeps the converted file', async ({ page }) => {
  await open(page)
  await convertPhoto(page)
  await shown(page).getByRole('button', { name: 'Flip horizontal' }).tap()
  await shown(page).locator('.fc-dl').tap()
  await expect(page.getByRole('dialog')).toBeVisible()
  // On a phone the first Back closes the dialog; the next one leaves.
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.fc-panel')).toHaveCount(1)
  await page.goBack()
  await expect(page.locator('.fc-panel')).toHaveCount(0)
  await page.goForward()
  await expect(names(page)).toHaveText(['shop.png'])
  await expect(shown(page).locator('.fc-dl')).toHaveText(/Download WebP/)
  await expect(shown(page).getByRole('button', { name: 'Flip horizontal' })).toHaveAttribute('aria-pressed', 'true')
  // The kept preview still points at a live picture.
  await expect.poll(() => shown(page).locator('.fc-thumb img').evaluate(i => i.naturalWidth)).toBeGreaterThan(0)
})

test('signing in keeps the results and Download works in one tap', async ({ page }) => {
  await open(page, { lateSignIn: true })
  await convertPhoto(page)
  await leave(page)
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signInNow())
  await comeBack(page)
  await expect(names(page)).toHaveText(['shop.png'])
  const [download] = await Promise.all([page.waitForEvent('download'), shown(page).locator('.fc-dl').tap()])
  expect(download.suggestedFilename()).toBe('shop.webp')
})

test('each tab keeps its files, settings and results', async ({ page }) => {
  await open(page)
  await convertPhoto(page)

  await page.locator('#fc-tab-animation').tap()
  await add(page, [await photo(page, 'one.png'), await photo(page, 'two.png')])
  await expect(shown(page).locator('.fc-strip-item')).toHaveCount(2)

  await page.locator('#fc-tab-video').tap()
  await add(page, await clip(page))
  await expect(shown(page).locator('.fc-facts')).toContainText('clip.webm')

  await page.locator('#fc-tab-frames').tap()
  await add(page, await clip(page))
  await shown(page).getByRole('button', { name: 'Extract Frames' }).tap()
  await expect(shown(page).locator('.fc-frames .fc-card').first()).toBeVisible()
  const frames = await shown(page).locator('.fc-frames .fc-card').count()

  await leave(page)
  await comeBack(page)
  await expect(page.locator('#fc-tab-frames')).toHaveAttribute('aria-selected', 'true')
  await expect(shown(page).locator('.fc-frames .fc-card')).toHaveCount(frames)
  await page.locator('#fc-tab-video').tap()
  await expect(shown(page).locator('.fc-facts')).toContainText('clip.webm')
  await page.locator('#fc-tab-animation').tap()
  await expect(shown(page).locator('.fc-strip-item')).toHaveCount(2)
  await page.locator('#fc-tab-image').tap()
  await expect(names(page)).toHaveText(['shop.png'])
  await expect(shown(page).locator('.fc-dl')).toBeVisible()
})

// BREAK: return early from releaseKept(), or drop the revoke in the remove handler.
test('removing and clearing free the file, and it does not come back', async ({ page }) => {
  await open(page)
  const before = await liveUrls(page)
  await add(page, [await photo(page, 'one.png'), await photo(page, 'two.png')])
  await expect(names(page)).toHaveText(['one.png', 'two.png'])
  await shown(page).getByRole('button', { name: 'Remove one.png' }).tap()
  await leave(page)
  await comeBack(page)
  // The one still wanted is kept, so an empty page can't pass for a removal.
  await expect(names(page)).toHaveText(['two.png'])
  await shown(page).getByRole('button', { name: 'Clear', exact: true }).tap()
  await expect(names(page)).toHaveCount(0)
  await expect.poll(() => liveUrls(page)).toBe(before)
  await leave(page)
  await comeBack(page)
  await expect(names(page)).toHaveCount(0)
})

test('signing out frees everything, on the page or away from it', async ({ page }) => {
  await open(page, {})
  const before = await liveUrls(page)
  await convertPhoto(page)
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
  await expect(names(page)).toHaveCount(0)
  await expect.poll(() => liveUrls(page)).toBe(before)

  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signInNow())
  await convertPhoto(page)
  await leave(page)
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
  await comeBack(page)
  await expect(names(page)).toHaveCount(0)
})

// BREAK: remove the watchAccount() call from FileConverter.jsx.
test('signing out elsewhere frees the files even if the same account returns', async ({ page }) => {
  await open(page, {})
  await convertPhoto(page)
  await leave(page)
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signInNow())
  await comeBack(page)
  await expect(names(page)).toHaveCount(0)
})

test('another account on the same tab sees none of the last one’s files', async ({ page }) => {
  await open(page, {})
  await convertPhoto(page)
  await leave(page)
  await comeBack(page)
  await expect(names(page)).toHaveText(['shop.png'])
  await leave(page)
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.switchTo({ uid: 'test-uid-other', email: 'other@uil4b.test' }))
  await comeBack(page)
  await expect(names(page)).toHaveCount(0)
})

test.describe('from the home preview', () => {
  // That preview is on the wide layout.
  test.use({ hasTouch: false, isMobile: false, viewport: { width: 1440, height: 900 } })

  // A photo chosen in the home preview, opened in the converter by a visitor who then signs in.
  async function arriveFromHome(page) {
    watch(page, PERSONA)
    await signIn(page, { lateSignIn: true })
    await go(page, '/home')
    await homeSectionsLoaded(page)
    await page.locator('#try').scrollIntoViewIfNeeded()
    await page.locator('#ht-n-3').click()
    const stage = page.locator('#ht-s-3')
    await stage.locator('input.ht-cv-file').setInputFiles([await photo(page, 'home.png')])
    await expect(stage.locator('.ht-cv-name')).toHaveText('home.png')
    await stage.locator('.ht-go').click()
    await expect(names(page)).toHaveText(['home.png'])
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signInNow())
    await expect(names(page)).toHaveText(['home.png'])
  }

  // BREAK (both): make dropHandoff in FileConverter.jsx do nothing.
  test('a photo brought from the home page does not return after signing out', async ({ page }) => {
    await arriveFromHome(page)
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
    await expect(names(page)).toHaveCount(0)
    await page.waitForTimeout(500)
    await expect(names(page)).toHaveCount(0)
  })

  test('a photo brought from the home page is not shown to another account', async ({ page }) => {
    await arriveFromHome(page)
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.switchTo({ uid: 'test-uid-other', email: 'other@uil4b.test' }))
    await expect(names(page)).toHaveCount(0)
    await page.waitForTimeout(500)
    await expect(names(page)).toHaveCount(0)
  })
})

// BREAK: remove `file: f` from the frames in AnimationBuilder.jsx.
test('animation frames count toward the limit', async ({ page }) => {
  await open(page)
  await page.locator('#fc-tab-animation').tap()
  await shown(page).locator('.fc-drop').first().evaluate(async (zone) => {
    const c = document.createElement('canvas')
    c.width = c.height = 40
    c.getContext('2d').fillRect(0, 0, 40, 40)
    const png = await new Promise(done => c.toBlob(done))
    // Bytes after the end of a PNG are ignored, so this is a small picture in a big file.
    const pad = new Uint8Array(151 * 1024 * 1024)
    const data = new DataTransfer()
    for (const name of ['a.png', 'b.png']) data.items.add(new File([png, pad], name, { type: 'image/png' }))
    zone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }))
  })
  await expect(shown(page).locator('.fc-strip-item')).toHaveCount(2, { timeout: 20000 })
  await leave(page)
  await comeBack(page)
  await expect(page.getByText('too large to keep')).toBeVisible()
})

// BREAK: remove `setCut(true)` from the batch in FileConverter.jsx.
test('leaving mid-batch says on return how many images are left', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function slow(done, ...rest) { real.call(this, b => setTimeout(done, 1500, b), ...rest) }
  })
  await open(page)
  await add(page, [await photo(page, 'one.png'), await photo(page, 'two.png'), await photo(page, 'three.png')])
  await shown(page).getByRole('button', { name: 'Convert 3 images' }).tap()
  await leave(page)
  await comeBack(page)
  await expect(page.getByText(/Converting stopped when you left\. \d images? still to convert/)).toBeVisible()
  await expect(names(page)).toHaveCount(3)
})

// BREAK: drop the `tell()` call in useStoppedByLeaving (keptStore.js).
for (const job of [
  { tab: 'animation', button: /^Build GIF/, says: /Building stopped when you left/, files: async page => [await photo(page, 'one.png'), await photo(page, 'two.png')] },
  { tab: 'video', button: /^Convert to GIF/, says: /Converting stopped when you left/, files: clip },
  { tab: 'frames', button: 'Extract Frames', says: /Extracting stopped when you left/, files: clip },
]) {
  test(`leaving the ${job.tab} tab’s job part-way says on return that it stopped, once`, async ({ page }) => {
    // Neither the encoder nor a frame ever finishes, so the job is still running on leaving.
    await page.route('**/*.wasm*', () => {})
    await page.addInitScript(() => { HTMLCanvasElement.prototype.toBlob = function never() {} })
    await open(page)
    await page.locator(`#fc-tab-${job.tab}`).tap()
    await add(page, await job.files(page))
    await shown(page).getByRole('button', { name: job.button }).first().tap()
    await expect(shown(page).getByRole('button', { name: /^Cancel/ }).first()).toBeVisible()
    await leave(page)
    await comeBack(page)
    await expect(page.locator('.toast.show')).toContainText(job.says)
    await expect(page.locator('.toast.show')).toHaveCount(0, { timeout: 15000 })
    await leave(page)
    await comeBack(page)
    await page.waitForTimeout(600)
    await expect(page.locator('.toast.show')).toHaveCount(0)
  })
}

test('more than the limit is dropped on leaving, and the page says so', async ({ page }) => {
  await open(page)
  await shown(page).locator('.fc-drop').first().evaluate((zone) => {
    const data = new DataTransfer()
    data.items.add(new File([new Uint8Array(301 * 1024 * 1024)], 'huge.png', { type: 'image/png' }))
    zone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }))
  })
  await expect(names(page)).toHaveText(['huge.png'])
  await leave(page)
  await comeBack(page)
  await expect(page.getByText('too large to keep')).toBeVisible()
  await expect(names(page)).toHaveCount(0)
})

test.describe('inside an app’s browser', () => {
  test.use({ viewport: { width: 390, height: 600 } })

  test('the pinned bar leaves the whole of Download WebP free', async ({ page }) => {
    await open(page)
    await convertPhoto(page)
    const button = shown(page).locator('.fc-dl')
    await expect.poll(() => button.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return [r.top + 2, r.bottom - 2].every(y => el.contains(document.elementFromPoint(r.left + r.width / 2, y)))
    }), { timeout: 12000 }).toBe(true)
  })

  // BREAK: remove the `html.fc-has-bar.has-tabbar .toast` rule from file-converter.css.
  test('the finished message does not cover Download, and the bar is one row', async ({ page }) => {
    await open(page)
    await convertPhoto(page)
    const toast = page.locator('.toast.show')
    await expect(toast).toContainText('Converted 1 image')
    await page.waitForTimeout(500)
    const t = await toast.boundingBox()
    const d = await shown(page).locator('.fc-dl').boundingBox()
    expect(t.y + t.height <= d.y || t.y >= d.y + d.height).toBe(true)
    for (const width of [390, 375, 360]) {
      await page.setViewportSize({ width, height: 600 })
      const tops = await shown(page).locator('.fc-actionbar-row .fc-btn:visible').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)))
      expect(tops).toHaveLength(3)
      expect(new Set(tops).size, `${width}px`).toBe(1)
    }
  })
})
