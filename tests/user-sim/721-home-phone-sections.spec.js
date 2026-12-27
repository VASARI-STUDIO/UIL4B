// THE HOMEPAGE'S OWN PHONE SECTIONS (src/components/home/phone), used the way a phone visitor uses
// them: the demo, the bookmarks, the four tools, the exports, the kits and the plans.
//
// Each test names the mutation that makes it fail.
import { test, expect } from './base.js'
import { bookmarksAt, go, homeSectionsLoaded, watch } from './helpers.js'
import { ICONIFY_STUB_HEADER, REFUSED_VALUE } from './iconify-stub.js'
import { KIT_MENU } from '../../src/config/exportKitMenu.js'

async function phone(browser, { width = 390, height = 664, loaded = true, ...more } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'], ...more })
  const page = await ctx.newPage()
  watch(page, 'a visitor reading the homepage on a phone')
  await go(page, '/')
  if (loaded) await homeSectionsLoaded(page)
  return { ctx, page }
}
const clip = (page) => page.evaluate(() => navigator.clipboard.readText())
const y = (page) => page.evaluate(() => Math.round(window.scrollY))
/** Draw one finger from a to b. `pause` lets the page answer between moves, as a hand would. */
async function finger(page, a, b, pause = 16) {
  const cdp = await page.context().newCDPSession(page)
  const send = (type, x, yy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy }] })
  await send('touchStart', a.x, a.y)
  for (let i = 1; i <= 12; i += 1) { await send('touchMove', a.x + ((b.x - a.x) * i) / 12, a.y + ((b.y - a.y) * i) / 12); await page.waitForTimeout(pause) }
  await send('touchEnd')
  await page.waitForTimeout(400)
}

for (const height of [664, 600]) {
  test(`390x${height}: the whole demo is on the first screen, above the bottom bar`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, { height, loaded: false })
    await page.locator('.phd').waitFor()
    // The panel rises 12px as it enters; measure it at rest.
    await page.waitForFunction(() => document.querySelector('.hh-fig').getAnimations().every((a) => a.playState === 'finished'))
    const box = await page.locator('.phd').boundingBox()
    const bar = await page.locator('nav.pnav-tabs').boundingBox()
    // Mutation: raise the hero's minimum height past 568px.
    expect(box.y + box.height, 'the bottom bar covers the demo').toBeLessThanOrEqual(bar.y)
    expect(box.height).toBeGreaterThan(200)
    await ctx.close()
  })
}

test('the demo moves on by itself, stops on Pause, and stays on a chosen tab', async ({ browser }) => {
  const { ctx, page } = await phone(browser, { loaded: false })
  const tab = page.locator('.phd [role="tab"][aria-selected="true"]')
  await expect(tab).toHaveText('Palette')
  await expect(tab, 'the demo never moved on').toHaveText('Icons', { timeout: 15000 })
  await page.getByRole('button', { name: 'Pause the demo' }).tap()
  const still = await page.locator('.phd-view').innerHTML()
  await page.waitForTimeout(4000)
  // Mutation: drop `on` from the timer's guard in PhoneDemo.jsx.
  expect(await page.locator('.phd-view').innerHTML(), 'Pause did not stop it').toBe(still)
  await page.getByRole('tab', { name: 'Export' }).tap()
  await expect(tab).toHaveText('Export')
  await expect(page.locator('.phd').getByRole('link', { name: 'Export your brand' })).toHaveAttribute('href', '/projects')
  expect(await page.locator('#top').evaluate((el) => el.scrollLeft), 'a tab slid the hero sideways').toBe(0)
  await ctx.close()
})

test('every colour the demo shows has a name that fits its column', async ({ browser }) => {
  const { ctx, page } = await phone(browser, { width: 320, loaded: false })
  await page.getByRole('tab', { name: 'Palette' }).tap()
  const seen = new Set()
  // Mutation: change a hue in PhoneDemo.jsx without naming its colours.
  for (let i = 0; i < 30 && seen.size < 3; i += 1) {
    const now = await page.locator('.phd-cols > *').evaluateAll((els) => els.map((el) => {
      const b = el.querySelector('b')
      return { name: b?.textContent || '', fits: Boolean(b) && b.getClientRects().length === 1 && b.scrollWidth <= b.clientWidth && b.offsetHeight < 24 }
    }))
    expect(now.filter((c) => !c.name || !c.fits), 'a column has no name, or a cut one').toEqual([])
    seen.add(now[1].name)
    await page.waitForTimeout(400)
  }
  expect([...seen].sort()).toEqual(['Amber', 'Ink', 'Teal'])
  await ctx.close()
})

