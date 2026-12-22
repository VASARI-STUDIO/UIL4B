// EVERY PREVIEW STAGE PAINTS A SCENE WITH A REAL HEIGHT (768 and up).
//
// Tint's preview was blank on the live site from 768px: the stage was 309px and the scaled viewport 309px,
// but the page inside them (the scene's own root) was 0px. So this measures THE SCENE'S ROOT, the element
// child of `.tp-viewport`, never only the stage or the viewport wrapper.
//
// For each tool's preview, at 768, 900, 1024, 1280 and 1440 (800 high), every scene the preview's own tablist
// offers is opened in turn (a new scene is covered without editing anything here) and must show:
//   - a stage at least MIN_STAGE tall;
//   - a scene root whose part inside the stage is at least MIN_SHARE of the stage's height (and MIN_STAGE_PX);
//   - at least MIN_CHARS characters of its own text inside the stage, after every clipping ancestor.
// A new tool that renders <PreviewStage> fails the first test until it has an opener in PREVIEWS.
//
// FLOORS, from the fixed build at 800 high (all widths, all scenes): shortest stage 275px, shortest scene root
// 200px, smallest share 0.34 (the Gradient Hero, a wide banner centred in a tall stage at 1024; 0.42 in the
// gradient gallery), fewest characters 50 (the social cards). So: stage 250, root 150 and 0.3 of the stage
// (a centred sheet passes, a strip or an empty box does not), 20 characters.
//
// BREAK: build with origin/main's src/styles/pages/tint.css (the Tint cases fail at all five widths).
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'

const WIDTHS = [768, 900, 1024, 1280, 1440]
const HEIGHT = 800
const MIN_STAGE = 250
const MIN_SHARE = 0.3
const MIN_STAGE_PX = 150
const MIN_CHARS = 20

const visible = (page, sel) => page.locator(`${sel}:visible`).first()

// The preview button on the row, or "Preview" in the More menu when the row has no room.
async function pressPreview(page, cls) {
  const direct = visible(page, cls)
  const more = visible(page, '.tl-more-btn')
  await expect(direct.or(more).first(), 'the page offers Preview or More').toBeVisible()
  if (await direct.count()) return direct.click()
  await more.click()
  await page.locator('[data-tl-menu-item="preview"]:visible').click()
}

async function dialogPreview(page, url, cls) {
  await go(page, url)
  await pressPreview(page, cls)
  return page.getByRole('dialog').filter({ has: page.locator('.ps') })
}

async function galleryPreview(page, url, noun) {
  await go(page, url)
  await page.locator('button[aria-label^="Preview "]:not([data-gate-fade] *)').first().click()
  return page.getByRole('dialog', { name: new RegExp(`, ${noun} preview$`) })
}

async function inlinePreview(page, url, host) {
  await go(page, url)
  return page.locator(host)
}

