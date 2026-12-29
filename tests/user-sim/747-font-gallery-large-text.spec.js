// The Font Gallery with the phone's text at double size: every word reads whole, every
// control is on the screen, and nothing sits over its neighbour.
//
// MUTATION: drop `fg-page--large` from the page's class in FontGallery.jsx.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })

const FONTS = ['Inter', 'Nunito Sans', 'Montserrat', 'Roboto Condensed', 'Lora'].map((family, popularity) => (
  { family, category: 'sans-serif', variants: [400, 700], subsets: ['latin'], popularity }
))

const scaleText = async (page, times) => {
  // Twice: the page answers larger text with new words (a shorter placeholder) a frame later.
  for (let i = 0; i < 2; i++) {
    await page.evaluate((k) => {
      for (const el of document.querySelectorAll('body *')) el.style?.removeProperty('font-size')
      const all = [...document.querySelectorAll('body *')].filter((el) => el.style).map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
      for (const [el, size] of all) el.style.setProperty('font-size', `${size * k}px`, 'important')
    }, times)
    await page.waitForTimeout(300)
  }
}
const doubleText = (page) => scaleText(page, 2)

// Words in `scope` that run off the screen, are cut by a box, or whose own lines overlap.
const faults = (scope) => scope.evaluate((root) => {
  const out = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const words = walk.currentNode.data.trim(), el = walk.currentNode.parentElement
    if (!words || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
    let hidden = false, clip = null
    for (let up = el; up && up !== root.parentElement; up = up.parentElement) {
      if (up.offsetWidth <= 1) hidden = true
      if (!clip && ['hidden', 'clip'].includes(getComputedStyle(up).overflowX)) clip = up
    }
    if (hidden) continue
    const range = document.createRange()
    range.selectNodeContents(walk.currentNode)
    const rects = [...range.getClientRects()].filter((r) => r.width > 1), cs = getComputedStyle(el)
    if (rects.length > 1 && parseFloat(cs.lineHeight) < parseFloat(cs.fontSize)) out.push(`${words}: its lines overlap`)
    for (const r of rects) {
      if (r.right > innerWidth + 1 || r.left < -1) out.push(`${words} runs off the screen`)
      if (clip && r.right > clip.getBoundingClientRect().right + 2) out.push(`${words} is cut`)
    }
  }
  return [...new Set(out)]
})

const onScreen = async (page, control) => {
  const box = await control.boundingBox(), { width, height } = page.viewportSize()
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(width)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(height)
}

const LONG = 'Pneumonoultramicroscopicsilicovolcanoconiosis'
const type = async (page, words) => {
  await page.getByRole('button', { name: /^Filters/ }).first().tap()
  await page.locator('#fg-sheet-preview').fill(words)
  await page.keyboard.press('Escape')
  await expect(page.locator('.fg-card.has-label').first()).toBeVisible()
}

