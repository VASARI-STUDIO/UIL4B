// THE HEADER'S MENUS ARE A LIST AND ONE QUIET PICTURE.
//
// Tools and Discover: names with a line each, and beside them the picture of the row you are on. Learn: a list.
// The panel hangs under its own name, all of it on screen, and nothing plays when the pointer leaves a row.
//
// SEEN TO FAIL on the picture-tile menus this replaced: every test but the narrow one. MUTATIONS, each then put back:
//   - drop the `goingAcross()` wait in MenuIndex.jsx: "on the way to the picture" fails;
//   - set `panel.style.left` to 16px in PillNav.jsx: "under its own name" fails;
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const MENUS = { Tools: 'create', Discover: 'discover', Learn: 'learn' }
const panel = (page) => page.locator('#pnav-mega')
const arrow = (page, name) => page.locator(`.pnav-dest-arrow[aria-label="${name} menu"]`)
const open = async (page, name) => {
  await arrow(page, name).click()
  await expect(page.locator(`#pnav-mega[data-menu="${MENUS[name]}"]`)).toBeVisible()
  await panel(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {}))))
}
const onStage = (page) => page.evaluate(() => [...document.querySelectorAll('#pnav-mega .ms')].filter((el) => el.hasAttribute('data-on')).map((el) => el.dataset.scene).join())
const filled = (page) => page.evaluate(() => [...document.querySelectorAll('#pnav-mega .mx-row[data-on]')].map((el) => el.dataset.rowId).join())
const middle = async (target) => { const b = await target.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
const row = (page, id) => page.locator(`#pnav-mega .mx-row[data-row-id="${id}"]`)

for (const [width, height] of [[1024, 640], [1280, 720], [1440, 900], [1920, 1080]]) {
  test(`at ${width}x${height} each menu is under its own name and all of it is on screen`, async ({ page }) => {
    watch(page, `someone opening the menus at ${width}`)
    await page.setViewportSize({ width, height })
    await go(page, '/learn')
    for (const name of Object.keys(MENUS)) {
      await open(page, name)
      const at = await panel(page).evaluate((el, label) => {
        const box = el.getBoundingClientRect()
        const word = document.querySelector(`.pnav-dest-arrow[aria-label="${label} menu"]`).closest('.pnav-dest').getBoundingClientRect()
        return { left: box.left, right: box.right, bottom: box.bottom, gap: box.top - document.querySelector('.pnav').getBoundingClientRect().bottom, word: word.left, room: document.documentElement.clientWidth, hidden: el.scrollHeight - el.clientHeight }
      }, name)
      expect(at.hidden, `${name}: part of the panel has to be scrolled to`).toBeLessThanOrEqual(1)
      expect(at.bottom).toBeLessThanOrEqual(height - 8)
      expect(at.right).toBeLessThanOrEqual(at.room - 15)
      expect(at.gap).toBeGreaterThanOrEqual(4)
      expect(at.gap).toBeLessThanOrEqual(12)
      // Lined up with its name, or moved left only as far as the window's edge asks.
      if (Math.abs(at.left - at.word) > 1) expect(Math.abs(at.right - (at.room - 16)), `${name} is neither under its name nor at the edge`).toBeLessThanOrEqual(1)
      await page.keyboard.press('Escape')
      await expect(panel(page)).toHaveCount(0)
    }
  })
}

test('every row has its own picture, and it is whole', async ({ page }) => {
  watch(page, 'someone looking through the menus')
  const failed = []
  page.on('response', (r) => { if (r.status() >= 400 && /samples|fonts|home-/.test(r.url())) failed.push(r.url()) })
  for (const [width, height] of [[900, 700], [1024, 640], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    await go(page, '/learn')
    for (const [name, count] of [['Tools', 14], ['Discover', 5]]) {
      await open(page, name)
      const ids = await page.locator('#pnav-mega .mx-row').evaluateAll((els) => els.map((el) => el.dataset.rowId))
      expect(ids.length).toBe(count)
      for (const id of ids) {
        await row(page, id).focus()
        await expect.poll(() => onStage(page), id).toBe(id)
        expect(await filled(page)).toBe(id)
        const cut = await page.locator(`#pnav-mega .ms[data-scene="${id}"]`).evaluate((el) => {
          const stage = el.getBoundingClientRect()
          const out = [...el.children].filter((c) => { const b = c.getBoundingClientRect(); return b.top < stage.top - 1 || b.bottom > stage.bottom + 1 || b.right > stage.right + 1 }).length
const words = []
          const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
          while (walk.nextNode()) { const r = document.createRange(); r.selectNodeContents(walk.currentNode); const b = r.getBoundingClientRect(); const card = (walk.currentNode.parentElement.closest('.ms-tint > div, .ms-card, .ms-pick, .ms-scale, .ms-semantic, .ms-ratio, .ms-model') || el).getBoundingClientRect(); if (b.width && (b.left < card.left || b.right > card.right || b.bottom > card.bottom + 1)) words.push(walk.currentNode.data) }
          return { out, words }
        })
        expect(cut, `${id} at ${width}`).toEqual({ out: 0, words: [] })
      }
      await expect.poll(() => page.locator('#pnav-mega .ms img').evaluateAll((els) => els.filter((el) => !el.naturalWidth).length)).toBe(0)
      await page.keyboard.press('Escape')
    }
  }
  expect(failed).toEqual([])
})

test('leaving a row plays nothing, and the row keeps its picture', async ({ page }) => {
  watch(page, 'someone moving away from a row')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn')
  await open(page, 'Tools')
  await row(page, 'tint').hover()
  await expect.poll(() => onStage(page)).toBe('tint')
  // The change itself is short.
  const ms = await row(page, 'tint').evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration) * 1000)
  expect(ms).toBeLessThanOrEqual(160)
  await page.waitForTimeout(400)
  await page.evaluate(() => {
    window.__moved = []
    const look = () => { window.__moved.push(...document.querySelector('#pnav-mega')?.getAnimations({ subtree: true }).map((a) => a.transitionProperty || a.animationName) || []); requestAnimationFrame(look) }
    look()
  })
  // Off the rows, onto the panel's own foot, then the empty side of it.
  const foot = await page.locator('#pnav-mega .mx-side').boundingBox()
  await page.mouse.move(foot.x + foot.width / 2, foot.y + foot.height - 3, { steps: 1 })
  await page.waitForTimeout(700)
  expect(await page.evaluate(() => window.__moved)).toEqual([])
  expect(await onStage(page)).toBe('tint')
  expect(await filled(page)).toBe('tint')
})

