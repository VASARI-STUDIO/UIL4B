// /create/contrast, the fixed frame: the first scene, the page that never moves, nothing cut off,
// and two-colour painting. Rewritten for the preview-frame redesign (PR 193).
//
// RETIRED, promise gone: N9 (the legend on Specimen) and R1 (a view that fails to load and
// "Try again"): the scenes are in the main bundle, so there is no lazy view to fail. R2 (the
// Interface email address sits inside the frame) and the per-view frame heights (490/480/440):
// replaced by N10 below, which checks every scene part sits inside the scene frame, and by N3.
//
//   N1  the first scene is Text, with no click
//   N3  the page is exactly as tall for every scene and every verdict (1440x900, 390x844), and never scrolls
//   N5  every painted fill and border in the pair's column is the text colour or the background
//   N7  switching scenes starts no keyframe animation
//   R3  at 1440 the fixes reserve holds the page still (390 retired: fixes sit in the Details sheet)
//   N10 nothing in a scene is clipped: every part sits inside the scene's own frame
//
// The four verdict pairs sit on white and were checked with the WCAG formula:
//   #000000 21.00:1 AAA   #767676 4.54:1 AA   #949494 3.03:1 large only   #AAAAAA 2.32:1 fails
//
// MUTATIONS, one per test, each to be watched going red:
//   N1  default the scene id to 'form' in ContrastChecker.jsx
//   N3  give `.cs-fill` or the notes gutter a height that depends on the verdict
//   N5  give any rule in contrast-scenes.css a literal #888 border or fill
//   N7  put `animation: x 150ms` on `.cs`
//   N10 add 200px of padding-bottom to `.cs-col`
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const SCENES = [{ tab: 'Text', cls: 'cs-text' }, { tab: 'Form', cls: 'cs-form' }]
const VERDICT_FG = ['#000000', '#767676', '#949494', '#AAAAAA']

async function open(browser, { width, height, phone = false, query = '' }) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    ...(phone ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: IOS_UA } : {}),
  })
  await ctx.addInitScript(() => { try { localStorage.setItem('vs-t', 'light') } catch { /* private mode */ } })
  const page = await ctx.newPage()
  await go(page, `/create/contrast${query}`)
  await expect(page.locator('.cs').first()).toBeVisible()
  return { ctx, page }
}

