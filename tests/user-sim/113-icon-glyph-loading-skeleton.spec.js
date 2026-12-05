// Hold glyph batches to verify the transparent waiting state before artwork arrives.
import { test, expect } from './base.js'
import { chooseMenuOption, go, signIn, watch } from './helpers.js'
import { gridColumns, iconCell, wholeRowCount } from './icon-grid-rows.js'
import { ICONIFY_HOSTS, ICONIFY_STUB_HEADER, answerIconify, holdIconHeads, isLiveIconify } from './iconify-stub.js'

const PERSONA = 'a designer opening the icon library on a slow connection'

async function choosePack(page, pack) {
  const filters = page.getByRole('button', { name: /^Filters\b/ })
  const sheet = page.getByRole('dialog', { name: 'Filters' })
  // The pack menu sits on the toolbar when it fits; otherwise it is in the Filters panel.
  const inPanel = !(await page.locator('.ig-toolbar').getByRole('button', { name: 'Icon pack' }).isVisible()) && await filters.isVisible()
  const panel = sheet.or(page.getByRole('group', { name: 'Filters', exact: true }))
  if (inPanel) {
    await filters.click()
    await expect(panel).toBeVisible()
  }
  await chooseMenuOption(page, (inPanel ? panel : page.locator('.ig-toolbar')).getByRole('button', { name: 'Icon pack' }), pack)
  if (await sheet.isVisible()) {
    await sheet.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(sheet).toBeHidden()
  } else if (inPanel) {
    await filters.click()
    await expect(panel).toBeHidden()
  }
}

/** Alpha channel of a computed CSS colour, whatever colour space it came back in. */
function alphaOf(css) {
  if (css === 'transparent') return 0
  const slash = css.match(/\/\s*([\d.]+)(%?)\s*\)/)
  if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1)
  const rgba = css.match(/rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)/)
  if (rgba) return Number(rgba[1])
  if (/^(rgb|color|oklab|oklch|lab|lch|hsl)\(/.test(css)) return 1
  throw new Error(`unparseable colour: ${css}`)
}

test.describe('the icon grid while glyph images are still loading', () => {
  test.skip(isLiveIconify(), 'the live API decides how long a glyph takes; this spec controls it')

  test('a mono slot stays the wait box until the batch lands, then every cell is a drawn symbol with no fade', async ({ page }) => {
    watch(page, PERSONA)

    // Mono glyphs are `<svg class="ig-sym"><use href="#icsN"/></svg>` cells of one hidden sprite: there is
    // no image to load, so no pending state and no fade. Each cell is sampled the moment it is inserted.
    await page.addInitScript(() => {
      const seen = new WeakSet()
      window.__symCells = []
      window.__pendingImgs = 0
      window.__waitStarted = null
      window.__statusStarted = null
      const sample = (cell) => {
        if (seen.has(cell)) return
        seen.add(cell)
        const ref = cell.querySelector('use')?.getAttribute('href') || ''
        window.__symCells.push({
          drawn: !!document.querySelector(`#ig-sprite ${ref}`),
          opacity: getComputedStyle(cell).opacity,
          animation: getComputedStyle(cell).animationName,
        })
      }
      const scan = (node) => {
        if (node.nodeType !== 1) return
        if (node.matches('svg.ig-sym')) sample(node)
        node.querySelectorAll?.('svg.ig-sym').forEach(sample)
        if (node.matches('img.ig-glyph-pending') || node.querySelector?.('img.ig-glyph-pending')) window.__pendingImgs += 1
      }
      new MutationObserver((records) => {
        if (window.__waitStarted === null && document.querySelector('.ig-skel,.ig-glyph-wait')) window.__waitStarted = performance.now()
        if (window.__statusStarted === null && document.querySelector('.ig-status[aria-live="polite"]')) window.__statusStarted = performance.now()
        for (const r of records) {
          if (r.type === 'attributes') scan(r.target)
          else r.addedNodes.forEach(scan)
        }
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
    })

    let release
    const held = new Promise((resolve) => { release = resolve })
    let heldRequests = 0
    await page.route(
      (u) => ICONIFY_HOSTS.includes(u.hostname) && /^\/[^/]+\.json$/.test(u.pathname) && u.search.includes('icons='),
      async (route) => {
        heldRequests += 1
        await held
        await route.fallback()
      },
    )

    await go(page, '/create/icons')

    // While the glyph requests are held the cells are the wait box.
    await expect(page.locator('.ig .ic .ig-glyph-wait').first()).toBeVisible({ timeout: 20_000 })
    await expect.poll(() => heldRequests, { timeout: 20_000 }).toBeGreaterThan(0)
    expect(await page.locator('.ig .ic :is(img, svg.ig-sym)').count(), 'no glyph has arrived yet').toBe(0)
    const waiting = await page.locator('.ig .ic .ig-glyph-wait').first()
      .evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(alphaOf(waiting)).toBe(0)
    await expect(page.locator('.ig .ic .ig-glyph-wait').first()).toHaveCSS('animation-name', 'none')
    const status = page.locator('.ig-status[aria-live="polite"]', { hasText: 'Loading icons…' })
    await expect(status).toHaveCount(1)
    await expect(status).toBeVisible()
    const delay = await page.evaluate(() => window.__statusStarted - window.__waitStarted)
    expect(delay).toBeGreaterThanOrEqual(580)
    const before = await page.locator('.ic').first().boundingBox()

    release()

    await expect
      .poll(() => page.evaluate(() => window.__symCells.length), { timeout: 20_000 })
      .toBeGreaterThan(8)
    const inserted = await page.evaluate(() => window.__symCells)
    for (const cell of inserted) {
      expect(cell.drawn, 'a cell was inserted before its symbol was in the sprite').toBe(true)
      expect(cell.opacity, 'a mono glyph starts faded out').toBe('1')
      expect(cell.animation).toBe('none')
    }
    expect(await page.evaluate(() => window.__pendingImgs), 'a mono glyph went through the image pending state').toBe(0)

    // Once the batch has landed nothing is left waiting and every cell draws from the sprite.
    await expect
      .poll(() => page.evaluate(() => ({
        wait: document.querySelectorAll('.ig .ic .ig-glyph-wait').length,
        pending: document.querySelectorAll('.ig .ic img.ig-glyph-pending').length,
      })), { timeout: 20_000 })
      .toEqual({ wait: 0, pending: 0 })
    const after = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.ig .ic :is(img, svg.ig-sym)')]
      return {
        total: cells.length,
        drawn: cells.filter((c) => c.matches('svg') && document.querySelector(`#ig-sprite ${c.querySelector('use').getAttribute('href')}`)).length,
      }
    })
    expect(after.total, 'the grid drew glyphs').toBeGreaterThan(8)
    expect(after.drawn, 'every default-grid glyph is a symbol the sprite holds').toBe(after.total)
    await expect(status).toHaveCount(0)
    const afterBox = await page.locator('.ic').first().boundingBox()
    expect(Math.abs(afterBox.y - before.y)).toBeLessThanOrEqual(2)
    expect(afterBox.height).toBeCloseTo(before.height, 1)
    // The tile transitions its press scale only, never `all`: the frame shows at once and the
    // name and pack label fade on their own spans.
    await expect(page.locator('.ig .ic').first()).toHaveCSS('transition-property', 'transform')
  })
})

