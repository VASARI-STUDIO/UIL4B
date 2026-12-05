// THE THINGS THE SPECTRUM PAGE MUST NOT LOSE.
//
// Three properties, each of which has cost this repository something before:
//
//   1. THE ABOUT NOTE STAYS REACHABLE, and stays opt-in. The whole design of
//      FounderNote.jsx is that it never opens itself, and the footer is where
//      it is reached. Spectrum ships its own footer, so the note has to be
//      carried across rather than inherited.
//   2. NOTHING IS DROPPED FROM THE FOOTER. Spectrum's footer is the only footer
//      on the site (the retired AppFooter's links were folded into it), and a footer link is functionality: the redesign must not
//      remove any functionality of the app.
//   3. THE REDUCED-MOTION COMPANIONS AND THE VISIBLE RESTING STATE SURVIVE. A
//      word reveal is a transform that hides text, and `useReveal`'s own comment
//      records the last time a reveal with a hidden resting state shipped: /learn
//      met a motion-off visitor with 1,659 characters of invisible copy.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { assertStripperWorks, read, stripComments } from './helpers/source-text.js'

import { EX_FILES, ICONS, IMG_MODES } from '../../src/components/spectrum/spectrumKit.js'
import { PH_REGULAR } from '../../src/components/spectrum/phosphorRegular.js'
import { PH_WEIGHTS } from '../../src/components/spectrum/phosphorWeights.js'
import { CREATE_GROUPS, categoryDestination } from '../../src/data/toolTree.js'
// WHERE THE SHEET IS TODAY, FOUND RATHER THAN TYPED.
// It sits in `styles/deferred/` while the old Home page is still routed (see the
// long note on the import in Spectrum.jsx) and moves to `styles/pages/` on the
// commit that makes Spectrum the front door. Both are legitimate; a test that
// pinned one of them would go red on a move that is not a defect. It throws if
// the sheet is in NEITHER place, which is the only state that is actually wrong.
const SPECTRUM_CSS_PATH = ['src/styles/deferred/spectrum.css', 'src/styles/pages/spectrum.css']
  .find((p) => fs.existsSync(p))
if (!SPECTRUM_CSS_PATH) throw new Error('spectrum.css is in neither src/styles/deferred/ nor src/styles/pages/')

