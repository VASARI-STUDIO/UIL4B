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
// THE PHONE DOCK: every scene the picker's sheet lists is picked in turn and its name must read in full on the
// button: Font Pair at 360 to 440 with the site and the preview theme matching and opposite, Semantic Colour
// at 360, 390 and 430. Font Pair may show a scene's first words, and leaves ", Dark" or ", Light" to the
// button's accessible name. 320 is left out on purpose: Font Pair's label is still clipped there, a known
// design question.
//
// BOTH THEMES (Semantic Colour, Pro), at 390 and 1440: turning it on keeps the light preview's place, or the
// new end if that is shorter. Turning it off must not return to the top; the place may still shift, because
// the scroll is clamped while the panes resize (main does the same), so no exact figure is asked for.
//
// SCROLL, at 390 and 1440 in each tool: another scene (picker sheet, tab click, arrow key) opens at its top,
// with "More below" and the stage's tab stop matching the new scene; a theme or check switch on the same
// scene keeps the place: the same scrollTop (or the new end, if the content got shorter), or, where the
// scene's height changed above it, the same text at the same spot (the browser's scroll anchoring).
//
// BREAK: build with origin/main's src/styles/pages/tint.css (the Tint cases fail at all five widths), or with
// its src/styles/tool-previews/stage.css (picker label cases fail). Remove the `short` names from
// font-pair/scenes.jsx (the dock cases fail). Key the single pane 'one' again in pages/ColorStudio.jsx (the
// Both themes cases fail). Remove resetKey={sceneId} from PreviewStage.jsx and the "opens at its top" cases fail.
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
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

const DOCKS = [
  { name: 'Font Pair', url: '/create/font-pair', widths: [360, 375, 390, 412, 430, 440], sites: ['light', 'dark'], previews: ['matching', 'opposite'] },
  { name: 'Semantic Colour', url: '/create/semantic-color', widths: [360, 390, 430], sites: ['light'], previews: ['matching'] },
]
const THEME = { light: 'Light', dark: 'Dark' }

test.describe('the phone dock reads every scene name in full', () => {
  for (const tool of DOCKS) {
    for (const width of tool.widths) {
      for (const site of tool.sites) {
        test(`${tool.name} at ${width}px, ${site} site, preview ${tool.previews.join(' and ')}`, async ({ browser }) => {
          const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true, colorScheme: site })
          await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, site)
          const page = await ctx.newPage()
          watch(page, `a ${width}px phone reading the scene picker on ${tool.name}, ${site} site`)
          await go(page, tool.url)
          await expect(page.locator('html')).toHaveAttribute('data-theme', site)
          const pick = visible(page, '.ps-dock .ps-pick')
          await expect(pick).toBeVisible()
          await page.evaluate(() => document.fonts.ready)

          const sheet = page.getByRole('dialog', { name: 'Previews', exact: true })
          const openSheet = async () => {
            if (!(await sheet.count())) await pick.click()
            await expect(sheet).toBeVisible()
          }
          await openSheet()
          const scenes = (await sheet.getByRole('tab').allInnerTexts()).map((t) => t.split('\n')[0].trim())
          expect(scenes.length, 'the sheet lists the scenes').toBeGreaterThan(1)

          for (const [i, scene] of scenes.entries()) {
            for (const preview of tool.previews) {
              const theme = preview === 'matching' ? site : site === 'light' ? 'dark' : 'light'
              const when = `${scene}, ${theme} preview`
              await openSheet()
              const themeButton = page.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: THEME[theme] })
              await themeButton.click()
              await openSheet()
              await expect(themeButton).toHaveAttribute('aria-pressed', 'true')
              await sheet.getByRole('tab').nth(i).click()
              await expect(sheet).toHaveCount(0)

              const full = theme === site ? scene : `${scene}, ${THEME[theme]}`
              await expect.soft(pick, `${when}: the button's accessible name`).toHaveAccessibleName(full)
              const label = await pick.locator('.ps-pick-n').evaluate((el) => {
                const box = el.getBoundingClientRect()
                const button = el.closest('button').getBoundingClientRect()
                return {
                  text: el.innerText.trim(),
                  width: el.clientWidth,
                  cut: Math.max(0, el.scrollWidth - el.clientWidth - 1),
                  outside: box.left < button.left - 1 || box.right > button.right + 1 || button.right > window.innerWidth + 1,
                }
              })
              expect(label.width, `${when}: "${label.text}" has a width`).toBeGreaterThan(0)
              expect.soft({ cut: label.cut, outside: label.outside }, `${when}: "${label.text}" shows whole`).toEqual({ cut: 0, outside: false })
              // The visible words are the scene's name, or its first whole words, and start the accessible name.
              const words = label.text.split(/[ ,]+/)
              expect.soft(full.split(/[ ,]+/).slice(0, words.length), `${when}: the visible words "${label.text}" start "${full}"`).toEqual(words)
            }
          }
          await ctx.close()
        })
      }
    }
  }
})

