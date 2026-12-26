// The shared "Save or share" panel, on the palette tool: saving to a project, the
// question before a replace, Undo, the free limit, signing in to save, a browser
// that refuses the write, the copy rows, and the way back out.
import { test, expect } from './base.js'
import { go, signIn, continueWithEmail } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const AT = '2026-09-01T09:00:00.000Z'
const SCREEN = ['#7A1FA2', '#FFC107', '#123456', '#EFE9DC', '#2A9D8F']
const URL_WITH_PALETTE = `/create/palette?c=${SCREEN.map((h) => h.slice(1)).join(',')}`
const PHONE = { width: 390, height: 664 }
const SHOWN = SCREEN.join(',').toLowerCase()

const design = (patch) => ({ ...structuredClone(DEFAULT_DESIGN), ...patch })
const palette = (...colors) => ({ ...structuredClone(DEFAULT_DESIGN.palette), base: colors[0], colors })
const gradient = (from, to) => ({ type: 'linear', angle: 90, stops: [{ color: from, pos: 0 }, { color: to, pos: 100 }] })
const project = (id, name, value) => ({ id, name, createdAt: AT, updatedAt: AT, design: value })

const spring = () => project('p1', 'Spring website', design({ palette: palette('#E4572E', '#2B3A8C', '#17BEBB', '#F2E8CF', '#14211F'), gradient: gradient('#ff0000', '#0000ff') }))
// Saved with a gradient; its palette is still the untouched starting one.
const harbour = () => project('p2', 'Harbour Coffee', design({ gradient: gradient('#00ff00', '#0000ff') }))
const fernhill = () => project('p0', 'Fernhill Studio', design({ palette: palette('#2A60E8', '#F3B6CF', '#D3EE5B', '#EFE9DC', '#17192B') }))

const saveButton = (page) => page.getByRole('button', { name: 'Save or share', exact: true }).filter({ visible: true })
const panel = (page) => page.locator('.sav')
const primary = (page) => panel(page).locator('.sav-go button')
const question = (page) => panel(page).locator('.sav-ask')
const toast = (page) => page.locator('.toast.show')
const row = (page, name) => panel(page).locator('.sav-pj').filter({ hasText: name })

const rawProjects = (page) => page.evaluate(() => localStorage.getItem('vs-projects'))
const projects = async (page) => Object.values(JSON.parse((await rawProjects(page)) || '{}')).flat()
const stored = async (page, name) => (await projects(page)).find((p) => p.name === name)
const colours = async (page, name) => (await stored(page, name)).design.palette?.colors.join(',').toLowerCase()

/** The working design, written once per tab before the app reads it. */
async function working(page, value) {
  await page.addInitScript((v) => {
    if (sessionStorage.getItem('__t740')) return
    sessionStorage.setItem('__t740', '1')
    localStorage.setItem('vs-current-design', JSON.stringify(v))
  }, value)
}

async function open(page, url = URL_WITH_PALETTE) {
  await go(page, url)
  await saveButton(page).click()
  await expect(panel(page)).toBeVisible()
}

/** Fernhill Studio is open: the working design came from it, with new colours. */
async function openFernhill(page, others = [spring()], patch = {}) {
  const own = fernhill()
  await signIn(page, { plan: 'free', projects: [own, ...others] })
  await working(page, { ...own.design, palette: palette(...SCREEN), ...patch, source: { projectId: 'p0', at: AT } })
  await open(page, '/create/palette')
}

async function pick(page, name) {
  await panel(page).getByRole('button', { name: 'Save to a project' }).click()
  await row(page, name).click()
}

/** Another tab saves over a stored project. */
async function otherTabSaves(page, name, patch) {
  await page.evaluate(({ who, change }) => {
    const all = JSON.parse(localStorage.getItem('vs-projects'))
    const found = Object.values(all).flat().find((p) => p.name === who)
    found.updatedAt = found.designAt = '2026-12-01T09:00:00.000Z'
    Object.assign(found.design, change)
    localStorage.setItem('vs-projects', JSON.stringify(all))
    window.dispatchEvent(new StorageEvent('storage', { key: 'vs-projects' }))
  }, { who: name, change: patch })
  await expect.poll(async () => (await stored(page, name)).updatedAt).toBe('2026-12-01T09:00:00.000Z')
}

