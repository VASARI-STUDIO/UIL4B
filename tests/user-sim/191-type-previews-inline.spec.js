// The Type Scale and Font Pair previews on the shared frame (tool-previews/PreviewStage), set inline
// in their pages: the default scene, switching scenes, the check ("Show steps" on, "Show faces" off),
// the Type Scale flag, a page that does not scroll, the phone dock label, and chrome sizes.
//
// Seen to fail (make each break, watch the named tests fail, restore):
//   1  drop `inline` from FontPairPreview.jsx: "opens on the Article scene, set inline" and "the phone frame is inline" fail
//   2  drop `inline` from TypeScalePreview.jsx: the same two fail for Type Scale (not re-run; same wiring)
//   3  change `legendLabel="Steps"` back to the default: "the dock button that opens the legend reads Steps" fails
//   4  in TypeScalePreview.jsx start `check` as false: "Show steps is on when the page opens" fails
import fs from 'node:fs'
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const CATALOGUE = JSON.parse(fs.readFileSync(new URL('../../public/data/font-catalogue.json', import.meta.url), 'utf8'))

async function open(page, route) {
  // Serve the full catalogue so the "bundled list" notice (which sits above the work and adds height) is not shown.
  await page.route('**/api/fonts', (r) => r.fulfill({ json: CATALOGUE }))
  await signIn(page, { plan: 'pro' })
  await go(page, `/create/${route}`)
  const host = page.locator(`.tpv-host[data-tool="${route === 'font-pair' ? 'font-pair' : 'type-scale'}"]`)
  await expect(host).toBeVisible()
  await expect(host.locator('.ps-flag, .ps-panes').first()).toBeVisible()
  return host
}

const TOOLS = [
  { route: 'type-scale', name: 'Type Scale', scenes: ['Article', 'App screen', 'Steps'], second: 'app', third: 'steps', check: 'Show steps', dock: 'Steps' },
  { route: 'font-pair', name: 'Font Pair', scenes: ['Article', 'App screen', 'Poster'], second: 'app', third: 'poster', check: 'Show faces', dock: 'Faces' },
]

const noPageScroll = (page) => page.evaluate(() => ({
  h: document.documentElement.scrollHeight - innerHeight,
  w: document.documentElement.scrollWidth - innerWidth,
}))