test.describe('the icon grid while a coloured pack is still loading', () => {
  test.skip(isLiveIconify(), 'the live API decides how long a glyph takes; this spec controls it')

  test('a pending coloured glyph slot is transparent, and a loaded one is transparent', async ({ page }) => {
    watch(page, PERSONA)
    await signIn(page, { plan: 'pro' })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.addInitScript(() => {
      window.__flagLoadOpacity = []
      document.addEventListener('load', event => {
        const img = event.target
        if (img.matches?.('.ig-chip img.ig-glyph-pending')) {
          window.__flagLoadOpacity.push(getComputedStyle(img).opacity)
        }
      }, true)
    })
    await go(page, '/create/icons')
    await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })

    // Hold only the flag pack's glyph batches, so the pack picker itself still works.
    let release
    const held = new Promise((resolve) => { release = resolve })
    let heldRequests = 0
    await page.route(
      (u) => ICONIFY_HOSTS.includes(u.hostname) && u.pathname === '/circle-flags.json' && u.search.includes('icons='),
      async (route) => {
        heldRequests += 1
        await held
        await route.fallback()
      },
    )
    await choosePack(page, 'circle-flags')
    await expect.poll(() => heldRequests, { timeout: 20_000 }).toBeGreaterThan(0)

    const slot = page.locator('.ig .ic .ig-chip.ig-chip--wait').first()
    await expect(slot).toBeVisible({ timeout: 20_000 })
    const waiting = await slot.evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(alphaOf(waiting)).toBe(0)
    await expect(slot).toHaveCSS('animation-name', 'none')

    release()

    // A slot whose glyph has loaded is a transparent slot, not a box.
    const loaded = page.locator('.ig .ic .ig-chip:not(.ig-chip--wait):has(img)').first()
    await expect(loaded).toBeVisible({ timeout: 20_000 })
    const resting = await loaded.evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(alphaOf(resting), `a loaded slot paints ${resting}`).toBe(0)
    await expect(loaded.locator('img')).toHaveCSS('opacity', '1')
    // A loaded glyph fades in by an opacity-only keyframe animation (ig-glyph-in, 200ms), not a transition.
    await expect(loaded.locator('img')).toHaveCSS('animation-name', 'ig-glyph-in')
    await expect(loaded.locator('img')).toHaveCSS('animation-duration', '0.2s')
    const atLoad = await page.evaluate(() => window.__flagLoadOpacity)
    expect(atLoad.length).toBeGreaterThan(0)
    expect(atLoad.every(opacity => opacity === '0'), 'flags remain hidden until their image load event').toBe(true)
  })
})

// A batch answered with one name under `not_found`. The answer is built from the
// fixture's own (every other name keeps its body), held until the test releases it
// so the waiting state can be seen first.
const batchOf = (pack) => (u) => ICONIFY_HOSTS.includes(u.hostname)
  && u.pathname === `/${pack}.json` && u.search.includes('icons=')

// The page asks for the pack's first page only after the batch for the grid it
// opened on has landed, so the first answer is not the last. Wait until no slot is
// still waiting and every request has been answered: only then has a later batch
// that carried the missing name (and would put it back) been drawn.
async function settleAnswers(page, missing, waitingSlot) {
  await expect(page.locator(waitingSlot), 'slots are still waiting after the batches returned').toHaveCount(0, { timeout: 20_000 })
  await expect.poll(() => missing.answered, { timeout: 20_000 }).toBe(missing.requests)
}

async function answerWithMissing(page, pack, pick) {
  let release
  const held = new Promise((resolve) => { release = resolve })
  const state = { name: null, requests: 0, answered: 0, release }
  await page.route(batchOf(pack), async (route) => {
    state.requests += 1
    await held
    const answer = answerIconify(route.request().url())
    const data = JSON.parse(answer.body)
    // The service lacks this name for good, so EVERY answer that carries it leaves
    // it out. The page may ask for the same name in more than one batch (the grid
    // it opened on, then the chosen pack's first page); dropping it from only the
    // first answer let a later batch put it back.
    const drop = state.name ?? pick(Object.keys(data.icons))
    if (drop) {
      state.name = drop
      if (drop in data.icons) {
        delete data.icons[drop]
        data.not_found = [drop]
      }
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*', [ICONIFY_STUB_HEADER]: '1' },
      body: JSON.stringify(data),
    })
    state.answered += 1
  })
  return state
}

test.describe('the icon grid for a name the service does not have', () => {
  test.skip(isLiveIconify(), 'the live API decides what it serves; this spec controls the answer')

  test('a coloured name listed under not_found stops waiting once the batch returns', async ({ page }) => {
    watch(page, PERSONA)
    await signIn(page, { plan: 'pro' })
    await go(page, '/create/icons')
    await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })
    // The default page's own glyph batches are still in flight at first paint; let
    // them finish so the held batch below is the one for the chosen pack. The
    // skeleton's cells are .ic too and carry no wait box, so wait for it to go and
    // for real artwork first: otherwise the next line passes before any batch left.
    await expect(page.locator('.ig-skel')).toHaveCount(0, { timeout: 20_000 })
    await expect(page.locator('.ig .ic :is(img, svg.ig-sym)').first()).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.ig .ig-glyph-wait, .ig .ig-chip--wait')).toHaveCount(0, { timeout: 20_000 })

    const missing = await answerWithMissing(page, 'logos', (names) => names.find((n) => n === 'arrow-kit'))
    await choosePack(page, 'logos')
    const cell = page.locator('.ig .ic[aria-label="Customise arrow-kit"]')
    const slot = cell.locator('.ig-chip')

    // POSITIVE CONTROL. Before the answer the name waits like every other cell, so
    // the absence of the skeleton afterwards is the answer's doing, not the cell's
    // having never been waiting.
    await expect(slot).toHaveClass(/ig-chip--wait/, { timeout: 20_000 })
    await expect.poll(() => missing.requests, { timeout: 20_000 }).toBeGreaterThan(0)
    missing.release()
    await settleAnswers(page, missing, '.ig .ig-chip--wait')

    // Its neighbours drew their artwork; the missing name did not, and does not wait.
    await expect(page.locator('.ig .ic[aria-label="Customise github-icon"] .ig-chip img')).toBeVisible({ timeout: 20_000 })
    expect(missing.name, 'the answer never listed arrow-kit as not found').toBe('arrow-kit')
    await expect(slot, 'a name the service does not have is still a loading skeleton').not.toHaveClass(/ig-chip--wait/)
    await expect(slot.locator('img'), 'a missing name drew artwork').toHaveCount(0)
    await expect(cell.locator('.ig-glyph-wait')).toHaveCount(0)
  })

  test('a mono name listed under not_found is an empty slot, not the wait box', async ({ page }) => {
    watch(page, PERSONA)
    await go(page, '/create/icons')
    await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })
    // The default page's own glyph batches are still in flight at first paint; let
    // them finish so the held batch below is the one for the chosen pack. The
    // skeleton's cells are .ic too and carry no wait box, so wait for it to go and
    // for real artwork first: otherwise the next line passes before any batch left.
    await expect(page.locator('.ig-skel')).toHaveCount(0, { timeout: 20_000 })
    await expect(page.locator('.ig .ic :is(img, svg.ig-sym)').first()).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.ig .ig-glyph-wait, .ig .ig-chip--wait')).toHaveCount(0, { timeout: 20_000 })

    // By identity, not position: a stray batch from another listing must not
    // supply a name the pack page never shows.
    const missing = await answerWithMissing(page, 'lucide', (names) => names.find((n) => n === 'arrow-right'))
    await choosePack(page, 'lucide')
    await expect(page.locator('.ig .ic .ig-glyph-wait').first()).toBeVisible({ timeout: 20_000 })
    await expect.poll(() => missing.requests, { timeout: 20_000 }).toBeGreaterThan(0)
    missing.release()
    await settleAnswers(page, missing, '.ig .ic .ig-glyph-wait')

    await expect(page.locator('.ig .ic :is(img, svg.ig-sym)').nth(8)).toBeVisible({ timeout: 20_000 })
    expect(missing.name, 'the answer listed nothing as not found').toBeTruthy()
    const cell = page.locator(iconCell(missing.name))
    await expect(cell.locator('.ig-glyph-gone'), 'the missing name has no empty slot').toHaveCount(1)
    await expect(cell.locator('.ig-glyph-wait'), 'the missing name still waits').toHaveCount(0)
    await expect(page.locator('.ig .ic .ig-glyph-wait'), 'something is still waiting after the batch returned').toHaveCount(0)
  })
})

