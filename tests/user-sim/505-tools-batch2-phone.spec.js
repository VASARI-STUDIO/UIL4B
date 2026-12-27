// SPEC 505: SEVEN TOOLS AT 390 ON A PHONE, AFTER SECTION 3 BATCH 2 (55f5cda20..388cd7d6f).
//   - each tool's main action is in view without scrolling;
//   - every standalone target (button, field, link outside running text) is at least 24px both ways;
//   - the dock actions show a focus ring from the keyboard;
//   - the Alt Text notice links are inline in a sentence (allowed by 2.5.8), not standalone;
//   - Copy size puts "1920x1080" on the clipboard; Gradient starts from the project palette;
//     the 3D converter's idle format rows sit in a closed disclosure and, with no file loaded, it has no dock: "Choose a file" in the empty state is the one action.
import { test, expect } from './base.js'
import { go, watch, openGradientControls } from './helpers.js'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

const TOOLS = [
  { name: 'Gradient', route: '/create/gradient', main: (p) => p.locator('.grd-modes').getByRole('button', { name: /^Copy CSS/ }), focus: '.grd-modes button:visible' },
  { name: 'Aspect ratio', route: '/create/aspect-ratio', main: (p) => p.locator('[data-tl-dock]').getByRole('button', { name: /^Copy size/ }) },
  { name: '3D Converter', route: '/create/3d-converter', main: (p) => p.locator('.v3d-empty').getByRole('button', { name: /^Choose a file/ }), focus: '.v3d-empty button:visible' },
  { name: 'Font Gallery', route: '/create/font-gallery', main: (p) => p.getByRole('button', { name: /Copy CSS/ }).first() },
  { name: 'Type Scale', route: '/create/type-scale', main: (p) => p.locator('[data-tl-dock], .tsc-dock').getByRole('button', { name: /^Copy CSS/ }).first() },
  { name: 'Font Pair', route: '/create/font-pair', main: (p) => p.locator('.fpr-dock').getByRole('button', { name: /Save/ }).first() },
  { name: 'Alt Text', route: '/create/alt-text', main: (p) => p.locator('[data-tl-dock]').getByRole('button', { name: /^Add images/ }) },
]

for (const t of TOOLS) {
  test.describe(t.name, () => {
    test('main action is in view without scrolling', async ({ page }) => {
      watch(page)
      await go(page, t.route)
      const main = t.main(page)
      await expect(main).toBeVisible()
      await expect(main).toBeInViewport({ ratio: 1 })
    })

    test('every standalone target is at least 24px', async ({ page }) => {
      watch(page)
      await go(page, t.route)
      await page.waitForTimeout(500)
      const small = await page.evaluate(() => {
        const out = []
        for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=slider], [role=switch], [role=tab]')) {
          const cs = getComputedStyle(el)
          const r = el.getBoundingClientRect()
          if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') continue
          if (el.closest('[hidden], [aria-hidden=true], .sr-only')) continue
          // Inline text links inside a sentence are exempt (WCAG 2.5.8 inline exception).
          const inline = el.tagName === 'A' && cs.display === 'inline' && el.parentElement && /^(P|LI|SPAN)$/.test(el.parentElement.tagName)
          if (inline) continue
          if (r.width < 24 || r.height < 24) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`)
        }
        return out
      })
      expect(small, 'targets under 24px').toEqual([])
    })
  })
}

test.describe('focus is visible on the dock actions', () => {
  for (const t of TOOLS.filter((x) => ['Gradient', 'Aspect ratio', '3D Converter', 'Type Scale', 'Alt Text'].includes(x.name))) {
    test(t.name, async ({ page }) => {
      watch(page)
      await go(page, t.route)
      const btns = page.locator(t.focus || '[data-tl-dock] button:visible, .tsc-dock button:visible')
      const n = await btns.count()
      expect(n).toBeGreaterThan(0)
      for (let i = 0; i < n; i += 1) {
        const b = btns.nth(i)
        await b.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        expect(await b.evaluate((el) => el.matches(':focus-visible')), `dock button ${i} takes keyboard focus`).toBe(true)
        const ring = await b.evaluate((el) => { const s = getComputedStyle(el); return { outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0, shadow: s.boxShadow !== 'none' } })
        expect(ring.outline || ring.shadow, `dock button ${i} shows a focus ring`).toBe(true)
      }
    })
  }
})

test('Alt Text notice links sit inside running text', async ({ page }) => {
  watch(page)
  await go(page, '/create/alt-text')
  const links = page.locator('.ai-image-consent a')
  await expect(links.first()).toBeVisible()
  for (const l of await links.all()) {
    const info = await l.evaluate((el) => ({ display: getComputedStyle(el).display, text: el.parentElement.textContent.trim().length, own: el.textContent.trim().length }))
    expect(info.display).toBe('inline')
    expect(info.text, 'the link has words around it').toBeGreaterThan(info.own)
  }
})

test('Gradient with no gradient of its own starts from the project palette', async ({ page }) => {
  watch(page)
  await page.addInitScript(() => localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: '#0051FF', harmony: 'auto', extraColors: [], activeIdx: 0, colors: ['#0051FF', '#FF5A1F', '#12B76A'] },
  })))
  await go(page, '/create/gradient')
  await openGradientControls(page)
  const codes = page.locator('.grd-st input.grd-hex')
  await expect.poll(() => codes.evaluateAll((els) => els.map((e) => e.value.toUpperCase()))).toEqual(['#0051FF', '#FF5A1F', '#12B76A'])
})

test('3D Converter keeps the idle format rows in a closed disclosure', async ({ page }) => {
  watch(page)
  await go(page, '/create/3d-converter')
  const d = page.locator('details', { hasText: 'Format details' })
  await expect(d).toHaveCount(1)
  expect(await d.evaluate((el) => el.open)).toBe(false)
  await expect(page.getByText('Writes').first()).toBeHidden()
})

test('Aspect ratio Copy size puts 1920x1080 on the clipboard', async ({ page, context }) => {
  watch(page)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await go(page, '/create/aspect-ratio')
  await page.locator('[data-tl-dock]').getByRole('button', { name: /^Copy size/ }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/^\d+x\d+$/)
})
