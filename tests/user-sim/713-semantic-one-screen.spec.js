// /create/semantic-color as one screen: what a person relies on, checked through the page itself.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { routeKitPage, pngSize } from './kit-page-route.js'
import { withAvailability } from './price-payload.js'
import { STATE_PRESETS, INFO_PURPLE } from '../../src/data/semanticPresets.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const URL_PATH = '/create/semantic-color'
const PERSONA = 'a designer picking status colours'
const ROLES = ['error', 'warning', 'success', 'info']
const LABEL = { error: 'Error', warning: 'Warning', success: 'Success', info: 'Information' }
const STEPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900']
// Preset index per role, and the purple Information index, for each starting set.
const SETS = {
  Balanced: { success: 1, warning: 0, error: 0, info: 0, purple: 0 },
  Material: { success: 4, warning: 4, error: 4, info: 4, purple: 4 },
  Vivid: { success: 0, warning: 2, error: 1, info: 2, purple: 2 },
  Cool: { success: 2, warning: 1, error: 2, info: 1, purple: 0 },
  Warm: { success: 1, warning: 0, error: 0, info: 2, purple: 2 },
  Apple: { success: 3, warning: 3, error: 3, info: 3, purple: 3 },
  Tailwind: { success: 5, warning: 5, error: 5, info: 5, purple: 5 },
}
const baseOfSet = (set, role, step = '500', purple = false) => {
  const list = role === 'info' && purple ? INFO_PURPLE : STATE_PRESETS[role]
  const i = role === 'info' && purple ? SETS[set].purple : SETS[set][role]
  return list[i].shades[STEPS.indexOf(step)].toLowerCase()
}

const clipboard = (page) => page.addInitScript(() => {
  window.__clip = []
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__clip.push(t) } } })
})
const button = (page, name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
const item = (page, name) => page.getByRole('menu').last().locator('[role^="menuitem"]').filter({ hasText: name }).first()
const menu = async (page, opener, ...items) => {
  await button(page, opener).click()
  for (const name of items) await item(page, name).click()
}
const startFrom = async (page, set) => {
  if ((page.viewportSize()?.width ?? 1440) < 768) await menu(page, 'More', 'Start from', set)
  else { await page.getByRole('button', { name: /^Start from/ }).click(); await item(page, set).click() }
}
const css = async (page) => {
  await button(page, 'Copy CSS').click()
  return page.evaluate(() => window.__clip.at(-1))
}
const firstValue = (text, name) => text.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1].toLowerCase()
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}').states || {})
const code = (page, role) => page.locator(`.sc-colour[aria-label="${LABEL[role]}"] .sc-copy-code`).first()
const editRole = (page, role) => page.locator(`#sc-edit-${role}`)

async function open(page, { width = 1440, height = 900, plan, projects } = {}) {
  watch(page, PERSONA)
  await clipboard(page)
  await page.setViewportSize({ width, height })
  if (plan) await signIn(page, { plan, projects: projects ?? 0 })
  await go(page, URL_PATH)
  await expect(page.locator('.sc')).toBeVisible()
}

const overflow = (page) => page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight }))
// Visible controls in the page under 44px. Sample pictures are spans, so they are not listed.
const small = (page) => page.locator('.sc').evaluate((host) => [...host.querySelectorAll('button, input:not([type="range"]), a[href]')]
  .filter((el) => el.checkVisibility({ visibilityProperty: true }))
  .map((el) => ({ el, r: el.getBoundingClientRect() }))
  .filter(({ r }) => r.width > 1 && (r.width < 43.5 || r.height < 43.5))
  .map(({ el, r }) => `${el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30) || el.className} ${Math.round(r.width)}x${Math.round(r.height)}`))
// Controls that are off screen, or that a tap at their middle would miss.
const blocked = (page, selector) => page.locator(selector).evaluateAll((els) => els
  .filter((el) => el.checkVisibility({ visibilityProperty: true }))
  .flatMap((el) => {
    const r = el.getBoundingClientRect()
    const name = el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30) || el.id || el.className
    if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5) return [`${name}: off screen`]
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return hit && (hit === el || el.contains(hit)) ? [] : [`${name}: covered by ${hit?.className}`]
  }))