// Scrolling the stage.
const SCROLL_TOOLS = ['Palette', 'Contrast inline', 'Contrast dialog', 'Type Scale dialog', 'Font Pair', 'Semantic Colour', 'Gradient']
  .map((name) => PREVIEWS.find((p) => p.name === name))
// A phone has no Contrast dialog: the inline preview is the only one there.
const scrollTools = (width) => SCROLL_TOOLS.filter((p) => width >= 768 || p.name !== 'Contrast dialog')

async function openStage(page, preview) {
  const root = await preview.open(page)
  await root.locator('.tp-stage:visible').first().scrollIntoViewIfNeeded()
  await page.evaluate(() => document.fonts.ready)
  return root
}

// Every visible stage (a compared preview has two): where it is, how far it can go, and what it offers.
const stageState = (root) => root.locator('.tp-stage:visible').evaluateAll((els) => els.map((el) => {
  const over = el.scrollHeight - el.clientHeight
  const scrollable = /auto|scroll/.test(getComputedStyle(el).overflowY)
  return {
    top: Math.round(el.scrollTop),
    max: scrollable ? Math.max(0, Math.round(over)) : 0,
    tabStop: el.getAttribute('tabindex'),
    wantTabStop: scrollable && over > 1 ? '0' : '-1',
    named: /, scrolls$/.test(el.getAttribute('aria-label') || ''),
    more: Boolean(el.closest('.tp-frame').querySelector('.tp-more')),
    wantMore: scrollable && over > 8,
  }
}))

const scrollToEnd = async (root) => {
  await root.locator('.tp-stage:visible').evaluateAll((els) => els.forEach((el) => { el.scrollTop = el.scrollHeight }))
  return stageState(root)
}

// The scene tabs: on the page from 768, in the picker's sheet on a phone (opened on demand).
async function sceneTabs(page, root) {
  const pick = root.locator('.ps--phone .ps-pick:visible')
  const sheet = page.getByRole('dialog', { name: 'Previews', exact: true })
  if (!(await sheet.count()) && !(await pick.count())) return root.getByRole('tablist', { name: 'Previews' }).first().getByRole('tab')
  if (!(await sheet.count())) await pick.click()
  await expect(sheet).toBeVisible()
  return sheet.getByRole('tab')
}

async function sceneCount(page, root) {
  const tabs = await sceneTabs(page, root)
  await expect.poll(() => tabs.count(), 'the preview lists its scenes').toBeGreaterThan(1)
  const count = await tabs.count()
  const close = page.getByRole('button', { name: 'Close previews' })
  if (await close.count()) await close.click()
  return count
}

