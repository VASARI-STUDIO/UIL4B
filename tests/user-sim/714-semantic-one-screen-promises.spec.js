// /create/semantic-color: account copies, plan changes, the preview scenes, keyboard order and small targets.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { STATE_PRESETS, INFO_PURPLE } from '../../src/data/semanticPresets.js'

const URL_PATH = '/create/semantic-color'
const ROLES = ['error', 'warning', 'success', 'info']
const LABEL = { error: 'Error', warning: 'Warning', success: 'Success', info: 'Information' }
const STEPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900']
const SET_NAMES = ['Balanced', 'Material', 'Vivid', 'Cool', 'Warm', 'Apple', 'Tailwind']
const SCENES = [['App screen', 'app'], ['Form', 'form'], ['States', 'states']]

const button = (page, name) => page.getByRole('button', { name, exact: true }).and(page.locator(':not(.pnav-dest-link)')).filter({ visible: true }).first()
const item = (page, name) => page.getByRole('menu').last().locator('[role^="menuitem"]').filter({ hasText: name }).first()
const menu = async (page, opener, ...items) => {
  await button(page, opener).click()
  for (const name of items) await item(page, name).click()
}
const isPhone = (page) => (page.viewportSize()?.width ?? 1440) < 768
const startFrom = async (page, set) => {
  if (isPhone(page)) await menu(page, 'More', 'Start from', set)
  else { await page.getByRole('button', { name: /^Start from/ }).click(); await item(page, set).click() }
}
const code = (page, role) => page.locator(`.sc-colour[aria-label="${LABEL[role]}"] .sc-copy-code`).first()
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}').states || {})
const preview = (page) => page.getByRole('dialog', { name: 'Preview' })
const frameOf = (page) => preview(page).locator('.stc-frame:not(.is-thumb)').first()

async function open(page, { width = 1440, height = 900, plan } = {}) {
  watch(page, 'a designer picking status colours')
  await page.addInitScript(() => {
    window.__clip = []
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__clip.push(t) } } })
  })
  await page.setViewportSize({ width, height })
  if (plan) await signIn(page, { plan })
  await go(page, URL_PATH)
  await expect(page.locator('.sc')).toBeVisible()
}

async function openPreview(page) {
  if (isPhone(page)) await menu(page, 'More', 'Preview')
  else await button(page, 'Preview').click()
  await expect(frameOf(page)).toBeVisible()
}

