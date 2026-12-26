// THE BAR IS THE COLOUR OF THE PAGE UNDER IT, on every kind of page, so it never reads as a strip.
//
// MUTATION: in nav-bar.css set the bar's background to var(--bar): every line goes red.
// In barGround.js drop a tool from the list: that tool's line goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PAGES = ['/', '/plans', '/discover', '/community', '/learn', '/learn/type-scales', '/tools', '/seo',
  '/create/palette', '/create/contrast', '/create/tint', '/create/gradient', '/create/semantic-color', '/create/aspect-ratio',
  '/create/type-scale', '/create/font-pair', '/create/font-gallery', '/create/icons', '/create/emoji', '/create/file-converter',
  '/create/3d-converter', '/create/alt-text']

// The average colour of a strip the width of the window, read from what is drawn.
const strip = async (page, y, width) => {
  const shot = (await page.screenshot({ clip: { x: 0, y, width, height: 2 } })).toString('base64')
  return page.evaluate(async (data) => {
    const img = new Image()
    img.src = `data:image/png;base64,${data}`
    await img.decode()
    const ctx = Object.assign(document.createElement('canvas'), { width: img.width, height: 1 }).getContext('2d')
    ctx.drawImage(img, 0, 0)
    const seen = {}
    const px = ctx.getImageData(0, 0, img.width, 1).data
    for (let i = 0; i < px.length; i += 4) { const k = `${px[i]},${px[i + 1]},${px[i + 2]}`; seen[k] = (seen[k] || 0) + 1 }
    return Object.entries(seen).sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number)
  }, shot)
}
const apart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))

for (const theme of ['light', 'dark']) {
  for (const width of [390, 1440]) {
    test(`the bar matches the page under it, ${theme}, ${width}`, async ({ page }) => {
      test.slow()
      watch(page, 'someone moving from page to page')
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: width < 768 ? 664 : 900 })
      const off = []
      const check = async (path) => {
        await go(page, path)
        await expect(page.locator('main h1, main h2, main button').first()).toBeAttached()
        // The bar's last rows, clear of its words, against the first rows of the page. A tool draws its surface once its code is in.
        const difference = async () => apart(await strip(page, 53, width), await strip(page, 57, width))
        await expect.poll(difference, { timeout: 3000 }).toBeLessThanOrEqual(3).catch(async () => off.push(`${path} ${await difference()}`))
      }
      for (const path of PAGES) await check(path)
      await signIn(page, { plan: 'free', projects: 3 })
      for (const path of ['/projects', '/settings']) await check(path)
      expect(off).toEqual([])
    })
  }

  // MUTATION: in font-gallery.css put var(--tl-page) back on .fg-bar2--phone: the bar is a strip above it again.
  test(`the phone font filters meet the bar in its own colour when scrolled, ${theme}`, async ({ page }) => {
    watch(page, 'someone scrolling fonts on a phone')
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 390, height: 664 })
    await go(page, '/create/font-gallery')
    await expect(page.locator('.fg-bar2--phone')).toBeVisible()
    await page.evaluate(() => scrollTo(0, 600))
    await expect.poll(async () => apart(await strip(page, 53, 390), await strip(page, 57, 390))).toBeLessThanOrEqual(3)
  })

  test(`words scrolled under the bar never show through, ${theme}`, async ({ page }) => {
    watch(page, 'someone reading a guide')
    await page.emulateMedia({ colorScheme: theme })
    for (const path of ['/', '/learn/type-scales', '/create/font-gallery']) {
      await go(page, path)
      await page.evaluate(() => scrollTo(0, 600))
      const bar = page.locator('.pnav')
      const look = await bar.evaluate((el) => { const s = getComputedStyle(el); return { ground: s.backgroundColor, alpha: s.opacity, line: s.borderBottomWidth, shadow: s.boxShadow } })
      expect(look.ground, path).toMatch(/^rgb\(/)
      expect(look, path).toMatchObject({ alpha: '1', line: '0px', shadow: 'none' })
    }
  })
}

