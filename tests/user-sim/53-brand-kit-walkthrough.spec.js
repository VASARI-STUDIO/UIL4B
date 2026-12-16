// The brand kit walkthrough, driven the way a person drives it.
//
// ─────────────────────────────────────────────────────────────────────────────
// WHY THIS SPEC OPENS THE MEGA MENU INSTEAD OF NAVIGATING TO A STEP
// ─────────────────────────────────────────────────────────────────────────────
// Because the thing that was broken was the WIRING, not the parts. Every piece
// of the old flow was correct in isolation: UIKIT_STEPS listed four steps, the
// step bar rendered, the intro dialog rendered, the menu card offered the CTA.
// What did not work was the one line joining them — the CTA navigated to
// `/create/color`, which had quietly become the colour sales page, so the flow
// began on a screen that rendered none of those correct parts.
//
// A spec that navigated straight to `/create/palette` and asserted the rail
// would have passed on the BROKEN build, because the rail was never the defect.
// So every test below that matters starts from the real front door: open the
// Create menu, press the real button, and see where a person actually lands.
// Reverting the call site to `/create/color` fails these on the landing
// assertion, which is the mutation this file was checked against.
//
// The suite runs signed out, and that is the right coverage here: the
// walkthrough reads and writes ProjectContext's `design`, which is
// localStorage-backed and works with no account. Saving a PROJECT needs one;
// building a system does not.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { setSeed } from './palette-helpers.js'

const GUIDE_KEY = 'vs-uikit-guide'
const SEEN_KEY = 'vs-uikit-guide-seen'
const DESIGN_KEY = 'vs-current-design'

/**
 * A clean visitor.
 *
 * DELIBERATELY A NO-OP, and the comment is the point. The first draft cleared
 * localStorage from an addInitScript — which Playwright runs before EVERY
 * document, not once — so it wiped the in-progress flag on every navigation
 * inside a test, and the rail correctly vanished half way through a flow. The
 * spec was testing its own fixture.
 *
 * Playwright already gives each test its own browser context with empty
 * storage, so "clean" needs no work at all. Seeding, which genuinely must
 * survive to the destination, is what addInitScript is for — see seedDesign.
 */
async function fresh() { /* each test gets a fresh context; nothing to clear */ }

/** Seed a design as though the visitor had already built these parts. */
async function seedDesign(page, patch) {
  await page.addInitScript(([key, value]) => {
    try { localStorage.setItem(key, value) } catch { /* ignore */ }
  }, [DESIGN_KEY, JSON.stringify(patch)])
}

/**
 * Where the Create mega menu actually lives now.
 *
 * Every test below started on `/home`, which was the app shell wearing the old
 * homepage. `/` and `/home` both render src/pages/Spectrum.jsx since the route
 * swap, and Spectrum mounts `<PillNav variant="spectrum" />` — SpectrumNav,
 * a marketing pill with its own full-screen menu — so there is no `.pnav-*`
 * mega menu on the front door at all, and `getByRole('button', {name:'Create'})`
 * timed out on all seven. The menu itself did not change: the app header still
 * renders on /discover, /learn and every /create/* route, with the same three
 * triggers and the same `.pnav-editorial-cta`. Verified in a browser on
 * /discover before this was re-pointed — the CTA reads "Build a brand kit",
 * 249px wide, exactly as it did on /home.
 *
 * This is the walkthrough's entry point, not a page under test: what matters is
 * that the visitor starts somewhere the mega menu exists.
 */
const MENU_ROUTE = '/discover'

/**
 * Press the brand-kit button in the Create mega menu — the real front door.
 *
 * The panel is hover/focus driven and closes on mouse leave, so the trigger is
 * pressed and the CTA is waited for rather than assumed present.
 */
async function pressBrandKit(page) {
  await page.getByRole('button', { name: 'Tools menu', exact: true }).click()
  const cta = page.locator('#pnav-mega .mx-promo-cta')
  await expect(cta).toBeVisible()
  const label = (await cta.textContent()).trim()
  await cta.click()
  return label
}

