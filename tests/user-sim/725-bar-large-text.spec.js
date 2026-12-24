// THE BAR, SEARCH AND THE ACCOUNT WITH TEXT AT DOUBLE SIZE, and nothing changed at normal size.
//
// MUTATION: drop useBarFit(navRef) in PillNav: the wide widths go red. Drop `min-width: 0` from
// .cp-input or the wrap from .cp-item in v3-palette.css: search does. Give .mx-sh-head a fixed
// height: the account does.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

// Every size is read before any is set, so nested text is doubled once.
const double = (page, roots) => page.evaluate((selector) => {
  const all = [...new Set([...document.querySelectorAll(selector)].flatMap((root) => [root, ...root.querySelectorAll('*')]))].filter((el) => !el.dataset.doubled)
  const sizes = all.map((el) => { const style = getComputedStyle(el); return [el, parseFloat(style.fontSize), parseFloat(style.lineHeight) / parseFloat(style.fontSize)] })
  for (const [el, size, ratio] of sizes) { el.dataset.doubled = ''; el.style.setProperty('font-size', `${size * 2}px`, 'important'); if (ratio) el.style.lineHeight = ratio }
}, roots)
const outside = (all) => all.evaluateAll((els) => els.filter((el) => el.offsetWidth).flatMap((el) => {
  const box = el.getBoundingClientRect()
  return box.left < 0 || box.right > innerWidth + 0.5 || el.scrollWidth > el.clientWidth + 1 ? [`"${el.getAttribute('aria-label') || el.textContent}" ${Math.round(box.left)} to ${Math.round(box.right)}, needs ${el.scrollWidth} of ${el.clientWidth}`] : []
}))
const overlaps = (page, selector) => page.locator(selector).evaluateAll((els) => {
  const boxes = els.filter((el) => el.offsetWidth).map((el) => [el.getAttribute('aria-label') || el.textContent.trim(), el.getBoundingClientRect()]).sort((a, b) => a[1].left - b[1].left)
  return boxes.flatMap(([name, box], i) => (boxes[i + 1] && box.right > boxes[i + 1][1].left + 0.5 ? [`${name} runs into ${boxes[i + 1][0]}`] : []))
})
// Someone whose name and address are longer than the test account's.
const LONG = { displayName: 'Alexandria Montgomery-Smithson', email: 'alexandria.montgomery-smith@longcompany.test' }
// Two other accounts this device remembers: the widest initials and the narrowest.
const remember = (page) => page.addInitScript(() => localStorage.setItem('vs-accounts', JSON.stringify([['other', 'mona.wu.montgomery@longcompanyname.test', 'Mona Wu'], ['third', 'il@uil4b.test', 'Il Li']].map(([uid, email, displayName]) => ({ uid, email, displayName, providerIds: ['password'] })))))
const tagIsWhole = (root) => root.locator('.pnav-pop-tag').first().evaluate((el) => { const words = document.createRange(); words.selectNodeContents(el); const tag = el.getBoundingClientRect(); return words.getClientRects().length === 1 && tag.right <= el.closest('.pnav-pop-id').getBoundingClientRect().right + 0.5 })
const still = (el) => el.evaluate((node) => Promise.all(node.getAnimations().map((move) => move.finished)))
const CONTROLS = '.pnav-inner > a, .pnav-dest-link, .pnav-dest-arrow, .pnav-act'

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true })

  for (const width of [320, 360, 390]) {
    test(`search and the bar at ${width}, signed out`, async ({ page }) => {
      watch(page, 'someone who reads with large text')
      await page.setViewportSize({ width, height: 664 })
      await go(page, '/learn')
      await double(page, '.pnav, .pnav-tabs')
      await expect.poll(() => outside(page.locator('.pnav-act'))).toEqual([])
      expect(await overlaps(page, CONTROLS)).toEqual([])
      expect(await overlaps(page, '.pnav-tab > span')).toEqual([])
      // MUTATION: put `min-width: 0` back on .pnav-tab in nav-bar.css: the names are cut or run together.
      expect(await outside(page.locator('.pnav-tab, .pnav-tab > span')), 'every tab has its whole name').toEqual([])
      const gaps = await page.locator('.pnav-tab > span').evaluateAll((els) => els.map((el) => { const words = document.createRange(); words.selectNodeContents(el); return words.getBoundingClientRect() }).map((r, i, all) => (i ? r.left - all[i - 1].right : 99)))
      // MUTATION: drop the names' padding in nav-bar.css: at 390 two names read as one word.
      expect(Math.min(...gaps), 'and a gap before the next one').toBeGreaterThanOrEqual(3.5)

      await page.locator('.pnav-find').click()
      const search = page.getByRole('dialog', { name: /Search/ })
      const field = search.locator('.cp-input')
      await expect(field).toHaveAttribute('placeholder', 'Search tools and guides')
      await field.fill('zzqx')
      await double(page, '.cp-panel')
      const [label, first] = await Promise.all([search.locator('.cp-section-label').first().evaluate((el) => { const words = document.createRange(); words.selectNodeContents(el); return words.getBoundingClientRect().bottom }), search.locator('.cp-item').first().boundingBox()])
      expect(label, 'the words above the list stay above it').toBeLessThanOrEqual(first.y)
      await field.fill('')
      // MUTATION: always pass the full hint in CommandPalette: it is cut mid-letter here.
      await expect(field).toHaveAttribute('placeholder', 'Search')
      await field.fill('colour')
      await expect(search.locator('.cp-item').nth(3)).toBeVisible()
      await double(page, '.cp-panel')
      expect(await outside(search.locator('.cp-kbd, .cp-item-label, .cp-item'))).toEqual([])
      await search.getByRole('button', { name: 'Close' }).click()
      await expect(search).toHaveCount(0)
    })

    test(`the account sheet at ${width}`, async ({ page }) => {
      watch(page, 'someone who reads with large text')
      await page.setViewportSize({ width, height: 664 })
      await signIn(page, { plan: 'pro', projects: 1, ...LONG })
      await go(page, '/learn')
      await page.locator('.pnav-tab', { hasText: 'You' }).click()
      const account = page.locator('.mx-sheet--account:not([data-closing])')
      await still(account)
      expect(await tagIsWhole(account), 'the Pro tag is on one line at normal size').toBe(true)
      const slides = () => account.locator('.mx-sheet-scroll').evaluate((el) => el.scrollWidth - el.clientWidth)
      expect(await slides(), 'the sheet does not slide sideways at normal size').toBe(0)
      await double(page, '.mx-sheet--account')
      expect(await slides(), 'nor with large text').toBe(0)
      expect(await tagIsWhole(account), 'nor is the Pro tag broken').toBe(true)
      const [head, title] = await Promise.all([account.locator('.mx-sh-head').boundingBox(), account.locator('.mx-sh-head h2').boundingBox()])
      expect(title.y, 'the whole title is inside its bar').toBeGreaterThanOrEqual(head.y)
      expect(title.y + title.height).toBeLessThanOrEqual(head.y + head.height)
      expect(await outside(account.locator('.theme-seg-btn, .mx-sh-head h2, .pnav-pop-item, .pnav-sheet-row'))).toEqual([])
    })
  }
})

