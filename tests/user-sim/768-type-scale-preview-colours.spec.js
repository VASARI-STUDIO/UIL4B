// The Type Scale preview opens on Kettlebird, in the person's own fonts and the sample colours. Their own
// colours come with Pro: pressing Yours opens the Pro pop-up, with the cans painted in their palette, and
// the scene stays in the sample colours. A palette that arrives with a saved project meets the same rule.
//
// Mutation that turns each red: return the palette from previewColours() without asking for Pro; set the
// choice before asking; drop the wait for the plan in usePreviewColours; put another scene first.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'

const MINE = ['#0F4C5C', '#E36414', '#9A031E', '#F4F1DE', '#0B1D26']
const SAMPLE = '#ff5a36'
const design = { palette: { base: MINE[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors: MINE } }
const popup = (page) => page.locator('.pg-dialog')
const primary = (dialog) => dialog.locator('.tsd-scene').evaluate((el) => getComputedStyle(el).getPropertyValue('--pv-primary').trim().toLowerCase())
const mine = (dialog) => dialog.getByRole('button', { name: /^Your/ })
const seed = (page) => page.addInitScript((d) => localStorage.setItem('vs-current-design', JSON.stringify(d)), design)

for (const who of ['signed out', 'free, with a saved project']) {
  for (const [width, height] of [[1440, 900], [768, 1024], [390, 664], [320, 568]]) {
    test(`${who} at ${width}: Kettlebird opens in the sample colours, and their own ask for Pro in every scene`, async ({ page }) => {
      watch(page, `a ${who} visitor previewing a type scale`)
      await page.setViewportSize({ width, height })
      await seed(page)
      if (who !== 'signed out') {
        const at = new Date(Date.UTC(2026, 8, 1)).toISOString()
        await signIn(page, { plan: 'free', projects: [{ id: 'seed-1', name: 'Mine', design, createdAt: at, updatedAt: at }] })
      }
      await go(page, '/create/type-scale')
      const dialog = await openTypeScalePreview(page)
      await expect(dialog.locator('.ps-title').first()).toContainText('Kettlebird')
      await expect.poll(() => primary(dialog)).toBe(SAMPLE)

      await expect(mine(dialog)).toHaveAccessibleName(/Pro/)
      const box = await mine(dialog).boundingBox()
      expect(Math.min(box.width, box.height), 'a full touch target').toBeGreaterThanOrEqual(44)
      await mine(dialog).click()
      await expect(popup(page).getByRole('heading').first()).toHaveText('See your fonts and colours together')
      await expect(popup(page).locator('.tsd-pro .kb-real[data-state="ready"]'), 'the picture is their colours on the cans').toHaveCount(3)
      expect(await primary(dialog), 'the scene behind keeps the sample colours').toBe(SAMPLE)
      await page.keyboard.press('Escape')
      await expect(popup(page)).toHaveCount(0)
      await expect(dialog, 'Escape shuts the pop-up only').toBeVisible()
      await expect(mine(dialog), 'focus goes back').toBeFocused()

      if (width >= 768) {
        const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
        for (let i = 0; i < await tabs.count(); i += 1) {
          await tabs.nth(i).click()
          expect(await primary(dialog)).toBe(SAMPLE)
          const painted = (await dialog.locator('.tsd-scene').evaluate((el) => el.outerHTML)).toLowerCase()
          for (const c of MINE) expect(painted, `${c} is not in the scene`).not.toContain(c.toLowerCase())
        }
      }
    })
  }
}

test('a Pro member opens on their own colours, can switch to the sample, and never meets the pop-up', async ({ page }) => {
  watch(page, 'a Pro member previewing a type scale')
  await seed(page)
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/type-scale')
  const dialog = await openTypeScalePreview(page)
  await expect.poll(() => primary(dialog)).toBe(MINE[0].toLowerCase())
  await expect(mine(dialog)).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.locator('.tsd-lock')).toHaveCount(0)
  await dialog.getByRole('button', { name: /^Sample/ }).click()
  await expect.poll(() => primary(dialog)).toBe(SAMPLE)
  await mine(dialog).click()
  await expect.poll(() => primary(dialog)).toBe(MINE[0].toLowerCase())
  await expect(popup(page)).toHaveCount(0)
})

