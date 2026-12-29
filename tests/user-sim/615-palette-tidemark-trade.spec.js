// The Palette preview's Tidemark House (tab "Hotel site") and Kettlebird Trade (tab "Orders dashboard") scenes.
//
// Like 613, each measurement is a function that returns a list of problems. It is run on the real page (must be []) and
// again with a CSS or text fault injected (must report something); the second run stays in the suite, so a check that
// stops being able to fail turns red. Nothing here hard-codes a scene colour or position: only roles, relations and sizes.
//
//   footer row / label      `.ps-foot { min-height: 90px }`, the label text edited
//   smallest text           `.pps * { font-size: 9px !important }`
//   sideways scroll         `.pps::after { width: 900px }`
//   Trade cards             `.tr-table { display: table !important }`
//   Slow days vs Deep       `.tm-slow { background: var(--pv-deep) !important }`
//   legend vs painted pairs a painted Primary element is recoloured, and a chip is renamed
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { clickPaletteAction } from './palette-helpers.js'

const TEAL = ['#20838d', '#2994c7', '#5b89d7', '#8a9fea', '#0f3a4a']
const WARM = ['#C43D29', '#F2C14E', '#2F6F5E', '#F4F6F5', '#1A2421']
const HOTEL = 'Hotel site'
const TRADE = 'Orders dashboard'

async function open(page, { width, height = 900, colours = TEAL, scene } = {}) {
  if (width) await page.setViewportSize({ width, height })
  await page.addInitScript((cols) => {
    let s = 20261219
    Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
    const raw = localStorage.getItem('vs-current-design')
    const design = raw ? JSON.parse(raw) : {}
    design.palette = {
      ...(design.palette || {}),
      base: cols[0], harmony: 'auto', extraColors: [], activeIdx: 0,
      colors: cols, baseColors: cols,
      globalAdjust: { h: 0, s: 0, b: 0, temp: 0 }, locked: [],
    }
    localStorage.setItem('vs-current-design', JSON.stringify(design))
  }, colours)
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/palette')
  await clickPaletteAction(page, 'Preview')
  const dialog = page.getByRole('dialog', { name: 'Palette preview' })
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.pps').first()).toBeVisible()
  if (scene) await pick(page, dialog, scene)
  return dialog
}

// Opens a scene by tab name: the tab list when it is showing, else the phone Previews sheet.
async function pick(page, dialog, name) {
  const re = new RegExp(`^${name}`)
  const picker = dialog.locator('.ps-pick')
  await expect(dialog.getByRole('tablist', { name: 'Previews' }).or(picker).first()).toBeVisible()
  if (await picker.isVisible()) {
    await picker.click()
    await dialog.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: re }).click()
    await expect(dialog.getByRole('dialog', { name: 'Previews' })).toHaveCount(0)
  } else {
    const tab = dialog.getByRole('tab', { name: re })
    await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
  }
  await expect(dialog.locator(name === HOTEL ? '.pps.tm' : '.pps.tr')).toBeVisible()
}

// ---- measurements: each returns a list of problems ----

/** The footer is one 56 px row, and its label says "1280 px wide, shown at <pct>%". */
const footerProblems = (dialog, pct) => dialog.evaluate((root, p) => {
  const out = []
  const foot = root.querySelector('.ps-foot')
  if (!foot) return ['no footer']
  const h = foot.getBoundingClientRect().height
  if (Math.abs(h - 56) > 0.5) out.push(`footer is ${h}px, not 56`)
  const label = root.querySelector('.ps-foot [data-scale-label]')?.textContent.trim()
  if (label !== `1280 px wide, shown at ${p}%`) out.push(`label reads "${label}", not "1280 px wide, shown at ${p}%"`)
  return out
}, pct)

