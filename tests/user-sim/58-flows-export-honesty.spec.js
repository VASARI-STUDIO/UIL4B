// FLOW 2 AND 3 — WHAT THE EXPORT PANEL PROMISES A FREE ACCOUNT, AND WHETHER
// THE FILE IT PRODUCES AGREES.
//
// 57-signed-in-session.spec.js already drives the PRO half of this door: the
// design system book walls a free account and opens for a Pro one. What had no
// rendered coverage is the half a free account actually uses — the formats it
// CAN have, and the two honesty rules the panel owes it:
//
//   1. An UNBUILT format may never offer a working button. `exportFormats.js`
//      marks tailwind/assets without `live`, and this is the file that
//      already cost this project a false claim: "full design JSON" was sold as a
//      Pro benefit on four paid surfaces while runExport() had no branch that
//      could build one. Somebody could have paid for a file the product cannot
//      make. The panel must therefore refuse in words, not merely fail.
//
//   2. A BUILT free format must produce the artefact — and must carry the
//      watermark, because /plans sells "Exports without the 'Made with UI L4B'
//      footer line" as a reason to pay. That claim is only true if the free
//      export actually HAS the line. A test that checked only the Pro side
//      would let the product start giving the paid benefit away for free and
//      never notice.
//
// ── WHY THIS READS THE DOWNLOADED FILE ─────────────────────────────────────
//
// The style guide is built in the browser and downloaded — a pure function of
// the saved design, with no server round trip and no popup. So the artefact
// itself is available to the test, and asserting on its bytes is stronger than
// asserting on the panel that produced it: a watermark rule that regressed in
// styleGuideExport.js would leave the panel looking perfect.
//
// ── THE POSITIVE CONTROL ───────────────────────────────────────────────────
//
// "The Soon button is disabled" is trivially true of a panel that failed to
// render, so the refusals are paired with the same panel handing over a real
// file one row away; and the Pro "no watermark" claim is paired with the free
// export that does carry it, plus a length check, so an empty file cannot pass.
//
// ── MUTATION ───────────────────────────────────────────────────────────────
//
// Two call sites, broken one at a time:
//
//   src/config/dialogExport.js: a category listing an unbuilt format's id (or a rail row
//        rendered for it)  →  fails "every unbuilt format … has no row and no button";
//        the control passes.
//   src/hooks/useExportRunner.js: `watermark: !proNow` on the style guide → `watermark: false`
//        fails the watermark test on its FREE half only; everything else passes.
import { chooseFormat, exportPanel, primaryButton } from './export-rows.js'
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { EXPORT_FORMATS } from '../../src/config/exportFormats.js'
// Export is dimmed until there is a design to export, so these load a palette the way a
// shared link does (?c=) rather than the untouched starting board.
const WORKED_BOARD = '/create/palette?c=1F4B8E,2E7BB8,3FA9A0'

const UNBUILT = EXPORT_FORMATS.filter((f) => !f.live)
const FREE_BUILT = EXPORT_FORMATS.filter((f) => f.live && !f.pro)

async function openPanel(page) {
  await page.getByRole('button', { name: 'Export', exact: true }).first().click()
  await expect(exportPanel(page)).toBeVisible()
}

/** The bytes the browser actually handed the user. */
async function readDownload(download) {
  const stream = await download.createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

/** Drive the panel to the HTML style guide and return the downloaded file. */
async function exportStyleGuide(page, plan) {
  await signIn(page, { plan })
  await go(page, WORKED_BOARD)
  await openPanel(page)
  await chooseFormat(page, 'html')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    primaryButton(page).click(),
  ])
  return readDownload(download)
}

test.describe('the export panel, as a free account', () => {
  test('an unbuilt format has no row, no button and no promise', async ({ page }) => {
    // MUTATION: render a row for every EXPORT_FORMATS entry (not only the built
    // groups) or restore the disabled "Export — Soon" button, and this fails.
    watch(page, 'a designer looking for an export format that is not built yet')
    await signIn(page, { plan: 'free' })
    await go(page, WORKED_BOARD)
    await openPanel(page)

    expect(UNBUILT.length, 'this test is vacuous if nothing is unbuilt').toBeGreaterThan(0)
    const panel = exportPanel(page)

    for (const fmt of UNBUILT) {
      await expect(panel.getByRole('radio', { name: new RegExp(fmt.name, 'i') }),
        `${fmt.name} is not built, so it must not be a row`).toHaveCount(0)
    }
    // The dialog no longer carries an "on the way" line: nothing is promised for a format that is not built.
    await expect(panel.locator('.xd-coming'), 'there is no "on the way" line over the file list').toHaveCount(0)
    for (const fmt of UNBUILT) {
      await expect(panel, `${fmt.name} is not named anywhere in the dialog as coming`).not.toContainText(new RegExp(`${fmt.name}.{0,12}(soon|coming|on the way)`, 'i'))
    }
    await expect(panel.getByRole('button', { name: /Soon/ })).toHaveCount(0)
    await expect(panel.getByRole('button', { name: /Asset bundle/i }), 'and no button of any kind for them').toHaveCount(0)
  })

  test('a built free format hands over a real file — the control', async ({ page }) => {
    // Without this, the test above passes for a panel where EVERY button is
    // dead, or which never rendered a format list at all.
    watch(page, 'a free account exporting the style guide it is entitled to')
    expect(FREE_BUILT.some((f) => f.id === 'html'),
      'the control depends on the HTML style guide being free and built').toBe(true)

    const body = await exportStyleGuide(page, 'free')
    expect(body.length, 'the export must be a real document').toBeGreaterThan(500)
    expect(body, 'and must be the style guide, not an error page')
      .toMatch(/palette|colour|color/i)
  })
})

test.describe('the watermark is the thing Pro actually removes', () => {
  test('a free export carries the line', async ({ page }) => {
    watch(page, 'a free account reading the footer of its own export')
    const free = await exportStyleGuide(page, 'free')
    expect(free, 'the free export must carry the line Pro pays to remove')
      .toMatch(/Made with UI L4B/i)
  })

  test('and a Pro export does not — the other half of the same claim', async ({ page }) => {
    watch(page, 'a Pro subscriber checking they got what they paid for')
    const pro = await exportStyleGuide(page, 'pro')
    // The control for the absence: the same document, really built.
    expect(pro.length, 'the Pro export must be a real document').toBeGreaterThan(500)
    expect(pro, 'and Pro must actually get what /plans sells')
      .not.toMatch(/Made with UI L4B/i)
  })
})