test('the current page keeps one stone shape, at the top and scrolled, and hands it to an open menu', async ({ page }) => {
  watch(page, 'someone checking where they are')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn/type-scales')
  const mark = () => page.evaluate(() => [...document.querySelectorAll('.pnav-dest')].map((el) => {
    const s = getComputedStyle(el, '::after')
    return s.content !== 'none' && s.backgroundColor !== 'rgba(0, 0, 0, 0)' ? { name: el.querySelector('.pnav-label').textContent, height: Math.round(parseFloat(s.height)), fill: s.backgroundColor } : null
  }).filter(Boolean))
  const top = await mark()
  expect(top).toHaveLength(1)
  expect(top[0]).toMatchObject({ name: 'Learn', height: 44 })
  expect(top[0].fill).not.toBe(await page.locator('.pnav').evaluate((el) => getComputedStyle(el).backgroundColor))
  await page.evaluate(() => scrollTo(0, 600))
  expect(await mark()).toEqual(top)
  await page.getByRole('button', { name: 'Tools menu' }).click()
  await expect(page.locator('.pnav-dest.is-open')).toHaveCount(1)
  expect(await mark()).toEqual([{ ...top[0], name: 'Tools' }])
})

// MUTATION: in nav-bar.css put z-index:-1 on the bar's ::before/::after layers: the tool page lines go red.
test('the shape behind the current page and an open menu is really drawn, on pages and on tools', async ({ page }) => {
  watch(page, 'someone checking where they are, on a tool')
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    for (const path of ['/learn', '/create/contrast', '/create/palette', '/create/type-scale']) {
      await go(page, path)
      await expect(page.locator('.page-loading')).toHaveCount(0)
      // The drawn colour inside the shape, left of the word, against the bar's own beside the logo.
      const drawn = async (sel) => {
        const box = await page.locator(sel).boundingBox()
        const shot = (await page.screenshot({ clip: { x: box.x + 6, y: box.y + box.height / 2, width: 2, height: 2 } })).toString('base64')
        const bar = (await page.screenshot({ clip: { x: 4, y: 28, width: 2, height: 2 } })).toString('base64')
        return page.evaluate(async (both) => {
          const read = async (data) => {
            const img = new Image()
            img.src = `data:image/png;base64,${data}`
            await img.decode()
            const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')
            ctx.drawImage(img, 0, 0)
            return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3)
          }
          const [a, b] = [await read(both[0]), await read(both[1])]
          return Math.max(...a.map((v, i) => Math.abs(v - b[i])))
        }, [shot, bar])
      }
      await expect.poll(() => drawn('.pnav-dest.is-active'), `current page, ${path}, ${theme}`).toBeGreaterThanOrEqual(8)
      const other = path === '/learn' ? 'Tools' : 'Discover'
      await page.getByRole('button', { name: `${other} menu` }).click()
      await expect(page.locator('.pnav-dest.is-open')).toHaveCount(1)
      await expect.poll(() => drawn('.pnav-dest.is-open'), `open menu, ${path}, ${theme}`).toBeGreaterThanOrEqual(8)
      await page.keyboard.press('Escape')
    }
  }
})

// MUTATION: in nav-bar.css drop the .page-loading rule: the bar turns to the tool's colour while the page is still the old one.
for (const theme of ['light', 'dark']) {
  test(`the bar waits for a tool that is still loading, and an address with no tool keeps the page colour, ${theme}`, async ({ page }) => {
    watch(page, 'someone opening a tool on a slow line')
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/tools')
    let release
    const held = new Promise((resolve) => { release = resolve })
    await page.route(/\/assets\/.*\.js$/, async (route) => { await held; await route.continue() })
    await page.locator('main a[href="/create/type-scale"]').first().click()
    await expect(page.locator('.page-loading')).toBeVisible()
    expect(apart(await strip(page, 53, 1440), await strip(page, 57, 1440)), 'while it loads').toBeLessThanOrEqual(3)
    release()
    await expect(page.locator('.page-loading')).toHaveCount(0)
    await expect.poll(async () => apart(await strip(page, 53, 1440), await strip(page, 57, 1440))).toBeLessThanOrEqual(3)
    await go(page, '/create/nothing-here')
    await expect(page.locator('main h1').first()).toBeVisible()
    await expect.poll(async () => apart(await strip(page, 53, 1440), await strip(page, 57, 1440)), 'no such tool').toBeLessThanOrEqual(3)
  })
}