/** Computed font size x the scene's fit scale, for every visible text node, must be at least 12 px. */
const smallTextProblems = (dialog) => dialog.evaluate((root) => {
  const out = []
  const vp = root.querySelector('.tp-viewport')
  const scene = root.querySelector('.pps')
  if (!vp || !scene) return ['no scene']
  const m = /scale\(([\d.]+)\)/.exec(vp.style.transform)
  const scale = m ? Number(m[1]) : 1
  let n = 0
  for (const el of scene.querySelectorAll('*')) {
    if (![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    if (!r.width || !r.height || cs.visibility === 'hidden') continue
    n++
    const px = parseFloat(cs.fontSize) * scale
    if (px < 12) out.push(`"${el.textContent.trim().slice(0, 24)}" (${el.className || el.tagName}) is ${px.toFixed(1)}px`)
  }
  if (n < 20) out.push(`only ${n} text nodes measured`)
  return out
})

/** No sideways scroll in the scene, its stage or the page. */
const sidewaysProblems = (dialog) => dialog.evaluate((root) => {
  const out = []
  for (const [name, el] of [['scene', root.querySelector('.pps')], ['stage', root.querySelector('.tp-stage')], ['page', document.documentElement]]) {
    if (el && el.scrollWidth > el.clientWidth + 1) out.push(`${name} scrolls sideways (${el.scrollWidth} > ${el.clientWidth})`)
  }
  return out
})

const sceneDisplay = (dialog, sel) => dialog.evaluate((root, s) => { const el = root.querySelector(s); return el ? getComputedStyle(el).display : 'missing' }, sel)

/** Trade below 1024: the card list shows, the table does not; from 1024 the other way round. */
async function tradeLayoutProblems(dialog, wantCards) {
  const [cards, table] = [await sceneDisplay(dialog, '.tr-cards'), await sceneDisplay(dialog, '.tr-table')]
  const out = []
  const cardsShown = cards !== 'none' && cards !== 'missing'
  const tableShown = table !== 'none' && table !== 'missing'
  if (wantCards && !cardsShown) out.push('no cards below 1024')
  if (wantCards && tableShown) out.push('the table still shows below 1024')
  if (!wantCards && !tableShown) out.push('no table at desktop width')
  if (!wantCards && cardsShown) out.push('cards still show at desktop width')
  return out
}

/** Dark mode: the Slow days band is not painted the same as the Deep band under it. */
const bandProblems = (dialog) => dialog.evaluate((root) => {
  const slow = root.querySelector('.tm-slow')
  const deep = root.querySelector('.tm-close')
  if (!slow || !deep) return ['a band is missing']
  const a = getComputedStyle(slow).backgroundColor
  const b = getComputedStyle(deep).backgroundColor
  const out = []
  if (a === b) out.push(`Slow days and Deep are both ${a}`)
  const near = (x, y) => x.match(/\d+/g).slice(0, 3).every((v, i) => Math.abs(v - y.match(/\d+/g)[i]) < 6)
  if (a !== b && near(a, b)) out.push(`Slow days ${a} is nearly Deep ${b}`)
  return out
})

/**
 * Legend vs painted pairs. Every legend chip that shows a ratio names a role; the scene must paint that role
 * (a [data-role] element), and a "text" ratio must be one the painted element has (its text colour on the fill behind it).
 */
const legendProblems = (dialog, fills = []) => dialog.evaluate((root, asFill) => {
  const out = []
  const lum = (rgb) => {
    const [r, g, b] = rgb.match(/[\d.]+/g).slice(0, 3).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  const backOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor
      const m = bg.match(/[\d.]+/g)
      if (m && (m.length < 4 || Number(m[3]) > 0.5)) return bg
    }
    return 'rgb(255, 255, 255)'
  }
  const scene = root.querySelector('.pps')
  const chips = [...root.querySelectorAll('.ps-chips .ps-lg, .ps-pop .ps-lg')]
  if (!chips.length) return ['no legend chips']
  let checked = 0
  for (const chip of chips) {
    const name = chip.querySelector('span')?.textContent.trim().toLowerCase().split(',')[0]
    const em = chip.querySelector('em')?.textContent || ''
    const shown = em.match(/(\d+\.\d):1/)
    if (!shown) continue
    const els = [...scene.querySelectorAll(`[data-role="${name}"]`)]
    if (!els.length) { out.push(`chip "${name}" shows ${shown[1]}:1 but the scene paints no ${name} element`); continue }
    // A "fill" chip is the ink on that colour as a can fill, which a scene need not paint as one pair; only the role is checked.
    if (asFill.includes(name)) {
      // The scene paints this role's own colour as a fill and the chip shows that colour: the swatch is a painted background.
      const swatch = getComputedStyle(chip.querySelector('s')).backgroundColor
      checked++
      if (!els.some((el) => getComputedStyle(el).backgroundColor === swatch)) out.push(`chip "${name}" swatch ${swatch} is not any painted ${name} background (painted pairs are ${els.map((el) => getComputedStyle(el).backgroundColor).join(', ')})`)
      continue
    }
    if (!/^text/.test(em)) { checked++; continue }
    const painted = els.map((el) => ratio(getComputedStyle(el).color, backOf(el)))
    const fills = els.map((el) => ratio(getComputedStyle(el).backgroundColor, backOf(el.parentElement)))
    checked++
    if (!painted.concat(fills).some((r) => Math.abs(r - Number(shown[1])) < 0.15)) {
      out.push(`chip "${name}" shows ${shown[1]}:1, painted pairs are ${painted.concat(fills).map((r) => r.toFixed(1)).join(', ')}`)
    }
  }
  if (!checked) out.push('no chip with a ratio was checked')
  return out
}, fills)

// ---- both scenes open by name ----

test.describe('both scenes open by name', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  for (const [name, cls, aria] of [[HOTEL, '.tm', /^Tidemark House website preview/], [TRADE, '.tr', /^Kettlebird Trade orders screen preview/]]) {
    test(`${name} opens from its tab and paints the palette`, async ({ page }) => {
      watch(page, 'someone opening the palette preview')
      const dialog = await open(page)
      const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
      await expect(tabs.nth(0)).toHaveText(/^Website/)
      await expect(tabs.nth(1)).toHaveText(/^Hotel site/)
      await expect(tabs.nth(2)).toHaveText(/^Orders dashboard/)
      await pick(page, dialog, name)
      await expect(dialog.locator(`.pps${cls}`)).toHaveAttribute('aria-label', aria)
      await expect(dialog.getByRole('tabpanel', { name })).toBeVisible()
      // Primary is the palette's first colour on the painted Primary element: the scene is painted from the palette.
      const bg = await dialog.locator(`.pps${cls} [data-role="primary"]`).first().evaluate((el) => getComputedStyle(el).backgroundColor)
      expect(bg).toBe('rgb(32, 131, 141)')
    })
  }
})

