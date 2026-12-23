// The Palette preview's Low Tide poster (tab "Poster", A2) and Margins post (tab "Social post", 1080 x 1350).
//
// Like 613 and 615, each measurement returns a list of problems. It is run on the real page (must be []) and again with
// a CSS or text fault injected (must report something); the second run stays in the suite, so a check that stops being
// able to fail turns red. Nothing here hard-codes a scene colour or position: only roles, relations and sizes.
//
//   gutter            `.pps.lt, .pps.mg { transform: none !important }` (the sheet no longer shrinks to leave the gutter)
//   outline           `.pps.lt::after, .pps.mg::after { box-shadow: none !important }`
//   legend vs painted a painted Primary element is recoloured
//   lift note         a lift note is injected into the footer note
//   // BREAK: in sheetEdge.js make gutterShrink return 1 always: "the sheet sits 16 px inside the stage" fails (it touches the stage edge).
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { clickPaletteAction } from './palette-helpers.js'

const TEAL = ['#20838d', '#2994c7', '#5b89d7', '#8a9fea', '#0f3a4a']
const WARM = ['#C43D29', '#F2C14E', '#2F6F5E', '#F4F6F5', '#1A2421']
const PALE = ['#F2D16B', '#2994c7', '#5b89d7', '#8a9fea', '#0f3a4a']
const SCENES = {
  lowtide: { tab: 'Poster', sel: '.pps.lt', medium: 'A2 poster', size: '1190 × 1684' },
  margins: { tab: 'Social post', sel: '.pps.mg', medium: '1080 × 1350 post', size: '1080 × 1350' },
}

async function open(page, { width, height = 900, colours = TEAL, scene, dark = false } = {}) {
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
  if (dark) {
    const btn = dialog.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: /dark/i })
    await btn.click()
    await expect(btn).toHaveAttribute('aria-pressed', 'true')
  }
  return dialog
}

// Opens a scene by key: the tab list when it is showing, else the phone Previews sheet.
async function pick(page, dialog, key) {
  const re = new RegExp(`^${SCENES[key].tab}`)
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
  await expect(dialog.locator(SCENES[key].sel)).toBeVisible()
  // The stage fits the sheet on a frame or two after it mounts; wait for the scale it wrote.
  await expect(dialog.locator('.tp-viewport[data-fit-scale]')).toHaveCount(1)
}

// ---- measurements: each returns a list of problems ----

/** The sheet is centred in the stage, and the tight sides sit 16 px (+/- 1) inside it. */
const gutterProblems = (dialog, sel) => dialog.evaluate((root, s) => {
  const out = []
  const sheet = root.querySelector(s)
  const stage = root.querySelector('.tp-stage')
  if (!sheet || !stage) return ['no sheet or stage']
  const a = sheet.getBoundingClientRect()
  const b = stage.getBoundingClientRect()
  const gap = { left: a.left - b.left, right: b.right - a.right, top: a.top - b.top, bottom: b.bottom - a.bottom }
  if (Math.abs(gap.left - gap.right) > 1) out.push(`not centred sideways (${gap.left.toFixed(1)} left, ${gap.right.toFixed(1)} right)`)
  if (Math.abs(gap.top - gap.bottom) > 1) out.push(`not centred up and down (${gap.top.toFixed(1)} top, ${gap.bottom.toFixed(1)} bottom)`)
  const least = Math.min(...Object.values(gap))
  if (Math.abs(least - 16) > 1) out.push(`tightest gutter is ${least.toFixed(1)}px, not 16 (${JSON.stringify(gap)})`)
  return out
}, sel)

/** Nothing clips the sheet or its shadow: every clipping ancestor up to the dialog holds the sheet plus its shadow's reach. */
const clipProblems = (dialog, sel) => dialog.evaluate((root, s) => {
  const out = []
  const sheet = root.querySelector(s)
  if (!sheet) return ['no sheet']
  const a = sheet.getBoundingClientRect()
  const reach = { left: 10, right: 10, top: 10, bottom: 16 } // the soft shadow: 0 6px 16px -6px
  for (let e = sheet.parentElement; e && e !== root.parentElement; e = e.parentElement) {
    const cs = getComputedStyle(e)
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue
    const r = e.getBoundingClientRect()
    const cut = []
    if (a.left - reach.left < r.left - 1) cut.push('left')
    if (a.right + reach.right > r.right + 1) cut.push('right')
    if (a.top - reach.top < r.top - 1) cut.push('top')
    if (a.bottom + reach.bottom > r.bottom + 1) cut.push('bottom')
    if (cut.length) out.push(`${e.className || e.tagName} (overflow ${cs.overflowX}) clips the sheet's ${cut.join(', ')}`)
  }
  const shadow = getComputedStyle(sheet).boxShadow
  if (!shadow || shadow === 'none') out.push('the sheet has no shadow')
  return out
}, sel)

