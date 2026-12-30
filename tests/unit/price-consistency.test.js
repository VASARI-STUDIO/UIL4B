// One ladder, quoted identically everywhere. The requirement is that
// anywhere pricing is shown, it is the same pricing.
//
// Half of that is already guarded. tests/unit/price-ladder.test.js ties
// src/config/planLadder.js to api/_lib/pricing.js, so the client fallback and
// the server fallback cannot drift apart.
//
// This file guards the other half: the amounts a visitor actually reads. Those
// live in JSX, and at least one surface types them by hand. src/pages/Home.jsx
// carries a second, hand-keyed copy of the ladder in its `PRICE_LADDER`
// constant, and the comment above it explains why — the price service knows
// only monthly and yearly, so reading half the panel live and hard-coding the
// other half would put two different numbers for the same plan on one page.
// That decision stands. The problem was never that the panel is hard-coded; it
// is that the hard-coding was unverified. Nothing made the typed $7 and the
// ladder's $7 stay the same $7.
//
// So: walk src/, find every price-shaped string a user could read, and require
// each one to be an amount the ladder can actually produce.
//
// ── Design notes, because the obvious version of this test is worthless ──────
//
// SCANNED BY SHAPE, NOT BY FILENAME. This deliberately does NOT assert on
// Home.jsx. That page is being redesigned in a separate tool; if the panel
// moves to a new component, or a future surface quotes a price, the guard has
// to pick it up on its own. A test pinned to today's filenames would go quiet
// at exactly the moment it was needed.
//
// THE LADDER IS IMPORTED, NOT SCRAPED. planLadder.js carries an explicit .js
// on its own import so plain Node ESM can load it. The allowed amounts are
// computed by the module's own arithmetic — resolvePlanLadder() and
// formatMoney() — rather than re-derived here. Re-implementing the rounding is
// how two copies drift in the first place.
//
// COMMENTS ARE STRIPPED FIRST. Several files, planLadder.js loudest among them,
// discuss the ladder in prose. A comment that mentions $7 is not a price shown
// to a user, and matching it would make this test pass for the wrong reason.
// The stripper is string-aware for a reason recorded in its own comment.
//
// THE ALLOWLIST IS KEYED ON FILE **AND** CONTEXT, never on the amount. The app
// renders fake money inside UI mock-ups — an order summary in PaletteBuilder
// and UiSystemLab — and those mock-ups contain $18 and $84 and $110. $18 is a
// real ladder amount. An allowlist that said "ignore $18" would punch a hole in
// the guard on the exact tier it was meant to protect, so every entry below
// names a file and a surrounding context and says why.
//
// TWO ENTRIES CAME OFF THIS LIST when the surfaces they excused turned out to
// be unreachable and were deleted: src/components/UIPreviewModal.jsx (a
// specimen pricing card in a preview modal nothing rendered) and
// src/pages/ColorStudio.jsx (a fake analytics dashboard in the "see it shipped"
// preview scenes, which no shipped route could reach). Neither removal had to
// be remembered. "No allowlist entry outlives the thing it excuses" at the foot
// of this file failed on both the moment the markup went, which is exactly what
// a file-keyed allowlist needs: a stale entry never fires, so it cannot
// announce itself, and it would sit there excusing $18 in a file that no longer
// exists until something recreated that path.
//
// IT FAILS LOUDLY IF IT MATCHES NOTHING. This repository has been bitten twice
// by scanning tests that silently matched zero files and passed green. The
// population assertions below are not boilerplate.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  APPROVED_CURRENCY,
  PLAN_LADDER,
  formatMoney,
  resolvePlanLadder,
} from '../../src/config/planLadder.js'
import { PRICE_SYMBOLS } from '../../src/utils/currency.js'
import { stripComments } from '../helpers/strip-comments.js'

const REPO = process.cwd()
const SRC = path.join(REPO, 'src')

// .js and .jsx are where prices are written. .css is scanned because a
// `content:` rule can put text on screen, and .json because src/locales/*.json
// used to carry dead "price" keys quoting $4.99 — the very drift that started
// all of this.
const SCANNED = /\.(?:jsx?|css|json)$/

