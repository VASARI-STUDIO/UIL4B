// THE HOMEPAGE'S PHONE SECTIONS (src/components/home/phone): what they claim is true, and what they
// promise a thumb, a keyboard and a screen reader stays in the source.
//
// Each test names the mutation that makes it fail.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { read, stripComments } from './helpers/source-text.js'
import { DOT_ON_LIGHT, MARKS } from '../../src/components/home/bookmarkMarks.js'
import { DOT, TOOLS, bookmarksOf, contrastRatio } from '../../src/components/home/bookmarksData.js'
import { BOOKMARK_COUNT } from '../../src/components/home/bookmarkFolders.js'
import { LIVE_TOOLS, route } from '../../src/components/spectrum/spectrumFacts.js'

const PHONE = 'src/components/home/phone/'
const BOOK = stripComments(read(`${PHONE}PhoneBookmarks.jsx`))
const PLANS = stripComments(read(`${PHONE}PhonePlans.jsx`))
const PAGE = stripComments(read('src/pages/Spectrum.jsx'))
const FOLD = stripComments(read('src/components/spectrum/FooterFold.jsx'))

test('every bookmark names a job and links to a live tool that does it', () => {
  // Mutation: drop a row from bookmarksData.js, or point one at a tool that is not live.
  assert.equal(MARKS.length, BOOKMARK_COUNT)
  assert.equal(new Set(MARKS.map((m) => m.title)).size, MARKS.length, 'two bookmarks share a name')
  for (const m of MARKS) {
    const tool = LIVE_TOOLS.find((t) => t.label === m.tool)
    assert.ok(tool, `${m.title} names ${m.tool}, which is not live`)
    assert.equal(m.href, route(tool.id), `${m.title} goes somewhere else`)
  }
  // Palette ranks nothing by trend. Mutation: remove the NAMED entry.
  assert.ok(!MARKS.some((m) => /trend/i.test(m.title)), 'a bookmark promises trends no tool shows')
  assert.equal(TOOLS.reduce((n, _, j) => n + bookmarksOf(j).length, 0), MARKS.length)
})

test('a bookmark name reads on both pages', () => {
  // Mutation: lighten a DOT_ON_LIGHT colour, or darken a DOT.
  DOT.forEach((c) => assert.ok(contrastRatio(c, '#060607') >= 4.5, `${c} on the dark page`))
  DOT_ON_LIGHT.forEach((c) => {
    assert.ok(contrastRatio(c, '#F5F5F2') >= 4.5, `${c} on the light page`)
    assert.ok(contrastRatio(c, '#FFFFFF') >= 4.5, `white on ${c}`)
  })
})

test('the strip never blocks a scroll, and has a keyboard and a screen reader path', () => {
  // Mutation: `touch-action: none` on the strip, or a preventDefault in its handlers.
  assert.match(read('src/styles/pages/home-phone-bookmarks.css'), /\.phb-strip \{[^}]*touch-action: pan-y;/)
  assert.doesNotMatch(BOOK, /preventDefault|['"](?:touchmove|wheel|scroll)['"]/)
  // Mutation: drop the slider, its spoken value, or the list.
  assert.match(BOOK, /type="range"[\s\S]*aria-valuetext=/)
  assert.match(BOOK, /<ul className="sr-only">[\s\S]*MARKS\.map/)
  // Mutation: let the opening show run with reduced motion, or after somebody has taken over.
  assert.match(BOOK, /if \(!playing \|\| reduced \|\| took\.current/)
})

test('the plans table types no limit and no price', () => {
  // Mutation: write 'All 14', '30' or 'US$4' into ROWS or the head.
  assert.doesNotMatch(PLANS, /'(?:All )?\d+'|US\$/)
  for (const source of ['TOOL_COUNT', 'THEME_FACTS.count', 'FREE_SAVE_LIMITS.projects', 'AI_LIMITS.pro.daily', 'COLOUR_SYSTEMS.length', 'planPriceFacts', 'freePrice()']) {
    assert.ok(PLANS.includes(source), `the plans no longer read ${source}`)
  }
})

test('a phone loads its own sections, under the same ids and headings', () => {
  // Mutation: mount a wide section on a phone, or rename a heading.
  for (const name of ['PhoneBookmarks', 'PhoneTools', 'PhoneExports', 'PhoneKits', 'PhonePlans']) {
    assert.match(PAGE, new RegExp(`phone \\? <${name} />`), name)
  }
  const has = (file, id) => assert.match(stripComments(read(`${PHONE}${file}.jsx`)), new RegExp(`<h2[^>]*id="${id}"[^>]*tabIndex=\\{-1\\}`), `${file} lost #${id}`)
  has('PhoneBookmarks', 'bm-h'); has('PhoneTools', 'try-h'); has('PhoneExports', 'exports-h'); has('PhoneKits', 'examples-h'); has('PhonePlans', 'plans-h')
})

test('the folded footer keeps every link the columns have', () => {
  // Mutation: drop a list, or filter a path out of a row without putting it in another.
  for (const list of ['tools', 'learn', 'product', 'support', 'legal']) assert.match(FOLD, new RegExp(`\\b${list}\\b[,.)\\]]`))
  assert.match(FOLD, /not\(learn, '\/community'\)[\s\S]*at\(learn, '\/community'\)/)
  assert.match(FOLD, /at\(support, '\/feedback'\)[\s\S]*not\(support, '\/feedback'\)/)
  assert.match(FOLD, /'\/compare\/'/)
  assert.match(FOLD, /at\(product, '\/discover', '\/roadmap'\)/)
  assert.match(FOLD, /at\(product, '\/plans'\)/)
})
