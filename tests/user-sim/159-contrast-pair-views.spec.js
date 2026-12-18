// /create/contrast: the pair painted on the two preview scenes (Text and Form) and what
// the legend, the notes and the Details sheet say about it. Rewritten for the preview-frame
// redesign (PR 193). RETIRED with their promise gone: the Interface / Article / Landing page /
// Specimen view pills, the "Landing" short label, and the per-view --pv-hit outline colour pick
// (the ring is now PreviewStage's own and is not coloured per pair).
//
// The pair is #777777 on #FFFFFF, 4.48:1 (worked by hand from the WCAG formula: luminance
// 0.1845, 1.05 / 0.2345 = 4.478). It misses body text by 0.02 and clears large text and UI
// parts. The ratio is FLOORED to one decimal, so it prints 4.4:1, never 4.5:1.
//
//   1. two scenes in a tablist named "Previews"; Text is first and picked; Form follows
//   2. check is on by default but nothing is traced until a legend chip is tapped
//   3. in the pair's own column every text node is the text colour or the background
//   4. the Text notes say 16 px fails at 4.4:1, 24 px passes; fails carry words and an icon
//   5. a floor, not a round: 4.48 prints 4.4:1, and #767676 (4.54) prints 4.5:1
//   6. tapping a chip rings the places that colour is used, and counts them; again clears it
//   7. Form: the legend and notes speak for parts; Check parts off removes the notes
//   8. at 390 the WCAG list and nearest colours live in a "Details" sheet behind a dock pill
//   9. neither scene scrolls the page at 1440x900 or 390x844
//
// To make each go red: 1 reorder CONTRAST_SCENES; 2 pass traceOnCheck; 3 give a scene a literal
// colour in contrast-scenes.css; 4 drop the Verdict icon or the data-fail mark; 5 swap floorRatio
// for toFixed(1); 6 stop measuring [data-role]; 7 drop the Form legend; 8 render the sheet
// content inline; 9 add height to .cs-fill.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const RGB_FG = 'rgb(119, 119, 119)'
const RGB_BG = 'rgb(255, 255, 255)'

async function openPair(page, fg = '777777') {
  await go(page, `/create/contrast?fg=${fg}&bg=FFFFFF`)
  await expect(page.locator('#cc-fg')).toHaveValue(new RegExp(fg, 'i'))
  await expect(page.locator('.cs').first()).toBeVisible()
}
const tabs = (page) => page.getByRole('tablist', { name: 'Previews' }).first()
const scene = (page, cls) => page.locator(`.cs.${cls}`)
const legend = (page, name) => page.getByRole('group', { name })