// ── THE INTERNAL BOARDS ARE PROSE, NOT A SURFACE ────────────────────────────
//
// This file already strips comments before scanning, and says why: "a comment
// that mentions $7 is not a price shown to a user, and matching it would make
// this test pass for the wrong reason." src/data/pipeline.js and
// src/data/moduleBoard.js are that same prose in a string literal instead of a
// comment — the engineering backlog and the module status board — and the
// stripper has no way to tell the difference, so they were being scanned.
//
// They are not shown to anyone. tests/unit/admin-chunk-carries-no-backlog.test.js
// proves they reach no client chunk at all; they are read through
// GET /api/ai?backlog=1 behind requireAdmin(). A price in a note is a record of
// what something cost, not an offer. tests/unit/no-orphan-routes.test.js
// excludes the same two files for the same reason, in its words: "a route is
// not reachable because we wrote about it."
//
// It matters for more than tidiness: a price in a board note would count as
// CHECKED and prop up the "checked >=" floor at the foot of this file, whose job
// is to prove the guard still has teeth. Only a few literal amounts remain on
// rendered surfaces; the floor's own comment names them.
const NOT_A_SURFACE = new Set([
  path.join(SRC, 'data', 'pipeline.js'),
  path.join(SRC, 'data', 'moduleBoard.js'),
])

const rel = (file) => path.relative(REPO, file).split(path.sep).join('/')

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return walk(full)
    if (NOT_A_SURFACE.has(full)) return []
    return SCANNED.test(entry.name) ? [full] : []
  })
}

// Currency symbols, inverted out of the app's own table so a newly supported
// currency is scanned without editing this file. Only the single-character
// symbols are usable as a scan trigger: 'A$', 'NZ$', 'C$' and 'S$' all end in
// '$' and are therefore caught anyway, and 'Fr' cannot be told apart from prose.
const CURRENCY_OF_SYMBOL = Object.fromEntries(
  Object.entries(PRICE_SYMBOLS)
    .filter(([, symbol]) => symbol.length === 1)
    .map(([code, symbol]) => [symbol, code]),
)

// A currency symbol followed by a number. The digit run may not end on a
// comma — without that, "$4," in prose reads as the amount "$4,". The k/m
// suffix is captured so a match like "$48.2k" is reported as what it is rather
// than silently truncated to "$48.2".
const PRICE = new RegExp(
  `[${Object.keys(CURRENCY_OF_SYMBOL).map((s) => `\\${s}`).join('')}]`
  + '\\s?\\d(?:[\\d,]*\\d)?(?:\\.\\d{1,2})?[kKmM]?',
  'g',
)

// How much source either side of a match the allowlist's context regex sees.
const WINDOW = 400

// ── The stripper ────────────────────────────────────────────────────────────
//
// tests/helpers/strip-comments.js, which is where the ~40 lines that used to
// sit here now live — unchanged, and shared with the rest of the unit suite.
//
// The reasoning is kept in that module's header rather than duplicated: a
// naive `src.replace(/\/\*[\s\S]*?\*\//g, '')` reads the `/*` inside an
// `accept="image/*"` attribute as a comment opener and blanks everything to the
// next closing marker — 819 lines, and a price with them, when this guard was
// written. Nothing goes red; the scan simply stops being able to see.
//
// PROVEN EQUIVALENT before the copy was removed: the private
// implementation and the shared one produced byte-identical output on all 635
// .js/.jsx/.css/.json files in src/, api/ and tests/, in BOTH lineComments
// modes — 1,270 comparisons, 0 differences. The canary below now exercises the
// shared module, so this file is one of the places a regression there is felt.


