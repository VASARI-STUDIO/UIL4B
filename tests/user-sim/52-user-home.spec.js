// THE PROJECTS PAGE (/projects) as an account and its data meet it, the project page (/projects/:id), and the
// front door in front of them.
//
//   ROUTING is tested from the localStorage session hint, which is what the decision is made from
//   (utils/sessionHint.js).
//
//   THE PAGE is driven under the suite's signed-in session (helpers.js signIn) and as a visitor: what survives
//   signing out, a rename or an icon reaching the account, every project staying reachable, the free cap, the
//   saved copy offline and the export list. Finding, pinning, covers, the menu and layout are 621's.
//
//   The fixtures (fixtures/dashboard-projects.js) have fixed shapes and ages.
//
//   The fixtures (fixtures/dashboard-projects.js) have fixed shapes and ages, so "1 of 4 parts set. Edited
//   1 day ago." is a hand-checked string and not the page's own sum.
//
import { test, expect } from './base.js'
import { go, watch, expectRendered, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { FREE_SAVE_LIMITS } from '../../src/config/plans.js'
import { TOOL_COUNT } from '../../src/config/planFacts.js'
import { exportPanel } from './export-rows.js'
import { DAY, ago, archived, blank, complete, half, many, noSemantic } from './fixtures/dashboard-projects.js'

// A project's page shows its own "Opening your project..." while auth and the list resolve, and on a slow runner that
// was measured as the whole route (a 21-character shell in CI). Wait it out before judging the page; here and not in
// expectRendered(), because other specs assert that very state.
async function projectRendered(page, path) {
  await expect(page.locator('.pjv-load')).toHaveCount(0)
  // A zero count is also true before the loading card has mounted, and the card's own 21 characters
  // ("Opening your project...") then read as a blank page. Wait for real content, not for the card's absence.
  await expect.poll(async () => {
    const t = await page.locator('main').innerText().catch(() => '')
    return t.length > 40 && !/Opening your project/.test(t)
  }, { message: `${path}: the project page never replaced its loading card` }).toBe(true)
  await expectRendered(page, path)
}

const SESSION_HINT = 'vs-session'

/** Make this context look like a browser that had a session on its last load. */
async function withSessionHint(page) {
  await page.addInitScript((key) => {
    try { localStorage.setItem(key, '1') } catch { /* private mode */ }
  }, SESSION_HINT)
}

const card = (page, id) => page.locator(`.ws li[data-project="${id}"]`)
const cards = (page) => page.locator('.ws-work > ul.ws-covers li[data-project]')
const cardNames = (page) => cards(page).locator('.cv-field b')
const openCard = (page, id) => card(page, id).locator('a')
const menuItem = async (page, id, label) => {
  await card(page, id).locator('.ws-more').click()
  await page.getByRole('menuitem', { name: label, exact: true }).click()
}
const newProject = (page) => page.locator('.ws-ph [data-new]')
const workspaceTitle = (page) => page.getByRole('heading', { level: 1, name: /^(Your workspace|Design tools)$/ })
const storedProjects = (page, email) => page.evaluate((e) => JSON.parse(localStorage.getItem('vs-projects') || '{}')[e] || [], email)
const current = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}'))

/* ── The front door ───────────────────────────────────────────────────────── */

