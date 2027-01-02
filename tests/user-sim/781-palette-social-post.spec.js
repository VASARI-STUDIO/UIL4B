// The Palette preview's Social post (Big Tuesday): a four-picture post on a photo app's own page, in the visitor's colours.
// Seen to fail: step from the picture on show in place of `goal` -> three quick presses; drop `inert` -> one picture at a
// time; take `wholeScreen` off the scene -> the phone held sideways; put --bt-field back on the big slice -> near-black.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { clickPaletteAction } from './palette-helpers.js'

const WARM = ['#C43D29', '#F2C14E', '#2F6F5E', '#F4F6F5', '#1A2421']
const PALETTES = {
  warm: WARM,
  pale: ['#FBF3D0', '#FDE9EF', '#E8F6FF', '#FFFFFF', '#F3F0E6'],
  neon: ['#FF2E93', '#00E5A8', '#F5FF3D', '#101010', '#0A0A0A'],
  black: ['#0B0D10', '#14181F', '#2A3140', '#3B465A', '#050608'],
}

async function open(page, { colours = WARM, dark = false } = {}) {
  await page.addInitScript((cols) => {
    localStorage.setItem('vs-current-design', JSON.stringify({ palette: { base: cols[0], harmony: 'auto', extraColors: [], activeIdx: 0, colors: cols, baseColors: cols, globalAdjust: { h: 0, s: 0, b: 0, temp: 0 }, locked: [] } }))
  }, colours)
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/palette')
  await clickPaletteAction(page, 'Preview')
  const dialog = page.getByRole('dialog', { name: 'Palette preview' })
  await expect(dialog.locator('.pps').first()).toBeVisible()
  const picker = dialog.locator('.ps-pick')
  if (await picker.isVisible()) await picker.click()
  await dialog.getByRole('tab', { name: /^Social post/ }).click()
  await expect(dialog.locator('.bt-post')).toBeVisible()
  if (dark) await dialog.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: /dark/i }).click()
  return dialog
}

/** Which pictures a person can see (at least half inside the strip) and which a keyboard or screen reader can reach. */
const pictures = (dialog) => dialog.locator('.bt-track').evaluate((track) => {
  const t = track.getBoundingClientRect()
  const all = [...track.children]
  return {
    seen: all.map((s, i) => { const r = s.getBoundingClientRect(); return Math.min(r.right, t.right) - Math.max(r.left, t.left) > r.width / 2 ? i + 1 : 0 }).filter(Boolean),
    open: all.map((s, i) => (s.inert ? 0 : i + 1)).filter(Boolean),
  }
})
const on = (n) => ({ seen: [n], open: [n] })

