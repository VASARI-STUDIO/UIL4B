// THE TWO HEADLINE DECISIONS, RENDERED.
//
// Both had been open, with a measurement under them and no answer. Both are now
// decided, and this file is the record that the answers are what actually ships
// — not what a comment or a changelog line says ships.
//
// ─────────────────────────────────────────────────────────────────────────────
// 1 · THE HERO HEADLINE IS APPROVED
// ─────────────────────────────────────────────────────────────────────────────
// "Build and export UI and brand design kits, in one unified location." was
// assembled from two of his own sentences (src/data/positioning.js) rather than
// drafted, because he chose "build one from my words only" over an agent draft.
// It had never been read by him, and every surface that carried it said so.
// On 2026-09-10 he read it beside the two phrases it was cut from and said ship
// it.
//
// The pending-approval flag is now off positioning.js, docs/reference/
// positioning.md, docs/RELEASE-READINESS.md item 10, Home.jsx's hero comment
// and 10-home-chaos-to-calm's failure message. What replaces it is a FACT with
// a date, and — because a fact in a comment protects nothing — a pin:
// tests/unit/positioning-truth.test.js holds the exact string, and the two
// tests below hold the rendered sentence at both widths.
//
// WHY BOTH A UNIT PIN AND A RENDERED ONE. The unit pin catches an edit to the
// module. It cannot catch the hero being rewritten in the PAGE, because
// Home.jsx would then simply have stopped rendering the module — and it cannot
// see the <mark>, which is a paint decision. 10-home-chaos-to-calm proves the
// h1 EQUALS heroHeadlineText(); these prove the h1 equals the sentence he
// actually approved, which is a different claim and the one that matters now
// that there is an approval.
//
// ─────────────────────────────────────────────────────────────────────────────
// 2 · NO MORE SEEDED "DEFAULT PROJECT"
// ─────────────────────────────────────────────────────────────────────────────
// ProjectContext seeded a project called "Default Project" into any account
// that had none. #436's flow audit measured what that cost and put it to him:
//
//   · it spent one of the three free save slots, so a new free account had two;
//   · it made `/projects`'s "No projects yet · Create your first project" panel
//     unreachable while signed in — dead code that two other things (Onboarding's
//     "Not now, take me to my projects", and first-run-destination.test.js's
//     "the projects empty state still teaches") described as the landing.
//
// His call: stop seeding it. New accounts start empty, see the real empty
// state, and get all three slots.
//
// WHAT THIS FILE HAS TO PROVE, and each of the four is a separate way of being
// wrong:
//
//   a. the seed is gone            — a new account has no card it did not make
//   b. NOTHING WAS TAKEN AWAY     — an account that already holds a "Default
//                                   Project", with work in it, still holds it,
//                                   with the work intact, across a reload
//   c. the empty state is correct  — it renders at both widths in both themes,
//                                   says what to do next, its control works and
//                                   is keyboard-reachable, and its heading sits
//                                   in the page's outline
//   d. the cap means three         — from empty, three saves land and the fourth
//                                   is refused in place
//
// (b) IS THE ONE WORTH BEING CAREFUL ABOUT and it is why the test exists rather
// than a sentence in the PR. Removing a write is not obviously safe: if anything
// downstream had treated "the seeded project" as a shape it could rely on — a
// migration, a prune, a "first project" special case — an existing account could
// have lost a record. Nothing did (the effect only ever WROTE, and only into an
// empty list), and the test is what makes that checkable rather than asserted.
//
// ─────────────────────────────────────────────────────────────────────────────
// MUTATION, at the call site, each seen red before it was trusted
// ─────────────────────────────────────────────────────────────────────────────
//   M1  positioning.js      HERO_HEADLINE.mark → 'in one place'
//   M2  ProjectContext.jsx  the seeding effect restored verbatim
//   M3  Projects.jsx        the empty state's <h2> → <h3> (the outline check)
//   M4  Projects.jsx        empty-state button onClick → () => {}
//
// Every mutated file was restored from git and re-hashed (SHA-256); the tally
// and the restores are in the PR body.
import { test, expect } from './base.js'
import { go, watch, signIn, expectRendered, openProjectFromDashboard } from './helpers.js'
import { SPECTRUM_HERO } from '../../src/components/spectrum/spectrumHero.js'
import { FREE_SAVE_LIMITS } from '../../src/config/plans.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const CAP = FREE_SAVE_LIMITS.projects
const PHONE = [390, 844]
const DESK = [1280, 800]
const WIDTHS = [PHONE, DESK]
const THEMES = ['light', 'dark']