// Text under 4.5:1 and icons under 3:1 against what is painted behind them.
const faint = (page, selector) => page.locator(selector).evaluateAll((hosts) => {
  const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  const rgba = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
  const over = (t, u) => [0, 1, 2].map((i) => t[i] * t[3] + u[i] * (1 - t[3]))
  const lum = (c) => { const [r, gg, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * gg + 0.0722 * b }
  const ground = (el) => {
    const chain = []
    for (let n = el; n; n = n.parentElement) chain.unshift(rgba(getComputedStyle(n).backgroundColor))
    return chain.reduce((under, top) => over(top, under), [255, 255, 255])
  }
  const out = []
  let measured = 0
  for (const host of hosts) for (const el of host.querySelectorAll('*')) {
    const icon = el.tagName === 'svg'
    if (!icon && (el.closest('svg') || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))) continue
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || el.closest('.sr-only')) continue
    if (el.closest('.is-disabled')) continue // disabled states are exempt from the contrast minimum
    const bg = ground(icon ? el.parentElement : el)
    const fg = over(rgba(getComputedStyle(el).color), bg)
    const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a)
    const ratio = (hi + 0.05) / (lo + 0.05)
    measured += 1
    if (ratio < (icon ? 2.99 : 4.49)) out.push(`${icon ? 'icon in ' : ''}${el.parentElement.className} "${el.textContent.trim().slice(0, 24)}" ${ratio.toFixed(2)}`)
  }
  return measured ? out : ['nothing measured']
})

test.describe('a · the download page', () => {
  async function openSheet(page, size) {
    await open(page, size)
    await routeKitPage(page)
    await menu(page, (size?.width ?? 1440) < 768 ? 'Save or share' : 'Save or share', 'Download status colours page')
    const sheet = page.getByRole('dialog', { name: 'Download status colours page' })
    await expect(sheet).toBeVisible({ timeout: 15000 })
    return sheet
  }
  test('downloads a 2560 by 1440 PNG signed out', async ({ page }) => {
    const sheet = await openSheet(page)
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), sheet.getByRole('button', { name: 'Download PNG', exact: true }).click()])
    const chunks = []
    for await (const c of await download.createReadStream()) chunks.push(c)
    expect(pngSize(Buffer.concat(chunks))).toEqual({ width: 2560, height: 1440 })
    await expect(sheet).toBeHidden()
  })
  for (const way of ['Escape', 'Back']) {
    test(`${way} closes the sheet, stays on the page and returns focus`, async ({ page }) => {
      const sheet = await openSheet(page)
      if (way === 'Escape') await page.keyboard.press('Escape'); else await page.goBack()
      await expect(sheet).toBeHidden()
      expect(new URL(page.url()).pathname).toBe(URL_PATH)
      await expect(button(page, 'Save or share')).toBeFocused()
    })
  }
  test('a failed download on a short phone can be tried again', async ({ page }) => {
    const sheet = await openSheet(page, { width: 390, height: 600 })
    await expect(sheet.locator('.kps-preview iframe')).toBeVisible({ timeout: 30000 })
    await page.route(/\/api\/ai\?export=document/, (r) => r.abort())
    const retry = sheet.getByRole('button', { name: 'Download PNG', exact: true })
    await retry.click()
    await expect(sheet.getByRole('alert')).toBeInViewport({ ratio: 1 })
    await expect(retry).toBeInViewport({ ratio: 1 })
    await expect(retry).toBeEnabled()
  })
})

test.describe('b · the brand kit walkthrough', () => {
  for (const [width, height] of [[320, 568], [390, 664], [768, 1024]]) {
    test(`no control is cut off or covered at ${width}x${height}, and Next and Back work`, async ({ page }) => {
      await page.addInitScript(() => { localStorage.setItem('vs-uikit-guide', '1'); localStorage.setItem('vs-uikit-guide-seen', '1') })
      await open(page, { width, height })
      await expect(page.locator('html')).toHaveClass(/bkit-on/)
      const rail = page.getByRole('region', { name: 'Brand kit walkthrough' })
      await expect(rail).toBeVisible()
      await expect.poll(() => blocked(page, '.sc button:not(.sc-alert):not(.sc-error-detail), .sc #sc-brand, .bkit-rail button, .bkit-rail a')).toEqual([])
      // Back to the colours step, from this page: the steps panel on a phone, the bar's own step links otherwise.
      if (width < 768) await rail.getByRole('button', { name: /Steps and help/ }).click()
      await page.locator('.bkit-rail a[href="/create/palette"]').first().click()
      await expect(page).toHaveURL(/palette/)
      await page.goBack()
      await expect(page).toHaveURL(/semantic-color/)
      await rail.getByRole('button', { name: /^Next:/ }).or(rail.getByRole('link', { name: /^Next:/ })).first().click()
      await expect(page).toHaveURL(/font/)
    })
  }
})

