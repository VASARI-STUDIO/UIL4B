// Font Gallery pop-ups use specimen rows: the Compare dialog is one row per face
// (name, category on its own line, the sample at the chosen size, then Copy
// import and Remove), and the detail dialog's weight ramp uses the same row
// grammar and is capped at 880px wide.
//
// Each check fails on the old build:
//   compare rows      `.fg-compare-cols` / `.fg-compare-col` still in the markup
//   category line     put `.fg-row-cat` back on the name's line (flex-direction: row)
//   sample size       default size back to 40, or the clamp not 3 / 2 lines
//   remove            `Remove` not unmounting the row, or not 44px
//   weight ramp       show all variants regardless of count (no "Showing 4 of 9")
//   sheet width       `.fgd { width: min(1120px, 100%) }` at 1024 and up
//   reduced motion    remove the `.fg-row` transition guard under data-reduced-motion
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const CATALOGUE = {
  fonts: [
    { family: 'Lora', category: 'serif', variants: [400, 500, 600, 700], subsets: ['latin'], popularity: 0 },
    { family: 'Inter', category: 'sans-serif', variants: [100, 200, 300, 400, 500, 600, 700, 800, 900], subsets: ['latin'], popularity: 1 },
    { family: 'Merriweather', category: 'serif', variants: [300, 400, 700, 900], subsets: ['latin'], popularity: 2 },
  ],
}

const WIDTHS = [390, 768, 1440]
const THEMES = ['light', 'dark']

async function openCompare(page, width, theme = 'light') {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: theme })
  await page.route('**/api/fonts', (route) => route.fulfill({ json: CATALOGUE }))
  await go(page, '/create/font-gallery')
  await expect(page.locator('.fg-card').first()).toBeVisible()
  await page.locator('.fg-card-compare').nth(0).click()
  await page.locator('.fg-card-compare').nth(1).click()
  await page.locator('.fg-compare-tray .fg-dock-ink').click()
  const dialog = page.getByRole('dialog', { name: /Comparing 2 typefaces/ })
  await expect(dialog).toBeVisible()
  await settled(page)
  return dialog
}

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    test.describe(`Compare dialog at ${width}, ${theme}`, () => {
      test('is one specimen row per face, with no side-by-side columns', async ({ page }) => {
        watch(page, 'designer comparing two faces')
        const dialog = await openCompare(page, width, theme)
        await expect(dialog.locator('.fg-compare-cols, .fg-compare-col')).toHaveCount(0)
        const rows = dialog.locator('ul.fg-rows > li.fg-row')
        await expect(rows).toHaveCount(2)

        const boxes = await rows.evaluateAll(nodes => nodes.map(n => {
          const r = n.getBoundingClientRect()
          return { x: Math.round(r.x), top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width) }
        }))
        // Stacked, not side by side: same left edge, the second starts below the first.
        expect(boxes[1].x).toBe(boxes[0].x)
        expect(boxes[1].top).toBeGreaterThanOrEqual(boxes[0].bottom - 1)

        // Rows are divided by a hairline, not boxed in cards.
        const rowStyle = await rows.first().evaluate(n => {
          const s = getComputedStyle(n)
          return { bottom: s.borderBottomWidth, top: s.borderTopWidth, radius: s.borderRadius }
        })
        expect(rowStyle.bottom).toBe('1px')
        expect(rowStyle.top).toBe('0px')
        expect(rowStyle.radius).toBe('0px')
      })

      test('the category sits on its own line under the name, and the sample starts at 24px', async ({ page }) => {
        watch(page, 'designer reading the row header')
        const dialog = await openCompare(page, width, theme)
        const row = dialog.locator('.fg-row').first()
        const name = await row.locator('.fg-row-name').boundingBox()
        const cat = await row.locator('.fg-row-cat').boundingBox()
        expect(cat.y, 'the category is below the name').toBeGreaterThanOrEqual(name.y + name.height - 2)
        expect(Math.abs(cat.x - name.x), 'and aligned to it').toBeLessThanOrEqual(2)
        await expect(row.locator('.fg-row-cat')).toHaveText(/ · \d+ weights?$/)

        const type = await row.evaluate(n => ({
          name: parseFloat(getComputedStyle(n.querySelector('.fg-row-name')).fontSize),
          sample: parseFloat(getComputedStyle(n.querySelector('.fg-row-sample')).fontSize),
          clamp: getComputedStyle(n.querySelector('.fg-row-sample')).webkitLineClamp,
        }))
        expect(type.name).toBe(28)
        expect(type.sample).toBe(24)
        expect(type.clamp).toBe(width >= 768 ? '2' : '3')

        // The size range still sets the sample.
        await dialog.getByLabel('Size').fill('60')
        await expect(row.locator('.fg-row-sample')).toHaveCSS('font-size', '60px')
      })

      test('Copy import and Remove are 44px and sit at the row end (under the sample on a phone)', async ({ page }) => {
        watch(page, 'designer reaching for a row action')
        const dialog = await openCompare(page, width, theme)
        const row = dialog.locator('.fg-row').first()
        const copy = await row.getByRole('button', { name: 'Copy import' }).boundingBox()
        const remove = await row.getByRole('button', { name: /^Remove .* from the comparison$/ }).boundingBox()
        const sample = await row.locator('.fg-row-sample').boundingBox()
        const rowBox = await row.boundingBox()
        for (const b of [copy, remove]) expect(Math.round(b.height)).toBeGreaterThanOrEqual(44)
        expect(Math.round(remove.width)).toBeGreaterThanOrEqual(44)
        if (width >= 768) {
          expect(remove.x + remove.width, 'Remove sits at the right end').toBeGreaterThan(rowBox.x + rowBox.width - 4)
          expect(copy.y + copy.height, 'actions sit above the sample').toBeLessThanOrEqual(sample.y + 1)
        } else {
          expect(copy.y, 'actions drop under the sample').toBeGreaterThanOrEqual(sample.y + sample.height - 1)
          expect(copy.x, 'left-aligned').toBeLessThanOrEqual(rowBox.x + 2)
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      })
    })
  }
}

