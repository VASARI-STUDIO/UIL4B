// The colour picker on phones: every control stays on the visible part of the
// screen, upright, on its side, with large text and with a keyboard up.
import { test, expect } from './base.js'
import { go, watch, openGradientControls } from './helpers.js'
import { openPaletteTools } from './palette-helpers.js'

const SIZES = [[390, 664], [390, 600], [320, 568], [844, 390], [568, 320]]
const KEYBOARD_SIZES = [[390, 664], [320, 568], [844, 390], [568, 320]]
const lost = (width, height) => (width > height ? 200 : 290)

const trigger = (page) => page.locator('.cpk-trigger').filter({ visible: true }).first()
const panel = (page) => page.locator('.cpk-pop')

const TOOLS = {
  Palette: {
    url: '/create/palette',
    async open(page) {
      const chip = page.locator('.plb .plb-seedchip').filter({ visible: true })
      await expect(chip.or(page.getByRole('button', { name: 'More tools' })).first()).toBeVisible()
      await expect(page.locator('.plb .is-measuring')).toHaveCount(0)
      if (await chip.count()) return chip.first().click()
      const tools = await openPaletteTools(page)
      await tools.locator('.cpk-trigger').first().click()
    },
  },
  Tint: {
    url: '/create/tint',
    // The pencil sits on your own step, so nothing is opened first.
    async open(page) {
      await trigger(page).click()
    },
  },
  Contrast: {
    url: '/create/contrast',
    async open(page) {
      if (page.viewportSize().width < 768) await page.locator('.cc-phone-actions button').filter({ hasText: 'Text' }).click()
      await page.getByRole('button', { name: 'Pick text colour' }).click()
    },
  },
  'Semantic Colour': {
    url: '/create/semantic-color',
    async open(page) {
      if (page.viewportSize().width < 768) await page.locator('.sc-phone-role').nth(1).click()
      else await page.locator('#sc-edit-warning').click()
      await page.getByRole('button', { name: /^Warning colour/ }).click()
    },
  },
}

// A phone set to larger text: double each element's text once, as it appears.
const enlarge = (page) => page.evaluate(() => {
  const done = new WeakSet()
  const size = (e) => parseFloat(getComputedStyle(e).fontSize)
  const double = () => {
    const fresh = [...document.querySelectorAll('body *')].filter((e) => !done.has(e))
    const sizes = fresh.map((e) => { const par = e.parentElement; return done.has(par) && Math.abs(size(e) - size(par)) < .01 ? size(e) : size(e) * 2 })
    fresh.forEach((e, i) => { e.style.setProperty('font-size', `${sizes[i]}px`, 'important'); done.add(e) })
  }
  double()
  new MutationObserver(double).observe(document.body, { childList: true, subtree: true })
})

// An iPhone keyboard shrinks only the visual viewport, which no test can do for
// real, so its height is stood in for.
const fakeViewport = (page) => page.addInitScript(() => {
  const view = window.visualViewport
  const real = Object.getOwnPropertyDescriptor(VisualViewport.prototype, 'height')
  Object.defineProperty(view, 'height', { configurable: true, get: () => window.__viewHeight ?? real.get.call(view) })
})
const iphoneKeyboard = (page, height) => page.evaluate((h) => {
  window.__viewHeight = h ?? undefined
  window.visualViewport.dispatchEvent(new Event('resize'))
}, height)

// Everything wrong with the open panel. Only the panel is scrolled.
const problems = (page) => page.evaluate(() => {
  const pop = document.querySelector('.cpk-pop')
  if (!pop) return ['the picker is closed']
  const view = window.visualViewport
  const top = view.offsetTop
  const foot = top + view.height
  const out = []
  const box = pop.getBoundingClientRect()
  if (box.top < top - 1 || box.bottom > foot + 1 || box.left < -1 || box.right > innerWidth + 1) {
    out.push(`panel ${Math.round(box.top)}..${Math.round(box.bottom)} outside ${Math.round(top)}..${Math.round(foot)}`)
  }
  // Semantic Colour's role picker has a hue bar and no square.
  const pad = pop.querySelector('.cpk-pad')
  if (pad.getClientRects().length && pad.offsetHeight < 96) out.push('the colour square is squashed')
  const controls = [...pop.querySelectorAll('button, input, [role="slider"]')]
    .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
  const started = pop.scrollTop
  const head = pop.querySelector('.cpk-head')
  for (const e of controls) {
    if (!head.contains(e)) {
      const r = e.getBoundingClientRect()
      const from = head.getBoundingClientRect().bottom
      const to = Math.min(pop.getBoundingClientRect().bottom, foot)
      if (r.top < from || r.bottom > to) pop.scrollTop += (r.top + r.bottom) / 2 - (from + to) / 2
    }
    const r = e.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    const hit = y >= top && y < foot && x >= 0 && x < innerWidth ? document.elementFromPoint(x, y) : null
    if (!hit || !e.contains(hit)) out.push(`cannot reach ${e.getAttribute('aria-label') || e.textContent || e.className}`)
  }
  pop.scrollTop = started
  return out
})