test('on the way to the picture, the rows crossed do not change it', async ({ page }) => {
  watch(page, 'someone moving from a tool to its picture')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn')
  await open(page, 'Tools')
  const from = await middle(row(page, 'contrast'))
  // Straight across, so a row in the second column is certainly crossed.
  const to = [(await middle(page.locator('#pnav-mega .mx-stage')))[0], from[1]]
  const crossed = await page.evaluate(([x0, x1, y]) => { const ids = new Set(); for (let x = x0; x < x1; x += 5) ids.add(document.elementFromPoint(x, y)?.closest('.mx-row')?.dataset.rowId); return [...ids].filter(Boolean) }, [from[0], to[0], from[1]])
  expect(crossed.length, 'POSITIVE CONTROL: the path crosses another row').toBeGreaterThan(1)
  await page.mouse.move(from[0] - 30, from[1])
  await page.mouse.move(...from, { steps: 3 })
  await expect.poll(() => onStage(page)).toBe('contrast')
  await page.evaluate(() => {
    window.__seen = new Set()
    new MutationObserver(() => document.querySelectorAll('#pnav-mega .ms[data-on]').forEach((el) => window.__seen.add(el.dataset.scene))).observe(document.querySelector('#pnav-mega'), { attributes: true, subtree: true })
  })
  const start = Date.now()
  for (let i = 1; i <= 20; i += 1) {
    await page.mouse.move(from[0] + ((to[0] - from[0]) * i) / 20, from[1] + ((to[1] - from[1]) * i) / 20)
    const wait = start + i * 14 - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  }
  await page.waitForTimeout(300)
  expect((await page.evaluate(() => [...window.__seen])).filter((id) => id !== 'contrast')).toEqual([])
  expect(await onStage(page)).toBe('contrast')
  // Stopping on a row in the second column does choose it.
  await row(page, 'font-pair').hover()
  await expect.poll(() => onStage(page)).toBe('font-pair')
})

