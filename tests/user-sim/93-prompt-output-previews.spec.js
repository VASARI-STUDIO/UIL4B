// The prompt library shows the OUTPUT, and opening a prompt runs it.
//
// ─────────────────────────────────────────────────────────────────────────────
// THE ONE ASSERTION HERE THAT IS NOT ABOUT DESIGN
// ─────────────────────────────────────────────────────────────────────────────
// `sandbox="allow-scripts"` WITHOUT `allow-same-origin` is the whole security
// model of this feature, and the two flags together are a documented sandbox
// escape: a frame granted both can reach into the parent's origin — our
// cookies, our localStorage, the Firebase session — because it is no longer in
// an opaque origin. The pages are ours today; the shape of the feature invites
// community-submitted ones tomorrow, and by then this test is the thing
// standing between a submitted page and a signed-in user's account.
//
// It is asserted on the RENDERED attribute rather than in the source, because
// what matters is what the browser was handed.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { COMMUNITY_PROMPTS } from '../../api/_lib/library/communityPrompts.js'
import { PROMPT_PREVIEW_IDS } from '../../src/data/promptPreviewAssets.js'

// parked: only an admin can open /discover/prompts, so every page here signs in as the admin.
// The admin plan is Pro, so this file says nothing about Free or signed-out gating.

const withPreview = COMMUNITY_PROMPTS.filter((p) => PROMPT_PREVIEW_IDS.includes(p.id))

async function openLibrary(browser, width = 1280) {
  const context = await browser.newContext({ viewport: { width, height: 1000 } })
  const page = await context.newPage()
  await signIn(page, { admin: true })
  watch(page, 'a visitor browsing the prompt library for something to copy')
  await go(page, '/discover/prompts')
  await expect(page.locator('.pl-card').first()).toBeVisible()
  return { context, page }
}