// The focused value field, seen without any scrolling.
const fieldProblems = (page) => page.evaluate(() => {
  const field = document.querySelector('.cpk-hex')
  if (!field) return ['the picker is closed']
  if (document.activeElement !== field) return ['the field lost focus']
  const view = window.visualViewport
  const r = field.getBoundingClientRect()
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
  // Whole: not half under the header, nor past the foot of the panel.
  const from = document.querySelector('.cpk-pop .cpk-head').getBoundingClientRect().bottom
  const to = Math.min(view.offsetTop + view.height, field.closest('.cpk-pop').getBoundingClientRect().bottom)
  return r.top >= from - .5 && r.bottom <= to + .5 && hit === field ? [] : [`the field is cut: ${Math.round(r.top)}..${Math.round(r.bottom)} in ${Math.round(from)}..${Math.round(to)}`]
})

const softly = (check, what) => expect.soft.poll(check, { message: what, timeout: 2500 }).toEqual([])

async function openAt(page, tool, [width, height], { large } = {}) {
  // Close the picker, and the sheet it opened from, first: each holds a history
  // entry on a phone, and giving one back cuts a page load off.
  const layers = () => page.evaluate(() => (history.state?.__overlays || []).length)
  for (let left = await layers(); left || await panel(page).count(); left = await layers()) {
    await page.keyboard.press('Escape')
    await expect(panel(page)).toHaveCount(0)
    if (left) await expect.poll(layers).toBeLessThan(left)
  }
  await page.setViewportSize({ width, height })
  await go(page, tool.url)
  if (large) await enlarge(page)
  await tool.open(page)
  await expect(panel(page)).toBeVisible()
  // Past the sheet's slide in.
  await panel(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
}

async function withKeyboard(page, tool, size, kind) {
  const [width, height] = size
  const at = `${kind} keyboard at ${width}x${height}`
  await openAt(page, tool, size)
  await softly(() => problems(page), `${at}, before it`)
  const rest = await panel(page).boundingBox()
  const field = panel(page).getByRole('textbox', { name: 'Colour value' })
  await field.fill('#12ab34')
  if (kind === 'Android') await page.setViewportSize({ width, height: height - lost(width, height) })
  else await iphoneKeyboard(page, height - lost(width, height))
  await softly(() => fieldProblems(page), at)
  await softly(() => problems(page), at)
  await expect.soft(field, `${at}: the typed colour is kept`).toHaveValue('#12ab34')
  if (kind === 'Android') await page.setViewportSize({ width, height })
  else await iphoneKeyboard(page, null)
  await softly(async () => {
    const now = await panel(page).boundingBox()
    return now && Math.abs(now.y - rest.y) < 2 && Math.abs(now.height - rest.height) < 2 ? [] : [now, rest]
  }, `${at}, after it`)
}

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } })
test.beforeEach(async ({ page }) => {
  watch(page, 'someone choosing a colour on a phone')
  await fakeViewport(page)
})

for (const [name, tool] of Object.entries(TOOLS)) {
  test.describe(name, () => {
    test.setTimeout(120000)

    test('every control is reachable upright and sideways', async ({ page }) => {
      for (const size of SIZES) {
        await openAt(page, tool, size)
        await softly(() => problems(page), size.join('x'))
      }
    })

    test('every control is reachable with text at 200%', async ({ page }) => {
      for (const size of SIZES) {
        await openAt(page, tool, size, { large: true })
        await softly(() => problems(page), `200% at ${size.join('x')}`)
      }
    })

    for (const kind of ['Android', 'iPhone']) {
      test(`the field and every control stay in view with an ${kind} keyboard`, async ({ page }) => {
        for (const size of KEYBOARD_SIZES) await withKeyboard(page, tool, size, kind)
      })
    }
  })
}

test('Semantic Colour: one close mark, and nothing shows through the header', async ({ page }) => {
  test.setTimeout(60000)
  // What a press on the header's two ends and middle lands on, at three heights.
  const through = () => page.evaluate(() => {
    const head = document.querySelector('.cpk-pop .cpk-head')
    const pop = document.querySelector('.cpk-pop').getBoundingClientRect()
    const box = head.getBoundingClientRect()
    return [3, pop.width / 2, pop.width - 4].flatMap((x) => [0.4, 0.6, 0.9].map((y) => document.elementFromPoint(pop.left + x, box.top + box.height * y)))
      .filter((hit) => !head.contains(hit)).map((hit) => hit?.className || 'nothing')
  })
  for (const size of [[568, 320], [320, 568]]) {
    await openAt(page, TOOLS['Semantic Colour'], size)
    // The button is drawn as an X here, so its word takes no room.
    await expect.soft(panel(page).locator('.cpk-close'), `${size.join('x')}: Close is not drawn twice`).toHaveCSS('font-size', '0px')
    await panel(page).getByRole('textbox', { name: 'Colour value' }).focus()
    await iphoneKeyboard(page, size[1] - lost(...size))
    await softly(through, `${size.join('x')} with a keyboard`)
    await iphoneKeyboard(page, null)
  }
})