// ── What is genuinely not a plan price ──────────────────────────────────────
//
// Every entry names a FILE and a CONTEXT (the one pattern entry names a family of
// scene data files). Never an amount on its own: three of
// the fake amounts below ($18, $84 in one summary, $8 in another) sit in the
// same numeric neighbourhood as the ladder, and $18 IS the quarterly tier. An
// amount-keyed allowlist would blind the guard to the tier it was written for.
//
// If you are adding an entry, the question to answer in `why` is not "why does
// this fail" but "why is this number not something a user could mistake for
// what we charge."
const NOT_A_PLAN_PRICE = [
  {
    file: 'src/components/semantic/OrdersBoard.jsx',
    context: /'(?:Sent|Packing|Due Monday|Delivered|Refunded)'|sc-order-row/,
    why: 'The Semantic Colour sample is a made-up bike shop\'s orders list. Its order totals are set '
      + 'dressing for the status colours, not tiers of UIL4B.',
  },
  {
    file: 'src/components/tool-previews/palette/tidemark/TidemarkHotel.jsx',
    context: /a night|Garden Room|Sea Room/,
    why: 'The Palette preview\'s Tidemark House scene is a made-up boutique hotel. Its room rates '
      + '("From $340 a night") are set dressing for a hotel page, not tiers of UIL4B.',
  },
  {
    file: 'src/components/tool-previews/palette/trade/TradeDashboard.jsx',
    context: /KB-22|cases|selected/,
    why: 'The Palette preview\'s Kettlebird Trade scene is a made-up wholesale orders screen. Its order '
      + 'values and totals are set dressing for a stockist table, not tiers of UIL4B.',
  },
  {
    file: 'src/components/tool-previews/palette/lowtide/LowTidePoster.jsx',
    context: /Tickets from/,
    why: 'The Palette preview\'s Low Tide Sessions scene is a made-up festival poster. Its ticket '
      + 'price ("Tickets from $45") is set dressing for a gig poster, not a tier of UIL4B.',
  },
  {
    file: 'src/utils/communityHandle.js',
    context: /\.replace\(\/\[\$5\]\/g, 's'\)|collapse repeated-character padding/,
    why: 'Regex syntax in the community-handle lookalike filter: "[$5]" is a character class '
      + '(dollar sign or 5, mapped to "s") and "$1" is the capture-group reference in a '
      + 'String.replace template. Neither is an amount.',
  },
  {
    file: 'src/components/UiSystemLab.jsx',
    context: /uis-checkout-grid|Order summary|Canvas field bag|Studio notebook|Standard delivery/,
    why: 'CommerceScene renders a fake checkout so the generated UI system can be '
      + 'seen on a realistic surface. The order totals are set dressing for a bag '
      + 'and a notebook, not tiers of UIL4B.',
  },
  {
    file: 'src/data/communityPrompts.js',
    // Excused only while the surrounding text says nothing about our own plans:
    // a prompt that quoted a UIL4B tier would still be checked against the ladder.
    context: /^(?![\s\S]*(?:UIL4B (?:Pro|plans?)|\/plans\b))/,
    why: 'Community prompts describe pages for invented businesses (a plumber\'s '
      + 'call-out fee, a restaurant\'s set menu, a builder\'s contract sums) and '
      + 'quote those businesses\' prices so the prompt yields a believable page. '
      + 'They are in the prompt text a user copies, not tiers of UIL4B.',
  },
  {
    file: 'src/components/typescale/SamplePage.jsx',
    context: /OWN_DELIVERIES|Carrots|Leeks|Silverbeet/,
    why: 'The signed-in Type Scale sample screen carries neutral working copy: a '
      + 'greengrocer\'s delivery list with its own prices, not tiers of UIL4B.',
  },
  {
    file: 'src/components/tool-previews/type-scale/scenes/Order.jsx',
    context: /Sourdough loaf|Free-range eggs|is-total/,
    why: 'The Order tracking scene of the Type Scale preview is a made-up grocery '
      + 'delivery: its item prices and order total are set dressing for a sample '
      + 'screen, not tiers of UIL4B.',
  },
  {
    file: 'src/pages/PaletteBuilder.jsx',
    context: /\.replace\(/,
    why: 'Not money at all: normaliseForFilter uses the character class /[$5]/ and '
      + 'the backreference "$1". A dollar sign in regex syntax is punctuation.',
  },
  {
    file: 'src/data/learn/valueProposition.jsx',
    // Excused only while the surrounding text says nothing about our own plans:
    // a sentence that quoted a UIL4B tier would still be checked against the ladder.
    context: /^(?![\s\S]*(?:UIL4B (?:Pro|plans?)|\/plans\b))/,
    why: 'The value-proposition guide reports other parties\' figures: penalties and '
      + 'settlements in consumer-law cases (A$15m, US$1bn), the maximum fine for fake '
      + 'reviews, and the prices in a published buyer-and-seller experiment. They are '
      + 'cited research and enforcement amounts, not tiers of UIL4B.',
  },
  {
    file: 'src/data/learn/sources.js',
    context: /J\.C\. Penney|Emma Sleep|Service Seeking|settlement against Amazon/,
    why: 'Four source labels in the value-proposition guide name the amount a retailer '
      + 'lost (US$1 billion), a penalty a court ordered (A$15m), a fine for fake reviews '
      + 'and a settlement (US$2.5 billion). They are headline figures from the cited '
      + 'pages, not tiers of UIL4B.',
  },
  {
    file: 'src/pages/IconLibrary.jsx',
    context: /\.replace\(/,
    why: 'Not money at all: normalizeCustomBase substitutes with the backreference '
      + '"$1" when rewriting an SVG stroke and fill.',
  },
  // The Contrast preview dialog's sample pages. Each names ONE exact file and only excuses an amount
  // that is drawn as a measured scene part (a p('figures') or p('large') call, or its data row), so a
  // price written anywhere else in the file, or in any other file, is still checked against the ladder.
  {
    file: 'src/components/tool-previews/contrast/scenes/AlertScene.jsx',
    context: /p\('figures'\)/,
    why: 'The Alert scene is a made-up plant-box shop (Understorey): its price, delivery fee and total '
      + 'are sample copy so contrast can be tried on a real account page, not tiers of UIL4B.',
  },
  {
    file: 'src/components/tool-previews/contrast/scenes/PricingScene.jsx',
    context: /'figures'|p\('large'\)|key bond/,
    why: 'The Pricing scene is a made-up room-hire page (Bluedoor Rooms): hourly, ten-hour and monthly '
      + 'rates and a key bond are sample copy so small figures can be tried on a real pricing table, not tiers of UIL4B.',
  },
  {
    file: 'src/components/tool-previews/contrast/scenes/SignupScene.jsx',
    context: /p\('figures'\)/,
    why: 'The Sign-up scene is a made-up walking-tour booking page (Moonah Point Walks): its total is '
      + 'sample copy, not a tier of UIL4B.',
  },
  // The Palette preview's Kettlebird site. One exact file, and only the two amounts drawn on the sample
  // product (the hero button and the buy row), so a price written anywhere else is still checked.
  {
    file: 'src/components/tool-previews/palette/kettlebird/KettlebirdSite.jsx',
    context: /Shop the 12-pack|kb-buy/,
    why: 'Kettlebird is a made-up drinks brand: the 12-pack price is sample copy so a palette can be tried '
      + 'on a real shop page, not a tier of UIL4B.',
  },
  // The same page set in a type scale: the hero button and the price on each flavour.
  {
    file: 'src/components/tool-previews/type-scale/scenes/Kettlebird.jsx',
    context: /Shop the 12-pack|j\.price/,
    why: 'The same made-up drinks brand in the Type Scale preview: the 12-pack price is sample copy, not a '
      + 'tier of UIL4B.',
  },
  // FOUR MORE ENTRIES CAME OFF for the same reason:
  // src/pages/DocsDesign.jsx, DocsMarketing.jsx, DocsSocial.jsx and
  // DocsThemes.jsx. They were unrouted, unimported draft Learn pages — absent
  // from every sourcemap in a production build — and the dead-source sweep
  // deleted them. As with the two above, the removal did not have to be
  // remembered: "no allowlist entry outlives the thing it excuses" went red on
  // all four the moment the files went, which is the third time that assertion
  // has paid for itself.
]

// ── The allowed amounts, computed from the ladder ────────────────────────────
function allowedLabels() {
  // No live prices, so every tier resolves to its approved fallback — the same
  // amount the app shows when /api/get-prices cannot answer, and the only
  // amount a hard-coded surface could ever legitimately match.
  const resolved = resolvePlanLadder()
  const monthly = resolved.find((plan) => plan.id === 'monthly')
  const labels = new Set()

  // $0. The Free tier is free by definition and no ladder change can move it,
  // so it is allowed everywhere rather than allowlisted per surface — Plans,
  // Settings, Onboarding and Landing all quote it.
  labels.add(formatMoney(0, APPROVED_CURRENCY))

  for (const plan of resolved) {
    // The total, e.g. "$48 billed yearly".
    labels.add(plan.totalLabel)
    // The per-month figure. $4 is legitimate because the module divides 48 by
    // 12 — this is why the arithmetic is imported rather than repeated.
    labels.add(plan.perMonthLabel)
    // What the copy is entitled to claim the tier saves over paying monthly,
    // e.g. "Save $3 a quarter" is 7 x 3 - 18.
    if (monthly && typeof monthly.perMonth === 'number' && typeof plan.total === 'number') {
      const saved = monthly.perMonth * plan.months - plan.total
      if (saved > 0) labels.add(formatMoney(saved, plan.currency))
    }
  }

  labels.delete(null)
  return labels
}

// Put a matched string into the same form formatMoney() emits, so "$4.00" and
// "$4" are one amount while "€4" stays a different one — we never hard-code a
// non-USD price, the service is the only source of those.
function normalise(text) {
  if (/[kKmM]$/.test(text)) return null
  const currency = CURRENCY_OF_SYMBOL[text[0]]
  const amount = Number(text.slice(1).replace(/[\s,]/g, ''))
  if (!currency || !Number.isFinite(amount)) return null
  return formatMoney(amount, currency)
}

// The per-file half of the scan, split out so the positive control below can
// run the identical code over an in-memory string instead of a file on disk.
function scanSource(file, raw) {
  const occurrences = []
  // CSS has no line comments; JSON has no comments at all, but running the
  // same string-aware pass over it is harmless and keeps one code path.
  const code = stripComments(raw, { lineComments: /\.jsx?$/.test(file) })
  const lines = raw.split('\n')
  for (const match of code.matchAll(PRICE)) {
    const line = code.slice(0, match.index).split('\n').length
    occurrences.push({
      file: rel(file),
      line,
      text: match[0],
      source: (lines[line - 1] || '').trim(),
      window: code.slice(
        Math.max(0, match.index - WINDOW),
        match.index + match[0].length + WINDOW,
      ),
    })
  }
  return occurrences
}

function scan() {
  const files = walk(SRC)
  const occurrences = files.flatMap((file) => scanSource(file, fs.readFileSync(file, 'utf8')))
  return { files, occurrences }
}

function excusedBy(hit) {
  return NOT_A_PLAN_PRICE.find((entry) => (
    (entry.file instanceof RegExp ? entry.file.test(hit.file) : entry.file === hit.file)
    && entry.context.test(hit.window)
  ))
}

// The verdict on one hit: not excused, and not an amount the ladder produces.
function disagreesWithLadder(hit, allowed) {
  if (excusedBy(hit)) return false
  const label = normalise(hit.text)
  return !(label && allowed.has(label))
}

const report = (hit) => {
  const where = `${hit.file}:${hit.line}`
  const snippet = hit.source.length > 110 ? `${hit.source.slice(0, 110)}…` : hit.source
  return `  ${hit.text.padEnd(12)} ${where}\n      ${snippet}`
}

test('every price shown in src agrees with src/config/planLadder.js', () => {
  const allowed = allowedLabels()
  const { occurrences } = scan()
  const offenders = occurrences.filter((hit) => disagreesWithLadder(hit, allowed))

  assert.ok(offenders.length === 0,
    `${offenders.length} price${offenders.length === 1 ? '' : 's'} on screen `
    + 'disagree with the plan ladder:\n\n'
    + offenders.map(report).join('\n')
    + `\n\nThe ladder allows: ${[...allowed].sort().join(', ')}`
    + '\n(totals, per-month figures and savings-vs-monthly, computed from '
    + 'src/config/planLadder.js, plus $0 for the Free tier.)'
    + '\n\nEither the surface is quoting an amount we do not charge, or the ladder '
    + 'moved and this surface did not follow. Fix the surface, or — if the amount '
    + 'is not a plan price at all — add a file-and-context entry to '
    + 'NOT_A_PLAN_PRICE in this file with a reason. Never allowlist a bare amount.')
})

test('the scan sees a real population, so it cannot pass by finding nothing', () => {
  // Not boilerplate. A file-walking test that silently matches zero files is
  // green and worthless, and this repository has shipped that twice.
  const { files, occurrences } = scan()
  assert.ok(files.length >= 150,
    `expected to walk the whole of src/, found only ${files.length} files`)
  // 30 → 20, and the reason matters more than the number. The
  // dead-source sweep deleted four unrouted Learn drafts whose mock-ups held 22
  // fake amounts, so the RAW population fell 51 → 29 and the old floor failed on
  // a tree that had lost no coverage at all. Measured either side, with the same
  // allowlist: files 300 → 283, occurrences 51 → 29, CHECKED 10 → 10. The
  // unchanged number is the one that matters — every price this guard actually
  // compares against the ladder is still here; what left was allowlisted mock
  // money in files nothing could render. The floor below is re-set against 29
  // with headroom, and `checked >= 6` underneath is untouched.
  //
  // 20 → 18, when the two internal boards stopped being scanned
  // (see NOT_A_SURFACE at the top for why they never should have been). They
  // held 7 of the 28 hits, so the raw population is 21 and the old floor of 20
  // would have been one hit from failing on a tree that lost no coverage.
  assert.ok(occurrences.length >= 18,
    `expected src/ to be full of price-shaped strings, found only ${occurrences.length}`)

  // The other half of the bound is a positive control, not a count. The raw
  // floor above only proves the scanner finds price-shaped text; it says
  // nothing about whether the verdict still flags a wrong one. Surfaces render
  // the ladder through its own arithmetic and type no amount by hand, so the
  // population that survives the allowlist can legitimately be empty and a
  // minimum on it would be the wrong thing to require.
  //
  // Instead, run the same scanSource() and disagreesWithLadder() the guard uses
  // over an in-memory fixture. Three amounts no tier can produce ($9, $13, $70)
  // must be flagged, one the ladder does produce ($7, the monthly tier) must
  // not, and a price quoted only in a comment must not be read at all. If the
  // PRICE pattern, the stripper or the verdict goes blind, the sweep over src/
  // would still pass on an empty result; this assertion fails.
  const allowed = allowedLabels()
  const fixture = [
    'export const A = () => <p>Just $9 a month</p>',
    "export const B = { total: '$13 billed quarterly' }",
    'export const C = () => <p>From $70 a year</p>',
    'export const D = () => <p>$7 billed monthly</p>',
    '// a comment that quotes $99 is not on screen',
  ].join('\n')
  const hits = scanSource('src/pages/FixtureSurface.jsx', fixture)
  assert.deepEqual(hits.map((hit) => hit.text), ['$9', '$13', '$70', '$7'],
    'the scanner should read every typed amount in the fixture and skip the comment')
  const flagged = hits.filter((hit) => disagreesWithLadder(hit, allowed)).map((hit) => hit.text)
  assert.deepEqual(flagged, ['$9', '$13', '$70'],
    'the verdict should flag exactly the amounts the ladder cannot produce')
})

test('the allowed set is derived from the ladder and is not empty', () => {
  const allowed = allowedLabels()
  // The ladder is Monthly and Yearly, so the allowed set is $0, $7, $48, $4 and
  // $36: one amount per number a buyer can be quoted. The loop below still
  // requires every tier to contribute.
  assert.ok(allowed.size >= 5,
    `the ladder produced only ${allowed.size} allowed amounts (${[...allowed].join(', ')})`)
  for (const label of allowed) {
    assert.match(label, new RegExp(`^${PRICE.source}$`),
      `"${label}" is not price-shaped, so the scan could never match it`)
  }
  // Every tier has to contribute, or a tier has quietly stopped being covered.
  for (const plan of PLAN_LADDER) {
    assert.ok(allowed.has(formatMoney(plan.approvedTotal, APPROVED_CURRENCY)),
      `${plan.id}: its approved total is not in the allowed set`)
  }
})

test('the stripper removes comments and nothing else', () => {
  // The failure this exists for, measured while writing this file: a naive
  // `src.replace(/\/\*[\s\S]*?\*\//g, '')` read the `/*` inside ColorStudio's
  // `accept="image/*"` as an opening comment and blanked 819 lines, taking a
  // price with it. Nothing went red. The guard simply stopped looking at a
  // third of the file, which is the worst way for a test to fail.
  const strip = (src) => stripComments(src, { lineComments: true })

  // Removed: prose is not a price, however precisely it quotes one.
  assert.ok(!strip('/* the ladder is $7 monthly */').includes('$7'), 'block comment')
  assert.ok(!strip('  // the ladder is $7 monthly').includes('$7'), 'whole-line comment')
  assert.ok(!strip('const months = 1 // $7 every month').includes('$7'), 'trailing comment')

  // Kept: everything a user could actually read.
  assert.ok(strip("total: '$7 billed monthly'").includes('$7'), 'string literal')
  assert.ok(strip('<span>$7</span>').includes('$7'), 'JSX text')
  assert.ok(strip('const t = `from ${x} $7`').includes('$7'), 'template literal')

  // Kept, and these are the hostile ones: a slash-star or a double-slash that
  // is not a comment at all must not open one.
  assert.ok(strip('<input accept="image/*" />\nconst p = "$7"').includes('$7'),
    'an accept="image/*" attribute was read as an opening block comment — this is '
    + 'the exact bug that blanked 819 lines of ColorStudio.jsx')
  assert.ok(strip('u.replace(/https?:\\/\\//, "") + "$7"').includes('$7'),
    'an escaped forward slash inside a regex was read as the start of a line comment')
  assert.ok(strip('const u = "https://uil4b.com"; const p = "$7"').includes('$7'),
    'the // in a URL inside a string was read as the start of a line comment')

  // Line numbers have to survive, or a failure message points at the wrong code.
  const sample = 'a\n/* two\nline */\nb'
  assert.equal(strip(sample).split('\n').length, sample.split('\n').length,
    'the stripper changed the line count, so reported line numbers are wrong')
})

test('no file loses a large block of code to the stripper', () => {
  // A repo-wide canary for the same bug, since the stripper failing silently is
  // the whole danger. The longest genuine comment in src/ is 49 lines; the
  // ColorStudio miss blanked 819. Anything past 150 consecutive content lines
  // is the stripper eating code, not prose.
  const overrun = []
  for (const file of walk(SRC)) {
    const raw = fs.readFileSync(file, 'utf8')
    const code = stripComments(raw, { lineComments: /\.jsx?$/.test(file) })
    const before = raw.split('\n')
    const after = code.split('\n')
    let run = 0
    let worst = 0
    for (let i = 0; i < before.length; i += 1) {
      const had = before[i].trim().length > 0
      const has = (after[i] || '').trim().length > 0
      if (had && !has) { run += 1; worst = Math.max(worst, run) } else run = 0
    }
    if (worst > 150) overrun.push(`${rel(file)} (${worst} lines blanked)`)
  }
  assert.deepEqual(overrun, [],
    'the stripper blanked a run of lines far longer than any real comment in this '
    + 'repository, which means it is eating code and the scan is running blind there')
})

test('no allowlist entry outlives the thing it excuses', () => {
  // A stale entry is a permanent hole. If a mock-up is deleted or reworded, the
  // entry that excused it has to go with it.
  const { occurrences } = scan()
  const used = new Set(occurrences.map(excusedBy).filter(Boolean))
  const dead = NOT_A_PLAN_PRICE.filter((entry) => !used.has(entry))
  assert.deepEqual(dead.map((entry) => `${entry.file} ${entry.context}`), [],
    'these NOT_A_PLAN_PRICE entries no longer excuse anything. Delete them — an '
    + 'allowlist entry with nothing behind it is a hole waiting for a future price.')
})

// ── The plan lists carry no money ────────────────────────────────────────────
import { FREE_LINES, PRO_ROWS, PLANS_LEAD, FREE_POINTS as FACT_FREE, PRO_POINTS as FACT_PRO } from '../../src/config/planFacts.js'

test('the plan lists and rows hold no price: amounts come from the ladder at render time', () => {
  const all = [...FACT_FREE, ...FACT_PRO, ...FREE_LINES, PLANS_LEAD, ...PRO_ROWS.flatMap((r) => [r.title, r.sub, r.phoneSub])]
  for (const line of all) assert.ok(!/[$€£]\s?\d|\b\d+(\.\d+)?\s?(USD|AUD|dollars)\b|\d+%/i.test(line), `a plan line types a price or a saving: ${line}`)
})

// ── The homepage components carry no money ───────────────────────────────────
// src/components/home prints the plans section. Its amounts come from
// plansPrices.js at render time, so no file there may type one.
test('src/components/home types no price, saving or count', () => {
  const dir = path.join(SRC, 'components', 'home')
  const files = walk(dir).filter((f) => /\.jsx?$/.test(f))
  assert.ok(files.length >= 4, `expected the home components, found ${files.length} files`)
  for (const file of files) {
    const code = stripComments(fs.readFileSync(file, 'utf8'), { lineComments: true })
    assert.ok(!PRICE.test(code) && !/US\$/.test(code), `${rel(file)} types a price`)
    PRICE.lastIndex = 0
    // Savings and count words are product facts only in the plans files; elsewhere
    // a percentage is a style value and a count word is sample-brand copy.
    if (!/plan/i.test(path.basename(file))) continue
    assert.ok(!/\d\s?%/.test(code.replace(/(?:hsla?|oklch|rgba?)\([^)]*\)/g, '')), `${rel(file)} types a percentage`)
    assert.ok(!/\b(?:eight|ten|two|four|six|thirteen)\b/i.test(code), `${rel(file)} types a count word`)
    assert.ok(!/['">]\s*\d+\s+(?:export |Pro |free )?(?:themes|tools|features|days|projects)\b/i.test(code), `${rel(file)} types a count`)
  }
})