test.describe('the customiser while its artwork is loading', () => {
  test.skip(isLiveIconify(), 'this spec controls when the artwork arrives')

  // What the waiting slot may paint: nothing of its own. No fill, no shadow, no
  // outline, no animation, whatever the motion setting.
  const measureWait = (el) => el.evaluate((node) => {
    const css = getComputedStyle(node)
    const r = node.getBoundingClientRect()
    const stage = node.parentElement.getBoundingClientRect()
    return { background: css.backgroundColor, backgroundImage: css.backgroundImage, shadow: css.boxShadow,
      animation: css.animationName, width: node.offsetWidth, height: node.offsetHeight,
      dx: r.x + r.width / 2 - stage.x - stage.width / 2,
      dy: r.y + r.height / 2 - stage.y - stage.height / 2 }
  })
  // Only the artwork the customiser finally shows, never the waiting slot.
  const FINAL_ART = 'img.ied-stage-img:not(.ied-stage-wait)'

  // The editor draws an icon from its artwork: a drawing in two colours is shown as an image, a line
  // drawing is shown live. The fixture's own drawing is a line, so the Logos pack is served a two-colour one.
  const LOGO_BODY = '<path fill="#d52b1e" d="M0 0h12v24H0z"/><path fill="#1a56db" d="M12 0h12v24H12z"/>'
  const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">${LOGO_BODY}</svg>`
  const serveColourLogos = async (page) => {
    const cors = { 'access-control-allow-origin': '*', [ICONIFY_STUB_HEADER]: '1' }
    await page.route(u => ICONIFY_HOSTS.includes(u.hostname) && /^\/logos\.json$/.test(u.pathname) && u.searchParams.has('icons'), route => {
      const names = (new URL(route.request().url()).searchParams.get('icons') || '').split(',').filter(Boolean)
      return route.fulfill({
        status: 200, contentType: 'application/json', headers: cors,
        body: JSON.stringify({ prefix: 'logos', width: 24, height: 24, icons: Object.fromEntries(names.map(n => [n, { body: LOGO_BODY }])), aliases: {} }),
      }).catch(() => {})
    })
    await page.route(u => ICONIFY_HOSTS.includes(u.hostname) && /^\/logos\/[^/]+\.svg$/.test(u.pathname),
      route => route.fulfill({ status: 200, contentType: 'image/svg+xml; charset=utf-8', headers: cors, body: LOGO_SVG }).catch(() => {}))
  }

  test('a cold coloured preview paints no square while the held artwork loads', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await signIn(page, { plan: 'pro' })
    await go(page, '/create/icons')
    await expect(page.locator('.ig .ic').first()).toBeVisible()
    await serveColourLogos(page)
    let release
    const held = new Promise(resolve => { release = resolve })
    let requests = 0
    await page.route(u => ICONIFY_HOSTS.includes(u.hostname)
      && (u.pathname === '/logos.json' || /^\/logos\/[^/]+\.svg$/.test(u.pathname)), async route => {
      requests += 1
      await held
      await route.fallback()
    })
    try {
      await choosePack(page, 'logos')
      await page.locator('.ig .ic').first().click()
      const stage = page.locator('.ied-ground')
      const placeholder = stage.locator('.ied-stage-wait')
      await expect(placeholder).toBeVisible()
      await expect.poll(() => requests).toBeGreaterThan(0)
      // No grid glyph has arrived for this icon, so the slot is an empty box.
      await expect(stage.locator(FINAL_ART)).toHaveCount(0)
      for (const motion of ['no-preference', 'reduce']) {
        await page.emulateMedia({ reducedMotion: motion })
        const paint = await measureWait(placeholder)
        expect(alphaOf(paint.background), `${motion}: the waiting slot paints a fill`).toBe(0)
        expect(paint.backgroundImage, `${motion}: the waiting slot paints an image`).toBe('none')
        expect(paint.shadow, `${motion}: the waiting slot paints a shadow`).toBe('none')
        expect(paint.animation, `${motion}: the waiting slot animates`).toBe('none')
        // The stage draws at the inspection size (160px), whatever the export size.
        expect(paint.width).toBeCloseTo(160, 1)
        expect(paint.height).toBeCloseTo(160, 1)
        expect(Math.abs(paint.dx)).toBeLessThan(1)
        expect(Math.abs(paint.dy)).toBeLessThan(1)
      }
      const status = stage.getByRole('status')
      await expect(status).toHaveText('Loading…')
      // The loading string is clipped for sighted readers but remains announced.
      await expect(status.getByText('Loading…', { exact: true })).toHaveClass('sr-only')
      await expect(status.locator('.sr-only')).toHaveCSS('clip', 'rect(0px, 0px, 0px, 0px)')
      release()
      await expect(stage.locator(FINAL_ART)).toBeVisible()
      await expect.poll(() => stage.locator(FINAL_ART).evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true)
      await expect(placeholder).toHaveCount(0)
      await expect(status).toHaveCount(0)
    } finally { release() }
  })

  test('a cold preview shows the glyph the grid drew, unpainted, until the held artwork arrives', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await signIn(page, { plan: 'pro' })
    await go(page, '/create/icons')
    await expect(page.locator('.ig .ic').first()).toBeVisible()
    let releaseBatch, releaseArt
    const heldBatch = new Promise(resolve => { releaseBatch = resolve })
    const heldArt = new Promise(resolve => { releaseArt = resolve })
    let artRequests = 0
    // Hold the grid's glyph batch and the stage's own fetch, so the customiser opens
    // on a cell that has no glyph yet; then let only the batch through.
    await page.route(u => ICONIFY_HOSTS.includes(u.hostname)
      && /^\/tabler\.json$/.test(u.pathname) && u.search.includes('icons='), async route => {
      await heldBatch
      await route.fallback()
    })
    await page.route(u => ICONIFY_HOSTS.includes(u.hostname) && /^\/tabler\/[^/]+\.svg$/.test(u.pathname), async route => {
      artRequests += 1
      await heldArt
      await route.fallback()
    })
    try {
      await choosePack(page, 'tabler')
      await expect(page.locator('.ig .ic .ig-glyph-wait').first()).toBeVisible()
      await page.locator('.ig .ic').first().click()
      const stage = page.locator('.ied-ground')
      const placeholder = stage.locator('.ied-stage-wait')
      await expect.poll(() => artRequests).toBeGreaterThan(0)

      // Nothing to show yet: an empty, unpainted 160px box (the inspection size), as for any cold stage.
      await expect(placeholder).toHaveCount(1)
      await expect(placeholder).not.toHaveAttribute('src', /./)
      expect((await measureWait(placeholder)).width).toBeCloseTo(160, 1)

      // The grid's glyph lands first. The slot becomes that glyph, still unpainted.
      releaseBatch()
      const glyph = stage.locator('img.ied-stage-wait')
      await expect(glyph).toHaveCount(1)
      await expect(glyph).toHaveAttribute('src', /^data:image\/svg\+xml/)
      await expect(glyph).toHaveAttribute('alt', '')
      await expect(glyph).toHaveAttribute('aria-hidden', 'true')
      await expect(stage.locator(FINAL_ART)).toHaveCount(0)
      await expect(stage.locator('.ied-stage-host svg')).toHaveCount(0)
      const paint = await measureWait(glyph)
      expect(alphaOf(paint.background)).toBe(0)
      expect(paint.shadow).toBe('none')
      expect(paint.animation).toBe('none')
      expect(paint.width).toBeCloseTo(160, 1)
      expect(paint.height).toBeCloseTo(160, 1)
      expect(Math.abs(paint.dx)).toBeLessThan(1)
      expect(Math.abs(paint.dy)).toBeLessThan(1)
      await expect(stage.getByRole('status')).toHaveText('Loading…')

      // The art arrives: the glyph and the message leave together, the art stays.
      releaseArt()
      await expect(stage.locator('.ied-stage-host svg')).toHaveCount(1)
      await expect(placeholder).toHaveCount(0)
      await expect(stage.getByRole('status')).toHaveCount(0)
      await expect(stage.locator('img')).toHaveCount(0)
    } finally { releaseBatch(); releaseArt() }
  })

  test('a Lucide icon whose art arrives after the modal opens never shows the art with a stroke other than its settled one', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await signIn(page, { plan: 'pro' })
    await go(page, '/create/icons')
    await expect(page.locator('.ig .ic').first()).toBeVisible()
    let releaseArt, releaseBatch
    const heldArt = new Promise(resolve => { releaseArt = resolve })
    const heldBatch = new Promise(resolve => { releaseBatch = resolve })
    let artRequests = 0
    // The grid's glyph batch is held too, so the cell has no markup to hand the
    // stage and the art can only arrive after the modal is open.
    await page.route(u => ICONIFY_HOSTS.includes(u.hostname)
      && /^\/lucide\.json$/.test(u.pathname) && u.search.includes('icons='), async route => {
      await heldBatch
      await route.fallback()
    })
    // A 256-unit viewBox, Phosphor's grid. Phosphor itself now draws as an image (it is not a stroke
    // pack), so a stroke pack carries the odd viewBox here. Until the art is here the stage has no
    // viewBox to read, so its first stroke value is the 24-unit one; the settled
    // value for this art is a different number. A frame holding both is the fault.
    const ART = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none" '
      + 'stroke="currentColor" stroke-width="21.33333"><circle cx="128" cy="128" r="96"/></svg>'
    await page.route(u => ICONIFY_HOSTS.includes(u.hostname) && /^\/lucide\/[^/]+\.svg$/.test(u.pathname), async route => {
      artRequests += 1
      await heldArt
      await route.fulfill({
        status: 200, contentType: 'image/svg+xml; charset=utf-8',
        headers: { 'access-control-allow-origin': '*', [ICONIFY_STUB_HEADER]: '1' }, body: ART,
      })
    })
    try {
      await choosePack(page, 'lucide')
      await page.locator('.ig .ic').first().click()
      const stage = page.locator('.ied-ground')
      await expect.poll(() => artRequests).toBeGreaterThan(0)
      await expect(stage.locator('.ied-stage-host svg')).toHaveCount(0)

      // Sample the stage's stroke variable on every frame, and again the instant
      // art lands in the host (before any later task could set it right).
      await page.evaluate(() => {
        const stageEl = document.querySelector('.ied-ground')
        // The host appears with the art (a waiting stage has none), so it is looked up each time.
        const read = () => ({
          art: !!stageEl.querySelector('.ied-stage-host svg'),
          stroke: stageEl.style.getPropertyValue('--ig-stroke'),
        })
        window.__strokeFrames = []
        window.__strokeAtInjection = []
        const tick = () => { window.__strokeFrames.push(read()); requestAnimationFrame(tick) }
        requestAnimationFrame(tick)
        new MutationObserver(() => {
          const now = read()
          if (now.art) window.__strokeAtInjection.push(now)
        }).observe(stageEl, { childList: true, subtree: true })
      })
      // Let a few art-less frames go by so the cold value is on record.
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))

      releaseArt()
      await expect(stage.locator('.ied-stage-host svg')).toHaveCount(1)
      // Settle, then take a few more frames so a late correction would show too.
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
      const { frames, injected, settled } = await page.evaluate(() => ({
        frames: window.__strokeFrames,
        injected: window.__strokeAtInjection,
        settled: document.querySelector('.ied-ground').style.getPropertyValue('--ig-stroke'),
      }))

      const cold = frames.filter(f => !f.art).map(f => f.stroke)
      const withArt = frames.filter(f => f.art)
      expect(cold.length, 'frames recorded before the art arrived').toBeGreaterThan(0)
      expect(withArt.length, 'frames recorded with the art on screen').toBeGreaterThan(0)
      // Hand-checked: 2px default at the 24px export size over a 256 box is 2 / (24/256) = 21.33 units
      // (the stage draws at 160px, with the stroke scaled to match),
      // against 2 units for a 24 box. If these matched, the test could not tell.
      expect(Number(settled)).toBeCloseTo(21.33, 1)
      expect(cold, 'the cold stage used the 24-unit stroke').toContain('2')
      expect(injected.length, 'the host was filled once the art landed').toBeGreaterThan(0)
      expect(injected.map(f => f.stroke), 'stroke at the moment the art entered the host')
        .toEqual(injected.map(() => settled))
      expect(withArt.map(f => f.stroke), 'stroke on every frame that held the art')
        .toEqual(withArt.map(() => settled))
    } finally { releaseBatch(); releaseArt() }
  })

  test('cached markup opens without a loading frame', async ({ page }) => {
    await signIn(page, { plan: 'pro' })
    await go(page, '/create/icons')
    await serveColourLogos(page)
    await choosePack(page, 'logos')
    // Logos is a coloured pack, so its cells carry a chip; the default grid's do not.
    const cell = page.locator('.ig .ic:has(.ig-chip)').first()
    await expect.poll(() => cell.locator('img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true)
    await page.evaluate(() => {
      window.__stagePaints = []
      new MutationObserver(() => {
        const stage = document.querySelector('.ied-ground')
        if (stage) window.__stagePaints.push({
          waiting: !!stage.querySelector('.ied-stage-wait, [role="status"]'),
          image: !!stage.querySelector('img[src^="data:"]:not(.ied-stage-wait)'),
        })
      }).observe(document.body, { childList: true, subtree: true })
    })
    await cell.click()
    await expect(page.locator('.ied-ground img')).toBeVisible()
    const paints = await page.evaluate(() => window.__stagePaints)
    expect(paints.length).toBeGreaterThan(0)
    expect(paints.every(p => !p.waiting && p.image)).toBe(true)
  })
})