async function pickScene(page, name, id) {
  if (isPhone(page)) {
    await preview(page).locator('.ps-pick').click()
    await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${name}`) }).click()
  } else await preview(page).getByRole('tab', { name: new RegExp(`^${name}`) }).click()
  await expect(frameOf(page)).toHaveAttribute('data-scene', id)
}

/** Text and icons under their contrast floor in the open preview scene. Disabled states are exempt. */
const faintInScene = (page) => frameOf(page).evaluate(async (host) => {
  await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null)))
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
  for (const el of host.querySelectorAll('*')) {
    const icon = el.tagName === 'svg'
    if (!icon && (el.closest('svg') || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))) continue
    if (el.closest('.is-disabled, .ss-sr, .sr-only') || !el.getClientRects().length || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
    const bg = ground(icon ? el.parentElement : el)
    const [hi, lo] = [lum(over(rgba(getComputedStyle(el).color), bg)), lum(bg)].sort((a, b) => b - a)
    const ratio = (hi + 0.05) / (lo + 0.05)
    measured += 1
    if (ratio < (icon ? 2.99 : 4.49)) out.push(`${icon ? 'icon in ' : ''}${el.parentElement.className} "${el.textContent.trim().slice(0, 24)}" ${ratio.toFixed(2)}`)
  }
  return measured > 5 ? out : ['nothing measured']
})

/** Sends an account copy (Rose errors, Base 600) and, in the same task or not, picks a menu item. */
const arrive = (page, pick) => page.evaluate((label) => {
  const d = JSON.parse(localStorage.getItem('vs-current-design') || '{}')
  d.states = { ...(d.states || {}), error: 1, baseStep: '600' }
  localStorage.setItem('vs-current-design', JSON.stringify(d))
  window.dispatchEvent(new CustomEvent('vs-sync-applied', { detail: { keys: ['vs-current-design'] } }))
  if (label) [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((b) => b.textContent.trim() === label).click()
}, pick || null)
const rose = STATE_PRESETS.error[1].shades[6].toUpperCase()

test.describe('l · account copies', () => {
  test('a design that arrives from the account is shown, and the next edit keeps it', async ({ page }) => {
    await open(page, { plan: 'free' })
    await arrive(page)
    await expect(code(page, 'error')).toHaveText(rose)
    await menu(page, 'More for Success', 'Choose a hue', 'Teal')
    await expect.poll(async () => (await stored(page)).success).toBe(2)
    expect(await stored(page)).toMatchObject({ error: 1, baseStep: '600', success: 2 })
    await expect(code(page, 'error')).toHaveText(rose)
  })

  test('an edit made in the same task as an arriving copy is kept, and the writing then stops', async ({ page }) => {
    await open(page)
    await button(page, 'More for Success').click()
    await item(page, 'Choose a hue').click()
    await expect(item(page, 'Teal')).toBeVisible()
    await page.evaluate(() => {
      window.__writes = 0
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (k, v) { if (k === 'vs-current-design') window.__writes += 1; return set.call(this, k, v) }
    })
    await arrive(page, 'Teal')
    await expect.poll(async () => (await stored(page)).success).toBe(2)
    await page.waitForTimeout(600) // long enough for two effects swapping values to show
    const first = await page.evaluate(() => window.__writes)
    await page.waitForTimeout(600)
    expect(await page.evaluate(() => window.__writes) - first).toBe(0)
    await expect(code(page, 'success')).toHaveText(STATE_PRESETS.success[2].shades[5].toUpperCase())
  })
})

test.describe('m · a plan that changes, and trials that overlap', () => {
  const filter = (page) => page.locator('.sc-board').evaluate((el) => getComputedStyle(el).filter)

  test('two views tried before the Pro window loads are both undone by closing it', async ({ page }) => {
    let release
    const held = new Promise((resolve) => { release = resolve })
    let asked = 0
    await page.context().route('**/assets/ProUpgradeModal-*', async (route) => { asked += 1; await held; await route.continue() })
    await open(page, { plan: 'free' })
    await menu(page, 'More', 'See as')
    await expect.poll(() => filter(page)).not.toBe('none')
    await menu(page, 'More', 'Both themes')
    await expect(page.locator('.sc-orders')).toHaveCount(2)
    await expect.poll(() => asked).toBeGreaterThan(0)
    await expect(page.locator('.pg-dialog')).toHaveCount(0)
    release()
    await expect(page.locator('.pg-dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.pg-dialog')).toHaveCount(0)
    await expect(page.locator('.sc-orders')).toHaveCount(1)
    expect(await filter(page)).toBe('none')
  })

  test('Pro views are dropped when the viewer stops being Pro, and See as is said once', async ({ page }) => {
    await open(page, { plan: 'pro' })
    await button(page, 'More').click()
    await item(page, 'See as').click()
    await item(page, 'Green-weak').click()
    await expect(page.locator('.sc-summary')).toContainText(/green-weak/i)
    await expect(page.getByRole('status').filter({ hasText: /green-weak/i })).toHaveCount(1)
    await menu(page, 'More', 'Both themes')
    await expect(page.locator('.sc-orders')).toHaveCount(2)
    expect(await filter(page)).not.toBe('none')
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
    await expect(page.locator('.sc-orders')).toHaveCount(1)
    expect(await filter(page)).toBe('none')
    await expect(page.locator('.sc-summary')).not.toContainText(/green-weak/i)
  })
})

test.describe('n · the preview scenes', () => {
  for (const theme of ['light', 'dark']) {
    test(`every text and icon in every scene clears its floor, every set and both Information hues, ${theme} page`, async ({ page }) => {
      test.setTimeout(240000)
      await page.addInitScript((t) => localStorage.setItem('vs-t', t), theme)
      await open(page)
      const out = []
      for (const hue of ['Blue', 'Purple']) {
        await menu(page, 'More for Information', 'Choose a hue', hue)
        for (const set of SET_NAMES) {
          await startFrom(page, set)
          for (const mode of ['Light', 'Dark']) {
            await button(page, mode).click()
            await openPreview(page)
            await expect(frameOf(page)).toHaveAttribute('data-theme', mode.toLowerCase())
            for (const [name, id] of SCENES) {
              await pickScene(page, name, id)
              out.push(...(await faintInScene(page)).map((x) => `${hue} ${set} ${mode} ${name}: ${x}`))
            }
            await page.keyboard.press('Escape')
            await expect(preview(page)).toHaveCount(0)
          }
        }
      }
      expect([...new Set(out)]).toEqual([])
    })
  }

  test('each scene carries the chosen colours, paints its roles, and says its measured result', async ({ page }) => {
    await open(page)
    await startFrom(page, 'Vivid')
    const codes = {}
    for (const role of ROLES) codes[role] = (await code(page, role).textContent()).trim().toLowerCase()
    await openPreview(page)
    const shapes = new Set()
    for (const [name, id] of SCENES) {
      await pickScene(page, name, id)
      const read = await frameOf(page).evaluate((f, roles) => {
        const probe = document.createElement('i'); f.appendChild(probe)
        const rgb = (c) => { probe.style.color = c; return getComputedStyle(probe).color }
        const used = new Set()
        for (const el of f.querySelectorAll('*')) { if (el === probe) continue; const cs = getComputedStyle(el); for (const c of [cs.color, cs.backgroundColor, cs.borderTopColor, cs.borderLeftColor]) used.add(c) }
        const out = Object.fromEntries(roles.map((r) => {
          const v = (p) => f.style.getPropertyValue(p + r).trim().toLowerCase()
          return [r, { fill: v('--b-'), text: v('--t-'), icon: v('--ic-'), painted: ['--w-', '--t-', '--ic-', '--b-'].some((p) => v(p) && used.has(rgb(v(p)))) }]
        }))
        probe.remove()
        return { roles: out, size: f.querySelectorAll('*').length }
      }, ROLES)
      shapes.add(read.size)
      for (const role of ROLES) {
        const ramp = STATE_PRESETS[role].flatMap((p) => p.shades.map((h) => h.toLowerCase()))
        expect(read.roles[role].fill, `${name} ${role} fill is the Base colour on the page`).toBe(codes[role])
        expect(ramp, `${name} ${role} text`).toContain(read.roles[role].text)
        expect(ramp, `${name} ${role} icon`).toContain(read.roles[role].icon)
        // The Form scene has no success element.
        if (!(id === 'form' && role === 'success')) expect(read.roles[role].painted, `${name} paints ${role}`).toBe(true)
      }
    }
    expect(shapes.size, 'each scene has its own layout').toBe(SCENES.length)
    await pickScene(page, ...SCENES[0])
    const figure = preview(page).getByRole('img', { name: /App screen scene/ })
    for (const role of ROLES) await expect(figure).toHaveAccessibleDescription(new RegExp(`${LABEL[role]}: lowest pair \\d+(\\.\\d)?:1, (all pass|\\d+ to fix)`))
  })

  for (const [width, height] of [[768, 1024], [820, 1180], [1024, 768], [390, 844], [320, 568]]) {
    test(`every scene draws its text at 11px or more at ${width}x${height}`, async ({ page }) => {
      await open(page, { width, height })
      await openPreview(page)
      for (const [name, id] of SCENES) {
        await pickScene(page, name, id)
        await expect.poll(() => frameOf(page).evaluate((f) => {
          const scale = f.getBoundingClientRect().width / f.offsetWidth
          const sizes = [...f.querySelectorAll('*')].filter((el) => !el.closest('.ss-sr, .sr-only') && el.getBoundingClientRect().height > 1 && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
            .map((el) => parseFloat(getComputedStyle(el).fontSize) * scale)
          return sizes.length ? Math.min(...sizes) : 0
        }), name).toBeGreaterThanOrEqual(10.95)
      }
    })
  }

  // Every element of the preview panes that can scroll, with where it is.
  const scrollers = (page, to) => preview(page).locator('.ps-panes').evaluate((panes, move) => [panes, ...panes.querySelectorAll('*')]
    .filter((el) => el.scrollHeight > el.clientHeight + 8 && /auto|scroll/.test(getComputedStyle(el).overflowY))
    .map((el) => { if (move === 'end') el.scrollTop = el.scrollHeight; if (move === 'mid') el.scrollTop = 40; return Math.round(el.scrollTop) }), to || null)

  test('on a short phone another scene opens at its top, and a light or dark switch keeps the place', async ({ page }) => {
    await open(page, { width: 320, height: 480 })
    await openPreview(page)
    let scrolled = 0
    for (const [from, to] of [[SCENES[1], SCENES[2]], [SCENES[2], SCENES[0]], [SCENES[0], SCENES[1]]]) {
      await pickScene(page, ...from)
      const at = await scrollers(page, 'mid')
      if (at.some((y) => y > 0)) {
        scrolled += 1
        await preview(page).getByRole('button', { name: 'Dark', exact: true }).click()
        await expect.poll(() => scrollers(page), `${from[0]} keeps its place`).toEqual(at)
        await preview(page).getByRole('button', { name: 'Light', exact: true }).click()
        await pickScene(page, ...to)
        expect((await scrollers(page)).filter((y) => y > 0), `${to[0]} opens at its top`).toEqual([])
      }
    }
    expect(scrolled, 'at least one scene is long enough to scroll').toBeGreaterThan(0)
  })

  for (const [width, height] of [[320, 568], [390, 600]]) {
    test(`at the end of a scroll a scene leaves no empty band above the footer at ${width}x${height}`, async ({ page }) => {
      await open(page, { width, height })
      await openPreview(page)
      for (const [name, id] of SCENES) {
        await pickScene(page, name, id)
        if (!(await scrollers(page, 'end')).length) continue
        // A "More below" strip leaves just after the last pixel is reached, so
        // the gap is read until it settles.
        await expect.poll(async () => {
          await scrollers(page, 'end')
          return preview(page).evaluate((host) => {
            const f = host.querySelector('.stc-frame:not(.is-thumb)')
            const foot = Math.max(...[...f.querySelectorAll('*')].filter((c) => !c.closest('.ss-sr, .sr-only') && !c.children.length).map((c) => c.getBoundingClientRect().bottom))
            return host.querySelector('.ps-info').getBoundingClientRect().top - foot
          })
        }, `${name}: blank under the content`).toBeLessThanOrEqual(40)
      }
    })
  }

  test('on a phone the footer holds one status line, keeps its height, and does not run into the dock', async ({ page }) => {
    await open(page, { width: 390, height: 664 })
    await openPreview(page)
    const info = preview(page).locator('.ps-info')
    await expect(preview(page).getByRole('status')).toHaveCount(1)
    const heights = new Set()
    for (const [name, id] of SCENES) {
      await pickScene(page, name, id)
      heights.add(Math.round((await info.boundingBox()).height))
    }
    expect([...heights]).toHaveLength(1)
    const boxes = await preview(page).evaluate((host) => {
      const r = (el) => el.getBoundingClientRect()
      const info = host.querySelector('.ps-info')
      const texts = [...info.children].map(r).filter((b) => b.width > 1)
      return {
        overlap: texts.filter((a, i) => texts.some((b, j) => i < j && a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1)).length,
        underDock: r(info).bottom - r(host.querySelector('.ps-dock')).top,
        small: [...host.querySelectorAll('.ps-dock button, .ps-head button')].filter((b) => r(b).width < 43.5 || r(b).height < 43.5).map((b) => b.textContent || b.getAttribute('aria-label')),
      }
    })
    expect(boxes.overlap, 'footer words over each other').toBe(0)
    expect(boxes.underDock).toBeLessThanOrEqual(1)
    expect(boxes.small).toEqual([])
  })
})

test.describe('o · keyboard order and small targets', () => {
  test('Tab runs the toolbar, then each colour in turn, then Your colour, each with a focus ring', async ({ page }) => {
    await open(page)
    await button(page, 'Light').focus()
    const walked = []
    const bare = []
    for (let i = 0; i < 40; i += 1) {
      const stop = await page.evaluate(() => {
        const el = document.activeElement
        const s = getComputedStyle(el)
        return { name: el.getAttribute('aria-label') || el.labels?.[0]?.textContent.trim() || el.textContent.trim().replace(/\s+/g, ' ').slice(0, 30), id: el.id, ring: [s, getComputedStyle(el, '::after'), getComputedStyle(el.parentElement), getComputedStyle(el.parentElement.parentElement)].some((c) => c.outlineStyle !== 'none' || c.boxShadow !== 'none') }
      })
      walked.push(stop.id?.startsWith('sc-edit-') ? stop.id : stop.name)
      if (i > 0 && !stop.ring) bare.push(stop.name)
      if (stop.name === 'Your colour') break
      await page.keyboard.press('Tab')
    }
    const at = (name) => walked.findIndex((w) => w === name || w.startsWith(name))
    const order = ['Light', 'Dark', 'Start from', 'Undo', 'Redo', 'Text pairs', 'Save or share', 'More', 'Preview', 'Copy CSS', 'sc-edit-error', 'More for Error', 'sc-edit-warning', 'sc-edit-success', 'sc-edit-info', 'More for Information', 'Your colour'].map(at)
    expect(order, walked.join(' | ')).toEqual([...order].sort((a, b) => a - b))
    expect(order, walked.join(' | ')).not.toContain(-1)
    expect(bare, 'stops with no focus ring').toEqual([])
  })

  const under24 = (page) => page.locator('.sc').evaluate((host) => {
    const all = [...host.querySelectorAll('button, input, a[href]')].filter((el) => el.checkVisibility({ visibilityProperty: true }) && !el.closest('.sr-only'))
    if (all.length < 6) return ['nothing to measure']
    return all.map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.width > 1 && (r.width < 23.5 || r.height < 23.5))
      .map(({ el, r }) => `${el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30) || el.type} ${Math.round(r.width)}x${Math.round(r.height)}`)
  })
  for (const width of [320, 390, 430, 768, 1024, 1097, 1120, 1136, 1280, 1440, 1920]) {
    test(`no target under 24px at ${width}, at rest and with a colour being edited`, async ({ page }) => {
      await open(page, { width, height: width < 768 ? 844 : 800 })
      expect(await under24(page)).toEqual([])
      await page.locator('#sc-edit-success').click()
      await expect(page.locator('.sc-editor')).toBeVisible()
      expect(await under24(page)).toEqual([])
    })
  }

  for (const width of [320, 360, 390, 768, 1024, 1280, 1440]) {
    test(`the toolbar is one row at ${width}`, async ({ page }) => {
      await open(page, { width, height: 900 })
      const tops = await page.getByRole('group', { name: 'Semantic Colour actions' }).getByRole('button').evaluateAll((els) => els.filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.top + r.height / 2) }))
      expect(tops.length).toBeGreaterThanOrEqual(width < 768 ? 5 : 8)
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2)
    })
  }

  test('Copy all shades copies the ten steps of one role, in order', async ({ page }) => {
    await open(page)
    await menu(page, 'More for Warning', 'Copy all shades')
    const text = await page.evaluate(() => window.__clip.at(-1))
    expect(text.match(/--[a-z0-9-]+(?=:)/g)).toEqual(STEPS.map((s) => `--color-warning-${s}`))
  })

  test('a set picked while Information is Purple uses its own purple, and keeps its name', async ({ page }) => {
    await open(page)
    await menu(page, 'More for Information', 'Choose a hue', 'Purple')
    for (const [set, index] of [['Cool', 0], ['Tailwind', 5], ['Balanced', 0]]) {
      await startFrom(page, set)
      await expect(code(page, 'info')).toHaveText(INFO_PURPLE[index].shades[5].toUpperCase())
      await expect(page.getByRole('button', { name: /^Start from/ })).toContainText(set)
    }
  })

  test('choosing Custom again keeps the typed hue, and each refused value stays in the field and says why', async ({ page }) => {
    await open(page)
    await page.locator('#sc-edit-success').click()
    const field = page.getByRole('textbox', { name: 'Success hex' })
    await field.fill('#14B8A6')
    await field.press('Enter')
    const typed = await field.inputValue()
    for (let i = 0; i < 2; i += 1) {
      await menu(page, 'More for Success', 'Source', 'Custom')
      await expect(field, 'Custom keeps the typed hue').toHaveValue(typed)
    }
    for (const [raw, words] of [['#FFFFFF', /grey/i], ['gray', /grey|no hue/i], ['transparent', /solid colour/i], ['banana', /Try #/]]) {
      await field.fill(raw)
      await field.press('Enter')
      await expect(field, raw).toHaveAccessibleDescription(words)
      await expect(field, raw).toHaveValue(raw)
      await expect(code(page, 'success'), 'a refused value changes nothing').toHaveText(typed)
    }
  })

  test('Copy CSS is the only filled control on the page, in both site themes', async ({ page }) => {
    for (const theme of ['light', 'dark']) {
      await page.addInitScript((t) => localStorage.setItem('vs-t', t), theme)
      await open(page)
      const filled = await page.locator('.sc button').evaluateAll((els) => {
        const fill = (e) => getComputedStyle(e).backgroundColor
        const accent = fill(els.find((e) => e.textContent.trim().startsWith('Copy CSS')))
        return els.filter((e) => e.checkVisibility() && fill(e) === accent).map((e) => e.textContent.trim())
      })
      expect(filled, theme).toHaveLength(1)
    }
  })

  test('no chosen control marks itself with one odd-coloured left edge', async ({ page }) => {
    await open(page)
    await page.locator('#sc-edit-success').click()
    const odd = await page.locator('.sc [aria-pressed="true"], .sc [data-selected]').evaluateAll((els) => ({
      n: els.length,
      bad: els.filter((e) => { const s = getComputedStyle(e); return parseFloat(s.borderLeftWidth) > 0 && s.borderLeftColor !== s.borderTopColor }).map((e) => e.className),
    }))
    expect(odd.n).toBeGreaterThan(0)
    expect(odd.bad).toEqual([])
  })

  test('each ratio in Text pairs is spoken once', async ({ page }) => {
    await open(page)
    await button(page, 'Text pairs').click()
    const counts = await page.getByRole('dialog', { name: 'Text pairs' }).locator('[data-colour-sample]').evaluateAll((els) => els.map((sample) => {
      const cell = sample.parentElement.cloneNode(true)
      cell.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove())
      return (cell.textContent.match(/\d+(\.\d)?:1/g) || []).length
    }))
    expect(counts.length).toBeGreaterThan(0)
    expect(counts.filter((n) => n !== 1), 'cells that say their ratio other than once').toEqual([])
  })
})

test.describe('p · phone menus and the bars below', () => {
  test('every starting set can be reached and picked from the phone menu on the smallest screen', async ({ page }) => {
    await open(page, { width: 320, height: 568 })
    for (const set of SET_NAMES) {
      await menu(page, 'More', 'Start from')
      const row = item(page, set)
      await row.scrollIntoViewIfNeeded()
      await expect(row).toBeInViewport({ ratio: 1 })
      await row.click()
      await expect(page.locator('#sc-edit-error')).toContainText(STATE_PRESETS.error[[0, 4, 1, 2, 0, 3, 5][SET_NAMES.indexOf(set)]].shades[5].toUpperCase())
    }
  })

  for (const name of ['Start from', 'Base step']) {
    test(`phone ${name}: Escape or Back closes the sheet and returns to More`, async ({ page }) => {
      await open(page, { width: 390, height: 664 })
      for (const way of ['Escape', 'Back']) {
        await button(page, 'More').focus()
        await page.keyboard.press('Enter')
        await item(page, name).press('Enter')
        await expect(page.getByRole('menu').last()).toBeVisible()
        if (way === 'Escape') await page.keyboard.press('Escape'); else await page.goBack()
        await expect(page.getByRole('menu')).toHaveCount(0)
        await expect(button(page, 'More'), way).toBeFocused()
        expect(new URL(page.url()).pathname).toBe(URL_PATH)
      }
    })
  }

  test('on a computer Start from is a menu that is not modal and closes when Tab leaves it', async ({ page }) => {
    await open(page)
    const opener = page.getByRole('button', { name: /^Start from/ })
    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('menu')).toBeVisible()
    await expect(page.locator('[aria-modal="true"]')).toHaveCount(0)
    await page.keyboard.press('Tab')
    await expect(page.getByRole('menu')).toHaveCount(0)
  })

  for (const [width, height] of [[360, 640], [390, 844]]) {
    test.describe(`touch ${width}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })
    test(`at ${width} the action row sits above the tab bar, and the site menu covers it`, async ({ page }) => {
      await open(page, { width, height })
      const nav = page.getByRole('navigation', { name: 'App sections' })
      const row = page.locator('.sc-phone-actions')
      const tab = await nav.boundingBox()
      const at = await row.boundingBox()
      expect(at.y + at.height).toBeLessThanOrEqual(tab.y + 1)
      await nav.getByRole('button', { name: 'You' }).click()
      await expect.poll(() => row.locator('button').evaluateAll((els) => els.filter((el) => { const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return hit === el || el.contains(hit) }).length)).toBe(0)
    })
    })
  }
})