// ---- footer: one 56 px row, and the right "shown at N%" ----

test.describe('the footer is one 56 px row and says the scale', () => {
  const WIDTHS = { 1024: 54, 1280: 74, 1440: 86 }
  for (const scene of [HOTEL, TRADE]) {
    for (const [w, pct] of Object.entries(WIDTHS)) {
      test(`${scene} at ${w}: 56 px, "1280 px wide, shown at ${pct}%"`, async ({ page }) => {
        const dialog = await open(page, { width: Number(w), scene })
        expect(await footerProblems(dialog, pct)).toEqual([])
      })
    }
  }

  test('the footer check can fail: a taller footer and an edited label are both reported', async ({ page }) => {
    const dialog = await open(page, { width: 1280, scene: HOTEL })
    expect(await footerProblems(dialog, 74)).toEqual([])
    const tall = await page.addStyleTag({ content: '.ps-foot { min-height: 90px !important; }' })
    expect((await footerProblems(dialog, 74)).join(' ')).toMatch(/footer is \d+(\.\d+)?px, not 56/)
    await tall.evaluate((el) => el.remove())
    expect((await footerProblems(dialog, 86)).join(' ')).toMatch(/label reads .* shown at 74%/)
    await dialog.locator('.ps-foot [data-scale-label]').evaluate((el) => { el.textContent = '1280 px wide, actual size' })
    expect((await footerProblems(dialog, 74)).join(' ')).toMatch(/label reads/)
  })
})