test.describe('c · saved projects', () => {
  const AT = '2026-09-01T09:00:00.000Z'
  const palette = { ...DEFAULT_DESIGN.palette, base: '#0F5C5B', colors: ['#0F5C5B', '#F2A65A', '#14211F'] }
  const HARBOUR = { id: 'p1', name: 'Harbour', createdAt: AT, updatedAt: AT, design: { ...structuredClone(DEFAULT_DESIGN), palette, states: { ...DEFAULT_DESIGN.states, success: 2, error: 1, baseStep: '600' } } }
  const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vs-projects'))['free.user@uil4b.test'].find((p) => p.id === 'p1').design)

  test('saving over asks first, keeps the project palette, and Undo puts it back', async ({ page }) => {
    // Work in hand that differs from the saved project.
    await page.addInitScript((value) => {
      if (sessionStorage.getItem('board-seeded')) return
      sessionStorage.setItem('board-seeded', '1')
      localStorage.setItem('vs-current-design', JSON.stringify(value))
    }, { ...structuredClone(DEFAULT_DESIGN), states: { ...DEFAULT_DESIGN.states, warning: 2 } })
    await open(page, { plan: 'free', projects: [HARBOUR] })
    await menu(page, 'Save or share', 'Save to a project')
    const panel = page.getByRole('dialog', { name: 'Save to a project' })
    await expect(panel).toBeInViewport({ ratio: 1 })
    await panel.getByRole('button', { name: /^Harbour/ }).click()
    const ask = page.getByRole('dialog', { name: 'Save over Harbour?' })
    await expect(ask).toHaveAccessibleDescription(/replace the saved semantic colours\..*palette will stay/)
    await ask.getByRole('button', { name: 'Replace and save' }).click()
    await expect.poll(async () => (await saved(page)).states.success).not.toBe(2)
    expect((await saved(page)).palette.colors[0]).toBe('#0F5C5B')
    await page.locator('.toast.show').filter({ hasText: 'Saved over' }).getByRole('button', { name: 'Undo' }).click()
    await expect.poll(async () => (await saved(page)).states.success).toBe(2)
  })

  test('opening a project shows its roles and Base step, and a reload keeps them', async ({ page }) => {
    await open(page, { plan: 'free', projects: [HARBOUR] })
    await menu(page, 'Save or share', 'Open a project')
    await page.getByRole('dialog', { name: 'Open a project' }).getByRole('button', { name: /^Harbour/ }).click()
    const rose = STATE_PRESETS.error[1].shades[6].toUpperCase()
    await expect(code(page, 'error')).toHaveText(rose)
    await expect.poll(async () => (await stored(page)).baseStep).toBe('600')
    await page.reload()
    await expect(code(page, 'error')).toHaveText(rose)
    await button(page, 'More').click()
    await expect(item(page, 'Base step')).toContainText('600')
  })

  for (const width of [1440, 390]) {
    test(`Escape in the save panel closes it and focus goes back to its button at ${width}`, async ({ page }) => {
      await open(page, { width, height: 844, plan: 'free' })
      await menu(page, 'Save or share', 'Save to a project')
      const panel = page.getByRole('dialog', { name: 'Save to a project' })
      await expect(panel.getByRole('textbox', { name: 'Project name' })).toBeVisible()
      await expect(panel).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await expect(button(page, 'Save or share')).toBeFocused()
    })
  }
})

