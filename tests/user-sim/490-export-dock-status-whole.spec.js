// THE EXPORT DIALOG'S DOCK SAYS EVERY SENTENCE IN FULL.
//
// The status line in the dock (the lock lines, the signed-out and Free lines, the download line) is never cut: not by a line clamp, not by
// a one-line ellipsis. It takes the lines it needs; at 768 and 390 it sits above one row of buttons that never wraps. Only the file
// name in the download line may be shortened (its middle), on a line of its own, and the tick stays on the line with "Downloaded".
// Measured in the rendered dialog at 1440, 768 and 390: scrollHeight against clientHeight, the text-overflow of every element in the
// line, and where each piece sits. Copy is written out here, not read from src/.
//
// MUTATIONS (each break must fail the group named after it):
//   - bring back -webkit-line-clamp:2 on .xd-dock .xd-status            -> "the Pro-template lock line" and "the download line" (scrollHeight)
//   - bring back white-space:nowrap + text-overflow:ellipsis at 390      -> the same, at 390
//   - .xd-fn back to inline-flex (the name shares a line with the text)  -> "the download line" (name on its own line)
//   - .xd-done-l back to inline (the tick wraps away from Downloaded)    -> "the download line" (tick on the line with Downloaded)
//   - the menu dock back to one nowrap row                               -> "the Pro-template lock line" at 768 (status above the buttons)
//   - "No watermark." back on a Pro account's line                       -> "a Pro account's line"
//   - "Pro template" back on the brand book's sample line                -> "the brand book"
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { PRO_TEMPLATE_LINE, chooseFormat, chooseTemplate, exportPanel, primaryButton, dockStatus, kitCard } from './export-rows.js'
import { mockThemeApi } from './export-theme-mock.js'

const ROUTE = '/projects/harbour/export'
const BOARD = '/create/palette?c=1F4B8E,2E7BB8,3FA9A0'
const SIZES = [
  { name: '1440', width: 1440, height: 900 },
  { name: '768', width: 768, height: 1024 },
  { name: '390', width: 390, height: 844 },
]

function savedProject(name = 'Harbour') {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  design.fonts.heading.family = 'Manrope'
  design.fonts.body.family = 'Manrope'
  const now = new Date().toISOString()
  return { id: 'harbour', name, design, createdAt: now, updatedAt: now }
}

async function open(page, { plan, file, name }) {
  await signIn(page, { plan, uid: `test-uid-dock-${plan}`, projects: [savedProject(name)] })
  await go(page, ROUTE)
  const panel = exportPanel(page)
  await expect(panel).toBeVisible()
  await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
  await chooseFormat(panel, file)
  await page.mouse.move(0, 0)
  return panel
}

/** What the dock's status looks like on screen: its box, whether anything is cut, and where its pieces sit. */
const measure = (panel) => panel.evaluate((root) => {
  const status = root.querySelector('.xd-dock .xd-status')
  const line = root.querySelector('.xd-dock-line')
  const rect = (el) => (el ? el.getBoundingClientRect() : null)
  // Anything in the line that clips its text with an ellipsis (the file name's head is the one allowed), or overflows its own box sideways.
  const cut = [status, ...status.querySelectorAll('*')]
    .filter((el) => !el.classList.contains('xd-fn-h'))
    .filter((el) => getComputedStyle(el).textOverflow === 'ellipsis' || el.scrollWidth > el.clientWidth + 1)
    .map((el) => el.className || el.tagName)
  const buttons = [...root.querySelectorAll('.xd-dock .xd-act')].map((b) => rect(b))
  const tick = rect(status.querySelector('.xd-tick'))
  const word = rect(status.querySelector('.xd-done-l strong'))
  const name = rect(status.querySelector('.xd-fn'))
  const holds = rect(status.querySelector('.xd-holds'))
  const head = status.querySelector('.xd-fn-h')
  return {
    text: status.textContent,
    status: { scrollHeight: status.scrollHeight, clientHeight: status.clientHeight },
    line: { scrollHeight: line.scrollHeight, clientHeight: line.clientHeight },
    clamp: getComputedStyle(status).webkitLineClamp,
    cut,
    statusBottom: rect(status).bottom,
    buttonTops: buttons.map((b) => Math.round(b.top)),
    buttonHeights: buttons.map((b) => Math.round(b.height)),
    buttonsTop: Math.min(...buttons.map((b) => b.top)),
    tick, word, name, holds,
    nameCut: head ? head.scrollWidth > head.clientWidth + 1 : false,
  }
})

/** The status is whole: its box holds all its text, nothing is clipped by an ellipsis, and the buttons are one row. */
function expectWhole(m, size, why) {
  const tag = `${why} at ${size.name}`
  expect(m.status.scrollHeight, `${tag}: the status box holds its text`).toBeLessThanOrEqual(m.status.clientHeight)
  expect(m.line.scrollHeight, `${tag}: the dock's line holds its text`).toBeLessThanOrEqual(m.line.clientHeight)
  expect(m.clamp, `${tag}: no line clamp`).toBe('none')
  expect(m.cut, `${tag}: nothing in the line is cut by an ellipsis`).toEqual([])
  expect(new Set(m.buttonTops).size, `${tag}: the buttons are one row`).toBe(1)
  if (size.width < 1000) {
    expect(m.statusBottom, `${tag}: the status sits above the buttons`).toBeLessThanOrEqual(m.buttonsTop)
    for (const h of m.buttonHeights) expect(h, `${tag}: the buttons are at least 48px tall`).toBeGreaterThanOrEqual(48)
  }
}

