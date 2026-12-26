// /projects across the width matrix and the account states, asserted on
// RENDERED GEOMETRY and on COMPUTED ROLES rather than on markup.
//
// Built to the design's "Your workspace" screen; each section says what it
// holds.
//
// ─────────────────────────────────────────────────────────────────────────────
// WHY IT EXISTS
// ─────────────────────────────────────────────────────────────────────────────
// The projects page was disliked, with no detail given.
// Rendered on the built preview at 320/360/390/430/768/834/
// 1024/1280/1440/1920 in both themes, signed out, empty, with one project, at
// the free cap of three and as Pro, the page had no horizontal overflow, no
// element painting outside its container and no operable target under 24px.
// The geometry was clean. What was wrong was what the page was made of, and
// three of the four findings are things a test can hold.
//
//   1. IT INVENTED A COMMUNITY. A "Community" tab beside a person's own saved
//      work rendered four hard-coded design systems credited to four people who
//      do not exist — Sunset Brand by Maya R., Fintech Blue by Devon K., Forest
//      Co. by Sam T., Mono Minimal by Alex P. — under the sentence "Explore
//      design systems shared by the community." "Maya R." is the SAME invented
//      designer the 2026-08-11 site audit deleted from the real Community
//      surface. tests/unit/community-seed.test.js was written to stop exactly
//      that coming back and only ever read COMMUNITY_DESIGNS, so a second copy
//      of it went on shipping for a month. The unit guard now reads the SOURCE
//      of every surface that renders a community; this file holds the rendered
//      half.
//
//   2. IT INVENTED A TAXONOMY. Five folder chips — All, Brand, App, Marketing,
//      Personal — from a fixed array with no creation, rename or delete control
//      anywhere in the repository, filed into localStorage and nowhere else. So
//      a project sorted on a laptop was unsorted on the phone, on a page whose
//      own subtitle promises "yours to open anywhere you sign in". #452 had
//      already deleted the false "3 folders · Upgrade for 10" sentence and left
//      the mechanism; the decision since was to drop folders as
//      an entitlement entirely.
//
//   3. THE PROMOS SAT ABOVE THE WORK. This is the one a person actually hits,
//      and it is the same class of defect as #458 one state over. #458 moved
//      the NEXT|TIP band below the EMPTY state and left it above the list for
//      an account that HAS projects. Measured at 390x844, free plan, on the
//      build before this branch:
//
//          1 project    first project card top y=781 — 709px of page between
//                       the h1 and the user's own work, 63px of card above an
//                       844px fold
//          3 projects   first project card top y=882 — THE WHOLE LIST BELOW
//                       THE FOLD, on the page that holds everything the
//                       account has made
//          1440, 3 projects   first card top y=607
//
//      The band is 258px of that at phone widths, because it collapses to one
//      column at <=860px and is therefore widest exactly where vertical space
//      is scarcest. What it spent those 258px on, above a person's own saved
//      work, was a rotating typography tip.
//
//      AFTER: 396 with one project, 497 at the cap (the card now ends at 739,
//      inside the fold), 350 at 1440. The band renders once, below the grid, in
//      every state — the order the empty account already used.
//
// ─────────────────────────────────────────────────────────────────────────────
// WHAT IS ASSERTED, AND WHY IT IS NOT MARKUP
// ─────────────────────────────────────────────────────────────────────────────
// The seven view and filter controls that are now gone were plain <button>s.
// Read off Chrome's OWN accessibility tree through CDP — not off the source —
// every one of them reported selected=undefined, pressed=undefined,
// current=undefined: nothing but a CSS class said which tab or which folder the
// reader was looking at. A markup-shaped assertion ("no .proj-tab in the DOM")
// would pass the day someone rebuilds the same thing with different class
// names. So the absences here are asserted over the rendered accessibility tree
// and the rendered text of <main>, and the presences are asserted as measured
// boxes in viewport coordinates.
//
// THE POSITIVE CONTROL is not optional here and it is not decorative. Almost
// every assertion in this file is an ABSENCE — no invented designer, no folder
// mechanism, no second counter — and an absence passes trivially against a
// probe that reads nothing at all: a page that failed to render, a selector
// that stopped matching, a CDP session that returned an empty tree. `the probe
// can see what it is looking for` plants each shape the other tests deny,
// inside the live page, and fails unless the probe reports it. Without it, a
// broken probe would report this surface perfect.
import { test, expect } from './base.js'
import { signIn, go, watch, expectRendered } from './helpers.js'
import { TOOL_COUNT } from '../../src/config/planFacts.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