// ---- Tidemark: 12 px floor and no sideways scroll on its 390 layout ----

test.describe('Tidemark at 390 (touch) and 768 shows its 390 layout, text at least 12 px, no sideways scroll', () => {
  for (const [w, touch] of [[390, true], [768, false]]) {
    test.describe(`${w}`, () => {
      test.use({ viewport: { width: w, height: w === 390 ? 844 : 1024 }, isMobile: touch, hasTouch: touch })
      test(`smallest text is 12 px or more, shown at actual size`, async ({ page }) => {
        watch(page, 'someone previewing the hotel palette')
        const dialog = await open(page, { scene: HOTEL })
        await expect(dialog.locator('.pps.tm.tm--phone')).toBeVisible()
        await expect(dialog.locator('[data-scale-label]').first()).toHaveText(w < 768 ? 'Actual size' : '390 px wide, actual size')
        expect(await smallTextProblems(dialog)).toEqual([])
        expect(await sidewaysProblems(dialog)).toEqual([])
      })
    })
  }

  test.describe('the checks can fail', () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    test('9 px text and a 900 px wide child are reported', async ({ page }) => {
      const dialog = await open(page, { scene: HOTEL })
      expect(await smallTextProblems(dialog)).toEqual([])
      expect(await sidewaysProblems(dialog)).toEqual([])
      const small = await page.addStyleTag({ content: '.pps * { font-size: 9px !important; }' })
      expect((await smallTextProblems(dialog)).join(' ')).toMatch(/is 9\.0px/)
      await small.evaluate((el) => el.remove())
      const wide = await page.addStyleTag({ content: '.pps::after { content: ""; display: block; width: 900px; height: 1px; }' })
      expect((await sidewaysProblems(dialog)).join(' ')).toMatch(/scrolls sideways/)
      await wide.evaluate((el) => el.remove())
    })
  })
})

test.describe('at 1280 the scaled Tidemark text still clears 12 px by size x scale', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test('1440 (86%): every text node is 12 px or more once scaled', async ({ page }) => {
    const dialog = await open(page, { scene: HOTEL })
    expect(await smallTextProblems(dialog)).toEqual([])
  })
})

// ---- Trade: desktop only, cards below 1024 ----

test.describe('Trade is desktop only', () => {
  test('no Device control at 1440, while Hotel site has one', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const dialog = await open(page, { scene: TRADE })
    await expect(dialog.getByRole('group', { name: 'Device' })).toHaveCount(0)
    await pick(page, dialog, HOTEL)
    await expect(dialog.getByRole('group', { name: 'Device' }), 'the control exists on a scene that has devices').toBeVisible()
  })

  for (const [w, touch] of [[768, false], [390, true]]) {
    test.describe(`${w}`, () => {
      test.use({ viewport: { width: w, height: w === 390 ? 844 : 1024 }, isMobile: touch, hasTouch: touch })
      test(`cards instead of the table, text 12 px or more, no sideways scroll`, async ({ page }) => {
        const dialog = await open(page, { scene: TRADE })
        await expect(dialog.getByRole('group', { name: 'Device' })).toHaveCount(0)
        await expect(dialog.locator('.pps.tr.tr--phone')).toBeVisible()
        expect(await tradeLayoutProblems(dialog, true)).toEqual([])
        expect(await smallTextProblems(dialog)).toEqual([])
        expect(await sidewaysProblems(dialog)).toEqual([])
      })
    })
  }

  test('at 1024 and 1280 the table shows, not the cards', async ({ page }) => {
    for (const w of [1024, 1280]) {
      await page.setViewportSize({ width: w, height: 900 })
      const dialog = page.getByRole('dialog', { name: 'Palette preview' })
      if (!(await dialog.count())) await open(page, { scene: TRADE })
      await expect(dialog.locator('.pps.tr')).toBeVisible()
      await expect(dialog.locator('.pps.tr.tr--phone'), `${w}: desktop layout`).toHaveCount(0)
      expect(await tradeLayoutProblems(dialog, false), `${w}`).toEqual([])
    }
  })

  test('the layout check can fail: a table forced on at 390 is reported', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const dialog = await open(page, { scene: TRADE })
    expect(await tradeLayoutProblems(dialog, true)).toEqual([])
    const bad = await page.addStyleTag({ content: '.tr-table { display: table !important; } .tr-cards { display: none !important; }' })
    expect((await tradeLayoutProblems(dialog, true)).join(' ')).toMatch(/no cards below 1024/)
    await bad.evaluate((el) => el.remove())
  })
})