test.describe('the customiser\'s "Similar in this pack" row while its images are loading', () => {
  test.skip(isLiveIconify(), 'this spec controls when the Similar images arrive')

  // The tiles are <img>-backed buttons. Hold only those image requests: the stage
  // fetches its own art with fetch(), and the grid takes glyphs from the batch.
  const SIMILAR_IMAGE = (u) => ICONIFY_HOSTS.includes(u.hostname) && /^\/lucide\/arrow-[^/]+\.svg$/.test(u.pathname)
  const tileState = (tile) => tile.evaluate((el) => {
    const css = getComputedStyle(el)
    return { visibility: css.visibility, opacity: css.opacity, height: el.offsetHeight, width: el.offsetWidth, ready: el.dataset.ready }
  })

  test('a tile is invisible, unfocusable and still 52px until its image loads, and a failed one stays hidden', async ({ page }) => {
    watch(page, PERSONA)
    await go(page, '/create/icons')
    await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })

    let release
    const held = new Promise((resolve) => { release = resolve })
    const held_ = { requested: new Set(), failName: null }
    await page.route(SIMILAR_IMAGE, async (route) => {
      if (route.request().resourceType() !== 'image') return route.fallback()
      const name = new URL(route.request().url()).pathname.split('/').pop().replace(/\.svg$/, '')
      held_.requested.add(name)
      await held
      if (name !== held_.failName) return route.fallback()
      // A body that is not an image: the <img> errors, and nothing is logged.
      return route.fulfill({
        status: 200, contentType: 'image/svg+xml; charset=utf-8',
        headers: { 'access-control-allow-origin': '*', [ICONIFY_STUB_HEADER]: '1' }, body: 'this is not an image',
      })
    })
    try {
      await choosePack(page, 'lucide')
      // Open the icon once its own glyph has drawn, so the stage uses that cached
      // markup and the only images held are the Similar tiles'.
      const opened = page.locator(iconCell('arrow-right'))
      await expect(opened.locator(':is(img, svg.ig-sym)')).toBeVisible({ timeout: 20_000 })
      await opened.click()
      const row = page.locator('.ied-similar-row')
      const tiles = row.locator('.ied-sim')
      await expect(tiles).toHaveCount(6)
      // Lazy images only start once the row is near the viewport.
      await row.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await expect.poll(() => held_.requested.size, { timeout: 20_000 }).toBe(6)

      // POSITIVE CONTROL for "held": every tile has asked for its image and none has it.
      const names = await tiles.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label').replace(/^Open /, '')))
      expect([...held_.requested].sort(), 'each tile requested its own image').toEqual([...names].sort())
      held_.failName = names[names.length - 1]

      for (let i = 0; i < 6; i += 1) {
        const tile = tiles.nth(i)
        await expect(tile, `tile ${names[i]} is visible before its image loads`).toBeHidden()
        const s = await tileState(tile)
        expect(s.visibility).toBe('hidden')
        expect(s.opacity).toBe('0')
        expect(s.ready, 'data-ready is set before the image loaded').toBeUndefined()
        expect(s.height, 'a waiting tile keeps its 52px box').toBe(52)
        expect(s.width).toBe(52)
      }
      const rowBox = await row.evaluate((el) => el.offsetHeight)
      expect(rowBox, 'the row stays one 52px line while every tile waits').toBe(52)
      expect(await page.locator('.ied-similar').evaluate((el) => el.getBoundingClientRect().height), 'the section takes no room while every tile waits').toBe(0)

      // Tab from the control before the row must not land on a waiting tile. The SVG code summary is
      // the last control ahead of the row (Reset is hidden, and so cannot take focus, until something
      // is edited), and the guard proves the focus really started there.
      const codeSum = page.locator('#ied-sec-code .ied-disc')
      await expect(page.locator('#ied-save')).toBeEnabled()
      await codeSum.focus()
      await expect(codeSum, 'the Tab walk starts on the control just before the row').toBeFocused()
      for (let i = 0; i < 4; i += 1) {
        await page.keyboard.press('Tab')
        const onTile = await page.evaluate(() => document.activeElement?.classList.contains('ied-sim'))
        expect(onTile, `Tab ${i + 1} landed on a Similar tile that is not shown`).toBe(false)
      }

      release()

      // The five that load fade in, are focusable, and the row did not move.
      for (let i = 0; i < 5; i += 1) {
        const tile = tiles.nth(i)
        await expect(tile, `tile ${names[i]} shows once its image has loaded`).toBeVisible({ timeout: 20_000 })
        await expect(tile).toHaveCSS('opacity', '1')
        await expect(tile).toHaveAttribute('data-ready', 'true')
        expect((await tileState(tile)).height).toBe(52)
      }
      await expect(row.locator('.ied-sim:visible'), 'exactly the five that loaded are shown').toHaveCount(5)
      expect(await row.evaluate((el) => el.offsetHeight)).toBe(52)

      // The one whose image failed never appears, and keeps its place.
      const failed = tiles.nth(5)
      await expect.poll(() => failed.evaluate((el) => el.querySelector('img').complete), { timeout: 20_000 }).toBe(true)
      expect(await failed.evaluate((el) => el.querySelector('img').naturalWidth), 'the failed image has no pixels').toBe(0)
      await expect(failed).toBeHidden()
      await expect(failed).not.toHaveAttribute('data-ready', /.*/)
      expect((await tileState(failed)).height).toBe(52)

      // Positive control for the Tab check: a shown tile IS reachable from the same spot.
      await codeSum.focus()
      await expect(codeSum).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name: `Open ${names[0]}`, exact: true })).toBeFocused()
    } finally { release() }
  })

  test('Escape after picking a Similar icon puts focus on the grid cell of the icon now open', async ({ page }) => {
    watch(page, PERSONA)
    await go(page, '/create/icons')
    await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })
    await choosePack(page, 'lucide')

    const opener = page.locator(iconCell('arrow-right'))
    await expect(opener.locator(':is(img, svg.ig-sym)')).toBeVisible({ timeout: 20_000 })
    await opener.click()
    const editor = page.locator('.ied')
    await expect(editor).toBeVisible()
    const tiles = page.locator('.ied-similar-row .ied-sim')
    await expect(tiles).toHaveCount(6)

    // A tile whose own cell is on the grid, so there is a cell to land on.
    const names = await tiles.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label').replace(/^Open /, '')))
    const cells = await page.evaluate((list) => list.map((n) => [...document.querySelectorAll('.ig .ic[data-ic]')].some((el) => el.getAttribute('aria-label') === 'Customise ' + n)), names)
    const at = cells.indexOf(true)
    expect(at, `POSITIVE CONTROL: one of ${names.join(', ')} has a cell on the grid`).toBeGreaterThanOrEqual(0)
    const picked = names[at]
    expect(picked).not.toBe('arrow-right')

    const tile = page.getByRole('button', { name: `Open ${picked}`, exact: true })
    await tile.scrollIntoViewIfNeeded()
    await tile.click()
    await expect(page.locator('#ied-title'), 'the editor swapped to the picked icon').toHaveText(picked)

    await page.keyboard.press('Escape')
    await expect(editor).toHaveCount(0)
    const target = page.locator(`${iconCell(picked)}[data-ic]`)
    await expect(target, 'focus is on the cell of the icon that was open').toBeFocused()
    await expect(opener, 'and not on the cell the editor was opened from').not.toBeFocused()
  })
})