// MUTATION: drop data-under from MenuScene.jsx: the ground shows through and this fails.
for (const pause of [80, 40, 0]) {
  test(`running down the list, ${pause}ms a row: one whole picture is always there, and it ends on the row's own`, async ({ page }) => {
    watch(page, 'someone running down the tools')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/learn')
    await open(page, 'Tools')
    await expect(page.locator('#pnav-mega .ms')).toHaveCount(14)
    const stops = []
    for (const id of ['palette', 'gradient', 'contrast', 'tint', 'semantic', 'icons', 'emoji', 'icons', 'tint', 'gradient', 'palette', 'contrast', 'emoji']) stops.push(await middle(row(page, id)))
    await page.mouse.move(...stops[0])
    await page.waitForTimeout(400)
    await page.evaluate(() => {
      window.__seen = { frames: 0, bare: 0, piled: 0 }
      const look = () => {
        const shown = [...document.querySelectorAll('#pnav-mega .ms')].map((el) => ({ el, c: getComputedStyle(el) })).filter(({ c }) => c.visibility === 'visible' && Number(c.opacity) > 0)
        const seen = window.__seen
        seen.frames += 1
        if (!shown.some(({ c }) => Number(c.opacity) === 1)) seen.bare += 1
        if (shown.length > 2) seen.piled += 1
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    for (const stop of stops) { await page.mouse.move(...stop, { steps: 2 }); if (pause) await page.waitForTimeout(pause) }
    await expect.poll(() => onStage(page)).toBe('emoji')
    await page.waitForTimeout(300)
    const { frames, ...faults } = await page.evaluate(() => window.__seen)
    expect(frames).toBeGreaterThan(10)
    expect(faults).toEqual({ bare: 0, piled: 0 })
  })
}

// MUTATION: in MenuScene.jsx start the next picture at once, over the last whole one: the first picture flashes back.
for (const pause of [80, 120, 140, 160, 200]) {
  test(`moving down at ${pause}ms a row, no earlier picture ever comes back`, async ({ page }) => {
    watch(page, 'someone reading down the tools')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/learn')
    await open(page, 'Tools')
    await expect(page.locator('#pnav-mega .ms')).toHaveCount(14)
    const order = ['palette', 'gradient', 'contrast', 'tint', 'semantic', 'icons', 'emoji']
    const stops = []
    for (const id of order) stops.push(await middle(row(page, id)))
    await page.mouse.move(...stops[0])
    await page.waitForTimeout(400)
    await page.evaluate(() => {
      window.__led = []
      window.__steps = []
      let before = {}
      const look = () => {
        const seen = [...document.querySelectorAll('#pnav-mega .ms')].map((el) => { const c = getComputedStyle(el); return { id: el.dataset.scene, z: Number(c.zIndex) || 0, o: c.visibility === 'visible' ? Number(c.opacity) : 0 } }).filter(({ o }) => o > 0).sort((a, b) => b.z - a.z)
        // How much of what is painted belongs to each picture, from the top down.
        let left = 1
        const share = {}
        for (const { id, o } of seen) { share[id] = left * o; left *= 1 - o }
        const lead = Object.keys(share).sort((a, b) => share[b] - share[a])[0]
        if (window.__led.at(-1) !== lead) window.__led.push(lead)
        // A picture on its way out never gains.
        for (const id of Object.keys(share)) if (id !== seen[0].id && share[id] > (before[id] ?? 0) + 0.02) window.__steps.push(`${id} came back`)
        before = share
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    for (const stop of stops) { await page.mouse.move(...stop); await page.waitForTimeout(pause) }
    await page.waitForTimeout(450)
    const { led, steps } = await page.evaluate(() => ({ led: window.__led, steps: window.__steps }))
    expect(steps).toEqual([])
    const places = led.map((id) => order.indexOf(id))
    expect(places, led.join(' ')).toEqual([...new Set(places)].sort((a, b) => a - b))
    expect(led.at(-1)).toBe('emoji')
    expect(await filled(page)).toBe('emoji')
  })
}

// MUTATION: drop `.ms.ms *` from menu-scene.css: the stage blanks and fills in pieces.
test('with motion off, a picture is whole from its first frame', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  watch(page, 'someone who has turned motion off')
  await go(page, '/learn')
  await open(page, 'Tools')
  await expect(page.locator('#pnav-mega .ms')).toHaveCount(14)
  await row(page, 'palette').hover()
  await page.waitForTimeout(300)
  await page.evaluate(() => {
    window.__cut = []
    window.__frames = 0
    const look = () => {
      window.__frames += 1
      const on = document.querySelector('#pnav-mega .ms[data-on]')
      const parts = [on, ...on.querySelectorAll('*')]
      if (getComputedStyle(on).opacity !== '1' || parts.some((el) => getComputedStyle(el).visibility !== 'visible')) window.__cut.push(on.dataset.scene)
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  for (const id of ['gradient', 'contrast', 'semantic', 'icons', 'font-gallery', 'ratio']) { await row(page, id).hover(); await page.waitForTimeout(150) }
  expect(await page.evaluate(() => window.__frames)).toBeGreaterThan(20)
  expect(await page.evaluate(() => window.__cut)).toEqual([])
  expect(await onStage(page)).toBe('ratio')
  await context.close()
})

test('the cards fill the Tools stage at every width it has', async ({ page }) => {
  watch(page, 'someone on a small laptop')
  await go(page, '/learn')
  for (const width of [900, 1024, 1117, 1200, 1279, 1440]) {
    await page.setViewportSize({ width, height: 760 })
    await page.mouse.move(5, 700)
    await open(page, 'Tools')
    for (const id of ['gradient', 'contrast', 'semantic', 'icons', 'emoji', 'file-converter', 'ratio', '3d-converter', 'alt-text', 'font-gallery', 'font-pair', 'type-scale']) {
      await row(page, id).hover()
      await expect.poll(() => onStage(page)).toBe(id)
      const gap = await page.evaluate(() => { const card = document.querySelector('#pnav-mega .ms[data-on]>*').getBoundingClientRect(); const stage = document.querySelector('#pnav-mega .mx-stage').getBoundingClientRect(); return Math.min(card.top - stage.top, stage.bottom - card.bottom) })
      expect(gap, `${id} at ${width}`).toBeGreaterThanOrEqual(18)
      expect(gap, `${id} at ${width}`).toBeLessThanOrEqual(50)
      // The crop marked 16:9 is one.
      if (id === 'ratio') expect(await page.locator('#pnav-mega .ms[data-on] .ms-crop i').evaluate((el) => el.offsetWidth / el.offsetHeight)).toBeCloseTo(16 / 9, 1)
    }
    await page.keyboard.press('Escape')
  }
})

// Read on every frame: how far the row's fill and the picture have come. MUTATION: give .ms[data-fading] 400ms.
test('the fill and the picture finish together, in about 150ms, and nothing shows through between', async ({ page }) => {
  watch(page, 'someone moving from one tool to the next')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn')
  await open(page, 'Tools')
  await row(page, 'palette').hover()
  await expect.poll(() => onStage(page)).toBe('palette')
  await page.waitForTimeout(400)
  await page.evaluate(() => {
    window.__frames = []
    const alpha = (c) => Number(c.match(/[\d.]+(?=\)$)/)?.[0] ?? 1)
    const look = (now) => {
      const fill = document.querySelector('.mx-row[data-row-id="gradient"]')
      const seen = [...document.querySelectorAll('#pnav-mega .ms')].map((el) => { const c = getComputedStyle(el); return c.visibility === 'visible' ? Number(c.opacity) : 0 })
      window.__frames.push({ now, on: fill.hasAttribute('data-on'), fill: getComputedStyle(fill).backgroundColor === 'rgba(0, 0, 0, 0)' ? 0 : alpha(getComputedStyle(fill).backgroundColor), pic: Number(getComputedStyle(document.querySelector('.ms[data-scene="gradient"]')).opacity), most: Math.max(...seen) })
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await row(page, 'gradient').hover()
  await page.waitForTimeout(600)
  const took = await page.evaluate(() => {
    const all = window.__frames
    const from = all.find((f) => f.on).now
    const end = all[all.length - 1]
    const done = (key) => Math.round(all.find((f) => f.on && Math.abs(f[key] - end[key]) < 0.0005).now - from)
    return { fill: done('fill'), pic: done('pic'), thinnest: Math.min(...all.map((f) => f.most)) }
  })
  expect(took.fill, JSON.stringify(took)).toBeGreaterThan(80)
  expect(took.fill, JSON.stringify(took)).toBeLessThanOrEqual(215)
  expect(took.pic, JSON.stringify(took)).toBeLessThanOrEqual(215)
  expect(Math.abs(took.fill - took.pic), JSON.stringify(took)).toBeLessThanOrEqual(35)
  // One whole picture is always there.
  expect(took.thinnest).toBe(1)
})

for (const [width, height, zoom] of [[1024, 640, 1], [1440, 900, 2]]) {
  test(`Learn at ${width}${zoom > 1 ? ' with text at double size' : ''}: no name wraps or touches the next`, async ({ page }) => {
    watch(page, 'someone choosing a guide')
    await page.setViewportSize({ width, height })
    await go(page, '/learn')
    await open(page, 'Learn')
    const faults = await panel(page).evaluate((el, times) => {
      const words = [...el.querySelectorAll('.mx-nm, .mx-ln, h3')]
      const sizes = words.map((w) => { const c = getComputedStyle(w); return [parseFloat(c.fontSize), parseFloat(c.lineHeight)] })
      if (times > 1) words.forEach((w, i) => { w.style.fontSize = `${sizes[i][0] * times}px`; w.style.lineHeight = `${sizes[i][1] * times}px` })
      const boxes = words.map((w) => { const r = document.createRange(); r.selectNodeContents(w); return { text: w.textContent, all: r.getClientRects(), r: r.getBoundingClientRect() } })
      const out = []
      // At double size a long name may take a second line, but only between words.
      for (const b of boxes) if (new Set([...b.all].map((x) => Math.round(x.top))).size > (times > 1 ? 3 : 1)) out.push(`${b.text} wraps`)
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => { if (a.r.left < b.r.right + 8 && b.r.left < a.r.right + 8 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) out.push(`${a.text} / ${b.text}`) }))
      if (el.scrollWidth > el.clientWidth + 1) out.push('the panel scrolls sideways')
      return out
    }, zoom)
    expect(faults).toEqual([])
  })
}

test('the page behind is left as it is while a menu is open', async ({ page }) => {
  watch(page, 'someone glancing at a menu')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn')
  const shot = () => page.screenshot({ clip: { x: 1200, y: 500, width: 200, height: 300 }, animations: 'disabled' })
  const before = await shot()
  await open(page, 'Tools')
  expect((await shot()).equals(before)).toBe(true)
})

test('pressing the picture opens its tool', async ({ page }) => {
  watch(page, 'someone who clicks what they see')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn')
  await open(page, 'Tools')
  await row(page, 'gradient').hover()
  await expect.poll(() => onStage(page)).toBe('gradient')
  await page.locator('#pnav-mega .mx-stage').click()
  await expect(page).toHaveURL(/\/create\/gradient$/)
  await expect(panel(page)).toHaveCount(0)
})

test('without the pictures, the list stays usable', async ({ page }) => {
  watch(page, 'someone on a connection that dropped')
  await page.route(/MenuScene.*\.(js|css)/, (route) => route.abort())
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn')
  await open(page, 'Tools')
  await expect(page.locator('#pnav-mega .mx-row')).toHaveCount(14)
  await row(page, 'gradient').click()
  await expect(page).toHaveURL(/\/create\/gradient$/)
})

test('too narrow for a picture, Tools and Discover are lists', async ({ page }) => {
  watch(page, 'someone on a small tablet')
  await page.setViewportSize({ width: 820, height: 900 })
  await go(page, '/learn')
  for (const name of ['Tools', 'Discover']) {
    await open(page, name)
    await expect(page.locator('#pnav-mega .mx-stage')).toBeHidden()
    await page.keyboard.press('Escape')
  }
})