// With reduced motion the site gives every colour a moment's transition. The bar must not turn a frame after a tool
// arrives, nor a frame before the page when the theme is switched.
// MUTATION: in nav-bar.css drop the ::before/::after layers: the tool lines go red. Put transition:none!important on
// .pnav instead: the theme line goes red.
test('with reduced motion the bar turns in the same frame as what is under it', async ({ page }) => {
  watch(page, 'someone who asks for less motion')
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/tools')
  // Counts the frames where the bar's drawn colour is not the one wanted in that frame.
  const record = (kind) => page.evaluate((what) => {
    const seen = window.barFrames = { frames: 0, late: 0, colours: [] }
    const probe = document.createElement('i')
    probe.style.cssText = 'position:fixed;visibility:hidden;transition:none!important'
    probe.style.setProperty('transition', 'none', 'important')
    document.body.append(probe)
    const tick = () => {
      if (window.barFrames !== seen) return probe.remove()
      const bar = document.querySelector('.pnav')
      const layer = ['::after', '::before'].map((p) => getComputedStyle(bar, p)).find((s) => s.content !== 'none' && s.content !== 'normal')
      const drawn = (layer || getComputedStyle(bar)).backgroundColor
      const card = bar.classList.contains('is-card') && !document.querySelector('.page-loading')
      probe.style.background = card ? 'var(--card)' : 'var(--bg-0)'
      const wanted = what === 'theme' ? getComputedStyle(document.body).backgroundColor : getComputedStyle(probe).backgroundColor
      seen.frames += 1
      if (drawn !== wanted) seen.late += 1
      if (!seen.colours.includes(drawn)) seen.colours.push(drawn)
      requestAnimationFrame(tick)
    }
    tick()
  }, kind)
  const result = async (name) => {
    await expect.poll(() => page.evaluate(() => window.barFrames.colours.length), { message: `${name}: the bar turned` }).toBeGreaterThan(1)
    const { late } = await page.evaluate(() => { const r = window.barFrames; window.barFrames = null; return r })
    expect(late, name).toBe(0)
  }
  await record('tool')
  await page.locator('main a[href="/create/type-scale"]').first().click()
  await result('a tool arrives')
  await expect(page.locator('.page-loading')).toHaveCount(0)
  await record('tool')
  await page.goBack()
  await result('back to a page')
  await record('theme')
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  await result('the theme is switched')
})

// MUTATION: in nav-bar.css drop the prefers-contrast rule: the dark line goes to 3.08.
test('the current page and an open menu stay easy to read when more contrast is asked for', async ({ page }) => {
  watch(page, 'someone who asks for more contrast')
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme, contrast: 'more' })
    await go(page, '/learn')
    const ratio = (sel) => page.locator(sel).evaluate((el) => {
      const lum = (c) => c.match(/[\d.]+/g).slice(0, 3).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0)
      const [a, b] = [lum(getComputedStyle(el.querySelector('.pnav-label')).color), lum(getComputedStyle(el, '::after').backgroundColor)]
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    })
    expect(await page.locator('.pnav-dest.is-active').evaluate((el) => getComputedStyle(el, '::after').boxShadow), `an edge, ${theme}`).not.toBe('none')
    expect(await ratio('.pnav-dest.is-active'), `current page, ${theme}`).toBeGreaterThanOrEqual(7)
    await page.locator('.pnav-dest--menu', { hasText: 'Tools' }).hover()
    await expect(page.locator('.pnav-dest.is-open')).toBeVisible()
    expect(await ratio('.pnav-dest.is-open'), `open menu, ${theme}`).toBeGreaterThanOrEqual(7)
  }
})
