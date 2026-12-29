// The Font Pair preview fills the room it is given, and nothing in it is cut when text is enlarged.
//
// 1. Between a phone and a tablet the page inside the preview stayed 390px wide beside a blank block.
// 2. On a short phone the list of previews was taller than the frame it opens in, which cut off its Close.
// 3. With the reader's text at 200% the row of preview controls ran off the right of the frame.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const HOST = '.tpv-host[data-tool="font-pair"]'

test.describe('Font Pair preview', () => {
  test.use({ hasTouch: true, isMobile: true })

  for (const [width, height] of [[320, 600], [390, 664], [480, 800], [600, 960], [700, 900], [767, 1000], [664, 390]]) {
    test(`at ${width}x${height} every scene is as wide as its frame`, async ({ page }) => {
      watch(page, 'someone choosing fonts on a phone or a small tablet')
      await page.setViewportSize({ width, height })
      await go(page, '/create/font-pair')
      for (const scene of ['Article', 'App screen', 'Poster']) {
        await page.locator(`${HOST} .ps-pick`).click()
        await page.getByRole('tab', { name: scene }).click()
        await expect(page.locator(`${HOST} .tp-viewport .tv`)).toBeVisible()
        // Mutation: draw the phone scene at a fixed 390.
        await expect.poll(() => page.locator(HOST).evaluate((host) => {
          const stage = host.querySelector('.tp-stage').getBoundingClientRect()
          const drawn = host.querySelector('.tp-viewport .tv').getBoundingClientRect()
          return Math.max(Math.abs(stage.left - drawn.left), Math.abs(stage.right - drawn.right))
        }), `${scene}: blank space beside it, px`).toBeLessThanOrEqual(1.5)
      }
    })
  }

  for (const [width, height] of [[320, 600], [390, 600], [664, 390]]) {
    test(`at ${width}x${height} the list of previews opens whole, with its Close`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await go(page, '/create/font-pair')
      await page.locator(`${HOST} .ps-pick`).click()
      const sheet = page.getByRole('dialog', { name: 'Previews' })
      // Mutation: let the sheet be taller than the frame it opens in.
      await expect.poll(() => sheet.evaluate((el) => el.getBoundingClientRect().top - el.closest('.tpv-host').getBoundingClientRect().top)).toBeGreaterThanOrEqual(0)
      await sheet.getByRole('button', { name: 'Dark' }).scrollIntoViewIfNeeded()
      await sheet.getByRole('button', { name: 'Close previews' }).click()
      await expect(sheet).toHaveCount(0)
    })
  }

  test('at 767 the article keeps a readable line', async ({ page }) => {
    await page.setViewportSize({ width: 767, height: 1000 })
    await go(page, '/create/font-pair')
    const line = page.locator(`${HOST} [data-role="body line"]`)
    await expect.poll(() => line.evaluate((el) => el.offsetWidth)).toBeGreaterThan(500)
    expect(await line.evaluate((el) => el.offsetWidth)).toBeLessThanOrEqual(640)
    // The page's own message for a line over 90 or under 35 characters.
    await expect(page.locator(`${HOST} .ps-flag`)).toHaveCount(0)
  })

  for (const [width, height] of [[320, 600], [390, 600], [390, 664], [430, 740], [600, 900]]) for (const percent of [130, 200]) {
    test(`at ${width}x${height} with text at ${percent}% the preview's controls are whole and can be reached`, async ({ page }) => {
      watch(page, 'someone who reads with larger text')
      await page.setViewportSize({ width, height })
      await go(page, '/create/font-pair')
      await page.addStyleTag({ content: `html { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important }` })
      // Positive control: the text really is drawn larger.
      expect(await page.evaluate(() => {
        const line = Object.assign(document.createElement('span'), { textContent: 'Aa' })
        line.style.cssText = 'position:absolute;font-size:16px;line-height:1'
        document.body.append(line)
        const height = line.offsetHeight
        line.remove()
        return height
      })).toBeGreaterThanOrEqual(Math.floor(16 * percent / 100))
      const dock = page.locator(`${HOST} .ps-dock`)
      await expect(dock.locator('button')).toHaveCount(3)
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
      // Mutation: drop the wrap from the row.
      await expect.poll(() => page.locator(HOST).evaluate((host) => {
        const frame = host.getBoundingClientRect()
        const bar = document.querySelector('.fpr-dock').getBoundingClientRect()
        const bad = []
        for (const el of host.querySelectorAll('.ps-dock > button, .ps-pick-n, .ps-info .ps-flag')) {
          const r = el.getBoundingClientRect()
          const name = el.textContent.trim()
          if (r.right > frame.right || r.left < frame.left) bad.push(`${name}: past the frame`)
          if (el.scrollWidth > el.clientWidth + 1) bad.push(`${name}: cut`)
          if (el.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) bad.push(`${name}: ${r.width}x${r.height}`)
          if (r.bottom > bar.top) bad.push(`${name}: under the bar`)
        }
        return bad
      })).toEqual([])
      // Mutation: leave the preview the height it has at the usual text size.
      expect(await page.locator(`${HOST} .tp-stage`).evaluate((el) => el.clientHeight), 'the height left for the scene').toBeGreaterThanOrEqual(140)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
      await dock.getByRole('button', { name: 'Faces', exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Faces in this scene' })).toBeVisible()
    })
  }
})