test.describe('desktop 1440 x 900', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  for (const t of TOOLS) {
    test.describe(t.name, () => {
      test('opens on the Article scene, set inline with no title or close button', async ({ page }) => {
        watch(page, `someone opening ${t.name}`)
        const host = await open(page, t.route)
        await expect(host).toHaveAttribute('data-scene', 'article')
        await expect(host.getByRole('tab', { name: /^Article/ })).toHaveAttribute('aria-selected', 'true')
        await expect(host.locator('.ps--inline')).toHaveCount(1)
        await expect(host.getByRole('button', { name: 'Close preview' })).toHaveCount(0)
        await expect(host.locator('.ps-title')).toHaveCount(0)
        const names = await host.getByRole('tab').allTextContents()
        expect(names.map((n) => n.replace(/\d.*$|A3$/, ''))).toEqual(t.scenes)
      })

      test('switching scenes swaps the scene and keeps the theme', async ({ page }) => {
        const host = await open(page, t.route)
        await host.getByRole('button', { name: 'Dark', exact: true }).click()
        await host.getByRole('tab', { name: t.scenes[1] }).click()
        await expect(host).toHaveAttribute('data-scene', t.second)
        await expect(host.getByRole('tab', { name: t.scenes[1] })).toHaveAttribute('aria-selected', 'true')
        await host.getByRole('tab', { name: t.scenes[2] }).click()
        await expect(host).toHaveAttribute('data-scene', t.third)
        await expect(host.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute('aria-pressed', 'true')
      })

      test('the page does not scroll', async ({ page }) => {
        await open(page, t.route)
        for (const scene of t.scenes) {
          await page.getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
          expect(await noPageScroll(page), scene).toEqual({ h: 0, w: 0 })
        }
      })

      test('chrome targets are 44px and chrome text is 12px or more', async ({ page }) => {
        const host = await open(page, t.route)
        const bad = await host.evaluate((root) => {
          const out = []
          const chrome = (el) => !el.closest('.ps-panes')
          for (const el of root.querySelectorAll('.ps button, .ps [role="tab"]')) {
            if (!chrome(el) || !el.getClientRects().length) continue
            const b = el.getBoundingClientRect()
            if (b.width && b.height < 43.5) out.push(`${el.className || el.textContent} ${Math.round(b.height)}px`)
          }
          for (const el of root.querySelectorAll('.ps *')) {
            if (!chrome(el) || !el.getClientRects().length) continue
            if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
            const fs = parseFloat(getComputedStyle(el).fontSize)
            if (fs < 12) out.push(`${el.className || el.tagName} text ${fs}px`)
          }
          return out
        })
        expect(bad).toEqual([])
      })
    })
  }

  test('Type Scale: Show steps is on when the page opens, and the flag follows the base size', async ({ page }) => {
    const host = await open(page, 'type-scale')
    await expect(host.getByRole('button', { name: 'Show steps' })).toHaveAttribute('aria-pressed', 'true')
    await expect(host.locator('.ps-rtag')).toHaveCount(0)
    await expect(host.locator('.ps-trace[role="status"]')).toHaveCount(1)
    await expect(host.locator('.ps-trace .ps-vh')).toContainText(/used in \d+ places?|is not used/)
    // Base 15 on the golden ratio puts the smallest step at 9.27 px.
    await expect(host.locator('.ps-flag')).toHaveText('sm is 9.27 px, under 12 px')
    await expect(host.locator('.ps-flag.is-ok')).toHaveCount(0)
    await page.locator('#tsc-base + .snapv-value').click()
    const base = page.getByRole('spinbutton', { name: /Base font size/ })
    await base.fill('20')
    await base.press('Enter')
    // Base 20 puts it at 12.36 px: the flag turns to the ok tone.
    await expect(host.locator('.ps-flag.is-ok')).toHaveText('Every step is 12 px or more')
  })

  test('Font Pair: Show faces is off, and turning it on traces the faces in the footer', async ({ page }) => {
    const host = await open(page, 'font-pair')
    const toggle = host.getByRole('button', { name: 'Show faces' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(host.locator('.ps-rtag')).toHaveCount(0)
    await expect(host.locator('.ps-trace .ps-vh')).toHaveCount(0)
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(host.locator('.ps-rtag')).toHaveCount(0)
    await expect(host.locator('.ps-trace[role="status"]')).toHaveCount(1)
    await expect(host.locator('.ps-trace .ps-vh')).toContainText(/used in \d+ places?/)
    await expect(host.locator('.ps-trace [aria-hidden="true"]')).toHaveText(/^\d+ places?$/)
    expect(await host.locator('.ps-ring').count()).toBeGreaterThan(0)
    await toggle.click()
    await expect(host.locator('.ps-trace .ps-vh')).toHaveCount(0)
  })
})

test.describe('phone 390 x 844', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  for (const t of TOOLS) {
    test.describe(t.name, () => {
      test(`the dock button that opens the legend reads ${t.dock}, and the page does not scroll`, async ({ page }) => {
        const host = await open(page, t.route)
        const dock = host.locator('.ps-dock')
        await expect(dock.getByRole('button', { name: t.dock, exact: true })).toBeVisible()
        await expect(dock.getByRole('button', { name: 'Colours' })).toHaveCount(0)
        expect(await noPageScroll(page)).toEqual({ h: 0, w: 0 })
      })

      test('the phone frame is inline and its targets are 44px', async ({ page }) => {
        const host = await open(page, t.route)
        await expect(host.locator('.ps--phone.ps--inline')).toHaveCount(1)
        await expect(host.getByRole('button', { name: 'Close preview' })).toHaveCount(0)
        const bad = await host.evaluate((root) => {
          const out = []
          for (const el of root.querySelectorAll('.ps button')) {
            if (el.closest('.ps-panes') || !el.getClientRects().length) continue
            const b = el.getBoundingClientRect()
            if (b.width && b.height < 43.5) out.push(`${el.className || el.textContent} ${Math.round(b.height)}px`)
          }
          for (const el of root.querySelectorAll('.ps *')) {
            if (el.closest('.ps-panes') || !el.getClientRects().length) continue
            if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
            if (parseFloat(getComputedStyle(el).fontSize) < 12) out.push(`${el.className || el.tagName} text`)
          }
          return out
        })
        expect(bad).toEqual([])
      })

      test('the scene picker switches scenes', async ({ page }) => {
        const host = await open(page, t.route)
        await host.locator('.ps-pick').click()
        const sheet = host.getByRole('dialog', { name: 'Previews' })
        await sheet.getByRole('tab', { name: new RegExp(t.scenes[1]) }).click()
        await expect(host).toHaveAttribute('data-scene', t.second)
      })
    })
  }
})