test.describe('q · windows, sources and the scene picker', () => {
  test('the intro is not on the page until About this page is opened', async ({ page }) => {
    await open(page)
    const about = page.getByRole('dialog', { name: 'About this page' })
    await menu(page, 'More', 'About this page')
    const intro = (await about.locator('p').first().innerText()).trim()
    expect(intro.length).toBeGreaterThan(30)
    await page.keyboard.press('Escape')
    await expect(page.locator('.sc')).not.toContainText(intro)
  })

  // A role's colour comes from one hue (Choose a hue) or one source (Source), so
  // across the two menus exactly one entry is ticked.
  test('each colour marks which hue or source is on, and it follows a change', async ({ page }) => {
    await open(page)
    const on = async () => {
      const ticked = []
      for (const list of ['Choose a hue', 'Source']) {
        await menu(page, 'More for Error', list)
        const open_ = page.getByRole('menu').last()
        await expect(open_.getByRole('menuitemradio').first()).toBeVisible()
        for (const name of await open_.locator('[aria-checked="true"]').allInnerTexts()) ticked.push(`${list}: ${name.trim()}`)
        await page.keyboard.press('Escape')
        await expect(page.getByRole('menu')).toHaveCount(0)
      }
      return ticked
    }
    await expect.poll(on).toEqual(['Choose a hue: Red', 'Source: UI L4B'])
    await startFrom(page, 'Tailwind')
    await expect.poll(on).toEqual(['Source: Tailwind'])
  })
  test('the colour picker button paints the role colour, and the hue slider names it', async ({ page }) => {
    await open(page)
    await page.locator('#sc-edit-success').click()
    const hex = await page.getByRole('textbox', { name: 'Success hex' }).inputValue()
    const rgb = `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`
    const paints = await page.getByRole('button', { name: 'Success colour' }).evaluate((el) => [el, ...el.querySelectorAll('*')].map((n) => getComputedStyle(n).backgroundColor))
    expect(paints).toContain(rgb)
    const slider = page.locator('#sc-hue-success')
    await expect(slider).toHaveAttribute('aria-valuetext', /^[A-Z][a-z]+( [a-z]+)?$/)
    await expect(page.locator('.sc-hue output')).not.toContainText(/\d/)
  })

  test('Both themes shows a light and a dark scene in Preview', async ({ page }) => {
    for (const width of [1440, 390]) {
      await open(page, { width, height: 844, plan: 'pro' })
      await menu(page, 'More', 'Both themes')
      await page.keyboard.press('Escape')
      await expect(page.getByRole('menu')).toHaveCount(0)
      await openPreview(page)
      const frames = preview(page).locator('.stc-frame:not(.is-thumb)')
      await expect(frames).toHaveCount(2)
      expect(await frames.evaluateAll((els) => els.map((e) => e.dataset.theme))).toEqual(['light', 'dark'])
      for (const f of await frames.all()) expect((await f.boundingBox()).height).toBeGreaterThan(80)
    }
  })

  for (const width of [360, 390, 430]) {
    test(`the phone preview reads every scene name in full at ${width}`, async ({ page }) => {
      await open(page, { width, height: 780 })
      await openPreview(page)
      for (const [name, id] of SCENES) {
        await pickScene(page, name, id)
        const label = preview(page).locator('.ps-pick-n')
        await expect(label).toContainText(name)
        const shown = await label.evaluate((e, word) => {
          const text = document.createTreeWalker(e, NodeFilter.SHOW_TEXT).nextNode()
          const range = document.createRange()
          range.setStart(text, 0); range.setEnd(text, word.length)
          return range.getBoundingClientRect().right - e.getBoundingClientRect().right
        }, name)
        expect(shown, `${name}: cut off by this many px`).toBeLessThanOrEqual(1)
      }
    })
  }

  test('Text pairs shows the four colours across from 768, and a list on a phone', async ({ page }) => {
    for (const [width, grid] of [[768, true], [390, false]]) {
      await open(page, { width, height: 900 })
      if (width < 768) await page.locator('#sc-edit-error').click()
      if (width < 768) await menu(page, 'More', 'Text pairs')
      else {
        const direct = button(page, 'Text pairs')
        if (await direct.count()) await direct.click()
        else await menu(page, 'More', 'Text pairs')
      }
      const dialog = page.getByRole('dialog', { name: 'Text pairs' })
      await expect(dialog).toBeVisible()
      await expect(dialog.locator('.sc-pair-grid')).toHaveCount(grid ? 1 : 0)
    }
  })
})