// Every width in the lane's matrix. 834 and 430 are in because the iPad mini
// and the Pro Max are, and 320 is in because it is the floor the reflow gate
// uses.
const WIDTHS = [320, 360, 390, 430, 768, 834, 1024, 1280, 1440, 1920]
const PHONE = { width: 390, height: 844 }

// Kept as an ARRAY rather than a comma string, so every probe below is forced
// to scope each item. See the note in axControls.
const FOCUSABLE = ['a[href]', 'button', 'input', 'select', 'textarea', '[tabindex]:not([tabindex="-1"])', 'summary']

// The account states that only exist for a real session. `signIn` writes the
// same localStorage key ProjectContext saves to, under the account's own email,
// so the cap counts these the way it counts real ones.
const STATES = [
  { name: 'empty', opts: { plan: 'free', projects: 0 } },
  { name: 'one project', opts: { plan: 'free', projects: 1 } },
  { name: 'at the free cap', opts: { plan: 'free', projects: 3 } },
  { name: 'Pro', opts: { plan: 'pro', projects: 5 } },
]

/** Geometry of one element in viewport coordinates, or null if it is not there. */
async function boxOf(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)
    if (!el) return null
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return null
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }
  }, selector)
}

/**
 * Chrome's computed role, accessible name and selection state for every
 * focusable inside <main> — through CDP, so it is what an assistive technology
 * would actually be handed rather than what the JSX says.
 */