test('slow catalogues keep the skeleton and loading message until icons arrive', async ({ page }) => {
  test.skip(isLiveIconify(), 'this test controls catalogue arrival times')
  await page.addInitScript(() => {
    window.__sawEmptyIcons = false
    new MutationObserver(() => {
      if (document.querySelector('.pl-empty')?.textContent.includes('No icons to show')) {
        window.__sawEmptyIcons = true
      }
    }).observe(document, { childList: true, subtree: true })
  })
  // The default listing names its icons from each pack's head file, so those are
  // the "catalogue" the page waits on; every one is answered 4 s after release.
  const heads = await holdIconHeads(page, { delay: () => 4000 })
  try {
    await go(page, '/create/icons')
    // 1440 is 13 columns, so the 60-icon sample is filled out to five whole rows.
    await expect(page.locator('.ig-skel')).toHaveCount(65)
    // POSITIVE CONTROL: the hold caught the heads, so the skeleton is waiting on them.
    await expect.poll(() => heads.requested.length, { timeout: 20_000 }).toBe(5)
    heads.release()
    // Cross the first-page timeout while every head response is held.
    await page.waitForTimeout(3000)
    expect(heads.answered).toEqual([])
    await expect(page.locator('.pl-empty')).toHaveCount(0)
    await expect(page.getByText('No icons to show', { exact: true })).toHaveCount(0)
    await expect(page.locator('.ig-skel')).toHaveCount(65)
    await expect(page.locator('.ig-status')).toHaveText('Loading icons\u2026')
    await expect(page.locator('.ig-status')).toBeVisible()
    await expect(page.locator('.ig-skel')).toHaveCount(0, { timeout: 20_000 })
    await expect(page.locator('.ig .ic').first()).toBeVisible()
    expect(await page.evaluate(() => window.__sawEmptyIcons)).toBe(false)
  } finally { heads.release() }
})