/** From now on this browser refuses to store projects. */
const refuseWrites = (page) => page.evaluate(() => {
  const real = Storage.prototype.setItem
  Storage.prototype.setItem = function setItem(key, value) {
    if (key === 'vs-projects') throw new DOMException('full', 'QuotaExceededError')
    return real.call(this, key, value)
  }
})

async function logInAtTheGate(page) {
  await expect(page.locator('#ui-login-title')).toBeVisible()
  await page.getByRole('button', { name: /Have an account?/ }).click()
  await page.locator('#ui-login-email').fill('someone@uil4b.test')
  await continueWithEmail(page)
  await page.locator('#ui-login-password').fill('a-long-password')
  await page.locator('form.auth-form button[type="submit"]').click()
  await expect(page.locator('#ui-login-title')).toHaveCount(0)
}

/** Press Undo and wait until the stored design is `before` again, deep equal. */
async function undo(page, name, before) {
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await stored(page, name)).design).toEqual(before)
}

test.describe('saving to a project that was not opened here', () => {
  test('it asks first, and Cancel writes nothing', async ({ page }) => {
    await signIn(page, { plan: 'free', projects: [spring()] })
    await open(page)
    const before = await rawProjects(page)
    await pick(page, 'Spring website')
    await expect(question(page)).toContainText('Replace the palette in Spring website? Everything else in it stays.')
    expect(await rawProjects(page), 'asking writes nothing').toBe(before)
    await question(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(question(page)).toHaveCount(0)
    expect(await rawProjects(page)).toBe(before)
  })

  test('Replace writes the palette, keeps the other parts, and Undo restores the design exactly', async ({ page }) => {
    await signIn(page, { plan: 'free', projects: [spring()] })
    await open(page)
    const before = (await stored(page, 'Spring website')).design
    await pick(page, 'Spring website')
    await question(page).getByRole('button', { name: 'Replace palette' }).click()
    await expect.poll(() => colours(page, 'Spring website')).toBe(SHOWN)
    expect((await stored(page, 'Spring website')).design.gradient).toEqual(before.gradient)
    await expect(primary(page)).toHaveText('Saved to Spring website')
    await undo(page, 'Spring website', before)
  })

  test('a project with no palette saves at once', async ({ page }) => {
    await signIn(page, { plan: 'free', projects: [harbour()] })
    await open(page)
    await panel(page).getByRole('button', { name: 'Save to a project' }).click()
    await expect(row(page, 'Harbour Coffee')).toContainText('No palette yet')
    await row(page, 'Harbour Coffee').click()
    await expect.poll(() => colours(page, 'Harbour Coffee')).toBe(SHOWN)
    await expect(question(page)).toHaveCount(0)
    await expect(primary(page)).toHaveText('Saved to Harbour Coffee')
    await expect(toast(page).getByRole('button', { name: 'Undo' })).toBeVisible()
  })

  test('the plan changing while the question is open asks again, and writes nothing', async ({ page }) => {
    const blank = spring()
    delete blank.design.gradient
    await signIn(page, { plan: 'free', projects: [blank] })
    await working(page, design({ palette: palette(...SCREEN), gradient: gradient('#111111', '#eeeeee') }))
    await open(page, '/create/palette')
    await pick(page, 'Spring website')
    await expect(question(page)).toContainText('Replace the palette in Spring website?')
    await otherTabSaves(page, 'Spring website', { gradient: gradient('#abcdef', '#fedcba') })
    const before = await rawProjects(page)
    await question(page).getByRole('button', { name: 'Replace palette' }).click()
    await expect(question(page)).toContainText('palette and gradient')
    expect(await rawProjects(page)).toBe(before)
  })
})

test.describe('saving to the open project', () => {
  test('it saves with no question, and Undo restores the design exactly', async ({ page }) => {
    await openFernhill(page)
    const before = (await stored(page, 'Fernhill Studio')).design
    await panel(page).getByRole('button', { name: 'Save to Fernhill Studio' }).click()
    await expect.poll(() => colours(page, 'Fernhill Studio')).toBe(SHOWN)
    await expect(question(page)).toHaveCount(0)
    await expect(primary(page)).toHaveText('Saved to Fernhill Studio')
    await undo(page, 'Fernhill Studio', before)
  })

  test('it asks when another tab saved it since it was opened', async ({ page }) => {
    await openFernhill(page)
    await otherTabSaves(page, 'Fernhill Studio', { palette: palette('#000000', '#ffffff') })
    const before = await rawProjects(page)
    await panel(page).getByRole('button', { name: 'Save to Fernhill Studio' }).click()
    await expect(question(page)).toContainText('Replace the palette in Fernhill Studio?')
    await question(page).getByRole('button', { name: 'Cancel' }).click()
    expect(await rawProjects(page)).toBe(before)
  })

  test('after a save, locking a swatch offers the save again', async ({ page }) => {
    await openFernhill(page)
    await panel(page).getByRole('button', { name: 'Save to Fernhill Studio' }).click()
    await expect(primary(page)).toHaveText('Saved to Fernhill Studio')
    await panel(page).getByRole('button', { name: 'Close' }).click()
    await page.getByRole('button', { name: /^Lock / }).first().click()
    await expect(page.getByRole('button', { name: /^Unlock / }).first()).toBeVisible()
    await saveButton(page).click()
    await expect(primary(page)).toHaveText('Save to Fernhill Studio')
  })

  test('the saved project being deleted in another tab leaves the panel open with a way to save', async ({ page }) => {
    await openFernhill(page)
    await primary(page).click()
    await expect(primary(page)).toHaveText(/Saved to Fernhill Studio/)
    await page.evaluate(() => {
      const all = JSON.parse(localStorage.getItem('vs-projects'))
      for (const key of Object.keys(all)) all[key] = all[key].filter((p) => p.name !== 'Fernhill Studio')
      localStorage.setItem('vs-projects', JSON.stringify(all))
      window.dispatchEvent(new StorageEvent('storage', { key: 'vs-projects' }))
    })
    await expect(primary(page)).toHaveText('Save to a project')
    await expect(panel(page).getByRole('status')).toContainText('Fernhill Studio was deleted somewhere else. Your palette is still here.')
  })

  test('the 25th tint set asks, names the oldest, and Cancel, save and Undo are exact', async ({ page }) => {
    // A kept set needs 9, 11 or 13 shades or the app ignores it.
    const ramp = (i) => ({ from: `#2A${(0x10 + i).toString(16).toUpperCase()}8F`, scale: Array(11).fill('#808080'), curve: 0 })
    const full = Array.from({ length: 24 }, (_, i) => ramp(i))
    const newest = { from: '#FF5A36', scale: Array(11).fill('#808080'), curve: 0 }
    const own = fernhill()
    own.design.keptTints = { ramps: full, open: null }
    await signIn(page, { plan: 'free', projects: [own] })
    await working(page, { ...own.design, keptTints: { ramps: [...full.slice(1), newest], open: null }, source: { projectId: 'p0', at: AT } })
    await open(page, '/create/palette')
    const kept = async () => (await stored(page, 'Fernhill Studio')).design.keptTints.ramps.map((r) => r.from)
    const before = (await stored(page, 'Fernhill Studio')).design
    const save = panel(page).getByRole('button', { name: 'Save to Fernhill Studio' })

    await save.click()
    await expect(question(page)).toContainText(`Fernhill Studio is full at 24 tint sets. Saving this one removes the oldest, ${full[0].from}.`)
    await question(page).getByRole('button', { name: 'Cancel' }).click()
    expect((await stored(page, 'Fernhill Studio')).design).toEqual(before)

    await save.click()
    await question(page).getByRole('button', { name: 'Replace the oldest' }).click()
    await expect.poll(async () => (await kept()).at(-1)).toBe(newest.from)
    expect(await kept()).toEqual([...full.slice(1), newest].map((r) => r.from))

    await undo(page, 'Fernhill Studio', before)
    expect(await kept()).toHaveLength(24)
  })
})

test.describe('a new project', () => {
  test('an empty name is refused and writes nothing', async ({ page }) => {
    await signIn(page, { plan: 'free' })
    await open(page)
    await panel(page).getByRole('button', { name: 'Save to a project' }).click()
    await panel(page).getByLabel('New project').fill('   ')
    await panel(page).getByRole('button', { name: 'Save', exact: true }).click()
    await expect(panel(page).getByRole('alert')).toHaveText('Give the project a name.')
    expect(await projects(page)).toEqual([])
  })

  test('saving returns to the first step, which says where it went', async ({ page }) => {
    await signIn(page, { plan: 'free' })
    await open(page)
    await panel(page).getByRole('button', { name: 'Save to a project' }).click()
    await panel(page).getByLabel('New project').fill('Autumn menu')
    await panel(page).getByLabel('New project').press('Enter')
    await expect(panel(page)).toHaveAttribute('aria-label', 'Save or share')
    await expect(primary(page)).toHaveText('Saved to Autumn menu')
    expect(await colours(page, 'Autumn menu')).toBe(SHOWN)
  })

  test('at the free limit the three are listed, there is no name field, and the Pro row goes to plans', async ({ page }) => {
    await signIn(page, { plan: 'free', projects: 3 })
    await open(page)
    await panel(page).getByRole('button', { name: 'Save to a project' }).click()
    await expect(panel(page).locator('.sav-pj')).toHaveCount(3)
    await expect(panel(page).getByRole('textbox')).toHaveCount(0)
    await expect(panel(page)).toContainText('Your 3 projects are saved. Choose one to save to.')
    await panel(page).getByRole('link', { name: 'See what Pro adds' }).click()
    await expect(page).toHaveURL(/\/plans/)
    await expect(panel(page)).toHaveCount(0)
  })

  test('with more than five projects every one can be reached, on a phone too', async ({ page }) => {
    await page.setViewportSize(PHONE)
    const many = Array.from({ length: 8 }, (_, i) => project(`m${i}`, `Client ${i + 1}`, design({})))
    await signIn(page, { plan: 'pro', projects: many })
    await open(page)
    await panel(page).getByRole('button', { name: 'Save to a project' }).click()
    await expect(panel(page).locator('.sav-pj')).toHaveCount(8)
    // A real press on the last one: it has to scroll into reach.
    await row(page, 'Client 8').click()
    await expect.poll(() => colours(page, 'Client 8')).toBe(SHOWN)
  })
})

test.describe('signing in to save', () => {
  test('signed out, sign in, then save', async ({ page }) => {
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await open(page)
    await expect(panel(page).getByRole('button', { name: 'Save to a project' })).toHaveCount(0)
    await panel(page).getByRole('button', { name: 'Log in to save' }).click()
    await logInAtTheGate(page)
    await panel(page).getByLabel('New project').fill('First one')
    await panel(page).getByRole('button', { name: 'Save', exact: true }).click()
    await expect(primary(page)).toHaveText('Saved to First one')
    expect(await colours(page, 'First one')).toBe(SHOWN)
  })

  test('a name held through onboarding reopens the panel, and waits for Save', async ({ page }) => {
    await signIn(page, { plan: 'free' })
    // What the panel leaves behind when a new account is sent away to onboarding.
    await page.addInitScript(() => {
      if (sessionStorage.getItem('__t740s')) return
      sessionStorage.setItem('__t740s', '1')
      sessionStorage.setItem('vs-pending-save', JSON.stringify({ tool: 'palette', name: 'Held name', at: Date.now() }))
    })
    await go(page, URL_WITH_PALETTE)
    await expect(panel(page).getByLabel('New project')).toHaveValue('Held name')
    await expect(panel(page)).toContainText('You’re signed in. Press Save to finish.')
    expect(await projects(page), 'nothing is saved from the held name').toEqual([])
    await panel(page).getByRole('button', { name: 'Save', exact: true }).click()
    await expect(primary(page)).toHaveText('Saved to Held name')
  })
})

test.describe('a browser that refuses the write', () => {
  const neverSaved = (page) => expect(panel(page).getByText(/Saved to|Saved over|Updated:/)).toHaveCount(0)

  test('replacing another project never says it saved, and the old palette stays', async ({ page }) => {
    await signIn(page, { plan: 'free', projects: [spring()] })
    await open(page)
    const before = await rawProjects(page)
    await pick(page, 'Spring website')
    await refuseWrites(page)
    await question(page).getByRole('button', { name: 'Replace palette' }).click()
    await expect(panel(page)).toContainText(/didn’t save|isn’t saved in this browser/)
    await neverSaved(page)
    expect(await rawProjects(page)).toBe(before)
  })

  test('the open project never says it saved, on the first press or the second', async ({ page }) => {
    await openFernhill(page)
    const before = await rawProjects(page)
    await refuseWrites(page)
    for (let press = 1; press <= 2; press += 1) {
      await primary(page).click()
      await expect(panel(page), `press ${press}`).toContainText(/didn’t save|isn’t saved in this browser/)
      await neverSaved(page)
    }
    expect(await rawProjects(page)).toBe(before)
  })

  test('a new project never says it saved', async ({ page }) => {
    await signIn(page, { plan: 'free' })
    await open(page)
    await panel(page).getByRole('button', { name: 'Save to a project' }).click()
    await refuseWrites(page)
    await panel(page).getByLabel('New project').fill('Nowhere')
    await panel(page).getByRole('button', { name: 'Save', exact: true }).click()
    await expect(panel(page)).toContainText(/didn’t save|isn’t saved in this browser/)
    await neverSaved(page)
    expect(await projects(page)).toEqual([])
  })
})

test.describe('the copy rows', () => {
  const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText())

  test('copy link and copy hex codes reach the clipboard and say so', async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await open(page)
    await panel(page).getByRole('button', { name: 'Copy link' }).click()
    await expect(panel(page).getByRole('button', { name: 'Link copied' })).toBeVisible()
    expect((await clipboard(page)).toLowerCase()).toContain(`/p/${SCREEN.map((h) => h.slice(1)).join(',')}`.toLowerCase())
    await panel(page).getByRole('button', { name: 'Copy hex codes' }).click()
    await expect(panel(page).getByRole('button', { name: 'Hex codes copied' })).toBeVisible()
    expect((await clipboard(page)).toLowerCase()).toBe(SCREEN.join(', ').toLowerCase())
  })

  test('a refused clipboard says the copy failed, not that it worked', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('refused')) } })
    })
    await open(page)
    await panel(page).getByRole('button', { name: 'Copy link' }).click()
    await expect(panel(page).getByRole('button', { name: 'Couldn’t copy. Try again.' })).toBeVisible()
    await expect(panel(page).getByText('Link copied')).toHaveCount(0)
  })

  test('on a 390 by 664 phone Show opens the CSS with its Copy button on screen', async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.setViewportSize(PHONE)
    await open(page)
    await panel(page).getByRole('button', { name: 'Show CSS' }).click()
    await expect(panel(page).locator('pre')).toContainText(/--[\w-]+:/)
    const copy = panel(page).getByRole('button', { name: 'Copy CSS' })
    await expect(copy).toBeInViewport({ ratio: 1 })
    await copy.click()
    expect(await clipboard(page)).toMatch(/--[\w-]+:/)
  })
})

