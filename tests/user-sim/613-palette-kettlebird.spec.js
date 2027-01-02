// The Palette preview's first scene, Kettlebird (tab "Website"): it is the default, the footer is one 56 px row with named
// chips and "+N more", "More below" sits in its own band, the footer and the status agree, and Semantic colour's phone
// Colours sheet is not restyled by Palette's rules.
//
// Each measurement is a function that returns a list of problems, so the same function is run twice: on the real page it
// must return [], and with a CSS fault injected (page.addStyleTag) it must return something. That second test is the
// "seen to fail" proof, and it stays in the suite so a check that stops being able to fail turns red.
//
//   footer rows/chips    `.ps-foot { min-height: 90px }`, `.ps-chips { display: none }`
//   More below           `.tp-more-band { transform: translateY(-120px) }`
//   status vs chips      the chip's ratio text is edited so it says 3.1:1 while the flag says ok
//   Semantic sheet       `.ps-sheet-chips .ps-lg em { margin-left: auto }`, `.ps-sheet-chips .ps-lg { width: 100% }` unscoped
import fs from 'node:fs'
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { clickPaletteAction, previewOpened } from './palette-helpers.js'
import { openPreview } from './semantic-page.js'

const TEAL = ['#20838d', '#2994c7', '#5b89d7', '#8a9fea', '#0f3a4a']
const PALE = ['#f6e58d', '#f9ebb0', '#fbe6a2', '#f3f0c0', '#fdf5d0']
const GREY = ['#777777', '#808080', '#7a7a7a', '#888888', '#666666']

// What the footer must hold at each width, for TEAL: at least `min` named chips, and `where` of them carrying their
// where-text. Widths are not pinned to an exact count because chip text is set in 'Switzer' with 'Switzer Fallback'
// behind it (local Arial or Liberation Sans, then system-ui): Switzer is licensed and gitignored, so a build without it
// measures whatever face the machine has, and the chip that just fits on one machine is pushed into "+N more" on
// another. Windows measured 768 3, 900 6, 1024 2, 1280 6, 1366 3, 1440 4; CI (Linux) measured 3 at 1440. The ruling is
// kept instead: one 56 px row, every chip named, visible + "+N more" is all six roles, and a floor that stops the
// legend collapsing. 1024 stays exact: its popover test needs Accent to be in "+N more".
const ROLES = 6
const CHIPS = {
  768: { min: 2 }, 900: { min: 5 }, 1024: { min: 2, max: 2 }, 1280: { min: 5 }, 1366: { min: 2 }, 1440: { min: 3, where: 3 },
}
const describeWant = (w) => `at least ${w.min} named chips${w.where ? ' with where-text' : ''}${w.max === w.min ? ' (exactly)' : ''}, "+N more" for the rest`

async function open(page, { width, height = 900, colours = TEAL, plan = 'pro' } = {}) {
  if (width) await page.setViewportSize({ width, height })
  await page.addInitScript((cols) => {
    // Palette shows a random palette on load; the seed and the saved palette keep the run stable.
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
  await signIn(page, { plan })
  await go(page, '/create/palette')
  await clickPaletteAction(page, 'Preview')
  const dialog = page.getByRole('dialog', { name: 'Palette preview' })
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.pps.kb')).toBeVisible()
  await previewOpened(page)
  return dialog
}

// ---- measurements: each returns a list of problems ----

/** The footer is one 56 px row, every visible chip sits on that row, there are at least `want.min` of them, and visible + "+N more" is every role. */
const footerProblems = (dialog, want) => dialog.evaluate((root, w) => {
  const out = []
  const foot = root.querySelector('.ps-foot')
  const row = root.querySelector('.ps-lrow')
  const fh = foot.getBoundingClientRect()
  if (Math.abs(fh.height - 56) > 0.5) out.push(`footer is ${fh.height}px, not 56`)
  const chips = [...root.querySelectorAll('.ps-chips .ps-lg')].filter((c) => c.getBoundingClientRect().height > 0)
  if (chips.length < w.min) out.push(`${chips.length} visible chips, fewer than ${w.min}`)
  if (w.max && chips.length > w.max) out.push(`${chips.length} visible chips, more than ${w.max}`)
  if (w.where && chips.filter((c) => c.querySelector('i')?.textContent.trim()).length < w.where) out.push(`fewer than ${w.where} chips show their where-text`)
  const tops = new Set(chips.map((c) => Math.round(c.getBoundingClientRect().top)))
  if (tops.size > 1) out.push(`chips sit on ${tops.size} rows`)
  for (const c of chips) {
    const b = c.getBoundingClientRect()
    if (b.top < fh.top - 0.5 || b.bottom > fh.bottom + 0.5) out.push(`chip "${c.textContent}" sticks out of the footer`)
    if (!c.querySelector('span')?.textContent.trim()) out.push('a chip has no name')
  }
  const more = root.querySelector('button.ps-more')
  const n = more ? Number(/\+(\d+) more/.exec(more.textContent)?.[1]) : 0
  if (chips.length + n !== w.roles) out.push(`${chips.length} shown + ${n} more is not ${w.roles} roles`)
  if (row.getBoundingClientRect().height > 56) out.push('the legend row is taller than the footer')
  return out
}, { ...want, roles: ROLES })

/** "More below" is outside the scene's own box, so it never covers scene content. */
const moreBelowProblems = (page) => page.evaluate(() => {
  const out = []
  const more = document.querySelector('.tp-frame .tp-more')
  const stage = document.querySelector('.tp-frame .tp-stage')
  if (!more) return ['no "More below" button']
  if (!more.closest('.tp-more-band')) out.push('"More below" is not in its own band')
  const a = more.getBoundingClientRect()
  const b = stage.getBoundingClientRect()
  if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push('"More below" overlaps the scene stage')
  return out
})

/** The ratios the chips show (footer and "+N more" popover text, hidden or not). */
const chipRatios = (dialog) => dialog.evaluate((root) => [...root.querySelectorAll('.ps-chips .ps-lg em, .ps-pop .ps-lg em')].map((e) => parseFloat(e.textContent.replace(/^\w+\s/, ''))))

/** The status flag says ok exactly when every chip ratio is at least 4.5. */
async function agreementProblems(dialog) {
  const ratios = await chipRatios(dialog)
  const ok = await dialog.locator('.ps-flag.is-ok').count()
  const low = ratios.filter((r) => r < 4.5)
  const out = []
  if (!ratios.length) out.push('no chip shows a ratio')
  if (low.length && ok) out.push(`flag says ok but chips show ${low.join(', ')}`)
  if (!low.length && !ok) out.push('flag says a failure but every chip is 4.5 or more')
  return out
}

test.describe('Kettlebird is the default scene', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the preview opens on Website (Kettlebird), first in the list, painting the palette', async ({ page }) => {
    watch(page, 'someone opening the palette preview')
    const dialog = await open(page)
    const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
    await expect(tabs.first()).toHaveText(/^Website/)
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
    await expect(dialog.locator('.pps.kb')).toHaveCount(1)
    await expect(dialog.getByRole('tab', { name: /^App screen/ })).toHaveAttribute('aria-selected', 'false')
    // The page is the palette's derived Subtle (about #8a9fea) washed 88% toward white: c x 0.12 + 224.4 = 241, 243, 252 (#f1f3fc).
    const ground = await dialog.locator('.pps.kb').evaluate((el) => getComputedStyle(el).getPropertyValue('--pv-ground').trim().toLowerCase())
    expect(ground).toBe('#f1f3fc')
  })
})

// ---- the cans: photographs repainted in the palette ----