test.describe('Compare dialog: Remove', () => {
  test('the row fades out before it unmounts', async ({ page }) => {
    watch(page, 'designer dropping a face')
    const dialog = await openCompare(page, 1440)
    await page.evaluate(() => document.documentElement.setAttribute('data-reduced-motion', 'false'))
    const row = dialog.locator('.fg-row').first()
    await row.getByRole('button', { name: /^Remove .* from the comparison$/ }).click()
    await expect(row).toHaveClass(/is-leaving/)
    // Dropping to one face closes the comparison once the fade ends.
    await expect(dialog).toBeHidden()
  })

  test('a three-face comparison drops the row for the face removed and keeps the others', async ({ page }) => {
    watch(page, 'designer dropping one of three faces')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.route('**/api/fonts', (route) => route.fulfill({ json: CATALOGUE }))
    await go(page, '/create/font-gallery')
    await expect(page.locator('.fg-card').first()).toBeVisible()
    await page.evaluate(() => document.documentElement.setAttribute('data-reduced-motion', 'true'))
    for (const i of [0, 1, 2]) await page.locator('.fg-card-compare').nth(i).click()
    await page.locator('.fg-compare-tray .fg-dock-ink').click()
    // The dialog's name follows the count ("Comparing 3", then "Comparing 2").
    const dialog = page.getByRole('dialog', { name: /Comparing \d typefaces/ })
    await expect(dialog).toHaveAccessibleName(/Comparing 3 typefaces/)
    await expect(dialog.locator('.fg-row')).toHaveCount(3)
    await dialog.getByRole('button', { name: 'Remove Inter from the comparison' }).click()
    // Reduced motion: gone on the click itself, with no fade in between.
    expect(await dialog.locator('.fg-row').count()).toBe(2)
    await expect(dialog.getByRole('button', { name: 'Remove Inter from the comparison' })).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: 'Remove Lora from the comparison' })).toBeVisible()
    await expect(dialog).toHaveAccessibleName(/Comparing 2 typefaces/)
  })
})

