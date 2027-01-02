// Semantic Colour on a phone under 768px wide held sideways: the tool fits the screen, so the page never scrolls, and
// every control stays whole, apart and large enough to press. With enlarged text the tool scrolls under its own toolbar.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { button, menu, menuItem } from './semantic-page.js'

const SIZES = [[568, 320], [664, 390], [667, 375], [740, 360]]
const ROLES = ['error', 'warning', 'success', 'info']

test.use({ viewport: { width: 664, height: 390 }, hasTouch: true, isMobile: true })

const enlarge = async (page, percent) => {
  const { width, height } = page.viewportSize()
  await page.evaluate((p) => document.documentElement.style.setProperty('-webkit-text-size-adjust', p), percent)
  await page.setViewportSize({ width: width - 1, height })
  await page.setViewportSize({ width, height })
  await expect(page.locator('html[data-large-text]')).toHaveCount(1)
}

// Everything wrong with what is on screen now, in words. An empty list is a pass.
const faults = (page) => page.evaluate(() => {
  const out = []
  const tool = document.querySelector('.sc.tf')
  const large = document.documentElement.hasAttribute('data-large-text')
  const name = (e) => (e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 20)
  const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
  const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
  const seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'
  const page = document.scrollingElement
  if (page.scrollHeight > innerHeight) out.push(`the page scrolls ${page.scrollHeight - innerHeight}px`)
  if (page.scrollWidth > innerWidth) out.push('the page scrolls sideways')
  const controls = [...tool.querySelectorAll('button, input')].filter((e) => seen(e) && !e.closest('.sc-phone-halves'))
  for (const e of controls) {
    const r = e.getBoundingClientRect()
    if (!large && (r.top < 0 || r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5)) out.push(`${name(e)} is off the screen`)
    if (!e.matches('input, .sc-vision-off') && (r.width < 43.5 || r.height < 43.5)) out.push(`${name(e)} is ${Math.round(r.width)}x${Math.round(r.height)}`)
    if (e.matches('input[type="text"]') && e.value.length <= 7 && e.scrollWidth > e.clientWidth + 1) out.push(`${name(e)} cuts its code`)
  }
  // The toolbar and the open editor stay put while enlarged rows pass under them.
  const still = controls.filter((e) => !large || !e.closest('.tf-bar, .sc-phone-role'))
  still.forEach((a, i) => still.slice(i + 1).forEach((b) => { if (!a.contains(b) && !b.contains(a) && meet(a.getBoundingClientRect(), b.getBoundingClientRect())) out.push(`${name(a)} covers ${name(b)}`) }))
  const title = tool.querySelector('.sc-editor-head > b')
  if (title) for (const b of tool.querySelectorAll('.sc-editor-head > button')) if (meet(words(title), b.getBoundingClientRect())) out.push(`the name covers ${name(b)}`)
  for (const [inner, outer] of [['.sc-phone-message', '.sc-phone-half'], ['.sc-phone-message .sc-message-copy', '.sc-phone-message'], ['.sc-summary > span', '.sc-summary'], ['.sc-editor-note > span', '.sc-phone-editor']]) {
    for (const e of tool.querySelectorAll(inner)) {
      if (!seen(e)) continue
      const [a, b] = [e.getBoundingClientRect(), e.closest(outer).getBoundingClientRect()]
      if (a.top < b.top - 1 || a.bottom > b.bottom + 1 || a.right > b.right + 1) out.push(`${inner} runs past ${outer}`)
    }
  }
  const line = tool.querySelector(':scope > .sc-summary'); const field = tool.querySelector('#sc-brand')
  if (line && seen(line) && seen(field) && meet(words(line), field.getBoundingClientRect())) out.push('the summary covers your colour')
  if (new Set([...tool.querySelectorAll('.sc-rows:not([data-focus]) .sc-phone-code')].map((e) => Math.round(e.getBoundingClientRect().width))).size > 1) out.push('the bands of colour differ in width')
  return [...new Set(out)]
})
const clean = (page, when) => expect.poll(() => faults(page), { message: when }).toEqual([])