for (const [width, height] of [[320, 600], [360, 664], [390, 664]]) {
  test.describe(`${width}x${height}, text at double size`, () => {
    test.use({ viewport: { width, height } })

    const open = async (page) => {
      await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: FONTS } }))
      await go(page, '/create/font-gallery')
      await expect(page.locator('.fg-card')).toHaveCount(FONTS.length)
    }

    test('font names in the list and the grid read whole', async ({ page }) => {
      watch(page, 'someone with large phone text browsing fonts')
      await open(page)
      await doubleText(page)
      await expect.poll(() => faults(page.locator('.fg-results'))).toEqual([])
      await page.locator('.tl-more-btn').tap()
      await page.locator('.tl-sheet').getByRole('button', { name: 'Grid' }).tap()
      await page.keyboard.press('Escape')
      await expect(page.locator('.fg-grid--tiles')).toBeVisible()
      await doubleText(page)
      await expect.poll(() => faults(page.locator('.fg-results'))).toEqual([])
    })

    test('typed words read whole, one very long word included, at both text sizes', async ({ page }) => {
      watch(page, 'someone trying their own words')
      await open(page)
      for (const words of ['Handgloves and wine by the river', LONG]) {
        await type(page, words)
        // A row still waiting for its font shows a short stand-in that ends in "…".
        const row = page.locator('.fg-card:has(.fg-card-name--lines)').first()
        await expect(row).toBeVisible()
        await expect.poll(() => faults(row)).toEqual([])
        // Extra lines stay inside the name's own box, so the row keeps its height.
        await expect.poll(() => page.locator('.fg-card-name--lines').evaluateAll((all) => all.filter((el) => el.offsetHeight > el.parentElement.clientHeight + 1).length)).toBe(0)
      }
      await doubleText(page)
      await expect.poll(() => faults(page.locator('.fg-results'))).toEqual([])
    })

    test('the compare bar reads whole and the compare window can be closed', async ({ page }) => {
      watch(page, 'someone with large phone text comparing fonts')
      await open(page)
      for (let i = 0; i < 3; i++) await page.locator('.fg-card-compare').nth(i).tap()
      await doubleText(page)
      const bar = page.locator('.fg-compare-tray')
      expect(await faults(bar)).toEqual([])
      const [box, tabs] = [await bar.boundingBox(), await page.locator('.pnav-tabs').boundingBox()]
      expect(box.y + box.height).toBeLessThanOrEqual(tabs.y + 1)
      expect(box.height).toBeLessThan(150)
      await expect(bar.locator('.fg-compare-tray-first')).toHaveText('Inter +2')
      await bar.getByRole('button', { name: /^Compare/ }).tap()
      const dialog = page.locator('.fg-compare')
      await expect(dialog).toBeVisible()
      await doubleText(page)
      expect(await faults(dialog)).toEqual([])
      const close = page.locator('.fg-compare-close')
      await onScreen(page, close)
      await onScreen(page, page.locator('.fg-compare-clear'))
      await close.tap()
      await expect(dialog).toBeHidden()
      await expect(bar).toBeVisible()
    })

    test('the font window reads whole on every tab', async ({ page }) => {
      watch(page, 'someone with large phone text reading about a font')
      await open(page)
      await page.locator('.fg-card-open').nth(1).tap()
      for (const tab of ['Specimen', 'About', 'In use']) {
        await page.getByRole('tab', { name: tab }).tap()
        await doubleText(page)
        await expect.poll(() => faults(page.locator('.fgd'))).toEqual([])
      }
      const boxes = await page.getByRole('tab').evaluateAll((all) => all.map((el) => [el.scrollWidth - el.clientWidth, el.textContent]))
      expect(boxes.filter(([over]) => over > 1)).toEqual([])
      const go = page.getByRole('button', { name: 'Open in Font Pair' })
      await onScreen(page, go)
      expect(await go.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
    })
  })
}

const phone = async (page, width, height) => {
  await page.setViewportSize({ width, height })
  await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: FONTS } }))
  await go(page, '/create/font-gallery')
  await expect(page.locator('.fg-card-open').first()).toBeVisible()
}

// Words on one line keep a clear gap; words on different lines are not neighbours.
for (const times of [1, 1.15, 1.5, 2]) {
  test(`at 320 the font window tabs never touch at ${Math.round(times * 100)}% text`, async ({ page }) => {
    watch(page, 'someone on a small phone')
    await phone(page, 320, 600)
    await page.locator('.fg-card-open').nth(1).tap()
    await expect(page.getByRole('tab').first()).toBeVisible()
    if (times > 1) await scaleText(page, times)
    await expect.poll(() => page.getByRole('tab').evaluateAll((all) => {
      const words = all.map((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect() })
      return Math.min(...words.slice(1).map((r, i) => (Math.abs(r.top - words[i].top) < 4 ? r.left - words[i].right : 99)))
    })).toBeGreaterThan(6)
  })
}

test('at 320 the compare bar cuts nothing at normal text', async ({ page }) => {
  watch(page, 'someone comparing fonts on a small phone')
  await phone(page, 320, 600)
  const bar = page.locator('.fg-compare-tray')
  await page.locator('.fg-card-compare').nth(0).tap()
  await expect(bar.locator('.fg-compare-tray-ct')).toHaveText('Pick 1 or 2 more to compare')
  await expect.poll(() => faults(bar)).toEqual([])
  await page.locator('.fg-card-compare').nth(1).tap()
  await page.locator('.fg-card-compare').nth(2).tap()
  await expect(bar.locator('.fg-compare-tray-first')).toHaveText('Inter +2')
  await expect(bar.locator('.fg-compare-tray-ct')).toHaveText('3 of 3 picked')
  await expect.poll(() => faults(bar)).toEqual([])
})