test('a Pro member with no palette yet is offered the Palette Builder', async ({ page }) => {
  watch(page, 'a Pro member with a blank project')
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/type-scale')
  const dialog = await openTypeScalePreview(page)
  await expect.poll(() => primary(dialog)).toBe(SAMPLE)
  await expect(dialog.getByRole('link', { name: 'Make a palette to see it here' })).toHaveAttribute('href', /\/create\/palette/)
})

test('a visitor with no palette is not shown colours that are not theirs', async ({ page }) => {
  watch(page, 'a first-time visitor on a phone')
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/type-scale')
  const dialog = await openTypeScalePreview(page)
  await expect(mine(dialog)).toContainText('Yours')
  await expect(mine(dialog).locator('.tsd-dots')).toHaveCount(0)
  await mine(dialog).click()
  const painted = await popup(page).locator('.tsd-pro').evaluate((el) => el.style.background)
  expect(painted, 'the picture is the sample page').toBe(await dialog.locator('.tsd-scene').evaluate((el) => getComputedStyle(el).backgroundColor))
})

// Mutation: put flex-wrap back on the phone's bottom bar, or drop its container rules.
for (const text of [100, 200]) {
  for (const width of [320, 344, 360, 375, 390, 412, 430]) {
    test(`the bottom bar is one row at ${width} with text at ${text}%`, async ({ page }) => {
      watch(page, 'someone who reads with larger text')
      await page.setViewportSize({ width, height: 664 })
      await seed(page)
      await go(page, '/create/type-scale')
      const dialog = await openTypeScalePreview(page)
      await page.evaluate((t) => { document.documentElement.style.fontSize = `${t}%` }, text)
      const bar = dialog.locator('.ps-dock')
      const read = () => bar.evaluate((el) => {
        const boxes = [...el.children].filter((c) => c.offsetWidth > 0).map((c) => c.getBoundingClientRect())
        return {
          count: boxes.length,
          oneRow: boxes.every((b) => Math.abs(b.top - boxes[0].top) < 2),
          apart: boxes.every((b, i) => i === 0 || b.left >= boxes[i - 1].right),
          inside: boxes[boxes.length - 1].right <= el.getBoundingClientRect().right,
          big: boxes.every((b) => b.width >= 43.5 && b.height >= 43.5),
          cut: [...el.querySelectorAll('.ps-quiet,.ps-pick,.ps-pick span')].some((c) => c.scrollWidth > c.clientWidth + 1),
        }
      })
      await expect.poll(read).toEqual({ count: 3, oneRow: true, apart: true, inside: true, big: true, cut: false })
      await expect(mine(dialog).getByText('Yours', { exact: true })).toBeVisible()
    })
  }
}

// Mutation: give the notice bar or the tall rows back to a phone held sideways.
for (const [width, height] of [[568, 320], [640, 360], [667, 375], [740, 360], [780, 360], [844, 390], [896, 414], [932, 430]]) {
  test(`sideways at ${width}x${height}: the whole headline shows on opening`, async ({ page }) => {
    watch(page, 'someone holding the phone sideways')
    await page.setViewportSize({ width, height })
    await go(page, '/create/type-scale')
    const dialog = await openTypeScalePreview(page)
    const headline = dialog.locator('[data-headline]')
    await expect(headline).toBeVisible()
    await expect.poll(() => headline.evaluate((el) => {
      const more = document.querySelector('.tsd .tp-more-anchor:not([aria-hidden])')?.getBoundingClientRect()
      const stage = el.closest('.tp-stage').getBoundingClientRect()
      const box = el.getBoundingClientRect()
      return box.top >= stage.top && box.bottom <= (more ? more.top : stage.bottom)
    }), 'nothing covers or cuts it').toBe(true)
    // Each can shows at least two thirds of itself, clear of the words.
    await expect(dialog.locator('.kb-plate[data-ready="true"]')).toBeAttached()
    await page.waitForTimeout(800)
    const cans = await dialog.locator('.kb-plate .kb-real').evaluateAll((els) => els.map((el) => {
      const c = el.getBoundingClientRect()
      const s = el.closest('.tp-stage').getBoundingClientRect()
      return { shown: Math.round((100 * (Math.min(c.bottom, s.bottom) - Math.max(c.top, s.top))) / c.height), inside: c.left >= s.left && c.right <= s.right }
    }))
    expect(cans.length).toBe(3)
    for (const can of cans) { expect(can.shown).toBeGreaterThanOrEqual(66); expect(can.inside).toBe(true) }
  })
}