test('with reduced motion the demo starts paused and one name is already lit', async ({ browser }) => {
  const { ctx, page } = await phone(browser, { reducedMotion: 'reduce' })
  await expect(page.getByRole('button', { name: 'Play the demo' })).toBeVisible()
  await page.locator('#bookmarks').scrollIntoViewIfNeeded()
  const slider = page.locator('#bookmarks input[type="range"]')
  await expect(slider).toHaveAttribute('aria-valuetext', /^Palette generator/)
  await page.waitForTimeout(2500)
  // Mutation: drop `reduced` from the opening show's guard in PhoneBookmarks.jsx.
  await expect(slider, 'a name lit by itself').toHaveAttribute('aria-valuetext', /^Palette generator/)
  await ctx.close()
})

test('a finger on the names scrolls the page up and down, and lights names from side to side', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  await bookmarksAt(page, 0)
  const slider = page.locator('#bookmarks input[type="range"]')
  // It lights the first names by itself.
  await expect(slider).toHaveAttribute('aria-valuetext', /replaced by/, { timeout: 8000 })
  const box = await page.locator('.phb-strip').boundingBox()
  const mid = box.y + box.height / 2
  const before = await y(page)
  await finger(page, { x: 20, y: mid }, { x: 372, y: mid })
  expect(await y(page), 'a sideways drag moved the page').toBe(before)
  await expect(slider).toHaveAttribute('aria-valuetext', /^Image description writer/)
  await expect(page.locator('.phb-card a')).toHaveAttribute('href', /alt-text/)
  // Mutation: `touch-action: none` on .phb-strip in home-phone-bookmarks.css.
  await finger(page, { x: 200, y: mid + 60 }, { x: 200, y: mid - 60 })
  expect(await y(page) - before, 'the names blocked a scroll').toBeGreaterThan(60)
  await ctx.close()
})

test('the bookmarks run into the app as the page scrolls on, and back', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  const section = page.locator('#bookmarks')
  await section.scrollIntoViewIfNeeded()
  const high = async () => Math.round((await section.boundingBox()).height)
  const before = await high()
  await expect(section.locator('button')).toHaveCount(0)
  // Mutation: let the heading's own focus hold the names in useGathered.js.
  await page.locator('#bm-h').evaluate((el) => el.focus({ preventScroll: true }))
  await bookmarksAt(page, 0.9)
  await expect(section.getByText('26 bookmarks. One app.')).toBeVisible()
  await expect(section.locator('.phb-tools a')).toHaveCount(13)
  for (const h of await section.locator('.phb-tools a').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44)
  expect(await high(), 'the section changed height').toBe(before)
  await bookmarksAt(page, 0)
  await expect(section.locator('.phb-strip')).toBeVisible()
  await ctx.close()
})

for (const [width, height] of [[390, 600], [390, 664], [320, 664]]) {
  test(`a link to the bookmarks lands them whole between the two bars, ${width}x${height}`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, { width, height, loaded: false })
    await go(page, '/home#bookmarks')
    await expect(page.locator('#bm-h')).toBeFocused({ timeout: 15000 })
    // Mutation: drop the scroll-margin-top in home-phone-bookmarks.css, and the card is behind the bottom bar.
    await expect.poll(() => page.evaluate(() => {
      const box = document.querySelector('.phb-pin').getBoundingClientRect()
      return box.top >= document.querySelector('.pnav').getBoundingClientRect().bottom && box.bottom <= document.querySelector('.pnav-tabs').getBoundingClientRect().top
    }), { timeout: 15000 }).toBe(true)
    await ctx.close()
  })
}