test('large text: the first result shows its name above the keyboard while searching', async ({ page }) => {
  watch(page, 'someone searching with large text')
  await phone(page, 320, 374)
  await scaleText(page, 2)
  await expect(page.locator('.fg-page--large')).toBeVisible()
  const field = page.locator('.fg-search input')
  const nameInView = () => page.evaluate(() => {
    const name = document.querySelector('.fg-card .fg-card-name').getBoundingClientRect()
    const under = document.querySelector('.fg-bar2--phone').getBoundingClientRect().bottom
    return name.top >= under && name.bottom <= window.innerHeight
  })
  await field.tap()
  await expect.poll(nameInView).toBe(true)
  await field.fill('Lora')
  await expect(page.locator('.fg-card')).toHaveCount(1)
  await expect.poll(nameInView).toBe(true)
})

test('at 390 the compare bar names every font when they fit', async ({ page }) => {
  watch(page, 'someone comparing two fonts on a phone')
  await phone(page, 390, 664)
  const bar = page.locator('.fg-compare-tray')
  await page.locator('.fg-card-compare').nth(0).tap()
  await page.locator('.fg-card-compare').nth(4).tap()
  await expect(bar.locator('.fg-compare-tray-all')).toBeVisible()
  await expect(bar.locator('.fg-compare-tray-nm')).toHaveText('Inter, Lora')
  await page.locator('.fg-card-compare').nth(3).tap()
  await expect(bar.locator('.fg-compare-tray-first')).toHaveText('Inter +2')
  await expect.poll(() => faults(bar)).toEqual([])
})

test('large text: leaving the search field does not move the page', async ({ page }) => {
  watch(page, 'someone searching with large text')
  await phone(page, 390, 664)
  await scaleText(page, 2)
  await expect(page.locator('.fg-page--large')).toBeVisible()
  const field = page.locator('.fg-search input')
  await field.tap()
  await field.fill('Lora')
  await expect(page.locator('.fg-card')).toHaveCount(1)
  await page.waitForTimeout(300)
  const top = () => page.locator('.fg-card').first().evaluate((el) => Math.round(el.getBoundingClientRect().top))
  const before = await top()
  await field.blur()
  await page.waitForTimeout(300)
  expect(Math.abs(await top() - before)).toBeLessThanOrEqual(1)
})

test('large text: closing the phone keyboard after a search does not move the page', async ({ page }) => {
  watch(page, 'someone searching a tall phone with large text')
  await phone(page, 390, 844)
  await scaleText(page, 2)
  await expect(page.locator('.fg-page--large')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 374 })
  const field = page.locator('.fg-search input')
  await field.tap()
  await field.fill('Lora')
  await expect(page.locator('.fg-card')).toHaveCount(1)
  await page.waitForTimeout(300)
  // With the keyboard up the page must still be long enough for the full window at this
  // scroll position, or the browser pulls the page back as the window grows.
  const place = () => page.evaluate(() => ({ y: Math.round(window.scrollY), page: document.documentElement.scrollHeight }))
  const before = await place()
  expect(before.y).toBeGreaterThan(100)
  expect(before.page).toBeGreaterThanOrEqual(before.y + 844)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  expect(Math.abs((await place()).y - before.y)).toBeLessThanOrEqual(1)
})

test.describe('with a keyboard at 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })

  test('Compare is one stop after the font just picked, and Escape goes back', async ({ page }) => {
    watch(page, 'someone comparing fonts by keyboard')
    await phone(page, 1440, 900)
    for (const n of [0, 1]) {
      await page.locator('.fg-card-compare').nth(n).focus()
      await page.keyboard.press('Enter')
    }
    await page.keyboard.press('Tab')
    const link = page.getByRole('button', { name: 'Go to compare' })
    await expect(link).toBeFocused()
    expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(36)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Compare 2', exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(link).toBeFocused()
  })
  const pickTwo = async (page) => {
    await phone(page, 1440, 900)
    for (const n of [0, 1]) {
      await page.locator('.fg-card-compare').nth(n).focus()
      await page.keyboard.press('Enter')
    }
  }

  test('closing the Compare window hands focus back to the Compare button', async ({ page }) => {
    watch(page, 'someone comparing fonts by keyboard')
    await pickTwo(page)
    const compare = page.getByRole('button', { name: 'Compare 2', exact: true })
    for (const close of ['Escape', 'cross']) {
      await compare.press('Enter')
      const dialog = page.getByRole('dialog', { name: /Comparing 2 typefaces/ })
      await expect(dialog).toBeVisible()
      if (close === 'Escape') await page.keyboard.press('Escape')
      else await dialog.getByRole('button', { name: 'Close the comparison' }).press('Enter')
      await expect(dialog).toBeHidden()
      await expect(compare).toBeFocused()
    }
  })

  test('removing fonts from the bar keeps the keyboard in the page', async ({ page }) => {
    watch(page, 'someone changing their picks by keyboard')
    await pickTwo(page)
    await page.getByRole('button', { name: 'Remove Inter from comparison' }).last().press('Enter')
    await expect(page.locator('.fg-compare-chip-x')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('.fg-compare-tray')).toBeHidden()
    await expect(page.locator('.fg-card-compare').nth(1)).toBeFocused()
  })

  test('a search that hides the last pick still offers the way to Compare', async ({ page }) => {
    watch(page, 'someone searching after picking two fonts')
    await pickTwo(page)
    await page.locator('.fg-search input').fill('Lora')
    await expect(page.locator('.fg-card')).toHaveCount(1)
    await page.locator('.fg-card-compare').focus()
    await page.keyboard.press('Tab')
    const link = page.getByRole('button', { name: 'Go to compare' })
    await expect(link).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Compare 2', exact: true })).toBeFocused()
  })
})