const PAGE = stripComments(read('src/pages/Spectrum.jsx'))
// The page with each mounted homepage section (`<HomeX />`) replaced by its own
// source, so ids that a section renders itself are read in page order.
const MOUNTED = PAGE.replace(/<(Home[A-Z]\w*)\b[^>]*\/>/g, (tag, name) => {
  const file = `src/components/home/${name}.jsx`
  return fs.existsSync(file) ? stripComments(read(file)) : tag
})
const FOOTER = stripComments(read('src/components/spectrum/SpectrumFooter.jsx'))
const WORDS = stripComments(read('src/components/spectrum/SpectrumWords.jsx'))
// Comments stripped first — see the note in spectrum-truth.test.js. The header
// of spectrum.css quotes the very strings these tests ban.
const CSS = read(SPECTRUM_CSS_PATH).replace(/\/\*[\s\S]*?\*\//g, '')
const SOURCES = {
  'src/pages/Spectrum.jsx': PAGE,
  'src/components/spectrum/SpectrumFooter.jsx': FOOTER,
  'src/components/spectrum/SpectrumWords.jsx': WORDS,
  'src/components/spectrum/SpectrumRamp.jsx': stripComments(read('src/components/spectrum/SpectrumRamp.jsx')),
  'src/components/spectrum/SpectrumIcon.jsx': stripComments(read('src/components/spectrum/SpectrumIcon.jsx')),
  'src/components/spectrum/SpectrumSearch.jsx': stripComments(read('src/components/spectrum/SpectrumSearch.jsx')),
  'src/components/spectrum/PhIcon.jsx': stripComments(read('src/components/spectrum/PhIcon.jsx')),
  'src/components/spectrum/OpenPill.jsx': stripComments(read('src/components/spectrum/OpenPill.jsx')),
  'src/components/home/HomeProof.jsx': stripComments(read('src/components/home/HomeProof.jsx')),
}

test('the stripper still works, so every source read below can be trusted', () => {
  assertStripperWorks(assert)
})

/* ── 1. the about note ─────────────────────────────────────────────────── */

test('the Spectrum footer carries the founder\'s note', () => {
  assert.ok(FOOTER.includes("from '../FounderNote'"),
    'SpectrumFooter.jsx no longer imports FounderNote. His "little about message" is an open '
    + 'founder ask and this footer is the only footer on the site, so dropping it removes '
    + 'the only way to reach it from any page.')
  assert.ok(/<FounderNote\s*\/>/.test(FOOTER),
    'SpectrumFooter.jsx imports FounderNote but never renders it')
})

test('nothing on this page opens the founder\'s note by itself', () => {
  // The note is opt-in BY CONSTRUCTION — it owns its own `open` state and
  // exposes no way in from outside. This check is the guard against the
  // temptation that the front door creates: a timer, a scroll depth, a
  // first-visit flag. Any of those would rebuild a welcome popup, which this
  // note deliberately is not.
  for (const [file, src] of Object.entries(SOURCES)) {
    assert.ok(!/FounderNote[^>]*\bopen\b/.test(src),
      `${file} passes an \`open\` prop to FounderNote. It has none, and adding one turns an `
      + 'opt-in note into the popup he declined.')
  }
  const note = stripComments(read('src/components/FounderNote.jsx'))
  // POSITIVE CONTROL on the component itself: it still defaults to closed and
  // still has no storage, so "it cannot open itself" is a fact and not a hope.
  assert.ok(note.includes('useState(false)'), 'FounderNote no longer starts closed')
  assert.ok(!/localStorage|sessionStorage/.test(note),
    'FounderNote has grown a "seen" flag, which is the first step back toward the popup')
})

/* ── 2. footer parity ──────────────────────────────────────────────────────── */

// Every destination a footer can actually reach: the literal `to="/x"` links,
// the `['/x', 'Label']` rows, AND the Create rows, which name a CREATE_GROUPS id
// rather than a URL and resolve through `categoryDestination()`.
//
// THE ID RESOLUTION IS NOT A CONVENIENCE. Reading only the literals is how this
// check failed on its first run: it reported that the Spectrum footer had "lost"
// /create/color, which the Spectrum footer reaches perfectly well — through
// `['colour', 'Colour systems']`. An extractor that cannot see a derived route
// would push an author back toward typing routes out, which is the opposite of
// what the other test in this pair asks for.
function destinations(src) {
  const out = new Set()
  for (const m of src.matchAll(/to="(\/[^"]*)"/g)) out.add(m[1])
  for (const m of src.matchAll(/\['(\/[^']*)',/g)) out.add(m[1])
  const groupIds = new Set(CREATE_GROUPS.map((g) => g.id))
  for (const m of src.matchAll(/\['([a-z-]+)', '[^']*'\]/g)) {
    if (groupIds.has(m[1])) out.add(categoryDestination(m[1]))
  }
  return out
}

// The retired AppFooter's destinations, kept as a floor now that the file is gone: this footer is
// the only one on the site, so losing any of them loses it for every page.
const FOOTER_MUST_REACH = ['/learn/help', '/info', '/feedback', '/privacy', '/terms', '/credits']

test('the Spectrum footer keeps every destination the old app footer reached', () => {
  const mine = destinations(FOOTER)
  // POSITIVE CONTROL: the extractor found a real footer, not an empty set.
  assert.ok(mine.size >= 8, `only ${mine.size} destinations found in SpectrumFooter.jsx — the extractor is blind`)
  const missing = FOOTER_MUST_REACH.filter((route) => !mine.has(route))
  assert.deepEqual(missing, [],
    `SpectrumFooter.jsx has lost ${missing.join(', ')}. It is the only footer on the site, `
    + 'so a destination it drops is a destination no page can reach from its foot.')
})

test('the Spectrum footer reads its Create destinations from the tool tree', () => {
  assert.ok(FOOTER.includes('categoryDestination('),
    'SpectrumFooter.jsx types its Create routes. the old footer\'s own comment recorded the trap: '
    + '"Imagery" pointed at /create/imagery, a category home with no screen of its own.')
  assert.ok(!/to="\/create\//.test(FOOTER),
    'SpectrumFooter.jsx carries a literal /create/ route again')
})

test('the founder attribution and the year survive', () => {
  assert.ok(FOOTER.includes('Built in Brisbane by'), 'the Brisbane attribution is gone from the Spectrum footer')
  assert.ok(FOOTER.includes('dylan-coleman.com'), 'the founder portfolio link is gone')
  assert.ok(FOOTER.includes('getFullYear()'), 'the copyright year is typed rather than computed')
  assert.ok(FOOTER.includes('rel="noopener noreferrer"'), 'the external attribution link has lost rel="noopener noreferrer"')
})

/* ── 3. motion, and text that is readable without it ───────────────────────── */

test('the word reveal has a visible resting state', () => {
  // THE WHOLE POINT. `.sp-w` must carry no transform of its own — the movement
  // is a keyframe animation that only exists under `.is-in`. Anything else and
  // the headline is invisible in the prerendered shell and invisible with motion
  // off.
  const resting = /\.sp-w\s*\{([^}]*)\}/.exec(CSS)
  assert.ok(resting, 'spectrum.css no longer declares .sp-w')
  assert.ok(!/transform\s*:\s*translate/i.test(resting[1]),
    `.sp-w rests at "${resting[1].trim()}" — a transform in the RESTING state means the headline `
    + 'is hidden until JavaScript runs. The movement belongs in the keyframes, under .is-in.')
  assert.ok(/@keyframes\s+sp-word-up/.test(CSS), 'the word-reveal keyframes are gone')
  assert.ok(/\.is-in \.sp-w\s*\{[^}]*animation:\s*sp-word-up/.test(CSS),
    'the word reveal is no longer driven by .is-in')
})

test('the hero does not wait on a scroll observer to become visible', () => {
  // `[data-reveal]` starts at opacity:0 in global.css. On the fold that would
  // blank the largest paint of the prerendered shell until hydration.
  const HERO = stripComments(read('src/components/home/HomeHero.jsx'))
  assert.ok(PAGE.includes('<HomeHero />'), 'the landing no longer renders HomeHero')
  assert.ok(/<section\s[^>]*id="top"/.test(HERO), 'the hero block is no longer the #top section')
  assert.ok(!HERO.includes('data-reveal'), 'the hero block has grown a data-reveal attribute')
})

test('every moving thing has a reduced-motion companion, under both spellings', () => {
  // The app has TWO inputs and global.css encodes their precedence. A sheet that
  // answers only the media query disagrees with the stylesheet for anyone who
  // set the preference in Settings.
  assert.ok(CSS.includes('html[data-reduced-motion="true"]'),
    'spectrum.css has no companion for the Settings choice (html[data-reduced-motion="true"])')
  assert.ok(CSS.includes('@media (prefers-reduced-motion: reduce)'),
    'spectrum.css has no companion for the OS preference')
  assert.ok(CSS.includes('html:not([data-reduced-motion="false"])'),
    'the media-query companion is not scoped to visitors who have made no choice, so it would '
    + 'override somebody who deliberately turned motion ON')

  // Every animated property this sheet introduces must appear in the
  // reduced-motion blocks. Read the class names out of the block itself so
  // adding a moving element and forgetting its companion fails here.
  //
  // Anchored on the first reduced-motion SELECTOR, not on a comment heading:
  // comments are stripped above, and anchoring on prose was how this check
  // first reported a false failure against a sheet that had every companion.
  const start = CSS.indexOf('html[data-reduced-motion="true"]')
  assert.ok(start > -1, 'spectrum.css has no reduced-motion block at all')
  const blocks = CSS.slice(start)
  for (const cls of ['.sp-w', '.sp-ramp-bar', '.sp-pill-icon']) {
    assert.ok(blocks.includes(cls),
      `${cls} moves but is not named in spectrum.css's reduced-motion blocks`)
  }
})

test('the scroll-linked hue rotation stops under reduced motion', () => {
  const ramp = SOURCES['src/components/spectrum/SpectrumRamp.jsx']
  assert.ok(ramp.includes('prefersReducedMotion()'),
    'SpectrumRamp.jsx no longer checks reduced motion before attaching its scroll listener')
  assert.ok(/if \(prefersReducedMotion\(\)\) return undefined/.test(ramp),
    'SpectrumRamp.jsx checks reduced motion but does not return before adding the listener')
  assert.ok(ramp.includes("{ passive: true }"),
    'the ramp scroll listener is no longer passive, which blocks scrolling on touch')
})

/* ── no new origins ────────────────────────────────────────────────────────── */

test('the page adds no third-party origin', () => {
  // The design pulls FIVE Phosphor weight stylesheets and four Google Fonts
  // stylesheets from two CDNs in its <helmet>. index.html self-hosts the type
  // system precisely to avoid that, and the icons are inline SVG here.
  for (const [file, src] of Object.entries(SOURCES)) {
    for (const origin of ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com', 'unpkg.com']) {
      assert.ok(!src.includes(origin), `${file} fetches from ${origin}`)
    }
    assert.ok(!/class(?:Name)?="ph[ -]/.test(src), `${file} uses a Phosphor icon-font class`)
  }
  for (const origin of ['cdn.jsdelivr.net', 'fonts.googleapis.com', '@import url(http']) {
    assert.ok(!CSS.includes(origin), `spectrum.css fetches from ${origin}`)
  }
})

test('every glyph the page asks for is one the page ships', () => {
  // The landing's glyphs are real Phosphor paths now
  // (phosphorRegular.js, generated), drawn by PhIcon; SpectrumIcon still draws
  // the terms rows' arrow and the footer's. Either component renders NOTHING for
  // an unknown name, so a typo is silently invisible — this is what catches it.
  const asked = new Set()
  for (const [, src] of Object.entries(SOURCES)) {
    for (const m of src.matchAll(/PhIcon name="([^"]+)"/g)) asked.add(m[1])
  }
  // The homepage sections and the try tools draw with PhIcon too: a literal name, or a
  // conditional whose quoted branches are the names (`name={picked ? 'check' : 'plus'}`).
  const homeFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (
    e.isDirectory() ? homeFiles(`${dir}/${e.name}`) : e.name.endsWith('.jsx') ? [`${dir}/${e.name}`] : []
  ))
  for (const file of homeFiles('src/components/home')) {
    for (const m of stripComments(read(file)).matchAll(/PhIcon name=(?:"([^"]+)"|\{([^}]*)\})/g)) {
      if (m[1]) asked.add(m[1])
      else for (const q of m[2].matchAll(/'([^']+)'/g)) asked.add(q[1])
    }
  }
  // The tables the windows draw their icons from, checked the same way.
  for (const [, , icon] of IMG_MODES) if (icon) asked.add(icon)
  for (const [icon] of EX_FILES) asked.add(icon)
  for (const [slug] of ICONS) asked.add(slug)
  assert.ok(asked.size >= 30, `only ${asked.size} glyph names found — the extractor is blind`)
  const missing = [...asked].filter((n) => !PH_REGULAR[n])
  assert.deepEqual(missing, [], `PhIcon is asked for ${missing.join(', ')}, which phosphorRegular.js does not carry`)

  // The Icon panel's other four weights exist for every glyph it offers, so
  // picking Thin or Fill can never draw an empty tile.
  for (const w of ['thin', 'light', 'bold', 'fill']) {
    const gone = ICONS.filter(([slug]) => !PH_WEIGHTS[w][slug]).map(([slug]) => slug)
    assert.deepEqual(gone, [], `phosphorWeights.js has no ${w} for ${gone.join(', ')}`)
  }

  const iconSrc = SOURCES['src/components/spectrum/SpectrumIcon.jsx']
  const table = /const GLYPHS = \{([\s\S]*?)\n\}/.exec(iconSrc)
  assert.ok(table, 'SpectrumIcon.jsx no longer declares a GLYPHS table; the extractor is blind')
  const drawn = [...table[1].matchAll(/^ {2}'?([a-z-]+)'?:/gm)].map((m) => m[1])
  // The landing and its footer draw with PhIcon / PhGlyph now; SpectrumIcon's
  // callers are the reading pages, so those are read as well.
  const spCallers = ['src/pages/DesignPrinciples.jsx', 'src/pages/HelpCentre.jsx', 'src/pages/InfoCentre.jsx']
    .map((p) => stripComments(read(p)))
  const spAsked = new Set()
  for (const src of [...Object.values(SOURCES), ...spCallers]) {
    for (const m of src.matchAll(/SpectrumIcon name="([^"]+)"/g)) spAsked.add(m[1])
  }
  assert.ok(spAsked.size >= 1, 'no SpectrumIcon name found — the extractor is blind')
  const spMissing = [...spAsked].filter((n) => !drawn.includes(n))
  assert.deepEqual(spMissing, [], `SpectrumIcon is asked for ${spMissing.join(', ')} and draws none of them`)
})

test('the split headline keeps one readable sentence for assistive tech', () => {
  assert.ok(WORDS.includes('className="sr-only"'),
    'SpectrumWords no longer carries the whole sentence in a visually-hidden span, so a screen '
    + 'reader gets the headline one word at a time')
  assert.ok(WORDS.includes('aria-hidden="true"'),
    'the visible word split is no longer aria-hidden, so the headline is announced twice')
})

test('the landing frame: anchors in order, one banner, one main, one footer, no reveal, and pricing is not on it', () => {
  // The plan comparison and FAQ live on /plans. The landing is the hero, then
  // bookmarks, try, exports, examples, proof, plans and the final call. Each
  // section's own content is asserted by the test for that section.
  const ids = [...MOUNTED.matchAll(/<(?:section|div)\s+id="([a-z]+)"/g)].map((m) => m[1])
  assert.deepEqual(ids, ['top', 'bookmarks', 'try', 'exports', 'examples', 'proof', 'plans', 'start'],
    'the landing sections are no longer top, bookmarks, try, exports, examples, (proof), plans, start in that order')
  // Every section below the hero names its heading, so each anchor lands on
  // something a screen reader can announce. The hero holds the page's h1.
  for (const m of MOUNTED.matchAll(/<section\s+id="([a-z]+)"([^>]*)>/g)) {
    if (m[1] === 'top') continue
    const labelled = /aria-labelledby="([^"]+)"/.exec(m[2])
    assert.ok(labelled, `#${m[1]} has no aria-labelledby`)
    assert.match(MOUNTED, new RegExp(`<h2[^>]*id="${labelled[1]}"[^>]*tabIndex=\\{-1\\}`), `#${m[1]} points at ${labelled[1]}, which is not a focusable h2`)
  }
  // The final call is its own component, mounted last in <main>; it owns #start.
  const START = stripComments(read('src/components/home/HomeFinalCall.jsx'))
  assert.match(START, /<section id="start"[^>]*aria-labelledby="start-h"/, 'the final call lost its #start section or its aria-labelledby')
  assert.match(START, /<h2 id="start-h" tabIndex=\{-1\}>/, 'the final call heading no longer takes focus for an in-page jump')
  // The proof bar (#proof, HomeProof.jsx) sits between examples and plans.
  const proofAt = MOUNTED.indexOf('id="proof"')
  assert.ok(proofAt > MOUNTED.indexOf('id="examples"') && proofAt < MOUNTED.indexOf('id="plans"'),
    'the proof band no longer sits between the examples and the plans')
  assert.match(stripComments(read('src/components/home/HomeProof.jsx')), /<section id="proof"/,
    'the proof band lost the #proof anchor')
  assert.ok(!PAGE.includes('id="discover"'), 'the homepage carries the Discover section again; the footer links to it instead')
  // Landmarks: one banner (the nav), one main from the hero to the final call, one footer.
  assert.equal([...PAGE.matchAll(/<header[\s>]/g)].length, 1, 'the page has more than one <header>')
  assert.equal([...PAGE.matchAll(/<main\s/g)].length, 1)
  assert.ok(PAGE.indexOf('<HomeFinalCall') > PAGE.indexOf('id="plans"') && PAGE.indexOf('<HomeFinalCall') < PAGE.indexOf('</main>'),
    'the final call is not the last section of <main>')
  // The homepage footer takes the closing look; the curtain reveal is not used on it.
  assert.match(PAGE, /<SpectrumFooter[^>]*\bhome\b/, 'the homepage no longer asks for the home footer')
  assert.ok(!/<SpectrumFooter[^>]*\breveal\b/.test(PAGE), 'the homepage footer turned the curtain reveal back on')
  // The footer's PROJECT column links to the page's own sections, by anchor.
  // Plans is not among them: the Explore column's /plans is the footer's one Plans link.
  for (const hash of ['#bookmarks', '#try', '#exports', '#examples']) {
    assert.ok(FOOTER.includes(`'${hash}'`), `the footer no longer links ${hash}`)
    assert.ok(MOUNTED.includes(`id="${hash.slice(1)}"`), `${hash} has no target on the page`)
  }
  for (const old of ['#bench', '#specimens', '#index']) assert.ok(!FOOTER.includes(old), `the footer still links ${old}`)
  assert.ok(FOOTER.includes('/discover'), 'the footer no longer links Discover')
  // No word reveal and no scroll-reveal trigger on the page's headings.
  assert.ok(!PAGE.includes('data-sp-reveal') && !PAGE.includes('useSpectrumReveal'), 'the page uses the scroll reveal again')
  assert.ok(!stripComments(read('src/components/home/HomeProof.jsx')).includes('requestAnimationFrame'), 'the proof figures count up again (the bar must print them as they are)')
  for (const gone of ['id="pricing"', 'id="faq"', '<table', 'sp-compare', 'sp-plans']) {
    assert.ok(!PAGE.includes(gone), `Spectrum.jsx carries ${gone} again — pricing belongs on /plans`)
  }
})

test('the page never removes an outline', () => {
  assert.ok(!/outline\s*:\s*(none|0)\b/.test(CSS),
    'spectrum.css sets outline:none somewhere. Focus has to stay visible on every control.')
  assert.ok(/:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--focus-ink\)/.test(CSS),
    'spectrum.css no longer paints the ink focus ring')
})
