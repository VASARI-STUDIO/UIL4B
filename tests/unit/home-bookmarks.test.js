// THE BOOKMARKS SECTION FROM 768px UP: SOURCE RULES, DATA RULES AND ITS LINES.
//
// The opening show must be driven only by the page's one autoplay owner, be over within five seconds
// (so it needs no pause button), and not run at all under reduced motion. The folder and tool data the names and links depend on must stay
// consistent. Phones have their own section and their own tests (home-phone.test.js).
//
// Each test names the mutation that makes it fail.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assertStripperWorks, read, stripComments } from './helpers/source-text.js'
import { LIVE_TOOLS, TOOL_COUNT } from '../../src/components/spectrum/spectrumFacts.js'
import { BOOKMARK_COUNT } from '../../src/components/home/bookmarkFolders.js'
import { CONTRAST_TEXT, FOLDERS, GROUPS, TOOLS } from '../../src/components/home/bookmarksData.js'
import { linePath, windowLine } from '../../src/components/home/bookmarkLines.js'
import { playedAt, viewAt } from '../../src/components/home/useGathered.js'

const VIEW = stripComments(read('src/components/home/HomeBookmarks.jsx'))
const PICTURES = stripComments(read('src/components/home/BookmarkTool.jsx'))

test('the stripper still works, so every source read below can be trusted', () => {
  assertStripperWorks(assert)
})

test('the opening show is driven by the autoplay owner, and nothing else watches the page for it', () => {
  // Mutation: delete the useAutoplaySlot call, or add an IntersectionObserver or a scroll listener.
  assert.match(VIEW, /useAutoplaySlot\('tour', stage\)/)
  assert.match(VIEW, /if \(!run \|\| !playing \|\| reduced \|\| view !== 'names'\) return undefined/)
  assert.doesNotMatch(VIEW, /IntersectionObserver|['"]scroll['"]|onScroll/)
})

test('the opening show is over within five seconds, so it needs no pause button', () => {
  // Mutation: add tools to SHOW, slow STEP_MS, or let the show go round again.
  const step = Number(VIEW.match(/STEP_MS = (\d+)/)[1])
  const tools = VIEW.match(/SHOW = \[([^\]]+)\]/)[1].split(',').length
  assert.ok(step * (tools - 1) + 260 < 5000)
  assert.match(VIEW, /if \(at === SHOW\.length - 1\) setRun\(false\)/)
  assert.equal(VIEW.match(/setRun\(true\)|<button/), null)
})

test('every folder holds as many bookmarks as it says, two to a tool', () => {
  // Mutation: add or drop a row in ITEMS, or change a count in bookmarkFolders.js.
  FOLDERS.forEach((f) => assert.equal(f.items.length, f.count, f.name))
  assert.equal(FOLDERS.reduce((n, f) => n + f.items.length, 0), BOOKMARK_COUNT)
  FOLDERS.forEach((f) => {
    for (let k = 0; k < f.items.length; k += 2) {
      assert.equal(f.items[k][1], f.items[k + 1]?.[1], `${f.items[k][0]} has no partner for the same tool`)
    }
  })
})

test('the app lists every tool outside beta, each with a route and a picture, and states no tool count', () => {
  // Mutation: add a tool to TOOL_ROWS that is not live, retire a live one, or drop a drawing.
  const nonBeta = LIVE_TOOLS.filter((t) => !t.beta)
  assert.equal(TOOLS.length, nonBeta.length)
  assert.equal(new Set(TOOLS.map((t) => t.id)).size, nonBeta.length)
  assert.equal(LIVE_TOOLS.length, TOOL_COUNT)
  assert.equal(GROUPS.length, FOLDERS.length)
  GROUPS.forEach((_, g) => assert.ok(TOOLS.some((t) => t.group === g), `group ${g} holds no tool`))
  TOOLS.forEach((t) => {
    assert.ok(t.href?.startsWith('/'), `${t.id} has no route`)
    assert.match(PICTURES, new RegExp(`\\n  ${t.key}: \\(`), `${t.id} has no picture`)
  })
  // The window leaves out beta tools, so a count here would disagree with /tools.
  assert.doesNotMatch(VIEW, /TOOLS\.length\b.{0,3}tools/)
})

test('the sample contrast reads 5.3', () => {
  // Mutation: change the foreground or background colour.
  assert.equal(CONTRAST_TEXT, '5.3')
})

test('the heading stands alone, with no sub-line under it', () => {
  // Mutation: put a line back between the heading and the stage.
  assert.match(VIEW, /Say goodbye to bookmark folders\.<\/h2>(\})?\s*<div\s+ref=\{setStage\}/)
})