// Picks scene `to` by clicking its tab, or with one arrow key from the selected tab next to it.
async function pickScene(page, root, to, how) {
  const tabs = await sceneTabs(page, root)
  const phone = (await root.locator('.ps--phone').count()) > 0
  if (how === 'tab') await tabs.nth(to).click()
  else {
    const list = tabs.first().locator('xpath=ancestor::*[@role="tablist"][1]')
    const vertical = (await list.getAttribute('aria-orientation')) === 'vertical'
    const from = await tabs.evaluateAll((els) => els.findIndex((el) => el.getAttribute('aria-selected') === 'true'))
    await tabs.nth(from).focus()
    await page.keyboard.press(to > from ? (vertical ? 'ArrowDown' : 'ArrowRight') : (vertical ? 'ArrowUp' : 'ArrowLeft'))
  }
  // A phone's sheet closes on the pick; from 768 the tab stays on screen.
  if (phone) await expect(page.getByRole('dialog', { name: 'Previews', exact: true })).toHaveCount(0)
  else await expect(tabs.nth(to)).toHaveAttribute('aria-selected', 'true')
}

const topFaults = (rows) => (rows.length === 0 ? ['no stage on screen'] : rows.flatMap((r) => [
  r.top !== 0 && `opened ${r.top}px down`,
  r.more !== r.wantMore && `"More below" ${r.more ? 'shown' : 'missing'} (${r.max}px to scroll)`,
  r.tabStop !== r.wantTabStop && `tabindex ${r.tabStop}, want ${r.wantTabStop} (${r.max}px to scroll)`,
  r.named !== (r.wantTabStop === '0') && `region name ${r.named ? 'says' : 'omits'} "scrolls" (${r.max}px to scroll)`,
].filter(Boolean)))

// The text lines on the first stage, with how far down the stage each one sits.
const inView = (root) => root.locator('.tp-stage:visible').first().evaluate((stage) => {
  const s = stage.getBoundingClientRect()
  return [...stage.querySelectorAll('.tp-viewport *')]
    .filter((el) => !el.children.length && el.textContent.trim() && el.checkVisibility({ visibilityProperty: true }))
    .map((el) => ({ text: el.textContent.trim(), y: Math.round(el.getBoundingClientRect().top - s.top) }))
    .filter((row) => row.y >= 0 && row.y < s.height)
})

// Theme: in the header or the scene list; on an inline phone, inside the picker's sheet.
async function switchTheme(page, root) {
  let group = root.getByRole('group', { name: 'Preview theme' }).first()
  if (!(await group.count())) {
    await root.locator('.ps--phone .ps-pick:visible').click()
    group = page.getByRole('group', { name: 'Preview theme' }).first()
  }
  await group.locator('button[aria-pressed="false"]').click()
}

// The check toggle: beside the stage, or in a phone's More sheet.
const moreButton = (root) => root.locator('.ps--phone button[aria-label="More"]:visible')

async function hasCheck(page, root) {
  if (await root.locator('.ps-tog:visible').count()) return true
  if (!(await moreButton(root).count())) return false
  await moreButton(root).click()
  const found = await page.getByRole('dialog', { name: 'More', exact: true }).locator('.ps-tog').count()
  await page.getByRole('button', { name: 'Close more' }).click()
  return found > 0
}

async function pressCheck(page, root) {
  const direct = root.locator('.ps-tog:visible').first()
  if (await direct.count()) return direct.click()
  await moreButton(root).click()
  await page.getByRole('dialog', { name: 'More', exact: true }).locator('.ps-tog').click()
}