for (const [width, height] of [[390, 600], [390, 664], [320, 664]]) {
  test(`the bookmarks are held whole between the two bars while the names run in, ${width}x${height}`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, { width, height })
    const at = async (p) => {
      await bookmarksAt(page, p)
      await page.waitForTimeout(80)
      return page.evaluate(() => {
        const box = document.querySelector('.phb-pin').getBoundingClientRect()
        const names = document.querySelector('.phb-stage[data-pinned]')
        return { top: box.top, bottom: box.bottom, view: document.querySelector('.phb-app') ? 'app' : names.hasAttribute('data-going') ? 'going' : 'names' }
      })
    }
    const [bar, foot] = await page.evaluate(() => [document.querySelector('.pnav').getBoundingClientRect().bottom, document.querySelector('.pnav-tabs').getBoundingClientRect().top])
    const start = await at(0)
    // Mutation: raise --bm-travel's least height for a phone, or its --whole.
    expect(start.top).toBeGreaterThanOrEqual(bar)
    expect(start.bottom).toBeLessThanOrEqual(foot)
    const seen = [start]
    for (const p of [0.3, 0.55, 0.7, 1, 0.55, 0]) seen.push(await at(p))
    expect(seen.map((s) => s.view)).toEqual(['names', 'going', 'going', 'app', 'app', 'going', 'names'])
    // Mutation: drop `position: sticky` from .phb-pin.
    for (const s of seen) expect(Math.abs(s.top - start.top)).toBeLessThan(1)
    await ctx.close()
  })
}

test('one tool is open at a time, and the pressed row stays under the thumb', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  const row = (name) => page.locator('.pho-tools .pho-row').filter({ hasText: name })
  await expect(row('Icon Library')).toHaveAttribute('aria-expanded', 'true')
  await row('File Converter').scrollIntoViewIfNeeded()
  const top = (await row('File Converter').boundingBox()).y
  await row('File Converter').tap()
  await expect(page.locator('.pho-tools .pho-row[aria-expanded="true"]')).toHaveCount(1)
  // Mutation: drop the scrollBy in PhoneTools.jsx.
  expect(Math.abs((await row('File Converter').boundingBox()).y - top), 'the row jumped away').toBeLessThanOrEqual(2)
  await expect(page.locator('.pho-res p').first(), 'the photo was never measured').toHaveText(/smaller|larger|Same size/, { timeout: 15000 })
  await page.locator('.pho-tools').getByRole('button', { name: 'PNG' }).tap()
  await expect(page.locator('.pho-res p').first()).toHaveText(/larger|smaller|Same size/, { timeout: 15000 })
  await ctx.close()
})

test('the palette keeps a locked colour, copies one, and carries all five to the tool', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  await page.locator('.pho-row').filter({ hasText: 'Palette Builder' }).tap()
  const codes = page.locator('.pho-pal-c code')
  const first = await codes.allInnerTexts()
  await page.locator('.pho-pal-l').first().tap()
  await page.locator('.pho-panel').getByRole('button', { name: 'Randomise' }).tap()
  const next = await codes.allInnerTexts()
  expect(next[0], 'a locked colour changed').toBe(first[0])
  expect(next.slice(1), 'Randomise changed nothing').not.toEqual(first.slice(1))
  await expect(page.locator('.pho-panel a.pho-btn')).toHaveAttribute('href', new RegExp(`c=${next.map((h) => h.slice(1)).join('(?:,|%2C)')}$`, 'i'))
  await page.locator('.pho-pal-c').nth(1).tap()
  await expect(codes.nth(1)).toHaveText('Copied')
  expect(await clip(page)).toBe(next[1])
  await ctx.close()
})