// ── held still ──────────────────────────────────────────────────────────────

test('the held scroll shows the names first, then their run, then the list, and leaves the list up a while', () => {
  // Mutation: set off at once, or open the list right up to the end of the hold.
  const at = (p) => playedAt(p, 610, 340)
  assert.deepEqual([-1, 0, 0.05].map(at), [0, 0, 0])
  assert.deepEqual([0.8, 1, 2].map(at), [950, 950, 950])
  const all = [...Array(101).keys()].map((n) => at(n / 100))
  all.forEach((ms, i) => assert.ok(i === 0 || ms >= all[i - 1], `it goes back at ${i}%`))
  assert.deepEqual([0, 1, 609, 610, 950].map((ms) => viewAt(ms, 610)), ['names', 'going', 'going', 'app', 'app'])
})

for (const [part, sheet, last] of [['HomeBookmarks.jsx', 'home-bookmarks.css', [25 * 5 + 400, 330 + 280, 40 + 100]], ['phone/PhoneBookmarks.jsx', 'home-phone-bookmarks.css', [25 * 7 + 380, 360 + 260, 100]]]) {
  test(`${part} plays its movements for as long as its stylesheet draws them`, () => {
    const code = read(`src/components/home/${part}`)
    const css = read(`src/styles/pages/${sheet}`)
    const [run, open] = ['RUN_MS', 'OPEN_MS'].map((n) => Number(code.match(new RegExp(`${n} = (\\d+)`))[1]))
    // Mutation: change RUN_MS or OPEN_MS without the stylesheet's delays, and a name stops short of the app.
    assert.equal(run, Math.max(last[0], last[1]))
    assert.ok(open >= last[2])
    assert.ok(css.includes(` ${run}ms both paused`))
    assert.match(css, new RegExp(`(?:bm|phb)-open ${open}ms`))
  })
}

// ── the lines ───────────────────────────────────────────────────────────────

const nums = (d) => d.match(/-?[\d.]+/g).map(Number)
const at = { W: 1000, mid: 262, half: 150, tall: 368, side: 0, y: 40, row: -6.5, start: 180, bend: 220 }

test('a line leaves its name level, never doubles back, and ends at the app\'s edge', () => {
  // Mutation: swap `bend` and `start`, or end the curve at the middle of the stage.
  const [x0, y0, bend, c1, cy1, c2, cy2, x3, y3] = nums(linePath(at).d)
  assert.deepEqual([x0, y0, bend, cy1], [180, 40, 220, 40])
  assert.ok(x0 < bend && bend <= c1 && c1 <= c2 && c2 <= x3)
  assert.equal(x3, 350)
  assert.equal(cy2, y3)
  assert.equal(y3, 262 - 6.5 * 14)
})

test('on a narrow stage the lines fan out over the app\'s side, short of its corners', () => {
  // Mutation: use the wide spread at every width, or let it run past the corners.
  const last = (row, tall) => nums(linePath({ ...at, W: 720, half: 94, tall, row }).d).at(-1)
  assert.ok(last(6.5, 280) - last(-6.5, 280) > 13 * 14)
  for (const tall of [240, 280, 400]) assert.ok(last(6.5, tall) <= 262 + tall / 2 - 24, `${tall}px tall`)
})

test('the right side is the left side mirrored', () => {
  // Mutation: forget to mirror one of the x values.
  const l = nums(linePath(at).d)
  const r = nums(linePath({ ...at, side: 1 }).d)
  ;[0, 2, 3, 5, 7].forEach((i) => assert.equal(r[i], 1000 - l[i], `value ${i}`))
  ;[1, 4, 6, 8].forEach((i) => assert.equal(r[i], l[i], `value ${i}`))
})

test('no line is drawn beside the open window where there is no room for one', () => {
  // Mutation: remove the 72px check in windowLine.
  assert.equal(windowLine({ ...at, half: 440 }).d, null)
  assert.ok(windowLine({ ...at, half: 390 }).d)
})