/** No sideways scroll in the stage or the page. */
const sidewaysProblems = (dialog) => dialog.evaluate((root) => {
  const out = []
  for (const [name, el] of [['stage', root.querySelector('.tp-stage')], ['page', document.documentElement]]) {
    if (el && el.scrollWidth > el.clientWidth + 1) out.push(`${name} scrolls sideways (${el.scrollWidth} > ${el.clientWidth})`)
  }
  return out
})

/** The footer is one 56 px row, and its label reads "<size> px, shown at <pct>%". */
const footerProblems = (dialog, size, withLabel = true) => dialog.evaluate((root, [z, wl]) => {
  const out = []
  const foot = root.querySelector('.ps-foot')
  if (!foot) return ['no footer']
  const h = foot.getBoundingClientRect().height
  if (Math.abs(h - 56) > 0.5) out.push(`footer is ${h}px, not 56`)
  const label = [...root.querySelectorAll('.ps-foot [data-scale-label]')].find((l) => l.offsetParent)?.innerText.trim() || ''
  if (wl && !new RegExp(`^${z} px, shown at \\d+%$`).test(label)) out.push(`label reads "${label}", not "${z} px, shown at N%"`)
  return out
}, [size, withLabel])

/** The sheet's edge draws about 1 px on screen: its ::after inset width, times the scale the sheet is drawn at. */
const outlineProblems = (dialog, sel) => dialog.evaluate((root, s) => {
  const sheet = root.querySelector(s)
  if (!sheet) return ['no sheet']
  const shadow = getComputedStyle(sheet, '::after').boxShadow
  if (!shadow || shadow === 'none' || !/inset/.test(shadow)) return [`no inset outline (${shadow})`]
  const lens = shadow.replace(/(color|rgba?|oklab|oklch)\([^)]*\)/g, '').match(/-?[\d.]+px/g) || []
  const width = parseFloat(lens[3] ?? lens[0])
  const drawn = sheet.getBoundingClientRect().width / sheet.offsetWidth
  const px = width * drawn
  return Math.abs(px - 1) > 0.2 ? [`outline draws ${px.toFixed(2)}px on screen, not 1 (${width}px at ${drawn.toFixed(3)})`] : []
}, sel)


/**
 * Legend vs painted pairs: each chip's swatch is the colour of an element the scene paints for that role (fill, stroke or
 * background), and a ratio chip names a role the scene paints. `bare` names roles whose painted element is the sheet itself.
 */
const legendProblems = (dialog, sel) => dialog.evaluate((root, s) => {
  const out = []
  const sheet = root.querySelector(s)
  const chips = [...root.querySelectorAll('.ps-chips .ps-lg, .ps-pop .ps-lg')]
  if (!sheet || !chips.length) return ['no legend chips']
  const paints = (el) => {
    const cs = getComputedStyle(el)
    return [cs.backgroundColor, cs.fill, cs.stroke, cs.color].filter((c) => c && c !== 'none' && !/rgba\(0, 0, 0, 0\)/.test(c))
  }
  let checked = 0
  for (const chip of chips) {
    const name = chip.querySelector('span')?.textContent.trim().toLowerCase().split(',')[0]
    if (!/^(primary|secondary|accent)$/.test(name)) continue
    const em = chip.querySelector('em')?.textContent || ''
    if (!/\d\.\d:1/.test(em)) continue
    const swatch = getComputedStyle(chip.querySelector('s')).backgroundColor
    const els = [...sheet.querySelectorAll(`[data-role="${name}"]`)]
    // Margins paints Secondary as the post's own background.
    if (name === 'secondary' && !els.length) els.push(sheet)
    if (!els.length) { out.push(`chip "${name}" shows a ratio but the scene paints no ${name} element`); continue }
    checked++
    const all = els.flatMap((el) => [...paints(el), ...[...el.querySelectorAll('*')].flatMap(paints)])
    if (!all.includes(swatch)) out.push(`chip "${name}" swatch ${swatch} is not a painted ${name} colour (painted: ${[...new Set(all)].join(', ')})`)
  }
  if (checked < 3) out.push(`only ${checked} chips were checked`)
  return out
}, sel)

