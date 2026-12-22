// /create/file-converter on a phone: added files, settings and results are kept
// for the visit, so leaving (Back from the sign-up dialog, say) and returning
// loses nothing. Memory only, one account at a time.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'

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

test('removing and clearing free the file', async ({ page }) => {
  await open(page)
  const before = await liveUrls(page)
  await convertPhoto(page)
  await shown(page).getByRole('button', { name: 'Remove shop.png' }).tap()
  await expect(names(page)).toHaveCount(0)
  await expect.poll(() => liveUrls(page)).toBe(before)
  await convertPhoto(page)
  await shown(page).getByRole('button', { name: 'Clear', exact: true }).tap()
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

test('another account on the same tab sees none of the last one’s files', async ({ page }) => {
  await open(page, {})
  await convertPhoto(page)
  await leave(page)
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.switchTo({ uid: 'test-uid-other', email: 'other@uil4b.test' }))
  await comeBack(page)
  await expect(names(page)).toHaveCount(0)
})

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
})