test.describe('the front door', () => {
  test('a visitor with no session gets the sales page at /, and stays there', async ({ page }) => {
    watch(page, 'a first-time visitor arriving at the root')
    await go(page, '/')
    await expect(page).toHaveURL(/\/$/)
    // The hero, not the dashboard. Asserted on the landing's own root so shared chrome cannot satisfy it.
    await expect(page.locator('.spectrum-home')).toBeVisible()
    await expect(workspaceTitle(page)).toHaveCount(0)
  })

  test('a returning visitor is taken to the workspace, and never sees the sales page', async ({ page }) => {
    watch(page, 'a signed-in visitor opening the site')
    await withSessionHint(page)

    await go(page, '/')
    await expect(page, 'the root must hand a returning visitor to the workspace').toHaveURL(/\/projects$/)
    // THE FLASH TEST. The sales page must never have rendered on the way: the decision is made in the first
    // render, from the hint, before Firebase has loaded at all. `.spectrum-home` is the sales page's own root;
    // a zero count of an element the page no longer has would pass on every page, so the workspace's own
    // heading is asserted to be there as well.
    await expect(workspaceTitle(page)).toBeVisible()
    await expect(page.locator('.spectrum-home')).toHaveCount(0)
  })

  test('/home is the sales page for EVERYONE, session or not', async ({ page }) => {
    // A visitor can always reach the sales page by clicking the home button or navigating to /home. Both
    // states on one page, unhinted first: addInitScript accumulates, so once the hint is installed it stays.
    watch(page, 'a visitor at /home')
    await go(page, '/home')
    await expect(page, '/home must never redirect for a signed-out visitor').toHaveURL(/\/home$/)
    await expect(page.locator('.spectrum-home')).toBeVisible()

    await withSessionHint(page)
    await go(page, '/home')
    await expect(page, '/home must never redirect for a signed-in visitor either').toHaveURL(/\/home$/)
    await expect(page.locator('.spectrum-home')).toBeVisible()
  })

  test('the nav Home control reaches the sales page from inside the app', async ({ page }) => {
    watch(page, 'a signed-in visitor clicking Home')
    await withSessionHint(page)

    await go(page, '/')
    await expect(page).toHaveURL(/\/projects$/)
    // The wordmark goes to the workspace from app pages and, on the workspace, to the sales page.
    await page.getByRole('link', { name: 'UI L4B, go to the home page' }).first().click()
    await expect(page, 'the Home control must land on the sales page and stay there').toHaveURL(/\/home$/)
    await expect(page.locator('.spectrum-home')).toBeVisible()
  })

  test('a stale hint settles on the signed-out page without looping, and the hint is corrected', async ({ page }) => {
    // The hint says there is a session; there is not (Firebase resolves to signed out here, which is exactly
    // the lapsed-session case). The visitor must land somewhere and STOP: the workspace draws its own
    // signed-out state instead of redirecting to /login (/ -> /projects -> /login -> dismiss -> /projects
    // would be a loop).
    watch(page, 'a visitor whose session lapsed between loads')
    await withSessionHint(page)

    await go(page, '/')
    await expect(page.getByRole('button', { name: /log in/i }).first()).toBeVisible()
    await expect(page, 'a stale hint must not bounce the visitor onward').toHaveURL(/\/projects$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Design tools' }), 'the signed-out page is what settles').toBeVisible()
    const hint = await page.evaluate((key) => localStorage.getItem(key), SESSION_HINT)
    expect(hint, 'resolved auth must clear a hint it disagrees with').toBeNull()
  })
})

/* ── Signed out ───────────────────────────────────────────────────────────── */

/* ── Signed out ───────────────────────────────────────────────────────────── */

test.describe('a signed-out visitor gets a page they can use', () => {
  for (const [id, path] of [['palette', '/create/palette'], ['type-scale', '/create/type-scale'], ['font-pair', '/create/font-pair'], ['semantic', '/create/semantic-color']]) {
    test(`the ${id} tile opens ${path} with no sign-in asked`, async ({ page }) => {
      watch(page, `a signed-out visitor choosing the ${id} tool`)
      await go(page, '/projects')
      await expectRendered(page, '/projects')
      // Semantic is past the first row, so it sits behind All tools.
      if (id === 'semantic') await page.getByRole('button', { name: `All ${TOOL_COUNT} tools` }).click()
      await page.locator(`.ws-tools li[data-tool="${id}"] a`).click()
      await expect(page).toHaveURL(new RegExp(`${path}$`))
      await expectRendered(page, path)
      await expect(page.locator('#ui-login-title'), 'a tool asked a visitor to sign in before it opened').toHaveCount(0)
    })
  }

  test('Open in Palette starts from the shown colour, with no sign-in asked and nothing saved', async ({ page }) => {
    watch(page, 'a visitor starting from the sample colour')
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(page.getByRole('link', { name: /See what Pro adds|Manage plan/ }), 'no account, so no plan to speak of').toHaveCount(0)
    await expect(page.getByText(/free projects used/)).toHaveCount(0)
    await page.getByRole('button', { name: 'Open in Palette', exact: true }).click()
    await expect(page).toHaveURL(/\/create\/palette\?c=/)
    await expect(page.locator('#ui-login-title'), 'starting asks for no account').toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('vs-projects')), 'nothing is saved until it is named').toBeNull()
  })

  test('signing out on the page swaps the account’s projects for the samples, and none of its names stay', async ({ page }) => {
    watch(page, 'someone signing out with their projects on screen')
    await signIn(page, { plan: 'free', projects: [complete(), half(), archived(half('p-old', 'Old Harbour', ago(2 * DAY)))] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(cardNames(page)).toHaveText(['Violet Lime', 'Harbour Rebrand'])
    // The archived one still takes a slot.
    await expect(page.getByText('Your 3 projects are saved')).toBeVisible()

    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
    await expect(page.getByRole('heading', { level: 1, name: 'Design tools' })).toBeVisible()
    await expect(page.locator('.ws-work .ws-cap small'), 'only samples are drawn').toHaveText(['Sample', 'Sample', 'Sample'])
    for (const name of ['Violet Lime', 'Harbour Rebrand', 'Old Harbour']) await expect(page.locator('body')).not.toContainText(name)
    await expect(page.getByRole('button', { name: /^Archived/ })).toHaveCount(0)
    await expect(page.getByText(/free (projects )?used/), 'the previous account’s allowance is gone').toHaveCount(0)
  })
})

/* ── Every tool ───────────────────────────────────────────────────────────── */

test.describe('every tool is reachable from the page', () => {
  test('a wide screen shows one tile for each live tool', async ({ page }) => {
    watch(page, 'a desktop visitor looking for a tool')
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await page.getByRole('button', { name: `All ${TOOL_COUNT} tools` }).click()
    const tiles = page.locator('.ws-tools li[data-tool] a')
    await expect(tiles).toHaveCount(TOOL_COUNT)
    const hrefs = await tiles.evaluateAll((links) => links.map((a) => a.getAttribute('href')))
    expect(new Set(hrefs).size, 'no two tiles open the same place').toBe(TOOL_COUNT)
    for (const href of ['/create/icons', '/create/file-converter', '/create/gradient', '/create/contrast', '/create/font-gallery']) expect(hrefs).toContain(href)
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

    test('All tools counts the live tools and lists every one', async ({ page }) => {
      watch(page, 'a phone visitor opening every tool')
      await go(page, '/projects')
      await expectRendered(page, '/projects')
      await page.getByRole('button', { name: `All ${TOOL_COUNT} tools` }).tap()
      await expect(page.getByRole('dialog', { name: 'All tools' }).locator('li.ws-row a')).toHaveCount(TOOL_COUNT)
    })
  })
})

/* ── A project named is the project opened ────────────────────────────────── */

test.describe('a card’s menu opens the project it names', () => {
  test('its next step loads that project, not the one worked on last', async ({ page }) => {
    watch(page, 'a designer finishing one project and then another')
    await signIn(page, { plan: 'free', projects: [noSemantic(), half()] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')

    await menuItem(page, 'p-half', 'Set the type scale')
    await expect(page).toHaveURL(/\/create\/type-scale$/)
    await expect.poll(async () => (await current(page)).source?.projectId).toBe('p-half')
    await page.goBack()
    await expect(page).toHaveURL(/\/projects$/)

    await menuItem(page, 'p-nosemantic', 'Set the status colours')
    await expect(page).toHaveURL(/\/create\/semantic-color$/)
    await expect.poll(async () => (await current(page)).source?.projectId).toBe('p-nosemantic')
    expect((await current(page)).palette.colors).toEqual(noSemantic().design.palette.colors)
  })

  test('a finished project offers no next step, and Open project goes to its page', async ({ page }) => {
    watch(page, 'a designer picking a finished project back up')
    await signIn(page, { plan: 'free', projects: [half(), complete()] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await card(page, 'p-done').locator('.ws-more').click()
    await expect(page.getByRole('menuitem', { name: /^Set the / })).toHaveCount(0)
    await page.getByRole('menuitem', { name: 'Open project', exact: true }).click()
    await expect(page).toHaveURL(/\/projects\/p-done$/)
  })

  test('a project with no palette offers no colour of its own to use', async ({ page }) => {
    watch(page, 'a designer with an untouched project')
    await signIn(page, { plan: 'free', projects: [complete(), blank()] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await openCard(page, 'p-done').waitFor()
    await card(page, 'p-done').locator('.ws-more').click()
    await expect(page.getByRole('menuitem', { name: /^Use #/ }).first(), 'a project with colours offers them').toBeVisible()
    await page.keyboard.press('Escape')
    await card(page, 'p-blank').locator('.ws-more').click()
    await expect(page.getByRole('menuitem', { name: 'Open project', exact: true })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: /^Use #/ }), 'a default colour was offered as the project’s').toHaveCount(0)
  })
})

/* ── Names, icons and the order of the cards ──────────────────────────────── */

test.describe('icons and names reach the account', () => {
  test('the icon is chosen on the project’s page, and reaches the account', async ({ page }) => {
    watch(page, 'a designer giving a project its own icon')
    await signIn(page, { plan: 'free', projects: [complete()] })
    await go(page, '/projects/p-done')
    // The project page shows its own "Opening your project..." while auth and the list resolve; on a slow runner that was
    // measured as the whole route. Wait it out here, not in ready(): 123 and 133 assert that very state.
    await expect(page.locator('.pjv-load')).toHaveCount(0)
    await projectRendered(page, '/projects/p-done')

    const picker = page.getByRole('group', { name: 'Icon for Violet Lime' })
    const icon = page.getByRole('button', { name: 'Change the icon for Violet Lime' })
    await icon.click()
    await expect(picker.getByRole('button')).toHaveCount(6)
    await picker.getByRole('button', { name: 'Use the flask icon' }).click()
    await icon.click()
    await expect(picker.getByRole('button', { name: 'Use the flask icon' })).toHaveAttribute('aria-pressed', 'true')
    // ON THE PROJECT, so it syncs to the account: not a per-browser key beside it.
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-projects') || '{}')['free.user@uil4b.test']?.[0]?.icon))
      .toBe('flask')
    await expect.poll(() => page.evaluate(() => window.__UIL4B_TEST_STORE__?.get('users/test-uid-free/projects/p-done')?.project?.icon),
      { message: 'the icon must reach the account', timeout: 10_000 }).toBe('flask')
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vs-project-icons') || '{}')['p-done'])).toBeUndefined()

    // It survives a reload, and the workspace has no picker of its own.
    await page.reload()
    await projectRendered(page, '/projects/p-done')
    await icon.click()
    await expect(page.getByRole('button', { name: 'Use the flask icon' })).toHaveAttribute('aria-pressed', 'true')
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(page.getByRole('button', { name: /Change icon/ }), 'the workspace no longer offers a picker').toHaveCount(0)
  })

  // An icon is not an edit of the design: "Edited 1 day ago" and the lead both read updatedAt, so choosing an
  // icon for an older project must leave both alone. The choice stamps iconAt instead, which is what the
  // account sync compares (held in tests/unit/project-sync.test.js).

  test('choosing an icon for an older project does not move it first or change when it was edited', async ({ page }) => {
    watch(page, 'a designer giving their older project an icon')
    const lead = complete()
    const older = half()
    await signIn(page, { plan: 'free', projects: [lead, older] })
    await go(page, '/projects/p-half')
    await projectRendered(page, '/projects/p-half')
    const before = Date.now()
    await page.getByRole('button', { name: 'Change the icon for Harbour Rebrand' }).click()
    await page.getByRole('group', { name: 'Icon for Harbour Rebrand' }).getByRole('button', { name: 'Use the flask icon' }).click()

    const stored = () => page.evaluate(() => (JSON.parse(localStorage.getItem('vs-projects') || '{}')['free.user@uil4b.test'] || []).find((p) => p.id === 'p-half'))
    await expect.poll(async () => (await stored())?.icon).toBe('flask')
    const kept = await stored()
    expect(kept.updatedAt, 'the icon moved "last edited"').toBe(older.updatedAt)
    expect(Date.parse(kept.iconAt), 'the icon carries its own stamp, set now').toBeGreaterThanOrEqual(before - 1000)
    // The account's copy carries both: the old edit time, and the stamp that lets the icon win a merge.
    await expect.poll(() => page.evaluate(() => window.__UIL4B_TEST_STORE__?.get('users/test-uid-free/projects/p-half')?.project?.icon),
      { message: 'the icon must reach the account', timeout: 10_000 }).toBe('flask')
    const account = await page.evaluate(() => window.__UIL4B_TEST_STORE__?.get('users/test-uid-free/projects/p-half'))
    expect(account.project.updatedAt).toBe(older.updatedAt)
    expect(account.project.iconAt).toBe(kept.iconAt)

    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(cardNames(page), 'the older project stays second: its edit time did not move').toHaveText(['Violet Lime', 'Harbour Rebrand'])
  })

  test('an edit that is not an icon still moves "last edited": renaming a project puts it first', async ({ page }) => {
    watch(page, 'a designer renaming their older project')
    const older = half()
    await signIn(page, { plan: 'free', projects: [complete(), older] })
    await go(page, '/projects/p-half')
    await projectRendered(page, '/projects/p-half')
    await page.getByRole('button', { name: 'Actions for Harbour Rebrand' }).click()
    await page.getByRole('menuitem', { name: 'Rename', exact: true }).click()
    await page.getByRole('textbox', { name: 'Project name' }).fill('Harbour Two')
    await page.getByRole('button', { name: 'Save', exact: true }).click()

    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(cardNames(page), 'a rename is an edit, so it goes first').toHaveText(['Harbour Two', 'Violet Lime'])
    const stored = await page.evaluate(() => (JSON.parse(localStorage.getItem('vs-projects') || '{}')['free.user@uil4b.test'] || []).find((p) => p.id === 'p-half'))
    expect(stored.iconAt, 'a rename does not stamp the icon').toBeUndefined()
  })

  // The card menu's own rename, followed to the account's copy.
  test('a name typed on the card reaches the account', async ({ page }) => {
    watch(page, 'a designer renaming a project from its card')
    await signIn(page, { plan: 'free', projects: [complete(), half()] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await menuItem(page, 'p-half', 'Rename')
    await page.getByRole('textbox', { name: 'Project name' }).fill('Quay Street')
    await page.keyboard.press('Enter')
    await expect.poll(() => page.evaluate(() => window.__UIL4B_TEST_STORE__?.get('users/test-uid-free/projects/p-half')?.project?.name),
      { message: 'the name must reach the account', timeout: 10_000 }).toBe('Quay Street')
  })
})

test.describe('a project with everything but the semantic colours', () => {
  test('its project page lists Semantic colours as the open band and offers to set them', async ({ page }) => {
    watch(page, 'a designer opening a project that still needs its semantic colours')
    await signIn(page, { plan: 'free', projects: [noSemantic()] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await openCard(page, 'p-nosemantic').click()
    await expect(page).toHaveURL(/\/projects\/p-nosemantic$/)
    await expect(page.locator('#pjv-semantic .pjv-bm')).toHaveText('Not set')
    await expect(page.locator('#pjv-semantic').getByRole('link', { name: 'Set the semantic colours' })).toHaveAttribute('href', '/create/semantic-color')
    await expect(page.locator('#pjv-semantic').getByRole('link', { name: 'Open in Semantic Colour' })).toHaveAttribute('href', '/create/semantic-color')
  })
})

/* ── Reaching every project ───────────────────────────────────────────────── */

test.describe('every project is reachable from the page', () => {
  test('past the first screenful, Show all lists every project, newest first', async ({ page }) => {
    watch(page, 'a Pro designer with thirteen projects')
    await signIn(page, { plan: 'pro', projects: many(13) })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(cards(page)).toHaveCount(12)
    await expect(cardNames(page).first()).toHaveText('Offcut')
    await expect(page.locator('.ws-ph .ws-num')).toHaveText('13')
    await expect(page.locator('.ws-plan'), 'no allowance beside it').toHaveCount(0)
    await expect(page.getByRole('link', { name: 'See what Pro adds' }), 'nothing to sell to Pro').toHaveCount(0)
    await page.getByRole('button', { name: 'Show all 13 projects' }).click()
    await expect(cards(page)).toHaveCount(13)
    await expect(openCard(page, 'm-13')).toHaveAttribute('href', '/projects/m-13')
  })

  test('a Free account with archived projects still reaches them, and all-archived does not strand it', async ({ page }) => {
    watch(page, 'a Free designer who archived everything')
    await signIn(page, { plan: 'free', projects: [archived(half('a-1', 'Old Harbour', ago(2 * DAY))), archived(complete('a-2', 'Old Violet', ago(3 * DAY)))] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(page.locator('.ws-slot button'), 'a way to start the next one').toBeVisible()
    await page.getByRole('button', { name: 'Archived (2)' }).click()
    const put = page.getByRole('list', { name: 'Archived projects' })
    await expect(put.locator('.cv-field b')).toHaveText(['Old Harbour', 'Old Violet'])
    await expect(put.getByRole('link', { name: /^Old Harbour/ })).toHaveAttribute('href', '/projects/a-1')
  })
})

/* ── A new account, and a list that is not there ──────────────────────────── */

test.describe('a new account', () => {
  test('its New project tile goes straight into the Palette Builder on a fresh project', async ({ page }) => {
    watch(page, 'a new account starting its first project')
    await signIn(page, { plan: 'free', projects: 0 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await page.locator('.ws-slot button').click()
    await expect(page).toHaveURL(/\/create\/palette$/)
    expect((await current(page)).palette?.colors).toEqual(DEFAULT_DESIGN.palette.colors)
  })
})

test.describe('what the page says while the list is not there', () => {
  test('a list that will not load makes no claim about projects it could not read', async ({ page }) => {
    watch(page, 'an account whose projects could not be read')
    await signIn(page, { plan: 'free', projects: 0, deny: ['sync/projects'] })
    await go(page, '/projects')
    await expect(page.locator('.ws-fail')).toBeVisible({ timeout: 10_000 })
    await expect(page.locator('.ws-slot'), 'no empty tile').toHaveCount(0)
    await expect(page.locator('.ws-work').getByText('Sample'), 'no samples').toHaveCount(0)
    await expect(page.getByText(/free (projects )?used/), 'no count').toHaveCount(0)
    await expect(newProject(page)).toHaveCount(0)
  })

  test('offline, the saved copy and its count still show, and it is said once', async ({ page, context }) => {
    watch(page, 'a designer whose connection drops on the page')
    await signIn(page, { plan: 'free', projects: [complete(), half()] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    const said = page.getByText(/offline/i)
    await expect(said).toHaveCount(0)

    await context.setOffline(true)
    await expect(page.locator('.offline-banner')).toHaveText('You’re offline. Changes are kept on this device.')
    await expect(said, 'said once').toHaveCount(1)
    await expect(cardNames(page), 'the saved copy is still the page').toHaveText(['Violet Lime', 'Harbour Rebrand'])
    await expect(page.getByText('2 of 3 free projects used')).toBeVisible()

    await context.setOffline(false)
    await expect(said).toHaveCount(0)
  })
})

/* ── The cap, New project ─────────────────────────────────────────────────── */

test.describe('New project and the free cap', () => {
  test('at the cap nothing is opened or saved, and Escape gives focus back to New project', async ({ page }) => {
    watch(page, 'a keyboard user at the cap')
    const account = await signIn(page, { plan: 'free', projects: FREE_SAVE_LIMITS.projects })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(page.locator('.ws-slot'), 'no tile offers a project past the cap').toHaveCount(0)
    const refusal = page.getByTestId('project-create-refusal')
    await expect(refusal).toHaveCount(0)
    await newProject(page).click()
    await expect(refusal).toBeVisible()
    await expect(page).toHaveURL(/\/projects$/)
    await page.keyboard.press('Escape')
    await expect(refusal).toHaveCount(0)
    await expect(newProject(page)).toBeFocused()
    expect((await storedProjects(page, account.email)).length).toBe(FREE_SAVE_LIMITS.projects)
  })

  test('one under the cap New project opens the Palette Builder, and the page counts the room left', async ({ page }) => {
    watch(page, 'a free account with a slot to spare')
    await signIn(page, { plan: 'free', projects: FREE_SAVE_LIMITS.projects - 1 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(page.getByText(`${FREE_SAVE_LIMITS.projects - 1} of ${FREE_SAVE_LIMITS.projects} free projects used`)).toBeVisible()
    await newProject(page).click()
    await expect(page).toHaveURL(/\/create\/palette$/)
    await expect(page.getByTestId('project-create-refusal')).toHaveCount(0)
  })

  test('Pro has no cap: New project opens the Palette Builder with a dozen projects saved', async ({ page }) => {
    watch(page, 'a Pro account starting a thirteenth project')
    await signIn(page, { plan: 'pro', projects: many(12) })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await newProject(page).click()
    await expect(page).toHaveURL(/\/create\/palette$/)
  })
})

/* ── Recent exports ───────────────────────────────────────────────────────── */

test.describe('recent exports, with no project saved', () => {
  test('five show, newest first, and each opens the tool that made it', async ({ page }) => {
    watch(page, 'a designer with a long export history')
    await page.addInitScript((names) => {
      localStorage.setItem('vs-design-analytics', JSON.stringify({ toolOpens: { palette: 1 } }))
      localStorage.setItem('vs-recent-exports', JSON.stringify(names.map((n, i) => (
        { id: `e${i}`, tool: 'palette', toolLabel: 'Palette Builder', format: 'CSS', filename: `${n}-tokens.css`, bytes: 2048, at: Date.now() - (5 + i * 10) * 60_000, projectId: null }))))
    }, ['one', 'two', 'three', 'four', 'five', 'six'])
    await signIn(page, { plan: 'free', projects: 0 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(page.locator('.ws-files .ws-nm')).toHaveText(['one', 'two', 'three', 'four', 'five'].map((n) => `${n}-tokens.css`))
    await expect(page.locator('.ws-files a').first()).toHaveAttribute('href', '/create/palette')
    await expect(page.locator('.ws-files time').first()).toHaveText(/5/)
  })
})

/* ── The project page ─────────────────────────────────────────────────────── */

test.describe('a project’s own page', () => {
  test('its card opens it, and every slot is read off the saved design', async ({ page }) => {
    watch(page, 'a designer opening a finished project')
    await signIn(page, { plan: 'free', projects: [complete(), half()] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await openCard(page, 'p-done').click()
    await expect(page).toHaveURL(/\/projects\/p-done$/)

    await expect(page.getByRole('heading', { level: 1, name: 'Violet Lime' })).toBeVisible()
    await expect(page.locator('.pjv-status')).toHaveText(/^Ready to export\. Edited /)

    await expect(page.locator('.pjv-bm'), 'nothing reads "Not set"').toHaveCount(0)
    await expect(page.locator('#pjv-palette .pjv-stop')).toHaveCount(5)
    await expect(page.locator('#pjv-fonts b')).toHaveText('Fraunces')
    await expect(page.locator('#pjv-fonts .pj-long')).toHaveText(/^Fraunces \d+ for headings, Manrope \d+ for everything else\.$/)
    await expect(page.locator('#pjv-type-scale .pjv-note .pj-long')).toHaveText('Perfect fourth, 1.333, six steps from 17 px')
    await expect(page.locator('#pjv-semantic .pjv-stop b')).toHaveText(['Success', 'Warning', 'Error', 'Info'])
    await expect(page.locator('#pjv-tints'), 'tints are derived, not a band of their own').toHaveCount(0)
    await expect(page.locator('.pjv-band .pjv-copy')).toHaveCount(4)

    await page.locator('.pj-head').getByRole('button', { name: 'Export project' }).click()
    await expect(exportPanel(page)).toBeVisible()
    await expect(exportPanel(page).getByRole('heading', { level: 2 }), 'the Export button opens the brand kits menu').toHaveText('Export your brand')
  })

  test('an empty slot says so and opens the tool that fills it, with THIS project loaded', async ({ page }) => {
    watch(page, 'a designer finishing a half-built project')
    await signIn(page, { plan: 'free', projects: [complete(), half()] })
    await go(page, '/projects/p-half')
    await projectRendered(page, '/projects/p-half')

    await expect(page.locator('.pjv-status')).toContainText('1 of 4 parts set.')
    const scale = page.locator('#pjv-type-scale')
    await expect(scale.locator('.pjv-bm')).toHaveText('Not set')
    await scale.getByRole('link', { name: 'Set the scale' }).click()
    await expect(page).toHaveURL(/\/create\/type-scale$/)
    const current = await page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}'))
    expect(current.palette?.colors, 'the tool opened on this project, not on whatever was open').toEqual(half().design.palette.colors)
  })

  // On a phone, tapping a project opens its page, and the page's next action opens the tool that finishes it,
  // with the project loaded.
  test('on a phone, tapping a project goes somewhere: its page, then the tool that finishes it', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const page = await context.newPage()
    watch(page, 'a designer picking a project back up on their phone')
    await signIn(page, { plan: 'free', projects: [half()] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await openCard(page, 'p-half').tap()
    await expect(page).toHaveURL(/\/projects\/p-half$/)
    await page.locator('.pjv-go').tap()
    await expect(page).toHaveURL(/\/create\/type-scale$/)
    const current = await page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}'))
    expect(current.palette?.colors).toEqual(half().design.palette.colors)
    await context.close()
  })

  test('Copy says Copied on the slot, and All projects goes back', async ({ page, context }) => {
    watch(page, 'a designer copying a palette out of a project')
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await signIn(page, { plan: 'free', projects: [complete(), half()] })
    await go(page, '/projects/p-done')
    await projectRendered(page, '/projects/p-done')
    await page.getByRole('button', { name: 'Copy palette as CSS' }).click()
    await expect(page.locator('#pjv-palette .pjv-copy.on')).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('#8B5CF6')

    await expect(page.locator('.ws-covers .cover-art b')).toHaveText(['Harbour Rebrand'])
    await page.getByRole('link', { name: 'All projects' }).click()
    await expect(page).toHaveURL(/\/projects$/)
  })

  test('an unknown project id says the project is not in the account, with a way to the workspace, instead of rendering nothing', async ({ page }) => {
    watch(page, 'a designer following a link to a project deleted elsewhere')
    await signIn(page, { plan: 'free', projects: [complete()] })
    await go(page, '/projects/not-a-project')
    await expect(page.getByRole('heading', { level: 1, name: 'That project isn’t in your account' })).toBeVisible()
    await expect(page).toHaveURL(/\/projects\/not-a-project$/)
    await page.getByRole('link', { name: 'Open your workspace' }).click()
    await expect(page).toHaveURL(/\/projects$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Your workspace' })).toBeVisible()
  })
})

/* ── The project menu, on the project's page ──────────────────────────────── */

test.describe('the project menu', () => {
  test('it groups the actions and marks the tools that would start from nothing', async ({ page }) => {
    watch(page, 'a designer looking for what they can do to a project')
    await signIn(page, { plan: 'free', projects: [half()] })
    await go(page, '/projects/p-half')
    await projectRendered(page, '/projects/p-half')

    await page.getByRole('button', { name: 'Actions for Harbour Rebrand' }).click()
    const menu = page.getByRole('menu', { name: 'Actions for Harbour Rebrand' })
    await expect(menu).toBeVisible()
    for (const name of ['Duplicate', 'Rename', 'Copy CSS variables', 'Archive']) {
      await expect(menu.getByRole('menuitem', { name, exact: true })).toBeVisible()
    }
    await expect(menu.getByRole('menuitem', { name: /Delete/ })).toBeVisible()
    await expect(menu.getByRole('menuitem', { name: /Type Scale/ })).toContainText('Not set')
    await expect(menu.getByRole('menuitem', { name: /^Palette/ })).not.toContainText('Not set')
  })

  test('Escape closes it and gives focus back to its trigger', async ({ page }) => {
    watch(page, 'a keyboard user opening the project menu')
    await signIn(page, { plan: 'free', projects: [complete()] })
    await go(page, '/projects/p-done')
    await projectRendered(page, '/projects/p-done')

    const trigger = page.getByRole('button', { name: 'Actions for Violet Lime' })
    await trigger.click()
    const menu = page.getByRole('menu', { name: 'Actions for Violet Lime' })
    await expect(menu).toBeVisible()
    // A pointer-opened menu holds focus on the panel itself; the first arrow moves to a row.
    await expect(menu).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(menu.getByRole('menuitem').first()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(trigger).toBeFocused()
  })
})

/* ── An icon kept under the old key ───────────────────────────────────────── */

test.describe('a project icon lives on the project', () => {
  const legacyIcon = async (page) => {
    await page.addInitScript(() => {
      try {
        if (!localStorage.getItem('vs-project-icons')) localStorage.setItem('vs-project-icons', JSON.stringify({ 'p-done': 'compass' }))
      } catch { /* private mode */ }
    })
    await signIn(page, { plan: 'free', projects: [complete()] })
  }
  const storedIcon = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vs-projects') || '{}')['free.user@uil4b.test']?.[0]?.icon)

  test('an icon this browser kept under the old key moves onto the project when its page opens', async ({ page }) => {
    watch(page, 'a returning designer whose icon was stored the old way')
    await legacyIcon(page)
    await go(page, '/projects/p-done')
    await projectRendered(page, '/projects/p-done')
    await expect.poll(() => storedIcon(page)).toBe('compass')
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vs-project-icons') || '{}')['p-done'])).toBeUndefined()
    await page.getByRole('button', { name: 'Change the icon for Violet Lime' }).click()
    await expect(page.getByRole('button', { name: 'Use the compass icon' })).toHaveAttribute('aria-pressed', 'true')
  })

  // The workspace runs the same migration (useProjectIcons), so the icon is on the project without a visit to
  // the project's page.
  test('the workspace moves an icon kept under the old key onto the project straight away', async ({ page }) => {
    watch(page, 'a returning designer whose icon was stored the old way')
    await legacyIcon(page)
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect.poll(() => storedIcon(page), { timeout: 5000 }).toBe('compass')
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vs-project-icons') || '{}')['p-done'])).toBeUndefined()
  })
})

/* ── Words ────────────────────────────────────────────────────────────────── */

test.describe('it is a project, not a kit', () => {
  // A kit is only the exported thing: a saved project is not called one, here or on its own page.
  test('neither the workspace nor a project page calls a saved project a kit', async ({ page }) => {
    watch(page, 'a designer reading their workspace and a project')
    await signIn(page, { plan: 'free', projects: [complete(), half()] })
    for (const path of ['/projects', '/projects/p-done', '/projects/p-half']) {
      await go(page, path)
      // A project page shows its "Loading" card (.pjv-load) first; the 40-character floor must
      // not be read until that card has gone, as on every other project route in this file.
      if (path === '/projects') await expectRendered(page, path)
      else await projectRendered(page, path)
      // The page fills in after its first paint (185 characters was read mid-fill), so wait for the floor
      // rather than read the text once.
      await expect.poll(async () => (await page.locator('main').innerText()).length).toBeGreaterThan(200)
      const text = await page.locator('main').innerText()
      expect(text, `${path} still says "kit"`).not.toMatch(/\bkit\b/i)
    }
  })
})