for (const [width, height] of SIZES) for (const text of ['100%', '130%', '200%']) for (const theme of ['Light', 'Dark']) {
  test(`${width}x${height}, text at ${text}, ${theme}: nothing is cut off, at rest or with any colour open`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone holding a small phone sideways')
    await go(page, '/create/semantic-color')
    if (text !== '100%') await enlarge(page, text)
    await button(page, theme).click()
    await clean(page, 'at rest')
    for (const role of ROLES) {
      await page.locator(`#sc-edit-${role}`).click()
      await expect(page.locator(`#sc-code-${role}`)).toBeInViewport({ ratio: 1 })
      await expect(button(page, 'Done')).toBeInViewport({ ratio: 1 })
      await clean(page, `${role} open`)
      await button(page, 'Done').click()
      await expect(page.locator('.sc-editor')).toHaveCount(0)
      // Focus goes back to the colour, and the colour's name is where it can be seen, clear of the toolbar.
      await expect(page.locator(`#sc-edit-${role}`)).toBeFocused()
      await expect.poll(() => page.locator(`#sc-edit-${role} .sc-phone-code`).evaluate((el) => { const b = el.getBoundingClientRect(); const bar = document.querySelector('.sc .tf-bar').getBoundingClientRect(); return b.top >= bar.bottom - 1 && b.top + 40 <= innerHeight }), { message: `${role} after Done` }).toBe(true)
    }
    await page.locator('#sc-edit-info').click()
    for (const typed of ['#808080', 'hello there', '#991B1B']) {
      await page.locator('#sc-code-info').fill(typed)
      await clean(page, `${typed} typed`)
      await expect(page.locator('.sc-editor-note'), typed).toBeInViewport({ ratio: 0.99 })
    }
    await button(page, 'Done').click()
    await expect(page.locator('.sc-editor')).toHaveCount(0)
    await expect(page.locator('#sc-edit-info')).toBeFocused()
    await page.locator('#sc-brand').fill('hello there')
    await page.locator('#sc-brand').press('Enter')
    await clean(page, 'your colour refused')
    await expect(page.locator('#sc-brand-error')).toBeInViewport({ ratio: 0.99 })
    expect(await page.locator('#sc-brand-error').evaluate((el) => el.getBoundingClientRect().top - document.querySelector('.sc .tf-bar').getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(-1)
    await expect(page.locator('#sc-brand')).toBeInViewport({ ratio: 0.9 })
  })
}

for (const [width, height] of SIZES) test(`${width}x${height}: enlarged text still reaches every control by scrolling the tool`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await go(page, '/create/semantic-color')
  await enlarge(page, '200%')
  for (const at of ['#sc-edit-info', 'Text pairs', 'Save or share', 'Copy CSS']) {
    const control = at.startsWith('#') ? page.locator(at) : button(page, at)
    await control.scrollIntoViewIfNeeded()
    await expect(control).toBeInViewport({ ratio: 0.6 })
    expect(await page.evaluate(() => scrollY)).toBe(0)
  }
  await expect(button(page, 'Light')).toBeInViewport({ ratio: 1 })
})

for (const [width, height] of SIZES) test(`${width}x${height}: the Pro views fit too`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/semantic-color')
  await menu(page, 'More', 'Both themes')
  await page.keyboard.press('Escape')
  await expect(page.locator('.sc-phone-mode')).toHaveCount(8)
  await clean(page, 'both themes')
  await page.locator('#sc-edit-warning').click()
  await clean(page, 'both themes, Warning open')
  await button(page, 'Done').click()
  await menu(page, 'More', 'See as colour-blind', 'Red-weak')
  await page.keyboard.press('Escape')
  await expect(page.locator('.sc-summary')).toContainText('red-weak')
  await clean(page, 'both themes, seen as red-weak')
  await button(page, 'Turn off').click()
  await expect(page.locator('.sc-summary')).not.toContainText('red-weak')
  await button(page, 'Light').click()
  await menu(page, 'More', 'See as colour-blind', 'Blue-weak')
  await page.keyboard.press('Escape')
  await expect(page.locator('.sc-summary')).toContainText('blue-weak')
  await clean(page, 'one theme, seen as blue-weak')
})