for (const width of [320, 360, 390]) {
  test(`the grid at ${width}: the small line stays clear of two-line names`, async ({ page }) => {
    watch(page, 'someone browsing fonts as tiles')
    await phone(page, width, 664)
    await page.getByRole('button', { name: /^Filters/ }).first().tap()
    await page.getByRole('button', { name: /grid/i }).first().tap()
    await page.keyboard.press('Escape')
    await expect(page.locator('.fg-grid--tiles .fg-card-name').nth(3)).toBeVisible()
    // MUTATION: show .fg-card-rank below 375px: the line takes three rows and meets the name.
    await expect.poll(() => page.locator('.fg-card').evaluateAll((cards) => cards.flatMap((card) => {
      const name = card.querySelector('.fg-card-name').getBoundingClientRect(), meta = card.querySelector('.fg-card-meta')
      const split = [...meta.querySelectorAll('.fg-card-part')].some((part) => new Set([...part.getClientRects()].map((r) => Math.round(r.top))).size > 1)
      return name.bottom > meta.getBoundingClientRect().top || split ? [card.innerText] : []
    }))).toEqual([])
  })
}

test('Clear inside Compare leaves the keyboard on a font in view', async ({ page }) => {
  watch(page, 'someone starting a comparison again by keyboard')
  await phone(page, 390, 400)
  await page.evaluate(() => window.scrollTo(0, 500))
  for (const n of [3, 4]) await page.locator('.fg-card-compare').nth(n).evaluate((el) => el.click())
  const y = await page.evaluate(() => window.scrollY)
  await page.getByRole('button', { name: 'Compare 2', exact: true }).press('Enter')
  await page.getByRole('dialog').getByRole('button', { name: 'Clear' }).press('Enter')
  await expect(page.locator('.fg-card-compare:focus')).toHaveCount(1)
  const box = await page.locator('.fg-card-compare:focus').boundingBox()
  expect(box.y).toBeGreaterThan(0)
  expect(box.y + box.height).toBeLessThan(400)
  expect(await page.evaluate(() => window.scrollY)).toBe(y)
})

test('at 320 the longest font name is whole in the bar pinned over its window', async ({ page }) => {
  watch(page, 'someone reading about a font with a long name')
  await page.setViewportSize({ width: 320, height: 600 })
  await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: [{ ...FONTS[0], family: 'Noto Sans Inscriptional Parthian' }] } }))
  await go(page, '/create/font-gallery')
  await page.locator('.fg-card-open').first().tap()
  await page.locator('.fgd-scroll').evaluate((el) => el.scrollTo(0, 500))
  await expect(page.locator('.fgd-strip.is-on')).toBeVisible()
  const over = await page.locator('.fgd-strip-name').evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight, el.offsetHeight - el.parentElement.clientHeight])
  for (const by of over) expect(by).toBeLessThanOrEqual(1)
})

test.describe('a long sentence at 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })

  test('fades at the row\u2019s edge, and short names do not', async ({ page }) => {
    watch(page, 'someone trying their own sentence')
    await phone(page, 1440, 900)
    const box = page.locator('.fg-card-preview').first()
    await expect(box).not.toHaveClass(/has-more/)
    await page.locator('.fg-preview-field input, input.fg-preview-field').first().fill('The quick brown fox jumps over the lazy dog while the band plays on into the night')
    await expect(box).toHaveClass(/has-more/)
    expect(await box.evaluate((el) => getComputedStyle(el).maskImage)).toContain('linear-gradient')
  })
})