// `file` is the source file that renders <PreviewStage>. `many`: the preview has more than one scene, so a
// missing tablist is a failure rather than a one-scene preview.
const PREVIEWS = [
  { name: 'Palette', file: 'components/palette/PalettePreviewDialog.jsx', many: true, open: (p) => dialogPreview(p, '/create/palette', '.plb-preview-btn') },
  {
    name: 'Tint', file: 'pages/TintTool.jsx', many: false,
    open: async (page) => {
      await go(page, '/create/tint')
      await page.getByRole('button', { name: 'Preview', exact: true }).first().click()
      return page.locator('.tt')
    },
  },
  { name: 'Contrast inline', file: 'pages/ContrastChecker.jsx', many: true, open: (p) => inlinePreview(p, '/create/contrast', '.cc-frame') },
  { name: 'Contrast dialog', file: 'components/tool-previews/contrast/ContrastPreviewDialog.jsx', many: true, open: (p) => dialogPreview(p, '/create/contrast', '.cc-preview-btn') },
  {
    name: 'Type Scale dialog', file: 'components/tool-previews/type-scale/TypeScalePreviewDialog.jsx', many: true,
    open: async (page) => { await go(page, '/create/type-scale'); return openTypeScalePreview(page) },
  },
  { name: 'Font Pair', file: 'components/tool-previews/font-pair/FontPairPreview.jsx', many: true, open: (p) => inlinePreview(p, '/create/font-pair', '.fpr-stage') },
  { name: 'Semantic Colour', file: 'pages/ColorStudio.jsx', many: true, open: (p) => inlinePreview(p, '/create/semantic-color', '#main') },
  { name: 'Gradient', file: 'components/tool-previews/gradient/GradientPreviewDialog.jsx', many: true, open: (p) => dialogPreview(p, '/create/gradient', '.grd-preview-btn') },
  {
    name: 'Font Gallery in use', file: 'components/font-gallery/FontInUsePreview.jsx', many: true,
    open: async (page) => {
      await go(page, '/create/font-gallery')
      await page.getByLabel('Search font families').fill('Lora')
      await page.locator('.fg-card-open').first().click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('heading', { level: 3, name: 'In use', exact: true }).scrollIntoViewIfNeeded()
      return dialog.locator('.fg-use')
    },
  },
  { name: 'Palette gallery', file: 'components/library/GalleryPreviewDialog.jsx', many: true, open: (p) => galleryPreview(p, '/discover/palettes', 'palette') },
  { name: 'Gradient gallery', file: 'components/library/GalleryPreviewDialog.jsx', many: true, open: (p) => galleryPreview(p, '/discover/gradients', 'gradient') },
]

// TypeScalePreview.jsx renders a PreviewStage but nothing imports it, so no visitor can open it.
const UNREACHABLE = ['components/tool-previews/type-scale/TypeScalePreview.jsx']

test('every file that renders a PreviewStage has a preview opened here', () => {
  const src = path.join(process.cwd(), 'src')
  const files = fs.readdirSync(src, { recursive: true }).map((f) => String(f).replaceAll('\\', '/')).filter((f) => f.endsWith('.jsx'))
  const read = (f) => fs.readFileSync(path.join(src, f), 'utf8')
  const hosts = files.filter((f) => /<PreviewStage\b/.test(read(f))).sort()
  expect(hosts).toEqual([...new Set([...PREVIEWS.map((p) => p.file), ...UNREACHABLE])].sort())
  for (const f of UNREACHABLE) {
    const name = path.basename(f, '.jsx')
    expect(files.filter((o) => o !== f && new RegExp(`/${name}(\\.jsx)?['"]`).test(read(o))), `${name} is now imported: give it an opener`).toEqual([])
  }
})

// One row per visible scene viewport: its stage, the scene root inside it and the text a person can see.
const measure = (root) => root.evaluate((host) => [...host.querySelectorAll('.tp-viewport')]
  .filter((vp) => !vp.hidden && vp.closest('.tp-stage').getClientRects().length)
  .map((vp) => {
    const stage = vp.closest('.tp-stage')
    const s = stage.getBoundingClientRect()
    const clip = (rect, from) => {
      let { top, bottom, left, right } = rect
      for (let el = from; el; el = el === stage ? null : el.parentElement) {
        const cs = getComputedStyle(el)
        if (el !== stage && cs.overflowX === 'visible' && cs.overflowY === 'visible' && !/paint|strict|content/.test(cs.contain)) continue
        const r = el.getBoundingClientRect()
        top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom)
        left = Math.max(left, r.left); right = Math.min(right, r.right)
      }
      return { w: Math.max(0, right - left), h: Math.max(0, bottom - top) }
    }
    const roots = [...vp.children].filter((c) => c.getClientRects().length)
    let rootH = 0
    let chars = 0
    for (const r of roots) {
      rootH = Math.max(rootH, clip(r.getBoundingClientRect(), vp).h)
      const walk = document.createTreeWalker(r, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = n.textContent.trim()
        const el = n.parentElement
        if (!text || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        const range = document.createRange()
        range.selectNodeContents(n)
        const box = range.getBoundingClientRect()
        const seen = clip(box, el)
        if (seen.w >= 2 && seen.h >= 2) chars += text.length
      }
    }
    return { stage: Math.round(s.height), root: Math.round(rootH), share: Math.round((rootH / s.height) * 100) / 100, chars }
  }))

