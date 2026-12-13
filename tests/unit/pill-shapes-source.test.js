// EVERY SEARCH BAR AND PILL TOOLBAR NAMES THE PILL IN ITS STYLESHEET.
//
// tests/user-sim/129-pill-shapes.spec.js measures the rendered shape on the
// pages it can reach. This reads the stylesheets, so it also covers the ones
// that sit behind a click or a sign-in (the account menu's theme tray, the
// admin search, the font browser), and it names the file and rule that regressed.
//
// For each selector below, every rule whose subject is that selector and that
// declares a corner radius must declare the pill token. Three readings are
// allowed and nothing else:
//   - var(--radius-pill) or 999px
//   - a library toolbar's 26px, which is what it steps down to when it wraps on a phone
//   - 0 on a tray whose own ground is dropped (background:none), because then the
//     pills inside carry the shape
// Each selector must also declare a radius somewhere, so a rename fails here
// instead of leaving the list guarding nothing.
import test from 'node:test'
import assert from 'node:assert/strict'
import { ALL_STYLESHEETS } from './appStylesheets.js'
import { stripCss } from '../helpers/strip-comments.js'

const TARGETS = [
  // search bars
  '.pnav-search-field', '.lbry-search', '.spm-ic-search', '.adm-search',
  // pill toolbars and segmented trays
  '.lbry-toolbar', '.lbry-filters', '.lbry-filter-ind', '.theme-seg',
  '.adm-tabs', '.fc-seg', '.fc-seg-opt',
  // The icon editor's segments (.ied-seg) are not listed: its board draws them as a tonal tray with
  // 12px corners, the same as the editor's other controls (see KEEP in app-buttons-shape.test.js).
]

/** Split a selector list on the commas that are not inside parentheses. */
function splitList(list) {
  const out = []
  let depth = 0
  let cur = ''
  for (const ch of list) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) { out.push(cur); cur = '' } else cur += ch
  }
  out.push(cur)
  return out
}

// The Discover/Learn index draws its search field as the index spec says: 520 x 44, raised --card
// fill, a 12px radius and an inset hairline instead of a border. Only the rules under this prefix in
// surface.css are exempt from the shared search-bar and pill readings; the test at the end of the
// search-bar block pins what that field is.
const INDEX_SEARCH = '.srf .lidx-tools .lbry-search'
const INDEX_SHEET = 'src/styles/pages/surface.css'
const isIndexSearch = (r) => r.file === INDEX_SHEET && r.selectors.every((s) => s === INDEX_SEARCH || s.startsWith(`${INDEX_SEARCH} `) || s.startsWith(`${INDEX_SEARCH}:`))

/** Drop :is()/:where()/:not() groups and state pseudo-classes so the subject is what is left. */
const subject = (sel) => sel.replace(/:(?:is|where|not)\([^)]*\)/g, '').trim().replace(/\s+/g, ' ')

const rules = ALL_STYLESHEETS.flatMap(({ file, css }) => {
  const text = stripCss(css)
  return [...text.matchAll(/([^{}@;]+)\{([^{}]*)\}/g)].map((m) => ({
    file,
    selectors: splitList(m[1]).map(subject),
    body: m[2],
  }))
})

const endsWithTarget = (sel, target) => {
  if (!sel.endsWith(target)) return false
  const before = sel[sel.length - target.length - 1]
  return before === undefined || /[\s>+~]/.test(before)
}