test.describe('r · refused codes, menus that say what they do, and saving from signed out', () => {
  for (const [name, openField] of [['Your colour', async () => {}], ['Success hex', (page) => page.locator('#sc-edit-success').click()]]) {
    test(`${name}: a refused code stays to be put right, and goes when the colour changes`, async ({ page }) => {
      await open(page)
      await openField(page)
      const field = page.getByRole('textbox', { name })
      const start = await field.inputValue()
      await field.fill(name === 'Your colour' ? '#d92d20' : '#0a8a50')
      await field.press('Enter')
      const next = await field.inputValue()
      expect(next).not.toBe(start)
      await field.fill('bad!')
      await field.press('Enter')
      await expect(field).toHaveValue('bad!')
      await expect(field).toHaveAttribute('aria-invalid', 'true')
      if (name !== 'Your colour') await expect(code(page, 'success')).toHaveText(next)
      await button(page, 'Undo').click()
      await expect(field).toHaveValue(start)
      await expect(field).not.toHaveAttribute('aria-invalid', 'true')
    })
  }

  test('the picker for a role offers that role\'s own colours and says only the hue is used', async ({ page }) => {
    await open(page)
    await page.locator('#sc-edit-warning').click()
    await page.getByRole('button', { name: /^Warning colour/ }).first().click()
    const sheet = page.locator('.sc-picker-sheet')
    await expect(sheet).toContainText('Only the hue is kept. We set the shade.')
    // Named by colour, and once each: Material's orange looks the same as Apple's, so only one is offered.
    const at = (name) => STATE_PRESETS.warning.find((p) => p.name === name).shades[STEPS.indexOf('500')].toLowerCase()
    const named = [['Amber', 'Amber'], ['Yellow', 'Yellow'], ['Orange', 'Orange'], ['Tangerine', 'Apple']].map(([shown, set]) => `${shown}, ${at(set)}`)
    const offered = await sheet.getByRole('listbox', { name: 'Preset colours' }).getByRole('option').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
    expect(offered).toEqual(named)
  })

  test('Reset this colour waits for a change, and puts that colour back', async ({ page }) => {
    await open(page)
    const start = await code(page, 'error').textContent()
    await button(page, 'More for Error').click()
    await expect(item(page, 'Reset this colour')).toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Escape')
    await menu(page, 'More for Error', 'Source', 'Apple')
    await expect(code(page, 'error')).not.toHaveText(start)
    await menu(page, 'More for Error', 'Reset this colour')
    await expect(code(page, 'error')).toHaveText(start)
  })

  test('signed out, Save to a project asks for an account, and closing that leaves the colours', async ({ page }) => {
    await open(page)
    await startFrom(page, 'Vivid')
    const kept = await code(page, 'error').textContent()
    await menu(page, 'Save or share', 'Save to a project')
    const ask = page.getByRole('dialog').filter({ hasText: 'save these colours to a project' })
    await expect(ask).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(ask).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: 'Save to a project' })).toHaveCount(0)
    await expect(code(page, 'error')).toHaveText(kept)
  })

  test('Preview: the late part has one warning mark, and States runs in the page\'s own order', async ({ page }) => {
    await open(page)
    await openPreview(page)
    const late = frameOf(page).locator('.ss-tr').filter({ hasText: 'Cargo bike' })
    await expect(late.locator('svg')).toHaveCount(1)
    await expect(late).toContainText('See part')
    await pickScene(page, 'States', 'states')
    expect(await frameOf(page).locator('.sc-sm-id b').allInnerTexts()).toEqual(ROLES.map((r) => LABEL[r]))
  })

  test.describe('on a touch phone', () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })
    test('Both themes names each colour once, beside its light and its dark message', async ({ page }) => {
      await open(page, { width: 390, height: 664, plan: 'pro' })
      await menu(page, 'More', 'Both themes')
      for (const mode of ['Light', 'Dark']) await expect(button(page, mode)).toHaveAttribute('aria-pressed', 'true')
      for (const role of ROLES) {
        const row = page.locator(`#sc-edit-${role}`)
        expect((await row.innerText()).split(LABEL[role]).length - 1, `${role} is named`).toBe(1)
        expect(await row.locator('.sc-phone-mode').allInnerTexts()).toEqual(['Light', 'Dark'])
      }
      await button(page, 'Light').click()
      await expect(page.locator('.sc-phone-mode')).toHaveCount(0)
      await expect(button(page, 'Dark')).toHaveAttribute('aria-pressed', 'false')
    })
    test('More leaves out keyboard shortcuts, and marks the rows that open another menu', async ({ page }) => {
      await open(page, { width: 390, height: 664 })
      await button(page, 'More').click()
      await expect(item(page, 'About this page')).toBeVisible()
      await expect(page.getByRole('menu').last().getByText('Keyboard shortcuts')).toHaveCount(0)
      const marked = await page.getByRole('menu').last().locator('[role^="menuitem"]').evaluateAll((els) => els.filter((e) => e.querySelector('.sc-row-opens svg')).map((e) => e.querySelector('.v3m-l').textContent))
      expect(marked).toEqual(['Start from', 'Base step'])
    })
  })
})