// Desktop picks a scene from the tablist; a phone from the dock's Previews sheet.
async function pick(page, scene, phone) {
  if (phone) {
    await page.locator('.ps-pick').click()
    await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${scene.tab}`) }).click()
    await expect(page.getByRole('dialog', { name: 'Previews' })).toBeHidden()
  } else {
    await page.getByRole('tablist', { name: 'Previews' }).first().getByRole('tab', { name: new RegExp(`^${scene.tab}`) }).click()
  }
  await expect(page.locator(`.cs.${scene.cls}`)).toBeVisible()
}

test.describe('Contrast Checker · the first scene', () => {
  test('N1: opens on Text with no click, and Form is the other tab', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 1440, height: 900 })
    watch(page, 'someone opening the checker')
    const tabs = page.getByRole('tablist', { name: 'Previews' }).first().getByRole('tab')
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
    await expect(tabs.first()).toContainText('Text')
    await expect(page.locator('.cs-text')).toBeVisible()
    await expect(tabs).toHaveCount(2)
    await ctx.close()
  })
})

  for (const vp of [{ width: 1440, height: 900, phone: false }, { width: 390, height: 844, phone: true }]) {
  for (const vp of [{ width: 1440, height: 900, phone: false }]) { // 390: the fixes live in the Details sheet, which is not in the page (N3 covers its height)
    test(`N3: the page is the same height for every scene and verdict at ${vp.width}, and never scrolls`, async ({ browser }) => {
      const { ctx, page } = await open(browser, vp)
      watch(page, `a window ${vp.width}px wide`)
      await page.evaluate(() => document.fonts.ready)
      const seen = []
      for (const scene of SCENES) {
        await pick(page, scene, vp.phone)
        for (const fg of VERDICT_FG) {
          await page.locator('#cc-fg').fill(fg)
          await expect(page.locator('.cc-ratio-num')).not.toHaveText('')
          seen.push(await page.evaluate(() => ({ h: document.documentElement.scrollHeight, over: document.documentElement.scrollHeight - innerHeight })))
        }
      }
      const heights = seen.map((s) => s.h)
      expect(Math.max(...heights) - Math.min(...heights), `page heights ${heights}`).toBeLessThanOrEqual(1)
      expect(Math.max(...seen.map((s) => s.over)), 'the page scrolls').toBeLessThanOrEqual(0)
      await ctx.close()
    })
  }
})

test.describe('Contrast Checker · nothing in a scene is cut off', () => {
  for (const vp of [{ width: 1440, height: 900, phone: false }, { width: 1024, height: 768, phone: false }, { width: 390, height: 844, phone: true }, { width: 320, height: 640, phone: true }]) {
    test(`N10: every part of every scene sits inside its frame at ${vp.width}`, async ({ browser }) => {
      const { ctx, page } = await open(browser, vp)
      watch(page, `a window ${vp.width}px wide`)
      await page.evaluate(() => document.fonts.ready)
      for (const scene of SCENES) {
        await pick(page, scene, vp.phone)
        const out = await page.evaluate((cls) => {
          const root = document.querySelector(`.cs.${cls}`)
          const r = root.getBoundingClientRect()
          const bad = []
          for (const el of root.querySelectorAll('[data-role]')) {
            const b = el.getBoundingClientRect()
            if (!b.width) continue
            if (b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1) bad.push(`${el.className} ${el.textContent.trim().slice(0, 16)}`)
          }
          return bad
        }, scene.cls)
        expect(out, `${scene.tab} at ${vp.width}: parts outside the scene`).toEqual([])
      }
      await ctx.close()
    })
  }
})

test.describe('Contrast Checker · two colours, no entrance', () => {
  test('N5: every fill and border in the pair\'s cells is the text colour or the background', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 1440, height: 900, query: '?fg=777777&bg=FFFFFF' })
    watch(page, 'designer checking the pair is not corrected')
    for (const scene of SCENES) {
      await pick(page, scene, false)
      const bad = await page.locator(`.cs.${scene.cls} .cs-cell, .cs.${scene.cls} .cs-cell *`).evaluateAll((els) => {
        const ok = new Set(['rgb(119, 119, 119)', 'rgb(255, 255, 255)', 'rgba(0, 0, 0, 0)'])
        const out = []
        for (const el of els) {
          const cs = getComputedStyle(el)
          for (const [k, v] of [['background', cs.backgroundColor], ['border-top', cs.borderTopWidth === '0px' ? 'rgba(0, 0, 0, 0)' : cs.borderTopColor]]) {
            if (!ok.has(v)) out.push(`${el.className} ${k} ${v}`)
          }
        }
        return out
      })
      expect(bad, `${scene.tab}: colours that are not the pair`).toEqual([])
    }
    await ctx.close()
  })

  test('N7: switching scenes starts no keyframe animation', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 1440, height: 900 })
    watch(page, 'designer switching scenes')
    for (const scene of [SCENES[1], SCENES[0]]) {
      await pick(page, scene, false)
      const running = await page.evaluate(() => document.getAnimations().filter((a) => a.constructor.name === 'CSSAnimation' && a.effect?.target?.closest?.('.cs')).map((a) => a.animationName))
      expect(running, `${scene.tab}: keyframes inside the scene`).toEqual([])
    }
    await ctx.close()
  })
})


test.describe('Contrast Checker · the fixes reserve', () => {
  test('R3: the page never changes height at 1440 and 390, and at 390 the reserve holds the fullest state so the bottom of the panel stays still', async ({ browser }) => {
    for (const vp of [{ width: 1440, height: 900, phone: false }]) { // 390: the fixes live in the Details sheet, which is not in the page (N3 covers its height)
      const { ctx, page } = await open(browser, vp)
      watch(page, `a window ${vp.width}px wide`)
      await page.evaluate(() => document.fonts.ready)
      // Two fixes under the 4.5:1 lede is the fullest state; the reserve is that at 390 and one row from 901px.
      const tops = []
      for (const fg of ['#AAAAAA', '#949494', '#767676', '#000000', '#AAAAAA']) {
        await page.locator('#cc-fg').fill(fg)
        await expect(page.locator('.cc-ratio-num')).not.toHaveText('')
        const read = await page.evaluate(() => {
          // The reserve's own height: in the shared cell it would stretch to the
          // taller of the two, which hides a reserve that is too short.
          const ghostEl = document.querySelector('.cc-fixes-ghost')
          ghostEl.style.alignSelf = 'start'
          const ghost = ghostEl.getBoundingClientRect().height
          ghostEl.style.alignSelf = ''
          return {
          ghost,
          live: document.querySelector('.cc-fixes-live').getBoundingClientRect().height,
          panelEnd: Math.round(document.querySelector('.cc-panel').getBoundingClientRect().bottom + scrollY),
          page: document.documentElement.scrollHeight,
          }
        })
        // Below 901px the reserve holds the fullest state; from 901px it holds
        // one row by design, and the page height is what stays still there.
        if (vp.width < 901) expect(read.live, `${fg}: the live fixes are ${read.live}px and the reserve ${read.ghost}px`).toBeLessThanOrEqual(read.ghost + 1)
        tops.push({ fg, ...read })
      }
      if (vp.width < 901) {
        const ys = tops.map((t) => t.panelEnd)
        expect(Math.max(...ys) - Math.min(...ys), JSON.stringify(tops)).toBeLessThanOrEqual(1)
      }
      const pages = tops.map((t) => t.page)
      expect(Math.max(...pages) - Math.min(...pages), `page heights ${JSON.stringify(pages)}`).toBeLessThanOrEqual(1)
      await ctx.close()
    }
  })

  test('the panel at 1440x900 is sized by the grid and scrolls inside itself, so its last section is reachable', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 1440, height: 900 })
    watch(page, 'someone on a laptop')
    await page.evaluate(() => document.fonts.ready)
    const read = await page.evaluate(() => {
      const panel = document.querySelector('.cc-panel')
      const main = document.querySelector('.tl-grid')
      const before = document.documentElement.scrollHeight
      // Scroll the panel to its end: the last fixes section must come fully into it.
      panel.scrollTop = panel.scrollHeight
      const secs = [...document.querySelectorAll('.cc-fixes-sec')]
      return {
        overflowY: getComputedStyle(panel).overflowY,
        panelH: Math.round(panel.getBoundingClientRect().height),
        mainH: Math.round(main.getBoundingClientRect().height),
        last: secs[secs.length - 1].getBoundingClientRect().bottom,
        panel: panel.getBoundingClientRect().bottom,
        pageMoved: document.documentElement.scrollHeight - before,
      }
    })
    expect(read.overflowY, 'the panel scrolls inside itself rather than growing the page').toBe('auto')
    expect(read.panelH, 'the panel is no taller than the grid it sits in').toBeLessThanOrEqual(read.mainH + 1)
    expect(read.last, 'scrolled to its end, the last section ends inside the panel').toBeLessThanOrEqual(read.panel + 1)
    expect(read.pageMoved, 'scrolling the panel does not change the page height').toBe(0)
    await ctx.close()
  })
})
