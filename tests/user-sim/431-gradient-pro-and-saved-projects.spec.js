// /create/gradient as a signed-in Pro account, and with saved projects.
//
//   1. A Pro account at 1440 and at 390 (touch) loads the page with no console error or uncaught
//      exception and no horizontal scroll, and its Tints button has no Pro tag. A Free account at
//      the same width does see the tag, which gives the Pro check its meaning.
//   2. A Pro account uses the Pro controls: Grain Fine and Coarse, Random's base colour, and the
//      Export dialog's PNG sizes 2x, 4x and Custom. A Free account's larger PNG size takes the press,
//      and Download opens the Pro prompt instead of downloading.
//   3. A member saves a named gradient from Save or share, reloads, and the project is listed under
//      "Overwrite existing"; overwriting it updates the one project and never adds a second.
//
// Retired with the old page: the Spec card heading (the saved name, and "<type> gradient" before),
// the Colour source menu offering a saved project's palette, the "Pro beside Use and Base colour"
// marks and the Use chips (Random settings has Hue, Tone and Stops, with Base colour the one Pro
// control), and the project cap (the save and share spec holds the cap's refusal).
//
// MUTATIONS (each turns the tests named red):
//   Panel.jsx StopGroup: `{!isPro && <span className="gu-pro">Pro</span>}` -> always drawn
//       -> "a Pro account sees no Pro tag on Tints ..."
//   gradientCapabilities.js / useGradientState.js setGrain: reject 'coarse'
//       -> "a Pro account can use Grain, Random's base colour and the larger PNG sizes"
//   SaveShare.jsx overwriteWith: add a new project instead of replacing it
//       -> "overwriting a saved project updates it and never adds a second"
import { test, expect } from './base.js'
import { signIn, watch } from './helpers.js'
import { controls, handles, hexField, openGradient, openRandomSettings, saveButton, showTab } from './gradient-controls.js'

const QUIET = /\/api\/|fonts\.g|googleapis\.com|_vercel\/insights|ERR_CONNECTION|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|ERR_TUNNEL/
const MENU_NAME = 'Save and share this gradient'
const menuOf = (page) => page.getByRole('dialog', { name: MENU_NAME })
const toastOf = (page) => page.locator('.toast.show')
const tintsButton = (page) => controls(page).getByRole('button', { name: /^Tints/ })
const grainPill = (page, name) => controls(page).getByRole('group', { name: 'Grain' }).getByRole('button', { name: new RegExp(`^${name}`) })
const storedProjects = (page) => page.evaluate(
  () => Object.values(JSON.parse(localStorage.getItem('vs-projects') || '{}')).flat(),
)

function trouble(page) {
  const seen = []
  page.on('pageerror', (err) => seen.push(`uncaught: ${err && err.message ? err.message : err}`))
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const url = (msg.location() || {}).url || ''
    if (QUIET.test(`${msg.text()} ${url}`)) return
    seen.push(`console: ${msg.text().slice(0, 200)} (${url})`)
  })
  return seen
}

