// FREE CALLS TO ACTION WORK WITHOUT AN ACCOUNT, AND UPGRADE ONES GO TO /plans.
//
// A signed-out visitor clicks every primary and secondary call to action on the public routes and
// the first screen of three tools, at 1440 with a mouse and at 390 with touch. Each click must
//   - navigate, or visibly act in the page (a toggle, a copy, a menu, a panel), and
//   - never open a login or sign-up dialog, and never land on /login.
// An upgrade CTA must land on /plans. A control whose job is to save, export or sign in is listed
// in EXCEPTIONS with its reason; it is only checked to exist, never clicked, so the list cannot rot.
//
// Each entry in GROUPS is a selector for a family of controls. Every visible, enabled match is
// clicked in turn on a fresh load (a long family, such as the tool rows, is sampled evenly up to
// MAX_PER_FAMILY). A family that matches nothing at a viewport it is declared for fails, so a
// renamed class cannot turn a family into a pass that clicked nothing.
//
// MUTATIONS (each turns a test red):
//   a free CTA calls the login prompt on click          -> that family's test, at both widths
//   an upgrade CTA goes anywhere but /plans             -> the "upgrade" families
//   a CTA's handler is removed (a dead button)          -> that family's test ("did nothing")
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'

const MAX_PER_FAMILY = 6
// Animation frames to let pass after a click before judging what opened.
const SETTLE_FRAMES = 45

// The names the login and sign-up dialogs carry.
const LOGIN_DIALOG = /log in|sign in|create (your|an?) (free )?account|sign up/i

// kind: 'free' acts or navigates with no sign-in; 'upgrade' must land on /plans.
// at: which widths the family exists at ('both' when omitted).
// size: 'phone' is the sales page under 768px, 'wide' the one from 768.
const GROUPS = [
  {
    route: '/',
    ready: homeSectionsLoaded,
    families: [
      { id: 'hero: Open the toolkit', sel: 'section#top a.hh-go', kind: 'free', size: 'wide' },
      { id: 'hero: View plans', sel: 'section#top a.hh-ghost', kind: 'upgrade', size: 'wide' },
      { id: 'tool sections: Open in <tool>', sel: 'a.ht-go', kind: 'free', size: 'wide' },
      { id: 'tool sections: Build a font pair', sel: 'a.ht-fn-fp', kind: 'free', size: 'wide', at: 'desktop' },
      { id: 'tool sections: buttons (Randomise, Side by side, ...)', sel: 'button.ht-btn', kind: 'free', size: 'wide' },
      { id: 'tool index: See all tools', sel: '#try-index a.hti-all', kind: 'free', size: 'wide' },
      { id: 'export strip: Copy file', sel: 'button.hx-pill', kind: 'free', size: 'wide', at: 'desktop' },
      { id: 'community: Share your work', sel: 'a.hp-pill', kind: 'free', size: 'wide', at: 'desktop' },
      // The phone sales page, under 768px.
      { id: 'phone hero: Open the toolkit', sel: 'section#top a.mh-go', kind: 'free', size: 'phone' },
      { id: 'phone colour rows: keep', sel: 'button.mh-band', kind: 'free', size: 'phone' },
      { id: 'phone colour rows: Randomise', sel: 'button.mh-mix', kind: 'free', size: 'phone' },
      { id: 'phone tools: each tool and the full list', sel: '#try a.mh-tool, #try .mh-all a', kind: 'free', size: 'phone' },
      { id: 'phone plans: Start Pro', sel: '#plans a.mh-pill', kind: 'upgrade', size: 'phone' },
      { id: 'closing sections: Open the toolkit', sel: 'a.hsc-cta, a.hm-close-cta, a.hpl-ghost', kind: 'free' },
    ],
  },
  {
    route: '/tools',
    families: [
      { id: 'category chips', sel: 'button.tm-chip', kind: 'free' },
      { id: 'tool rows', sel: 'a.tm-row', kind: 'free' },
    ],
  },
  {
    route: '/discover',
    families: [
      { id: 'copy buttons', sel: 'button.srf-td-copy', kind: 'free' },
      { id: 'Open in <tool>', sel: 'a.srf-td-l', kind: 'free' },
      { id: 'library doors', sel: 'a.surface-card--link', kind: 'free' },
    ],
  },
  {
    route: '/learn',
    families: [
      { id: 'article titles', sel: 'a.lidx-title', kind: 'free' },
      { id: 'Open in <tool>', sel: 'a.srf-td-l', kind: 'free' },
      { id: 'contents toggles', sel: 'button.lidx-cx', kind: 'free', at: 'touch' },
    ],
  },
  {
    route: '/plans',
    families: [
      { id: 'billing period', sel: 'button.pl-seg', kind: 'free' },
      { id: 'questions', sel: 'button.pl-q', kind: 'free' },
      { id: 'closing: Open the toolkit', sel: 'a.hpl-ghost, a.hm-close-ghost', kind: 'free' },
      { id: 'ask support', sel: 'a.pa-help', kind: 'free' },
    ],
  },
  {
    route: '/create/palette',
    families: [
      { id: 'tool bar', sel: 'main .tl-btn, main .plb-tool--more, main .cpk-trigger', kind: 'free' },
    ],
  },
  {
    route: '/create/contrast',
    families: [
      { id: 'tool bar and options', sel: 'main .tl-btn, main .tl-pill', kind: 'free' },
    ],
  },
  {
    route: '/create/type-scale',
    families: [
      { id: 'tool bar and options', sel: 'main .tl-btn, main .tl-pill, main .tsc-width-btn', kind: 'free' },
    ],
  },
]