test('a failed icon search says so and tries again', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  await page.locator('.pho-ic').scrollIntoViewIfNeeded()
  let down = true
  await page.route((u) => u.pathname === '/search', (route) => (down ? route.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': ICONIFY_STUB_HEADER, [ICONIFY_STUB_HEADER]: REFUSED_VALUE }, body: '' }) : route.fallback()))
  await page.getByRole('searchbox', { name: 'Search icons' }).last().fill('camera')
  await expect(page.locator('.pho-ic--msg')).toContainText('Check your connection')
  // Mutation: drop the rejection handler in IconPanel.
  await expect(page.locator('.pho-ic--msg').getByRole('button', { name: 'Try again' })).toBeVisible()
  down = false
  await page.locator('.pho-ic--msg').getByRole('button', { name: 'Try again' }).tap()
  await expect(page.locator('.pho-ic--msg'), 'Try again did not ask again').not.toContainText('Check your connection')
  await ctx.close()
})

const BROKEN = { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') }
const NOTES = { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('notes') }
const GOOD = { name: 'good.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64') }
for (const [what, picks, carried] of [['a damaged photo, then a text file', [BROKEN, NOTES], null], ['a good photo, then a text file', [GOOD, NOTES], GOOD]]) {
  test(`${what}: only a photo that opened goes on to the full tool`, async ({ browser }) => {
    const { ctx, page } = await phone(browser)
    await page.getByRole('button', { name: 'File Converter' }).tap()
    const panel = page.locator('#pho-p-file-converter')
    for (const file of picks) {
      await panel.locator('input[type="file"]').setInputFiles(file)
      await expect(panel.locator('.pho-res')).toContainText(file === NOTES ? 'Try a JPG, PNG or WebP' : file === GOOD ? 'larger' : 'too large or damaged')
    }
    await panel.getByRole('link').tap()
    await expect(page.locator('.fc-page, [class^="fc-"]').first()).toBeVisible()
    // Mutation: hand on pick.file in useTryMeasure.js whether or not it opened.
    await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(carried ? 1 : 0)
    if (carried) await expect(page.getByRole('button', { name: `Remove ${carried.name}` })).toBeVisible()
    await ctx.close()
  })
}

test('a photo that won’t open leaves the sample in place and says what to try', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  await page.getByRole('button', { name: 'File Converter' }).tap()
  const panel = page.locator('#pho-p-file-converter')
  await expect(panel.locator('.pho-res')).toContainText('smaller', { timeout: 15000 })
  await panel.locator('input[type="file"]').setInputFiles({ name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') })
  await expect(panel.locator('.pho-res')).toContainText('That file won’t open')
  await expect(panel.locator('.pho-res')).toContainText('too large or damaged')
  // Mutation: draw the picked photo whether or not it opened.
  await expect(panel.locator('img.pho-photo')).toHaveAttribute('alt', /white and blue wall/)
  expect(await panel.locator('img.pho-photo').evaluate((el) => el.naturalWidth), 'a broken picture is on show').toBeGreaterThan(0)
  await panel.locator('input[type="file"]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('notes') })
  await expect(panel.locator('.pho-res')).toContainText('Try a JPG, PNG or WebP')
  await ctx.close()
})

for (const width of [390, 320]) {
  test(`${width}: text at twice the size keeps every word and price`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, { width })
    await page.evaluate(() => {
      const all = [...document.querySelectorAll('main *')].filter((el) => !el.closest('.phb-names')).map((el) => {
        const cs = getComputedStyle(el)
        return [el, parseFloat(cs.fontSize), parseFloat(cs.lineHeight)]
      })
      for (const [el, size, line] of all) { el.style.fontSize = `${size * 2}px`; if (line) el.style.lineHeight = `${line * 2}px` }
    })
    // Mutation: give the hero, its buttons or the ramp rows a fixed height again.
    const spilt = await page.evaluate(() => [...document.querySelectorAll('.hh-go, .hh-ghost, .pho-btn, .pho-ramp li, .pho-tw :is(th, td), .phd-cols > *')]
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).map((el) => el.textContent))
    expect(spilt, 'words spill out of their box').toEqual([])
    expect((await page.locator('.phd').boundingBox()).height, 'the demo was squeezed out').toBeGreaterThan(200)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), 'the page scrolls sideways').toBe(width)
    await ctx.close()
  })
}