for (const [width, height] of [[768, 1024], [1440, 900]]) {
  test.describe(`${width}x${height}, larger text on a wider screen`, () => {
    test.use({ viewport: { width, height }, isMobile: false, hasTouch: false })

    // MUTATION: drop `fg-page--large-wide` from the page's class in FontGallery.jsx.
    for (const times of [1.5, 2]) {
      test(`at ${times} times, rows, tiles and the font window read whole`, async ({ page }) => {
        watch(page, 'someone reading with larger text on a computer or tablet')
        await phone(page, width, height)
        const grid = page.getByRole('button', { name: /grid/i }).first()
        const rows = () => page.locator('.fg-card').evaluateAll((cards) => cards.flatMap((card) => {
          const at = (part) => card.querySelector(part)?.getBoundingClientRect()
          const name = at('.fg-card-name'), meta = at('.fg-card-meta'), box = card.getBoundingClientRect()
          const text = document.createRange()
          text.selectNodeContents(card.querySelector('.fg-card-name'))
          return name.bottom > meta.top || meta.bottom > box.bottom || text.getBoundingClientRect().right > box.right ? [card.innerText] : []
        }))
        await grid.click()
        await expect(page.locator('.fg-grid--tiles')).toBeVisible()
        await scaleText(page, times)
        await expect(page.locator('.fg-page--large-wide')).toBeVisible()
        await expect.poll(rows).toEqual([])

        // A new visit in the list view.
        await page.evaluate(() => localStorage.clear())
        await go(page, '/create/font-gallery')
        await expect(page.locator('.fg-grid:not(.fg-grid--tiles) .fg-card-open').first()).toBeVisible()
        await scaleText(page, times)
        await expect.poll(rows).toEqual([])

        await page.locator('.fg-card-open').first().click()
        await expect(page.locator('.fgd')).toBeVisible()
        await scaleText(page, times)
        expect(await page.locator('.fgd').evaluate((box) => {
          const edge = box.getBoundingClientRect()
          return [...box.querySelectorAll('.fgd-bar-row > *')].filter((el) => {
            const r = el.getBoundingClientRect()
            return r.right > edge.right || r.bottom > edge.bottom
          }).map((el) => el.textContent)
        })).toEqual([])
      })
    }
  })
}

test('at 320 with slightly larger text the Filters buttons keep a margin', async ({ page }) => {
  watch(page, 'someone narrowing the list on a small phone with larger text')
  // As long a list as the real one, so the button says "Show 1,933 families".
  const many = Array.from({ length: 1933 }, (_, n) => ({ ...FONTS[n % 5], family: n < 5 ? FONTS[n].family : `Family ${n}`, popularity: n }))
  await page.setViewportSize({ width: 320, height: 600 })
  await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: many } }))
  await go(page, '/create/font-gallery')
  await expect(page.locator('.fg-card-open').first()).toBeVisible()
  await scaleText(page, 1.15)
  await page.getByRole('button', { name: /^Filters/ }).first().tap()
  await scaleText(page, 1.15)
  await expect(async () => {
    for (const button of await page.locator('.fg-sheet-foot .fg-sheet-btn').all()) {
      const box = await button.boundingBox()
      expect(box.x).toBeGreaterThanOrEqual(12)
      expect(box.x + box.width).toBeLessThanOrEqual(308)
    }
  }).toPass()
})

test('at 320 the Filters buttons keep to one line', async ({ page }) => {
  watch(page, 'someone narrowing the list on a small phone')
  await phone(page, 320, 600)
  await page.getByRole('button', { name: /^Filters/ }).first().tap()
  // The sheet slides in, so the buttons are measured once they have settled.
  await expect(async () => {
    for (const button of await page.locator('.fg-sheet-foot .fg-sheet-btn').all()) {
      expect(await button.evaluate((el) => {
        const text = document.createRange()
        text.selectNodeContents(el)
        return new Set([...text.getClientRects()].map((line) => Math.round(line.top))).size
      })).toBe(1)
      await onScreen(page, button)
    }
  }).toPass()
})

