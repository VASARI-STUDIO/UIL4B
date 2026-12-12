import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'
import { signIn } from '../tests/user-sim/helpers.js'
import { DEFAULT_DESIGN } from '../src/data/designDefaults.js'
import { contrastRatio } from '../src/utils/colors.js'

const baseURL = process.argv[2] || 'http://127.0.0.1:5183'
const captureDir = process.argv[3]
if (captureDir) await fs.mkdir(captureDir, { recursive: true })
const browser = await chromium.launch({ headless: true })
const errors = []
const brandColors = ['#164A38', '#F4F1E8', '#D4A83C', '#191B1D', '#A64E36']
const projects = [{ id: 'menu-check', name: 'Saved brand', updatedAt: '2026-12-01T00:00:00Z', design: { ...DEFAULT_DESIGN, palette: { ...DEFAULT_DESIGN.palette, colors: brandColors }, fonts: { heading: { family: 'Literata' }, body: { family: 'Instrument Sans' } }, typeScale: { base: 18, ratio: 1.2 } } }]
const capture = async (page, name) => {
  if (captureDir) await page.screenshot({ path: path.join(captureDir, `${name}.png`) })
}
const rect = (locator) => locator.evaluate((el) => {
  const box = el.getBoundingClientRect()
  return { width: box.width, height: box.height, top: box.top, bottom: box.bottom }
})
const settle = (page) => page.waitForTimeout(550)
const closeMenu = async (page) => {
  await page.keyboard.press('Escape')
  await page.locator('#pnav-mega').waitFor({ state: 'detached' })
}
const openPage = async (viewport, { theme = 'light', signedIn = true, reduced = false } = {}) => {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  if (signedIn) await signIn(page, { admin: true, projects })
  await page.addInitScript(({ theme, reduced }) => {
    localStorage.setItem('vs-t', theme)
    localStorage.setItem('vs-appearance', JSON.stringify({ reducedMotion: reduced }))
    localStorage.setItem('vs-pinned-v', '3')
    localStorage.setItem('vs-pinned-tools', JSON.stringify(['palette', 'icons']))
  }, { theme, reduced })
  await page.goto(`${baseURL}/create/palette`)
  await page.locator('.pnav').waitFor()
  await page.evaluate(() => document.fonts.ready)
  return { page, context }
}