test.describe('the Contrast Checker scenes at 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('two scenes, Text first and picked, Form second', async ({ page }) => {
    watch(page, 'designer opening the contrast checker')
    await openPair(page)
    const names = await tabs(page).getByRole('tab').allInnerTexts()
    expect(names.map((n) => n.split('\n')[0].trim())).toEqual(['Text', 'Form'])
    await expect(tabs(page).getByRole('tab').first()).toHaveAttribute('aria-selected', 'true')
    await expect(scene(page, 'cs-text')).toBeVisible()
    await tabs(page).getByRole('tab', { name: /^Form/ }).click()
    await expect(scene(page, 'cs-form')).toBeVisible()
    await expect(scene(page, 'cs-text')).toHaveCount(0)
  })

  test('check is on but nothing is traced until a legend chip is tapped; tapping again clears it', async ({ page }) => {
    watch(page, 'designer tracing a size')
    await openPair(page)
    await expect(page.getByRole('button', { name: 'Check sizes' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.ps-ring')).toHaveCount(0)
    const chip = legend(page, 'Sizes').getByRole('button', { name: /^16 px/ })
    await chip.click()
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
    // The 16 px size is used by two blocks (the paragraph and the "Everything else" line).
    await expect(page.locator('.ps-ring')).toHaveCount(2)
    const trace = page.locator('.ps-trace[role="status"]')
    await expect(trace).toHaveCount(1)
    await expect(trace.locator('.ps-vh')).toContainText('used in 2 places')
    await expect(trace.locator('[aria-hidden="true"]')).toHaveText('2 places')
    await expect(page.locator('.ps-rtag')).toHaveCount(0)
    await chip.click()
    await expect(page.locator('.ps-ring')).toHaveCount(0)
  })

  test('in the pair\'s own column every text node is the text colour or the background', async ({ page }) => {
    watch(page, 'designer checking the scenes only use the pair')
    await openPair(page)
    for (const [tab, cls] of [['Text', 'cs-text'], ['Form', 'cs-form']]) {
      await tabs(page).getByRole('tab', { name: new RegExp(`^${tab}`) }).click()
      await expect(scene(page, cls)).toBeVisible()
      const found = await page.locator(`.cs.${cls} .cs-cell`).evaluateAll((cells) => {
        const bad = []
        let texts = 0
        for (const root of cells) {
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (!n.nodeValue.trim()) continue
            texts++
            const c = getComputedStyle(n.parentElement).color
            if (c !== 'rgb(119, 119, 119)' && c !== 'rgb(255, 255, 255)') bad.push(`"${n.nodeValue.trim().slice(0, 20)}" is ${c}`)
          }
        }
        return { bad, texts }
      })
      expect(found.texts, `${tab}: text was found`).toBeGreaterThan(3)
      expect(found.bad, `${tab}: text in neither ${RGB_FG} nor ${RGB_BG}`).toEqual([])
      const grounds = await page.locator(`.cs.${cls} .cs-cell`).evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))
      expect([...new Set(grounds)], `${tab}: every cell is painted on the pair's background`).toEqual([RGB_BG])
    }
  })

  test('Text: 16 px fails at 4.4:1 in words and an icon, 24 px passes, and the flag agrees', async ({ page }) => {
    watch(page, 'designer reading the Text notes')
    await openPair(page)
    const notes = page.locator('.cs-text .cs-note .cs-n')
    await expect(notes).toHaveCount(3)
    await expect(notes.nth(0)).toContainText('24 px regular, needs 3:1')
    await expect(notes.nth(0)).toContainText('Passes at 4.4:1')
    await expect(notes.nth(1)).toContainText('16 px regular, needs 4.5:1')
    await expect(notes.nth(1)).toContainText('Fails at 4.4:1')
    await expect(notes.nth(2)).toContainText('18.66 px bold, needs 3:1')
    await expect(notes.nth(2)).toContainText('Passes at 4.4:1')
    // A fail is never colour alone: it has an icon beside the words.
    await expect(notes.nth(1).locator('.cs-res.is-err svg')).toHaveCount(1)
    await expect(page.locator('.ps-flag')).toContainText('16 px fails at 4.4:1, needs 4.5:1')
    // The failing blocks carry the mark the red rule hangs from; passing ones do not.
    await expect(page.locator('.cs-text [data-fail="on"]')).toHaveCount(2)
    await expect(page.locator('.cs-text .cs-t--large[data-fail]')).toHaveCount(0)
    // Check off removes the notes and the marks.
    await page.getByRole('button', { name: 'Check sizes' }).click()
    await expect(page.locator('.cs-text .cs-n')).toHaveCount(0)
    await expect(page.locator('.cs-text [data-fail="on"]')).toHaveCount(0)
  })

  test('the ratio is floored: 4.48 prints 4.4:1 and 4.54 prints 4.5:1', async ({ page }) => {
    watch(page, 'designer reading a near miss')
    await openPair(page)
    await expect(page.locator('.cs-text .cs-note').first()).not.toContainText('4.5:1 ')
    await expect(page.locator('.cs-text .cs-res').first()).toHaveText(/at 4\.4:1$/)
    await page.locator('#cc-fg').fill('#767676')
    // 4.54:1 clears body text, so the flag reads as a pass and prints 4.5:1.
    await expect(page.locator('.ps-flag')).toContainText('Passes at every size, 4.5:1')
    await expect(page.locator('.cs-text .cs-res').nth(1)).toHaveText(/Passes at 4\.5:1$/)
  })

  test('Form: the legend names parts, the notes pass and fail by part, and Check parts removes them', async ({ page }) => {
    watch(page, 'designer reading the Form notes')
    await openPair(page)
    await tabs(page).getByRole('tab', { name: /^Form/ }).click()
    const lg = legend(page, 'Parts')
    await expect(lg.getByRole('button')).toHaveCount(2)
    await expect(lg.getByRole('button').nth(0)).toContainText('Text')
    await expect(lg.getByRole('button').nth(0)).toContainText('4.5:1')
    await expect(lg.getByRole('button').nth(1)).toContainText('Edges and ring')
    await expect(lg.getByRole('button').nth(1)).toContainText('3:1')
    await expect(page.locator('.cs-form .cs-note', { hasText: 'Text, need 4.5:1' })).toContainText('Fail at 4.4:1')
    await expect(page.locator('.cs-form .cs-note', { hasText: 'Heading, needs 3:1' })).toContainText('Pass at 4.4:1')
    await expect(page.locator('.ps-flag')).toContainText('Text fails at 4.4:1, needs 4.5:1. Edges and the ring pass')
    await lg.getByRole('button').nth(1).click()
    await expect(page.locator('.ps-ring')).toHaveCount(3)
    const trace = page.locator('.ps-trace[role="status"]')
    await expect(trace).toHaveCount(1)
    await expect(trace.locator('.ps-vh')).toContainText('used in 3 places')
    await expect(trace.locator('[aria-hidden="true"]')).toHaveText('3 places')
    await expect(page.locator('.ps-rtag')).toHaveCount(0)
    await page.getByRole('button', { name: 'Check parts' }).click()
    await expect(page.locator('.cs-form .cs-n')).toHaveCount(0)
  })

  test('the page does not scroll on either scene at 1440x900', async ({ page }) => {
    watch(page, 'designer on a laptop')
    await openPair(page)
    for (const tab of ['Text', 'Form']) {
      await tabs(page).getByRole('tab', { name: new RegExp(`^${tab}`) }).click()
      const over = await page.evaluate(() => ({ y: document.documentElement.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - innerWidth }))
      expect(over, `${tab}: the page scrolls`).toEqual({ y: expect.any(Number), x: expect.any(Number) })
      expect(over.y, `${tab}: scrolls down`).toBeLessThanOrEqual(0)
      expect(over.x, `${tab}: scrolls sideways`).toBeLessThanOrEqual(0)
    }
  })
})