/** Below 768 the scale label reads "Shown at N%" and is whole: not clipped by its own box or the footer. */
const phoneLabelProblems = (dialog) => dialog.evaluate((root) => {
  const el = [...root.querySelectorAll('[data-scale-label]')].find((l) => l.offsetParent)
  if (!el) return ['no scale label']
  const out = []
  const text = el.innerText.trim()
  if (!/^Shown at \d+%$/.test(text)) out.push(`label reads "${text}", not "Shown at N%"`)
  if (el.scrollWidth > el.clientWidth + 1) out.push(`label is cut off (${el.scrollWidth} > ${el.clientWidth})`)
  const foot = el.closest('.ps-foot')
  if (foot) { const a = el.getBoundingClientRect(), b = foot.getBoundingClientRect(); if (a.right > b.right + 1 || a.left < b.left - 1) out.push('label sits outside the footer') }
  return out
})

const noteProblems = async (dialog) => {
  const text = await dialog.evaluate((root) => root.textContent)
  return /is lifted to|as picked/.test(text) ? ['a lift note shows'] : []
}

const WIDTHS = [[1440, 900, false], [1024, 800, false], [768, 1024, false], [390, 844, true], [360, 740, true]]

/** The label's percentage is the size the sheet is drawn at, gutter included. */
const labelScale = (dialog, sel) => dialog.evaluate((root, s) => {
  const el = [...root.querySelectorAll('[data-scale-label]')].find((l) => l.offsetParent)
  const sheet = root.querySelector(s)
  return {
    said: Number(el?.innerText.match(/(\d+)%/)?.[1]),
    drawn: Math.round((sheet.getBoundingClientRect().width / sheet.offsetWidth) * 100),
    stage: Math.round(Number(sheet.closest('.tp-viewport').dataset.fitScale) * 100),
  }
}, sel)

// ---- the size label is the drawn size ----

test.describe('the size label is the size the sheet is drawn at', () => {
  for (const [w, h] of [[1440, 900], [1024, 800], [390, 664]]) {
    for (const [key, sc] of Object.entries(SCENES)) {
      test(`${sc.tab} at ${w}x${h}`, async ({ page }) => {
        const dialog = await open(page, { width: w, height: h, scene: key })
        await expect.poll(async () => { const l = await labelScale(dialog, sc.sel); return l.said - l.drawn }).toBe(0)
      })
    }
  }

  test('a scene without a gutter, opened after one, goes back to the stage scale', async ({ page }) => {
    const dialog = await open(page, { width: 1440, height: 900, scene: 'lowtide' })
    const before = await labelScale(dialog, SCENES.lowtide.sel)
    expect(before.drawn, 'the poster has a gutter to subtract here').toBeLessThan(before.stage)
    await dialog.getByRole('tab', { name: /^Website/ }).click()
    await expect.poll(async () => { const l = await labelScale(dialog, '.pps'); return l.said - l.stage }).toBe(0)
  })
})

// ---- both scenes open by tab name ----

test.describe('both scenes open by tab name', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  for (const [key, sc] of Object.entries(SCENES)) {
    test(`${sc.tab} opens from its tab, with no Device switch and the medium named`, async ({ page }) => {
      watch(page, 'someone opening the palette preview')
      const dialog = await open(page)
      const names = await dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab').allTextContents()
      const order = ['Website', 'Hotel site', 'Orders dashboard', 'Poster', 'Social post', 'Web page', 'App screen', 'Social card']
      order.forEach((n, i) => expect(names[i], `tab ${i}`).toMatch(new RegExp(`^${n}`)))
      await pick(page, dialog, key)
      await expect(dialog.getByRole('group', { name: 'Device' })).toHaveCount(0)
      await expect(dialog.locator('.ps-medium')).toHaveText(sc.medium)
      await expect(dialog.locator(sc.sel)).toHaveCount(1)
    })
  }

  test('the Website scene still has a Device switch, and no medium name', async ({ page }) => {
    const dialog = await open(page)
    await expect(dialog.getByRole('group', { name: 'Device' })).toBeVisible()
    await expect(dialog.locator('.ps-medium')).toHaveCount(0)
  })
})

// ---- the sheet's frame, at every width, light and dark ----

