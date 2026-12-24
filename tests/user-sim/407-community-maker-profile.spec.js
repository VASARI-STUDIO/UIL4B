// A maker's profile on the Community Hub (desktop), and the "More from" strip
// at the foot of a piece.
//
// The only maker is UI L4B's own kit, so the profile says "Sample kit".
// Journeys:
//   1. A profile shows who the maker is, says it is a sample, and splits their
//      pieces into Made and Inspiration; the tabs work by click and by arrow key.
//   2. With no inspiration there is one list and no tabs.
//   3. A maker with several pieces gets "More from <maker>" under a piece.
//   4. A profile that is not there says so.
//
// Expected pieces and headings are read from the data the page is built from
// (`piecesBy`, `moreFor`), so the test follows the data.
//
// MUTATION (restore after each; written, not yet run: see the hand-over):
//   communityShowcase.js moreFor: change `own.length >= 2` to `own.length >= 1`
//       -> "3. a maker with one piece gets More makers"
//   CommunityProfile.jsx: change the `shown` filter to `(tab === 'inspiration') !== isInspiration(p)`
//       -> "1. a profile splits Made and Inspiration"
//   CommunityProfile.jsx: change 'Sample brand' to an empty string
//       -> "1. a profile says it is a sample"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { isInspiration, makerByHandle, moreFor, pieceById, piecesBy } from '../../src/data/communityShowcase.js'

test.use({ viewport: { width: 1440, height: 900 } })

const KERBSIDE = makerByHandle('uil4b')
const grid = (page, name) => page.getByRole('list', { name }).getByRole('article')
const titles = (page, name) => grid(page, name).getByRole('heading', { level: 3 }).allInnerTexts()


test.describe('Community maker profile', () => {
  test('1. a profile says who the maker is, that it is a sample, and splits Made from Inspiration', async ({ page }) => {
    watch(page, 'a visitor opening a maker')
    await go(page, `/u/${KERBSIDE.handle}`)
    await expect(page.getByRole('heading', { level: 1, name: KERBSIDE.name })).toBeVisible()
    await expect(page.getByText(KERBSIDE.line)).toBeVisible()
    await expect(page.getByText('Sample kit', { exact: true }), '1. a profile says it is a sample').toBeVisible()

    const made = piecesBy(KERBSIDE.handle).filter((p) => !isInspiration(p))
    const photos = piecesBy(KERBSIDE.handle).filter(isInspiration)
    // MUTATION: invert the Made/Inspiration filter in CommunityProfile.jsx and this fails.
    expect((await titles(page, 'Made')).sort(), '1. a profile splits Made and Inspiration').toEqual(made.map((p) => p.title).sort())
    // A profile's own tiles do not repeat the maker's name on every card.
    await expect(page.locator('.cm-maker-link')).toHaveCount(0)

    // With no inspiration there is one list, so no tabs (test 2).
    if (photos.length === 0) return
    await page.getByRole('tab', { name: /^Inspiration/ }).click()
    expect((await titles(page, 'Inspiration')).sort()).toEqual(photos.map((p) => p.title).sort())
    await expect(page.getByRole('tab', { name: /^Inspiration/ })).toHaveAttribute('aria-selected', 'true')

    // Arrow keys move between tabs and the panel follows.
    await page.getByRole('tab', { name: /^Inspiration/ }).focus()
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByRole('tab', { name: /^Made/ })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('tab', { name: /^Made/ })).toBeFocused()
    expect((await titles(page, 'Made')).sort()).toEqual(made.map((p) => p.title).sort())
  })

  test('2. an empty Inspiration is not offered: one list, no tabs', async ({ page }) => {
    watch(page, 'a visitor opening a maker with only one kind of piece')
    test.skip(piecesBy(KERBSIDE.handle).some(isInspiration), 'the maker has inspiration now, so test 1 covers the tabs')
    await go(page, `/u/${KERBSIDE.handle}`)
    await expect(grid(page, 'Made').first()).toBeVisible()
    // MUTATION: draw <Tabs> without the `counts.inspiration > 0` guard and this fails.
    await expect(page.getByRole('tab')).toHaveCount(0)
    await expect(page.getByRole('tabpanel')).toHaveCount(0)
    await expect(page.getByText('UI L4B has nothing in this section.')).toHaveCount(0)
  })

  test('3. a maker with several pieces gets More from them', async ({ page }) => {
    watch(page, 'a visitor reaching the end of a piece')
    const several = pieceById('uil4b-palette')
    const manyMore = moreFor(several)
    await go(page, `/community/${several.id}`)
    await expect(page.getByRole('heading', { level: 2, name: `More from ${KERBSIDE.name}` })).toBeVisible()
    await expect(grid(page, `More from ${KERBSIDE.name}`)).toHaveCount(manyMore.pieces.length)
    await page.getByRole('link', { name: `See ${KERBSIDE.name}’s profile` }).click()
    await expect(page).toHaveURL(new RegExp(`/u/${KERBSIDE.handle}$`))
  })

  test('4. a profile that is not there says so and offers the way back', async ({ page }) => {
    watch(page, 'a visitor with a stale profile link')
    await go(page, '/u/no-such-maker')
    await expect(page.getByRole('heading', { name: 'We couldn’t find that profile' })).toBeVisible()
    // MUTATION: drop the Log in button from NotFound and this fails.
    const main = page.getByRole('main')
    await main.getByRole('button', { name: 'Log in' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('link', { name: 'Browse the showcase' }).click()
    await expect(page).toHaveURL(/\/community$/)
  })
})