test('at 320 and double size the font window shows its tabs without scrolling', async ({ page }) => {
  watch(page, 'someone reading about a font with double-size text')
  await page.setViewportSize({ width: 320, height: 664 })
  const subsets = ['cyrillic', 'cyrillic-ext', 'greek', 'greek-ext', 'latin', 'latin-ext', 'vietnamese']
  await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: [{ ...FONTS[0], subsets }] } }))
  await go(page, '/create/font-gallery')
  await expect(page.locator('.fg-card-open').first()).toBeVisible()
  await doubleText(page)
  await page.locator('.fg-card-open').first().tap()
  await doubleText(page)
  const [tab, foot] = [await page.getByRole('tab', { name: 'About' }).boundingBox(), await page.locator('.fgd-bar').boundingBox()]
  expect(tab.y + tab.height).toBeLessThanOrEqual(foot.y)
})

test.describe('768x1024, double-size text in the font window and the compare bar', () => {
  test.use({ viewport: { width: 768, height: 1024 }, isMobile: false, hasTouch: false })

  test('pairing names are whole, and every control stays inside the window', async ({ page }) => {
    watch(page, 'someone reading about a font with double-size text on a tablet')
    await phone(page, 768, 1024)
    await scaleText(page, 2)
    await page.locator('.fg-card-open').first().click()
    await expect(page.locator('.fgd-pair-name').first()).toBeAttached()
    await expect(page.locator('.fgd .ps-tog')).toBeAttached({ timeout: 15000 })
    await scaleText(page, 2)
    expect(await page.locator('.fgd-pair-name').evaluateAll((names) => names.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent))).toEqual([])
    expect(await page.locator('.fgd').evaluate((box) => {
      const edge = box.getBoundingClientRect().right
      return [...box.querySelectorAll('.fgd-pair-foot button, .ps-bar button')].filter((el) => el.getBoundingClientRect().right > edge).map((el) => el.textContent)
    })).toEqual([])
  })

  test('the compare bar shows both its lines', async ({ page }) => {
    watch(page, 'someone comparing fonts with double-size text on a tablet')
    await phone(page, 768, 1024)
    for (const n of [0, 1, 2]) await page.locator('.fg-card-compare').nth(n).click()
    await scaleText(page, 2)
    const bar = page.locator('.fg-compare-tray')
    await expect.poll(async () => {
      const box = await bar.boundingBox(), count = await bar.locator('.fg-compare-tray-ct').boundingBox()
      return box.y + box.height - (count.y + count.height)
    }).toBeGreaterThanOrEqual(4)
  })
})

test.describe('the grid at 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })

  test('the pick button\u2019s name opens inside its tile', async ({ page }) => {
    watch(page, 'someone wondering what the plus does')
    await phone(page, 1440, 900)
    await page.getByRole('button', { name: /grid/i }).first().click()
    const pick = page.locator('.fg-grid--tiles .fg-card-compare').first()
    await pick.hover()
    // The label hangs below the button, well inside the tile that clips it.
    expect(await pick.evaluate((el) => {
      const label = getComputedStyle(el, '::after'), box = el.getBoundingClientRect(), tile = el.closest('.fg-card').getBoundingClientRect()
      const top = box.top + parseFloat(label.top)
      return top > box.bottom && top + parseFloat(label.height) < tile.bottom && box.right - parseFloat(label.width) > tile.left
    })).toBe(true)
  })
})

test('Tab goes through every filter in the Filters sheet', async ({ page }) => {
  watch(page, 'someone using a keyboard with a phone or a narrow window')
  await phone(page, 390, 664)
  await page.getByRole('button', { name: /^Filters/ }).first().press('Enter')
  const field = page.locator('#fg-sheet-preview')
  const walk = async (key, steps) => {
    const groups = new Set()
    for (let i = 0; i < steps; i++) {
      await page.keyboard.press(key)
      groups.add(await page.evaluate(() => document.activeElement.closest('.fg-sheet-group')?.querySelector('.fg-sheet-k')?.textContent))
    }
    return groups
  }
  const all = (await page.locator('.fg-sheet-group:has(button, input) .fg-sheet-k').allTextContents())
  expect(all.length).toBeGreaterThanOrEqual(5)
  await expect(field).toBeVisible()
  expect([...await walk('Tab', 40)]).toEqual(expect.arrayContaining(all))
  expect([...await walk('Shift+Tab', 40)]).toEqual(expect.arrayContaining(all))

  // A tap on the field still shrinks the sheet, and Tab brings the filters back.
  await field.tap()
  await expect(page.locator('.fg-sheet-layer[data-typing]')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.locator('.fg-sheet-layer[data-typing]')).toHaveCount(0)
  expect(await page.evaluate(() => document.activeElement.closest('.fg-sheet-group') !== null)).toBe(true)
})