/** Every can is painted, and its flat print is the palette colour: light moves most pixels off it, so a twentieth of the can must be within 14 levels of it. */
const canProblems = (dialog) => dialog.evaluate((root) => {
  const out = []
  const kb = root.querySelector('.pps.kb')
  const cans = [...kb.querySelectorAll('.kb-real')]
  if (cans.length !== 6) out.push(`${cans.length} cans, not 6`)
  const want = { 'kb-can-1': '--pv-can-1', 'kb-can-2': '--pv-can-2', 'kb-can-3': '--pv-can-3', 'kb-t1': '--pv-can-1', 'kb-t2': '--pv-can-2', 'kb-t3': '--pv-can-3' }
  for (const can of cans) {
    const at = Object.keys(want).find((k) => can.parentElement.classList.contains(k))
    if (can.dataset.state !== 'ready') { out.push(`${at} is ${can.dataset.state}`); continue }
    const cv = can.querySelector('canvas')
    const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
    const hex = getComputedStyle(kb).getPropertyValue(want[at]).trim()
    const fill = [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16))
    let solid = 0
    let same = 0
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 250) continue
      solid++
      if (fill.every((v, j) => Math.abs(px[i + j] - v) <= 14)) same++
    }
    if (same / solid < 0.05) out.push(`${at} is not painted ${hex} (${((same / solid) * 100).toFixed(1)}% of it is)`)
  }
  return out
})

test('the caffeine figure is the same everywhere and within the Australian limit', async ({ page }) => {
  // Food Standards Code, Standard 2.6.4: at most 320 mg a litre in a formulated caffeinated beverage.
  const dialog = await open(page)
  // The other drinks in the comparison have their own figures.
  const others = await dialog.locator('.kb-mg li:not([data-ours])').allInnerTexts()
  expect(others).toHaveLength(3)
  let words = await dialog.locator('.pps.kb').innerText()
  for (const row of others) words = words.replace(row, '')
  words = words.replace(/\s+/g, ' ')
  const litres = Number(words.match(/(\d+) mL/)[1]) / 1000
  const can = [...words.matchAll(/(\d+) ?mg/gi)].map((m) => Number(m[1])).filter((mg) => mg !== 80) // 80: the cup of instant
  expect(can.length).toBeGreaterThanOrEqual(4)
  expect(new Set(can).size, `one figure, not ${can}`).toBe(1)
  expect(can[0]).toBeLessThanOrEqual(320 * litres)
})

test.describe('the cans are photographs in the palette\'s colours', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('all six are painted, each in its own colour, and the check can fail', async ({ page }) => {
    watch(page, 'someone looking at their palette on the cans')
    const dialog = await open(page)
    await expect(dialog.locator('.kb-real[data-state="ready"]')).toHaveCount(6)
    expect(await canProblems(dialog)).toEqual([])
    await dialog.locator('.pps.kb').evaluate((el) => el.style.setProperty('--pv-can-1', '#ff0000'))
    expect((await canProblems(dialog)).join(' ')).toMatch(/kb-can-1 is not painted #ff0000/)
  })

  test('if the can pictures do not load, drawn cans in the same colours stand in, at the same size', async ({ page }) => {
    await page.route('**/previews/kettlebird/*.webp', (route) => route.abort())
    const dialog = await open(page)
    await expect(dialog.locator('.kb-real[data-state="flat"]')).toHaveCount(6)
    const can = dialog.locator('.kb-stand.kb-can-1')
    await expect(can.locator('.kb-flat')).toBeVisible()
    await expect(can.locator('.kb-flat')).toHaveText('KETTLEBIRD')
    const paint = await dialog.locator('.pps.kb').evaluate((el) => {
      const probe = document.createElement('i')
      probe.style.color = 'var(--pv-can-1)'
      el.append(probe)
      const want = getComputedStyle(probe).color
      probe.remove()
      return { want, got: getComputedStyle(el.querySelector('.kb-can-1 .kb-flat')).backgroundColor, ratio: el.querySelector('.kb-can-1 .kb-real').offsetHeight }
    })
    expect(paint.got).toBe(paint.want)
    expect(paint.ratio).toBe(321)
  })

  test('one picture that never answers: the whole set is drawn, and the photographs return with the connection', async ({ page }) => {
    let stuck = true
    await page.route(/kettlebird\/wing\.webp/, (route) => (stuck ? undefined : route.continue()))
    const dialog = await open(page)
    await expect(dialog.locator('.kb-real[data-state="flat"]')).toHaveCount(6, { timeout: 12000 })
    await expect(dialog.locator('.kb-stand.kb-can-2 .kb-flat')).toBeVisible()
    stuck = false
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(dialog.locator('.kb-real[data-state="ready"]')).toHaveCount(6)
    expect(await canProblems(dialog)).toEqual([])
  })

  test('while the can pictures are on their way, can shapes in the palette\'s colours stand on the plate', async ({ page }) => {
    let let_go
    const held = new Promise((done) => { let_go = done })
    await page.route('**/previews/kettlebird/*.webp', async (route) => { await held; await route.continue() })
    const dialog = await open(page)
    const shapes = () => dialog.locator('.kb-stand .kb-real').evaluateAll((els) => els.map((el) => {
      const s = getComputedStyle(el, '::before')
      return s.content !== 'none' && s.visibility === 'visible' && s.opacity === '1' && parseFloat(s.height) > 200 ? s.backgroundColor : 'nothing'
    }))
    await expect.poll(async () => new Set((await shapes()).filter((c) => c !== 'nothing')).size, { message: 'three can shapes, each its own colour' }).toBe(3)
    let_go()
    await expect(dialog.locator('.kb-real[data-state="ready"]')).toHaveCount(6)
    await expect.poll(async () => (await dialog.locator('.kb-stand .kb-real').evaluateAll((els) => els.map((el) => getComputedStyle(el, '::before').opacity))).join()).toBe('0,0,0')
    expect(await canProblems(dialog)).toEqual([])
  })

  test('pointing at Preview fetches the can pictures before it is opened', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    const asked = new Set()
    page.on('request', (r) => { const m = r.url().match(/kettlebird\/([\w-]+)\.webp/); if (m) asked.add(m[1]) })
    await page.getByRole('button', { name: 'Preview', exact: true }).first().hover()
    await expect.poll(() => [...asked].sort().join()).toBe('steam,steam-map,sunrise,sunrise-map,wing,wing-map')
    await expect(page.getByRole('dialog', { name: 'Palette preview' })).toHaveCount(0)
  })

  test('no two flavours share a can', async ({ page }) => {
    const dialog = await open(page)
    for (const where of ['.kb-stand', '.kb-tile']) {
      const cans = await dialog.locator(`${where} .kb-real`).evaluateAll((els) => els.map((el) => el.dataset.can))
      expect([...cans].sort(), where).toEqual(['steam', 'sunrise', 'wing'])
    }
  })

  test('with Reduce motion on, the cans are simply there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const dialog = await open(page)
    await expect(dialog.locator('.kb-plate[data-ready="true"]')).toBeVisible()
    expect(await dialog.locator('.kb-stand .kb-real').evaluateAll((els) => els.flatMap((e) => e.getAnimations()).length)).toBe(0)
  })
})