const faults = (rows) => (rows.length === 0 ? ['no scene viewport on screen'] : rows.flatMap((r) => [
  r.stage < MIN_STAGE && `stage ${r.stage}px`,
  (r.root < MIN_STAGE_PX || r.share < MIN_SHARE) && `scene ${r.root}px of a ${r.stage}px stage`,
  r.chars < MIN_CHARS && `${r.chars} characters of text on the stage`,
].filter(Boolean)))

for (const preview of PREVIEWS) {
  test.describe(`${preview.name} preview`, () => {
    for (const width of WIDTHS) {
      test(`${width}px: every scene has a height and shows its text`, async ({ page }) => {
        watch(page, `a visitor previewing ${preview.name} at ${width}px`)
        await page.setViewportSize({ width, height: HEIGHT })
        const root = await preview.open(page)
        await expect(root.locator('.tp-stage').first(), `${preview.name}: the preview opened`).toBeAttached()
        await root.locator('.tp-stage').first().scrollIntoViewIfNeeded()
        const tabs = root.getByRole('tablist', { name: 'Previews' }).first().getByRole('tab')
        if (preview.many) await expect.poll(() => tabs.count(), 'the preview lists its scenes').toBeGreaterThan(1)
        const count = await tabs.count()
        for (let i = 0; i < Math.max(count, 1); i += 1) {
          let scene = 'only scene'
          if (count) {
            await tabs.nth(i).click()
            await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
            scene = (await tabs.nth(i).innerText()).split('\n')[0]
          }
          let rows = []
          await expect.soft.poll(async () => { rows = await measure(root); return faults(rows) }, { message: `${scene} at ${width}px`, timeout: 4000 }).toEqual([])
          if (process.env.STAGE_LOG) console.log('STAGE', preview.name, width, scene, JSON.stringify(rows))
        }
      })
    }
  })
}

// On phones the scene ended 117px short of its 640px frame, so scrolling ran on into blank white.
test('Tint preview at 390x664: scrolled to the end, the scene reaches the bottom of its viewport', async ({ page }) => {
  watch(page, 'a visitor previewing Tint on a phone')
  await page.setViewportSize({ width: 390, height: 664 })
  const root = await PREVIEWS.find((p) => p.name === 'Tint').open(page)
  const viewport = root.locator('.tp-viewport:visible').first()
  await expect(viewport).toBeVisible()
  await expect.poll(() => viewport.evaluate((vp) => {
    const scene = [...vp.children].find((c) => c.getClientRects().length)
    if (!scene) return Infinity
    for (let el = vp; el; el = el.parentElement) el.scrollTop = el.scrollHeight
    return Math.abs(vp.getBoundingClientRect().bottom - scene.getBoundingClientRect().bottom)
  }), { message: 'gap between the bottom of the scene and of its viewport, px' }).toBeLessThanOrEqual(2)
})

// Tint's preview page as a person meets it: whole on arrival on a phone, nothing blank at its end,
// and readable on a tablet.
const openTint = async (page, width, height) => {
  await page.setViewportSize({ width, height })
  await PREVIEWS.find((p) => p.name === 'Tint').open(page)
  await expect(page.locator('.tt .tt-pv-page')).toBeVisible()
}
// Each part's top and bottom edge, measured from the bottom of the preview's scroller (negative is in view).
const belowFold = (page) => page.locator('.tt .tp-stage').evaluate((stage) => {
  const fold = stage.getBoundingClientRect().bottom
  return Object.fromEntries(['h', 'p', 'card'].map((key) => {
    const r = stage.querySelector(`.tt-pv-${key}`).getBoundingClientRect()
    return [key, { top: Math.round(r.top - fold), bottom: Math.round(r.bottom - fold) }]
  }))
})