for (const width of [768, 1024, 1280, 1440]) {
  for (const plan of [null, 'pro']) {
    test(`the bar at ${width}, ${plan ? 'signed in' : 'signed out'}: every control is on screen and apart`, async ({ page }) => {
      watch(page, 'someone who reads with large text')
      await page.setViewportSize({ width, height: 800 })
      if (plan) await signIn(page, { plan, projects: 1, ...LONG })
      await go(page, '/learn')
      // At normal size the page names, and the search field where it has one, are all there.
      await expect(page.locator('.pnav-dest-link:visible')).toHaveCount(5)
      await expect(page.locator('.pnav-all')).toBeHidden()
      await expect(page.locator('.pnav-find-text')).toBeVisible({ visible: width >= 1024 })
      await expect(page.locator('.pnav-find-kbd')).toBeVisible({ visible: width >= 1100 })

      if (plan) {
        await page.locator('.pnav-avatar-btn').click()
        expect(await page.locator('#pnav-account-pop').evaluate((el) => el.offsetWidth), 'its usual width at normal size').toBe(280)
        const pop = page.locator('#pnav-account-pop')
        for (const size of ['normal', 'double']) {
          if (size === 'double') await double(page, '#pnav-account-pop')
          expect(await outside(pop.locator('.theme-seg-btn, .pnav-pop-id-email, .pnav-pop-id-name')), size).toEqual([])
          expect(await tagIsWhole(pop), `the Pro tag, ${size}`).toBe(true)
        }
        await page.keyboard.press('Escape')
      }
      await double(page, '.pnav')
      await expect.poll(() => outside(page.locator('.pnav-act, .pnav-dest-link'))).toEqual([])
      expect(await overlaps(page, CONTROLS)).toEqual([])
      // A hint with no room for all its words is one whole word, never a cut one.
      expect(await page.locator('.pnav-find-text:visible').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).length)).toBe(0)
      if (await page.locator('.pnav-dests').isVisible()) return
      // The names have moved into Menu: all five open from there, by keyboard too.
      const menu = page.locator('.pnav-all > button')
      await menu.focus()
      await page.keyboard.press('Enter')
      const pages = page.locator('#pnav-pages')
      await expect(pages.getByRole('link')).toHaveText(['Tools', 'Discover', 'Learn', 'Plans', 'Dashboard'])
      await expect(pages.locator('[aria-current]')).toHaveText('Learn')
      await page.keyboard.press('Escape')
      await expect(pages).toHaveCount(0)
      await expect(menu).toBeFocused()
      await menu.click()
      await pages.getByRole('link', { name: 'Tools' }).click()
      await expect(page).toHaveURL(/\/tools$/)
      await expect(pages).toHaveCount(0)
    })
  }
}

