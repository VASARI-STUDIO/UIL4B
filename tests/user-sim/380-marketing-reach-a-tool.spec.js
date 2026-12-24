// The marketing pages' main job: a signed-out visitor gets from the page they
// landed on to a working tool without making an account.
//
//   · home: the hero search finds a tool and Enter opens it; the nav's Tools
//     link scrolls to the page's try-the-tools section
//   · /tools: a row in the map opens its tool, and the tool renders for a signed-out
//     visitor (no login wall, no 404)
//   · /tools: the foot link ("Your recent work is on the Dashboard") goes to /projects
import { test, expect } from './base.js'
import { go, watch, expectRendered } from './helpers.js'

const PERSONA = 'a first-time visitor looking for a tool'

const onToolPage = async (page, route) => {
  await expect(page).toHaveURL(new RegExp(`${route}$`))
  await expect(page.locator('h1').first()).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Page not found')).toHaveCount(0)
}

test.describe('from the home page', () => {
  test('typing a tool name in the hero search and pressing Enter opens that tool', async ({ page }) => {
    watch(page, PERSONA)
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/')
    const input = page.locator('.hh-search input.hcmd-input')
    await input.fill('contrast')
    await expect(page.locator('.hh-search .hcmd-row').first()).toContainText(/contrast/i)
    // The list hangs past the opening's foot: its last row is on top there, not cut or covered.
    const last = page.locator('.hh-search .hcmd-row').last()
    await last.scrollIntoViewIfNeeded()
    expect(await last.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    }), 'the last result is on top').toBe(true)
    await input.press('Enter')
    await onToolPage(page, '/create/contrast')
  })

  test('the nav Tools link opens the tools page', async ({ page }) => {
    watch(page, PERSONA)
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/')
    await page.locator('.pnav-dest-link', { hasText: /^Tools$/ }).click()
    await expect(page).toHaveURL(/\/tools$/)
    await expect(page.locator('.tm-row[data-tool-row="palette"]')).toBeVisible()
  })
})

test.describe('from the tools page', () => {
  test('the Palette row opens the Palette Builder signed out', async ({ page }) => {
    watch(page, PERSONA)
    await go(page, '/tools')
    await page.locator('.tm-row[data-tool-row="palette"]').click()
    await onToolPage(page, '/create/palette')
    await expectRendered(page, 'the Palette Builder')
  })

  test('a row from the last group opens that tool signed out', async ({ page }) => {
    watch(page, PERSONA)
    await go(page, '/tools')
    const row = page.locator('.tm-row').last()
    const href = await row.getAttribute('href')
    expect(href, 'the last row links somewhere real').toMatch(/^\/[a-z]/)
    await row.click()
    await expect(page).toHaveURL(new RegExp(`${href.split('?')[0]}`))
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByText('Page not found')).toHaveCount(0)
  })

  test('the foot link, "Your recent work is on the Dashboard", lands on the projects page', async ({ page }) => {
    watch(page, PERSONA)
    await go(page, '/tools')
    await page.locator('.tm-foot').getByRole('link', { name: 'Your recent work is on the Dashboard' }).click()
    await expect(page).toHaveURL(/\/projects$/)
  })
})
