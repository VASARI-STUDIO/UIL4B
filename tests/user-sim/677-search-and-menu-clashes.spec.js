// Search finds tools through typos and US spelling, and the header menus do not print over themselves.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

test('the /tools filter leads to a page that is not a tool, and lists no tool by mistake', async ({ page }) => {
  watch(page, 'a designer looking for prices from the tools page')
  await go(page, '/tools')
  for (const [typed, label, path] of [['pricing', 'Plans and pricing', '/plans'], ['login', 'Log in', '/login']]) {
    await page.getByRole('searchbox', { name: 'Find a tool' }).fill(typed)
    await expect(page.locator('.tm-empty')).toContainText(`No tool matches "${typed}".`)
    await expect(page.locator('[data-tool-row]')).toHaveCount(0)
    await expect(page.locator('.tm-empty').getByRole('link', { name: label })).toHaveAttribute('href', path)
  }
})

test('the /tools filter finds tools for jpg and colors', async ({ page }) => {
  watch(page, 'filtering the tool map')
  await go(page, '/tools')
  const box = page.getByRole('searchbox').or(page.getByRole('textbox')).first()
  await box.fill('jpg')
  await expect(page.locator('[data-tool-row="file-converter"]')).toBeVisible()
  await box.fill('colors')
  for (const id of ['palette', 'tint', 'contrast', 'semantic']) await expect(page.locator(`[data-tool-row="${id}"]`)).toBeVisible()
})

test('the site search forgives a typo and says plainly when nothing matches', async ({ page }) => {
  watch(page, 'searching from the header')
  await go(page, '/tools')
  await page.keyboard.press('/')
  const input = page.locator('.cp-input')
  await input.fill('contarst')
  await expect(page.locator('.cp-item').first()).toContainText('Contrast')
  await input.fill('zzzz')
  await expect(page.locator('.cp-empty')).toContainText('No results')
  await expect(page.locator('.cp-section-label').first()).toHaveText('All tools')
})

// BREAK: list every tool under Recent's neighbour again in CommandPalette.jsx.
test('a tool under Recent is not listed a second time below it', async ({ page }) => {
  watch(page, 'someone coming back to search')
  await go(page, '/create/palette')
  await go(page, '/learn')
  await page.keyboard.press('/')
  const search = page.getByRole('dialog', { name: /Search/ })
  await expect(search.getByRole('group', { name: 'Recent' }).locator('.cp-item-label').first()).toBeVisible()
  const rest = search.getByRole('group', { name: 'More tools' }).locator('.cp-item-label')
  await expect(rest.first()).toBeVisible()
  const recent = await search.getByRole('group', { name: 'Recent' }).locator('.cp-item-label').allInnerTexts()
  expect((await rest.allInnerTexts()).filter((name) => recent.includes(name))).toEqual([])
})

// Text boxes of the menu that intersect each other, or spill past their own row.
const clashes = (panel) => panel.evaluate((root) => {
  const boxes = [...root.querySelectorAll('.mx-row .mx-ln, .mx-row .mx-tag, .mx-fam h3, .mx-promo-cta, .mx-side .mx-foot-link')]
    .map((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return { text: el.textContent.trim(), r: range.getBoundingClientRect() }
    })
  const out = []
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    if (a.r.left < b.r.right - 0.5 && b.r.left < a.r.right - 0.5 && a.r.top < b.r.bottom - 0.5 && b.r.top < a.r.bottom - 0.5) out.push(`${a.text} / ${b.text}`)
  }))
  root.querySelectorAll('.mx-row').forEach((col) => {
    const right = col.getBoundingClientRect().right
    col.querySelectorAll('.mx-nm, .mx-ln, .mx-tag').forEach((el) => {
      if (el.getBoundingClientRect().right > right + 0.5) out.push(`${el.textContent} leaves its column`)
    })
  })
  return out
})

for (const width of [768, 1024, 1280, 1440]) {
  for (const theme of ['light', 'dark']) {
    test(`menus do not overlap at ${width}, ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await go(page, '/tools')
      for (const name of ['Tools', 'Learn']) {
        const trigger = page.getByRole('button', { name: `${name} menu` })
        // Narrow headers fold Learn away; Tools always has its own button.
        if (name === 'Learn' && !(await trigger.isVisible())) { expect(width).toBeLessThan(1280); continue }
        await trigger.click()
        const panel = page.locator('#pnav-mega')
        await expect(panel).toBeVisible()
        expect(await clashes(panel), `${name} menu`).toEqual([])
        await page.keyboard.press('Escape')
        await expect(panel).toHaveCount(0)
      }
    })
  }
}

test('search lists the three latest projects before anything is typed', async ({ page }) => {
  await signIn(page, { plan: 'free', projects: [1, 2, 3, 4].map((n) => ({ id: `p${n}`, name: `Project ${n}`, updatedAt: new Date(Date.UTC(2026, 0, n)).toISOString() })) })
  await go(page, '/create/palette')
  await page.keyboard.press('Control+k')
  const first = page.locator('.cp-results [role="group"]').first()
  await expect(first).toHaveAttribute('aria-label', 'Projects')
  await expect(first.locator('.cp-item-label')).toHaveText(['Project 4', 'Project 3', 'Project 2'])
})
