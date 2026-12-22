// /create/aspect-ratio: Swap exchanges the two dimensions that are copied.
// /seo: drafts survive a tab change and rotation, and an address that is not an
// absolute http(s) URL never reaches the copied tags.
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const SHOTS = path.join(process.cwd(), '.claude', 'scratch', 'seo-aspect')
fs.mkdirSync(SHOTS, { recursive: true })

const VIEWS = [
  { name: '390', viewport: { width: 390, height: 844 } },
  { name: '1440', viewport: { width: 1440, height: 900 } },
]

const clip = (page) => page.evaluate(() => navigator.clipboard.readText())

for (const view of VIEWS) {
  test.describe(`at ${view.name}`, () => {
    test.use({ viewport: view.viewport, permissions: ['clipboard-read', 'clipboard-write'] })

    const swap = async (page) => {
      const direct = page.locator('.arc-page .rc-flip')
      if (await direct.isVisible()) return direct.click()
      await page.locator('.arc-page').getByRole('button', { name: /more/i }).first().click()
      await page.getByRole('menuitem', { name: 'Swap width and height' }).click()
    }
    const copySize = async (page) => {
      await page.locator('.arc-page .arc-copy').click()
      return clip(page)
    }

    test('swap copies the swapped size, and twice restores it', async ({ page }) => {
      watch(page, 'someone resizing a video')
      await go(page, '/create/aspect-ratio')
      await expect.poll(() => copySize(page)).toBe('1920x1080')
      await swap(page)
      await expect.poll(() => copySize(page)).toBe('1080x1920')
      await page.screenshot({ path: path.join(SHOTS, `aspect-swapped-${view.name}.png`) })
      await swap(page)
      await expect.poll(() => copySize(page)).toBe('1920x1080')

      // A typed size that does not divide evenly.
      await page.getByLabel('Ratio width').fill('1456')
      await page.getByLabel('Ratio height').fill('816')
      await page.getByLabel('Known width in pixels').fill('1001')
      await expect.poll(() => copySize(page)).toBe('1001x561')
      await swap(page)
      await expect.poll(() => copySize(page)).toBe('561x1001')
      await swap(page)
      await expect.poll(() => copySize(page)).toBe('1001x561')
      await expect(page.getByLabel('Known width in pixels')).toHaveValue('1001')
      await expect(page.getByLabel('Ratio width')).toHaveValue('1456')
    })

    test('every tool keeps its draft across tabs and rotation', async ({ page }) => {
      watch(page, 'someone drafting page metadata')
      await go(page, '/seo')
      const title = page.getByRole('textbox', { name: /^Page title/ })
      const description = page.getByRole('textbox', { name: /^Meta description/ })
      await title.fill('A title that is long enough to be scored well here')
      await description.fill('A description worth keeping while the other tools are open.')
      await page.getByRole('button', { name: 'Mobile', exact: true }).click()
      const score = await page.locator('.seo-score-num').textContent()

      await page.getByRole('tab', { name: 'Structured data' }).click()
      await page.getByRole('textbox', { name: 'Site name' }).fill('Kept site')
      await page.getByRole('tab', { name: 'Content analysis' }).click()
      await page.getByRole('textbox', { name: 'Page content' }).fill('Words that should still be here. And here.')

      await page.setViewportSize({ width: view.viewport.height, height: view.viewport.width })
      await page.setViewportSize(view.viewport)

      await page.getByRole('tab', { name: 'Meta & SERP' }).click()
      await expect(title).toHaveValue('A title that is long enough to be scored well here')
      await expect(description).toHaveValue('A description worth keeping while the other tools are open.')
      await expect(page.locator('.seo-score-num')).toHaveText(score)
      await expect(page.locator('.seo-serp')).toHaveClass(/is-mobile/)
      await expect(page.locator('.seo-serp-title')).toHaveText('A title that is long enough to be scored well here')

      await page.getByRole('tab', { name: 'Structured data' }).click()
      await expect(page.getByRole('textbox', { name: 'Site name' })).toHaveValue('Kept site')
      await page.getByRole('tab', { name: 'Content analysis' }).click()
      await expect(page.getByRole('textbox', { name: 'Page content' })).toHaveValue('Words that should still be here. And here.')
      await expect(page.getByRole('tabpanel')).toHaveCount(1)

      // The two hidden panels: nothing in them takes focus or is exposed by
      // role, and keeping them mounted repeats no id.
      const state = await page.evaluate(() => {
        const hidden = [...document.querySelectorAll('.seo-page [role=tabpanel][hidden]')]
        const controls = hidden.flatMap((panel) => [...panel.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')])
        const focused = controls.filter((el) => { el.focus(); return document.activeElement === el })
        const ids = [...document.querySelectorAll('[id]')].map((el) => el.id)
        return {
          panels: hidden.length,
          controls: controls.length,
          focused: focused.length,
          duplicates: ids.filter((id, i) => ids.indexOf(id) !== i),
        }
      })
      expect(state.panels).toBe(2)
      expect(state.controls).toBeGreaterThan(0)
      expect(state.focused).toBe(0)
      expect(state.duplicates).toEqual([])
      await expect(page.getByRole('textbox', { name: /^Page title/ })).toHaveCount(0)
      await expect(page.getByRole('textbox', { name: 'Site name' })).toHaveCount(0)
    })

    test('an invalid canonical is explained and left out of the copied tags', async ({ page }) => {
      watch(page, 'someone pasting a half-typed address')
      await go(page, '/seo')
      await page.getByRole('textbox', { name: /^Page title/ }).fill('Valid <title> "kept"')
      const url = page.getByRole('textbox', { name: /^Page URL/ })
      const copyTags = async () => {
        await page.getByRole('button', { name: 'Copy tags' }).click()
        return clip(page)
      }

      for (const bad of ['not a url with spaces', 'https:///nohost', 'javascript:alert(1)']) {
        await url.fill(bad)
        await expect(url).toHaveAttribute('aria-invalid', 'true')
        await expect(url).toHaveAccessibleDescription(/https:\/\//)
        const tags = await copyTags()
        expect(tags, bad).toContain('<title>Valid &lt;title&gt; &quot;kept&quot;</title>')
        expect(tags, bad).not.toContain('canonical')
        expect(tags, bad).not.toContain('og:url')
        expect(tags, bad).not.toContain(bad)
      }
      await url.fill('not a url with spaces')
      await url.scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(SHOTS, `seo-error-${view.name}.png`) })

      await url.fill('https://example.com/caf%C3%A9?a=1&b=2')
      await expect(url).not.toHaveAttribute('aria-invalid', 'true')
      const tags = await copyTags()
      expect(tags).toContain('<link rel="canonical" href="https://example.com/caf%C3%A9?a=1&amp;b=2">')
      expect(tags).toContain('<meta property="og:url" content="https://example.com/caf%C3%A9?a=1&amp;b=2">')
    })
  })
}
