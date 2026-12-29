// /settings: small things that were wrong with the account page and its pop-ups.
// Each test names the line that breaks it.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const open = async (page, size, account = { plan: 'free', projects: 2 }) => {
  await page.setViewportSize(size)
  await signIn(page, account)
  await go(page, '/settings')
  await page.locator('#settab-account').click()
  return page.locator('#set-account')
}
const PHONE = { width: 390, height: 664 }

// BREAK: hide #acct-h-profile under 768px in settings-v3.css.
test('390: the profile group has its heading above its help line', async ({ page }) => {
  watch(page, 'someone opening Account on a phone')
  const section = await open(page, PHONE)
  const heading = await section.getByRole('heading', { name: 'Public profile' }).boundingBox()
  const help = await section.getByText('Shown with your name in Discover').boundingBox()
  expect(heading.width).toBeGreaterThan(80)
  expect(heading.y + heading.height).toBeLessThanOrEqual(help.y + 1)
})

// BREAK: remove the padding-top on .stg[data-phone-view="section"] in settings.css.
test('390: the way back sits close under the bar', async ({ page }) => {
  watch(page, 'someone going back to the list on a phone')
  await open(page, PHONE)
  const gap = await page.evaluate(() => {
    const bar = document.createElement('div')
    bar.style.cssText = 'position:absolute;height:var(--chrome-h)'
    document.body.append(bar)
    const height = bar.offsetHeight
    bar.remove()
    return document.querySelector('.stg-back').getBoundingClientRect().top - height
  })
  expect(gap).toBeGreaterThanOrEqual(0)
  expect(gap).toBeLessThanOrEqual(24)
})

// BREAK: remove the settings-suggest rules from the 768 to 899 query in settings.css.
for (const width of [390, 768, 1440]) {
  test(`${width}: suggestions cover neither Save nor Cancel, and the field names the one chosen`, async ({ page }) => {
    watch(page, `someone adding a location (${width}px)`)
    const section = await open(page, { width, height: 900 })
    await section.getByRole('button', { name: 'Add location' }).click()
    const field = section.getByRole('combobox', { name: 'Location' })
    await field.fill('Bris')
    const list = section.getByRole('listbox', { name: 'Location suggestions' })
    await expect(list).toBeVisible()
    const box = await list.boundingBox()
    for (const name of ['Save location', 'Cancel']) {
      const b = await section.getByRole('button', { name }).boundingBox()
      const apart = b.x >= box.x + box.width || b.x + b.width <= box.x || b.y >= box.y + box.height || b.y + b.height <= box.y
      expect(apart, `${name} is under the list`).toBe(true)
    }
    await field.press('ArrowDown')
    const chosen = list.getByRole('option').first()
    await expect(chosen).toHaveAttribute('aria-selected', 'true')
    await expect(field).toHaveAttribute('aria-activedescendant', await chosen.getAttribute('id'))
  })
}

// BREAK: drop the .danger-confirm-go[aria-disabled] rule, or point initialFocus past the box.
test('the delete pop-up starts at its tick box, says what goes once, and is red only when ready', async ({ page }) => {
  watch(page, 'someone thinking about deleting their account')
  const section = await open(page, { width: 1440, height: 900 })
  await section.getByRole('button', { name: 'Delete account', exact: true }).click()
  const box = page.getByLabel(/I understand/)
  await expect(box).toBeFocused()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(/2 saved projects/)).toHaveCount(1)
  await expect(dialog).toHaveAccessibleDescription(/2 saved projects/)
  const button = page.getByRole('button', { name: 'Permanently delete' })
  const fill = () => button.evaluate((el) => getComputedStyle(el).backgroundColor)
  const off = await fill()
  await box.check()
  await page.getByLabel('Confirm your password').fill('hunter22')
  await expect.poll(fill).not.toBe(off)
})

// BREAK: pass undefined to toLocaleDateString in Settings.jsx.
test('dates follow the spelling chosen under Language', async ({ page }) => {
  watch(page, 'a Pro account reading when it renews')
  await open(page, { width: 1440, height: 900 }, { plan: 'pro', subscription: { status: 'active', interval: 'year', currentPeriodEnd: new Date(2027, 2, 4, 12).getTime() } })
  await page.locator('#settab-language').click()
  await page.getByRole('button', { name: 'English (AU)' }).click()
  await expect(page.locator('.stg-status')).toContainText('4 March 2027')
  await page.getByRole('button', { name: 'English (US)' }).click()
  await expect(page.locator('.stg-status')).toContainText('March 4, 2027')
})