test.describe('d · Pro views', () => {
  const popup = (page) => page.locator('.pg-dialog')
  const views = {
    'See as': { apply: (page) => expect(page.locator('.sc-board')).not.toHaveCSS('filter', 'none'), rest: (page) => expect(page.locator('.sc-board')).toHaveCSS('filter', 'none') },
    'Both themes': { apply: (page) => expect(page.locator('.sc-orders')).toHaveCount(2), rest: (page) => expect(page.locator('.sc-orders')).toHaveCount(1) },
  }
  for (const [name, view] of Object.entries(views)) {
    test(`free: ${name} applies, raises the Pro window, and Escape puts it back`, async ({ page }) => {
      await open(page, { plan: 'free' })
      await view.rest(page)
      await menu(page, 'More', name)
      await expect(popup(page)).toBeVisible()
      await view.apply(page)
      await page.keyboard.press('Escape')
      await expect(popup(page)).toHaveCount(0)
      await view.rest(page)
    })
  }
  for (const [width, height] of [[320, 568], [390, 600], [390, 664], [390, 700]]) {
    test(`at ${width}x${height} both Pro windows open with the price whole above the button`, async ({ browser }) => {
      const context = await browser.newContext({ locale: 'en-US' })
      const page = await context.newPage()
      await page.route('**/api/get-prices*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(withAvailability({ monthly: { usd: 7 }, yearly: { usd: 48 } })) }))
      await open(page, { width, height })
      for (const name of Object.keys(views)) {
        await menu(page, 'More', name)
        const price = popup(page).locator('.pg-ly:not(.is-off) .pg-price')
        await expect(price, name).toContainText('US$')
        // The last 12px above the button is a fade, so the price has to end before it.
        const room = async () => {
          const [p, foot] = [await price.boundingBox(), await popup(page).locator('.pg-ft').boundingBox()]
          return foot.y - 12 - (p.y + p.height)
        }
        await expect.poll(room, { message: `${name}: room under the price` }).toBeGreaterThanOrEqual(0)
        // Text is a little wider on some phones and in some currencies: the lines it adds must not hide the price.
        const wider = await page.addStyleTag({ content: '.pg-dialog :is(.pg-sub, .pg-ft *) { letter-spacing: .02em !important; }' })
        await expect.poll(room, { message: `${name}: room under the price with wider text` }).toBeGreaterThanOrEqual(0)
        await wider.evaluate((el) => el.remove())
        await expect(popup(page).getByRole('button', { name: 'Undo' }), name).toBeInViewport({ ratio: 1 })
        await expect.poll(() => blocked(page, '.pg-dialog :is(.stc-try-undo, .pg-x, .pg-go, .pg-later)'), { message: name }).toEqual([])
        await expect(popup(page).getByText(/^You are trying .* Closing undoes it\.$/), name).toBeInViewport({ ratio: 1 })
        const [undo, close] = [await popup(page).getByRole('button', { name: 'Undo' }).boundingBox(), await popup(page).locator('.pg-x').boundingBox()]
        expect(close.x - (undo.x + undo.width), `${name}: space between Undo and Close`).toBeGreaterThanOrEqual(8)
        await popup(page).getByRole('button', { name: 'Undo' }).click()
        await expect(popup(page)).toHaveCount(0)
      }
      await context.close()
    })
  }
  test('Pro gets Both themes and See as with no window', async ({ page }) => {
    await open(page, { plan: 'pro' })
    await menu(page, 'More', 'Both themes')
    await views['Both themes'].apply(page)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await button(page, 'More').click()
    await item(page, 'See as').click()
    await page.getByRole('menuitemradio').nth(1).click()
    await views['See as'].apply(page)
    await expect(popup(page)).toHaveCount(0)
  })
})

test.describe('e · what reaches Copy CSS', () => {
  const names = (text) => new Set(text.match(/--color-(success|warning|error|info)(-\d+)?(?=:)/g))

  for (const step of ['400', '500', '600']) {
    test(`every starting set at Base ${step} exports its 44 variables`, async ({ page }) => {
      await open(page)
      if (step !== '500') await menu(page, 'More', 'Base step', step)
      for (const set of Object.keys(SETS)) {
        await startFrom(page, set)
        const out = await css(page)
        expect(names(out).size, set).toBe(44)
        expect(out, `${set}: the dark values`).toMatch(/\.dark,\s+\[data-theme="dark"\] \{[^}]*--/)
        for (const role of ROLES) {
          expect(firstValue(out, `--color-${role}`), `${set} ${role}`).toBe(baseOfSet(set, role, step))
          expect(firstValue(out, `--color-${role}-900`), `${set} ${role} 900`).toBe(baseOfSet(set, role, '900'))
        }
      }
    })
  }

  test('a custom hue and purple Information are exported and survive a reload', async ({ page }) => {
    await open(page)
    await editRole(page, 'success').click()
    await page.locator('#sc-hue-success').fill('100')
    await page.locator('.sc-editor').getByRole('button', { name: 'Done' }).click()
    await button(page, 'More for Information').click()
    await item(page, 'Choose a hue').click()
    await item(page, 'Purple').click()
    await expect(code(page, 'info')).toHaveText(INFO_PURPLE[1].shades[5].toUpperCase())
    const before = await css(page)
    expect(firstValue(before, '--color-info')).toBe(INFO_PURPLE[1].shades[5].toLowerCase())
    expect(firstValue(before, '--color-success')).not.toBe(baseOfSet('Balanced', 'success'))
    await expect.poll(async () => (await stored(page)).infoHue).toBe('purple')
    await page.reload()
    const after = await css(page)
    for (const role of ROLES) expect(firstValue(after, `--color-${role}`), role).toBe(firstValue(before, `--color-${role}`))
  })

  test('a saved set with the retired pending role loads without it', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('vs-current-design', JSON.stringify({ states: { success: 2, warning: 0, error: 1, info: 0, pending: 3 } }))
    })
    await open(page)
    await expect(code(page, 'error')).toHaveText(STATE_PRESETS.error[1].shades[5].toUpperCase())
    const out = await css(page)
    expect(names(out).size).toBe(44)
    expect(out).not.toContain('pending')
    await expect(page.locator('main')).not.toContainText(/pending/i)
  })
})