for (const width of [390, 1440]) {
  test.describe(`at ${width}px another scene opens at its top`, () => {
    for (const preview of scrollTools(width)) {
      for (const how of ['tab', 'arrow']) {
        const by = width < 768 ? (how === 'tab' ? 'the picker sheet' : 'an arrow key in the picker sheet') : (how === 'tab' ? 'a tab click' : 'an arrow key')
        test(`${preview.name}, by ${by}`, async ({ page }) => {
          watch(page, `a visitor changing scene in ${preview.name} at ${width}px with ${by}`)
          // At 1440 by 800 only one Gradient scene scrolls, so nothing could be shown: a shorter window.
          await page.setViewportSize({ width, height: preview.name === 'Gradient' && width >= 768 ? 600 : HEIGHT })
          const root = await openStage(page, preview)
          const count = await sceneCount(page, root)
          const forward = Array.from({ length: count - 1 }, (_, i) => i + 1)
          // Tabs go round the ring; arrows do not wrap, so they walk to the last scene and back.
          const order = how === 'tab' ? [...forward, 0] : [...forward, ...forward.map((i) => i - 1).reverse()]
          let proved = 0
          let from = 0
          for (const to of order) {
            const left = await scrollToEnd(root)
            await pickScene(page, root, to, how)
            let rows = []
            await expect.soft.poll(async () => { rows = await stageState(root); return topFaults(rows) }, { message: `scene ${from + 1} to ${to + 1}`, timeout: 3000 }).toEqual([])
            // Only a move from a scrolled stage to one that can scroll shows anything.
            if (left.some((r) => r.top > 0) && rows.some((r) => r.max > 0)) proved += 1
            from = to
          }
          expect(proved, 'at least one move started scrolled and landed on a scene that scrolls').toBeGreaterThan(0)
        })
      }
    }
  })

  test.describe(`at ${width}px the same scene keeps its place`, () => {
    for (const preview of scrollTools(width)) {
      test(`${preview.name}: theme and check switches`, async ({ page }) => {
        watch(page, `a visitor switching theme part way down ${preview.name} at ${width}px`)
        await page.setViewportSize({ width, height: HEIGHT })
        const root = await openStage(page, preview)
        const count = await sceneCount(page, root)
        // The first scene that scrolls (the Gradient Hero does not at 1440).
        let scrolls = false
        for (let i = 0; i < count && !scrolls; i += 1) {
          if (i) await pickScene(page, root, i, 'tab')
          scrolls = await expect.poll(async () => (await stageState(root)).some((r) => r.max > 0), { timeout: 1500 }).toBe(true).then(() => true, () => false)
        }
        expect(scrolls, 'a scene that scrolls').toBe(true)

        const switches = [['theme', switchTheme], ['theme back', switchTheme]]
        if (await hasCheck(page, root)) switches.push(['check toggle', pressCheck], ['check toggle back', pressCheck])
        for (const [label, act] of switches) {
          const before = await scrollToEnd(root)
          const seen = await inView(root)
          await act(page, root)
          // The new content has to be laid out before its end means anything.
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
          let after = []
          await expect.soft.poll(async () => {
            after = await stageState(root)
            const now = await inView(root)
            const anchored = seen.length > 0 && seen.every((a) => now.some((b) => b.text === a.text && Math.abs(b.y - a.y) <= 2))
            return after.map((r, i) => Math.abs(r.top - Math.min(before[i].top, r.max)) <= 1 || (r.top > 0 && anchored))
          }, { message: `${label}: from ${before.map((r) => r.top)}px`, timeout: 3000 }).toEqual(before.map(() => true))
          if (process.env.STAGE_LOG) console.log('PLACE', preview.name, width, label, JSON.stringify({ before: before.map((r) => r.top), after: after.map((r) => [r.top, r.max]) }))
        }
      })
    }
  })
}

// A pinned step's rings are measured from the scene, so after a scene change they must sit on the new one.
const ringState = (root) => root.evaluate((host) => {
  const rings = [...host.querySelectorAll('.ps-ring')].map((r) => r.getBoundingClientRect())
  const nodes = [...host.querySelectorAll('.tp-viewport [data-role]')].filter((n) => n.getClientRects().length)
  const near = (ring, node) => {
    const r = node.getBoundingClientRect()
    const pad = parseFloat(getComputedStyle(node).getPropertyValue('--ps-ring-pad')) || 3
    return Math.abs(ring.left - (r.left - pad)) <= 2 && Math.abs(ring.top - (r.top - pad)) <= 2
      && Math.abs(ring.width - (r.width + pad * 2)) <= 2 && Math.abs(ring.height - (r.height + pad * 2)) <= 2
  }
  const exact = [...new Set(nodes.map((n) => n.dataset.role))].some((role) => {
    const set = nodes.filter((n) => n.dataset.role === role)
    return set.length === rings.length && rings.every((ring) => set.some((n) => near(ring, n)))
  })
  return { rings: rings.length, exact }
})

