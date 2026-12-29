// THE PROJECT PAGE AS ONE BOARD: four tiles, every action, and awkward projects drawn whole.
//
// MUTATIONS, each fails the test named after it:
// - drop the `is-many` class in ProjectBoard.jsx: "every colour value is whole"
// - drop `onClick={onOpen}` from `.pjv-open`: "a tile opens its tool on this project"
// - drop `:only-child` from cover.css: "one colour fills its whole cover"
// - offer Change cover on `view.colours.length` again: "one colour has no cover to choose"
// - unscope `.pjv-rename` and `.pjv-rn` in project-v3.css: "coming back from Export"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const NOW = new Date().toISOString()
const TEN = ['#0B2447', '#19376D', '#576CBC', '#A5D7E8', '#F4F1EA', '#F2C14E', '#E76F51', '#2A9D8F', '#264653', '#1D2B27']
const LONG = 'The Extraordinarily Long Northumberland Harbour Restaurant Rebrand 2027'
function project(id, name, { colours, fonts, scale, semantic, kept, ...rest } = {}) {
  const design = structuredClone(DEFAULT_DESIGN)
  if (colours) design.palette.colors = colours
  if (fonts) [design.fonts.heading.family, design.fonts.body.family] = fonts
  if (scale) [design.typeScale.base, design.typeScale.ratio] = scale
  if (semantic) design.states.warning = 1
  if (kept) design.keptTints = { open: null, ramps: kept.map((from) => ({ from, scale: Array.from({ length: 11 }, (_, i) => (i === 5 ? from : `#${'0123456789A'[i].repeat(6)}`)), curve: 0 })) }
  return { id, name, design, createdAt: NOW, updatedAt: NOW, ...rest }
}
const full = (id = 'full', name = 'Juniper Row', more = {}) => project(id, name, { colours: ['#6B2E4F', '#F9EAF0', '#EC9E86', '#2A1520'], fonts: ['Outfit', 'Inter'], scale: [17, 1.25], semantic: true, ...more })
const AWKWARD = [
  full('ten', LONG, { colours: TEN, fonts: ['Big Shoulders Display', 'Atkinson Hyperlegible'], scale: [18, 1.618], kept: ['#E76F51', '#2A9D8F'] }),
  full('one', 'Kiln', { colours: ['#C2410C'], fonts: undefined }),
  full('five', 'Tidewater', { colours: TEN.slice(0, 5) }),
  project('none', 'Northumberlandshire'),
]
const open = async (page, projects, id, size = { width: 1440, height: 900 }, opts = {}) => {
  await page.setViewportSize(size)
  await signIn(page, { plan: 'pro', projects, ...opts })
  await go(page, `/projects/${id}`)
  await expect(page.locator('.pj-board')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}
const more = (page) => page.locator('.uh-actions-trigger').click()

for (const width of [320, 390, 768, 1024, 1200, 1440]) {
  test(`every colour value is whole and nothing is cut off at ${width}`, async ({ page }) => {
    watch(page, 'a designer with an awkward project')
    for (const { id } of AWKWARD) {
      await open(page, AWKWARD, id, { width, height: 800 })
      const out = await page.evaluate(() => {
        const bad = []
        for (const tile of document.querySelectorAll('.pjv-band')) {
          const box = tile.getBoundingClientRect()
          const walk = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT)
          while (walk.nextNode()) {
            const node = walk.currentNode
            const el = node.parentElement
            if (!node.textContent.trim() || getComputedStyle(el).display === 'none') continue
            const range = document.createRange(); range.selectNodeContents(node)
            const rects = [...range.getClientRects()]
            if (rects.some((r) => r.width && (r.left < box.left || r.right > box.right + 0.5 || r.bottom > box.bottom + 2))) bad.push(`${tile.id}: ${node.textContent}`)
            if (el.classList.contains('pjv-stop') && rects.length !== 1) bad.push(`split: ${node.textContent}`)
          }
        }
        return { bad, side: document.documentElement.scrollWidth - window.innerWidth }
      })
      expect(out.bad, id).toEqual([])
      expect(out.side, id).toBeLessThanOrEqual(0)
    }
  })
}