test.describe('the Contrast Checker scenes on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('the WCAG list and nearest colours sit in a Details sheet behind a dock pill', async ({ page }) => {
    watch(page, 'designer on a phone reading the result')
    await openPair(page, 'AAAAAA')
    const wcag = page.getByText('WCAG 2.2', { exact: true })
    await expect(wcag).toBeHidden()
    const pill = page.locator('.cc-details')
    await expect(pill).toBeVisible()
    await pill.click()
    const sheet = page.getByRole('dialog', { name: 'Details' })
    await expect(sheet).toBeVisible()
    await expect(sheet.getByText('WCAG 2.2', { exact: true })).toBeVisible()
    await expect(sheet.getByText('Nearest passing colours')).toBeVisible()
    await sheet.getByRole('button', { name: 'Close details' }).click()
    await expect(sheet).toBeHidden()
  })

  test('the page does not scroll on either scene at 390x844', async ({ page }) => {
    watch(page, 'designer on a phone')
    await openPair(page)
    // Scenes on a phone are picked from the dock's Previews sheet.
    for (const tab of ['Text', 'Form']) {
      await page.locator('.ps-pick').click()
      await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${tab}`) }).click()
      await expect(page.getByRole('dialog', { name: 'Previews' })).toBeHidden()
      await expect(scene(page, tab === 'Text' ? 'cs-text' : 'cs-form')).toBeVisible()
      const over = await page.evaluate(() => ({ y: document.documentElement.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - innerWidth }))
      expect(over.y, `${tab}: scrolls down`).toBeLessThanOrEqual(0)
      expect(over.x, `${tab}: scrolls sideways`).toBeLessThanOrEqual(0)
    }
  })
})