async function axControls(page, context) {
  const count = await page.evaluate((parts) => {
    // SCOPE EVERY ITEM OF THE LIST. `'main ' + 'a,button,…'` scopes only the
    // FIRST item and leaves the rest global — CSS selector-list precedence —
    // so the primary nav and the footer came back inside what was supposed to
    // be the page's own controls. Found by a mutation that should have failed
    // this file and did not.
    const sel = parts.map((part) => '.ws ' + part).join(',')
    const els = [...document.querySelectorAll(sel)].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    })
    els.forEach((el, i) => el.setAttribute('data-axprobe', String(i)))
    return els.length
  }, FOCUSABLE)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Accessibility.enable')
  await cdp.send('DOM.enable')
  const rows = []
  for (let i = 0; i < count; i++) {
    const { result } = await cdp.send('Runtime.evaluate', { expression: `document.querySelector('[data-axprobe="${i}"]')` })
    const { node } = await cdp.send('DOM.describeNode', { objectId: result.objectId })
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { backendNodeId: node.backendNodeId, fetchRelatives: false })
    const n = nodes[0]
    if (!n) continue
    const props = Object.fromEntries((n.properties || []).map((pr) => [pr.name, pr.value?.value]))
    rows.push({
      role: n.role?.value || '',
      name: n.name?.value || '',
      selected: props.selected,
      pressed: props.pressed,
      current: props.current,
    })
  }
  await cdp.detach()
  return rows
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. THE FABRICATION
// ─────────────────────────────────────────────────────────────────────────────
test.describe('/projects credits no one who does not exist', () => {
  // The exact strings that were rendered to real users. A name is the cheapest
  // possible tell, and these five are the ones this repository has actually
  // shipped: four from the removed tab, one from the 2026-08-11 audit.
  const INVENTED = ['Maya R.', 'Devon K.', 'Sam T.', 'Alex P.']
  const INVENTED_WORK = ['Sunset Brand', 'Fintech Blue', 'Forest Co.', 'Mono Minimal']

  for (const state of STATES) {
    test(`no invented designer or design system is rendered — ${state.name}`, async ({ page }) => {
      watch(page, `a ${state.name} account reading its own projects page`)
      await signIn(page, state.opts)
      await go(page, '/projects')
      await expectRendered(page, '/projects')

      const text = await page.locator('main').innerText()
      for (const name of INVENTED) {
        expect(text, `the page credits "${name}", who does not exist`).not.toContain(name)
      }
      for (const work of INVENTED_WORK) {
        expect(text, `the page shows "${work}", which nobody made`).not.toContain(work)
      }
      // And the sentence that framed them as other people's work.
      expect(text, 'the page claims designs were shared by a community')
        .not.toContain('shared by the community')
    })
  }

  test('there is no second view to hide it in', async ({ page }) => {
    // The fabrication lived behind a tab, so it was invisible to anything that
    // only read the default view. Asserted on the computed role list: whatever
    // a future tab bar is built out of, a control that switches this page to a
    // community is named one of these.
    watch(page, 'somebody looking for the community tab that used to be here')
    await signIn(page, { plan: 'free', projects: 2 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')

    const controls = await axControls(page, page.context())
    const names = controls.map((c) => c.name)
    expect(names, 'a Community view control is back on /projects').not.toContain('Community')
    expect(names, 'and so is the My Projects tab that paired with it').not.toContain('My Projects')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// 2. THE TAXONOMY
// ─────────────────────────────────────────────────────────────────────────────
test.describe('/projects offers no folder it cannot keep', () => {
  for (const plan of ['free', 'pro']) {
    test(`no folder mechanism on ${plan}`, async ({ page }) => {
      watch(page, `a ${plan} account looking for somewhere to file a project`)
      await signIn(page, { plan, projects: 2 })
      await go(page, '/projects')
      await expectRendered(page, '/projects')
      // The latest project's sheet (folded) and two brand rows: two projects, one row each.
            await expect(page.locator('.ws li[data-project]')).toHaveCount(2)

      // The word, anywhere a reader could see it on this surface. It covers the
      // chip row, the per-card select, the modal field and the sentence about
      // an allowance, without naming any of their classes.
      await expect(page.locator('.ws'), 'the surface still says "folder"')
        .not.toContainText(/folder/i)

      // Paying must not bring it back, which is what #452's "a Pro account sees
      // the same folder row, which is the point" was really pinning.
      const controls = await axControls(page, page.context())
      for (const chip of ['All', 'Brand', 'App', 'Marketing', 'Personal']) {
        expect(controls.map((c) => c.name), `${plan}: the "${chip}" filter is back`).not.toContain(chip)
      }
    })
  }

  // THERE IS NO NEW PROJECT FORM TO FILE ANYTHING IN. The dialog this tested
  // (name and starting point, and no folder) and its geometry test went with
  // the current flow: New project goes straight into the Palette
  // Builder on a new, unsaved project, named when it is saved. What remains to
  // hold is that it asks for nothing on the way — no folder, no form.
  test('New project asks for nothing: it opens the Palette Builder on a fresh design', async ({ page }) => {
    watch(page, 'somebody starting their second project')
    await signIn(page, { plan: 'free', projects: 1 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')

    await page.locator('.ws [data-new]').click()
    await expect(page).toHaveURL(/\/create\/palette$/)
    await expect(page.getByRole('dialog'), 'a form stood between New project and the work').toHaveCount(0)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// 3. THE WORK COMES FIRST — the defect a person actually hits
// ─────────────────────────────────────────────────────────────────────────────
test.describe('a person sees their own projects before anything else', () => {
  // THE ORDER IS THE DESIGN'S. The workspace screen (UIL4B App.dc.html)
  // sets the page as: title, plan strip, "Start
  // something", Recent projects, New in Discover, the Pro panel. The tip band
  // this section used to keep below the work is gone with the old page. What
  // still holds — and what this file protects — is that a
  // person's own work comes before anything the product is promoting.
  test('at 1440x900 at the free cap, the first project is inside the fold', async ({ page }) => {
    watch(page, 'a free account at the cap opening its workspace on a laptop')
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page, { plan: 'free', projects: 3 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')

    // The three brand rows are under the tools launcher and the first one starts inside the fold.
    const rows = await page.evaluate(() => {
      const all = [...document.querySelectorAll('.ws li[data-project]')]
      return { count: all.length, tops: all.map((m) => Math.round(m.getBoundingClientRect().top)) }
    })
    expect(rows.count, 'the three projects are not drawn as covers').toBe(3)
    expect(rows.tops[0], `the first project cover starts at y=${rows.tops[0]}, past the fold`).toBeLessThan(900)
    expect(await page.evaluate(() => window.scrollY), 'the page scrolled itself before we measured').toBe(0)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// 4. ONE COUNTER FOR ONE QUANTITY
// ─────────────────────────────────────────────────────────────────────────────
test.describe('/projects states a number once', () => {
  test('the project count is beside the Projects heading, and nowhere else', async ({ page }) => {
    // Before: "3 of 3 projects" at y=203 and "3 projects" at y=567 at 1440.
    // The design's workspace states it once, in the plan strip.
    // Fixed in a47b4a8c0: /projects passes showProjects={false} to TodayLine, so only the Brands meter carries the count.
    watch(page, 'a free account at the cap counting its projects')
    await signIn(page, { plan: 'free', projects: 3 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')

    await expect(page.locator('[data-testid="project-quota-note"]'), 'the Today line no longer counts projects').toHaveCount(0)
    await expect(page.locator('.ws-ph').first(), 'the heading row is the one counter').toContainText('Your 3 projects are saved')
    const text = await page.locator('.ws').innerText()
    expect((text.match(/3 projects/g) || []).length, 'the count is printed exactly once').toBe(1)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// 5. THE WIDTH MATRIX, both themes
// ─────────────────────────────────────────────────────────────────────────────
test.describe('/projects holds every width in both themes', () => {
  for (const theme of ['light', 'dark']) {
    test(`no horizontal overflow and nothing painting outside the viewport — ${theme}`, async ({ page }) => {
      watch(page, `a free account at the cap on every screen we support (${theme})`)
      await page.emulateMedia({ colorScheme: theme })
      await signIn(page, { plan: 'free', projects: 3 })
      await go(page, '/projects')
      await expectRendered(page, '/projects')

      // Fixed in a47b4a8c0: .dc-lower .db-headr is flexible under 767px, so the Continue pill fits at 360.
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 844 })
        // The launcher swaps between its wide and narrow markup on a resize, a frame after the viewport moves, so a
        // measure taken in that frame sees the old markup (seen: svg inside .nm at 627..918 at 768, 2 runs in 66). Poll
        // to a settled layout: a bleed that is still there after 3s fails with what it found.
        const measure = () => page.evaluate(() => {
          const de = document.documentElement
          const bleed = [...document.querySelectorAll('main *')]
            .filter((el) => {
              const r = el.getBoundingClientRect()
              return r.width > 0 && (r.right > de.clientWidth + 1 || r.left < -1)
            })
            .slice(0, 4)
            .map((el) => { const p = el.closest('[class]:not(svg):not(path)'); const r = el.getBoundingClientRect(); return `${el.tagName.toLowerCase()} in .${p ? String(p.className).split(' ')[0] : ''} x=${Math.round(r.left)}..${Math.round(r.right)}` })
          return { overflow: de.scrollWidth - de.clientWidth, bleed, cards: document.querySelectorAll('.ws li[data-project]').length }
        })
        await expect.poll(async () => { const m = await measure(); return `${m.overflow}px sideways; bleed: ${m.bleed.join(", ")}` }, { message: `${theme} @${width}: the layout never settled inside the viewport`, timeout: 3000 }).toBe("0px sideways; bleed: ")
        const report = await measure()
        // A positive control on the sweep itself: a width that rendered no
        // projects would report zero overflow for the wrong reason.
        expect(report.cards, `${theme} @${width}: the page rendered no projects to measure`).toBe(3)
      }
    })
  }

  test('every operable control clears 24px at 320, the narrowest width we ship', async ({ page }) => {
    watch(page, 'a thumb on the narrowest phone')
    await page.setViewportSize({ width: 320, height: 568 })
    await signIn(page, { plan: 'free', projects: 3 })
    await go(page, '/projects')
    await expectRendered(page, '/projects')

    const small = await page.evaluate(() => {
      const sel = 'main button, main select, main input, main [role="button"]'
      return [...document.querySelectorAll(sel)]
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.height > 0 && (r.width < 24 || r.height < 24))
        .map(({ el, r }) => `${(el.innerText || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`)
    })
    expect(small, 'controls below the 24px target floor').toEqual([])
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// 6. THE POSITIVE CONTROL
// ─────────────────────────────────────────────────────────────────────────────
test('the probe can see what it is looking for', async ({ page }) => {
  // Four of the five describes above are built on absences. Each one of those
  // absences passes for free against a probe that reads an empty page, a
  // selector that stopped matching, or a CDP session that returned nothing.
  // This plants each shape they deny, in the live page, and fails unless the
  // probe reports it — so a probe that has gone blind cannot report this
  // surface clean.
  watch(page, 'the probe checking its own eyesight')
  await signIn(page, { plan: 'free', projects: 2 })
  await go(page, '/projects')
  await expectRendered(page, '/projects')

  // (a) main's text is really being read.
  const before = await page.locator('main').innerText()
  expect(before.length, 'the text probe read an empty <main>').toBeGreaterThan(200)
  expect(before, 'the text probe cannot see the page it is on').toContain('Your workspace')

  await page.evaluate(() => {
    // Planted into the PAGE's own container, because that is what the probes
    // above are scoped to. When the scope tightened from <main> to .db this
    // test went red and the four absence tests stayed green — which is the
    // entire reason it is here.
    const main = document.querySelector('.ws')
    const planted = document.createElement('div')
    planted.id = 'axprobe-control'
    planted.innerHTML = `
      <p>Sunset Brand by Maya R. — shared by the community</p>
      <p>Filed under folder</p>
      <button type="button">Community</button>
      <button type="button">Marketing</button>
      <span data-testid="project-quota-note">99 of 99</span>
      <a href="#" style="display:block;width:10px;height:10px">x</a>`
    main.prepend(planted)
  })

  // (b) every absence assertion above, inverted, must now fail to hold.
  const text = await page.locator('main').innerText()
  expect(text, 'the text probe missed a planted designer').toContain('Maya R.')
  expect(text, 'the text probe missed a planted fabrication').toContain('shared by the community')
  expect(text, 'the text probe missed a planted folder').toMatch(/folder/i)
  await expect(page.locator('[data-testid="project-quota-note"]'), 'the counter selector stopped matching').toHaveCount(1)

  // (c) the CDP accessibility probe is really resolving names, and really
  //     reaching elements added after load.
  const controls = await axControls(page, page.context())
  const names = controls.map((c) => c.name)
  expect(names, 'the accessibility probe missed a planted Community control').toContain('Community')
  expect(names, 'the accessibility probe missed a planted folder chip').toContain('Marketing')
  expect(controls.length, 'the accessibility probe returned nothing').toBeGreaterThan(5)

  // (d) the 24px sweep can really see an undersized target.
  const small = await page.evaluate(() => {
    const sel = 'main a[href], main button'
    return [...document.querySelectorAll(sel)]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && (r.width < 24 || r.height < 24)).length
  })
  expect(small, 'the target-size sweep cannot see a 10x10 control').toBeGreaterThan(0)

  // (e) the geometry probe returns a real box, in viewport coordinates.
  const card = await boxOf(page, '.ws li[data-project]')
  expect(card, 'the geometry probe returned nothing for a cover that is on screen').not.toBeNull()
  expect(card.bottom, 'the geometry probe returned a zero-height box').toBeGreaterThan(card.top)
})

// WCAG 2.4.3. The order a keyboard walks the page is the order it is read and painted in. Driven with the real Tab
// key from New brand, not read off the markup: New brand, the brand rows (newest first), the tools launcher and its own
// brand previews, the allowance line's See what Pro adds (at the cap), the folded sheet's summary, then the tools and library
// shelf, then the plan line. There is no docked bar any more, so Continue does not come last. Each stop is checked
// against where it is PAINTED.
test.describe('/projects tabs in the order it is read', () => {
  // Three projects whose Colour is set. Seeded Project 3 is the newest.
  const coloured = Array.from({ length: 3 }, (_, i) => {
    const design = JSON.parse(JSON.stringify(DEFAULT_DESIGN))
    design.palette.colors = ['#0B2A45', '#1F4E79', '#F2A488', '#FDEDE4']
    const at = new Date(Date.now() - (3 - i) * 864e5).toISOString()
    return { id: `seed-${i + 1}`, name: `Seeded Project ${i + 1}`, design, createdAt: at, updatedAt: at }
  })

  for (const width of [1440, 768, 390]) {
    test(`the tools, the count, New project and the covers are met in order, and painted in order, at ${width}px`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height: 900 } })
      const page = await context.newPage()
      watch(page, `a keyboard user tabbing through their workspace at ${width}px`)
      await signIn(page, { plan: 'free', projects: coloured })
      await go(page, '/projects')
      await expectRendered(page, '/projects')
      await expect(page.locator('.ws li[data-project]')).toHaveCount(3)
      // Start on the first tool: focusing the search box on a phone opens the search screen.
      await page.locator('.ws-tools li[data-tool] a').first().focus()

      const readStop = () => page.evaluate(() => {
        const el = document.activeElement
        const r = el.getBoundingClientRect()
        return {
          name: (el.getAttribute('aria-label') || el.innerText || '').trim().replace(/\s+/g, ' '),
          top: Math.round(r.top + window.scrollY),
          bottom: Math.round(r.bottom + window.scrollY),
          inPage: !!el.closest('.ws'),
          inTools: !!el.closest('.ws-tools'),
        }
      })
      const LAST = /^More for Seeded Project 1$/
      const stops = []
      for (let i = 0; i < 80; i++) {
        await page.keyboard.press('Tab')
        const stop = await readStop()
        stops.push(stop)
        if (LAST.test(stop.name)) break
      }
      const names = stops.map((st) => st.name)
      const walk = names.join(' | ')
      expect(names.at(-1), `the Tab walk never reached the last project: ${walk}`).toMatch(LAST)
      expect(stops.every((st) => st.inPage), `the Tab walk left the page: ${walk}`).toBe(true)

      const expected = [/^See what Pro adds$/, /^New project\. Your 3 projects are saved$/,
        ...[3, 2, 1].flatMap((n) => [new RegExp(`^Seeded Project ${n}, edited `), new RegExp(`^More for Seeded Project ${n}$`)])]
      const from = names.findIndex((n) => expected[0].test(n))
      expect(from, `See what Pro adds is not in the walk: ${walk}`).toBeGreaterThanOrEqual(0)
      expected.forEach((re, i) => expect(names[from + i], `stop ${from + i + 1} of ${walk}`).toMatch(re))

      // The tools are met first, and painted above the projects heading row.
      const tools = stops.slice(0, from).filter((st) => st.inTools)
      expect(tools.length, `no tool was met before the projects: ${walk}`).toBeGreaterThan(3)
      const headTop = Math.min(stops[from].top, stops[from + 1].top)
      for (const st of tools) expect(st.bottom, `"${st.name}" is painted below the projects heading`).toBeLessThanOrEqual(headTop + 1)
      const covers = stops.slice(from + 2).filter((_, i) => i % 2 === 0)
      for (const st of covers) expect(st.top, `"${st.name}" is painted above the heading row`).toBeGreaterThan((stops[from].top + stops[from].bottom) / 2)
      for (let i = 1; i < covers.length; i++) {
        expect(covers[i].top, `"${covers[i].name}" is painted above "${covers[i - 1].name}", the stop before it`).toBeGreaterThanOrEqual(covers[i - 1].top - 1)
      }
      await context.close()
    })
  }
})