test.describe('s · menus and panels sit with what opened them', () => {
  test('a colour\'s menu is titled with the colour and outlines it, while another is being edited', async ({ page }) => {
    await open(page)
    await page.locator('#sc-edit-error').click()
    await button(page, 'More for Warning').click()
    await expect(page.getByRole('menu').last()).toContainText('Warning')
    await expect(item(page, 'Edit colour')).toBeVisible()
    await expect(page.locator('.sc-colour[data-selected]')).toHaveCount(1)
    await expect(page.locator('.sc-colour[data-selected]')).toHaveAttribute('aria-label', 'Warning')
    await page.keyboard.press('Escape')
    await expect(page.locator('.sc-colour[data-selected]')).toHaveAttribute('aria-label', 'Error')
  })

  test('the saved-projects panel lines up under Save or share', async ({ page }) => {
    await open(page, { width: 1024, height: 768, plan: 'pro' })
    const opener = await button(page, 'Save or share').boundingBox()
    await menu(page, 'Save or share', 'Save to a project')
    const panel = page.getByRole('dialog', { name: 'Save to a project' })
    await expect(panel).toBeVisible()
    const box = await panel.boundingBox()
    expect(Math.abs(box.x + box.width - (opener.x + opener.width))).toBeLessThanOrEqual(2)
  })

  test('See as says which colour blindness and theme it shows, and Turn off ends it', async ({ page }) => {
    await open(page, { plan: 'pro' })
    await menu(page, 'More', 'See as colour-blind', 'Red-weak')
    const line = page.locator('.sc-summary')
    await expect(line).toContainText('With red-weak colour blindness, success and error look alike')
    await expect(line).toContainText('in light mode')
    await button(page, 'Turn off').click()
    await expect(line).not.toContainText('colour blindness')
    await expect(page.locator('.sc-board')).toHaveCSS('filter', 'none')
  })

  test.describe('on a small touch phone', () => {
    test.use({ viewport: { width: 390, height: 600 }, hasTouch: true, isMobile: true })
    test('with roles shown, no message is cut in half above More below', async ({ page }) => {
      await open(page, { width: 390, height: 600 })
      await openPreview(page)
      await preview(page).getByRole('button', { name: 'Show roles' }).click()
      await expect.poll(() => preview(page).evaluate((d) => {
        const stage = d.querySelector('.tp-stage')
        const trim = Number((getComputedStyle(stage).clipPath.match(/inset\(0px 0px ([\d.]+)px/) || [])[1] || 0)
        const edge = stage.getBoundingClientRect().bottom - trim
        return [...stage.querySelectorAll('.ss-msg')].filter((m) => { const b = m.getBoundingClientRect(); return b.top < edge - 1 && b.bottom > edge + 1 }).length
      })).toBe(0)
    })
  })
})

test.describe('t · steady strip, and your colour in the Preview', () => {
  test('the line that names a close colour opens that colour', async ({ page }) => {
    await open(page)
    const link = page.locator('.sc-summary button')
    await expect(link).toHaveText('Information')
    await link.click()
    await expect(page.getByLabel('Information hex')).toBeVisible()
  })

  for (const [width, height] of [[768, 1024], [1024, 768], [1440, 900]]) {
    test(`editing a colour keeps the strip in place, and the picker rests above the strip, at ${width}`, async ({ page }) => {
      await open(page, { width, height })
      const strip = () => page.locator('.sc-bottom').evaluate((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)] })
      const rest = await strip()
      await page.locator('#sc-edit-success').click()
      await expect(page.getByLabel('Success hex')).toBeVisible()
      expect(await strip(), 'while editing').toEqual(rest)
      const done = page.getByRole('button', { name: 'Done', exact: true })
      const right = () => done.evaluate((el) => Math.round(el.getBoundingClientRect().right))
      const at = await right()
      await page.getByRole('button', { name: 'Success colour' }).click()
      const sheet = page.locator('.sc-picker-sheet')
      await expect(sheet).toBeVisible()
      expect(await strip(), 'with the picker open').toEqual(rest)
      expect(await right(), 'Done stays put').toBe(at)
      await expect.poll(() => sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(rest[0] - 8)
    })
  }

  test('the Preview fills its main button with your colour', async ({ page }) => {
    await open(page)
    await page.getByLabel('Your colour').first().fill('#7A1FA2')
    await page.getByRole('button', { name: 'Preview', exact: true }).first().click()
    await expect(page.locator('.sc-preview-dialog .ss-btn--main')).toHaveCSS('background-color', 'rgb(122, 31, 162)')
  })

  test.describe('on a small touch phone', () => {
    test.use({ viewport: { width: 390, height: 600 }, hasTouch: true, isMobile: true })
    test('every Preview screen fits whole, one after another, with no "More below"', async ({ page }) => {
      await open(page, { width: 390, height: 600 })
      await openPreview(page)
      for (const [name, id] of SCENES) {
        await pickScene(page, name, id)
        const stage = preview(page).locator('.tp-stage').first()
        await expect.poll(() => stage.evaluate((el) => el.scrollHeight - el.clientHeight), `${name} runs over`).toBeLessThanOrEqual(1)
        await expect(preview(page).getByRole('button', { name: 'Scroll the preview down' })).toHaveCount(0)
        await expect.poll(() => stage.evaluate((el) => el.style.clipPath), `${name} is trimmed`).toBe('')
      }
    })
  })
  for (const [width, height] of [[320, 568], [390, 600], [390, 664]]) {
    test.describe(`the four colours on a ${width}x${height} phone`, () => {
      test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })
      test('get at least half of the screen', async ({ page }) => {
        await open(page, { width, height })
        const share = await page.locator('.sc-phone-role').evaluateAll((els) => (Math.max(...els.map((e) => e.getBoundingClientRect().bottom)) - Math.min(...els.map((e) => e.getBoundingClientRect().top))) / window.innerHeight)
        expect(share).toBeGreaterThanOrEqual(0.5)
      })
    })
  }
  // Some systems round every letter up to a whole pixel, so the same words come out wider. A little letter spacing copies that.
  // Linux already draws them about this much wider, so only the other systems are widened.
  const WIDER = process.platform === 'linux' ? '/* drawn wider already */' : '.sc *, .sc-preview-dialog * { letter-spacing: 0.4px !important }'
  for (const touch of [false, true]) {
    test.describe(`words drawn wider, ${touch ? 'touch' : 'mouse'}`, () => {
      test.use({ viewport: { width: 768, height: 1024 }, hasTouch: touch, isMobile: touch })
      test('the toolbar keeps to one row at 768', async ({ page }) => {
        await open(page, { width: 768, height: 1024 })
        await page.addStyleTag({ content: WIDER })
        const middles = await page.locator('.sc .tf-bar').evaluate((bar) => [...bar.children].filter((e) => e.getBoundingClientRect().height).map((e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2 }))
        expect(Math.max(...middles) - Math.min(...middles)).toBeLessThanOrEqual(2)
      })
    })
  }
  for (const height of [600, 664]) {
    test.describe(`words drawn wider on a 390x${height} phone`, () => {
      test.use({ viewport: { width: 390, height }, hasTouch: true, isMobile: true })
      test('the App screen still fits whole', async ({ page }) => {
        await open(page, { width: 390, height })
        await page.addStyleTag({ content: WIDER })
        await openPreview(page)
        const stage = preview(page).locator('.tp-stage').first()
        await expect.poll(() => stage.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
      })
    })
  }
})