const rail = (page) => page.getByRole('region', { name: 'Brand kit walkthrough' })
const card = (page) => page.getByRole('dialog', { name: /^Step [1-5] of 5: / })

/**
 * Wait for an element's entrance animation to FINISH before measuring or
 * capturing it.
 *
 * The card animates cp-rise, which runs opacity 0 -> 1. The first capture of it
 * caught the fade part-way and the palette board's swatch labels ghosted
 * through a card that is fully opaque once settled — a screenshot that would
 * have been read as a stacking bug.
 *
 * Asks the ANIMATION LAYER whether it has finished rather than sleeping for a
 * plausible number of milliseconds: a stopwatch passes on a fast machine and
 * lies on a slow one, and two equal pixel reads prove only that nothing moved
 * between them.
 *
 * Only finite animations are awaited. The help button's chromatic outline spins
 * forever while it is hovered or keyboard-focused (focus returns to it when the
 * panel closes), and an infinite animation never finishes.
 */
async function settle(locator) {
  await locator.evaluate((el) => Promise.all(
    el.getAnimations({ subtree: true })
      .filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime))
      .map((a) => a.finished.catch(() => {})),
  ))
}

/**
 * Wait until the element is actually ON SCREEN, not merely in the document.
 *
 * `toBeVisible()` means "has a box and is not hidden" — it says nothing about
 * the viewport. The rail is `position:sticky; bottom:20px` at the end of pages
 * from 1154px to 3189px tall, so "present" and "on screen" are genuinely
 * different questions here, and the one that matters to a person is the second.
 * It also gives the destination time to finish arriving: the first capture of
 * the Icons step caught the library still printing "Opening the icon library".
 */
async function inView(locator) {
  // expect.poll RE-RESOLVES the locator on every attempt, and that is the point
  // rather than a detail. The first version captured the node once and span a
  // requestAnimationFrame loop on it; when React re-rendered the rail while the
  // Icons step was still arriving — which four parallel workers make likely —
  // the captured node detached, a detached node measures all zeros, and the loop
  // could never finish. It failed as a 30s timeout inside the helper, which
  // points at the wrong thing.
  await expect.poll(async () => {
    const box = await locator.boundingBox()
    if (!box || box.height <= 0) return false
    const vh = await locator.page().evaluate(() => window.innerHeight)
    return box.y < vh && box.y + box.height > 0
  }, {
    timeout: 15000,
    message: 'the walkthrough rail never came on screen — it is sticky at the foot of '
      + 'the page, and being present in the document is not the same as being to hand',
  }).toBe(true)
}