test.describe('f · the sample', () => {
  test('Light and Dark repaint only the sample', async ({ page }) => {
    await open(page)
    const paint = () => page.evaluate(() => ({ body: getComputedStyle(document.body).backgroundColor, bar: getComputedStyle(document.querySelector('[data-tool-toolbar]') || document.body).backgroundColor, sample: getComputedStyle(document.querySelector('.sc-orders')).backgroundColor, theme: document.documentElement.getAttribute('data-theme') }))
    const light = await paint()
    await button(page, 'Dark').click()
    await expect(page.locator('.sc-orders')).toHaveAttribute('data-mode', 'dark')
    await expect.poll(async () => (await paint()).sample).not.toBe(light.sample)
    const dark = await paint()
    expect({ body: dark.body, bar: dark.bar, theme: dark.theme }).toEqual({ body: light.body, bar: light.bar, theme: light.theme })
  })

  for (const theme of ['light', 'dark']) {
    test(`every sample text and icon clears its floor, every set and both Information hues, ${theme} page and both samples`, async ({ page }) => {
      test.setTimeout(150000)
      await page.addInitScript((t) => localStorage.setItem('vs-t', t), theme)
      await open(page)
      const out = []
      for (const hue of ['Blue', 'Purple']) {
        await button(page, 'More for Information').click()
        await item(page, 'Choose a hue').click()
        await item(page, hue).click()
        for (const set of Object.keys(SETS)) {
          await startFrom(page, set)
          for (const mode of ['Light', 'Dark']) {
            await button(page, mode).click()
            await expect(page.locator('.sc-orders')).toHaveAttribute('data-mode', mode.toLowerCase())
            await page.waitForTimeout(250) // colour transitions finish before the pixels are read
            out.push(...(await faint(page, '.sc-board')).map((x) => `${hue} ${set} ${mode}: ${x}`))
          }
        }
      }
      expect([...new Set(out)]).toEqual([])
    })
  }
})