for (const text of ['130%', '200%']) for (const [width, height] of [[568, 320], [740, 360]]) test(`${width}x${height}, text at ${text}: the Pro views fit, and Turn off keeps clear of the actions`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/semantic-color')
  await menu(page, 'More', 'See as colour-blind', 'Red-weak')
  await page.keyboard.press('Escape')
  await enlarge(page, text)
  await expect(page.locator('.sc-summary')).toContainText('red-weak')
  await clean(page, 'seen as red-weak')
})

test('with the keyboard up, the first tap on each control lands', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await go(page, '/create/semantic-color')
  for (const control of ['Error colour', 'More for Error', 'Done']) {
    if (!await page.locator('.sc-editor').count()) await page.locator('#sc-edit-error').click()
    const code = page.locator('#sc-code-error')
    await code.click()
    await page.setViewportSize({ width: 568, height: 200 })
    await code.fill('#B91C1C')
    await expect(code).toBeInViewport({ ratio: 1 })
    const b = await page.getByRole('button', { name: control, exact: true }).boundingBox()
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    if (control === 'Done') await expect(page.locator('.sc-editor')).toHaveCount(0)
    else await expect(page.getByRole('button', { name: control, exact: true })).toHaveAttribute('aria-expanded', 'true')
    await page.setViewportSize({ width: 568, height: 320 })
    if (control !== 'Done') { await page.keyboard.press('Escape'); await expect(page.locator('[aria-expanded="true"]')).toHaveCount(0) }
  }
})

for (const text of ['100%', '130%', '150%', '200%']) for (const [width, height] of [[568, 320], [664, 390]]) test(`${width}x${height}, text at ${text}: after a refused colour, the first tap on each action lands`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await go(page, '/create/semantic-color')
  if (text !== '100%') await enlarge(page, text)
  const mine = page.locator('#sc-brand')
  for (const typed of ['hello there', 'transparent']) for (const [name, answer] of [['Text pairs', 'dialog'], ['Save or share', 'menu'], ['Copy CSS', null]]) {
    const action = button(page, name)
    await action.scrollIntoViewIfNeeded()
    await mine.focus()
    await mine.fill(typed)
    const before = await action.boundingBox()
    if (before.y + before.height / 2 > height) continue
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2)
    await page.mouse.down()
    await expect(page.locator('#sc-brand-error')).toHaveCount(1)
    expect(Math.abs((await action.boundingBox()).y - before.y), `${name} moved`).toBeLessThanOrEqual(2)
    await page.mouse.up()
    if (answer) {
      await expect(page.getByRole(answer).last(), name).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole(answer)).toHaveCount(0)
    }
    await expect(mine).toHaveAccessibleDescription(typed === 'transparent' ? 'Use a solid colour.' : /^Not a colour\. Try #\w{6}\.$/)
    expect(await page.locator('.sc-brand-error').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }
})