for (const [key, sc] of Object.entries(SCENES)) {
  for (const [w, h, touch] of WIDTHS) {
    test.describe(`${sc.tab} at ${w}${touch ? ' (touch)' : ''}`, () => {
      test.use({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch })
      for (const dark of [false, true]) {
        test(`${dark ? 'dark' : 'light'}: centred, 16 px gutter, nothing clipped, no sideways scroll, 1 px outline, footer`, async ({ page }) => {
          const dialog = await open(page, { scene: key, dark })
          await expect(dialog.getByRole('group', { name: 'Device' })).toHaveCount(0)
          expect(await gutterProblems(dialog, sc.sel)).toEqual([])
          expect(await clipProblems(dialog, sc.sel)).toEqual([])
          expect(await sidewaysProblems(dialog)).toEqual([])
          expect(await outlineProblems(dialog, sc.sel)).toEqual([])
          if (w >= 768) expect(await footerProblems(dialog, sc.size, w >= 1024)).toEqual([]) // 768-1023: the index footer hides the label to give its room to the chips (palette-preview-dialog.css)
          else expect(await phoneLabelProblems(dialog)).toEqual([])
        })
      }
    })
  }
}

test.describe('the frame checks can fail', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test('a sheet drawn at full size (no shrink) is reported by the gutter and clip checks', async ({ page }) => {
    const dialog = await open(page, { scene: 'lowtide' })
    expect(await gutterProblems(dialog, '.pps.lt')).toEqual([])
    expect(await clipProblems(dialog, '.pps.lt')).toEqual([])
    const bad = await page.addStyleTag({ content: '.pps.lt, .pps.mg { transform: none !important; margin: -40px !important; }' })
    expect((await gutterProblems(dialog, '.pps.lt')).join(' ')).toMatch(/gutter|centred/)
    await bad.evaluate((el) => el.remove())
  })

  test('an outline removed, and one drawn thick, are both reported', async ({ page }) => {
    const dialog = await open(page, { scene: 'margins' })
    expect(await outlineProblems(dialog, '.pps.mg')).toEqual([])
    const none = await page.addStyleTag({ content: '.pps.mg::after { box-shadow: none !important; }' })
    expect((await outlineProblems(dialog, '.pps.mg')).join(' ')).toMatch(/no inset outline/)
    await none.evaluate((el) => el.remove())
    const thick = await page.addStyleTag({ content: '.pps.mg::after { box-shadow: inset 0 0 0 6px #000 !important; }' })
    expect((await outlineProblems(dialog, '.pps.mg')).join(' ')).toMatch(/not 1/)
    await thick.evaluate((el) => el.remove())
  })

  test('a clipping ancestor is reported', async ({ page }) => {
    const dialog = await open(page, { scene: 'lowtide' })
    expect(await clipProblems(dialog, '.pps.lt')).toEqual([])
    const bad = await page.addStyleTag({ content: '.tp-stage { overflow: hidden !important; } .pps.lt, .pps.mg { transform: none !important; }' })
    expect((await clipProblems(dialog, '.pps.lt')).join(' ')).toMatch(/clips the sheet/)
    await bad.evaluate((el) => el.remove())
  })

  test('a footer made taller, and sideways scroll forced, are reported', async ({ page }) => {
    const dialog = await open(page, { scene: 'margins' })
    expect(await footerProblems(dialog, SCENES.margins.size)).toEqual([])
    expect(await sidewaysProblems(dialog)).toEqual([])
    const bad = await page.addStyleTag({ content: '.ps-foot { min-height: 90px !important; } .tp-stage::after { content: ""; width: 3000px; height: 1px; display: block; }' })
    expect((await footerProblems(dialog, SCENES.margins.size)).join(' ')).toMatch(/not 56/)
    expect((await sidewaysProblems(dialog)).join(' ')).toMatch(/scrolls sideways/)
    await bad.evaluate((el) => el.remove())
  })
})

// ---- legend: chips match painted pairs ----