test.describe('offline on a phone', () => {
  test.use({ hasTouch: true, isMobile: true })
  for (const width of [320, 360, 390]) {
    test(`offline at ${width}, why Log in is asleep can be read above the tabs`, async ({ page, context }) => {
      watch(page, 'someone offline who reads with large text')
      await page.setViewportSize({ width, height: 664 })
      await go(page, '/learn')
      await context.setOffline(true)
      const login = page.locator('.pnav-loginpill')
      await expect(login).toHaveAttribute('aria-disabled', 'true')
      const reason = page.locator('.pnav-whynot .pnav-switch-status')
      const clear = async (size) => {
        const [note, tabs, bar] = await Promise.all([reason.boundingBox(), page.locator('.pnav-tabs').boundingBox(), page.locator('.pnav').boundingBox()])
        expect(note.y, `${size}: below the bar`).toBeGreaterThanOrEqual(bar.y + bar.height)
        expect(note.y + note.height, `${size}: above the tabs`).toBeLessThanOrEqual(tabs.y)
        expect(note.x).toBeGreaterThanOrEqual(0)
        expect(note.x + note.width).toBeLessThanOrEqual(width)
      }
      await login.click({ force: true })
      await clear('normal')
      await double(page, '.pnav, .pnav-tabs, .offline-banner')
      await clear('double')
    })
  }
})

test('on a computer, large search rows and Export’s buttons do not run into each other', async ({ page }) => {
  watch(page, 'someone who reads with large text')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn')
  await page.locator('.pnav-export').click()
  await double(page, '#pnav-export-pop')
  const inside = (selector) => page.locator(selector).evaluateAll((els) => els.filter((el) => el.scrollHeight > el.clientHeight + 1).map((el) => el.textContent))
  expect(await inside('.pnav-pop-cta')).toEqual([])
  await page.keyboard.press('Escape')
  await page.locator('.pnav-find').click()
  await expect(page.locator('.cp-item').nth(3)).toBeVisible()
  await double(page, '.cp-panel')
  expect(await inside('.cp-item')).toEqual([])
})

for (const width of [320, 390, 768, 1440]) {
  test(`wide initials stay inside the account disc at ${width}`, async ({ page }) => {
    watch(page, 'someone called Will Moss who reads with large text')
    await page.setViewportSize({ width, height: 700 })
    await signIn(page, { plan: 'pro', projects: 1, displayName: 'Will Moss' })
    await remember(page)
    await go(page, '/learn')
    const disc = page.locator('.pnav-av')
    const room = () => disc.evaluate((el) => {
      const words = document.createRange()
      words.selectNodeContents(el.querySelector('.pnav-avatar'))
      const [text, box] = [words.getBoundingClientRect(), el.getBoundingClientRect()]
      return { inside: text.left >= box.left + 2 && text.right <= box.right - 2, width: box.width, height: box.height, right: box.right }
    })
    expect(await room(), 'a plain circle at normal size').toMatchObject({ inside: true, width: 32, height: 32 })
    await double(page, '.pnav')
    // MUTATION: put `width: 30px` back on .pnav-avatar in nav-bar.css: the letters spill out of the disc.
    // The bar measures itself and refits a moment after its text grows.
    await expect.poll(async () => (await room()).right).toBeLessThanOrEqual(width)
    const large = await room()
    expect(large.inside, 'the disc widens with its letters').toBe(true)
    expect(await overlaps(page, CONTROLS)).toEqual([])

    // The discs in the account menu: beside the name, and on another remembered account.
    await page.locator(width < 768 ? '.pnav-tabs .pnav-tab--menu' : '.pnav-avatar-btn').click()
    const menu = page.locator(width < 768 ? '.pnav-sheet' : '#pnav-account-pop')
    await expect(menu).toBeVisible()
    const discs = menu.locator('.pnav-pop-avatar, .pnav-pop-acct-avatar')
    expect(await discs.evaluateAll((els) => els.map((el) => el.offsetWidth)), 'plain circles at normal size').toEqual([40, 32, 32])
    await double(page, width < 768 ? '.pnav-sheet' : '#pnav-account-pop')
    const spill = await discs.evaluateAll((els) => els.map((el) => {
      const words = document.createRange()
      words.selectNodeContents(el)
      const [text, box] = [words.getBoundingClientRect(), el.getBoundingClientRect()]
      const middle = (r) => (r.top + r.bottom) / 2
      return { side: text.left < box.left || text.right > box.right, off: Math.abs(middle(text) - middle(box)) > 3 }
    }))
    expect(spill, 'the letters sit in the middle of each').toEqual(Array(3).fill({ side: false, off: false }))
    const edges = await menu.locator('.pnav-pop-acct-text').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)))
    expect(new Set(edges).size, 'the names share one edge').toBe(1)
    const cut = await menu.evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el.querySelector('.pnav-pop-acct-email'))
      return range.getBoundingClientRect().right > el.getBoundingClientRect().right - 8
    })
    expect(cut, "another account's email is whole inside the menu").toBe(false)
  })
}