test.describe('g · typed colours, Undo and Redo', () => {
  test('a role field takes a hex and a name, and explains a wrong code', async ({ page }) => {
    await open(page)
    await editRole(page, 'success').click()
    const field = page.getByRole('textbox', { name: 'Success hex' })
    const start = await field.inputValue()
    for (const raw of ['#0a8', 'rgb(0, 128, 96)', 'teal']) {
      await page.getByRole('textbox', { name: 'Success hex' }).fill(raw)
      await field.press('Enter')
      await expect(field, raw).toHaveValue(/^#[0-9A-F]{6}$/)
      await expect(field, raw).not.toHaveAttribute('aria-invalid', 'true')
    }
    expect(await field.inputValue()).not.toBe(start)
    const shown = await code(page, 'success').innerText()
    await field.fill('bad!')
    await field.press('Enter')
    await expect(field).toHaveAccessibleDescription(/Not a colour|Try /)
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field, 'the refused code stays to be corrected').toHaveValue('bad!')
    await expect(code(page, 'success'), 'the colour does not change').toHaveText(shown)
  })

  test('Your colour takes short hex, rgb() and names, and explains a wrong code', async ({ page }) => {
    await open(page)
    const field = page.getByRole('textbox', { name: 'Your colour' })
    for (const [raw, hex] of [['#f00', '#FF0000'], ['rgb(0, 128, 0)', '#008000'], ['navy', '#000080']]) {
      await field.fill(raw)
      await field.press('Enter')
      await expect(field, raw).toHaveValue(hex)
    }
    await field.fill('bad!')
    await field.press('Enter')
    await expect(field).toHaveAccessibleDescription(/Not a colour\. Try #000080/)
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field, 'the refused code stays to be corrected').toHaveValue('bad!')
    await expect(page.locator('.sc-bottom'), 'your colour does not change').toHaveAttribute('style', /--sc-fill: ?#000080/i)
  })

  test('Undo and Redo walk a set change, by button and keyboard', async ({ page }) => {
    await open(page)
    const was = await code(page, 'error').textContent()
    await startFrom(page, 'Vivid')
    const now = baseOfSet('Vivid', 'error').toUpperCase()
    await expect(code(page, 'error')).toHaveText(now)
    await button(page, 'Undo').click()
    await expect(code(page, 'error')).toHaveText(was)
    await button(page, 'Redo').click()
    await expect(code(page, 'error')).toHaveText(now)
    await page.keyboard.press('Control+z')
    await expect(code(page, 'error')).toHaveText(was)
  })
})

test.describe('h · fits the screen', () => {
  for (const [width, height] of [[320, 568], [390, 600], [390, 664]]) {
    test(`phone ${width}x${height}: all four statuses in words, 44px controls, no sideways scroll`, async ({ page }) => {
      await open(page, { width, height })
      for (const role of ROLES) {
        const row = editRole(page, role)
        await expect(row.locator('.sc-phone-code > span').first()).toHaveText(LABEL[role])
        await expect(row.locator('.sc-phone-code > span').first()).toBeInViewport({ ratio: 1 })
        await expect(row.locator('.sc-message-copy b')).toBeInViewport({ ratio: 1 })
      }
      const cut = await page.locator('.sc-phone-role .sc-message-copy > *, .sc-phone-code > span, .sc-phone-half').evaluateAll((els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1 && e.clientHeight > 0 || e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => `${e.className} "${e.textContent.slice(0, 30)}"`))
      expect(cut, 'clipped words').toEqual([])
      expect(await blocked(page, '.sc button, .sc #sc-brand')).toEqual([])
      expect(await small(page)).toEqual([])
      expect((await overflow(page)).x).toBeLessThanOrEqual(0)
    })
  }
  for (const [width, height] of [[768, 1024], [1024, 768], [1440, 900]]) {
    test(`${width}x${height}: the page does not scroll and no control is off screen`, async ({ page }) => {
      await open(page, { width, height })
      const o = await overflow(page)
      expect(o.x).toBeLessThanOrEqual(0)
      expect(o.y).toBeLessThanOrEqual(0)
      expect(await blocked(page, '.sc [data-tool-toolbar] button, .sc-colours button, .sc-bottom button, .sc-bottom input')).toEqual([])
    })
  }
  test('on a phone a toast leaves Copy CSS tappable', async ({ page }) => {
    await open(page, { width: 390, height: 664 })
    await button(page, 'Copy CSS').click()
    await expect(page.locator('.toast.show')).toBeVisible()
    await expect.poll(() => blocked(page, '.sc-phone-actions button')).toEqual([])
  })
  test('with the phone keyboard up the colour field and Done stay usable', async ({ page }) => {
    await open(page, { width: 390, height: 664 })
    await editRole(page, 'warning').click()
    await page.setViewportSize({ width: 390, height: 360 })
    const field = page.getByRole('textbox', { name: 'Warning hex' })
    await field.focus()
    await field.scrollIntoViewIfNeeded()
    await expect.poll(() => blocked(page, '#sc-code-warning, .sc-editor-head button')).toEqual([])
  })
})

test.describe('i · text pairs', () => {
  for (const width of [1440, 390]) {
    test(`20 pairs, each number agrees with its colours, at ${width}`, async ({ page }) => {
      await open(page, { width, height: 844 })
      await button(page, 'Text pairs').click()
      const dialog = page.getByRole('dialog', { name: 'Text pairs' })
      await expect(dialog).toBeVisible()
      const cells = await dialog.evaluate((host) => {
        const lum = (css) => { const [r, g, b] = css.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
        return [...host.querySelectorAll('[data-pair]')].flatMap((el) => [...el.querySelectorAll('[data-colour-sample]')].map((s) => {
          const [hi, lo] = [lum(getComputedStyle(s).color), lum(getComputedStyle(s).backgroundColor)].sort((a, b) => b - a)
          return { key: el.dataset.pair, printed: parseFloat(s.nextElementSibling.textContent), real: (hi + 0.05) / (lo + 0.05) }
        }))
      })
      expect(new Set(cells.map((c) => c.key)).size).toBe(20)
      expect(cells).toHaveLength(40)
      expect(cells.filter((c) => Math.abs(c.printed - c.real) > 0.1)).toEqual([])
      await expect(dialog.getByText('All 40 pairs pass AA.')).toBeVisible()
    })
  }
})

test.describe('j · focus and structure', () => {
  for (const width of [1440, 390]) {
    test(`menus and dialogs hold focus and hand it back at ${width}`, async ({ page }) => {
      await open(page, { width, height: 844 })
      const inside = (sel) => page.evaluate((s) => !!document.activeElement.closest(s), sel)
      await button(page, 'More').focus()
      await page.keyboard.press('Enter')
      await expect.poll(() => inside('[role="menu"]')).toBe(true)
      await page.keyboard.press('Escape')
      await expect(button(page, 'More')).toBeFocused()
      for (const name of ['Text pairs', ...(width >= 768 ? ['Preview'] : [])]) {
        await button(page, name).focus()
        await page.keyboard.press('Enter')
        await expect(page.getByRole('dialog', { name })).toBeVisible()
        for (let i = 0; i < 6; i += 1) { await page.keyboard.press('Tab'); expect(await inside('[role="dialog"]'), `${name} tab ${i}`).toBe(true) }
        await page.keyboard.press('Escape')
        await expect(button(page, name)).toBeFocused()
      }
      for (const name of ['About this page', 'Keyboard shortcuts']) {
        await menu(page, 'More', name)
        await expect(page.getByRole('dialog', { name })).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(button(page, 'More'), name).toBeFocused()
      }
    })
  }
  // A dialog hands focus back a frame after it closes. That frame is stretched here, so the wait More starts when its
  // menu closes ends inside it. A machine too slow for that finds the dialog still open then, and still passes.
  test('a dialog closed straight after the More menu hands focus to its own button, not to More', async ({ page }) => {
    await open(page)
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((done) => { setTimeout(done, ms) })
      const until = async (ready) => { for (let i = 0; i < 1000 && !ready(); i += 1) await wait(5) }
      const named = (name) => [...document.querySelectorAll('button')].find((b) => b.checkVisibility() && (b.getAttribute('aria-label') || b.textContent.trim()) === name)
      const escape = () => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      named('More').focus()
      named('More').click()
      await until(() => document.activeElement.closest('[role="menu"]'))
      escape()
      await until(() => named('More').getAttribute('aria-expanded') === 'false')
      named('Text pairs').focus()
      named('Text pairs').click()
      await until(() => document.activeElement.closest('[role="dialog"]'))
      window.requestAnimationFrame = (fn) => setTimeout(() => fn(performance.now()), 400)
      escape()
      await wait(600)
    })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Text pairs', exact: true }).filter({ visible: true })).toBeFocused()
  })
  test('one main landmark, one h1, named regions, and no focusable sample control', async ({ page }) => {
    await open(page)
    await expect(page.getByRole('main')).toHaveCount(1)
    await expect(page.getByRole('heading', { level: 1, name: 'Semantic Colour' })).toHaveCount(1)
    for (const role of ROLES) await expect(page.getByRole('region', { name: LABEL[role], exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Light orders example' })).toBeVisible()
    await expect(page.locator('.sc-sample-go:is(button, a, [tabindex]), .sc-sample-field:is(button, input, [tabindex])')).toHaveCount(0)
    await menu(page, 'More', 'Show roles')
    await expect(page.locator('.ss-fig-in')).toHaveAttribute('inert', '')
  })
  for (const plan of [null, 'free', 'pro']) {
    test(`no console error through a walk, ${plan || 'signed out'}, reduced motion`, async ({ page }) => {
      const errors = []
      page.on('console', (m) => { if (m.type() === 'error' && !m.location().url.includes('/_vercel/')) errors.push(m.text()) })
      page.on('pageerror', (e) => errors.push(e.message))
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await open(page, plan ? { plan } : {})
      await startFrom(page, 'Tailwind')
      await editRole(page, 'error').click()
      await page.keyboard.press('Escape')
      await button(page, 'Dark').click()
      for (const name of ['Text pairs', 'Preview']) { await button(page, name).click(); await expect(page.getByRole('dialog', { name })).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog', { name })).toHaveCount(0) }
      await menu(page, 'More', 'See as')
      if (plan === 'pro') await page.getByRole('menuitemradio').nth(1).click()
      else await expect(page.locator('.pg-dialog')).toBeVisible()
      await page.keyboard.press('Escape')
      expect(errors).toEqual([])
    })
  }
})

test.describe('k · the editor, the free limit and the preview scenes', () => {
  for (const width of [1440, 390]) {
    test(`closing the colour editor by Done or Escape returns focus to what opened it at ${width}`, async ({ page }) => {
      await open(page, { width, height: 844 })
      for (const way of ['Done', 'Escape']) {
        await editRole(page, 'warning').focus()
        await page.keyboard.press('Enter')
        await expect(page.locator('.sc-editor')).toBeVisible()
        if (way === 'Done') await page.locator('.sc-editor').getByRole('button', { name: 'Done' }).click()
        else await page.keyboard.press('Escape')
        await expect(page.locator('.sc-editor')).toHaveCount(0)
        await expect(editRole(page, 'warning'), way).toBeFocused()
      }
    })
  }

  test('at the free project limit the refusal stays under the field with a way to Pro, and a press outside closes', async ({ page }) => {
    const AT = '2026-09-01T09:00:00.000Z'
    const projects = Array.from({ length: 3 }, (_, i) => ({ id: `p${i}`, name: `Project ${i}`, createdAt: AT, updatedAt: AT, design: structuredClone(DEFAULT_DESIGN) }))
    await open(page, { plan: 'free', projects })
    await menu(page, 'Save or share', 'Save to a project')
    const panel = page.getByRole('dialog', { name: 'Save to a project' })
    await panel.getByRole('textbox', { name: 'Project name' }).fill('One too many')
    await panel.getByRole('button', { name: 'Save', exact: true }).click()
    const refusal = panel.getByTestId('semantic-save-refusal')
    await expect(refusal).toBeInViewport({ ratio: 1 })
    await expect(refusal.getByRole('link').or(refusal.getByRole('button')).first()).toBeVisible()
    await page.mouse.click(20, 450)
    await expect(panel).toBeHidden()
  })

  for (const width of [1440, 390]) {
    test(`every preview scene has a height and shows its text at ${width}`, async ({ page }) => {
      await open(page, { width, height: 844 })
      await button(page, width < 768 ? 'More' : 'Preview').click()
      if (width < 768) await item(page, 'Preview').click()
      const dialog = page.getByRole('dialog', { name: 'Preview' })
      for (const [name, id] of [['App screen', 'app'], ['Form', 'form'], ['States', 'states']]) {
        if (width < 768) {
          await dialog.locator('.ps-pick').click()
          await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${name}`) }).click()
        } else await dialog.getByRole('tab', { name: new RegExp(`^${name}`) }).click()
        const frame = dialog.locator('.stc-frame:not(.is-thumb)')
        await expect(frame).toHaveAttribute('data-scene', id)
        await expect.poll(async () => (await frame.boundingBox())?.height ?? 0, name).toBeGreaterThan(120)
        expect((await frame.innerText()).trim().length, name).toBeGreaterThan(20)
      }
    })
  }
})