// The dialogs slide in; measure only once every running animation has finished,
// or two boxes read a few frames apart disagree. Only time-based animations:
// a scroll-driven one (the chip rail's edge fade) never finishes.
async function settled(page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline instanceof DocumentTimeline).map((a) => a.finished.catch(() => {}))))
}

async function openDetail(page, width, family) {
  await page.setViewportSize({ width, height: 900 })
  await page.route('**/api/fonts', (route) => route.fulfill({ json: CATALOGUE }))
  await go(page, '/create/font-gallery')
  await expect(page.locator('.fg-card').first()).toBeVisible()
  await page.getByLabel('Search font families').fill(family)
  await expect(page.locator('.fg-card')).toHaveCount(1)
  await page.locator('.fg-card-open').first().click()
  const dialog = page.getByRole('dialog', { name: family })
  await expect(dialog).toBeVisible()
  await settled(page)
  return dialog
}

for (const width of WIDTHS) {
  test.describe(`Detail dialog at ${width}`, () => {
    test('five or fewer weights all show, as rows with the label above the words', async ({ page }) => {
      watch(page, 'designer reading Lora weights')
      const dialog = await openDetail(page, width, 'Lora')
      await expect(dialog.locator('.fgd-weight')).toHaveCount(4)
      await expect(dialog.locator('.fgd-weights-more')).toHaveCount(0)
      const first = dialog.locator('.fgd-weight').first()
      const tag = await first.locator('.fgd-weight-tag').boundingBox()
      const line = await first.locator('.fgd-weight-line').boundingBox()
      expect(line.y, 'the words sit under the label').toBeGreaterThanOrEqual(tag.y + tag.height - 1)
    })

    test('more than five weights show four, and say how many are left', async ({ page }) => {
      watch(page, 'designer reading Inter weights')
      const dialog = await openDetail(page, width, 'Inter')
      await expect(dialog.locator('.fgd-weight')).toHaveCount(4)
      await expect(dialog.locator('.fgd-weights-more')).toHaveText(/^Showing 4 of 9 weights\. .+/)
    })
  })
}

test.describe('Detail dialog width', () => {
  test('is capped at 880px at 1440', async ({ page }) => {
    watch(page, 'designer on a wide screen')
    const dialog = await openDetail(page, 1440, 'Lora')
    const box = await dialog.boundingBox()
    expect(Math.round(box.width)).toBe(880)
  })

  test('is still 560px at 768', async ({ page }) => {
    watch(page, 'designer on a tablet')
    const dialog = await openDetail(page, 768, 'Lora')
    const box = await dialog.boundingBox()
    expect(Math.round(box.width)).toBe(560)
  })
})

test.describe('Compare title on a phone', () => {
  for (const width of [320, 390]) {
    test(`stays on one line beside Clear and Close at ${width}, and keeps its full name`, async ({ page }) => {
      watch(page, 'designer comparing on a small phone')
      const dialog = await openCompare(page, width)
      const title = dialog.locator('.fg-compare-title')
      await expect(dialog).toHaveAccessibleName('Comparing 2 typefaces')
      const t = await title.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const line = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.3
        const lead = el.querySelector('.fg-compare-title-lead').getBoundingClientRect()
        return { lines: Math.round(r.height / line), right: r.right, leadWidth: lead.width }
      })
      expect(t.leadWidth, 'the visible title drops "Comparing" (hidden visually, still read out)').toBeLessThanOrEqual(1)
      expect(t.lines, 'the title is one line').toBe(1)
      const actions = await dialog.locator('.fg-compare-head-actions').boundingBox()
      expect(t.right, 'the title ends before the buttons').toBeLessThanOrEqual(actions.x)
      const box = await dialog.boundingBox()
      expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5)
    })
  }

  test('reads "Comparing 2 typefaces" in full from 768', async ({ page }) => {
    const dialog = await openCompare(page, 768)
    expect((await dialog.locator('.fg-compare-title').innerText()).trim()).toBe('Comparing 2 typefaces')
    expect((await dialog.locator('.fg-compare-title-lead').boundingBox()).width, '"Comparing" is shown').toBeGreaterThan(40)
  })
})