for (const [width, height] of [[390, 664], [360, 640]]) {
  test(`Tint preview at ${width}x${height}: the heading, paragraph and card are in view on arrival`, async ({ page }) => {
    watch(page, 'a visitor previewing Tint on a phone')
    await openTint(page, width, height)
    for (const key of ['h', 'p', 'card']) {
      await expect.poll(async () => (await belowFold(page))[key].bottom, { message: `${key}: px below the fold` }).toBeLessThanOrEqual(1)
    }
  })
}

for (const [width, height] of [[390, 600], [375, 629]]) {
  test(`Tint preview at ${width}x${height}: the heading and the card's top are in view on arrival`, async ({ page }) => {
    watch(page, 'a visitor previewing Tint on a short phone')
    await openTint(page, width, height)
    await expect.poll(async () => (await belowFold(page)).h.bottom, { message: 'heading: px below the fold' }).toBeLessThanOrEqual(0)
    await expect.poll(async () => (await belowFold(page)).card.top, { message: 'card top: px below the fold' }).toBeLessThanOrEqual(-8)
  })
}

test('Tint preview at 390x664: scrolled to the end, no blank strip between the footer and the row under it', async ({ page }) => {
  watch(page, 'a visitor previewing Tint on a phone')
  await openTint(page, 390, 664)
  await expect.poll(() => page.locator('.tt .tp-stage').evaluate((stage) => {
    stage.scrollTop = stage.scrollHeight
    const foot = stage.querySelector('.tt-pv-foot').getBoundingClientRect()
    return Math.round(document.querySelector('.tt .ps-info').getBoundingClientRect().top - foot.bottom)
  }), { message: 'px between the footer and the status line' }).toBeLessThanOrEqual(2)
  await expect(page.getByRole('button', { name: 'Scroll the preview down' }), 'More below goes at the end').toHaveCount(0)
})

for (const [width, height] of [[768, 1024], [900, 900], [1024, 768]]) {
  test(`Tint preview at ${width}x${height}: no text under 11px, and the footer ends at the frame's edge`, async ({ page }) => {
    watch(page, `a visitor previewing Tint at ${width}px`)
    await openTint(page, width, height)
    const read = () => page.locator('.tt .tp-viewport').evaluate((vp) => {
      const scale = Number(vp.dataset.fitScale)
      const sizes = [...vp.querySelectorAll('.tt-pv-page *')]
        .filter((el) => el.checkVisibility() && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
        .map((el) => parseFloat(getComputedStyle(el).fontSize) * scale)
      const foot = vp.querySelector('.tt-pv-foot').getBoundingClientRect()
      return { min: Math.min(...sizes), off: Math.abs(vp.closest('.tp-stage').getBoundingClientRect().bottom - foot.bottom) }
    })
    await expect.poll(async () => (await read()).min, { message: 'smallest rendered text, px' }).toBeGreaterThanOrEqual(11)
    await expect.poll(async () => (await read()).off, { message: "footer's distance from the frame's edge, px" }).toBeLessThanOrEqual(2)
  })
}

// The end of the scroll used to show a screenful of bare page colour above the footer.
for (const [width, height] of [[390, 664], [390, 600], [360, 640], [375, 629], [430, 839]]) {
  test(`Tint preview at ${width}x${height}: scrolled to the end, the footer follows the content`, async ({ page }) => {
    watch(page, 'a visitor previewing Tint on a phone')
    await openTint(page, width, height)
    await expect.poll(() => page.locator('.tt .tp-stage').evaluate((stage) => {
      stage.scrollTop = stage.scrollHeight
      const foot = stage.querySelector('.tt-pv-foot').getBoundingClientRect()
      // A page that fits its frame may leave room above the footer: the footer stays at the frame's edge.
      if (stage.scrollHeight - stage.clientHeight <= 1) return 0
      const parts = [...stage.querySelectorAll('.tt-pv-intro, .tt-pv-card, .tt-pv-more')].filter((el) => el.getClientRects().length)
      return Math.round(foot.top - Math.max(...parts.map((el) => el.getBoundingClientRect().bottom)))
    }), { message: 'px between the last content and the footer' }).toBeLessThanOrEqual(32)
  })
}