// Another font can stand in for the brand's, and it runs a little wider.
for (const text of ['100%', '130%', '200%']) for (const [width, height] of SIZES) test(`${width}x${height}, text at ${text}: a wider font still fits`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/semantic-color')
  await page.addStyleTag({ content: `
    @font-face { font-family: Wide; font-weight: 100 599; src: local('Arial'), local('Liberation Sans'); size-adjust: 106%; }
    @font-face { font-family: Wide; font-weight: 600 900; src: local('Arial Bold'), local('Liberation Sans Bold'); size-adjust: 106%; }
    :root { --font: Wide !important; --display: Wide !important; } body, button, input { font-family: Wide; }` })
  await expect.poll(() => page.evaluate(() => document.fonts.check('16px Wide'))).toBe(true)
  if (text !== '100%') await enlarge(page, text)
  await clean(page, 'at rest')
  for (const role of ROLES) {
    await page.locator(`#sc-edit-${role}`).click()
    await clean(page, `${role} open`)
    for (const typed of ['#808080', 'hello there']) {
      await page.locator(`#sc-code-${role}`).fill(typed)
      await clean(page, `${role}, ${typed} typed`)
      await expect(page.locator('.sc-editor-note'), typed).toBeInViewport({ ratio: 0.99 })
    }
    await button(page, 'Done').click()
  }
  for (const view of ['Blue-weak', 'Red-weak']) {
    await menu(page, 'More', 'See as colour-blind', view)
    await page.keyboard.press('Escape')
    await clean(page, view)
  }
  await menu(page, 'More', 'Both themes')
  await page.keyboard.press('Escape')
  await clean(page, 'both themes, seen as red-weak')
})

test('messages stay over the colours, clear of the actions', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await go(page, '/create/semantic-color')
  await menu(page, 'More', 'Start from', 'Vivid')
  await page.keyboard.press('Escape')
  await menu(page, 'More', 'Reset all four')
  const said = page.locator('.sc-reset-message')
  await expect(said).toBeInViewport({ ratio: 1 })
  const box = await said.boundingBox()
  expect(box.x + box.width).toBeLessThanOrEqual((await page.locator('.sc-phone-actions').boundingBox()).x)
  await said.getByRole('button', { name: 'Undo' }).click()
  await expect(said).toHaveCount(0)
})

test('the tab bar steps aside for the site menu, and is back when the phone is upright', async ({ page }) => {
  await go(page, '/create/semantic-color')
  const tabs = page.locator('.pnav-tabs')
  await expect(tabs).toBeHidden()
  await page.getByRole('button', { name: 'Open menu' }).click()
  for (const place of ['Tools', 'Discover', 'Learn']) await expect(page.getByRole('dialog').locator(':not(.sr-only)').getByText(place, { exact: true }).and(page.locator(':not(.sr-only)')).filter({ visible: true }).first(), place).toBeInViewport({ ratio: 0.9 })
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 664 })
  await expect(tabs).toBeVisible()
})

for (const height of [232, 262, 300]) test(`568x${height}, a phone browser with its bars showing: the tool scrolls, never the page, and reaches everything`, async ({ page }) => {
  await page.setViewportSize({ width: 568, height })
  await go(page, '/create/semantic-color')
  expect(await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
  for (const control of [page.locator('#sc-edit-info'), button(page, 'Copy CSS')]) {
    await control.scrollIntoViewIfNeeded()
    await expect(control).toBeInViewport({ ratio: 1 })
  }
  await page.locator('#sc-edit-info').click()
  for (const name of ['Done', 'Information colour']) {
    await page.getByRole('button', { name, exact: true }).scrollIntoViewIfNeeded()
    await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 })
  }
  for (const role of ROLES) {
    if (await page.locator('.sc-editor').count()) await button(page, 'Done').click()
    await page.locator(`#sc-edit-${role}`).click()
    await button(page, 'Done').click()
    await expect(page.locator(`#sc-edit-${role}`), `${role} after Done`).toBeInViewport({ ratio: 0.99 })
    await expect.poll(() => page.locator(`#sc-edit-${role}`).evaluate((el) => el.getBoundingClientRect().top >= document.querySelector('.sc .tf-bar').getBoundingClientRect().bottom - 1)).toBe(true)
  }
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('More has the way to the dashboard only while the tab bar is away', async ({ page }) => {
  await signIn(page, { plan: 'free' })
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/semantic-color')
  await button(page, 'More').click()
  await expect(menuItem(page, 'About this page')).toBeVisible()
  await expect(menuItem(page, 'Go to your dashboard')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 664, height: 390 })
  await menu(page, 'More', 'Go to your dashboard')
  await expect(page).toHaveURL(/\/projects$/)
})