for (const [width, by] of [[390, 2], [360, 2], [320, 2], [390, 1.35], [320, 1.35]]) {
  test(`${width}: with text at ${by} times the size every bookmark name stays whole and apart`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, { width })
    const enlarge = () => page.evaluate((times) => {
      const all = [...document.querySelectorAll('.phb *, .phone-text-probe')].filter((el) => !el.dataset.twice).map((el) => {
        const cs = getComputedStyle(el)
        return [el, parseFloat(cs.fontSize), parseFloat(cs.lineHeight)]
      })
      for (const [el, size, line] of all) { el.dataset.twice = 'yes'; el.style.fontSize = `${size * times}px`; if (line) el.style.lineHeight = `${line * times}px` }
    }, by)
    await expect(page.locator('.phb-names span')).toHaveCount(26)
    await enlarge()
    // Mutation: drop the text observer in PhoneBookmarks.jsx, or the data-fit rules in home-phone-bookmarks.css.
    await expect(page.locator('.phb-names')).toHaveAttribute('data-fit', '')
    const slider = page.getByRole('slider', { name: 'Bookmarks' })
    const wrong = []
    // The slider already stands at 1 before anything is lit, so 1 comes last.
    for (const k of [...Array(25).keys()].map((n) => n + 2).concat(1)) {
      await slider.fill(String(k))
      await enlarge()
      wrong.push(...await page.evaluate(() => {
        const out = []
        const spans = [...document.querySelectorAll('.phb-names span')]
        const boxes = spans.map((el) => el.querySelector('b').getBoundingClientRect())
        const strip = document.querySelector('.phb-strip').getBoundingClientRect()
        const lit = spans.findIndex((el) => el.hasAttribute('data-on'))
        if (boxes[lit].left < 0 || boxes[lit].right > innerWidth || boxes[lit].top < strip.top) out.push(`${spans[lit].textContent} is cut in the strip`)
        // 12px of name and 6px either side: any wider and it covers its neighbours.
        boxes.forEach((box, i) => { if (box.width > 25) out.push(`${spans[i].textContent} is ${Math.round(box.width)}px wide`) })
        const what = document.querySelector('.phb-what')
        if (what.querySelector('b').scrollWidth > what.clientWidth + 1) out.push(`${what.textContent} spills out of its card`)
        return out
      }))
    }
    expect([...new Set(wrong)]).toEqual([])
    if (by >= 1.4) {
      // Mutation: drop the data-large-text check in useGathered.js, and a much taller list opens under the page.
      await expect(page.locator('html[data-large-text]')).toBeAttached()
      await page.evaluate(() => document.activeElement.blur())
      await bookmarksAt(page, 0.9)
      await page.waitForTimeout(900)
      await expect(page.locator('.phb-names')).toBeAttached()
    }
    await ctx.close()
  })
}

test('a link to a section focuses its heading without drawing a box round it', async ({ browser }) => {
  const { ctx, page: first } = await phone(browser, { loaded: false })
  let page = first
  const box = () => page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)
  for (const [hash, heading] of [['top', '#top'], ['bookmarks', '#bm-h'], ['try', '#try-h'], ['exports', '#exports-h'], ['examples', '#examples-h'], ['plans', '#plans-h'], ['start', '#start-h']]) {
    await page.close()
    page = await ctx.newPage()
    await go(page, `/home#${hash}`)
    await expect(page.locator(heading)).toBeFocused({ timeout: 15000 })
    // Mutation: drop the :focus rule in home-phone.css.
    await expect.poll(box, { message: `#${hash} draws a box` }).toBe('none')
  }
  // The box still shows on something you can press.
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => document.activeElement.matches('a, button'))).toBe(true)
  expect(await box(), 'a control lost its focus mark').not.toBe('none')
  await ctx.close()
})

test('Exports copies the ramp and the type scale in the format picked', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  const section = page.locator('#exports')
  const seen = []
  for (const name of await section.locator('.pho-seg button').allInnerTexts()) {
    await section.locator('.pho-seg').getByRole('button', { name, exact: true }).tap()
    await section.getByRole('button', { name: `Copy ${name}` }).tap()
    await expect(section.getByRole('button', { name: 'Copied' })).toBeVisible()
    const text = await clip(page)
    expect(text, `${name} lost a colour or the type scale`).toMatch(/blue-?["\s\S]*500[\s\S]*text/)
    seen.push(text)
    await expect(section.getByRole('button', { name: `Copy ${name}` })).toBeVisible({ timeout: 4000 })
  }
  expect(new Set(seen).size, 'two formats copy the same text').toBe(3)
  await ctx.close()
})

test('a kit opens on every one of its pages, and closes by its button, Escape and Back', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  const kit = KIT_MENU[0]
  const cover = page.locator('.pho-strip button').first()
  const dialog = page.getByRole('dialog', { name: new RegExp(kit.name) })
  for (const close of [() => dialog.getByRole('button', { name: 'Close' }).tap(), () => page.keyboard.press('Escape'), () => page.goBack()]) {
    await cover.tap()
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('.phv-page')).toHaveCount(kit.sample.names.length)
    await close()
    // Mutation: drop useCloseOnBack in PhoneKitViewer.jsx.
    await expect(dialog).toHaveCount(0)
    expect(new URL(page.url()).pathname, 'closing the kit left the page').toBe('/')
  }
  await ctx.close()
})