test('on its side, 200% text shows the notation whole', async ({ page }) => {
  await openAt(page, TOOLS.Palette, [568, 320], { large: true })
  const cut = () => panel(page).locator('.cpk-format .menu-select-text').evaluate((el) => (el.scrollWidth > el.clientWidth + 1 ? ['cut'] : []))
  await softly(cut, 'the notation is cut short')
})

// Reduced motion gives everything a 0.01ms transition, which once made the panel measure its old size.
test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  for (const [name, tool] of Object.entries(TOOLS)) {
    test(`${name}: the field and every control stay in view with a keyboard`, async ({ page }) => {
      test.setTimeout(120000)
      for (const [size, kind] of [[[844, 390], 'iPhone'], [[568, 320], 'Android'], [[320, 568], 'iPhone'], [[390, 600], 'Android']]) await withKeyboard(page, tool, size, kind)
    })
  }
})

test('turned upright again, the picker is the full-width sheet it was', async ({ page }) => {
  test.setTimeout(60000)
  const box = () => panel(page).evaluate((el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round) })
  await openAt(page, TOOLS.Palette, [390, 664])
  const upright = await box()
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(panel(page)).toHaveAttribute('data-pop-dock', 'side')
  await softly(() => problems(page), 'turned on its side')
  await page.setViewportSize({ width: 390, height: 664 })
  await expect(panel(page)).not.toHaveAttribute('data-pop-dock', 'side')
  await expect.poll(box).toEqual(upright)
  await softly(() => problems(page), 'turned upright again')
})

// The phone is turned with its keyboard up. The real screen keeps its size there,
// so a page that is short on arrival is told apart from a short phone.
test.describe('turned with a keyboard up', () => {
  const TURNS = [[[375, 553], [667, 375]], [[320, 568], [568, 320]]]
  const place = (page) => panel(page).evaluate((el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round) })

  // Each turn has its own page: a size held here would outlast a later change of viewport.
  const cases = Object.entries(TOOLS).flatMap(([name, tool]) => ['Android', 'iPhone'].flatMap((kind) => TURNS.flatMap(([a, b]) => [[name, tool, kind, a, b], [name, tool, kind, b, a]])))
  for (const [name, tool, kind, from, to] of cases) {
    test(`${name}, ${kind}, ${from.join('x')} to ${to.join('x')}: the field stays in view and the picker comes back whole`, async ({ page }) => {
      const cdp = await page.context().newCDPSession(page)
      const hold = async ([width, height], typing) => {
        const short = typing ? lost(width, height) : 0
        if (kind === 'iPhone') await page.evaluate((h) => { window.__viewHeight = h ?? undefined }, typing ? height - short : null)
        await cdp.send('Emulation.setDeviceMetricsOverride', {
          width, height: kind === 'Android' ? height - short : height, deviceScaleFactor: 1, mobile: true, screenWidth: width, screenHeight: height,
          screenOrientation: width > height ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 },
        })
        await page.evaluate(() => window.visualViewport.dispatchEvent(new Event('resize')))
        // Past the wait for the new dock and its slide in.
        await page.waitForTimeout(150)
        await panel(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      }
      await openAt(page, tool, from)
      const rest = await place(page)
      await panel(page).getByRole('textbox', { name: 'Colour value' }).focus()
      await hold(from, true)
      for (const size of [to, from, to, from]) {
        await hold(size, true)
        await softly(() => fieldProblems(page), `now ${size.join('x')}`)
      }
      await hold(from, false)
      await expect.soft.poll(() => place(page), { message: 'keyboard gone', timeout: 2500 }).toEqual(rest)
    })
  }
})

test.describe('dark', () => {
  test.use({ colorScheme: 'dark' })
  test('the sheet and the side panel fit with a keyboard up', async ({ page }) => {
    test.setTimeout(60000)
    await page.addInitScript(() => localStorage.setItem('vs-t', 'dark'))
    for (const size of [[390, 664], [844, 390]]) await withKeyboard(page, TOOLS.Tint, size, 'iPhone')
  })
})

// Gradient has its own picker, inside the Stops sheet on a phone and the side panel from 768.
const gradientUnreached = (page) => page.getByRole('group', { name: /colour$/ }).last().evaluate((root) => {
  const out = []
  for (const e of root.querySelectorAll('button, input, [role="application"]')) {
    if (!e.getClientRects().length) continue
    e.scrollIntoView({ block: 'center', inline: 'nearest' })
    const r = e.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    if (!hit || !e.contains(hit)) out.push(`cannot reach ${e.getAttribute('aria-label') || e.textContent || e.className}`)
  }
  return out
})

test.describe('Gradient stop picker', () => {
  for (const [width, height] of SIZES) {
    for (const large of [false, true]) {
      test(`every control is reachable at ${width}x${height}${large ? ' with text at 200%' : ''}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await go(page, '/create/gradient')
        if (large) await enlarge(page)
        await openGradientControls(page)
        await page.getByRole('button', { name: 'Pick stop 2 colour', exact: true }).click()
        await expect(page.getByRole('textbox', { name: 'Colour value' })).toBeVisible()
        await softly(() => gradientUnreached(page), 'the picker')
      })
    }
  }
})
