// The one header, guarded at the source.
//
// PillNav is the only header on every page, the sales pages included.
// SpectrumNav survives as the name those pages import and only delegates to it.
// The contracts that CAN be read off the source are read here; the ones that
// need a browser live in tests/user-sim.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { stripCss, stripJs } from '../helpers/strip-comments.js'

const read = (p) => fs.readFileSync(path.join(process.cwd(), p), 'utf8')

const SPECTRUM_NAV = 'src/components/SpectrumNav.jsx'
const PILL_NAV = 'src/components/PillNav.jsx'
const THEME_CYCLE = 'src/components/nav/ThemeCycle.jsx'
const MENU_DESC = 'src/components/nav/menuDescription.js'
const GLOBAL_CSS = 'src/styles/global.css'
// The marketing chrome's sheet: SpectrumNav's rules live here, apart from
// global.css, so the marketing and app chromes stay separate.
const CHROME_CSS = 'src/styles/pages/spectrum-chrome.css'
// Both navs' rules, for the sweeps that hold the two to one standard.
const navCss = () => `${stripCss(read(GLOBAL_CSS))}\n${stripCss(read(CHROME_CSS))}`

const NAV_JS = [SPECTRUM_NAV, PILL_NAV, THEME_CYCLE]

test('NO NEW ORIGIN AND NO ICON FONT — Phosphor is ported, not linked', () => {
  // Spectrum draws its icons with `<span class="ph ph-x">` off a CDN. The app
  // ships every glyph inline and holds a no-new-origins rule on the first-paint
  // path, which the nav is on by definition: it is on every page.
  for (const file of NAV_JS) {
    const src = stripJs(read(file))
    assert.doesNotMatch(src, /https?:\/\//,
      `${file} names an external origin; the nav is on the first-paint path of every route`)
    // `ph ph-<name>` is the whole Phosphor contract, and it has to be matched as
    // that pair: `\bph\b` alone also hits `.pnav-search-ph`, the typed-placeholder
    // span, which is not an icon at all.
    assert.doesNotMatch(src, /\bph ph-/,
      `${file} uses a Phosphor icon-font class; port the glyph to inline SVG instead`)
    // Case-SENSITIVE, and `rel=` is required: `/<link\b/i` also matches react-router's
    // `<Link>`, which every nav in this app uses and which fetches nothing.
    assert.doesNotMatch(src, /@import|<link[^>]*\brel=/, `${file} pulls in a stylesheet`)
  }
  // And the glyphs it does need are really there, so this cannot pass by the
  // file having no icons at all.
  assert.ok((read(PILL_NAV).match(/<svg\b/g) || []).length >= 2,
    'PillNav should carry its ported glyphs as inline <svg>')
})