test('staggered catalogues keep the signed-out first page intact at 768', async ({ page }) => {
  test.skip(isLiveIconify(), 'this test controls catalogue arrival times')
  await page.setViewportSize({ width: 768, height: 900 })
  const packs = ['lucide', 'tabler', 'iconoir', 'heroicons', 'ph']
  // Each pack's head file arrives at its own time once released.
  const heads = await holdIconHeads(page, {
    delay: (pack) => {
      const index = packs.indexOf(pack)
      expect(index, 'only signed-out packs are requested').toBeGreaterThanOrEqual(0)
      return 150 + index * 200
    },
  })
  const arrivals = heads.answered
  const release = heads.release
  try {
    await go(page, '/create/icons')
    await expect(page.locator('.ig-skel').first()).toBeVisible()
    const wanted = wholeRowCount(await gridColumns(page))
    await expect(page.locator('.ig-skel')).toHaveCount(wanted)
    await page.evaluate(() => {
      window.__iconCls = 0
      window.__iconCellCounts = []
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__iconCls += entry.value
        }
      }).observe({ type: 'layout-shift' })
      // Observe every grid change so even a single partial frame is recorded.
      new MutationObserver(() => {
        const grid = document.querySelector('.ig')
        if (grid) window.__iconCellCounts.push(grid.children.length)
      }).observe(document.querySelector('.ig'), { childList: true })
    })
    release()
    await expect(page.locator('.ig-skel')).toHaveCount(0)
    await expect(page.locator('.ig .ic')).toHaveCount(wanted)
    await expect(page.locator('.ig .ic :is(img, svg.ig-sym)').first()).toBeVisible()
    await expect(page.locator('.ig .ig-glyph-wait')).toHaveCount(0)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    expect(new Set(arrivals).size).toBe(packs.length)
    const counts = await page.evaluate(() => window.__iconCellCounts)
    expect(counts.length, 'the observer recorded the reveal').toBeGreaterThan(0)
    expect(Math.min(...counts), 'no partial grid replaces the whole-row skeleton').toBeGreaterThanOrEqual(wanted)
    expect(await page.evaluate(() => window.__iconCls)).toBeLessThanOrEqual(0.1)
  } finally { release() }
})