for (const screen of [{ w: 1440, h: 900, touch: false }, { w: 390, h: 844, touch: true }]) {
  test.describe(`a signed-in account at ${screen.w}px${screen.touch ? ' (touch)' : ''}`, () => {
    test.use({ viewport: { width: screen.w, height: screen.h }, hasTouch: screen.touch, isMobile: screen.touch })

    test('a Pro account sees no Pro tag on Tints, no console error and no sideways scroll', async ({ page }) => {
      watch(page, 'a Pro designer opening the gradient tool')
      const seen = trouble(page)
      await signIn(page, { plan: 'pro' })
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      await expect(tintsButton(page)).toBeVisible()
      await expect(tintsButton(page).locator('.gu-pro'), 'a Pro account has no Pro tag to read').toHaveCount(0)
      const sizes = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(sizes.scroll, 'no horizontal scroll').toBeLessThanOrEqual(sizes.client)
      expect(seen, 'console errors or uncaught exceptions').toEqual([])
    })

    test('control: a Free account at the same width does see the Pro tag on Tints', async ({ page }) => {
      watch(page, 'a free designer opening the gradient tool')
      await signIn(page, { plan: 'free' })
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      await expect(tintsButton(page).locator('.gu-pro')).toHaveText('Pro')
    })

    test("a Pro account can use Grain, Random's base colour and the larger PNG sizes", async ({ page }) => {
      watch(page, 'a Pro designer using the Pro controls')
      await signIn(page, { plan: 'pro' })
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Shape')
      for (const name of ['Fine', 'Coarse']) {
        await grainPill(page, name).click()
        await expect(grainPill(page, name), `Grain ${name}`).toHaveAttribute('aria-pressed', 'true')
      }
      await expect(page.getByRole('dialog'), 'a Pro account is not asked to upgrade').toHaveCount(0)

      const menu = await openRandomSettings(page)
      await menu.getByLabel('Pick a base colour for Random').fill('#2F6BFF')
      await expect(menu.getByText('#2F6BFF', { exact: true }), 'the base colour was taken').toBeVisible()
      await page.keyboard.press('Escape')

      await showTab(page, 'Export')
      await controls(page).getByRole('button', { name: 'More formats' }).click()
      const dialog = page.getByRole('dialog', { name: 'Export' })
      await dialog.getByRole('radio', { name: /^PNG/ }).first().click()
      const size = (name) => dialog.getByRole('group', { name: 'Size' }).getByRole('button', { name: new RegExp(`^${name}`) })
      for (const name of ['2x', '4x', 'Custom']) {
        await size(name).click()
        await expect(size(name), `PNG ${name}`).toHaveAttribute('aria-pressed', 'true')
      }
      await expect(dialog.getByLabel('Width in pixels')).toBeVisible()
    })

    test('a Free account picks a larger PNG size, and Download opens the Pro prompt', async ({ page }) => {
      watch(page, 'a free designer pressing a Pro PNG size')
      await signIn(page, { plan: 'free' })
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Export')
      await controls(page).getByRole('button', { name: 'More formats' }).click()
      const dialog = page.getByRole('dialog', { name: 'Export' })
      await dialog.getByRole('radio', { name: /^PNG/ }).first().click()
      const two = dialog.getByRole('group', { name: 'Size' }).getByRole('button', { name: /^2x/ })
      await expect(two, 'the Pro size is drawn and can be pressed').toBeEnabled()
      await two.click()
      await expect(two, 'the size takes the press').toHaveAttribute('aria-pressed', 'true')
      let downloaded = false
      page.on('download', () => { downloaded = true })
      await dialog.getByRole('button', { name: /^Download PNG/ }).click()
      const prompt = page.getByRole('dialog').filter({ hasText: 'You just tried larger PNGs. Keep them with Pro.' })
      await expect(prompt).toBeVisible()
      expect(downloaded, 'a Free account gets no larger PNG').toBe(false)
    })
  })
}

test.describe('saved gradient projects for a member, at 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a saved project is still listed after a reload, under Overwrite existing', async ({ page }) => {
    watch(page, 'a Pro member saving a gradient and coming back')
    await signIn(page, { plan: 'pro' })
    await openGradient(page, { use: 'hero' })
    await saveButton(page).click()
    await menuOf(page).getByLabel('Project name').fill('Harbour dusk')
    await menuOf(page).getByRole('button', { name: 'Save', exact: true }).click()
    await expect(toastOf(page)).toContainText('Project saved')
    expect((await storedProjects(page)).map((p) => p.name)).toEqual(['Harbour dusk'])

    await page.reload()
    await expect(handles(page).first()).toBeVisible()
    await saveButton(page).click()
    await expect(menuOf(page).getByText('Overwrite existing')).toBeVisible()
    await expect(menuOf(page).getByRole('button', { name: 'Harbour dusk' })).toBeVisible()
  })

  test('overwriting a saved project updates it and never adds a second', async ({ page }) => {
    watch(page, 'a Pro member overwriting a saved gradient')
    await signIn(page, { plan: 'pro', projects: 1 })
    await openGradient(page, { use: 'hero' })
    const [before] = await storedProjects(page)
    await handles(page).first().focus()
    await hexField(page).fill('#C1440E')
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: 'Seeded Project 1' }).click()
    await expect(toastOf(page)).toContainText('Updated: Seeded Project 1')
    const after = await storedProjects(page)
    expect(after, 'overwriting must not add a project').toHaveLength(1)
    expect(after[0].id, 'it is the same project').toBe(before.id)
    expect(after[0].design.gradient.stops.map((s) => s.color)).toEqual(['#C1440E', '#3FA9A0'])
  })
})