for (const size of SIZES) {
  test.describe(`the dock status at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } })

    test('the Pro-template lock line is whole', async ({ page }) => {
      watch(page, `the Pro-template lock line at ${size.name}`)
      const panel = await open(page, { plan: 'free', file: 'kit' })
      await chooseTemplate(panel, 'Keynote')
      await expect(primaryButton(panel)).toHaveText('Upgrade to Pro')
      const m = await measure(panel)
      expect(m.text.trim()).toBe(PRO_TEMPLATE_LINE.kit)
      expectWhole(m, size, 'the lock line')
    })

    test('the download line is whole: the tick with Downloaded, the name on its own line, then what the zip holds', async ({ page }) => {
      watch(page, `the download line at ${size.name}`)
      await mockThemeApi(page)
      const panel = await open(page, { plan: 'free', file: 'kit' })
      await Promise.all([page.waitForEvent('download'), primaryButton(panel).click()])
      await expect(dockStatus(panel)).toContainText('Downloaded')
      const m = await measure(panel)
      expect(m.text).toContain('The zip holds 25 pages, a code package and an example app.')
      expectWhole(m, size, 'the download line')
      expect(Math.abs((m.tick.top + m.tick.bottom) / 2 - (m.word.top + m.word.bottom) / 2), 'the tick is on the line with Downloaded').toBeLessThan(6)
      // The wide dock sets the status beside the buttons, so there the name shares the line with Downloaded and the dock keeps its
      // height (99-ui-kit-export: the button does not move). Narrower docks give the name a line of its own.
      if (size.name === '1440') expect(Math.abs(m.name.top - m.word.top), 'the file name follows Downloaded on its line').toBeLessThan(6)
      else expect(m.name.top, 'the file name has a line of its own, under Downloaded').toBeGreaterThanOrEqual(m.word.bottom - 1)
      expect(m.holds.top, 'the zip sentence is under the file name').toBeGreaterThanOrEqual(m.name.bottom - 1)
    })

    test('the signed-out line is whole', async ({ page }) => {
      watch(page, `the signed-out line at ${size.name}`)
      await go(page, BOARD)
      const opener = page.locator('.pnav-export:visible, .pnav-mobile:visible').first()
      await expect(opener).toBeVisible({ timeout: 15000 })
      const direct = await opener.evaluate((el) => el.classList.contains('pnav-export'))
      await opener.click()
      if (!direct) await page.locator('.pnav-sheet-row', { hasText: 'Export' }).click()
      const panel = exportPanel(page)
      await expect(panel).toBeVisible({ timeout: 15000 })
      await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
      await chooseFormat(panel, 'kit')
      await expect(primaryButton(panel)).toHaveText('Log in to export')
      const m = await measure(panel)
      expect(m.text).toContain('Free with an account.')
      expectWhole(m, size, 'the signed-out line')
    })
  })
}

test.describe('the wording the dock and the preview use for a Pro file', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  // A long project name makes the download line its longest (three lines in the wide dock); the dock is already that tall, so the
  // button does not move. Break: drop the wide dock's min-height in export-dialog.css.
  test('at 1440 a long file name in the download line does not move the button', async ({ page }) => {
    watch(page, 'the wide dock with a long file name')
    await mockThemeApi(page)
    const panel = await open(page, { plan: 'free', file: 'kit', name: 'Saltmarsh Bakery and Provisions Company' })
    const where = () => panel.locator('.xd-primary').evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, height: r.height } })
    const before = await where()
    await Promise.all([page.waitForEvent('download'), primaryButton(panel).click()])
    await expect(dockStatus(panel)).toContainText('The zip holds')
    expect(await where(), 'the button keeps its place').toEqual(before)
    // A wider font must not push the name onto a line of its own (a fourth line outgrows the dock): it stays on the row with
    // Downloaded, shortened in its middle. Break: drop the rail rule that sets .xd-done as a wrapping flex row.
    const m = await measure(panel)
    expect(Math.abs(m.name.top - m.word.top), 'the long name stays on the row with Downloaded').toBeLessThan(6)
    expect(m.nameCut, 'the long name is shortened in its middle').toBe(true)
  })

  test('a Pro account’s line says what the file holds, not what the free tier lacks', async ({ page }) => {
    watch(page, 'a Pro account’s line')
    const panel = await open(page, { plan: 'pro', file: 'kit' })
    await expect(dockStatus(panel)).toHaveText('Included in Pro. The zip holds 25 pages, a code package and an example app.')
  })

  test('the brand book is a Pro file, not a Pro template, and its way out names the free UI kit', async ({ page }) => {
    watch(page, 'the brand book')
    const panel = await open(page, { plan: 'free', file: 'book' })
    await expect(panel.getByText('Pro file: showing the sample.')).toBeVisible()
    await expect(panel.locator('.xd-stage-pro'), 'the stage badge names a Pro file too').toHaveText('Pro file')
    await expect(panel.getByText('Pro template: showing the sample.')).toHaveCount(0)
    // The book is free in no template, so the way out is the free start: the guidelines in the free kit, Toolbook (freeWayOut).
    await expect(panel.locator('.xd-wayout')).toHaveText('Export the Toolbook guidelines instead')
    await panel.locator('.xd-wayout').click()
    // The guidelines live in the kits menu, so the way out opens that menu on the free kit, not a file in the rail.
    await expect(kitCard(panel, 'Toolbook'), 'the menu opens on the free kit').toHaveAttribute('aria-pressed', 'true')
    await expect(kitCard(panel, 'Foundry'), 'a Pro kit is not the one picked').toHaveAttribute('aria-pressed', 'false')
    await expect(panel.locator('.xd-wayout'), 'the way out is gone with the Pro file').toHaveCount(0)
  })
})