test('search lines up and its keys have room, at normal size and doubled', async ({ page }) => {
  watch(page, 'someone searching on a computer with large text')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn')
  await page.locator('.pnav-find').click()
  await expect(page.locator('.cp-item').nth(3)).toBeVisible()
  const read = () => page.evaluate(() => {
    const text = (el) => { const words = document.createRange(); words.selectNodeContents(el); return words.getBoundingClientRect() }
    const one = (sel) => document.querySelector(sel)
    const middle = (r) => (r.top + r.bottom) / 2
    return {
      edge: Math.round(text(one('.cp-try-label')).left - text(one('.cp-section-label')).left),
      level: Math.abs(middle(text(one('.cp-try-label'))) - middle(text(one('.cp-try-btn')))) <= 1.5,
      room: [...document.querySelectorAll('.cp-footer .cp-kbd')].every((el) => text(el).left - el.getBoundingClientRect().left >= 5),
    }
  })
  // MUTATION: put `height: 32px` back on .cp-try-btn, or `padding: 0` on the footer's .cp-kbd, in v3-palette.css.
  expect(await read()).toEqual({ edge: 0, level: true, room: true })
  await double(page, '.cp-panel')
  expect(await read()).toEqual({ edge: 0, level: true, room: true })
})

for (const name of ['.pnav-find', '.pnav-loginpill']) {
  test(`the hover ring on ${name} is as thick above as below`, async ({ page }) => {
    watch(page, 'moving the mouse over the bar')
    await page.setViewportSize({ width: 1440, height: 700 })
    await go(page, '/learn')
    // Black on white, so a side's thickness is a count of dark pixels.
    await page.addStyleTag({ content: `.pnav, .pnav * { background: #fff !important; border-color: #fff !important; color: transparent !important; box-shadow: none !important } .pnav .pnav-ring:not(#_)::before { background-image: linear-gradient(#000, #000) !important; border-color: transparent !important; transition: none !important }` })
    const control = page.locator(name)
    await control.hover()
    await expect.poll(() => control.evaluate((el) => getComputedStyle(el, '::before').opacity)).toBe('0.92')
    const box = await control.boundingBox()
    const clip = { x: Math.floor(box.x + box.width / 2), y: Math.floor(box.y) - 6, width: 1, height: Math.ceil(box.height) + 12 }
    const shot = (await page.screenshot({ clip })).toString('base64')
    const [top, bottom] = await page.evaluate(async (data) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const g = Object.assign(document.createElement('canvas'), { width: 1, height: image.height }).getContext('2d')
      g.drawImage(image, 0, 0)
      const dark = Array.from({ length: image.height }, (_, y) => g.getImageData(0, y, 1, 1).data[0] < 128)
      const half = image.height / 2
      return [dark.slice(0, half).filter(Boolean).length, dark.slice(half).filter(Boolean).length]
    }, shot)
    // MUTATION: draw the ring with `padding` and a content-box mask again: the top is 2 and the bottom 1.
    expect(top, 'there is a ring to measure').toBeGreaterThan(0)
    expect(bottom).toBe(top)
  })
}
