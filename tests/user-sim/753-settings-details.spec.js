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
  await expect(page.locator('.stg-back')).toBeVisible()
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

// BREAK: drop the scrollIntoView effect in EditField.
for (const size of [PHONE, { width: 720, height: 450 }]) {
  test(`${size.width}x${size.height}: arrowing down the suggestions keeps the chosen one on screen`, async ({ page }) => {
    watch(page, 'someone choosing a location by keyboard')
    const section = await open(page, size)
    await section.getByRole('button', { name: 'Add location' }).click()
    const field = section.getByRole('combobox', { name: 'Location' })
    await field.fill('an')
    for (let i = 0; i < 6; i++) {
      await field.press('ArrowDown')
      const on = section.locator('[role="option"][aria-selected="true"]')
      await expect(on).toHaveCount(1)
      expect(await on.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 4)) && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 4))
      }), `row ${i + 1} is covered or off screen`).toBe(true)
    }
  })
}

// BREAK: drop the closed-list branch at the top of onSuggestKey, or onButtonKey.
test('Arrow Down brings the suggestions back, and Escape on Save leaves the edit', async ({ page }) => {
  watch(page, 'someone changing their mind about a location')
  const section = await open(page, { width: 1440, height: 900 })
  await section.getByRole('button', { name: 'Add location' }).click()
  const field = section.getByRole('combobox', { name: 'Location' })
  await field.fill('Bris')
  await field.press('Escape')
  await expect(section.getByRole('listbox')).toHaveCount(0)
  await field.press('ArrowDown')
  await expect(section.getByRole('listbox')).toBeVisible()
  await section.getByRole('button', { name: 'Save location' }).focus()
  await page.keyboard.press('Escape')
  await expect(section.getByRole('button', { name: 'Add location' })).toBeFocused()
})

// BREAK: move the error back under the buttons, or drop the aria-invalid border.
test('390: a website that will not do says so right under its field', async ({ page }) => {
  watch(page, 'someone mistyping their website')
  const section = await open(page, PHONE)
  await section.getByRole('button', { name: 'Add website' }).click()
  const field = section.getByRole('textbox', { name: 'Website' })
  const line = () => field.evaluate((el) => getComputedStyle(el).borderColor)
  const before = await line()
  await field.fill('not a site')
  await field.press('Enter')
  const error = section.getByRole('alert')
  await expect(error).toBeVisible()
  expect((await error.boundingBox()).y).toBeLessThan((await section.getByRole('button', { name: 'Save website' }).boundingBox()).y)
  expect(await line()).not.toBe(before)
})

// BREAK: drop the role and its two ids from the row in Your data.
test('the clear question is named and described, and says the count once', async ({ page }) => {
  watch(page, 'someone about to clear their browser')
  await open(page, { width: 1440, height: 900 })
  await page.locator('#settab-data').click()
  await page.locator('#set-data .settings-danger').click()
  const ask = page.getByRole('group', { name: 'Clear this browser?' })
  await expect(ask).toHaveAccessibleDescription(/Removes \d+ saved items? from this browser\. What’s in your account stays/)
  await expect(ask.getByRole('button', { name: 'Cancel' })).toBeFocused()
})

// BREAK: drop the forced-colors block at the foot of settings-v3.css.
test('contrast themes: the switch, the chosen section and the pop-up edge all show', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  watch(page, 'someone using a Windows contrast theme')
  const section = await open(page, { width: 1440, height: 900 })
  const css = (loc, prop) => loc.evaluate((el, p) => getComputedStyle(el)[p], prop)
  const fill = (id) => css(page.locator(id), 'backgroundColor')
  expect(await fill('#settab-account')).not.toBe(await fill('#settab-support'))
  await section.getByRole('button', { name: 'Delete account', exact: true }).click()
  expect(await css(page.getByRole('dialog'), 'borderTopWidth')).toBe('1px')
  expect(await css(page.getByRole('button', { name: 'Permanently delete' }), 'color')).not.toBe(await css(page.getByRole('dialog').getByRole('button', { name: 'Cancel' }), 'color'))
  await page.keyboard.press('Escape')
  await page.locator('#settab-accessibility').click()
  const toggle = page.getByRole('switch', { name: 'Reduce motion' })
  expect(await css(toggle, 'borderTopWidth')).toBe('1px')
  const off = await css(toggle, 'backgroundColor')
  await toggle.click()
  await expect.poll(() => css(toggle, 'backgroundColor')).not.toBe(off)
})

// BREAK: drop the max-height 640 query in settings-v3.css.
for (const width of [320, 390]) test(`${width}x600: the delete pop-up opens with both buttons on screen`, async ({ page }) => {
  watch(page, 'someone deleting their account with the browser bars showing')
  const section = await open(page, { width, height: 600 })
  await section.getByRole('button', { name: 'Delete account', exact: true }).click()
  for (const name of ['Permanently delete', 'Cancel']) await expect(page.getByRole('dialog').getByRole('button', { name })).toBeInViewport({ ratio: 1 })
})

// BREAK: write Cancel first at every width in DeleteAccount.
for (const size of [{ width: 320, height: 664 }, PHONE, { width: 390, height: 600 }, { width: 600, height: 900 }, { width: 1440, height: 900 }]) {
  test(`${size.width}x${size.height}: Tab goes through the delete pop-up in the order it is drawn, Cancel included`, async ({ page }) => {
    watch(page, 'someone deciding not to delete, by keyboard')
    const section = await open(page, size)
    await section.getByRole('button', { name: 'Delete account', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('checkbox')).toBeFocused()
    const order = size.width < 768 ? ['Permanently delete', 'Cancel'] : ['Cancel', 'Permanently delete']
    const seen = []
    for (let i = 0; i < 4; i++) {
      seen.push(await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { name: e.id === 'del-ack' ? 'tick' : e.tagName === 'INPUT' ? 'password' : e.textContent.trim(), at: Math.round(r.y / 8) * 1e4 + r.x } }))
      await page.keyboard.press('Tab')
    }
    expect(seen.map((s) => s.name)).toEqual(['tick', 'password', ...order])
    expect(seen.map((s) => s.at)).toEqual(seen.map((s) => s.at).sort((a, b) => a - b))
    await dialog.getByRole('button', { name: order[1] }).focus()
    await page.keyboard.press('Shift+Tab')
    await expect(dialog.getByRole('button', { name: order[0] })).toBeFocused()
  })
}