for (const width of [390, 1440]) {
  test(`at ${width}px Type Scale's check-size rings follow a scene change`, async ({ page }) => {
    watch(page, `a visitor changing scene with a size pinned at ${width}px`)
    await page.setViewportSize({ width, height: HEIGHT })
    const root = await openStage(page, PREVIEWS.find((p) => p.name === 'Type Scale dialog'))
    const count = await sceneCount(page, root)
    if (await hasCheck(page, root)) await pressCheck(page, root)
    const sizes = root.locator('.ps--phone .ps-quiet:visible')
    if (await sizes.count()) await sizes.click()
    await page.locator('.ps-lg:visible').first().click()
    const close = page.getByRole('button', { name: 'Close colours' })
    if (await close.count()) await close.click()
    await expect.poll(async () => (await ringState(root)).exact && (await ringState(root)).rings > 0, 'the pinned step is ringed').toBe(true)
    for (let to = 1; to < count; to += 1) {
      await scrollToEnd(root)
      await pickScene(page, root, to, 'tab')
      await expect.soft.poll(async () => (await stageState(root)).map((r) => r.top), `scene ${to + 1} opens at its top`).toEqual([0])
      await expect.soft.poll(() => ringState(root), `scene ${to + 1}: rings sit on the pinned step`).toMatchObject({ exact: true })
      if (process.env.STAGE_LOG) console.log('RINGS', width, to, JSON.stringify(await ringState(root)))
    }
  })
}