for (const [width, height, touch] of [[1920, 1080, false], [1440, 900, false], [768, 1024, true], [390, 664, true], [390, 600, true], [320, 568, true]]) {
  test.describe(`${width} x ${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch })

    test('one picture at a time, nothing cut off or sideways, and every button is 44 px to press', async ({ page }) => {
      const dialog = await open(page)
      await dialog.locator('.bt-track').focus()
      for (let n = 1; n <= 4; n++) {
        await expect.poll(() => pictures(dialog)).toEqual(on(n))
        await expect(dialog.locator('.bt-count')).toHaveText(`${n}/4`)
        const cut = await dialog.locator('.bt-slide:not([inert])').first().evaluate(() => {
          const s = document.querySelector('.bt-track > :not([inert])')
          const b = s.getBoundingClientRect()
          return [...s.querySelectorAll('p, h2, li, span')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5) }).map((e) => e.textContent)
        })
        expect(cut).toEqual([])
        await page.keyboard.press('ArrowRight')
      }
      const facts = await dialog.evaluate((root) => {
        const stage = root.querySelector('.tp-stage')
        const post = root.querySelector('.bt-post').getBoundingClientRect()
        const box = stage.getBoundingClientRect()
        const k = Number(root.querySelector('.tp-viewport').dataset.fitScale)
        // What can be pressed is the button plus the clear edge its ::after adds round it.
        const reach = (el) => { const r = el.getBoundingClientRect(); const a = getComputedStyle(el, '::after'); const add = (s) => (a.content === 'none' ? 0 : Math.max(0, -parseFloat(a[s]) || 0) * k); return Math.min(r.width + add('left') + add('right'), r.height + add('top') + add('bottom')) }
        return {
          sideways: stage.scrollWidth - stage.clientWidth,
          lean: Math.abs((post.left - box.left) - (box.left + stage.clientWidth - post.right)),
          small: [...root.querySelectorAll('.bt button')].filter((b) => reach(b) < 43.5 * k).map((b) => b.className),
        }
      })
      expect(facts.sideways).toBeLessThanOrEqual(0)
      expect(facts.lean).toBeLessThanOrEqual(2)
      expect(facts.small).toEqual([])
    })
  })
}

test.describe('using it', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the arrows stop at both ends, and three quick presses go three pictures on', async ({ page }) => {
    const dialog = await open(page)
    const next = dialog.getByRole('button', { name: 'Next picture' })
    await expect(dialog.getByRole('button', { name: 'Previous picture' })).toHaveAttribute('aria-disabled', 'true')
    await next.evaluate(async (b) => { for (let i = 0; i < 3; i++) { b.click(); await new Promise((r) => setTimeout(r, 40)) } })
    await expect.poll(() => pictures(dialog)).toEqual(on(4))
    await expect(next).toHaveAttribute('aria-disabled', 'true')
    await dialog.locator('.bt-track').focus()
    await page.keyboard.press('Home')
    await expect.poll(() => pictures(dialog)).toEqual(on(1))
  })

  test('like, save, follow and a comment all take', async ({ page }) => {
    const dialog = await open(page)
    const like = dialog.getByRole('button', { name: /^Like/ })
    await like.click()
    await expect(like).toHaveText('215')
    await like.click()
    await expect(like).toHaveText('214')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-pressed', 'true')
    const follow = dialog.getByRole('button', { name: 'Follow bigtuesdaypizza' })
    await follow.click()
    await expect(follow).toHaveText('Following')
    await dialog.getByRole('button', { name: /^Add a comment/ }).click()
    await expect(dialog.getByRole('textbox', { name: 'Add a comment' })).toBeFocused()
    await page.keyboard.type('See you at six')
    await page.keyboard.press('Enter')
    await expect(dialog.getByRole('list', { name: 'Caption and comments' })).toContainText('See you at six')
    await expect(dialog.getByRole('button', { name: /^Add a comment/ })).toHaveText('4')
  })

  test('a comment can be hearted and answered, and the post has its menu', async ({ page }) => {
    const dialog = await open(page)
    const heart = dialog.getByRole('button', { name: /^Heart marlo/ })
    await heart.click()
    await expect(heart).toHaveAttribute('aria-pressed', 'true')
    await dialog.getByRole('button', { name: 'Reply to hana.and.biscuit' }).click()
    await expect(dialog.getByRole('textbox', { name: 'Add a comment' })).toBeFocused()
    await expect(dialog.getByRole('textbox', { name: 'Add a comment' })).toHaveValue('@hana.and.biscuit ')
    const more = dialog.getByRole('button', { name: 'More options' })
    await more.click()
    await page.keyboard.press('Escape')
    // Escape closes the menu, not the whole window.
    await expect(more).toHaveAttribute('aria-expanded', 'false')
    await expect(more).toBeFocused()
    await more.click()
    await dialog.getByRole('button', { name: 'Follow', exact: true }).click()
    await expect(dialog.getByRole('button', { name: 'Follow bigtuesdaypizza' })).toHaveText('Following')
  })

  test('an earlier post opens in its place, with its own caption, and the way back is there', async ({ page }) => {
    const dialog = await open(page)
    await dialog.getByRole('button', { name: 'Opens Tuesday' }).click()
    await expect(dialog.getByRole('article', { name: /Opens Tuesday/ })).toContainText('Dough’s resting. We’re not.')
    await expect(dialog.locator('.bt-count')).toHaveCount(0)
    await expect(dialog.locator('.bt-track')).toBeFocused()
    await expect.poll(() => dialog.locator('.tp-stage').evaluate((e) => e.scrollTop)).toBe(0)
    await page.keyboard.press('Escape')
    await expect(dialog.locator('.bt-count')).toHaveText('1/4')
    await dialog.getByRole('button', { name: 'Opens Tuesday' }).click()
    await dialog.getByRole('button', { name: 'Back to the latest post' }).click()
    await expect(dialog.locator('.bt-count')).toHaveText('1/4')
  })
})

test.describe('in any palette', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  for (const [name, colours] of Object.entries(PALETTES)) {
    for (const dark of [false, true]) {
      test(`${name}, ${dark ? 'dark' : 'light'}: the words read on their pictures, and the big slice stands out`, async ({ page }) => {
        const dialog = await open(page, { colours, dark })
        const low = await dialog.locator('.pps.bt').evaluate((el) => {
          const v = (n) => getComputedStyle(el).getPropertyValue(n).trim()
          const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
          const ratio = (a, b) => { const [x, y] = [lum(v(a)), lum(v(b))].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
          return [['--bt-cover-ink', '--bt-cover', 4.5], ['--bt-field-ink', '--bt-field', 4.5], ['--bt-card-ink', '--bt-card', 4.5], ['--bt-slice', '--bt-rest', 1.25]].map(([a, b, least]) => [a, b, ratio(a, b), least]).filter(([, , got, least]) => got < least)
        })
        expect(low).toEqual([])
      })
    }
  }
})

test.describe('where the window is small', () => {
  for (const [width, height] of [[844, 390], [667, 375]]) test.describe(`a phone on its side, ${width} x ${height}`, () => {
    test.use({ viewport: { width, height } })
    test('all four pictures stand in one row in view, and the comments come one scroll down', async ({ page }) => {
      const dialog = await open(page)
      expect(await pictures(dialog)).toEqual({ seen: [1, 2, 3, 4], open: [1, 2, 3, 4] })
      const stage = await dialog.locator('.tp-stage').boundingBox()
      const post = await dialog.locator('.bt-pic').boundingBox()
      expect(post.y + post.height).toBeLessThanOrEqual(stage.y + stage.height + 1)
      expect(post.height).toBeGreaterThan(stage.height * 0.9)
      expect((await dialog.locator('.bt-head').boundingBox()).x).toBeGreaterThanOrEqual(post.x + post.width - 1)
      const down = await dialog.getByRole('button', { name: 'Scroll the preview down' }).boundingBox()
      const follow = await dialog.locator('.bt-follow').boundingBox()
      // Beside the pictures, or in its own strip under them, and never over the name.
      expect(down.x >= post.x + post.width || down.y >= post.y + post.height).toBe(true)
      expect(down.y).toBeGreaterThanOrEqual(follow.y + follow.height)
      expect(await dialog.locator('.bt-who :is(b, span)').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent))).toEqual([])
      expect((await dialog.locator('.bt-talk').boundingBox()).y).toBeGreaterThanOrEqual(stage.y + stage.height - 1)
      expect(await dialog.locator('.tp-stage').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
      expect(await dialog.locator('.bt-pic :is(p, h2, li)').evaluateAll((all) => all.filter((e) => { const r = e.getBoundingClientRect(); const b = e.closest('.bt-slide').getBoundingClientRect(); return r.width && (r.right > b.right + 0.5 || r.bottom > b.bottom + 0.5) }).map((e) => e.textContent))).toEqual([])
      await dialog.getByRole('button', { name: 'Opens Tuesday' }).click()
      await expect(dialog.getByRole('button', { name: 'Back to the latest post' })).toBeVisible()
    })
  })
  for (const [width, height] of [[844, 390], [667, 375]]) test.describe(`the end of the scroll at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height } })
    test('shows the earlier posts and their heading whole', async ({ page }) => {
      const dialog = await open(page)
      const stage = dialog.locator('.tp-stage')
      await stage.evaluate((e) => e.scrollTo(0, e.scrollHeight))
      const [top, first] = await stage.evaluate((e) => [e.getBoundingClientRect().top, e.querySelector('.bt-more').getBoundingClientRect().top])
      expect(first).toBeGreaterThanOrEqual(top - 1)
    })
  })
  test('the keyboard ring can be seen on the picture, an arrow and an earlier post', async ({ page }) => {
    const dialog = await open(page)
    await page.addStyleTag({ content: '.bt *, .bt *::before, .bt *::after { transition: none !important; animation: none !important; }' })
    // The outermost 3 px of what has focus, as painted: a ring the photograph hides leaves them unchanged.
    for (const [focus, box] of [['.bt-track', '.bt-pic'], ['.bt-next', '.bt-next'], ['.bt-tile', '.bt-tile']]) {
      const target = dialog.locator(focus).first()
      await page.keyboard.press('Tab') // the ring is for the keyboard
      await target.focus()
      await target.scrollIntoViewIfNeeded()
      const { x, y, width, height } = await dialog.locator(box).first().boundingBox()
      const edge = box === '.bt-next' ? { x, y, width, height } : { x: x + width / 3, y: y + 1, width: 60, height: 2 }
      const on = await page.screenshot({ clip: edge })
      await target.evaluate((e) => e.blur())
      expect(on.equals(await page.screenshot({ clip: edge })), `${focus} looks the same with and without focus`).toBe(false)
    }
  })
  test.describe('following', () => {
    test.use({ viewport: { width: 390, height: 844 } })
    test('leaves the place name whole', async ({ page }) => {
      const dialog = await open(page)
      await dialog.locator('.bt-follow').first().click()
      expect(await dialog.locator('.bt-who span').first().evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    })
  })
  test.describe('with the browser text doubled', () => {
    test.use({ viewport: { width: 390, height: 844 } })
    test('names, comments and buttons grow and wrap, and nothing is cut', async ({ page }) => {
      const dialog = await open(page)
      const size = () => dialog.locator('.bt-talk p').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
      const before = await size()
      await page.addStyleTag({ content: 'html { font-size: 32px !important; }' })
      expect(await size()).toBe(before * 2)
      expect(await dialog.locator('.tp-stage').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
      expect(await dialog.locator('.bt-who :is(b, span), .bt-talk p').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3).map((e) => e.textContent))).toEqual([])
    })
  })
  test.describe('a small computer screen', () => {
    test.use({ viewport: { width: 1024, height: 768 } })
    test('the page narrows instead of shrinking its words', async ({ page }) => {
      const dialog = await open(page)
      await dialog.getByRole('button', { name: 'Desktop', exact: true }).click()
      expect((await dialog.locator('.bt-follow').boundingBox()).height).toBeGreaterThan(27)
      expect(await dialog.locator('.tp-stage').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    })
  })
})