// ONE HEIGHT, ONE HAIRLINE, ONE FILL FOR EVERY SEARCH BAR.
//
// The header field, the library field (and its font-browser, srf and palette
// variants), the admin field and the /mobile mock all take their height from
// --search-h and their border and ground from the theme tokens. A rule that
// names one of these selectors may not set a height, border or ground of its own
// unless it is one of the readings below, so a page-level override that brings a
// second search height back fails here with the file named.
//   - height / min-height: var(--search-h); the collapsed header search is a 36px
//     icon button, so .pnav-search-field may also say 36px
//   - border: 1px solid var(--border); border-color: var(--border)
//   - background: var(--inp), or var(--bg-3) in a dark-only rule
//   - the V3 header search (.pnav-search-field in v3-shell.css only) is a
//     borderless L2 pill: border:0, background var(--v3-l2), 36px on desktop and
//     44px on the phone header. The V3 library search (.lbry-search in
//     library-v3.css only) is the same pill: its toolbar sets --search-h to 36px
//     on desktop and 44px on the phone. The rule file is part of the reading, so
//     the same declarations anywhere else still fail.
// Not in the family, so not listed: .hcmd-bar (the 60px hero command bar).
const SEARCH_BARS = ['.pnav-search-field', '.lbry-search', '.spm-ic-search', '.adm-search']
const declared = (body, prop) => {
  const m = body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`))
  return m ? m[1].trim().replace(/\s+/g, ' ') : null
}

test('--search-h is 44px, the touch floor', () => {
  const m = ALL_STYLESHEETS.map(({ css }) => stripCss(css).match(/--search-h\s*:\s*([^;}]+)/)).find(Boolean)
  assert.ok(m, '--search-h is not defined anywhere')
  assert.equal(m[1].trim(), '44px')
})

for (const target of SEARCH_BARS) {
  test(`${target} takes the shared search height, hairline and fill`, () => {
    const hits = rules.filter((r) => r.selectors.some((s) => endsWithTarget(s, target)) && !isIndexSearch(r))
    const sized = hits.filter((r) => declared(r.body, 'height') || declared(r.body, 'min-height'))
    assert.ok(sized.length > 0, `${target} sets no height: renamed, or the list is stale`)
    const bad = []
    const v3Header = (r) => (target === '.pnav-search-field' && r.file.endsWith('v3-shell.css'))
      || (target === '.lbry-search' && r.file.endsWith('library-v3.css'))
    for (const r of hits) {
      for (const prop of ['height', 'min-height']) {
        const v = declared(r.body, prop)
        if (v === null || v === 'var(--search-h)') continue
        if (target === '.pnav-search-field' && prop === 'height' && v === '36px') continue
        if (v3Header(r) && prop === 'height' && v === '44px') continue
        bad.push(`${r.file}: ${prop}:${v}`)
      }
      const border = declared(r.body, 'border')
      if (border !== null && border !== '1px solid var(--border)' && !(v3Header(r) && border === '0')) bad.push(`${r.file}: border:${border}`)
      const color = declared(r.body, 'border-color')
      if (color !== null && color !== 'var(--border)') bad.push(`${r.file}: border-color:${color}`)
      const ground = declared(r.body, 'background')
      // Dark --inp equals the toolbar card, so a dark-only rule may step up to
      // --bg-3, or to its V3 token --v3-l2.
      const darkStep = (ground === 'var(--bg-3)' || ground === 'var(--v3-l2)') && r.selectors.every((sel) => sel.startsWith('[data-theme="dark"]'))
      const v3Fill = v3Header(r) && ground === 'var(--v3-l2)'
      if (ground !== null && ground !== 'var(--inp)' && !darkStep && !v3Fill) bad.push(`${r.file}: background:${ground}`)
    }
    assert.deepEqual(bad, [], `${target} must use --search-h, 1px solid var(--border) and var(--inp) (V3 header: 36/44px, no border, var(--v3-l2))`)
  })
}

test('the index search field keeps its spec shape: 44px, 12px corners, raised fill, inset hairline, no border', () => {
  const own = rules.filter((r) => isIndexSearch(r) && r.selectors.includes(INDEX_SEARCH))
  assert.ok(own.length > 0, `${INDEX_SEARCH} has no rule in ${INDEX_SHEET}: renamed, or the exemption is stale`)
  const base = own.find((r) => declared(r.body, 'height'))
  assert.ok(base, 'the index search field sets no height')
  assert.equal(declared(base.body, 'height'), '44px')
  assert.equal(declared(base.body, 'border-radius'), '12px')
  assert.equal(declared(base.body, 'background'), 'var(--srf-raised)')
  assert.equal(declared(base.body, 'border'), '0')
  assert.match(declared(base.body, 'box-shadow') || '', /^inset 0 0 0 1px /)
})

// ONE TRAY TREATMENT: A HAIRLINE.
//
// The segmented trays and toolbars were a mix of painted-and-bordered and
// painted-and-borderless. Measured on 25 Oct 2026 the bordered ones were the
// large majority (the library and palette toolbars, the seed and format
// trays, the billing, SEO, admin, modal and icon-customiser trays, the file
// converter's; /plans' .pl-switch is a filled track with no hairline, and 129-pill-shapes
// measures its pill shape on the rendered page), so the borderless ones (.lbry-filters, .theme-seg, .ig-weight)
// took the hairline. Each tray below must declare a 1px hairline somewhere (a
// border, or the converter's inset ring).
const TRAYS = [
  '.lbry-toolbar', '.lbry-filters', '.theme-seg', '.ig-weight', '.adm-tabs',
  '.seo-seg', '.fc-seg',
]
for (const target of TRAYS) {
  test(`${target} carries the tray hairline`, () => {
    const hits = rules.filter((r) => r.selectors.some((s) => endsWithTarget(s, target)))
    assert.ok(hits.length > 0, `${target} has no rule: renamed, or the list is stale`)
    const hairline = hits.some((r) => /(?:^|;)\s*border\s*:\s*1px solid/.test(r.body) || /box-shadow\s*:\s*inset 0 0 0 1px/.test(r.body))
    assert.ok(hairline, `${target} declares no 1px hairline`)
  })
}

for (const target of TARGETS) {
  test(`${target} takes the pill radius wherever it sets one`, () => {
    const found = []
    for (const r of rules) {
      if (!r.selectors.some((s) => endsWithTarget(s, target)) || isIndexSearch(r)) continue
      const m = r.body.match(/(?:^|;)\s*border-radius\s*:\s*([^;]+)/)
      if (m) found.push({ file: r.file, value: m[1].trim(), body: r.body })
    }
    assert.ok(found.length > 0, `${target} declares no border-radius anywhere: renamed, or the list is stale`)
    const bad = found.filter(({ file, value, body }) => {
      if (/^(var\(--radius-pill\)|999px)$/.test(value)) return false
      if (target === '.lbry-toolbar' && value === '26px') return false
      // The V3 phone tray stacks the search over the switch, so it is a 24px card, not a pill.
      if (target === '.lbry-toolbar' && value === '24px' && file.endsWith('library-v3.css')) return false
      // Under a masthead the toolbar is the bottom half of one band: square top, 16px bottom corners.
      if (target === '.lbry-toolbar' && value === '0 0 16px 16px' && file.endsWith('library-flat-hero.css')) return false
      if (/^0(px)?$/.test(value) && /background\s*:\s*none/.test(body)) return false
      return true
    })
    assert.deepEqual(bad.map((b) => `${b.file}: border-radius:${b.value}`), [], `${target} must be a full pill`)
  })
}