test.describe('the footer is one 56 px row at every width', () => {
  for (const [w, want] of Object.entries(CHIPS)) {
    test(`${w}: ${describeWant(want)}, one row, 56 px tall`, async ({ page }) => {
      const dialog = await open(page, { width: Number(w) })
      expect(await footerProblems(dialog, want)).toEqual([])
    })
  }

  test('the footer check can fail: a taller footer, and a hidden legend, are both reported', async ({ page }) => {
    const dialog = await open(page, { width: 1440 })
    expect(await footerProblems(dialog, CHIPS[1440])).toEqual([])
    const tall = await page.addStyleTag({ content: '.ps-foot { min-height: 90px !important; }' })
    expect((await footerProblems(dialog, CHIPS[1440])).join(' ')).toMatch(/footer is \d+(\.\d+)?px, not 56/)
    await tall.evaluate((el) => el.remove())
    expect(await footerProblems(dialog, CHIPS[1440])).toEqual([])
    const hidden = await page.addStyleTag({ content: '.ps-chips .ps-lg { display: none !important; }' })
    expect((await footerProblems(dialog, CHIPS[1440])).join(' ')).toMatch(/0 visible chips, fewer than 3/)
    await hidden.evaluate((el) => el.remove())
    expect(await footerProblems(dialog, CHIPS[1440])).toEqual([])
    // Short of the floor: every chip after the second hidden.
    const short = await page.addStyleTag({ content: '.ps-chips .ps-lg:nth-child(n+3) { display: none !important; }' })
    expect((await footerProblems(dialog, CHIPS[1440])).join(' ')).toMatch(/2 visible chips, fewer than 3/)
    await short.evaluate((el) => el.remove())
    expect(await footerProblems(dialog, CHIPS[1440])).toEqual([])
  })

  test('footer chips hide their ratios and the "+N more" popover shows them', async ({ page }) => {
    const dialog = await open(page, { width: 1024 })
    const shown = await dialog.evaluate((root) => [...root.querySelectorAll('.ps-chips .ps-lg em')].filter((e) => e.getBoundingClientRect().width > 0).length)
    expect(shown, 'ratios visible on footer chips').toBe(0)
    await dialog.locator('button.ps-more').click()
    const pop = dialog.getByRole('dialog', { name: 'More colours' })
    await expect(pop).toBeVisible()
    // At 1024 the Accent chip is in the popover: its pair is "fill 5.6:1" (the ink on the can, 5.6 on this palette).
    await expect(pop.getByRole('button', { name: /^Accent/ }).locator('em')).toBeVisible()
    await expect(pop.getByRole('button', { name: /^Accent/ }).locator('em')).toHaveText(/^fill \d+\.\d:1$/)
  })
})

test.describe('"More below" never intersects the scene', () => {
  for (const [w, h] of [[1440, 900], [1024, 800], [768, 900]]) {
    test(`${w} x ${h}: the cue is in its own band outside the stage`, async ({ page }) => {
      const dialog = await open(page, { width: w, height: h })
      await expect(dialog.locator('.tp-more-band .tp-more')).toBeVisible()
      expect(await moreBelowProblems(page)).toEqual([])
    })
  }

  test('the More below check can fail: moving the band onto the stage is reported', async ({ page }) => {
    await open(page, { width: 1440 })
    expect(await moreBelowProblems(page)).toEqual([])
    const bad = await page.addStyleTag({ content: '.tp-more-band { transform: translateY(-120px) !important; }' })
    expect((await moreBelowProblems(page)).join(' ')).toMatch(/overlaps the scene stage/)
    await bad.evaluate((el) => el.remove())
  })
})

test.describe('the status and the chips agree', () => {
  test.use({ viewport: { width: 1024, height: 800 } })
  for (const [name, colours] of [['teal', TEAL], ['pale', PALE], ['grey', GREY]]) {
    test(`${name} palette: the flag is ok exactly when every chip ratio is at least 4.5`, async ({ page }) => {
      const dialog = await open(page, { colours })
      expect(await agreementProblems(dialog)).toEqual([])
    })
  }

  test('the agreement check can fail: a chip edited down to 3.1:1 while the flag says ok is reported', async ({ page }) => {
    const dialog = await open(page)
    expect(await agreementProblems(dialog)).toEqual([])
    await dialog.evaluate((root) => { root.querySelector('.ps-chips .ps-lg em').textContent = 'text 3.1:1' })
    expect((await agreementProblems(dialog)).join(' ')).toMatch(/flag says ok but chips show 3\.1/)
  })
})

test.describe('the phone Colours sheet lists all six roles with where-text', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('Primary, Secondary, Accent, Deep, Subtle and Status, each with its where-text', async ({ page }) => {
    const dialog = await open(page)
    await dialog.locator('.ps-dock .ps-quiet').last().click()
    const chips = page.locator('.ps-sheet .ps-lg')
    await expect(chips).toHaveCount(6)
    await expect(chips.nth(0)).toContainText('Extra Time, button')
    await expect(chips.nth(1)).toContainText('Home Stretch')
    await expect(chips.nth(2)).toContainText('Second Wind')
    await expect(chips.nth(3)).toContainText('text, ticker')
    await expect(chips.nth(4)).toContainText('page, plate')
    await expect(chips.nth(5)).toContainText('Status')
    for (let i = 0; i < 6; i++) expect((await chips.nth(i).boundingBox()).height, `row ${i}`).toBeGreaterThanOrEqual(44)
    // Palette's own sheet rules: full-width rows with the ratio pushed right.
    const em = await chips.nth(0).locator('em').evaluate((e) => getComputedStyle(e).marginLeft)
    expect(parseFloat(em), 'Palette pushes the ratio to the right').toBeGreaterThan(20)
  })
})

// ---- Semantic colour's sheet is not restyled by Palette's rules (the rules are scoped to .plb-modal--preview) ----

const semanticSheetProblems = (page) => page.evaluate(() => {
  const out = []
  const chips = [...document.querySelectorAll('.ps-sheet .ps-lg')]
  if (!chips.length) return ['no chips in the sheet']
  if (document.querySelector('.plb-modal--preview')) out.push('the Palette dialog is open, so this is not Semantic on its own')
  for (const c of chips) {
    const em = c.querySelector('em')
    if (em && parseFloat(getComputedStyle(em).marginLeft) > 0) out.push(`"${c.textContent}" ratio has margin-left ${getComputedStyle(em).marginLeft}`)
    if (c.querySelector('i')) out.push(`"${c.textContent}" has a where-text line`)
  }
  // Any loaded rule on the sheet's chips that sets width 100% or margin-left auto must be scoped to the Palette dialog.
  for (const sheet of document.styleSheets) {
    let rules
    try { rules = sheet.cssRules } catch { continue }
    const walk = (list) => {
      for (const r of list) {
        if (r.cssRules && !r.selectorText) { walk(r.cssRules); continue }
        const sel = r.selectorText || ''
        if (!/ps-sheet-chips/.test(sel) || /plb-modal--preview/.test(sel)) continue
        if (r.style.width === '100%' && /ps-lg(?!\w)/.test(sel) && !/ps-lg\s+\w/.test(sel)) {
          out.push(`unscoped rule "${sel}" sets width: 100%`)
        }
        if (r.style.marginLeft === 'auto') out.push(`unscoped rule "${sel}" sets margin-left: auto`)
      }
    }
    walk(rules)
  }
  return out
})