// ---- Tidemark in dark mode: Slow days is not the Deep band ----

test.describe('Tidemark in dark mode keeps Slow days apart from the Deep band', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  for (const [label, colours] of [['teal', TEAL], ['warm', WARM]]) {
    test(`${label} palette: the Slow days background differs from the Deep band`, async ({ page }) => {
      const dialog = await open(page, { scene: HOTEL, colours })
      await dialog.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: /dark/i }).click()
      await expect(dialog.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: /dark/i })).toHaveAttribute('aria-pressed', 'true')
      expect(await bandProblems(dialog)).toEqual([])
    })
  }

  test('the band check can fail: Slow days painted as the Deep band is reported', async ({ page }) => {
    const dialog = await open(page, { scene: HOTEL })
    await dialog.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: /dark/i }).click()
    expect(await bandProblems(dialog)).toEqual([])
    const bad = await page.addStyleTag({ content: '.tm-slow { background: var(--pv-deep) !important; }' })
    expect((await bandProblems(dialog)).join(' ')).toMatch(/both|nearly/)
    await bad.evaluate((el) => el.remove())
  })
})

// ---- legend: copy and ratios match what the scene paints ----

test.describe('the legend matches the painted pairs', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Tidemark: Secondary reads "tint behind Slow days", Deep is the close band, Status is not used', async ({ page }) => {
    const dialog = await open(page, { scene: HOTEL })
    const chips = dialog.locator('.ps-chips .ps-lg, .ps-pop .ps-lg')
    await dialog.locator('button.ps-more').click().catch(() => {})
    const text = (await chips.allTextContents()).join(' | ')
    expect(text).toContain('Secondarytint behind Slow days')
    expect(text).toContain('Deepclose band, footer')
    expect(text).toContain('not used here')
  })

  for (const scene of [HOTEL, TRADE]) {
    for (const [label, colours] of [['teal', TEAL], ['warm', WARM]]) {
      test(`${scene}, ${label}: each chip ratio is one the painted element has, and the flag agrees`, async ({ page }) => {
        const dialog = await open(page, { scene, colours })
        // The footer hides ratios and the popover holds them, so read both lists, shown or not.
        expect(await legendProblems(dialog, scene === HOTEL ? ['primary'] : ['secondary'])).toEqual([])
        const ratios = await dialog.evaluate((root) => [...root.querySelectorAll('.ps-chips .ps-lg em, .ps-pop .ps-lg em')].map((e) => parseFloat(e.textContent.replace(/^\w+\s/, ''))))
        const ok = await dialog.locator('.ps-flag.is-ok').count()
        const low = ratios.filter((r) => r < 4.5)
        expect(ratios.length, 'chips show ratios').toBeGreaterThan(0)
        if (low.length) expect(ok, `flag says ok while chips show ${low}`).toBe(0)
        else expect(ok, 'flag says a failure while every chip passes').toBe(1)
      })
    }
  }

  test('the legend check can fail: a recoloured Primary element and a renamed chip are reported', async ({ page }) => {
    const dialog = await open(page, { scene: HOTEL })
    expect(await legendProblems(dialog, ['primary'])).toEqual([])
    const bad = await page.addStyleTag({ content: '.pps [data-role="primary"] { color: #777 !important; background: #888 !important; }' })
    expect((await legendProblems(dialog, ['primary'])).join(' ')).toMatch(/is not any painted primary background/)
    await bad.evaluate((el) => el.remove())
    expect(await legendProblems(dialog, ['primary'])).toEqual([])
    await dialog.locator('.ps-chips .ps-lg span').first().evaluate((el) => { el.textContent = 'Ghost' })
    expect((await legendProblems(dialog, ['primary'])).join(' ')).toMatch(/paints no ghost element/)
  })
})