test.describe('the way out', () => {
  test('Escape goes from a step to the first one, then closes, with focus on the button', async ({ page }) => {
    await open(page)
    await panel(page).getByRole('button', { name: 'Show CSS' }).click()
    await expect(panel(page)).toHaveAttribute('aria-label', 'CSS')
    await page.keyboard.press('Escape')
    await expect(panel(page)).toHaveAttribute('aria-label', 'Save or share')
    await page.keyboard.press('Escape')
    await expect(panel(page)).toHaveCount(0)
    await expect(saveButton(page)).toBeFocused()
  })

  test('on a computer Tab goes round inside the panel, both ways', async ({ page }) => {
    await open(page)
    const stops = panel(page).locator('button:not(:disabled), a[href], input')
    await stops.last().focus()
    await page.keyboard.press('Tab')
    await expect(stops.first()).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(stops.last()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(saveButton(page)).toBeFocused()
  })

  test('on a phone, Back does the same and stays on the palette', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await open(page)
    await expect(panel(page)).toHaveAttribute('aria-modal', 'true')
    await panel(page).getByRole('button', { name: 'Show CSS' }).click()
    await expect(panel(page)).toHaveAttribute('aria-label', 'CSS')
    await page.goBack()
    await expect(panel(page)).toHaveAttribute('aria-label', 'Save or share')
    await page.goBack()
    await expect(panel(page)).toHaveCount(0)
    await expect(page).toHaveURL(/\/create\/palette/)
    await expect(saveButton(page)).toBeFocused()
  })
})