test.describe('Brand kit walkthrough', () => {
  test('the nav CTA lands on a working step one, not on a sales page', async ({ page }) => {
    watch(page, 'designer starting a brand system from the navigation')
    await fresh(page)
    await go(page, MENU_ROUTE)

    const label = await pressBrandKit(page)
    expect(label).toBe('Build a brand kit')

    // THE ASSERTION THE DEFECT WOULD HAVE FAILED. /create/color renders
    // ColorLanding, whose H1 is "One colour system, start to finish." — a page
    // of links. Step one has to be the tool.
    await expect(page).toHaveURL(/\/create\/palette$/)
    // The h1 is sr-only while the page's lede is unwritten (the
    // visible "Palette Generator" heading is removed), so this asserts it is
    // ATTACHED rather than visible — it still names the board via
    // aria-labelledby, and the visible proof that the right route arrived is
    // the seed chip below.
    await expect(page.getByRole('heading', { name: 'Palette Generator', exact: true })).toBeAttached()
    await expect(page.locator('.plb-seedchip')).toBeVisible()

    // And the flow is actually running on it.
    await expect(rail(page)).toBeVisible()
    await expect(rail(page)).toContainText('Step 1 of 5')
    await inView(rail(page))
    await settle(rail(page))

    await page.screenshot({
      path: test.info().outputPath('brand-kit-step-one.png'),
      fullPage: false,
    })
  })

  test('Suggest suspends the orientation card and closing restores the same card', async ({ page }) => {
    await go(page, MENU_ROUTE)
    await pressBrandKit(page)
    const guide = page.locator('.bkit-card')
    await expect(guide).toBeVisible()
    await settle(guide)
    const before = await guide.boundingBox()
    const node = await guide.elementHandle()
    const seen = await page.evaluate(key => localStorage.getItem(key), SEEN_KEY)
    await page.getByRole('button', { name: 'Explore palettes and brands', exact: true }).click()
    // At 1440 Suggest is a docked region beside the board (a dialog only below 1024).
    await expect(page.getByRole('complementary', { name: 'Explore palettes and brands', exact: true })).toBeVisible()
    await expect(guide).toBeHidden()
    await expect(guide).toHaveAttribute('aria-hidden', 'true')
    await expect(guide).toHaveAttribute('inert', '')
    await expect(card(page)).toHaveCount(0)
    await expect(rail(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(guide).toBeVisible()
    await settle(guide)
    await expect(guide).not.toHaveAttribute('aria-hidden', 'true')
    await expect(guide).not.toHaveAttribute('inert', '')
    expect(await node.evaluate(el => el === document.querySelector('.bkit-card'))).toBe(true)
    expect(await guide.boundingBox()).toEqual(before)
    expect(await page.evaluate(key => localStorage.getItem(key), SEEN_KEY)).toBe(seen)
    await expect(page.getByRole('button', { name: 'Explore palettes and brands', exact: true })).toBeFocused()
    await guide.getByRole('button', { name: 'Start with colours' }).click()
    await expect(guide).toHaveCount(0)
  })

  test('a listbox and the Create menu each hide the orientation card, and it returns when they close', async ({ page }) => {
    watch(page, 'designer opening a dropdown and the nav menu over the walkthrough card')
    await go(page, MENU_ROUTE)
    await pressBrandKit(page)
    const guide = page.locator('.bkit-card')
    await expect(guide).toBeVisible()
    await settle(guide)

    // A listbox (the colour system picker).
    await page.getByRole('button', { name: /^Colour system/ }).click()
    const list = page.locator('.menu-select-list[role="listbox"]')
    await expect(list).toBeVisible()
    await expect(guide).toBeHidden()
    await expect(guide).toHaveAttribute('aria-hidden', 'true')
    await expect(guide).toHaveAttribute('inert', '')
    await page.keyboard.press('Escape')
    await expect(list).toBeHidden()
    await expect(guide).toBeVisible()
    await expect(guide).not.toHaveAttribute('aria-hidden', 'true')
    await expect(guide).not.toHaveAttribute('inert', '')

    // The Create mega menu in the header.
    await page.getByRole('button', { name: 'Tools menu', exact: true }).click()
    const menu = page.locator('.pnav-menu')
    await expect(menu.first()).toBeVisible()
    await expect(guide).toBeHidden()
    await expect(guide).toHaveAttribute('aria-hidden', 'true')
    await expect(guide).toHaveAttribute('inert', '')
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(guide).toBeVisible()
    await expect(guide).not.toHaveAttribute('aria-hidden', 'true')
    await expect(guide).not.toHaveAttribute('inert', '')
  })

  test('the orientation card is offered over step one and does NOT block it', async ({ page }) => {
    watch(page, 'designer reading the explanation while the tool stays live')
    await fresh(page)
    await go(page, MENU_ROUTE)
    await pressBrandKit(page)

    await expect(card(page)).toBeVisible()

    // NOT A MODAL, and this is a behavioural requirement rather than a
    // styling preference: the walkthrough goes straight into step 1, then shows a card. The
    // step behind has to remain usable WHILE the card is up. So: type into the
    // tool's own field with the card open and watch the tool respond.
    await setSeed(page, '#3366FF')
    await expect(page.locator('.plb-seedchip-hex')).toHaveText('#3366FF')
    await expect(card(page)).toBeVisible()      // still there, still not in the way
    await expect(page.locator('.plb-col').first()).toBeVisible()
    await settle(card(page))

    // No scrim layer, and the page is not scroll-locked. Both are how the old
    // version blocked the step: position:fixed inset:0 with a backdrop blur.
    const blocked = await page.evaluate(() => ({
      overlay: !!document.querySelector('.uikit-intro-overlay'),
      bodyLocked: getComputedStyle(document.documentElement).overflow === 'hidden' || getComputedStyle(document.body).overflow === 'hidden',
    }))
    expect(blocked.overlay).toBe(false)
    expect(blocked.bodyLocked).toBe(false)

    await page.screenshot({
      path: test.info().outputPath('brand-kit-card-over-live-tool.png'),
      fullPage: false,
    })
  })

  test('Escape closes the card and focus comes back to a real control', async ({ page }) => {
    watch(page, 'keyboard user dismissing the explanation')
    await fresh(page)
    await go(page, MENU_ROUTE)
    await pressBrandKit(page)

    await expect(card(page)).toBeVisible()
    // Focus lands on the card's own button (a ring on a control, never round the
    // whole card), which is what makes Escape work at once.
    await expect(card(page).getByRole('button', { name: /^Start with/ })).toBeFocused()
    await expect(card(page)).not.toBeFocused()

    await page.keyboard.press('Escape')
    await expect(card(page)).toBeHidden()

    // Focus must not be dumped on <body>. The rail's trigger is the fallback,
    // and it is always mounted.
    const landed = await page.evaluate(() => document.activeElement?.className || '')
    expect(landed).not.toBe('')
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false)
  })

  test('the card is offered once, and stays reachable afterwards', async ({ page }) => {
    watch(page, 'returning designer who does not want to be re-taught')
    await fresh(page)
    await go(page, MENU_ROUTE)
    await pressBrandKit(page)
    await expect(card(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(card(page)).toBeHidden()

    // Come back to step one: it must not re-open on its own.
    await go(page, '/create/palette')
    await expect(rail(page)).toBeVisible()
    await expect(card(page)).toBeHidden()

    // But it is not gone — the failure mode of one-time popups
    // is that they become unreachable.
    await page.getByRole('button', { name: /What.s this\?/ }).click()
    await expect(card(page)).toBeVisible()
  })

  test('state carries between steps: the last step can see what step one built', async ({ page }) => {
    watch(page, 'designer checking the system holds together across steps')
    await fresh(page)
    await go(page, MENU_ROUTE)
    await pressBrandKit(page)
    await expect(card(page)).toBeVisible()
    await page.keyboard.press('Escape')

    // Do real work in step one, through the tool's own control.
    await setSeed(page, '#B5179E')
    await expect(rail(page)).toContainText('Step 1 of 5')
    await expect(rail(page).getByRole('link', { name: /Colours/ })).toHaveClass(/is-done/)

    // Walk forward with the rail's own Next, the way the flow is meant to run.
    await page.getByRole('button', { name: /^Next: Semantic colours/ }).click()
    await expect(page).toHaveURL(/\/create\/semantic-color$/)
    await expect(rail(page)).toBeVisible()

    // Jump to the last step. The colour step still reads as done AND still
    // shows its swatches — that is the whole point of a guided flow rather than
    // five bookmarks, and it is carried by the saved design, not by a cursor.
    // On desktop the bar is the floating pill, which holds only the steps and
    // its buttons, so a built step's artefact (the colours step one made) is
    // never drawn in it; it is in the help panel instead.
    await page.getByRole('link', { name: /Icons/ }).first().click()
    await expect(page).toHaveURL(/\/create\/icons$/)
    const colourChip = rail(page).getByRole('link', { name: /Colours/ })
    await expect(colourChip).toHaveClass(/is-done/)
    // Read in one go from the DOM: the rail remounts while the Icons step
    // arrives, and a locator-level toBeHidden() passes in that empty moment.
    // 'absent' is not 'hidden', so only swatches that exist AND are not
    // displayed satisfy this.
    const barSwatches = () => rail(page).evaluate((el) => {
      const sw = [...el.querySelectorAll('.bkit-step-swatches')]
      if (!sw.length) return 'absent'
      return sw.every((s) => getComputedStyle(s).display === 'none') ? 'hidden' : 'shown'
    })
    const built = await page.evaluate((k) => (JSON.parse(localStorage.getItem(k) || '{}').palette?.colors || []).length, DESIGN_KEY)
    expect(built, 'step one saved no colours').toBeGreaterThan(0)
    await expect.poll(barSwatches, { message: 'the pill draws the colours step one built; they live in the help panel' }).toBe('hidden')
    await page.getByRole('button', { name: /What.s this\?/ }).click()
    await expect(card(page)).toBeVisible()
    // The colours step is the first in the list; the semantic step draws its own four swatches below it.
    await expect(card(page).locator('.bkit-card-steps > li').first().locator('.bkit-card-artefact .bkit-step-swatch')).toHaveCount(built)
    await page.keyboard.press('Escape')
    await expect(card(page)).toBeHidden()
    await expect(rail(page)).toContainText('Step 5 of 5')
    // The rail has to be ON SCREEN here, on the tallest page in the flow — this
    // is the claim that it is always to hand, not merely always rendered.
    await inView(rail(page))
    await settle(rail(page))

    await page.screenshot({
      path: test.info().outputPath('brand-kit-step-four-sees-step-one.png'),
      fullPage: false,
    })
  })

  test('you can leave the flow mid-way and be resumed at the gap, not restarted', async ({ page }) => {
    watch(page, 'designer coming back to a half-built system after a short break')
    await fresh(page)
    // A palette already built, nothing else — the state of someone who did step
    // one, closed the tab, and came back. The flag is localStorage now, so it
    // survives; that is what makes the flow resumable rather than a session.
    await seedDesign(page, {
      palette: { base: '#0051FF', harmony: 'auto', colors: ['#123456', '#654321', '#ABCDEF'], activeIdx: 0, extraColors: [] },
    })
    await page.addInitScript((k) => { try { localStorage.setItem(k, '1') } catch { /* ignore */ } }, GUIDE_KEY)
    // Back within the hour in a tab that already answered the brand kit question,
    // so nothing asks first (the chooser after a gap is spec 294).
    await page.addInitScript(() => {
      try {
        localStorage.setItem('vs-current-design-at', String(Date.now() - 60 * 60 * 1000))
        sessionStorage.setItem('vs-kit-session', 'on')
      } catch { /* ignore */ }
    })

    await go(page, MENU_ROUTE)
    const label = await pressBrandKit(page)

    // The control says which of the two things it is about to do. A button
    // reading "Build a brand kit" that then drops you at step two has lied.
    // The menu foot no longer names the resume; the walkthrough landing on the gap below is what proves it.
    expect(label).toBe('Build a brand kit')
    await expect(page).toHaveURL(/\/create\/semantic-color$/)
    await expect(rail(page)).toContainText('Step 2 of 5')

    // And it does NOT re-teach: the card is not thrown up again on resume.
    await expect(card(page)).toBeHidden()
  })

  test('leaving the walkthrough ends it where the person is', async ({ page }) => {
    watch(page, 'designer stopping part-way through')
    await fresh(page)
    await go(page, MENU_ROUTE)
    await pressBrandKit(page)
    await page.keyboard.press('Escape')

    const before = page.url()
    await page.getByRole('button', { name: 'Leave the walkthrough' }).click()

    // The X closes the rail in place: same page, work untouched,
    // nothing sent to /projects.
    await expect(rail(page)).toBeHidden()
    expect(page.url()).toBe(before)
    await expect(page).toHaveURL(/\/create\/palette$/)
    await expect(page.locator('.plb-seedchip')).toBeVisible()

    // The rail is gone from the tools until the flow is started again.
    await go(page, '/create/palette')
    await expect(rail(page)).toBeHidden()
  })

  // The desktop bar is a floating glass pill: 896x50, centred, fixed 16px above the
  // foot of the viewport, with a round end and a shadow. Measured, not read from the
  // stylesheet, so a rule that stops applying fails here.
  test('1440px: the bar is a centred 896x50 pill 16px above the foot, and on Colours it floats above the Adjust-all row', async ({ page }) => {
    watch(page, 'designer on a desktop with the walkthrough bar up')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.addInitScript(([g, s]) => {
      try { localStorage.setItem(g, '1'); localStorage.setItem(s, '1') } catch { /* ignore */ }
    }, [GUIDE_KEY, SEEN_KEY])

    // A ToolLayout step first: the bar alone, against the viewport.
    await go(page, '/create/font-pair')
    await expect(rail(page)).toBeVisible()
    const bar = await rail(page).evaluate((el) => {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return {
        height: r.height,
        bottomGap: window.innerHeight - r.bottom,
        left: r.left,
        right: window.innerWidth - r.right,
        position: cs.position,
        radius: cs.borderRadius,
        shadow: cs.boxShadow,
      }
    })
    expect(bar.shadow, 'the pill floats, so it has a shadow').not.toBe('none')
    // Font Pair keeps its toolbar in a fixed 50px dock now (.fpr-dock), and the pill floats 16px above it.
    expect(bar).toMatchObject({ height: 50, bottomGap: 16 + 50, left: 272, right: 272, position: 'fixed' })
    expect(parseFloat(bar.radius), 'a pill, not a strip').toBeGreaterThanOrEqual(25)

    // Colours: the Adjust-all row is the toolbar the pill floats above, so the pill's
    // bottom edge is 16px above the toolbar's top edge.
    await go(page, '/create/palette')
    await expect(rail(page)).toBeVisible()
    const toolbar = page.locator('.plb-adjust')
    await expect(toolbar).toBeVisible()
    await expect.poll(async () => {
      const b = await rail(page).boundingBox()
      const t = await toolbar.boundingBox()
      return Math.abs((t.y - (b.y + b.height)) - 16) <= 1
    }, { message: 'the pill is not 16px above the Adjust-all row', timeout: 5000 }).toBe(true)
    const colours = await rail(page).evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      toolbarBottomGap: window.innerHeight - document.querySelector('.plb-adjust').getBoundingClientRect().bottom,
    }))
    expect(colours).toEqual({ height: 50, toolbarBottomGap: 0 })
  })

  test('the Palette page no longer offers Build UI system to anyone', async ({ page }) => {
    // The other half of the same decision: the palette tool stops being
    // a side door into system-building now that the nav is the front door.
    watch(page, 'designer looking for the removed UI system control')
    await fresh(page)
    await go(page, '/create/palette')

    await expect(page.getByRole('button', { name: 'Build UI system' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Open UI System mode' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /UI System/ })).toHaveCount(0)
    // The tool itself is still there and still works.
    await expect(page.locator('.plb-seedchip')).toBeVisible()
  })
})

// The desktop bar (1024px and up) is a floating glass pill. Measured from the
// rendered page so a rule that stops applying fails. Below 1024px the bar is
// unchanged; see 99-brand-kit-phone-and-name.spec.js.
test.describe('Brand kit walkthrough: the desktop pill', () => {
  for (const [width, height] of [[1440, 900], [1024, 768]]) {
    test(`${width}px: a centred 896x50 pill, nothing wraps inside it, and Next is the only accent fill`, async ({ page }) => {
      watch(page, 'designer on a desktop with the walkthrough bar up')
      await page.setViewportSize({ width, height })
      await page.addInitScript(([g, s]) => {
        try { localStorage.setItem(g, '1'); localStorage.setItem(s, '1') } catch { /* private mode */ }
      }, [GUIDE_KEY, SEEN_KEY])
      // Font Pair (50px) and Type Scale (64px) keep their toolbar in a fixed dock; the pill floats 16px above it.
      const DOCKED = { '/create/font-pair': 50, '/create/type-scale': 64 }
      for (const path of ['/create/semantic-color', '/create/font-pair', '/create/type-scale', '/create/icons']) {
        await go(page, path)
        await expect(rail(page), path).toBeVisible()
        const m = await rail(page).evaluate((el) => {
          const r = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          const steps = el.querySelector('.bkit-steps')
          const fill = getComputedStyle(document.documentElement).getPropertyValue('--accent-fill')
          const swatch = document.createElement('i')
          swatch.style.backgroundColor = fill
          document.body.append(swatch)
          const accent = getComputedStyle(swatch).backgroundColor
          swatch.remove()
          return {
            w: Math.round(r.width), h: Math.round(r.height), bottomGap: Math.round(window.innerHeight - r.bottom),
            centred: Math.abs(r.left - (document.documentElement.clientWidth - r.right)) <= 1,
            round: parseFloat(cs.borderTopLeftRadius) >= 25, glass: cs.backdropFilter, overflow: cs.overflow,
            fits: el.scrollWidth === el.clientWidth && steps.scrollWidth === steps.clientWidth,
            filled: [...el.querySelectorAll('*')].filter((n) => n.getBoundingClientRect().width > 0 && getComputedStyle(n).backgroundColor === accent).map((n) => n.className.split(' ').find((c) => c.startsWith('bkit-')) || n.tagName),
          }
        })
        expect(m, path).toEqual({ w: 896, h: 50, bottomGap: 16 + (DOCKED[path] ?? 0), centred: true, round: true, glass: 'saturate(1.6) blur(24px)', overflow: 'visible', fits: true, filled: ['bkit-rail-next'] })
      }
    })
  }

  test('on Colours the pill floats 16px above the Adjust-all row, which keeps the foot', async ({ page }) => {
    watch(page, 'designer on the colour board with the bar up')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.addInitScript(([g, s]) => {
      try { localStorage.setItem(g, '1'); localStorage.setItem(s, '1') } catch { /* private mode */ }
    }, [GUIDE_KEY, SEEN_KEY])
    await go(page, '/create/palette')
    await expect(page.locator('.plb-adjust')).toBeVisible()
    await expect.poll(() => page.evaluate(() => {
      const t = document.querySelector('.plb-adjust').getBoundingClientRect()
      const r = document.querySelector('.bkit-rail').getBoundingClientRect()
      return { rowBottomGap: Math.round(window.innerHeight - t.bottom), above: Math.round(t.top - r.bottom) }
    })).toEqual({ rowBottomGap: 0, above: 16 })
  })

  test('the current step is a 2px accent underline 3px above the link foot, and the pill is solid for reduced transparency', async ({ page }) => {
    watch(page, 'designer finding where they are')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.addInitScript(([g, s]) => {
      try { localStorage.setItem(g, '1'); localStorage.setItem(s, '1') } catch { /* private mode */ }
    }, [GUIDE_KEY, SEEN_KEY])
    await go(page, '/create/font-pair')
    const lines = await rail(page).locator('.bkit-step').evaluateAll((links) => links.map((a) => {
      const b = getComputedStyle(a, '::before')
      return { current: a.getAttribute('aria-current') === 'step', drawn: b.content !== 'none', height: b.height, bottom: b.bottom }
    }))
    expect(lines.filter((l) => l.drawn)).toEqual([{ current: true, drawn: true, height: '2px', bottom: '3px' }])
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] })
    await expect.poll(() => rail(page).evaluate((el) => getComputedStyle(el).backdropFilter), { message: 'reduced transparency left the blur on' }).toBe('none')
  })
})