/** The kit sheet of the account's latest project, found by its name. */
/** The newest project's sheet is folded under "Latest brand: parts and links"; open it, then hand back the sheet. */
const sheetOf = async (page, name) => {
  const folded = page.locator('.dc-kitd')
  await folded.waitFor()
  if (!(await folded.evaluate((el) => el.open))) await folded.locator('summary').click()
  return page.getByRole('region', { name: `${name}, latest project` })
}

/** Name and keep the working design from the Palette Builder's Save or share
 *  menu — where a project is saved since New project goes straight into the
 *  builder. */
async function saveFromBuilder(page, name) {
  await page.getByRole('button', { name: /^Save or share/ }).click()
  await page.locator('.plb-savemenu').getByLabel('Project name').fill(name)
  await page.keyboard.press('Enter')
}

// THE APPROVED SENTENCE, TYPED OUT. Not imported: an assertion that the page
// renders `heroHeadlineText()` is satisfied by any headline the module happens
// to hold; this one is satisfied only by the approved wording.
const APPROVED = 'Your UI and brand kit, from one app.'
const APPROVED_MARK = 'one app'

// The hero headline is plain text in one h1, with the marked run in a single
// span. It is scoped to `.hh-h1`, always: the page has other headings.
// `textContent`, not `innerText`: innerText applies `text-transform`, so a
// stylesheet that uppercased the hero would turn an equality against the
// sentence into a failure about CSS rather than about copy.
const HERO_H1 = 'main section#top h1.hh-h1'
const HERO_MARKED = `${HERO_H1} .hh-h1-mark`
const sentence = (s) => (s || '').replace(/\s+/g, ' ').trim()

/** A context at one width, in one theme. */
async function open(browser, [w, h], theme = 'light') {
  const context = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme })
  await context.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  const page = await context.newPage()
  return { context, page }
}