test.describe('the prompt library shows its outputs', () => {
  test('a prompt whose output exists shows the output, not its own text', async ({ browser }) => {
    const { context, page } = await openLibrary(browser)

    const shots = page.locator('[data-preview-kind="output"]')
    await expect(shots.first()).toBeVisible()
    const n = await shots.count()
    expect(n, 'no card is showing a built output').toBeGreaterThan(0)

    // Every poster must actually load. A broken <img> here is a grey box where
    // the product's shop window should be, and it would not fail any other test.
    // Only the posters are judged: each is mounted with its card and stays, while
    // the animated overlay is mounted and dropped as cards scroll in and out (a
    // failed one is dropped by design and the poster shows through).
    //
    // A poster is first rendered with no src while its address resolves (a Pro
    // preview waits on the account), and an <img> with no src reports
    // complete=true, so "complete" alone passes before anything has loaded.
    // Wait until every poster has an address and has finished, then read the
    // result; a poster that finished with no pixels is the failure.
    const posters = '[data-preview-kind="output"] img.pl-card-poster'
    await page.waitForFunction(
      (sel) => [...document.querySelectorAll(sel)].every((img) => img.getAttribute('src') && img.complete),
      posters,
      { timeout: 15_000 },
    )
    const broken = await page.evaluate((sel) => {
      const out = []
      for (const img of document.querySelectorAll(sel)) {
        if (img.naturalWidth === 0) out.push(img.getAttribute('src'))
      }
      return out
    }, posters)
    expect(broken, 'a poster failed to load').toEqual([])
    await context.close()
  })

  test('the modal opens on the running demo, and the prompt text is one tap away', async ({ browser }) => {
    const { context, page } = await openLibrary(browser)
    const first = withPreview[0]

    await page.locator('.pl-card', { hasText: first.title }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // The output is the first thing seen; the prompt is the other tab.
    await expect(dialog.getByRole('tab', { name: /see it running/i })).toHaveAttribute('aria-selected', 'true')
    const frame = dialog.locator('.pl-modal-frame')
    await expect(frame).toBeVisible()
    await expect(dialog.locator('.pl-modal-prompt'), 'the two views share one panel').toHaveCount(0)

    await dialog.getByRole('tab', { name: /the prompt/i }).click()
    await expect(dialog.locator('.pl-modal-prompt pre')).toBeVisible()
    await expect(dialog.locator('.pl-modal-frame'), 'the frame is unmounted when its view closes').toHaveCount(0)

    // …and back, so neither view is a dead end.
    await dialog.getByRole('tab', { name: /see it running/i }).click()
    await expect(dialog.locator('.pl-modal-frame')).toBeVisible()
    await context.close()
  })

  test('the live frame is sandboxed WITHOUT same-origin', async ({ browser }) => {
    const { context, page } = await openLibrary(browser)
    const first = withPreview[0]

    await page.locator('.pl-card', { hasText: first.title }).first().click()
    const dialog = page.getByRole('dialog')
    const frame = dialog.locator('.pl-modal-frame')
    await expect(frame).toBeVisible()

    const sandbox = await frame.getAttribute('sandbox')
    expect(sandbox, 'the preview iframe has no sandbox attribute at all').not.toBeNull()

    const flags = sandbox.split(/\s+/).filter(Boolean)
    expect(flags, 'scripts are needed, or every animated preview is a dead rectangle')
      .toContain('allow-scripts')
    expect(flags,
      'allow-same-origin WITH allow-scripts lets the framed page reach our origin — ' +
      'cookies, localStorage, the signed-in Firebase session. Never both.')
      .not.toContain('allow-same-origin')
    for (const never of ['allow-top-navigation', 'allow-top-navigation-by-user-activation',
      'allow-popups', 'allow-modals', 'allow-downloads', 'allow-forms']) {
      expect(flags, `a preview must not be granted ${never}`).not.toContain(never)
    }

    // The page arrives as srcdoc, fetched from our own previews folder: no
    // src a payload could steer, and relative assets resolve against ours.
    expect(await frame.getAttribute('src')).toBeNull()
    const doc = await frame.getAttribute('srcdoc')
    const origin = new URL(page.url()).origin
    expect(doc).toContain(`<base href="${origin}/previews/prompts/">`)
    await context.close()
  })

  test('the output really runs inside the frame', async ({ browser }) => {
    // The point of the live view. A frame that loaded a blank document would
    // pass every assertion above.
    const { context, page } = await openLibrary(browser)
    const first = withPreview[0]

    await page.locator('.pl-card', { hasText: first.title }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.locator('.pl-modal-frame')).toBeVisible()

    const inner = page.frameLocator('.pl-modal-frame')
    await expect(inner.locator('body'), 'the framed document never rendered').toBeVisible()
    const text = await inner.locator('body').innerText()
    expect(text.trim().length, 'the framed page is empty').toBeGreaterThan(40)
    await context.close()
  })

  test('the manifest matches the prompts and nothing is quietly missing', async ({ browser }) => {
    // Guards the generated file against the library. A prompt id listed with no
    // page, or a page referenced by no prompt, is a broken card either way.
    const ids = new Set(COMMUNITY_PROMPTS.map((p) => p.id))
    for (const id of PROMPT_PREVIEW_IDS) {
      expect(ids.has(id), `${id} has a preview but is not a community prompt`).toBe(true)
    }
    expect(PROMPT_PREVIEW_IDS.length).toBeGreaterThan(0)

    // And both files are actually served.
    const { context, page } = await openLibrary(browser)
    for (const id of PROMPT_PREVIEW_IDS) {
      const html = await page.request.get(`/previews/prompts/${id}.html`)
      expect(html.status(), `/previews/prompts/${id}.html is not served`).toBe(200)
      const poster = await page.request.get(`/previews/prompts/poster/${id}.webp`)
      expect(poster.status(), `poster for ${id} is not served`).toBe(200)
    }
    await context.close()
  })
})
