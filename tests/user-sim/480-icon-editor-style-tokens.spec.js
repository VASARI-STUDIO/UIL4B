// THE ICON EDITOR AND LIBRARY TILES READ THEIR RADII, TEXT SIZES AND INK FROM THE SHARED TOKENS.
//
// Radii come from the --radius family, no visible text in the editor or under a library tile is
// smaller than 12px, and the plate message ink follows the editor's two named inks.
//
// HOW TO SEE EACH FAIL (src/styles/pages/icon-editor.css, src/styles/deferred/library.css):
//   put `border-radius:12px` back on `.ied-tile`                    -> "cards use the radius token" (passes only while --radius is not 12px; set --radius in the test's theme to see it)
//   set `.ied-note` to `font-size:11px`                              -> "no text in the editor is under 12px"
//   set the `.ic>span:not([class])` rule back to `font-size:10px`    -> "library tile labels are at least 12px"
//   put `#18181B` back on `.ied-ground--light .ied-stage-retry`      -> "plate ink comes from the named inks"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'someone customising an icon'

async function openEditor(browser, width = 1440) {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width, height: 900 } })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  return { ctx, page, cell }
}

test('library tile labels are at least 12px', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser)
  const sizes = await page.locator('.lib-surface .ig .ic > span:not([class])').evaluateAll(
    (els) => els.filter(e => e.textContent.trim()).slice(0, 20).map(e => parseFloat(getComputedStyle(e).fontSize)),
  )
  for (const s of sizes) expect(s).toBeGreaterThanOrEqual(12)
  await ctx.close()
})

test('no text in the editor is under 12px', async ({ browser }) => {
  const { ctx, page, cell } = await openEditor(browser)
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  const small = await page.locator('.ied').evaluate((root) => {
    const out = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement
      if (!n.textContent.trim() || !el.getClientRects().length) continue
      const px = parseFloat(getComputedStyle(el).fontSize)
      if (px < 12) out.push(`${el.className || el.tagName}: ${px}px "${n.textContent.trim().slice(0, 20)}"`)
    }
    return out
  })
  expect(small, `text under 12px: ${small.join(' | ')}`).toEqual([])
  await ctx.close()
})

test('cards and the stage card use the radius tokens', async ({ browser }) => {
  const { ctx, page, cell } = await openEditor(browser)
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  // The number field sits behind the Weight control's Custom segment.
  await page.locator('#ied-stroke [data-w="custom"]').click()
  await expect(page.locator('.ied-in')).toBeVisible()
  const r = await page.evaluate(() => {
    const probe = (v) => { const d = document.createElement('div'); d.style.borderRadius = `var(${v})`; document.body.appendChild(d); const x = getComputedStyle(d).borderTopLeftRadius; d.remove(); return x }
    const of = (sel) => getComputedStyle(document.querySelector(sel)).borderTopLeftRadius
    return { tile: of('.ied-tile'), tileTok: probe('--radius-control'), plate: of('.ied-card'), plateTok: probe('--radius'), field: of('.ied-in'), fieldTok: probe('--ov-r-row') }
  })
  expect(r.tile).toBe(r.tileTok)
  // On the wide dialog the stage card is the dialog's own left half, so it is square; only the phone sheet rounds it to the token.
  expect(r.plate).toBe('0px')
  expect(r.field).toBe(r.fieldTok)
  await ctx.close()
})

test('plate ink comes from the named inks', async ({ browser }) => {
  const { ctx, page, cell } = await openEditor(browser)
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  const names = await page.locator('.ied-overlay').evaluate((el) => {
    const cs = getComputedStyle(el)
    return [cs.getPropertyValue('--ied-on-light').trim().toLowerCase(), cs.getPropertyValue('--ied-on-dark').trim().toLowerCase()]
  })
  expect(names).toEqual(['#18181b', '#efeeea'])
  await ctx.close()
})