// ---- Trade: the Secondary chip shows the Home Stretch fill the scene paints, light and dark ----

/** The Secondary chip's swatch is the same colour as the painted Home Stretch segment and its key dot. */
const goldHourProblems = (dialog) => dialog.evaluate((root) => {
  const out = []
  const chip = [...root.querySelectorAll('.ps-chips .ps-lg, .ps-pop .ps-lg')].find((c) => /^secondary/i.test(c.querySelector('span')?.textContent.trim() || ''))
  const seg = root.querySelector('.pps.tr .tr-s2')
  const dot = [...root.querySelectorAll('.pps.tr .tr-mix div')].find((d) => /^Home Stretch/.test(d.textContent.trim()) && d.querySelector(':scope > i'))?.querySelector(':scope > i')
  if (!chip || !seg) return ['the Secondary chip or the Home Stretch segment is missing']
  const swatch = getComputedStyle(chip.querySelector('s')).backgroundColor
  const painted = getComputedStyle(seg).backgroundColor
  if (swatch !== painted) out.push(`Secondary chip is ${swatch}, the Home Stretch segment is painted ${painted}`)
  if (!dot) out.push('the Home Stretch key dot is missing')
  else { const d = getComputedStyle(dot).backgroundColor; if (d !== painted) out.push(`the key dot is ${d}, not ${painted}`) }
  return out
})

test.describe('the Trade legend shows the painted Home Stretch', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  for (const [label, colours] of [['teal', TEAL], ['warm', WARM]]) {
    for (const mode of ['light', 'dark']) {
      test(`${label}, ${mode}: the Secondary chip is the colour of the Home Stretch segment`, async ({ page }) => {
        const dialog = await open(page, { scene: TRADE, colours })
        if (mode === 'dark') {
          const dark = dialog.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: /dark/i })
          await dark.click()
          await expect(dark).toHaveAttribute('aria-pressed', 'true')
        }
        expect(await goldHourProblems(dialog)).toEqual([])
      })
    }
  }

  test('the Home Stretch check can fail: a segment painted another colour is reported', async ({ page }) => {
    const dialog = await open(page, { scene: TRADE })
    expect(await goldHourProblems(dialog)).toEqual([])
    const bad = await page.addStyleTag({ content: '.pps.tr .tr-s2 { background: rgb(1, 2, 3) !important; }' })
    expect((await goldHourProblems(dialog)).join(' ')).toMatch(/Home Stretch segment is painted rgb\(1, 2, 3\)/)
    await bad.evaluate((el) => el.remove())
  })
})

test.describe('Tidemark with a pale Primary', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test('shows the raw Primary as the chip colour and no lift note, because the scene sets no Primary text', async ({ page }) => {
    const pale = ['#F2D16B', '#2994c7', '#5b89d7', '#8a9fea', '#0f3a4a']
    const dialog = await open(page, { scene: HOTEL, colours: pale })
    await expect(dialog.locator('.ps-note')).not.toContainText(/lifted|as picked/)
    await expect(dialog.getByText(/is lifted to/)).toHaveCount(0)
    expect(await legendProblems(dialog, ['primary'])).toEqual([])
    const swatch = await dialog.locator('.ps-chips .ps-lg', { hasText: /^Primary/ }).locator('s').evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(swatch, 'the chip is the raw Primary, #F2D16B').toBe('rgb(242, 209, 107)')
  })
})