// On a phone the two panes sit side by side and are drawn small enough to show the scene whole, so there is
// no place to keep: at 390 the check is that nothing is cut off. At 1440 the panes scroll.
for (const width of [390, 1440]) {
  test(`at ${width}px Semantic Colour ${width < 768 ? 'shows the whole scene in both panes through' : "keeps the light preview's place through"} Both themes`, async ({ page }) => {
    watch(page, `a Pro designer comparing both themes part way down a preview at ${width}px`)
    // At 800 tall the preview fits whole at both widths, so there is no place to keep: a shorter window.
    await page.setViewportSize({ width, height: width >= 768 ? 600 : 664 })
    await signIn(page, { plan: 'pro' })
    const root = await openStage(page, PREVIEWS.find((p) => p.name === 'Semantic Colour'))
    const stages = root.locator('.tp-stage:visible')
    const pressBoth = async () => {
      const direct = visible(page, '.stc-bar-pro button:has-text("Both themes")')
      if (width >= 768) await direct.click()
      else {
        await root.locator('.ps--phone:visible').getByRole('button', { name: 'More', exact: true }).click()
        await page.getByRole('dialog', { name: 'More', exact: true }).getByRole('button', { name: 'Both themes' }).click()
      }
    }
    const settle = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

    await expect(stages).toHaveCount(1)
    await expect.poll(async () => (await stageState(root))[0].max, 'the light preview scrolls').toBeGreaterThan(0)
    const [before] = await scrollToEnd(root)
    expect(before.top, 'started part way down').toBeGreaterThan(0)

    await pressBoth()
    await expect(stages).toHaveCount(2)
    await settle()
    if (width < 768) {
      await expect.poll(async () => (await stageState(root)).map((r) => r.max), 'both panes show the scene whole').toEqual([0, 0])
      return
    }
    await expect.soft.poll(async () => {
      const [light] = await stageState(root)
      return light.top > 0 && Math.abs(light.top - Math.min(before.top, light.max)) <= 1
    }, { message: `on: the light pane keeps its place from ${before.top}px`, timeout: 3000 }).toBe(true)

    // Scrolled again, so turning it off is judged on its own.
    const [both] = await scrollToEnd(root)
    expect(both.top, 'the light pane is scrolled before turning it off').toBeGreaterThan(0)
    await pressBoth()
    await expect(stages).toHaveCount(1)
    await settle()
    await expect.soft.poll(async () => (await stageState(root))[0].top, { message: `off: not back at the top from ${both.top}px`, timeout: 3000 }).toBeGreaterThan(0)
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

// BREAK: drop the `bottom` from .ps-rings in PreviewStage.jsx and the 390 case fails.
for (const width of [390, 1440]) {
  test(`at ${width}px Font Pair's face outlines stay inside the scene, off "More below"`, async ({ page }) => {
    watch(page, `a designer showing faces at ${width}px`)
    await page.setViewportSize({ width, height: 664 })
    const root = await openStage(page, PREVIEWS.find((p) => p.name === 'Font Pair'))
    await pressCheck(page, root)
    await expect(root.locator('.ps-ring').first()).toBeAttached()
    const read = () => root.evaluate((el) => {
      const layer = el.querySelector('.ps-rings')
      const stage = el.querySelector('.tp-stage').getBoundingClientRect()
      const box = layer.getBoundingClientRect()
      return { over: Math.round(box.bottom - stage.bottom), clipped: getComputedStyle(layer).overflowY === 'hidden', drawn: [...layer.children].some((r) => r.getBoundingClientRect().top < stage.bottom) }
    })
    await expect.poll(read).toEqual({ over: 0, clipped: true, drawn: true })
  })
}

// BREAK: put useFitHeight's phone least height back to 360 and the 390x600 case fails.
for (const [width, height] of [[320, 568], [360, 640], [390, 600], [390, 664]]) {
  test(`at ${width}x${height} Font Pair's preview ends above the dock and no family name breaks inside a word`, async ({ page }) => {
    watch(page, `a designer pairing fonts at ${width}x${height}`)
    // The full font list, so the "bundled list" notice does not take the room under the toolbar.
    await page.addInitScript(() => {
      const font = (family, category, popularity) => ({ family, category, popularity, variants: [400, 500, 600, 700], subsets: ['latin'], italics: true, italicWeights: [400, 700] })
      localStorage.setItem('vs-gf-catalog', JSON.stringify({ t: Date.now(), fonts: [font('Instrument Sans', 'sans-serif', 0), font('Inter', 'sans-serif', 1), font('Playfair Display', 'serif', 2)] }))
    })
    await page.setViewportSize({ width, height })
    await openStage(page, PREVIEWS.find((p) => p.name === 'Font Pair'))
    await expect.poll(() => page.evaluate(() => {
      const top = (s) => document.querySelector(s).getBoundingClientRect()
      return top('.fpr-dock').top - top('.fpr-stage .ps-dock').bottom
    }), 'the picker and Faces sit clear of the dock').toBeGreaterThanOrEqual(0)
    const words = await page.locator('.ttn-vs .fam-word:visible, .fpr-pill-n .fam-word:visible').evaluateAll((els) => els.map((e) => ({ word: e.textContent, lines: e.getClientRects().length })))
    expect(words.length).toBeGreaterThanOrEqual(4)
    expect(words.filter((w) => w.lines !== 1)).toEqual([])
  })
}

test('at 390x600, with the "bundled list" notice showing, a scroll brings Font Pair\'s preview controls clear of the dock', async ({ page }) => {
  watch(page, 'a designer whose full font list did not load')
  await page.setViewportSize({ width: 390, height: 600 })
  await openStage(page, PREVIEWS.find((p) => p.name === 'Font Pair'))
  await expect(page.getByText('Showing a bundled list')).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(() => page.evaluate(() => document.querySelector('.fpr-dock').getBoundingClientRect().top - document.querySelector('.fpr-stage .ps-dock').getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0)
})

// The poster lost its fixed height, so its paragraph ran into the headline; on a phone the whole sheet
// was shrunk into half the window. Typed words are the longest headline it gets.
for (const [width, height] of [[320, 568], [390, 664], [768, 1024], [1440, 900]]) {
  test(`at ${width}x${height} Font Pair's poster keeps its headline and paragraph apart and fills a phone's width`, async ({ page }) => {
    watch(page, `a designer looking at a pair on a poster at ${width}px`)
    await page.setViewportSize({ width, height })
    const root = await openStage(page, PREVIEWS.find((p) => p.name === 'Font Pair'))
    await pickScene(page, root, 2, 'tab')
    const poster = root.locator('.tv-pos:visible')
    await expect(poster).toHaveCount(1)
    const read = () => poster.evaluate((el) => {
      const box = (s) => el.querySelector(s).getBoundingClientRect()
      const words = document.createRange()
      words.selectNodeContents(el.querySelector('p'))
      const stage = el.closest('.tp-stage')
      return { gap: words.getBoundingClientRect().top - box('.tv-h1').bottom, wide: el.getBoundingClientRect().width / stage.clientWidth, side: stage.scrollWidth - stage.clientWidth }
    })
    await expect.poll(async () => (await read()).gap, 'the paragraph starts clear of the headline').toBeGreaterThanOrEqual(12)
    const now = await read()
    expect(now.side, 'nothing scrolls sideways').toBeLessThanOrEqual(1)
    if (width < 768) expect(now.wide, 'the poster fills the width of the window').toBeGreaterThan(0.98)
  })
}

// BREAK: save only the changed side in FontMatcher's savePair and the body reads Inter after the reload.
test('a pair with one side changed is the same pair after a reload', async ({ page }) => {
  watch(page, 'a designer who changed only the heading weight, then came back')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/font-pair')
  const names = page.locator('.fpr-fam .fpr-fam-name')
  await expect(names).toHaveCount(2)
  const before = await names.allTextContents()
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}').fonts)
  const card = page.locator('.fpr-fam').first()
  await card.getByRole('button', { name: /weight/i }).first().click()
  await page.locator('.fpr-wmenu button, [role="menuitemradio"], [role="option"]').filter({ hasText: '700' }).first().click()
  await expect.poll(async () => (await saved())?.body?.family).toBe(before[1])
  await expect.poll(async () => (await saved())?.heading?.weight).toBe(700)
  await page.reload()
  await expect(names).toHaveText(before)
  // The page opens on one family at two weights, so the weight is the choice that must come back.
  await expect(card.getByRole('button', { name: 'Heading weight: 700' })).toBeVisible()
})

// BREAK: drop useWholeWords from the Font Pair scenes and a long word is cut across two lines.
for (const [width, height] of [[390, 664], [1440, 900]]) {
  test(`at ${width}x${height} a long word in Font Pair's headlines stays whole`, async ({ page }) => {
    watch(page, `a designer trying a long word at ${width}px`)
    await page.setViewportSize({ width, height })
    const root = await openStage(page, PREVIEWS.find((p) => p.name === 'Font Pair'))
    if (width < 768) await page.getByRole('button', { name: 'More', exact: true }).first().click()
    await page.getByLabel(/preview text/i).locator('visible=true').first().fill('Extraordinarily comprehensive typography')
    if (width < 768) await page.keyboard.press('Escape')
    for (const [scene, k] of [['.tv-art', 0], ['.tv-pos', 2]]) {
      if (k) await pickScene(page, root, k, 'tab') // the article is already open
      const head = root.locator(`${scene}:visible .tv-h1`)
      await expect(head).toHaveText('Extraordinarily comprehensive typography')
      await expect.poll(() => head.evaluate((el) => {
        const node = el.firstChild
        let at = 0
        return node.data.split(' ').filter((w) => {
          const r = document.createRange()
          r.setStart(node, at)
          r.setEnd(node, at + w.length)
          at += w.length + 1
          return r.getClientRects().length > 1
        })
      }), `${scene}: no word is broken`).toEqual([])
    }
  })
}

// BREAK: let every chip fold and the row reads only "+2 more".
test('at 1024x768 the faces line under the Font Pair preview names a face', async ({ page }) => {
  watch(page, 'a designer on a small laptop')
  await page.setViewportSize({ width: 1024, height: 768 })
  const root = await openStage(page, PREVIEWS.find((p) => p.name === 'Font Pair'))
  const chip = root.locator('.ps-chips .ps-lg:visible').first()
  await expect(chip).toBeVisible()
  expect((await chip.boundingBox()).width).toBeGreaterThan(60)
})

// BREAK: delete the phone `.toast.toast` rule in global.css and the message leaves the top of the screen.
for (const [width, height] of [[320, 568], [390, 664], [390, 844]]) {
  test(`at ${width}x${height} the "Using … with …" message leaves Font Pair's preview controls clear`, async ({ page }) => {
    watch(page, `someone changing the pair on a ${width}px phone`)
    await page.setViewportSize({ width, height })
    const root = await openStage(page, PREVIEWS.find((p) => p.name === 'Font Pair'))
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.locator('.fpr-dock button').first().click()
    await page.getByRole('button', { name: /shuffle/i }).last().click()
    const toast = page.locator('.toast.show')
    await expect(toast).toContainText('Using')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    const t = await toast.boundingBox()
    const d = await root.locator('.ps-dock').boundingBox()
    expect(t.y + t.height, 'the message ends above the control row').toBeLessThanOrEqual(d.y)
    const more = root.locator('.tp-more')
    if (await more.count()) expect(t.y + t.height, 'and above "More below"').toBeLessThanOrEqual((await more.first().boundingBox()).y)
    expect(t.y, 'and sits at the top of the screen').toBeGreaterThan(0)
    expect(t.y).toBeLessThan(20)
  })
}

// BREAK: give the message one fixed lift and it covers the sheet's Close at 320 and its Lock at 390.
for (const [width, height] of [[320, 568], [360, 640], [390, 664], [390, 844]]) {
  test(`at ${width}x${height} the "Using … with …" message leaves an open font sheet clear`, async ({ page }) => {
    watch(page, `someone picking a body font on a ${width}px phone`)
    await page.setViewportSize({ width, height })
    await openStage(page, PREVIEWS.find((p) => p.name === 'Font Pair'))
    const openBody = page.locator('.fpr-dock button').filter({ hasText: 'Body' })
    await openBody.click()
    const sheet = page.getByRole('dialog', { name: 'Body family' })
    await sheet.getByRole('button', { name: /^Use .+ with /i }).first().click()
    if (!(await sheet.isVisible())) await openBody.click()
    const toast = page.locator('.toast.show')
    await expect(toast).toContainText('Using')
    await page.waitForTimeout(600)
    const t = await toast.boundingBox()
    expect(t.y + t.height, 'the message ends above the sheet').toBeLessThanOrEqual((await sheet.boundingBox()).y)
    expect(t.y, 'and stays on the screen').toBeGreaterThan(0)
    await sheet.getByRole('button', { name: 'Close body family' }).click()
    await expect(sheet).toBeHidden()
  })
}

// BREAK: measure only when the page itself redraws, and the open weight list pushes Close up under the message.
for (const [width, height] of [[320, 568], [360, 640], [390, 664], [390, 844]]) {
  test(`at ${width}x${height} the message moves up with the heading sheet when its weight list opens`, async ({ page }) => {
    watch(page, `someone picking a heading font and weight on a ${width}px phone`)
    await page.setViewportSize({ width, height })
    const root = await openStage(page, PREVIEWS.find((p) => p.name === 'Font Pair'))
    const openHeading = page.locator('.fpr-dock button').filter({ hasText: 'Heading' })
    await openHeading.click()
    const sheet = page.getByRole('dialog', { name: 'Heading family' })
    await page.getByRole('button', { name: /shuffle/i }).last().click()
    if (!(await sheet.isVisible())) await openHeading.click()
    const toast = page.locator('.toast.show')
    await expect(toast).toContainText('Using')
    await sheet.getByRole('button', { name: /^Heading weight/ }).click()
    await page.waitForTimeout(600)
    const t = await toast.boundingBox()
    expect(t.y + t.height, 'the message ends above the taller sheet').toBeLessThanOrEqual((await sheet.boundingBox()).y)
    expect(t.y, 'and stays on the screen').toBeGreaterThan(0)
    await sheet.getByRole('button', { name: 'Close heading family' }).click()
    await expect(sheet).toBeHidden()

    // The scene picker opens over the preview, and nothing sits on its rows.
    await root.locator('.ps-dock button').first().click()
    await expect(root.locator('.ps-sheet')).toBeVisible()
    await expect(toast).toBeHidden()
  })
}