// Controls whose job is to save, export or sign in. They are matched by a selector plus the accessible
// name, so one entry never covers a free control that merely shares a class.
const EXCEPTIONS = [
  // A trial is a Pro account from its first day, so the trial CTA opens the Pro sign-up layer
  // (HomePlans' onGo) rather than the plans page.
  { route: '/', ready: homeSectionsLoaded, sel: 'a.hpl-go, a.mh-pill', name: /trial/i, reason: 'starting a trial creates a Pro account' },
  { route: '/create/palette', sel: 'button.plb-save', name: /^Save or share$/, reason: 'saving a project and sharing it need an account' },
  { route: '/create/type-scale', sel: 'button.tsc-save', name: /^Save to a project$/, reason: 'saving to a project needs an account' },
]

const isException = (route, meta) => EXCEPTIONS.some((e) => e.route === route && meta.cls.split(/\s+/).includes(e.sel.split('.').pop()) && e.name.test(meta.name))

// Each comma-separated part of a selector, narrowed to controls that can be pressed and are not already the chosen option (pressing a chosen option changes nothing by design).
const enabled = (sel) => sel.split(',').map((p) => `${p.trim()}:not([disabled]):not([aria-disabled=true]):not(.is-on):not(.pl-on):not([aria-pressed=true]):not([aria-checked=true])`).join(', ')

const here =(page) => { const u = new URL(page.url()); return u.pathname.replace(/\/$/, '') || '/' }

// What a click on `el` changed, within the section it sits in or in a newly added overlay. Scoped to the
// section so a rotating hero line or a smooth-scroll class elsewhere cannot make a dead button look alive.
async function clickAndWatch(page, el, touch) {
  await el.evaluate((node) => {
    const scope = node.closest('section, main, [role=dialog]') || document.body
    const OVERLAY = '[role=dialog], [role=menu], [role=listbox], [role=status], [role=tooltip], [popover], .toast'
    window.__cta = { changes: 0 }
    window.__ctaObserver?.disconnect()
    window.__ctaObserver = new MutationObserver((records) => {
      for (const r of records) {
        const added = [...r.addedNodes].some((n) => n.nodeType === 1 && (n.matches?.(OVERLAY) || n.querySelector?.(OVERLAY)))
        if (added || scope.contains(r.target)) window.__cta.changes += 1
      }
    })
    window.__ctaObserver.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
  })
  const before = page.url()
  if (touch) await el.tap(); else await el.click()
  // Navigation commits after the click returns; a state change is already in by then or follows a frame later.
  await expect.poll(async () => page.url() !== before || await page.evaluate(() => window.__cta?.changes ?? 1), {
    timeout: 3000,
    message: 'the click should navigate or change the page',
  }).toBeTruthy().catch(() => {})
  // A login prompt opens a little after the click (a lazy chunk, a transition), and "no dialog" is true of
  // any instant before it. Hold the page for a run of animation frames, which a loaded runner paints
  // proportionally more slowly, so the absence the caller then asserts is of a settled page.
  await page.evaluate((limit) => new Promise((resolve) => {
    let frames = 0
    const tick = () => (++frames >= limit ? resolve() : requestAnimationFrame(tick))
    tick()
  }), SETTLE_FRAMES).catch(() => {})
  const changes = await page.evaluate(() => window.__cta?.changes ?? 1).catch(() => 1) // a navigation resets the page: that is itself a result
  return { navigated: page.url() !== before, changes }
}