test('a tap makes a kit page large about the point tapped, and another puts it back', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  await page.locator('.pho-strip button').nth(1).tap()
  const frame = page.locator('.phv-frame').nth(1)
  await expect(frame).toBeVisible()
  // The viewer slides in; measure it at rest.
  await page.locator('.phv').evaluate((el) => Promise.all(el.getAnimations().map((x) => x.finished)))
  const small = await frame.boundingBox()
  const press = { x: small.x + 300, y: small.y + 100 }
  await page.touchscreen.tap(press.x, press.y)
  await expect(frame.getByRole('button')).toHaveAttribute('aria-pressed', 'true')
  // The same spot of the page is still under the finger. Mutation: drop the scroll in KitPage's effect.
  const at = await frame.locator('img').boundingBox()
  expect(at.width).toBeGreaterThan(small.width * 2.5)
  expect(Math.abs((press.x - at.x) / at.width - 300 / small.width), 'it moved sideways').toBeLessThan(0.01)
  expect(Math.abs((press.y - at.y) / at.height - 100 / small.height), 'it moved up or down').toBeLessThan(0.01)
  expect(await page.evaluate(() => document.documentElement.scrollWidth), 'the page itself scrolls sideways').toBe(390)
  await page.touchscreen.tap(press.x, press.y)
  await expect(frame.getByRole('button')).toHaveAttribute('aria-pressed', 'false')
  expect((await frame.locator('img').boundingBox()).width).toBe(small.width)
  await ctx.close()
})

test('the line under the kit pages is about the page on screen', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  await page.locator('.pho-strip button').first().tap()
  const dialog = page.getByRole('dialog')
  await dialog.locator('.phv-frame button').first().tap()
  await expect(dialog.getByText('Tap again to see the whole page.')).toBeVisible()
  // Mutation: drop look(box) from onScroll in PhoneKitViewer.jsx.
  await dialog.locator('.phv-pages').evaluate((el) => { el.scrollTop = el.scrollHeight })
  await expect(dialog.getByText('Tap a page to read it up close.')).toBeVisible()
  await dialog.locator('.phv-pages').evaluate((el) => { el.scrollTop = 0 })
  await expect(dialog.getByText('Tap again to see the whole page.')).toBeVisible()
  await ctx.close()
})

test('a kit page that fails to load offers another try', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  await page.locator('.pho-strip').scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  let blocked = true
  await page.route('**/export-kits/**', (route) => (blocked && route.request().resourceType() === 'image' ? route.abort() : route.continue()))
  await page.locator('.pho-strip button').nth(1).tap()
  // Follow one page, not how many failed: the others may still be failing.
  const said = page.locator('.phv-page--msg p')
  await expect(said.first()).toBeVisible()
  const words = await said.first().textContent()
  const failed = page.getByText(words, { exact: true })
  blocked = false
  await failed.locator('..').getByRole('button', { name: 'Try again' }).tap()
  await expect(failed).toHaveCount(0)
  const image = page.locator('.phv-pages > *').nth(Number(words.match(/\d+/)[0]) - 1).locator('img')
  await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)
  await ctx.close()
})