// Mutation: let the button's mark sit back in the button.
for (const [width, height] of [[390, 664], [768, 1024], [1440, 900]]) {
  test(`Check sizes on the phone page at ${width}: no mark sits on a button's label`, async ({ page }) => {
    watch(page, 'someone checking the sizes in the phone page')
    await page.addInitScript(() => sessionStorage.setItem('tsd-check-sizes', '1'))
    await page.setViewportSize({ width, height })
    await go(page, '/create/type-scale')
    const dialog = await openTypeScalePreview(page)
    if (width >= 768) await dialog.getByRole('button', { name: 'Phone', exact: true }).click()
    await expect(dialog.locator('.tsd-scene.is-narrow[data-marks="on"]')).toBeVisible()
    expect(await dialog.locator('.tsd-kb-btn').evaluate((el) => {
      const mark = el.querySelector('.tsd-mk').getBoundingClientRect()
      const above = document.querySelector('.tsd-kb-copy > .tsd-t').getBoundingClientRect()
      return mark.height > 0 && mark.bottom <= el.getBoundingClientRect().top && mark.top >= above.bottom
    })).toBe(true)
  })
}

// Mutation: let the phone's cans fall from above the headline again.
for (const [width, height] of [[320, 568], [390, 664], [430, 932], [568, 320], [844, 390], [932, 430], [768, 1024], [1440, 900]]) {
  test(`opening at ${width}x${height}: no can crosses the headline on its way in`, async ({ page }) => {
    watch(page, 'someone watching the preview open')
    await page.addInitScript(() => {
      window.canFrames = { moving: 0, crossed: 0 }
      const look = () => {
        const words = document.querySelector('.tsd [data-headline]')
        if (words) {
          const range = document.createRange()
          range.selectNodeContents(words)
          const lines = [...range.getClientRects()]
          for (const can of document.querySelectorAll('.tsd .kb-plate[data-ready="true"] .kb-real')) {
            if (can.getAnimations().some((a) => a.playState === 'running')) window.canFrames.moving += 1
            const c = can.getBoundingClientRect()
            if (lines.some((l) => l.left < c.right && l.right > c.left && l.top < c.bottom && l.bottom > c.top)) window.canFrames.crossed += 1
          }
        }
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    await page.setViewportSize({ width, height })
    await go(page, '/create/type-scale')
    const dialog = await openTypeScalePreview(page)
    await expect(dialog.locator('.kb-plate[data-ready="true"]').first()).toBeAttached()
    await page.waitForTimeout(1200)
    expect(await page.evaluate(() => window.canFrames.crossed)).toBe(0)
  })
}

// Mutation: put a fixed margin back beside the scene, whatever its scale.
for (const [width, height] of [[768, 1024], [900, 1000], [1024, 768], [1440, 900]]) {
  test(`Check sizes on the desktop page at ${width}: every mark is whole and clear of the words, in every scene`, async ({ page }) => {
    watch(page, 'someone checking the sizes on a tablet')
    await page.addInitScript(() => sessionStorage.setItem('tsd-check-sizes', '1'))
    await page.setViewportSize({ width, height })
    await go(page, '/create/type-scale')
    const dialog = await openTypeScalePreview(page)
    const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
    for (let i = 0; i < await tabs.count(); i += 1) {
      await tabs.nth(i).click()
      await dialog.getByRole('button', { name: 'Desktop', exact: true }).click()
      await expect(dialog.locator('.tsd-scene.is-wide[data-marks="on"]')).toBeVisible()
      await expect.poll(() => dialog.locator('.tsd-scene').evaluate((el) => {
        const page = el.getBoundingClientRect()
        return [...el.querySelectorAll('.tsd-mk')].filter((m) => m.getClientRects().length).map((m) => m.getBoundingClientRect())
          .filter((b) => b.left < page.left || b.right > page.right).length
      }), `scene ${i + 1}`).toBe(0)
      // Nor does a mark sit behind the Docs page's code, on any device it is drawn for.
      for (const device of ['Tablet', 'Desktop']) {
        await dialog.getByRole('button', { name: device, exact: true }).click()
        await expect(dialog.locator(`.tsd-scene.${device === 'Tablet' ? 'is-mid' : 'is-wide'}`)).toBeVisible()
        expect(await dialog.locator('.tsd-scene').evaluate((el) => {
          const page = el.getBoundingClientRect()
          const code = [...el.querySelectorAll('.tsd-d-code')].map((c) => c.getBoundingClientRect())
          return [...el.querySelectorAll('.tsd-mk')].filter((m) => m.getClientRects().length).filter((m) => {
            const b = m.getBoundingClientRect()
            return b.left < page.left || b.right > page.right || code.some((c) => b.left < c.right && b.right > c.left && b.top < c.bottom && b.bottom > c.top)
          }).map((m) => m.textContent)
        }), `scene ${i + 1}, ${device}: marks covered or cut`).toEqual([])
      }
      // The margin the marks stand in never squeezes a headline until it breaks inside a word.
      expect(await dialog.locator('.tsd-scene').evaluate((el) => [...el.querySelectorAll('h1,h2')].filter((h) => {
        const text = [...h.childNodes].find((n) => n.nodeType === 3 && n.data.trim())
        if (!text) return false
        return [...text.data.matchAll(/\S+/g)].some((m) => {
          const range = document.createRange()
          range.setStart(text, m.index)
          range.setEnd(text, m.index + m[0].length)
          return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1
        })
      }).map((h) => h.textContent)), `scene ${i + 1}: words broken`).toEqual([])
    }
  })
}

// Mutation: keep room in the footer for the count of places while nothing is outlined.
for (const [width, height] of [[768, 1024], [900, 1000], [1024, 768], [1280, 720]]) {
  test(`the preview footer at ${width}: a whole size chip shows in every scene and outlines its lines`, async ({ page }) => {
    watch(page, 'someone looking up a size on a tablet')
    await page.setViewportSize({ width, height })
    await go(page, '/create/type-scale')
    const dialog = await openTypeScalePreview(page)
    const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
    for (const device of ['Phone', 'Desktop']) for (let i = 0; i < await tabs.count(); i += 1) {
      await tabs.nth(i).click()
      await dialog.getByRole('button', { name: device, exact: true }).click()
      const chip = dialog.locator('.ps-chips .ps-lg:visible').first()
      await expect.poll(() => chip.evaluate((el) => el.offsetWidth >= 60 && [el, ...el.children].every((c) => c.scrollWidth <= c.clientWidth + 1 || getComputedStyle(c).display === 'inline')), `${device}, scene ${i + 1}`).toBe(true)
      await chip.click()
      await expect(chip).toHaveAttribute('aria-pressed', 'true')
      const whole = () => chip.evaluate((el) => el.offsetWidth >= 60 && [el, ...el.children].every((c) => c.scrollWidth <= c.clientWidth + 1 || getComputedStyle(c).display === 'inline'))
      await expect.poll(whole, `${device}, scene ${i + 1}, pressed`).toBe(true)
      await chip.click()
    }
  })
}