try {
  for (const width of [1440, 1024]) {
    for (const theme of ['light', 'dark']) {
      const { page, context } = await openPage({ width, height: 900 }, { theme })
      const sizes = []
      for (const section of ['Create', 'Discover', 'Learn']) {
        await page.locator('.pnav-trigger').filter({ hasText: section }).click()
        await settle(page)
        sizes.push(await rect(page.locator('#pnav-mega')))
        const ids = await page.locator('.mx-row').evaluateAll((rows) => rows.map((row) => row.dataset.rowId))
        for (const id of ids) {
          const row = page.locator(`.mx-row[data-row-id="${id}"]`)
          await row.focus()
          await settle(page)
          assert.equal(await row.getAttribute('aria-describedby'), 'pnav-readout')
          assert.equal((await rect(page.locator('#pnav-mega'))).height, sizes[0].height)
          assert.equal(await page.locator('#pnav-mega').evaluate((el) => el.getAnimations({ subtree: true }).filter((animation) => animation.playState === 'running').length), 0, `${id} finishes`)
          const metrics = await page.locator('.mx-stage').evaluate((el) => ({ ellipsis: [...el.querySelectorAll('*')].some((node) => getComputedStyle(node).textOverflow === 'ellipsis'), output: el.querySelector('.mx-st-out')?.getBoundingClientRect().height }))
          assert.equal(metrics.ellipsis, false)
          const soon = await row.getAttribute('data-soon')
          assert.equal(metrics.output, soon ? undefined : 176)
          if (await row.getAttribute('data-live') !== null) {
            const colours = await row.evaluate((el) => {
              const canvas = document.createElement('canvas')
              canvas.width = canvas.height = 1
              const context = canvas.getContext('2d')
              const hex = (color) => {
                context.fillStyle = color
                context.fillRect(0, 0, 1, 1)
                return `#${[...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((value) => value.toString(16).padStart(2, '0')).join('')}`
              }
              const panel = getComputedStyle(el.closest('.mx-panel')).backgroundColor
              return { panel: hex(panel), names: [...el.querySelectorAll('.mx-nm,.mx-lt')].map((node) => hex(getComputedStyle(node).color)) }
            })
            for (const color of colours.names) assert.ok(contrastRatio(color, colours.panel) >= 4.5, `${id} ${theme} name contrast`)
          }
          if (id === 'palette') {
            assert.equal(await page.locator('.mx-o-sw>div').count(), 5)
            assert.ok((await page.locator('.mx-st-out').innerText()).includes(brandColors[0]))
            assert.equal(await page.locator('.mx-st-cap').innerText(), 'Shown on Saved brand')
            await capture(page, `${width}-${theme}-palette`)
          }
          if (id === 'component-designer') assert.equal(await page.locator('.mx-st-act').count(), 0)
          if (id === 'palette-library') assert.equal(await page.locator('.mx-stage .mx-pin').count(), 0)
        }
        await capture(page, `${width}-${theme}-${section.toLowerCase()}`)
        await closeMenu(page)
      }
      assert.deepEqual(sizes.map(({ width, height }) => [width, height]), Array(3).fill([Math.min(1040, width - 32), sizes[0].height]))
      const create = page.locator('.pnav-trigger').first()
      await create.focus()
      await page.keyboard.press('ArrowDown')
      await page.locator('.mx-row[data-row-id="palette"]').waitFor()
      await page.waitForTimeout(100)
      assert.equal(await page.evaluate(() => document.activeElement.dataset.rowId), 'palette')
      assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'solid')
      await page.locator('.mx-row[data-row-id="type-scale"]').focus()
      const star = page.locator('.mx-stage .mx-pin')
      assert.equal(await star.getAttribute('aria-pressed'), 'false')
      await star.focus()
      await page.keyboard.press('Space')
      assert.equal(await star.getAttribute('aria-pressed'), 'true')
      assert.ok(JSON.parse(await page.evaluate(() => localStorage.getItem('vs-pinned-tools'))).includes('type-scale'))
      await page.keyboard.press('End')
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Build a brand kit, step by step')
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Discover')
      await page.locator('#pnav-mega').waitFor({ state: 'detached' })
      await create.click()
      assert.ok((await page.locator('.mx-stage').innerText()).includes('Type Scale'))
      await closeMenu(page)
      assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Create')
      await context.close()
      console.log(`${width}px ${theme}: size, every row, output, contrast, pins and keyboard passed`)
    }
  }
  for (const [width, height] of [[390, 844], [320, 640], [600, 900], [768, 900]]) {
    const { page, context } = await openPage({ width, height }, { signedIn: false })
    await page.locator('.pnav-mobile').click()
    await page.waitForTimeout(280)
    assert.equal((await rect(page.locator('.mx-sheet'))).width, width >= 600 ? 520 : width)
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-pressed')), 'true')
    const body = await rect(page.locator('.mx-sheet-scroll'))
    const rows = await page.locator('.mx-sh-row').evaluateAll((els) => els.map((el) => ({ height: el.getBoundingClientRect().height, bottom: el.getBoundingClientRect().bottom })))
    assert.ok(rows.every((row) => row.height === 52))
    const visible = rows.filter((row) => row.bottom <= body.bottom).length
    if (width === 390) assert.ok(visible >= 7, `${visible} full rows`)
    if (width === 320) assert.ok(visible >= 5)
    const segments = await page.locator('.pnav-acc-trigger').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top))
    assert.ok(segments.every((top) => top === segments[0]))
    const footer = await rect(page.locator('.mx-sh-foot'))
    assert.ok(footer.height <= 54)
    await capture(page, `${width}-sheet`)
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Build a brand kit')
    await page.goBack()
    await page.locator('.mx-sheet').waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => document.activeElement.className), 'pnav-mobile')
    await context.close()
    console.log(`${width}px: sheet, ${visible} full rows, focus trap and Back passed`)
  }
  const { page, context } = await openPage({ width: 1440, height: 900 }, { signedIn: false, reduced: true })
  await page.locator('.pnav-trigger').first().click()
  await page.locator('.mx-row[data-row-id="font-gallery"]').focus()
  assert.equal(await page.locator('.mx-row[data-live] .mx-f3').evaluate((el) => getComputedStyle(el).opacity), '1')
  await page.locator('.mx-row[data-row-id="icons"]').focus()
  assert.equal(await page.locator('.mx-row[data-live] .mx-i2').evaluate((el) => getComputedStyle(el).opacity), '1')
  await page.locator('.mx-row[data-row-id="palette"]').focus()
  assert.equal(await page.locator('.mx-st-cap').innerText(), 'Shown on a sample brand')
  await capture(page, 'reduced-motion-sample')
  await context.close()
  assert.deepEqual(errors, [])
  console.log('Reduced motion, sample fallback and uncaught-error checks passed')
} finally {
  await browser.close()
}