for (const [label, viewport, touch] of [
  ['1440 mouse', { width: 1440, height: 900 }, false],
  ['390 touch', { width: 390, height: 844 }, true],
]) {
  test.describe(`signed-out CTAs at ${label}`, () => {
    // Copy buttons write to the clipboard, which a real press is allowed to do.
    test.use({ viewport, hasTouch: touch, permissions: ['clipboard-read', 'clipboard-write'] })

    test.afterEach(async ({ page }, info) => {
      // A viewport picture only where the page is a phone, so a failure shows what was under the thumb.
      if (touch && info.status !== info.expectedStatus) {
        await info.attach('viewport', { body: await page.screenshot(), contentType: 'image/png' })
      }
    })

    for (const group of GROUPS) {
      for (const fam of group.families) {
        const sized = !fam.size || (fam.size === 'phone') === (viewport.width < 768)
        const live = sized && (!fam.at || fam.at === 'both' || (fam.at === 'touch') === touch)
        if (!live) continue
        test(`${group.route}: ${fam.id}`, async ({ page }) => {
          test.setTimeout(120000)
          watch(page, 'a signed-out visitor trying the free buttons')
          // Kept colour rows are remembered for the tab; each press starts from a fresh visit.
          await page.addInitScript(() => sessionStorage.removeItem('vs-home-phone'))
          const open = async () => {
            await go(page, group.route)
            await group.ready?.(page)
            return page.locator(enabled(fam.sel)).locator('visible=true')
          }

          const all = await open()
          const total = await all.count()
          expect(total, `${fam.sel} matched no enabled control at ${label}: a renamed class would hide every click`).toBeGreaterThan(0)
          const picks = total <= MAX_PER_FAMILY
            ? [...Array(total).keys()]
            : [...new Set(Array.from({ length: MAX_PER_FAMILY }, (_, i) => Math.round((i * (total - 1)) / (MAX_PER_FAMILY - 1))))]

          let clicked = 0
          for (const i of picks) {
            const list = await open()
            const el = list.nth(i)
            const meta = await el.evaluate((n) => ({
              cls: String(n.className),
              name: (n.getAttribute('aria-label') || n.textContent || '').trim().replace(/\s+/g, ' '),
            }))
            if (isException(group.route, meta)) continue
            await el.scrollIntoViewIfNeeded()
            const result = await clickAndWatch(page, el, touch)
            const who = `"${meta.name.slice(0, 40)}" (${fam.sel} #${i})`

            await expect(page.getByRole('dialog', { name: LOGIN_DIALOG }), `${who} opened a login dialog`).toHaveCount(0)
            expect(here(page), `${who} sent a signed-out visitor to the login page`).not.toBe('/login')
            if (fam.kind === 'upgrade') {
              await expect.poll(() => here(page), { message: `${who} is an upgrade CTA and must go to /plans` }).toBe('/plans')
            } else {
              expect(result.navigated || result.changes > 0, `${who} did nothing: no navigation and no change in the page`).toBe(true)
            }
            clicked += 1
          }
          expect(clicked, 'every match was an exception: nothing was clicked').toBeGreaterThan(0)
        })
      }
    }

    test('the listed exceptions still exist', async ({ page }) => {
      for (const ex of EXCEPTIONS) {
        await go(page, ex.route)
        await ex.ready?.(page)
        const hits = page.locator(ex.sel).locator('visible=true').filter({ hasText: ex.name })
        // Narrow widths may fold a control into a menu; it must be on the page at 1440, where the bar is whole.
        if (!touch) await expect(hits, `${ex.route}: ${ex.sel} (${ex.reason}) is gone`).not.toHaveCount(0)
      }
    })
  })
}

// Kept out of the families so a single failure names the control it is about.
test.describe('an upgrade CTA from the hero lands on /plans', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test('View plans', async ({ page }) => {
    await go(page, '/')
    await page.locator('section#top a.hh-ghost').click()
    await expect(page).toHaveURL(/\/plans\/?$/)
    expect(here(page)).toBe('/plans')
  })
})