// ─────────────────────────────────────────────────────────────────────────────
// 1 · THE APPROVED HEADLINE, ON THE PAGE
// ─────────────────────────────────────────────────────────────────────────────
test.describe('the approved hero headline is the one that ships', () => {
  for (const size of WIDTHS) {
    test(`${size[0]}px: the h1 is the approved sentence, word for word, with its run highlighted`, async ({ browser }) => {
      const { context, page } = await open(browser, size)
      watch(page, `a first-time visitor reading the first sentence on the site (${size[0]}px)`)
      await go(page, '/')
      // The homepage has to have PAINTED before an absence or an equality on it
      // means anything: a boot shell and an ErrorBoundary card both carry an
      // <h1> of their own.
      await expectRendered(page, '/')

      const phone = size[0] < 768
      const h1 = page.locator(phone ? 'main section#top h1.mh-h1' : HERO_H1)
      await expect(h1).toBeVisible()
      await expect(page.locator('main h1'), 'the page must carry exactly one h1').toHaveCount(1)

      // On a phone the sentence breaks after its comma, with a <br>.
      const text = sentence(await h1.evaluate((el) => [...el.childNodes].map((n) => (n.nodeName === 'BR' ? ' ' : n.textContent)).join('')))
      expect(text,
        'the hero headline is not the approved sentence. Do not reword it, in the page or in '
        + 'src/data/positioning.js, without getting the new wording approved.',
      ).toBe(APPROVED)

      // …and it agrees with the module, so the page is still DERIVING it rather
      // than having grown a typed copy that happens to match today.
      expect(text, 'the hero no longer renders src/components/spectrum/spectrumHero.js').toBe(SPECTRUM_HERO.text)

      // No per-word wrappers: one text node run, one marked span.
      await expect(h1.locator('.sp-w, [data-sp-w], .sr-only')).toHaveCount(0)

      // THE HIGHLIGHT IS PART OF THE APPROVED HEADLINE. Moving a word across
      // the lead/mark boundary leaves the sentence identical and changes what
      // the page paints and what the share card paints. The full stop stays
      // outside the run.
      // A phone's headline is plain, with no run to mark.
      if (phone) { await context.close(); return }
      const marked = page.locator(HERO_MARKED)
      await expect(marked, 'the hero highlights no run at all').toHaveCount(1)
      expect(sentence(await marked.evaluate((el) => el.textContent))).toBe(APPROVED_MARK)
      expect(SPECTRUM_HERO.mark).toBe(APPROVED_MARK)

      await context.close()
    })
  }

  test('no surface still tells a reader the headline is waiting on him', async ({ browser }) => {
    // The flag was on five files. Four are source or docs and are checked by
    // reading them; the fifth was the homepage itself, and this is the one that
    // could have shipped a "pending approval" note to a VISITOR. An absence
    // check needs something to be absent from, so the render control runs first.
    const { context, page } = await open(browser, DESK)
    watch(page, 'a visitor who must never be shown the repo’s own paperwork')
    await go(page, '/')
    await expectRendered(page, '/')

    const visible = await page.evaluate(() => {
      const clone = document.body.cloneNode(true)
      clone.querySelectorAll('script, style, template, noscript').forEach((n) => n.remove())
      return (clone.textContent || '').toLowerCase()
    })
    for (const phrase of ['not yet approved', 'pending his', 'yes or no', 'awaiting approval']) {
      expect(visible, `the homepage shows the repo’s approval paperwork: "${phrase}"`).not.toContain(phrase)
    }
    await context.close()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// 2a · A NEW ACCOUNT HAS NO CARD IT DID NOT MAKE
// ─────────────────────────────────────────────────────────────────────────────
test.describe('a new account starts empty', () => {
  for (const size of WIDTHS) {
    for (const theme of THEMES) {
      test(`${size[0]}px ${theme}: the empty state is what a new account sees`, async ({ browser }) => {
        const { context, page } = await open(browser, size, theme)
        watch(page, `somebody opening their projects for the first time (${size[0]}px, ${theme})`)
        await signIn(page, { plan: 'free', projects: 0 })
        await go(page, '/projects')
        await expectRendered(page, '/projects')

        // Nothing was seeded: no project of any kind, and specifically not the one that
        // used to be there. A project is a brand row with its name as a link; an empty account's
        // Brands list holds only the one "Start your first brand" row, which names no brand.
        await expect(page.getByRole('link', { name: /^Open project/ })).toHaveCount(0)
        await expect(page.getByTestId('brand-rows').locator('a.bn')).toHaveCount(0)
        await expect(page.getByTestId('brand-rows').getByRole('listitem')).toHaveCount(1)
        await expect(page.getByTestId('brand-rows')).toContainText('Start your first brand')
        await expect(page.getByText('Default Project')).toHaveCount(0)

        // The example kit sits in the lead slot where the newest project would be, under its own
        // heading. The page does not tell an account with no projects that it has none; it shows
        // what a kit is and names the one action.
        const empty = page.getByRole('region', { name: 'Start your first brand kit' })
        await expect(empty).toBeVisible()
        await expect(empty.getByRole('heading', { name: 'Start your first brand kit' })).toBeVisible()

        // IT SAYS WHAT TO DO NEXT: the example is labelled as one, and its first part opens
        // the Palette Builder.
        await expect(empty).toContainText('This one is an example: the UI L4B kit.')
        await expect(empty.getByRole('link', { name: 'Open in Palette Builder' })).toHaveAttribute('href', '/create/palette')

        // THE FIRST SCREEN CARRIES A WAY TO MAKE ONE. An empty Brands block sits above the tool lists on a phone, so
        // New brand is measured before any scroll: inside the viewport, and hit-testing to itself, not the tab bar.
        const newBtn = page.locator('.db-newwrap').getByRole('button', { name: 'New brand' })
        await expect(newBtn, 'exactly one New brand is on the page').toHaveCount(1)
        const first = await newBtn.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight, scrolled: window.scrollY, hit: at === el || el.contains(at) }
        })
        expect(first.scrolled).toBe(0)
        expect(first.bottom, `New brand runs y=${first.top}..${first.bottom} in a ${first.vh}px viewport`).toBeLessThanOrEqual(first.vh)
        expect(first.hit, 'something (the tab bar?) paints over New brand on the first screen').toBe(true)

        const cta = newBtn
        await expect(cta).toBeVisible()
        const box = await cta.boundingBox()
        expect(box.height, 'the empty state’s control must be reachable by thumb').toBeGreaterThanOrEqual(24)
        const hit = await cta.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          return at === el || el.contains(at)
        })
        expect(hit, 'something paints over the empty state’s button').toBe(true)

        // …and it does the thing it says: straight into the Palette Builder.
        await cta.click()
        await expect(page).toHaveURL(/\/create\/palette$/)

        await context.close()
      })
    }
  }

  test('the empty state’s heading sits in the page outline, not beside it', async ({ browser }) => {
    // It was an <h3> under the page's single <h1>, and BEFORE the "Starters,
    // rotating daily" <h2> in the DOM — so the outline read 1 → 3 → 2, which
    // is a level-3 with nothing above it followed by a level-2 after it. A
    // screen-reader user navigating by heading cannot tell where that broke
    // (WCAG 1.3.1). Same defect and same fix the legal pages' section headings
    // got: the tag changed, the size deliberately did not.
    const { context, page } = await open(browser, DESK)
    watch(page, 'a screen-reader user navigating the empty projects page by heading')
    await signIn(page, { plan: 'free', projects: 0 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    // The sheet replaces the page's loading state once the account's (empty) project list
    // arrives, so the outline is read only once its heading is there.
    await expect(page.locator('.db-sheet h2'), 'the empty-state sheet never replaced the loading state').toBeVisible({ timeout: 15000 })

    const outline = await page.evaluate(() =>
      [...document.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')]
        .map((h) => ({ level: Number(h.tagName[1]), text: h.innerText.trim().slice(0, 40) })))

    expect(outline.length, 'the page rendered no headings at all').toBeGreaterThan(1)
    expect(outline[0].level, 'the page must open on its h1').toBe(1)
    const at = outline.findIndex((h) => h.text === 'Start your first brand kit')
    const heading = outline[at]
    expect(heading, 'the example kit’s heading is not in the outline').toBeTruthy()
    // The sheet is the page's lead section, so its heading is an h2 directly under the h1.
    expect(heading.level, 'the sheet’s heading must be an h2, one level under the page title').toBe(2)
    // The page title is the tools launcher's; the Brands block and the sheet follow it as sections.
    expect(outline[0], 'the page title opens the outline').toEqual({ level: 1, text: 'Your tools' })
    expect(outline.filter((h) => h.level === 1), 'the page has one h1').toHaveLength(1)

    // No level may jump by more than one from the one before it.
    for (let i = 1; i < outline.length; i += 1) {
      expect(outline[i].level - outline[i - 1].level,
        `the outline jumps from h${outline[i - 1].level} "${outline[i - 1].text}" to `
        + `h${outline[i].level} "${outline[i].text}"`,
      ).toBeLessThanOrEqual(1)
    }

    // THE SHEET ANNOUNCES ITS WORDS AND NOTHING ELSE.
    //
    // The property is that every graphic in the sheet is hidden from assistive technology except
    // the one that says something, however many there are. The sheet itself must be found, so a
    // selector that stops matching cannot report it clean by reading nothing.
    const marks = await page.evaluate(() => {
      const panel = document.querySelector('.db-sheet')
      if (!panel) return null
      // The colour plates are the graphics that say something (the palette and the semantic colours,
      // each a single labelled image, their swatches plain spans); every other graphic stays hidden.
      const graphics = [...panel.querySelectorAll('svg, img, [role="img"]')]
      const announced = graphics.filter((g) => !g.closest('[aria-hidden="true"]'))
      const plates = announced.filter((g) => g.matches('.db-plate.pal[role="img"]') && g.getAttribute('aria-label'))
      return { found: graphics.length, announced: announced.length, labelled: plates.length, palette: plates.filter((g) => g.getAttribute('aria-label').startsWith('Palette: ')).length }
    })
    expect(marks, 'the example kit sheet itself is not on the page').not.toBeNull()
    expect(marks.found, 'the probe found no graphics to judge').toBeGreaterThan(3)
    expect(marks.announced - marks.labelled, `${marks.announced - marks.labelled} of the sheet’s ${marks.found} graphic(s) are announced without being a colour plate`).toBe(0)
    expect(marks.palette, 'the palette is one labelled image').toBe(1)
    expect(marks.labelled, 'only the palette and the semantic colours are labelled images').toBeLessThanOrEqual(2)

    await context.close()
  })

  test('the empty state is reachable and operable by keyboard alone', async ({ browser }) => {
    const { context, page } = await open(browser, DESK)
    watch(page, 'a keyboard-only visitor making their first project')
    await signIn(page, { plan: 'free', projects: 0 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')

    const cta = page.locator('.db-newwrap').getByRole('button', { name: 'New brand' })
    await expect(cta).toBeVisible()

    // TAB FROM THE TOP OF THE DOCUMENT rather than calling .focus(): the
    // question is whether a keyboard user can GET there, and .focus() answers a
    // different question entirely. 60 is a ceiling, not an expectation.
    await page.evaluate(() => document.body.focus())
    let reached = false
    for (let i = 0; i < 60 && !reached; i += 1) {
      await page.keyboard.press('Tab')
      reached = await page.evaluate(() => {
        const el = document.activeElement
        return !!el && el.tagName === 'BUTTON' && el.innerText.trim() === 'New brand'
      })
    }
    expect(reached, 'the empty state’s New brand cannot be reached by Tab').toBe(true)

    // It has a visible focus ring rather than only a focus state the browser
    // knows about.
    const ring = await cta.evaluate((el) => {
      const cs = getComputedStyle(el)
      return { outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle, boxShadow: cs.boxShadow }
    })
    expect(
      ring.boxShadow !== 'none' || (ring.outlineStyle !== 'none' && parseFloat(ring.outlineWidth) > 0),
      'the focused control paints no focus indicator',
    ).toBe(true)

    // Enter goes straight into the Palette Builder on a new, unsaved project
    // — there is no dialog on the way any more.
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/create\/palette$/)

    // And through: the first project of this account's life, named as it is
    // kept.
    // (New project opens the builder without the coach, so the save toast is the plain one.)
    await saveFromBuilder(page, 'Brand v1')
    await expect(page.locator('.toast.show')).toContainText('Project saved')
    await go(page, '/projects')
    await expect(await sheetOf(page, 'Brand v1')).toHaveCount(1)
    // The example is gone now that it is not true any more.
    await expect(page.getByRole('region', { name: 'Start your first brand kit' })).toHaveCount(0)

    await context.close()
  })

  test('a new account is counted as having used none of its slots', async ({ browser }) => {
    // WHAT THE SEED USED TO MAKE THIS PAGE SAY: one slot spent on a project
    // nobody had made. The design's workspace screen meters the
    // slots from the first visit ("Projects  n of 3" in the Today panel —
    // the design, which retires the old page's "no countdown until it is worth
    // knowing" rule), so the property is now read straight off the meter: a
    // new account is at 0, and one project later it is at 1, counted off the
    // same array the cap refuses from.
    const { context, page } = await open(browser, DESK)
    watch(page, 'a new free account looking at what it has spent')
    await signIn(page, { plan: 'free', projects: 0 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')

    // The Brands meter says the count from two projects on Free, so a new account is read off it by absence:
    // quiet at 0, still quiet at 1 (a seeded slot would make it 2 of 3 here), then exactly "2 of 3" after a second save.
    const slots = page.locator('.dc-meter')
    await expect(slots, 'a new account has nothing to count').toHaveCount(0)

    // New project opens the builder without the coach, so the save toast is the plain one.
    await page.locator('.db-newwrap').getByRole('button', { name: 'New brand' }).click()
    await expect(page).toHaveURL(/\/create\/palette$/)
    await saveFromBuilder(page, 'Brand v1')
    await expect(page.locator('.toast.show')).toContainText('Project saved')
    await go(page, '/projects')
    await expect(page.getByTestId('brand-rows').getByRole('listitem')).toHaveCount(1)
    await expect(slots, 'one project is one slot used, and the meter waits for two').toHaveCount(0)

    await page.locator('.db-newwrap').getByRole('button', { name: 'New brand' }).click()
    await expect(page).toHaveURL(/\/create\/palette$/)
    await saveFromBuilder(page, 'Brand v2')
    await go(page, '/projects')
    await expect(slots).toHaveText(`2 of ${CAP} brands on Free`)

    await context.close()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// 2b · AN EXISTING ACCOUNT LOSES NOTHING
// ─────────────────────────────────────────────────────────────────────────────
test.describe('an account that already has a Default Project keeps it', () => {
  // A real one, with work in it: five colours, two families that are not the
  // default, a scale that was moved, an info hue that was changed and six tints. Built off DEFAULT_DESIGN so
  // it is the shape saveProject() writes, then changed in every one of the four
  // parts the card reports — so if anything were rewritten or re-seeded under
  // this account, the card would say so rather than merely disappearing.
  const worked = () => ({
    id: 'legacy-default',
    name: 'Default Project',
    design: {
      ...JSON.parse(JSON.stringify(DEFAULT_DESIGN)),
      palette: { ...DEFAULT_DESIGN.palette, base: '#8A2BE2', colors: ['#8A2BE2', '#2BE28A', '#E28A2B', '#2B8AE2', '#E22B8A'] },
      fonts: {
        heading: { family: 'Fraunces', weight: 700, category: 'serif' },
        body: { family: 'Manrope', weight: 400, category: 'sans-serif' },
      },
      typeScale: { ...DEFAULT_DESIGN.typeScale, base: 17, ratio: 1.333 },
      tints: { ...DEFAULT_DESIGN.tints, scale: ['#F3E8FD', '#D9B8F7', '#B97AEF', '#8A2BE2', '#5E1A9E', '#330E57'] },
      states: { ...DEFAULT_DESIGN.states, infoHue: 'purple' },
    },
    createdAt: '2026-03-04T09:00:00.000Z',
    updatedAt: '2026-09-01T09:00:00.000Z',
  })

  for (const size of WIDTHS) {
    test(`${size[0]}px: the project and every part of its work is still there`, async ({ browser }) => {
      const { context, page } = await open(browser, size)
      watch(page, `somebody who has been using this account since March (${size[0]}px)`)
      await signIn(page, { plan: 'free', projects: [worked()] })
      await go(page, '/projects')
      await expectRendered(page, '/projects')

      const card = await sheetOf(page, 'Default Project')
      await expect(card, 'an existing account lost its Default Project').toHaveCount(1)

      // The sheet reads it as complete: all four parts set, each part ticked…
      await expect(card.locator('.db-meta')).toContainText('4 of 4 parts set')
      await expect(card.locator('.db-tick')).toHaveCount(4)
      // The example kit must NOT be on this page: it is not true here.
      await expect(page.getByRole('region', { name: 'Start your first brand kit' })).toHaveCount(0)

      // NOT JUST PRESENT — INTACT. The project's own page reads every part off
      // the saved design (the slots on /projects/:id carry these values), so this is the
      // whole record checked through the product's own reading of it.
      await openProjectFromDashboard(page, 'Default Project')
      const meta = (id) => page.locator(`#pjv-${id} .pjv-bm`)
      await expect(meta('palette')).toHaveText('5 colours')
      await expect(meta('fonts')).toContainText('Fraunces')
      await expect(meta('fonts')).toContainText('Manrope')
      await expect(page.locator('#pjv-type-scale .pjv-note')).toContainText('from 17 px')
      await expect(meta('semantic')).toHaveText('Success, warning, error and info')
      await expect(page.locator('.pjv-status')).toHaveText('Complete and ready to export')

      await context.close()
    })
  }

  test('it survives a reload — nothing prunes it on the second visit either', async ({ browser }) => {
    // The seeding effect ran on every mount, not only on the first one. Its
    // removal has to be checked the same way: a second load of the same tab,
    // reading the store the app itself has written back since.
    const { context, page } = await open(browser, DESK)
    watch(page, 'the same account, opened again the next morning')
    const account = await signIn(page, { plan: 'free', projects: [worked()] })
    await go(page, '/projects')
    await expectRendered(page, '/projects')
    await expect(await sheetOf(page, 'Default Project')).toHaveCount(1)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expectRendered(page, '/projects')
    await expect(await sheetOf(page, 'Default Project')).toHaveCount(1)

    // And in the store, under this account's own key, still exactly one record
    // and still the one that was there. (The fixture seeds localStorage once
    // per tab, so what is read back on the second load is the APP's copy.)
    const stored = await page.evaluate((email) => {
      const all = JSON.parse(localStorage.getItem('vs-projects') || '{}')
      const mine = all[email] || []
      return { count: mine.length, names: mine.map((p) => p.name), colours: mine[0]?.design?.palette?.colors?.length ?? 0 }
    }, account.email)
    expect(stored.count, 'the account gained or lost a project across a reload').toBe(1)
    expect(stored.names).toEqual(['Default Project'])
    expect(stored.colours, 'the saved palette was rewritten').toBe(5)

    await context.close()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// 2c · THREE SLOTS, AND THE FOURTH SAVE IS REFUSED IN PLACE
// ─────────────────────────────────────────────────────────────────────────────
test.describe(`a new account gets all ${CAP} free slots`, () => {
  for (const size of WIDTHS) {
    test(`${size[0]}px: ${CAP} saves land from empty and the ${CAP + 1}th is refused`, async ({ browser }) => {
      const { context, page } = await open(browser, size)
      watch(page, `a free account spending its whole allowance from a standing start (${size[0]}px)`)
      await signIn(page, { plan: 'free', projects: 0 })
      await go(page, '/projects')
      await expectRendered(page, '/projects')
      await expect(page.locator('.db-newwrap').getByRole('button', { name: 'New brand' })).toBeVisible()

      // ALL THREE, not two. This is the arithmetic the seed was costing: with
      // it, the third of these was the fourth save and was refused. Saved the
      // way a project is saved now — named from the Palette Builder that New
      // project opens.
      await page.locator('.db-newwrap').getByRole('button', { name: 'New brand' }).click()
      await expect(page).toHaveURL(/\/create\/palette$/)
      const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('vs-projects') || '{}')['free.user@uil4b.test']?.length ?? 0)
      for (let i = 1; i <= CAP; i += 1) {
        await saveFromBuilder(page, `Project ${i}`)
        await expect.poll(kept, { message: `save ${i} of ${CAP} was refused — the account did not start with ${CAP} slots` }).toBe(i)
        await expect(page.locator('[data-testid="palette-save-refusal"]')).toHaveCount(0)
      }

      // And the next one is refused where it was asked for, in ProjectContext's
      // words, with a way forward — SaveRefusal.
      await saveFromBuilder(page, `Project ${CAP + 1}`)
      const builderRefusal = page.locator('[data-testid="palette-save-refusal"]')
      await expect(builderRefusal).toBeVisible()
      await expect(builderRefusal).toContainText(`You’ve used all ${CAP} free projects`)
      expect(await kept(), `the ${CAP + 1}th save must be refused, not made`).toBe(CAP)

      // The workspace says so, off the same array: the slot meter is full, the
      // three are there, and New project now explains the cap instead of
      // opening a project that could never be saved.
      await go(page, '/projects')
      await expect(page.locator('.dc-meter')).toHaveText(`${CAP} of ${CAP} brands on Free`)
      await expect(page.getByTestId('brand-rows').getByRole('listitem')).toHaveCount(CAP)
      await page.locator('.db-newwrap').getByRole('button', { name: 'New brand' }).click()
      const refusal = page.locator('[data-testid="project-create-refusal"]')
      await expect(refusal).toBeVisible()
      await expect(refusal).toContainText(`Free plan saves up to ${CAP} projects`)
      await expect(refusal.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/plans')

      await context.close()
    })
  }
})