test.describe('Semantic colour\'s phone Colours sheet at 390', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  async function openSemanticSheet(page, afterPalette) {
    await signIn(page, { plan: 'pro' })
    if (afterPalette) {
      // Load Palette's stylesheets first, then move to Semantic without a reload, so a leaking rule would be in the page.
      await go(page, '/create/palette')
      await clickPaletteAction(page, 'Preview')
      await expect(page.getByRole('dialog', { name: 'Palette preview' })).toBeVisible()
      await page.getByRole('button', { name: 'Close preview' }).click()
      await page.evaluate(() => { window.history.pushState({}, '', '/create/semantic-color'); window.dispatchEvent(new PopStateEvent('popstate')) })
    } else await go(page, '/create/semantic-color')
    await openPreview(page)
    await expect(page.locator('.ps--phone').first()).toBeVisible()
    await page.locator('.ps-dock .ps-quiet').last().click()
    await expect(page.locator('.ps-sheet .ps-lg').first()).toBeVisible()
  }

  test('its chips are not pushed right and no unscoped Palette rule reaches them, even with Palette loaded first', async ({ page }) => {
    watch(page, 'a designer moving from Palette to Semantic colour')
    await openSemanticSheet(page, true)
    const loaded = await page.evaluate(() => [...document.styleSheets].some((s) => { try { return [...s.cssRules].some((r) => /plb-modal--preview/.test(r.selectorText || '')) } catch { return false } }))
    expect(loaded, 'Palette\'s preview stylesheet is in the page, so a leak would show').toBe(true)
    expect(await semanticSheetProblems(page)).toEqual([])
  })

  test('the Semantic sheet check can fail: an unscoped margin-left: auto and width: 100% are reported', async ({ page }) => {
    await openSemanticSheet(page, false)
    expect(await semanticSheetProblems(page)).toEqual([])
    const bad = await page.addStyleTag({ content: '.ps-sheet-chips .ps-lg { width: 100%; } .ps-sheet-chips .ps-lg em { margin-left: auto; }' })
    const problems = (await semanticSheetProblems(page)).join(' ')
    expect(problems).toMatch(/unscoped rule/)
    await bad.evaluate((el) => el.remove())
    const bad2 = await page.addStyleTag({ content: '.ps-sheet .ps-lg { display: flex; } .ps-sheet-chips .ps-lg em { margin-left: 30px; }' })
    expect((await semanticSheetProblems(page)).join(' ')).toMatch(/ratio has margin-left 30px|unscoped/)
    await bad2.evaluate((el) => el.remove())
  })
})

test.describe('with text at 200% on a phone the preview keeps its words whole', () => {
  test.use({ isMobile: true, hasTouch: true })

  const problems = (dialog) => dialog.evaluate((root) => {
    const out = []
    const seen = (el) => el.getClientRects().length > 0
    const name = (el) => el.className.toString() || el.tagName
    for (const el of root.querySelectorAll('.ps-head button, .ps-title b, .ps-dock > button, .ps-pick-n, .ps-swatches, .ps-info .ps-flag')) {
      if (!seen(el)) continue
      const r = el.getBoundingClientRect()
      if (r.right > innerWidth + 0.5 || r.left < -0.5) out.push(`${name(el)} runs off the screen`)
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
        if (/hidden|clip/.test(getComputedStyle(el).overflow)) out.push(`${name(el)} is cut`)
      }
    }
    const quiet = root.querySelector('.ps-dock > .ps-quiet')
    const words = document.createRange()
    words.selectNodeContents(quiet)
    const q = quiet.getBoundingClientRect()
    const t = words.getBoundingClientRect()
    if (t.left < q.left - 0.5 || t.right > q.right + 0.5) out.push('Colours runs out of its button')
    const bar = root.querySelector('.kb-bar').getBoundingClientRect()
    const nav = root.querySelector('.kb-nav').getBoundingClientRect()
    for (const el of root.querySelectorAll('.kb-bar *')) if (el.getBoundingClientRect().bottom > nav.top + 0.5) out.push('the site\'s header covers its announcement')
    if (bar.width === 0) out.push('the announcement is missing')
    // The rows that large text makes keep one left edge, and "More" stays level with the scene's name.
    const at = (sel) => root.querySelector(sel).getBoundingClientRect()
    const [close, more] = [...root.querySelectorAll('.ps-head > .ps-x')].map((el) => el.getBoundingClientRect())
    if (Math.abs(close.top - more.top) > 1) out.push('More is on another row than Close')
    if (Math.abs(at('.ps-title b').top + at('.ps-title b').height / 2 - (more.top + more.height / 2)) > 1) out.push('More is not level with the name')
    const swatches = at('.ps-dock .ps-swatches')
    if (q.top >= at('.ps-pick').bottom - 1 && swatches.left - q.left > 24) out.push('Colours floats in the middle of its row')
    const [label, flag] = [at('.ps-info [data-scale-label]'), at('.ps-info .ps-flag')]
    if (label.height > 4 && flag.top >= label.bottom - 1 && flag.left - label.left > 4) out.push('the check does not line up under Actual size')
    return out
  })

  for (const [width, height] of [[390, 664], [320, 600]]) {
    test(`${width}x${height}: nothing is cut, covered or off the screen, and the check can fail`, async ({ page }) => {
      const dialog = await open(page, { width, height })
      const small = await dialog.evaluate((root) => ['.ps-head', '.ps-dock'].map((s) => root.querySelector(s).offsetHeight))
      expect(small[0], 'at normal size the top bar is one 60 px row').toBe(60)
      expect(small[1], 'at normal size the bottom bar is one row').toBeLessThan(76)
      expect(await problems(dialog)).toEqual([])
      await page.evaluate(() => document.documentElement.style.setProperty('text-size-adjust', '200%', 'important'))
      await expect.poll(() => dialog.locator('.ps-title b').evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 30 || el.offsetHeight > 30)).toBe(true)
      expect(await problems(dialog)).toEqual([])
      await page.addStyleTag({ content: '.ps .ps-head-in,.ps .ps-dock{flex-wrap:nowrap!important}' })
      expect((await problems(dialog)).length).toBeGreaterThan(0)
    })
  }
})

// ---- the sample site is a working page: menu, flavours, cart, subscription, fridge finder and questions ----

const inView = (dialog, sel) => dialog.locator(sel).first().evaluate((el) => {
  const [a, b] = [el.getBoundingClientRect(), el.closest('.tp-stage').getBoundingClientRect()]
  return a.top >= b.top - 1 && a.top < b.bottom - 40
})
const navGap = (dialog) => dialog.locator('.kb-nav').evaluate((el) => Math.abs(Math.round(el.getBoundingClientRect().top - el.closest('.tp-stage').getBoundingClientRect().top)))