for (const scheme of ['light', 'dark']) {
  for (const width of [390, 768, 1440]) {
    test.describe('waiting slots in ' + scheme + ' at ' + width, () => {
      test.skip(isLiveIconify(), 'this test holds glyph batches')
      for (const signedIn of [false, true]) {
        test(`the catalogue skeleton matches loaded row spacing ${signedIn ? 'signed in' : 'signed out'}`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 })
          await page.emulateMedia({ colorScheme: scheme })
          if (signedIn) await signIn(page, { plan: 'pro' })
          if (signedIn && width === 1440) {
            // Keep this measurement on page one even with a short fixture pack.
            await page.addInitScript(() => {
              const NativeObserver = window.IntersectionObserver
              window.IntersectionObserver = class extends NativeObserver {
                observe(target) {
                  if (!target.matches('.ig-sentinel')) super.observe(target)
                }
              }
            })
          }
          const { release } = await holdIconHeads(page)
          try {
            await go(page, '/create/icons')
            await expect(page.locator('.ig-skel').first()).toBeVisible()
            const before = await page.locator('.ig').evaluate(grid => {
              const cells = [...grid.children]
              const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
              const slot = cells[columns].querySelector('.ig-skel-slot').getBoundingClientRect()
              return { columns, count: cells.length, y: slot.y + (slot.height - 24) / 2, height: cells[columns].getBoundingClientRect().height,
                background: getComputedStyle(cells[0].querySelector('.sk')).backgroundColor }
            })
            await expect(page.locator('.ig-skel-glyph')).toHaveCount(0)
            await expect(page.locator('.ig-skel-label')).toHaveCount(before.count)
            const slots = await page.locator('.ig-skel-slot').evaluateAll(els => els.map(el => {
              const css = getComputedStyle(el)
              return { children: el.childElementCount, background: css.backgroundColor,
                image: css.backgroundImage, shadow: css.boxShadow, animation: css.animationName,
                height: el.getBoundingClientRect().height }
            }))
            for (const slot of slots) {
              expect(slot.children).toBe(0)
              expect(alphaOf(slot.background)).toBe(0)
              expect(slot.image).toBe('none')
              expect(slot.shadow).toBe('none')
              expect(slot.animation).toBe('none')
              expect(slot.height).toBe(24)
            }
            await page.evaluate(() => {
              window.__iconCls = 0
              new PerformanceObserver(list => {
                for (const entry of list.getEntries()) {
                  if (!entry.hadRecentInput) window.__iconCls += entry.value
                }
              }).observe({ type: 'layout-shift' })
            })
            expect(before.count).toBeGreaterThanOrEqual(before.columns * 4)
            expect(before.count).toBe(signedIn ? 120 : wholeRowCount(before.columns))
            expect(alphaOf(before.background)).toBeCloseTo(0.06, 3)
            release()
            await expect(page.locator('.ig-skel')).toHaveCount(0)
            await expect(page.locator('.ig .ic')).toHaveCount(before.count)
            await expect(page.locator('.ig .ic :is(img, svg.ig-sym)').nth(before.columns)).toBeVisible()
            await expect(page.locator('.ig .ig-glyph-wait,.ig .ig-chip--wait')).toHaveCount(0)
            const after = await page.locator('.ig').evaluate((grid, columns) => {
              const cell = grid.children[columns]
              return { y: cell.querySelector('img,svg').getBoundingClientRect().y, height: cell.getBoundingClientRect().height }
            }, before.columns)
            expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(2)
            expect(after.height).toBeCloseTo(before.height, 1)
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
            expect(await page.evaluate(() => window.__iconCls)).toBeLessThanOrEqual(0.1)
          } finally { release() }
        })
      }
      test('regular, flags and Groups reserve transparent space', async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ colorScheme: scheme })
        await signIn(page, { plan: 'pro' })
        let release
        const held = new Promise(resolve => { release = resolve })
        await page.route(
          u => ICONIFY_HOSTS.includes(u.hostname) && /^\/[^/]+\.json$/.test(u.pathname) && u.search.includes('icons='),
          async route => { await held; await route.fallback() },
        )
        try {
          await go(page, '/create/icons')
          const check = async selector => {
            const slots = page.locator(selector)
            await expect(slots.first()).toBeVisible({ timeout: 20000 })
            const paints = await slots.evaluateAll(els => els.map(el => {
              const css = getComputedStyle(el)
              const rect = el.getBoundingClientRect()
              return { bg: css.backgroundColor, animation: css.animationName, width: rect.width, height: rect.height }
            }))
            expect(paints.length).toBeGreaterThan(0)
            for (const paint of paints) {
              expect(paint.bg).toBe('rgba(0, 0, 0, 0)')
              expect(paint.animation).toBe('none')
              expect(paint.width).toBeGreaterThan(0)
              expect(paint.height).toBeGreaterThan(0)
            }
          }
          await check('.ig .ic .ig-glyph-wait')
          await choosePack(page, 'circle-flags')
          await check('.ig .ic .ig-chip--wait')
          await go(page, '/create/icons/groups?group=wayfinding')
          await check('.igp-grid .igp-wait')
          await page.emulateMedia({ reducedMotion: 'no-preference' })
          await page.evaluate(() => {
            window.__groupLoadOpacity = []
            document.addEventListener('load', event => {
              const img = event.target
              if (img.matches?.('.igp-grid img.igp-glyph-pending')) {
                window.__groupLoadOpacity.push(getComputedStyle(img).opacity)
              }
            }, true)
          })
          release()
          const glyph = page.locator('.igp-grid img').first()
          await expect(glyph).toHaveCSS('opacity', '1')
          await expect(glyph).toHaveCSS('transition-property', 'opacity')
          // The glyph fade reads the shared motion step (--dur-1, 120ms), the same one every control uses.
          await expect(glyph).toHaveCSS('transition-duration', '0.12s')
          const atLoad = await page.evaluate(() => window.__groupLoadOpacity)
          expect(atLoad.length).toBeGreaterThan(0)
          expect(atLoad.every(opacity => opacity === '0')).toBe(true)
          // The app follows the OS setting live and rewrites html[data-reduced-motion]
          // from a media-query change event, then announces it with
          // vs-appearance-changed. Wait for that announcement before overriding the
          // attribute by hand, or the late rewrite can overwrite the override.
          // Only an announcement carrying the target value counts: a late account
          // sync can announce an unrelated change first. If none arrives in 5 s the
          // wait fails with a clear message instead of hanging to the test timeout.
          const emulateAndSettle = async reducedMotion => {
            await page.evaluate(want => {
              window.__appearanceApplied = new Promise((resolve, reject) => {
                const onChange = e => {
                  if (e.detail?.reducedMotion !== want) return
                  clearTimeout(timer)
                  window.removeEventListener('vs-appearance-changed', onChange)
                  resolve()
                }
                const timer = setTimeout(() => {
                  window.removeEventListener('vs-appearance-changed', onChange)
                  reject(new Error(`vs-appearance-changed with reducedMotion=${want} did not fire within 5 s`))
                }, 5000)
                window.addEventListener('vs-appearance-changed', onChange)
              })
              // A rejection before it is awaited must not count as unhandled.
              window.__appearanceApplied.catch(() => {})
            }, reducedMotion === 'reduce')
            await page.emulateMedia({ reducedMotion })
            await page.evaluate(() => window.__appearanceApplied)
          }
          await emulateAndSettle('reduce')
          await expect(glyph).toHaveCSS('transition-property', 'none')
          await page.evaluate(() => { document.documentElement.dataset.reducedMotion = 'false' })
          await expect(glyph).toHaveCSS('transition-property', 'opacity')
          await emulateAndSettle('no-preference')
          await page.evaluate(() => { document.documentElement.dataset.reducedMotion = 'true' })
          await expect(glyph).toHaveCSS('transition-property', 'none')
        } finally { release() }
      })
    })
  }
}

// A search typed before the first catalogue lands is answered from the search
// skeleton, which cannot know how many packs the answer will hold. The skeleton
// reserves the pack label for any multi-pack scope; a narrow query whose hits
// all sit in one pack loads a grid with no label, so the cells get shorter.
// The one-pack word is one that no brand, flag, emoji or animated source answers too: the
// search now asks those sources as well, and a brand name such as "chevron" adds a Logo.dev
// cell, and with it a pack label, beside the single pack's icons.
for (const width of [390, 1440]) {
  for (const { query, packs } of [{ query: 'arrow', packs: 'several packs' }, { query: 'megaphone', packs: 'one pack' }]) {
    test.describe(`search skeleton against ${packs} at ${width}`, () => {
      test.skip(isLiveIconify(), 'this test holds the catalogue and search')
      test(`signed in, "${query}" loads cells as tall as the skeleton's`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await signIn(page, { plan: 'pro' })
        let releaseSearch
        const heldSearch = new Promise(resolve => { releaseSearch = resolve })
        const { release: releaseCatalogue } = await holdIconHeads(page)
        await page.route(u => ICONIFY_HOSTS.includes(u.hostname) && u.pathname === '/search',
          async route => { await heldSearch; await route.fallback() })
        const cellHeight = () => page.locator('.ig').evaluate(grid => {
          const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
          return grid.children[Math.min(columns, grid.children.length - 1)].getBoundingClientRect().height
        })
        try {
          await go(page, '/create/icons')
          await expect(page.locator('.ig-skel').first()).toBeVisible()
          await page.getByLabel('Search icons').first().fill(query)
          // The search fires after a 300 ms debounce; its request is the proof it has started.
          await page.waitForRequest(r => new URL(r.url()).pathname === '/search')
          await expect(page.locator('.ig-skel').first()).toBeVisible()
          const skeletonHeight = await cellHeight()
          releaseSearch()
          await expect(page.locator('.ig-skel')).toHaveCount(0)
          await expect(page.locator('.ig .ic img, .ig .ic svg').first()).toBeVisible()
          const labelled = await page.locator('.ig .ic-pack').count()
          expect(labelled > 0).toBe(query === 'arrow')
          expect(Math.abs(await cellHeight() - skeletonHeight)).toBeLessThanOrEqual(2)
        } finally { releaseSearch(); releaseCatalogue() }
      })
    })
  }
}