// A phone set to larger text enlarges the words without telling the page. This doubles each element's text once, as it appears.
test.describe('text at 200% on a phone', () => {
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
  // Words or controls past either edge of the screen, or cut inside their own box.
  const lost = (root) => root.evaluate((el) => [...el.querySelectorAll('*')].filter((e) => {
    const r = e.getBoundingClientRect()
    if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden' || e.closest('svg, thead, .sr-only, .stc-sr, .ss-sr, .sc-text-probe')) return false
    const words = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    return ((words || e.matches('button, input, a')) && (r.right > innerWidth + 1 || r.left < -1)) || ((words || e.matches('input')) && e.clientWidth && e.scrollWidth > e.clientWidth + 2)
  }).map((e) => `${e.className || e.tagName}: ${(e.textContent || e.value || '').trim().slice(0, 24)}`))
  const windows = {
    'Text pairs': async (page) => { await button(page, 'Text pairs').click(); return page.getByRole('dialog', { name: 'Text pairs' }) },
    'More': async (page) => { await button(page, 'More').click(); return page.getByRole('menu').last() },
    'Start from': async (page) => { await menu(page, 'More', 'Start from'); return page.getByRole('menu').last() },
    'Save or share': async (page) => { await button(page, 'Save or share').click(); return page.getByRole('menu').last() },
    'Preview': async (page) => { await menu(page, 'More', 'Preview'); return preview(page) },
    'Preview, Form': async (page) => { await menu(page, 'More', 'Preview'); await pickScene(page, 'Form'); return preview(page) },
    'Preview, States': async (page) => { await menu(page, 'More', 'Preview'); await pickScene(page, 'States'); return preview(page) },
    'the strip': async (page) => { await page.locator('.sc-phone-role').first().click(); return page.locator('.sc-phone-editor') },
    'Details': async (page) => { await page.locator('.sc-phone-role').first().click(); await page.getByRole('button', { name: 'More for Error' }).click(); await item(page, /details/i).click(); return page.getByRole('dialog', { name: 'Error details' }) },
  }
  for (const [width, height] of [[320, 568], [360, 640], [390, 664]]) {
    test.describe(`${width}x${height}`, () => {
      test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })
      test('the page scrolls, and nothing is cut, covered or off screen', async ({ page }) => {
        await open(page, { width, height })
        await expect(page.locator('html')).not.toHaveAttribute('data-large-text')
        await enlarge(page)
        await expect(page.locator('html')).toHaveAttribute('data-large-text')
        expect(await lost(page.locator('.sc'))).toEqual([])
        for (const name of ['More', 'Text pairs', 'Save or share', 'Copy CSS']) await button(page, name).click({ trial: true })
        const covered = await page.locator('.sc').evaluate((el) => {
          const parts = [...el.querySelectorAll('.tf-bar, .sc-phone-code, .sc-phone-message, .sc-brand, .sc-summary, .sc-phone-actions')].map((e) => ({ n: e.className, r: e.getBoundingClientRect() }))
          return parts.flatMap((a, i) => parts.slice(i + 1).filter((b) => a.r.bottom > b.r.top + 1 && b.r.bottom > a.r.top + 1 && a.r.right > b.r.left + 1 && b.r.right > a.r.left + 1).map((b) => `${a.n} over ${b.n}`))
        })
        expect(covered).toEqual([])
      })
      test('Preview, States: every state can be scrolled to, and none prints over another', async ({ page }) => {
        await open(page, { width, height })
        await enlarge(page)
        const root = await windows['Preview, States'](page)
        const parts = root.locator('.sc-one-cell, .sc-one-try')
        await expect(parts.first()).toBeVisible()
        await expect.poll(() => parts.evaluateAll((els) => els.filter((e, i) => i && e.getBoundingClientRect().top < els[i - 1].getBoundingClientRect().bottom - 1).map((e) => e.textContent))).toEqual([])
        for (const name of ['Disabled', 'Selected', 'Live']) {
          const label = root.locator('.sc-one-l').filter({ hasText: name })
          await label.scrollIntoViewIfNeeded()
          await expect(label).toBeInViewport({ ratio: 1 })
        }
      })
      test('the picker never hides the hue bar, and Details keeps each result on one line', async ({ page }) => {
        await open(page, { width, height })
        await enlarge(page)
        await page.locator('.sc-phone-role').nth(1).click()
        await page.getByRole('button', { name: /^Warning colour/ }).click()
        const sheet = page.locator('.sc-picker-sheet')
        await expect(sheet).toBeVisible()
        const hidden = await sheet.evaluate((el) => {
          const bar = el.querySelector('.cpk-hue').getBoundingClientRect()
          const head = el.querySelector('.cpk-head-name').getBoundingClientRect()
          return head.bottom > bar.top + 1 || head.bottom - el.getBoundingClientRect().top > el.clientHeight / 2
        })
        expect(hidden).toBe(false)
        await page.keyboard.press('Escape')
        await page.getByRole('button', { name: 'More for Warning' }).click()
        await item(page, /details/i).click()
        const rows = page.getByRole('dialog', { name: 'Warning details' }).locator('.stc-chip')
        await expect(rows.first()).toBeVisible()
        const apart = await rows.evaluateAll((els) => els.filter((e) => { const a = e.querySelector('.stc-chip-ratio').getBoundingClientRect(); const b = e.querySelector(':scope > svg').getBoundingClientRect(); return b.top > a.bottom || b.bottom < a.top }).length)
        expect(apart).toBe(0)
      })
      for (const [name, show] of Object.entries(windows)) {
        test(`${name}: every word and control stays on screen`, async ({ page }) => {
          await open(page, { width, height })
          await enlarge(page)
          const root = await show(page)
          await expect(root).toBeVisible()
          await expect.poll(() => lost(root)).toEqual([])
        })
      }
    })
  }
})
