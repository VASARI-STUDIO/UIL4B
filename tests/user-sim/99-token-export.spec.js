// The CSS and JSON token files, exported from the nav's Export popup (Code).
//
// Signed in, each format downloads a file named for the project whose contents
// hold the palette on the board. Signed out, choosing either one and pressing
// Export opens the same inline sign-in as the style guide, and no file is
// produced. The free files carry the "Made with UI L4B" line; the Pro files do
// not, because that line is what Pro removes.
import { chooseFormat, exportPanel, primaryButton, dockStatus } from './export-rows.js'
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'

const PRIMARY = '#1F4B8E'
const BOARD = `/create/palette?c=${PRIMARY.slice(1)},2E7BB8,3FA9A0`

async function readDownload(download) {
  const stream = await download.createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

/** Load the board with a known palette and wait until the project holds it. */
async function boardWithPalette(page) {
  await go(page, BOARD)
  await expect.poll(() => page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vs-current-design') || '{}').palette?.colors?.[0] || '' } catch { return '' }
  }), { message: 'the ?c= palette never reached the working design' }).toBe(PRIMARY)
}

async function exportFormat(page, name, label) {
  await page.getByRole('button', { name: 'Export', exact: true }).first().click()
  const panel = exportPanel(page)
  await expect(panel).toBeVisible({ timeout: 15000 }) // the dialog is a lazy chunk; the signed-out specs give it the same
  await chooseFormat(panel, label.toLowerCase())
  const cta = primaryButton(panel)
  await expect(cta).toHaveText(`Export ${label}`)
  await expect(cta).toBeEnabled()
  const [download] = await Promise.all([page.waitForEvent('download'), cta.click()])
  // The popup stays open and names the file it made; closing it is a separate step.
  await expect(dockStatus(panel)).toContainText(`Downloaded ${download.suggestedFilename()}`)
  // The notice paints a beat before the dialog's effects run. Until they do it still
  // counts the export as running and drops an Escape (it did on ~half the presses at
  // 4x CPU slowdown). When they have, the dialog hands focus back to its button, so
  // wait for that: it is the dialog saying the export is over.
  await expect(cta).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  return { filename: download.suggestedFilename(), body: await readDownload(download) }
}

test.describe('token export, signed in', () => {
  test('CSS tokens: a stylesheet holding the board\'s primary colour, with the free credit', async ({ page }) => {
    watch(page, 'a free account taking its palette into code as CSS')
    await signIn(page, { plan: 'free' })
    await boardWithPalette(page)
    const { filename, body } = await exportFormat(page, 'CSS tokens', 'CSS')
    expect(filename).toMatch(/\.tokens\.css$/)
    expect(body.length).toBeGreaterThan(500)
    expect(body).toMatch(/^\/\*/)
    expect(body).toContain(':root {')
    expect(body).toContain(`--color-primary: ${PRIMARY.toLowerCase()};`)
    expect(body).toMatch(/--color-primary-500: #[0-9a-f]{6};/)
    expect(body).toMatch(/--color-success-500: #[0-9a-f]{6};/)
    expect(body).toMatch(/--font-heading: "/)
    expect(body, 'the free file carries the line Pro removes').toMatch(/Made with UI L4B/)
  })

  test('JSON tokens: a DTCG document holding the same colour', async ({ page }) => {
    watch(page, 'a free account feeding its palette to a token pipeline')
    await signIn(page, { plan: 'free' })
    await boardWithPalette(page)
    const { filename, body } = await exportFormat(page, 'JSON tokens', 'JSON')
    expect(filename).toMatch(/\.tokens\.json$/)
    const doc = JSON.parse(body)
    expect(doc.color.primary.$root.$type).toBe('color')
    expect(doc.color.primary.$root.$value.hex).toBe(PRIMARY.toLowerCase())
    expect(doc.color.primary['500'].$value.colorSpace).toBe('srgb')
    expect(doc.font.size.base.$value).toEqual({ value: 16, unit: 'px' })
    expect(doc.$description).toMatch(/Made with UI L4B/)
  })

  test('a Pro account gets both files without the credit line', async ({ page }) => {
    watch(page, 'a Pro subscriber exporting tokens')
    await signIn(page, { plan: 'pro' })
    await boardWithPalette(page)
    const css = await exportFormat(page, 'CSS tokens', 'CSS')
    expect(css.body).toContain(`--color-primary: ${PRIMARY.toLowerCase()};`)
    expect(css.body).not.toMatch(/Made with UI L4B/)
    const json = await exportFormat(page, 'JSON tokens', 'JSON')
    expect(JSON.parse(json.body).color.primary.$root.$value.hex).toBe(PRIMARY.toLowerCase())
    expect(json.body).not.toMatch(/Made with UI L4B/)
  })
})

test.describe('token export, signed out', () => {
  test('Copy CSS under Code copies the tokens with no account and no gate', async ({ page, context }) => {
    // Copying a value is free forever; only producing a file asks for an account.
    watch(page, 'someone copying their tokens before signing up for anything')
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await boardWithPalette(page)
    await go(page, '/create/tint')
    await page.locator('.pnav-export').first().click()
    const panel = exportPanel(page)
    await expect(panel).toBeVisible({ timeout: 15000 })
    await chooseFormat(panel, 'css')
    await panel.getByRole('button', { name: 'Copy file', exact: true }).click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(`--color-primary: ${PRIMARY.toLowerCase()};`)
    await expect(page.locator('#ui-login-title'), 'copying never raises the create-account gate').toHaveCount(0)
  })

  for (const [name, label] of [['CSS tokens', 'CSS'], ['JSON tokens', 'JSON']]) {
    test(`${name}: the same create-account gate as the style guide, and no file`, async ({ page }) => {
      watch(page, 'someone trying the tools before signing up for anything')
      // Export is dimmed until there is a design to export, so make one first, as a
      // visitor does: open a shared palette, then go to the tool.
      await boardWithPalette(page)
      await go(page, '/create/tint')
      await page.evaluate(() => {
        window.__dl = 0
        const real = HTMLAnchorElement.prototype.click
        HTMLAnchorElement.prototype.click = function patched() {
          if (this.hasAttribute('download')) window.__dl += 1
          return real.apply(this, arguments)
        }
      })
      const opener = page.locator('.pnav-export').first()
      await expect(opener).toBeVisible({ timeout: 15000 })
      await opener.click()
      const panel = exportPanel(page)
      await expect(panel).toBeVisible({ timeout: 15000 })
      await chooseFormat(panel, label.toLowerCase())
      const cta = primaryButton(panel)
      // Signed out, the button names the step it leads to; a free format is not relabelled as a Pro unlock.
      await expect(cta).toHaveText('Log in to export')
      await expect(cta, 'a free format is not relabelled as a Pro unlock').toBeVisible()
      await cta.click()
      await expect(panel.locator('.xd-signin #ui-login-title'), 'the sign-in opens inside the dialog').toBeVisible({ timeout: 10000 })
      await expect(page.locator('.ui-modal-overlay'), 'no second modal over the dialog').toHaveCount(0)
      expect(await page.evaluate(() => window.__dl || 0), 'a file was produced anyway').toBe(0)
      await expect(page, 'a free format does not send anyone to /plans').not.toHaveURL(/\/plans/)
    })
  }
})