// A pack-labelled row can hold mono glyphs (24px) beside coloured chips (36px
// boxes drawing 24px art). Every glyph top and every name top in the row must
// agree, or the coloured cell reads as dropped below its neighbours.
test.describe('a result row that mixes mono and coloured glyphs at 1440', () => {
  test.skip(isLiveIconify(), 'the live API decides which packs answer; this spec reads the fixture')

  test('glyph tops and name tops line up across the row', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page, { plan: 'pro' })
    await go(page, '/create/icons')
    await expect(page.locator('.ig .ic :is(img, svg.ig-sym)').nth(3)).toBeVisible({ timeout: 20_000 })
    await page.getByLabel('Search icons').first().fill('star')
    await expect(page.locator('.ig .ic .ig-chip img').first()).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.ig .ig-skel, .ig .ig-glyph-wait, .ig .ig-chip--wait')).toHaveCount(0)
    await expect.poll(() => page.locator('.ig .ic :is(img, svg.ig-sym)').evaluateAll(
      (cells) => cells.length > 0 && cells.every((c) => getComputedStyle(c).opacity === '1' && (c.matches('svg')
        ? !!document.querySelector(`#ig-sprite ${c.querySelector('use').getAttribute('href')}`)
        : c.complete && c.naturalWidth > 0)),
    )).toBe(true)

    const rows = await page.locator('.ig').evaluate((grid) => {
      const byRow = new Map()
      for (const cell of grid.querySelectorAll('.ic')) {
        const top = Math.round(cell.getBoundingClientRect().top)
        const img = cell.querySelector('img, svg.ig-sym').getBoundingClientRect().top
        const name = cell.querySelector('.ic-name').getBoundingClientRect().top
        const list = byRow.get(top) || []
        const height = cell.querySelector('img, svg.ig-sym').getBoundingClientRect().height
        list.push({ coloured: !!cell.querySelector('.ig-chip'), packed: !!cell.querySelector('.ic-pack'), img: img - top, mid: img - top + height / 2, name: name - top })
        byRow.set(top, list)
      }
      return [...byRow.values()]
    })
    // Offsets are measured from each cell's top, so mono and coloured cells compare even when
    // the result count puts them on different rows.
    const cells = rows.flat()
    expect(cells.some((c) => c.coloured) && cells.some((c) => !c.coloured), 'the fixture search no longer returns mono and coloured cells').toBe(true)
    expect(cells.every((c) => c.packed), 'cells in a multi-pack result carry a pack line').toBe(true)
    const spread = (key) => Math.max(...cells.map((c) => c[key])) - Math.min(...cells.map((c) => c[key]))
    // A Logo.dev brand mark is a 28px image where the other glyphs are 24px, so its top sits 2px
    // higher; what must agree is where the glyph is centred in its cell (the same as the top for 24px art).
    expect(spread('mid'), 'glyph centres across mono and coloured cells').toBeLessThanOrEqual(1)
    expect(spread('name'), 'name tops across mono and coloured cells').toBeLessThanOrEqual(1)
  })
})

// While a signed-in search is held, the skeleton cycles its slots through every
// pack, coloured ones included. Each slot must reserve the 24px the loaded glyph
// takes and start at the same height in its cell, so nothing moves on arrival.
test.describe('the search skeleton in a multi-pack scope at 1440', () => {
  test.skip(isLiveIconify(), 'this test holds the search')

  test('every slot is 24px and sits where the loaded glyph will', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page, { plan: 'pro' })
    let release
    const held = new Promise((resolve) => { release = resolve })
    // Hold the pack heads too, so the skeleton is what answers the typed search.
    const heads = await holdIconHeads(page)
    await page.route((u) => ICONIFY_HOSTS.includes(u.hostname) && u.pathname === '/search',
      async (route) => { await held; await route.fallback() })
    try {
      await go(page, '/create/icons')
      await expect(page.locator('.ig-skel').first()).toBeVisible()
      await page.getByLabel('Search icons').first().fill('star')
      await page.waitForRequest((r) => new URL(r.url()).pathname === '/search')
      await expect(page.locator('.ig .ig-skel').first()).toBeVisible()
      // Offsets from each cell's own top: row position cannot hide a difference.
      // A cell with no glyph in it (none drawn yet, or none to draw) answers null and is left out of the comparison.
      const offsets = (selector) => page.locator('.ig').evaluate((grid, sel) => [...grid.children].map((cell) => {
        const glyph = cell.querySelector(sel)
        if (!glyph) return null
        const box = glyph.getBoundingClientRect()
        return { top: box.top - cell.getBoundingClientRect().top, height: box.height }
      }), selector)
      const waiting = (await offsets('.ig-skel-slot')).filter(Boolean)
      expect(waiting.length).toBeGreaterThan(13)
      expect(await page.locator('.ig .ig-skel-slot:not(.ig-skel-slot--mono)').count(),
        'positive control: some skeleton slots stand in for coloured packs').toBeGreaterThan(0)
      for (const slot of waiting) expect(slot.height, 'a skeleton slot is not 24px tall').toBe(24)
      expect(new Set(waiting.map((s) => Math.round(s.top))).size, 'skeleton slots start at different heights').toBe(1)

      release()
      await expect(page.locator('.ig-skel')).toHaveCount(0)
      await expect(page.locator('.ig .ic .ig-chip img').first()).toBeVisible({ timeout: 20_000 })
      // The merged search brings cells from more packs, so measure once every glyph has landed.
      await expect(page.locator('.ig .ig-glyph-wait, .ig .ig-chip--wait')).toHaveCount(0, { timeout: 20_000 })
      const loaded = await offsets('img, svg.ig-sym')
      // Centres, not tops: a Logo.dev brand mark is 28px where a slot is 24px, and both sit centred in the cell.
      for (let i = 0; i < Math.min(waiting.length, loaded.length); i += 1) {
        if (!loaded[i]) continue
        const moved = Math.abs((loaded[i].top + loaded[i].height / 2) - (waiting[i].top + waiting[i].height / 2))
        expect(moved, `glyph ${i} moved when the results arrived`).toBeLessThanOrEqual(1)
      }
    } finally { release(); heads.release() }
  })
})