test.describe('the Kettlebird site works', () => {
  test('at 1440: the header stays put, links go to their section, and the chosen flavour takes the front', async ({ page }) => {
    const dialog = await open(page, { width: 1440 })
    const kb = dialog.locator('.pps.kb')
    const nav = kb.locator('.kb-links')
    for (const [name, part] of [['Why yerba', 'why'], ['Find a fridge', 'fridges'], ['Questions', 'questions'], ['Flavours', 'flavours']]) {
      await nav.getByRole('button', { name, exact: true }).click()
      await expect.poll(() => inView(dialog, `[data-part="${part}"] h2`), name).toBe(true)
      await expect.poll(() => navGap(dialog), `${name}: the header left the top of the stage`).toBeLessThanOrEqual(1)
    }
    await kb.getByRole('button', { name: 'Kettlebird, back to the top' }).click()
    const pick = kb.locator('.kb-picks').getByRole('button', { name: /Second Wind/ })
    await pick.click()
    await expect(pick).toHaveAttribute('aria-pressed', 'true')
    await expect(kb.locator('.kb-stand.kb-can-2')).toHaveAttribute('data-front', 'true')
    await expect(kb.locator('.kb-stand[data-front]')).toHaveCount(1)
  })

  test('at 1440: Why yerba and Caffeine, explained both land with the whole big figure under the header', async ({ page }) => {
    const dialog = await open(page, { width: 1440 })
    const kb = dialog.locator('.pps.kb')
    const room = () => kb.evaluate((el) => Math.round(el.querySelector('.kb-why .kb-big').getBoundingClientRect().top - el.querySelector('.kb-nav').getBoundingClientRect().bottom))
    for (const link of [kb.locator('.kb-links').getByRole('button', { name: 'Why yerba', exact: true }), kb.getByRole('button', { name: 'Caffeine, explained' })]) {
      await link.click()
      // Read once the page has come to rest: on its way it can pass the right place.
      await expect.poll(async () => { const was = await room(); await page.waitForTimeout(300); const now = await room(); return was === now && now >= 0 && now < 120 }, 'the figure is whole, just under the header').toBe(true)
    }
  })

  // The dialog grows a little as it opens. Measured then, the header slid down the page by up to 160px.
  for (const [width, height] of [[390, 664], [844, 390]]) {
    test(`${width} x ${height}: the header stays at the top to the end of the page`, async ({ page }) => {
      const dialog = await open(page, { width, height })
      const stage = dialog.locator('.tp-stage')
      await page.waitForTimeout(600)
      for (const part of [0.5, 1]) {
        await stage.evaluate((el, p) => { el.scrollTop = (el.scrollHeight - el.clientHeight) * p }, part)
        await expect.poll(() => navGap(dialog), `${part * 100}% of the way down`).toBeLessThanOrEqual(1)
      }
      expect(await stage.evaluate((el) => el.scrollTop), 'the page scrolled').toBeGreaterThan(500)
    })
  }

  test('the cart adds up, shipping turns free at two packs, and Escape closes only the cart', async ({ page }) => {
    const dialog = await open(page, { width: 1440 })
    const kb = dialog.locator('.pps.kb')
    const cart = kb.getByRole('button', { name: /^Cart,/ })
    // The count moves when the cart changes, and only then: never as the page opens.
    const moves = () => cart.locator('b').evaluate((e) => getComputedStyle(e).animationName)
    expect(await moves()).toBe('none')
    await cart.click()
    const panel = kb.getByRole('dialog', { name: 'Your cart' })
    await expect(panel).toBeFocused()
    // The sums scroll with the lines; the total sits under them, in its own list.
    const sum = panel.locator('dl')
    await expect(sum).toHaveText(['Subtotal$54Shipping$9', 'Total$63'])
    await panel.getByRole('button', { name: 'One more Extra Time' }).click()
    await expect(sum).toHaveText(['Subtotal$108ShippingFree', 'Total$108'])
    await expect(panel.locator('[aria-live="polite"].kb-say')).toHaveText('Extra Time, 2. Total $108.')
    await panel.getByRole('button', { name: 'Check out' }).click()
    await expect(panel.getByRole('status')).toHaveText(/sample brand/)
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(dialog, 'Escape closed the whole preview').toBeVisible()
    await expect(cart).toBeFocused()
    expect(await moves()).toBe('kb-bump')
    await kb.getByRole('button', { name: 'Start a subscription' }).click()
    await expect(panel.locator('dl')).toHaveText(['Subtotal$156.60ShippingFree', 'Total$156.60'])
    for (const name of ['Extra Time', 'Extra Time', 'Mixed 12']) await panel.getByRole('button', { name: `One fewer ${name}` }).click()
    await expect(panel).toContainText('Nothing in here yet.')
  })

  test('the main button keeps an edge when the palette hides it, and gains none when it does not', async ({ page }) => {
    const edge = (dialog) => dialog.locator('.pps.kb .kb-hero .kb-btn').evaluate((e) => getComputedStyle(e).boxShadow)
    expect(await edge(await open(page, { width: 1440 }))).toBe('none')
    await page.goto('about:blank')
    expect(await edge(await open(page, { width: 1440, colours: ['#111111', '#1C1C1C', '#262626', '#0A0A0A', '#333333'] }))).toContain('inset')
  })

  test('the keyboard is never lost: under the header, in the cart, or when a line goes', async ({ page }) => {
    const dialog = await open(page, { width: 1440 })
    const kb = dialog.locator('.pps.kb')
    await kb.getByText('How much caffeine is in a can?').focus()
    const covered = () => kb.evaluate((root) => {
      const at = document.activeElement
      return at.closest('.kb-page') && !at.closest('.kb-nav') ? root.querySelector('.kb-nav').getBoundingClientRect().bottom - at.getBoundingClientRect().top : 0
    })
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Shift+Tab')
      await expect.poll(covered, `the header covers stop ${i + 1}`).toBeLessThanOrEqual(0)
    }
    await kb.getByRole('button', { name: /^Cart,/ }).click()
    const panel = kb.getByRole('dialog', { name: 'Your cart' })
    await expect(panel).toBeFocused()
    await expect(panel).toHaveAttribute('aria-modal', 'true')
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('Tab')
      expect(await panel.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1} stays in the cart`).toBe(true)
    }
    await panel.getByRole('button', { name: 'One fewer Extra Time' }).press('Enter')
    await expect(panel).toContainText('Nothing in here yet.')
    await expect(panel).toBeFocused()
    await panel.getByRole('button', { name: 'See the flavours' }).press('Enter')
    await expect(panel).toHaveCount(0)
    await expect(kb.locator('[data-part="flavours"] h2')).toBeFocused()
  })

  test('"Shop it" goes to the drink it names, and the subscription says what it costs', async ({ page }) => {
    const dialog = await open(page, { width: 1440 })
    const kb = dialog.locator('.pps.kb')
    await kb.getByRole('button', { name: 'Shop it' }).click()
    await expect(kb.getByRole('heading', { name: 'Second Wind' })).toBeFocused()
    await expect.poll(() => inView(dialog, '.kb-tile[data-part="can-2"] h3')).toBe(true)
    await expect(kb.locator('.kb-sub')).toContainText('$48.60 a box')
    await kb.getByRole('button', { name: 'Start a subscription' }).click()
    await expect(kb.getByRole('dialog', { name: 'Your cart' })).toContainText('Every 2 weeks, 10% off')
  })

  test('the 12-packs are pictures of the real cans, in the shop and in every cart line', async ({ page }) => {
    const dialog = await open(page, { width: 1440 })
    const kb = dialog.locator('.pps.kb')
    const pack = kb.getByRole('img', { name: /^Twelve cans in an open cardboard tray/ })
    await pack.scrollIntoViewIfNeeded()
    await expect(pack).toHaveAttribute('data-state', 'ready')
    await kb.getByRole('button', { name: 'Start a subscription' }).click()
    const small = kb.locator('.kb-lines li canvas')
    await expect(small).toHaveCount(2)
    for (const one of await small.all()) await expect(one).toHaveAttribute('data-state', 'ready')
    // The cans are there, not only the tray: the middle of the front row is painted.
    expect(await small.first().evaluate((cv) => cv.getContext('2d').getImageData(cv.width * 0.5, cv.height * 0.4, 1, 1).data[3])).toBeGreaterThan(240)
  })

  test('all twelve cans can be counted, and the back six still read as one tray with the front six', async () => {
    const pack = fs.readFileSync('src/components/tool-previews/palette/kettlebird/CanPack.jsx', 'utf8')
    const [back, front] = [...pack.matchAll(/foot: ([\d.]+), height: ([\d.]+)/g)].map((m) => ({ top: m[1] - m[2], height: Number(m[2]) }))
    const shows = (front.top - back.top) / back.height
    expect(shows, 'too little of a back can shows to count it').toBeGreaterThan(0.24)
    expect(shows, 'so much shows that the back row looks like a second layer').toBeLessThan(0.32)
  })

  test('the tray hides no part of the name on any can', async ({ page }) => {
    await open(page, { width: 1440 })
    const rows = [...fs.readFileSync('src/components/tool-previews/palette/kettlebird/CanPack.jsx', 'utf8').matchAll(/foot: ([\d.]+), height: ([\d.]+)/g)]
    const [foot, height] = rows.at(-1).slice(1).map(Number)
    const clear = await page.evaluate(async ({ foot, height }) => {
      const read = async (name) => {
        const img = new Image()
        img.src = `/previews/kettlebird/${name}.webp`
        await img.decode()
        const cv = new OffscreenCanvas(img.width, img.height)
        cv.getContext('2d').drawImage(img, 0, 0)
        return { w: img.width, h: img.height, px: cv.getContext('2d').getImageData(0, 0, img.width, img.height).data }
      }
      const wall = await read('tray-front')
      let top = 0
      while (wall.px[(top * wall.w + wall.w / 2) * 4 + 3] < 200) top++
      const gaps = []
      for (const can of ['wing', 'steam', 'sunrise']) {
        // The map's middle third is white where the name is.
        const map = await read(`${can}-map`)
        let low = 0
        for (let y = 0; y < map.h; y++) for (let x = Math.ceil(map.w / 3); x < (map.w * 2) / 3; x++) if (map.px[(y * map.w + x) * 4] > 128) low = y
        gaps.push(Math.round(top - (foot - height * 0.994 + (low / map.h) * height)))
      }
      return gaps
    }, { foot, height })
    for (const gap of clear) expect(gap).toBeGreaterThan(8)
  })

  for (const [width, height] of [[1440, 900], [390, 664], [390, 600], [320, 568]]) {
    test(`${width} x ${height}: the night photograph loads, its light comes on, and no lamp sits behind the words`, async ({ page }) => {
      const dialog = await open(page, { width, height })
      const night = dialog.locator('.kb-night')
      await expect(night).not.toHaveAttribute('data-lit')
      await night.evaluate((el) => { const box = el.closest('.tp-stage'); box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 60 })
      await expect(night).toHaveAttribute('data-lit', 'true')
      const photo = night.getByRole('img', { name: /football pitch at night/ })
      await expect.poll(() => photo.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true)
      await expect.poll(() => photo.evaluate((el) => getComputedStyle(el).filter)).toBe('none')
      // The lamps span 49 to 54% of the photograph's width.
      const [words, lamps] = await night.evaluate((el) => {
        const img = el.querySelector('img'), range = document.createRange()
        range.selectNodeContents(el.querySelector('h2'))
        const wide = Math.max(img.offsetWidth, (img.offsetHeight * 2160) / 1125)
        const at = parseFloat(getComputedStyle(img).objectPosition) / 100
        const scale = img.getBoundingClientRect().width / img.offsetWidth
        return [Math.max(...[...range.getClientRects()].map((r) => r.right)) - img.getBoundingClientRect().left, ((img.offsetWidth - wide) * at + wide * 0.49) * scale]
      })
      expect(words).toBeLessThan(lamps)
    })
  }

  for (const [width, height] of [[320, 568], [390, 600], [390, 664], [844, 390], [740, 360], [568, 320]]) {
    test(`${width} x ${height}: the night photograph is never taller than the screen under the header`, async ({ page }) => {
      const dialog = await open(page, { width, height })
      const [night, room, words] = await dialog.locator('.kb-night').evaluate((el) => {
        const box = el.closest('.tp-stage'), r = el.getBoundingClientRect(), h = el.querySelector('h2').getBoundingClientRect()
        return [r.height, box.clientHeight - el.closest('.pps').querySelector('.kb-nav').getBoundingClientRect().height, h.bottom <= r.bottom]
      })
      expect(night).toBeLessThanOrEqual(room + 1)
      expect(words, 'its words are whole').toBe(true)
    })
  }

  for (const [width, height] of [[844, 390], [740, 360], [568, 320]]) {
    test(`${width} x ${height}, a phone on its side: whole players, and a cart that shows whole lines, the offer and the sums`, async ({ page }) => {
      const dialog = await open(page, { width, height })
      const kb = dialog.locator('.pps.kb')
      // The six players' boots end 96% of the way down the photograph and their heads start 78% of the way down.
      const photo = await kb.locator('.kb-night').evaluate((el) => {
        const band = el.getBoundingClientRect(), img = el.querySelector('img').getBoundingClientRect()
        return { boots: band.bottom - (img.top + img.height * 0.96), heads: img.top + img.height * 0.78 - band.top }
      })
      expect(photo.boots, 'the players are cut at the legs').toBeGreaterThan(0)
      expect(photo.heads, 'the players are cut at the head').toBeGreaterThan(0)
      const [page390, more] = await dialog.evaluate((el) => ['.pps.kb', '.tp-more'].map((s) => { const r = el.querySelector(s).getBoundingClientRect(); return { left: r.left, right: r.right } }))
      expect(more.left, '"More below" is on the page').toBeGreaterThanOrEqual(page390.right)

      const whole = async (packs) => {
        const at = await kb.locator('.kb-panel').evaluate((el) => {
          const box = (s) => { const r = el.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right } }
          const words = document.createRange()
          words.selectNodeContents(el.querySelector('.kb-free'))
          const w = words.getBoundingClientRect()
          return { end: el.getBoundingClientRect().bottom, list: box('.kb-list'), pay: box('.kb-pay'), title: box('.kb-phead h2'), close: box('.kb-close'), offer: { top: w.top, bottom: w.bottom, left: w.left, right: w.right }, lines: [...el.querySelectorAll('.kb-lines li')].map((li) => li.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom })) }
        })
        expect(at.lines).toHaveLength(packs)
        const cut = at.lines.filter((l) => l.top < at.list.bottom - 1 && l.bottom > at.list.bottom + 1)
        expect(cut, 'a line of the cart is cut').toEqual([])
        expect(at.lines[0].bottom).toBeLessThanOrEqual(at.list.bottom + 1)
        expect(at.list.bottom).toBeLessThanOrEqual(at.pay.top + 1)
        expect(at.pay.bottom).toBeLessThanOrEqual(at.end + 1)
        expect(at.offer.left).toBeGreaterThan(at.title.right)
        expect(at.offer.right).toBeLessThanOrEqual(at.close.left)
        expect(at.offer.bottom).toBeLessThanOrEqual(at.list.top)
      }
      await kb.getByRole('button', { name: /^Cart,/ }).click()
      await expect(kb.getByRole('dialog', { name: 'Your cart' })).toBeVisible()
      await whole(1)
      await page.keyboard.press('Escape')
      for (const name of ['Home Stretch', 'Second Wind']) await kb.getByRole('button', { name: `Add 12 ${name} to cart` }).first().click()
      await kb.getByRole('button', { name: 'Start a subscription' }).click()
      await expect(kb.locator('.kb-lines li')).toHaveCount(4)
      await page.waitForTimeout(500)
      await whole(4)
      await kb.getByRole('button', { name: 'Check out' }).click()
      await expect(kb.locator('.kb-end')).toBeInViewport({ ratio: 1 })
      await whole(4)
    })
  }

  for (const [width, height] of [[844, 390], [667, 375], [568, 320]]) {
    test(`${width} x ${height}, a phone on its side: every part of the page fits the space under the header`, async ({ page }) => {
      const dialog = await open(page, { width, height })
      const kb = dialog.locator('.pps.kb')
      await expect(kb.locator('.kb-plate[data-ready="true"]')).toBeVisible()
      await kb.locator('.kb-plate').evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))   // the cans have landed
      const within = (sel) => kb.evaluate((el, s) => {
        const stage = el.closest('.tp-stage').getBoundingClientRect(), nav = el.querySelector('.kb-nav').getBoundingClientRect()
        return [...el.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).map((r) => ({ top: Math.round(r.top - nav.bottom), bottom: Math.round(stage.bottom - r.bottom), height: r.height, room: stage.bottom - nav.bottom }))
      }, sel)
      // The first screen, before any scroll: the headline, the shop button and all three cans.
      const first = await within('.kb-hero h1, .kb-hero > .kb-btn, .kb-plate .kb-real')
      expect(first).toHaveLength(5)
      for (const at of first) {
        expect(at.top, 'cut by the header').toBeGreaterThanOrEqual(-1)
        expect(at.bottom, 'cut by the foot of the screen').toBeGreaterThanOrEqual(-1)
      }
      // Further down, nothing that is one picture is taller than the screen, and every flavour's can is whole on its card.
      for (const at of await within('.kb-tile, .kb-night, .kb-sub .kb-pack')) expect(at.height).toBeLessThanOrEqual(at.room + 1)
      const cut = await kb.locator('.kb-tile').evaluateAll((tiles) => tiles.filter((t) => {
        const card = t.getBoundingClientRect(), can = t.querySelector('.kb-real').getBoundingClientRect(), buy = t.querySelector('.kb-buy button').getBoundingClientRect()
        return can.top < card.top - 1 || can.bottom > card.bottom + 1 || buy.bottom > card.bottom || buy.right > can.left
      }).map((t) => t.textContent))
      expect(cut).toEqual([])
      await kb.getByRole('button', { name: 'Menu' }).click()
      const links = kb.getByRole('navigation', { name: 'Kettlebird menu' }).getByRole('button')
      await expect(links).toHaveCount(5)
      for (const link of await links.all()) await expect(link).toBeInViewport({ ratio: 1 })
    })
  }

  // The lines of a long cart share the height there is: whole lines, 44px or more each, with no gap left above the sums.
  for (const [width, height] of [[568, 320], [640, 360], [667, 331], [667, 375], [732, 412], [844, 340], [844, 390], [932, 430]]) {
    test(`${width} x ${height}, a phone on its side: a full cart fills its space and its arrow clears the sums`, async ({ page }) => {
      const dialog = await open(page, { width, height })
      const kb = dialog.locator('.pps.kb')
      for (const name of ['Home Stretch', 'Second Wind']) await kb.getByRole('button', { name: `Add 12 ${name} to cart` }).first().click()
      await kb.getByRole('button', { name: 'Start a subscription' }).click()
      await expect(kb.locator('.kb-lines li')).toHaveCount(4)
      for (const more of await kb.locator('.kb-qty button[aria-label^="One more"]').all()) await more.evaluate((el) => { for (let i = 0; i < 8; i++) el.click() })
      await expect(kb.locator('.kb-qty span').last()).toHaveText('9')
      await page.waitForTimeout(500)
      const at = await kb.locator('.kb-panel').evaluate((el) => {
        const list = el.querySelector('.kb-list').getBoundingClientRect(), arrow = el.querySelector('.kb-turn svg').getBoundingClientRect()
        const words = [...el.querySelectorAll('.kb-made :is(dt,dd)')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() })
        const seen = [...el.querySelectorAll('.kb-lines li')].map((e) => e.getBoundingClientRect()).filter((r) => r.top < list.bottom - 1)
        return { heights: seen.map((r) => r.height), cut: seen.filter((r) => r.bottom > list.bottom + 1).length, gap: Math.min(...words.map((r) => r.top)) - Math.min(list.bottom, seen.at(-1).bottom),
          clear: Math.min(...words.map((r) => Math.max(r.left - arrow.right, arrow.left - r.right))) }
      })
      expect(at.cut, 'a line of the cart is cut').toBe(0)
      expect(Math.min(...at.heights), 'a line is too short to tap').toBeGreaterThanOrEqual(43.5)
      expect(Math.max(...at.heights), 'one line has the space of two').toBeLessThan(88)
      expect(at.gap, 'an empty gap above the sums').toBeLessThanOrEqual(10)
      expect(at.clear, 'the arrow touches the sums').toBeGreaterThanOrEqual(4)
    })
  }

  test('844 x 390: the arrow in a long cart goes on to the last line and back to the first', async ({ page }) => {
    const dialog = await open(page, { width: 844, height: 390 })
    const kb = dialog.locator('.pps.kb')
    await kb.getByRole('button', { name: /^Cart,/ }).click()
    await expect(kb.getByRole('dialog', { name: 'Your cart' })).toBeVisible()
    await expect(kb.locator('.kb-turn'), 'one line needs no arrow').toHaveCount(0)
    await page.keyboard.press('Escape')
    for (const name of ['Home Stretch', 'Second Wind']) await kb.getByRole('button', { name: `Add 12 ${name} to cart` }).first().click()
    await kb.getByRole('button', { name: 'Start a subscription' }).click()
    const last = kb.locator('.kb-lines li').last()
    await expect(last).toContainText('Mixed 12')
    await expect(last).not.toBeInViewport()
    await kb.getByRole('button', { name: 'More in your cart' }).click()
    await expect(last).toBeInViewport({ ratio: 0.95 })
    await kb.getByRole('button', { name: 'Back to the top of your cart' }).click()
    await expect(kb.locator('.kb-lines li').first()).toBeInViewport({ ratio: 0.95 })
  })

  test('a question answers the mouse, and headings keep their spaces', async ({ page }) => {
    const dialog = await open(page, { width: 1440 })
    const kb = dialog.locator('.pps.kb')
    const question = kb.locator('.kb-faq summary').first()
    const line = () => question.evaluate((el) => getComputedStyle(el).textDecorationColor)
    await question.scrollIntoViewIfNeeded()
    const before = await line()
    await question.hover()
    await expect.poll(line).not.toBe(before)
    expect(await kb.locator('h2, h3').evaluateAll((all) => all.filter((h) => h.querySelector('br') && !/\s/.test(h.textContent)).map((h) => h.textContent))).toEqual([])
  })

  test('320 x 568: with four lines in the cart no strip of the page shows under the panel', async ({ page }) => {
    const dialog = await open(page, { width: 320, height: 568 })
    const kb = dialog.locator('.pps.kb')
    for (const name of ['Home Stretch', 'Second Wind']) await kb.getByRole('button', { name: `Add 12 ${name} to cart` }).first().click()
    await kb.getByRole('button', { name: 'Start a subscription' }).click()
    await expect(kb.locator('.kb-lines li')).toHaveCount(4)
    await expect.poll(() => kb.evaluate((el) => el.closest('.tp-stage').getBoundingClientRect().bottom - el.querySelector('.kb-over').getBoundingClientRect().bottom)).toBeLessThanOrEqual(0)
  })

  test('the 12-pack still stands there when its pictures do not load', async ({ page }) => {
    await page.route('**/previews/kettlebird/tray-*.webp', (r) => r.abort())
    const dialog = await open(page, { width: 1440 })
    const pack = dialog.getByRole('img', { name: /^Twelve cans in an open cardboard tray/ })
    await pack.scrollIntoViewIfNeeded()
    await expect(pack).toHaveAttribute('data-state', 'flat')
  })

  test('the caffeine comparison draws each amount to scale', async ({ page }) => {
    const dialog = await open(page, { width: 1440 })
    const rows = await dialog.locator('.kb-mg li').evaluateAll((all) => all.map((li) => {
      const bar = li.querySelector('u').getBoundingClientRect(), full = li.querySelector('i').getBoundingClientRect(), mg = li.querySelector('b').getBoundingClientRect()
      return { mg: parseInt(li.querySelector('b').textContent, 10), drawn: Math.round((bar.width / full.width) * 100), high: bar.height > 4, right: Math.abs(mg.right - full.right) < 1 }
    }))
    expect(rows.map((r) => r.mg)).toEqual([100, 80, 80, 36])
    for (const r of rows) expect(r).toEqual({ mg: r.mg, drawn: r.mg, high: true, right: true })
  })

  test('the fridge finder and the questions answer', async ({ page }) => {
    const dialog = await open(page, { width: 1440 })
    const kb = dialog.locator('.pps.kb')
    const list = kb.locator('.kb-fridges li')
    const before = await list.allTextContents()
    await kb.getByRole('button', { name: 'Footscray' }).click()
    await expect(list).toHaveCount(3)
    expect(await list.allTextContents()).not.toEqual(before)
    await kb.getByText('What does shipping cost?').click()
    await expect(kb.getByText('Two or more ship free', { exact: false })).toBeVisible()
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })
    for (const [width, height] of [[390, 664], [390, 600], [320, 600]]) {
      test(`${width} x ${height}: the first screen has the headline, a whole can and the shop button, and controls are 44px`, async ({ page }) => {
        const dialog = await open(page, { width, height })
        const seen = await dialog.locator('.pps.kb').evaluate((root) => {
          const fold = root.closest('.tp-stage').getBoundingClientRect().bottom
          const at = (q) => root.querySelector(q).getBoundingClientRect()
          const can = at('.kb-stand[data-front] .kb-real')
          return { headline: at('h1').bottom <= fold, can: can.bottom <= fold && can.height > 90, plate: at('.kb-plate').width / at('.kb-hero').width, shop: at('.kb-hero .kb-btn').bottom <= fold, small: [...root.querySelectorAll('button,summary')].map((el) => [el.textContent || el.ariaLabel, el.getBoundingClientRect().height]).filter(([, h]) => h && h < 43.5) }
        })
        expect(seen.headline, 'the headline is above the fold').toBe(true)
        expect(seen.can, 'the front can is whole').toBe(true)
        expect(seen.plate, 'the plate runs edge to edge').toBeGreaterThan(0.99)
        expect(seen.shop, 'the shop button is above the fold').toBe(true)
        expect(seen.small).toEqual([])
        await dialog.getByRole('button', { name: /^Cart,/ }).click()
        const cart = await dialog.locator('.kb-panel button').evaluateAll((all) => all.map((el) => [el.ariaLabel || el.textContent, el.getBoundingClientRect()]).filter(([, r]) => r.height && (r.height < 43.5 || r.width < 43.5)).map(([name]) => name))
        expect(cart, 'cart controls under 44px either way').toEqual([])
      })
    }

    for (const [width, height] of [[390, 600], [390, 664], [320, 600], [844, 390]]) {
      test(`${width} x ${height}: the total and Check out stay on screen with one, three and six packs, and the reply shows whole`, async ({ page }) => {
        const dialog = await open(page, { width, height })
        const kb = dialog.locator('.pps.kb')
        const hidden = () => kb.evaluate((root) => {
          const stage = root.closest('.tp-stage').getBoundingClientRect()
          const panel = root.querySelector('.kb-panel')
          const parts = [['shipping', [...panel.querySelectorAll('dt')].find((el) => el.textContent === 'Shipping')], ['total', [...panel.querySelectorAll('dt')].find((el) => el.textContent === 'Total')], ['check out', [...panel.querySelectorAll('button')].find((el) => el.textContent === 'Check out')], ['reply', panel.querySelector('.kb-end')]]
          const cut = parts.filter(([, el]) => { const r = el.getBoundingClientRect(); return r.height && (r.bottom > stage.bottom + 0.5 || r.top < stage.top) }).map(([name]) => name)
          const line = panel.querySelector('.kb-lines li').getBoundingClientRect(), foot = parts[0][1].getBoundingClientRect()
          if (foot.bottom > parts[1][1].getBoundingClientRect().top + 0.5) cut.push('shipping under the total')
          if (line.bottom > foot.top) cut.push('no whole line above the sums')
          if (stage.bottom - panel.getBoundingClientRect().bottom > 2) cut.push(`a strip under the cart: ${Math.round(stage.bottom - panel.getBoundingClientRect().bottom)}`)
          const under = root.closest('.tp-frame').querySelector('.tp-more-band')
          if (under?.getBoundingClientRect().height) cut.push('an empty strip under the cart')
          return cut
        })
        await kb.getByRole('button', { name: /^Cart,/ }).click()
        const panel = kb.getByRole('dialog', { name: 'Your cart' })
        await expect(panel).toBeFocused()
        await expect.poll(hidden, 'one pack').toEqual([])
        for (let i = 0; i < 2; i++) await panel.getByRole('button', { name: 'One more Extra Time' }).click()
        await expect.poll(hidden, 'three packs').toEqual([])
        await panel.getByRole('button', { name: 'Close' }).click()
        for (const add of await kb.locator('.kb-tile .kb-buy button').all()) await add.click()
        await kb.getByRole('button', { name: 'Start a subscription' }).click()
        await expect(panel.locator('.kb-lines li')).toHaveCount(4)
        await expect.poll(hidden, 'every line').toEqual([])
        await panel.getByRole('button', { name: 'Check out' }).click()
        await expect(panel.getByRole('status').filter({ hasText: 'the shop stops here' })).toBeVisible()
        await expect.poll(hidden, 'after Check out').toEqual([])
        // Only the lines scroll. With a pixel to spare the whole cart moved up by it.
        if (height > 315) expect(await panel.evaluate((el) => el.scrollHeight - el.clientHeight), 'the cart itself can scroll').toBe(0)
        // The rest is reached by scrolling the lines, and the foot does not move.
        await panel.locator('.kb-lines li').last().scrollIntoViewIfNeeded()
        await expect.poll(hidden, 'scrolled').toEqual([])
      })
    }

    test('390 x 600: the hero cans are big enough to read', async ({ page }) => {
      const dialog = await open(page, { width: 390, height: 600 })
      await expect.poll(() => dialog.locator('.kb-stand[data-front] .kb-real').evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThan(135)
    })

    test('while the cart is open, More below is gone and the page behind stays put', async ({ page }) => {
      const dialog = await open(page, { width: 320, height: 600 })
      const more = dialog.getByRole('button', { name: 'Scroll the preview down' })
      await expect(more).toBeVisible()
      await dialog.getByRole('button', { name: /^Cart,/ }).click()
      await expect(more).toBeHidden()
      await dialog.locator('.kb-close').click()
      await expect(more).toBeVisible()
    })

    for (const width of [430, 600]) {
      test(`a ${width} wide phone leaves no lopsided strip beside the site`, async ({ page }) => {
        const dialog = await open(page, { width, height: 932 })
        const room = await dialog.locator('.pps.kb').evaluate((el) => { const a = el.getBoundingClientRect(), b = el.closest('.tp-stage').getBoundingClientRect(); return [a.left - b.left, b.right - a.right] })
        expect(Math.abs(room[0] - room[1])).toBeLessThan(2)
        if (width <= 480) expect(room[0]).toBeLessThan(1)
        const cans = await dialog.locator('.pps.kb').evaluate((el) => { const a = el.querySelector('.kb-stand[data-front] .kb-real').getBoundingClientRect(), b = el.getBoundingClientRect(); return (a.left + a.right - b.left - b.right) / 2 })
        expect(Math.abs(cans), 'the front can stands in the middle').toBeLessThan(2)
      })
    }

    test('the menu fills the page you can see and its links work; every control is 44px tall', async ({ page }) => {
      const dialog = await open(page)
      const kb = dialog.locator('.pps.kb')
      const small = await kb.evaluate((root) => [...root.querySelectorAll('button,summary')].map((el) => [el.textContent || el.ariaLabel, el.getBoundingClientRect().height]).filter(([, h]) => h && h < 43.5))
      expect(small).toEqual([])
      await kb.getByRole('button', { name: 'Menu', exact: true }).click()
      const panel = kb.getByRole('dialog', { name: 'Menu' })
      const fits = () => panel.evaluate((el) => { const [a, b] = [el.getBoundingClientRect(), el.closest('.tp-stage').getBoundingClientRect()]; return Math.abs(a.top - b.top) <= 1 && Math.abs(a.bottom - b.bottom) <= 2 })
      await expect.poll(fits).toBe(true)
      await panel.getByRole('button', { name: 'Find a fridge' }).click()
      await expect(panel).toHaveCount(0)
      await expect.poll(() => inView(dialog, '[data-part="fridges"] h2')).toBe(true)
      await expect(kb.locator('[data-part="fridges"] h2'), 'the menu link takes the focus to its section').toBeFocused()
      await expect.poll(() => navGap(dialog)).toBeLessThanOrEqual(1)
    })
  })
})