test('the accent stays swappable — no hardcoded brand blue anywhere in the nav', () => {
  // Premium theme templates work by moving --accent alone. A literal hex in a
  // nav rule is a paid feature quietly not working.
  const css = navCss()
  const navRules = css.split('\n').filter((l) => /^\.pnav[-{ .:[]/.test(l.trim()))
  assert.ok(navRules.length > 20, 'the nav rule sweep found almost nothing — it is not reading the nav')
  for (const rule of navRules) {
    assert.doesNotMatch(rule, /#(0F6FFF|6FA8FF|2A60E8)\b/i,
      `a nav rule hardcodes an accent blue instead of var(--accent): ${rule.slice(0, 110)}`)
  }
  for (const file of NAV_JS) {
    assert.doesNotMatch(stripJs(read(file)), /#(0F6FFF|6FA8FF|2A60E8)\b/i,
      `${file} hardcodes an accent blue`)
  }
  /* BOTH WORDMARKS NOW READ THE SAME DERIVED TOKEN, and that is the fix rather
   * than a relaxation.
   *
   * The app header's rule pinned `var(--accent)`, which measured 4.36:1 on the
   * light ground at 19px/600 — under AA on eleven route-and-width rows. The
   * comment that justified it claimed 19px counts as large text; it does not,
   * unless the weight is 700 or more, and that mistaken premise WAS the defect.
   *
   * It moved to `--accent-mid`, NOT `--accent-strong`, and the distinction is
   * load-bearing: `--accent-strong` is a per-theme literal that does not track
   * `--accent`, so a premium theme moving the accent alone would repaint the
   * wordmark's letters and strand the "4" on the old brand blue. `--accent-mid`
   * is color-mix()'d off `--accent`, which is what makes the derivation the
   * theme mechanism. The marketing wordmark already read it, so the two are now
   * one token instead of two that happened to look alike. */
    // The wordmark is now the monochrome SVG lockup (currentColor), so neither
  // nav carries an accent-coloured "4" any more.
  assert.ok(!/\.pnav-word-mark|\.spnav-word-mark/.test(css), 'a nav still styles the old text "4"')
})

test('every nav weight sits inside Geist\'s 300..700 axis', () => {
  // A weight outside the axis is clamped silently, so the page renders at a
  // weight nobody chose. hero-entrance.test.js sweeps all of src/styles; this
  // covers the nav's JSX, which that sweep does not reach.
  const css = navCss()
  const navWeights = css.split('\n')
    .filter((l) => /\.pnav[-{ .:[]/.test(l))
    .flatMap((l) => [...l.matchAll(/font-weight:\s*(\d{3})/g)].map((m) => Number(m[1])))
  assert.ok(navWeights.length > 5, 'no nav weights were read — the sweep is not reaching the rules')
  for (const w of navWeights) {
    assert.ok(w >= 300 && w <= 700, `nav weight ${w} is outside Geist's 300..700 axis and will be clamped`)
  }
})

test('every pnav animation has a reduced-motion companion', () => {
  // The header's motion is cancelled by the OS media query and by the stored
  // Settings choice (html[data-reduced-motion]). Both mechanisms must reach the
  // pnav rules.
  const css = stripCss(read(GLOBAL_CSS))
  const rm = css.split('\n').filter((l) => /\.pnav/.test(l) && /data-reduced-motion="true"/.test(l))
  assert.ok(rm.length >= 1, 'no pnav rule is switched off by html[data-reduced-motion="true"]')
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[^{]*\{[\s\S]*?\.pnav/,
    'no pnav rule sits under prefers-reduced-motion')
})

test('there is one header: SpectrumNav only delegates to PillNav', () => {
  const src = stripJs(read(SPECTRUM_NAV))
  assert.match(src, /import PillNav from '\.\/PillNav'/)
  assert.match(src, /return <PillNav \/>/)
  assert.doesNotMatch(src, /spnav-|useAuth|openLogin|NAV_SECTIONS/, 'SpectrumNav draws a header of its own again')
  assert.doesNotMatch(stripCss(read(CHROME_CSS)), /\.spnav-(?:burger|menu|quiet|search|phone)/,
    'the old spnav header rules are back')
})

test('neither nav renders menu descriptions, and neither carries a copy table', () => {
  // The app header draws one-line rows and the marketing menu no longer lists
  // tools, so the shared description helper has no consumer and was removed.
  // A description line coming back in either nav, or a local copy of the old
  // copy table, fails here.
  assert.ok(!fs.existsSync(MENU_DESC), `${MENU_DESC} is back with no consumer`)
  for (const file of [SPECTRUM_NAV, PILL_NAV]) {
    const src = stripJs(read(file))
    assert.doesNotMatch(src, /menuDescription|pnav-tool-desc/, `${file} renders tool descriptions again`)
    assert.doesNotMatch(src, /const MENU_TOOL_COPY/, `${file} carries a copy of the menu copy table`)
  }
})

test('Beta is not a second Soon, in the app header', () => {
  // One is "not yet", the other is "yes, with a stated limit". They share the
  // badge SHAPE and differ in colour, and a Soon tool can never also be Beta
  // because a tool the tree marks Soon is not mounted.
  // The index menu (MenuIndex, from 808bf20ff) draws both as a quiet `mx-tag` word after the name, so they share
  // the SHAPE and differ in the word and in what a screen reader hears; a Soon row announces "coming soon" and
  // only a row that is not Soon announces "beta".
  const src = stripJs(read('src/components/nav/MenuIndex.jsx'))
  assert.match(src, /\{row\.beta && <span className="mx-tag">Beta<\/span>\}/)
  assert.match(src, /\{row\.soon && <span className="mx-tag">Soon<\/span>\}/)
  assert.match(src, /aria-label=\{row\.soon \? `\$\{row\.label\} \(coming soon\)` : row\.beta \? `\$\{row\.label\} \(beta\)` : undefined\}/)
  const css = stripCss(read('src/styles/menu-stage.css'))
  // Quiet: the tag is set in the secondary text colour at 12px, never the row's own ink. A Soon row also dims
  // its whole name (data-soon), which a Beta row never does, so the two cannot read alike.
  assert.match(css, /\.mx-row \.mx-tag\{[^}]*font-size:12px[^}]*color:var\(--t2\)/)
  assert.match(css, /\.mx-row\[data-soon\]\{[^}]*color:var\(--t2\)/)
  assert.doesNotMatch(css, /\.mx-row:not\(\[data-soon\]\)[^{]*\{[^}]*color:var\(--t2\)/)
})

test('the header reads its destinations from data/navigation.js, not its own list', () => {
  const src = stripJs(read(PILL_NAV))
  assert.match(src, /NAV_DESTINATIONS/)
  assert.match(src, /resolveNavOwner\(location\.pathname\)/)
  assert.match(src, /aria-current=\{[^}]*owner[^}]*\}/)
})

test('signed out, Log in opens the sign-in dialog directly', () => {
  const src = stripJs(read(PILL_NAV))
  assert.match(src, /const startLogin = \(\) => \{ closeAll\(\); openLogin\(\) \}/)
  assert.match(src, /const startSignup = \(\) => \{ closeAll\(\); openLogin\(\{ signup: true \}\) \}/)
  assert.match(src, /onLogin: \(\) => \{ if \(menuOffline\.online\) startLogin\(\) \}/,
    'the signed-out header control no longer calls startLogin')
  assert.doesNotMatch(src, /Sign in|Sign up/, 'one wording: Log in')
})

test('the theme switch lives in the Account menu, not as a one-press cycle in the bar', () => {
  const src = stripJs(read(PILL_NAV))
  assert.match(src, /<ThemeChoice \/>/)
  assert.doesNotMatch(src, /ThemeCycle/, 'the one-press theme cycle is back in the header')
})

test('the search control names its shortcut by platform', () => {
  const src = stripJs(read(PILL_NAV))
  const actions = stripJs(read('src/components/nav/HeaderActions.jsx'))
  assert.match(actions, /Search tools and guides/, 'the pill\'s label is gone')
  const hint = stripJs(read('src/hooks/useShortcutHint.js'))
  assert.match(src, /const shortcut = useShortcutHint\(\)/)
  assert.match(hint, /apple \? '(?:⌘|\\u2318)K' : 'Ctrl K'/)
  assert.match(actions, /aria-keyshortcuts=\{search\.shortcut === 'Ctrl K' \? 'Control\+K' : 'Meta\+K'\}/)
  assert.match(hint, /useSyncExternalStore\(noopSubscribe, isApplePlatform, \(\) => false\)/)
  const bar = stripJs(read('src/components/HomeCommandBar.jsx'))
  assert.match(bar, /event\.key !== 'k' && event\.key !== 'K'/)
})

test('the preview hook is not in the shipped nav', () => {
  // The marketing nav was verified in a browser through a temporary
  // query-string mount. If that survives a commit it is an undocumented way to
  // swap the navigation on any route.
  assert.doesNotMatch(read(PILL_NAV), /TEMP-SPECTRUMNAV-PREVIEW|spectrumnav=1/,
    'the temporary preview hook is still in PillNav.jsx')
})