for (const width of [320, 390]) {
  test(`with text at twice its size nothing is cut off at ${width}px`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width, height: 664 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await go(page, '/')
    await homeSectionsLoaded(page)
    await expect(page.locator('.phone-text-probe')).toBeAttached()
    await expect(page.locator('html')).not.toHaveAttribute('data-large-text')
    // What a phone's own text setting does: every size doubles and the page keeps its width.
    const double = () => page.evaluate(() => {
      const all = [...document.querySelectorAll('body *:not(svg, svg *, [data-doubled])')]
      const sizes = all.map((el) => [parseFloat(getComputedStyle(el).fontSize), parseFloat(getComputedStyle(el).lineHeight)])
      all.forEach((el, i) => {
        el.dataset.doubled = ''
        el.style.setProperty('font-size', `${sizes[i][0] * 2}px`, 'important')
        if (sizes[i][1]) el.style.setProperty('line-height', `${sizes[i][1] * 2}px`, 'important')
      })
    })
    await double()
    // Mutation: drop the useLargeText() call from PhoneDemo.jsx.
    await expect(page.locator('html')).toHaveAttribute('data-large-text')
    const cut = await page.evaluate(() => {
      const wide = document.documentElement.clientWidth
      const words = '.phd-bar button, .pho-row, .pho-pal-c span, .pho-btn, .pho-seg button, .pho-rest a, .pho-tw th, .pho-tw td, .hm-close-cta, .sp-fold a'
      return [...document.querySelectorAll(words)].filter((el) => el.getClientRects().length).flatMap((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        const box = range.getBoundingClientRect()
        const own = el.getBoundingClientRect()
        const fits = box.left >= -1 && box.right <= wide + 1 && el.scrollWidth <= el.clientWidth + 1 && box.height <= own.height + 1
        return fits ? [] : [`${el.className || el.tagName}: ${el.textContent.trim().slice(0, 24)}`]
      })
    })
    // Mutation: remove any one rule from home-phone-large.css.
    expect(cut).toEqual([])
    // Mutation: hide the table's empty corner with display: none.
    const cells = await page.locator('.pho-tw tr').evaluateAll((rows) => rows.map((row) => [...row.children].filter((cell) => getComputedStyle(cell).display !== 'none').length))
    expect(new Set(cells)).toEqual(new Set([3]))
    // Mutation: drop the .phd-type or .phd-cols rules from home-phone-large.css.
    for (const name of ['Palette', 'Type']) {
      await page.locator('.phd-bar button', { hasText: name }).tap()
      await page.waitForTimeout(150)
      await double()
      const lost = await page.locator('.phd-view').evaluate((view) => {
        const edge = view.getBoundingClientRect()
        return [...view.querySelectorAll('p, b, code')].filter((el) => el.getClientRects().length).flatMap((el) => {
          const box = el.getBoundingClientRect()
          const line = parseFloat(getComputedStyle(el).lineHeight)
          const whole = box.bottom <= edge.bottom + 1 && box.right <= edge.right + 1 && el.scrollWidth <= el.clientWidth + 1
          return whole && (el.tagName === 'P' || el.clientHeight < line * 1.5) ? [] : [el.textContent]
        })
      })
      expect(lost, `${name} in the demo`).toEqual([])
    }
    await ctx.close()
  })
}

test('a window crossing between computer and phone width swaps the sections without an error', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await go(page, '/')
  await homeSectionsLoaded(page)
  for (let i = 0; i < 3; i += 1) {
    await page.locator('.kb-strip').first().scrollIntoViewIfNeeded()
    await page.setViewportSize({ width: 390, height: 664 })
    await expect(page.locator('.pho-strip')).toBeAttached()
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(page.locator('.pho-strip')).toHaveCount(0)
    await homeSectionsLoaded(page)
  }
  // Mutation: drop the stripRef.current check from fit() in HomeKitBook.jsx.
  expect(errors).toEqual([])
  await ctx.close()
})

test('the plans say what is free and what is Pro', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  const section = page.locator('#plans')
  await section.scrollIntoViewIfNeeded()
  await expect(section.getByRole('row')).toHaveCount(7)
  await expect(section.getByRole('link', { name: 'Use it free' })).toHaveAttribute('href', '/projects')
  await expect(section.getByRole('link', { name: 'Compare every limit' })).toHaveAttribute('href', '/plans#compare')
  for (const n of [0, 1]) expect((await section.locator('.pho-act a').nth(n).boundingBox()).height).toBeGreaterThanOrEqual(44)
  await ctx.close()
})

test('held, the app\'s card is never seen through the list, and its link works while the names run in', async ({ browser }) => {
  const { ctx, page } = await phone(browser)
  await bookmarksAt(page, 0)
  await expect(page.locator('.phb-card a')).toBeVisible({ timeout: 15000 })
  for (let p = 0.59; p < 0.64; p += 0.004) {
    await bookmarksAt(page, p)
    await page.waitForTimeout(50)
    const [card, tools] = await page.evaluate(() => ['.phb-card', '.phb-app'].map((s) => {
      const box = document.querySelector(s)
      return box && getComputedStyle(box).visibility === 'visible' ? Number(getComputedStyle(box).opacity) : 0
    }))
    // Mutation: fade the card out, or the list in, while the page is held.
    expect([card, tools].sort(), `at ${p.toFixed(3)}`).toEqual([0, 1])
  }
  await bookmarksAt(page, 0.3)
  await expect(page.locator('.phb-stage[data-going]')).toBeAttached()
  const href = await page.locator('.phb-card a').getAttribute('href')
  // Mutation: make the whole names' box inert while the names run in.
  await page.locator('.phb-card a').tap()
  await expect(page).toHaveURL(new RegExp(`${href}$`))
  await ctx.close()
})