test('every colour shows its value, and each kept ramp has its own strip', async ({ page }) => {
  watch(page, 'a designer with ten colours')
  await open(page, AWKWARD, 'ten')
  await expect(page.locator('#pjv-palette .pjv-stop')).toHaveText(TEN)
  await expect(page.locator('#pjv-palette').getByRole('img', { name: /tint steps of #E76F51/ })).toBeVisible()
  await expect(page.locator('#pjv-palette').getByRole('img', { name: /tint steps of #2A9D8F/ })).toBeVisible()
})

for (const [part, name, path] of [['palette', 'Palette Builder', '/create/palette'], ['fonts', 'Font Pair', '/create/font-pair'], ['type-scale', 'Type Scale', '/create/type-scale'], ['semantic', 'Semantic Colour', '/create/semantic-color']]) {
  test(`a tile opens its tool on this project: ${name}`, async ({ page }) => {
    watch(page, `a designer opening ${name}`)
    await open(page, [full('other', 'Other', { colours: ['#112233', '#445566'] }), full()], 'full')
    const tile = page.locator(`#pjv-${part}`)
    await expect(tile.getByRole('link', { name: `Open in ${name}` })).toHaveCount(1)
    // The middle of the tile, not the arrow: all of it is the link.
    await tile.click()
    await expect(page).toHaveURL(new RegExp(path))
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => (localStorage[k] || '').includes('#6B2E4F') && /design/i.test(k)))).toBe(true)
  })
}

for (const part of ['palette', 'font pair', 'type scale', 'semantic colours']) {
  test(`${part} copies as CSS, says so, and stays on the page`, async ({ page, context }) => {
    watch(page, `a designer copying the ${part}`)
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await open(page, [full()], 'full')
    await page.getByRole('button', { name: `Copy ${part} as CSS` }).click()
    await expect(page.locator('.pj-board [role=status]')).toHaveText(`Copied ${part} as CSS`)
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/--[\w-]+:/)
    await expect(page).toHaveURL(/\/projects\/full$/)
  })
}

test('a project with nothing set offers the four ways to start, once each', async ({ page }) => {
  watch(page, 'a designer with a new project')
  await open(page, AWKWARD, 'none', { width: 390, height: 664 })
  await expect(page.locator('.pjv-band .pjv-bm')).toHaveText(['Not set', 'Not set', 'Not set', 'Not set'])
  await expect(page.locator('.pj-unset .ws-btn')).toHaveCount(4)
  await expect(page.locator('.pjv-copy')).toHaveCount(0)
})

test('the menu keeps every action, and Change cover', async ({ page }) => {
  watch(page, 'a designer opening the project menu')
  await open(page, [full()], 'full')
  await more(page)
  const names = (await page.getByRole('menuitem').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())
  // The four tools go by the names they have everywhere else.
  expect(names).toEqual(['Palette', 'Type Scale', 'Font Pair', 'Semantic Colour', 'Duplicate', 'Rename', 'Change cover', 'Copy CSS variables', 'Overwrite with current design', 'Archive', 'Delete…'])
})

test('a cover chosen on the project page is on the dashboard, and still there after a reload', async ({ page }) => {
  watch(page, 'a designer choosing a cover')
  await open(page, [full()], 'full')
  await more(page)
  await page.getByRole('menuitem', { name: 'Change cover' }).click()
  const box = page.getByRole('dialog', { name: 'Change cover' })
  await expect(box.locator('.cover-art b')).toHaveText(['Juniper Row', 'Juniper Row', 'Juniper Row'])
  await box.getByRole('button', { name: 'Colours below' }).click()
  await expect(box.getByRole('button', { name: 'Colours below' })).toHaveAttribute('aria-pressed', 'true')
  await box.getByRole('button', { name: 'Done' }).click()
  await expect(box).toHaveCount(0)
  await expect(page.locator('.uh-actions-trigger')).toBeFocused()
  await page.locator('.pjv-back').click()
  await expect(page.locator('.ws-cover .cover-art.cv-band')).toHaveCount(1)
  await page.reload()
  await expect(page.locator('.ws-cover .cover-art.cv-band')).toHaveCount(1)
})

test('one colour has no cover to choose, and one colour fills its whole cover', async ({ page }) => {
  watch(page, 'a designer with one colour')
  await open(page, [...AWKWARD.map((p) => (p.id === 'one' ? { ...p, cover: 'fields' } : p))], 'one')
  await more(page)
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Change cover' })).toHaveCount(0)
  await go(page, '/projects')
  const art = page.locator('li[data-project="one"] .cover-art')
  await expect(art).toBeVisible()
  expect(await art.evaluate((el) => Math.round(el.clientHeight - el.querySelector('.cv-field').getBoundingClientRect().height))).toBeLessThanOrEqual(1)
})

for (const width of [390, 1440]) {
  test(`pressing the icon opens six choices, and a pick stays, at ${width}`, async ({ page }) => {
    watch(page, 'a designer changing the icon')
    await open(page, [full()], 'full', { width, height: 664 })
    const now = page.getByRole('button', { name: 'Change the icon for Juniper Row' })
    await now.click()
    const choices = page.getByRole('group', { name: 'Icon for Juniper Row' })
    await expect(choices.getByRole('button')).toHaveCount(6)
    const box = await choices.boundingBox()
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    await page.keyboard.press('Escape')
    await expect(choices).toHaveCount(0)
    await expect(now).toBeFocused()
    await now.click()
    const other = choices.locator('[aria-pressed=false]').first()
    const name = await other.getAttribute('aria-label')
    await other.click()
    await expect(choices).toHaveCount(0)
    await page.reload()
    await now.click()
    await expect(choices.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true')
  })
}

test('coming back from Export leaves the page looking the same', async ({ page }) => {
  watch(page, 'a designer going to Export and back')
  await open(page, [full()], 'full')
  // Every part whose class the Export page also styles, as drawn, with the name open for editing.
  const look = async () => {
    await more(page)
    await page.getByRole('menuitem', { name: 'Rename' }).click()
    await expect(page.getByRole('textbox', { name: 'Project name' })).toBeFocused()
    await page.mouse.move(2, 400)
    return page.evaluate(() => [...document.querySelectorAll('.pj [class*="pjv-"]')].map((el) => {
      const s = getComputedStyle(el)
      return `${el.className}: ${[...s].filter((k) => !/^(-|perspective|transform-origin|transition)/.test(k)).map((k) => `${k}=${s.getPropertyValue(k)}`).join(';')}`
    }))
  }
  const before = await look()
  await page.evaluate(() => { window.history.pushState({}, '', '/projects/full/export'); window.dispatchEvent(new PopStateEvent('popstate')) })
  await expect(page.locator('.pjv-xl')).toBeVisible()
  await page.getByRole('dialog', { name: 'Export your brand' }).getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('link', { name: 'Open project' }).click()
  await expect(page.locator('.pj-board')).toBeVisible()
  expect(await look()).toEqual(before)
})

for (const [width, height] of [[320, 640], [390, 664], [768, 900], [1024, 768], [1366, 657], [1440, 900]]) {
  test(`every type size is big enough to read, and the steps still go down in order, at ${width}`, async ({ page }) => {
    await open(page, AWKWARD, 'ten', { width, height })
    const sizes = await page.locator('.pj-steps > div').evaluateAll((els) => els.filter((e) => e.offsetHeight).map((e) => parseFloat(getComputedStyle(e).fontSize)))
    expect(sizes.length).toBeGreaterThanOrEqual(4)
    expect(sizes.at(-1), 'the smallest is drawn at its own size').toBe(18)
    for (let i = 1; i < sizes.length; i += 1) expect(sizes[i]).toBeLessThan(sizes[i - 1])
    expect(await page.locator('.pj-steps').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1)
  })
}

test('the whole board is on a laptop screen, and a long name leaves a phone room for it', async ({ page }) => {
  for (const id of ['ten', 'one', 'five', 'none']) {
    await open(page, AWKWARD, id, { width: 1366, height: 657 })
    expect(await page.locator('.pj-board').evaluate((e) => e.getBoundingClientRect().bottom), id).toBeLessThanOrEqual(657)
  }
  for (const width of [320, 390]) {
    await open(page, AWKWARD, 'ten', { width, height: 640 })
    // 250 in the page's own font; a machine without it draws the lines a little taller.
    expect(await page.locator('.pj-board').evaluate((e) => e.getBoundingClientRect().top), `${width}`).toBeLessThanOrEqual(264)
    // Each tile's name stands clear of its Copy button.
    const gaps = await page.locator('.pjv-bh').evaluateAll((bars) => bars.map((bar) => {
      const words = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect() }
      return words(bar.querySelector('.pjv-copy > span')).left - words(bar.querySelector('h2')).right
    }))
    expect(Math.min(...gaps), `${width}`).toBeGreaterThanOrEqual(8)
  }
})

const MANY = [full(), full('two', 'Marlow and Finch'), full('three', 'Kiln'), full('four', LONG, { fonts: ['Big Shoulders Display', 'Atkinson Hyperlegible'] }), full('five', 'Tidewater'), full('old', 'Old Harbour', { archived: true })]
for (const width of [320, 390, 768, 1440]) {
  test(`the other projects fill their rows with every font name whole at ${width}`, async ({ page }) => {
    await open(page, MANY, 'full', { width, height: 800 })
    const out = await page.locator('.ws-covers').evaluate((list) => {
      const tops = [...list.children].map((li) => Math.round(li.getBoundingClientRect().top))
      const last = tops.filter((t) => t === tops.at(-1)).length
      const cut = [...list.querySelectorAll('.cv-field small span')].filter((s) => s.offsetWidth && s.scrollWidth > s.clientWidth + 1 && getComputedStyle(s).display !== 'inline').map((s) => s.textContent)
      return { alone: last === 1 && tops.length > 1, cut }
    })
    expect(out).toEqual({ alone: false, cut: [] })
    const all = await page.getByRole('link', { name: 'See all' }).boundingBox()
    expect(all.width).toBeGreaterThanOrEqual(44)
    // A name of two or three words stays on one line beside the buttons.
    await open(page, MANY, 'two', { width, height: 800 })
    if (width > 320) expect(await page.locator('.pjv-name').evaluate((h) => h.offsetHeight / parseFloat(getComputedStyle(h).lineHeight))).toBeLessThan(1.5)
  })
}

test('renaming on a phone keeps the field, its message and its buttons together', async ({ page }) => {
  await open(page, MANY, 'full', { width: 390, height: 664 })
  await more(page)
  await page.getByRole('menuitem', { name: /Rename/ }).click()
  await page.locator('.pjv-rn').fill('')
  const save = page.locator('.pjv-rename').getByRole('button', { name: 'Save' })
  await save.click()
  const [field, message, a, b] = [await page.locator('.pjv-rn').boundingBox(), await page.getByRole('alert').filter({ hasText: 'Give the project a name.' }).boundingBox(), await save.boundingBox(), await page.getByRole('button', { name: 'Cancel' }).boundingBox()]
  expect(message.y).toBeGreaterThanOrEqual(field.y + field.height)
  expect(message.y - field.y - field.height).toBeLessThanOrEqual(12)
  expect(a.y).toBeGreaterThanOrEqual(message.y + message.height)
  expect(Math.abs(a.y + a.height / 2 - b.y - b.height / 2), 'Save and Cancel share a row').toBeLessThanOrEqual(1)
})

test('the keyboard is never lost: after Escape from a rename, and after Restore', async ({ page }) => {
  await open(page, MANY, 'full')
  await more(page)
  await page.getByRole('menuitem', { name: /Rename/ }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.pjv-name')).toBeFocused()
  expect(await page.locator('.pjv-name').evaluate((h) => getComputedStyle(h).outlineStyle)).toBe('solid')
  await open(page, MANY, 'old')
  await page.getByRole('button', { name: 'Restore' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.pjv-go')).toHaveText('Export project')
  await expect(page.locator('.pjv-go')).toBeFocused()
})

for (const width of [320, 390]) {
  test(`with text at twice its size the name's words stay whole and the samples still step down, at ${width}`, async ({ page }) => {
    await open(page, AWKWARD, 'ten', { width, height: 640 })
    await page.evaluate(() => {
      const els = [...document.querySelectorAll('body *')].filter((e) => !e.closest('.pj-steps, .pj-fit'))
      const was = els.map((e) => { const s = getComputedStyle(e); return [parseFloat(s.fontSize), parseFloat(s.lineHeight)] })
      els.forEach((e, i) => { e.style.fontSize = `${was[i][0] * 2}px`; if (was[i][1]) e.style.lineHeight = `${was[i][1] * 2}px` })
    })
    await expect(page.locator('.pj[data-big]')).toBeVisible()
    const split = await page.locator('.pjv-name').evaluate((h) => h.textContent.split(' ').filter((word) => {
      const at = h.textContent.indexOf(word)
      const r = document.createRange(); r.setStart(h.firstChild, at); r.setEnd(h.firstChild, at + word.length)
      return r.getClientRects().length > 1
    }))
    expect(split).toEqual([])
    const sizes = await page.locator('.pj-steps > div').evaluateAll((els) => els.filter((e) => e.offsetHeight).map((e) => parseFloat(getComputedStyle(e).fontSize)))
    expect(sizes[0] / sizes.at(-1)).toBeGreaterThan(1.4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
}