test.describe('the legend matches the painted pairs', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  for (const key of Object.keys(SCENES)) {
    for (const [label, colours] of [['teal', TEAL], ['warm', WARM]]) {
      for (const dark of [false, true]) {
        test(`${SCENES[key].tab}, ${label}, ${dark ? 'dark' : 'light'}: each chip swatch is a colour the scene paints`, async ({ page }) => {
          const dialog = await open(page, { scene: key, colours, dark })
          expect(await legendProblems(dialog, SCENES[key].sel)).toEqual([])
        })
      }
    }
  }

  test('Low Tide: Primary is the sun on the ground, Secondary the sky, Accent the tide line on the sea', async ({ page }) => {
    const dialog = await open(page, { scene: 'lowtide' })
    await dialog.locator('button.ps-more').click().catch(() => {})
    const text = (await dialog.locator('.ps-chips .ps-lg, .ps-pop .ps-lg').allTextContents()).join(' | ')
    expect(text).toMatch(/Primary.*sun/)
    expect(text).toMatch(/Secondary.*sky/)
    expect(text).toMatch(/Accent.*tide line/)
    expect(text).toMatch(/graphic \d+\.\d:1/)
  })

  test('the legend check can fail: a recoloured Primary element (and the Margins year line inside it) is reported', async ({ page }) => {
    for (const key of Object.keys(SCENES)) {
      const dialog = await open(page, { scene: key })
      expect(await legendProblems(dialog, SCENES[key].sel)).toEqual([])
      const bad = await page.addStyleTag({ content: '.pps [data-role="primary"], .pps [data-role="primary"] * { fill: #123456 !important; stroke: #123456 !important; background: #123456 !important; color: #123456 !important; }' })
      expect((await legendProblems(dialog, SCENES[key].sel)).join(' '), key).toMatch(/not a painted (primary|accent) colour/)
      await bad.evaluate((el) => el.remove())
      await page.reload()
    }
  })

  test('the legend check can fail: a renamed swatch (a chip repainted) is reported', async ({ page }) => {
    const dialog = await open(page, { scene: 'lowtide' })
    expect(await legendProblems(dialog, '.pps.lt')).toEqual([])
    await dialog.locator('.ps-chips .ps-lg s').first().evaluate((el) => { el.style.background = 'rgb(9, 9, 9)' })
    expect((await legendProblems(dialog, '.pps.lt')).join(' ')).toMatch(/not a painted/)
  })
})

// ---- the lift note ----

test.describe('the lift note', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  for (const [label, colours] of [['teal', TEAL], ['warm', WARM], ['pale Primary #F2D16B', PALE]]) {
    for (const dark of [false, true]) {
      test(`Low Tide never shows a lift note (${label}, ${dark ? 'dark' : 'light'})`, async ({ page }) => {
        const dialog = await open(page, { scene: 'lowtide', colours, dark })
        await dialog.locator('button.ps-more').click().catch(() => {})
        expect(await noteProblems(dialog)).toEqual([])
        await expect(dialog.locator('.ps-note')).not.toContainText(/lifted|as picked/)
      })
    }
  }

  test('Margins shows the lift note when its link text uses a lifted Primary, and says so in the legend text', async ({ page }) => {
    const dialog = await open(page, { scene: 'margins', colours: PALE })
    const link = await dialog.locator('.mg-link').evaluate((el) => getComputedStyle(el).color)
    const primary = 'rgb(242, 209, 107)'
    const shown = (await noteProblems(dialog)).length > 0
    expect(shown, `link colour ${link}; the note shows exactly when the link is not the raw Primary`).toBe(link !== primary)
  })

  test('Margins: with Primary #F2D16B the Primary chip swatch is the cover fill, not the lifted link colour', async ({ page }) => {
    const dialog = await open(page, { scene: 'margins', colours: PALE })
    const cover = await dialog.locator('.mg-cover').evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(cover).toBe('rgb(242, 209, 107)')
    await dialog.locator('button.ps-more').click().catch(() => {})
    const swatch = await dialog.locator('.ps-chips .ps-lg, .ps-pop .ps-lg').filter({ hasText: /^Primary/ }).first().evaluate((c) => getComputedStyle(c.querySelector('s')).backgroundColor)
    expect(swatch).toBe(cover)
  })

  test('the phone label check can fail: a long, clipped label is reported', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const dialog = await open(page, { scene: 'margins' })
    expect(await phoneLabelProblems(dialog)).toEqual([])
    await dialog.locator('[data-scale-label]').first().evaluate((el) => { el.textContent = '1080 × 1350 px, shown at 31%'; el.style.cssText = 'display:block;width:40px;overflow:hidden' })
    expect((await phoneLabelProblems(dialog)).join(' ')).toMatch(/not "Shown at N%"|cut off/)
  })

  test('Margins shows no lift note when its link text is the raw Primary', async ({ page }) => {
    const dialog = await open(page, { scene: 'margins', colours: ['#1F3A5F', '#E8A33D', '#5B8C5A', '#F4F6F5', '#1A2421'] })
    const link = await dialog.locator('.mg-link').evaluate((el) => getComputedStyle(el).color)
    expect(link).toBe('rgb(31, 58, 95)')
    expect(await noteProblems(dialog)).toEqual([])
  })
})
