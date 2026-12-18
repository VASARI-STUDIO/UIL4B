// The guideline kits (38 to 42, api/_lib/exportThemes/v2) through the real export route: each draws a project's own palette and fonts in
// the print document (the PDF, and the PNG pages the browser rasterises from the same document), Pro gets the whole book, and a Free
// account downloading a kit is refused (except the free kit, Toolbook; the free kit's own download is in export-free-kit.test.js).
//
// Seen to fail:
//   1. USER PALETTE AND FONTS. Break: in v2/index.js return `base` from v2Theme instead of the branded theme. Every kit loses the
//      project's hexes and faces.
//   2. PAGE COUNTS. Break: pass `edition: 'free'` to buildDoc for every request in renderV2Export. Pro drops to 12.
//   3. LOCKED KIT. Break: in assertThemeAccess let a guideline kit through for Free. A Free account gets a book.
//   4. PRINT SAFE. Break: drop noScript() in renderV2Export. withCsp refuses the document (it holds the library's script).
//   5. WEBSITE. Break: return { html } for format 'html' in v2Export. The zip row has no zip.
//   7. NO HOLES. Break: put an undefined or NaN into a kit's copy for a project with no line or short colour names.
//      one-sentence line.
//   6. A PAGE THAT CANNOT DRAW THE BRAND. Break: rethrow in guardPages instead of drawing the library's page. A palette some kits
//      cannot place (one colour) fails the whole book.

import test from 'node:test'
import assert from 'node:assert/strict'
import { serveExportDocument } from '../../api/_lib/exportDocument.js'
import { loadEngine, renderThemeExport, renderThemePage } from '../../api/_lib/exportThemeRoute.js'
import { isPrintSafe } from '../../src/utils/exportThemeRequest.js'
import { EXPORT_THEMES, isThemeExportPro, hasFreeEdition, OFFERED_THEMES } from '../../src/data/exportThemes.js'
import { V2_THEME_IDS, v2PageCounts } from '../../api/_lib/exportThemes/v2/index.js'

const KITS = ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']
// Each kit's own page list: every account that may download a kit draws all of PRO; its FREE list is no longer drawn.
const COUNTS = Object.fromEntries(await Promise.all(KITS.map(async (id) => [id, await v2PageCounts(id)])))
// What this project (a name, no line, no about) draws, written out by hand: a customer's book is shorter than the most a kit holds (COUNTS,
// from the picker's table) and varies with what they fill in. A page added or dropped for such a project changes these.
const DRAWN = Object.freeze({ ...Object.fromEntries(KITS.map((id) => [id, COUNTS[id].pro])), '38-foundry': 24, '42-fieldwork': 22, '43-daybook': 29, '45-uil4b': 18 })
for (const id of KITS) assert.ok(DRAWN[id] <= COUNTS[id].pro, `${id}: a short book is no longer than the most the kit holds`)
const OLD_LAUNCH = ['33-flyleaf', '34-set-square', '35-dispatch', '36-doorlist', '37-market-day']
// A project's own choices: five colours and a serif display face over a sans body, none of them any kit's sample brand.
const COLOURS = ['#2F6B4F', '#1B1F1C', '#E9C46A', '#F4F1EA', '#C8553D']
const design = { palette: { base: COLOURS[0], harmony: 'auto', colors: COLOURS }, fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }
const NAME = 'Tidewater Rowing'

const pagesIn = (html) => (html.match(/<section\b[^>]*\bclass="(?:[^"]*\s)?pg[\s"]/g) || []).length
const creditsIn = (html) => (html.match(/Made with UI L4B/gi) || []).length
const hasHex = (html, hex) => html.toUpperCase().includes(hex.toUpperCase())
const faces = (html) => [...html.matchAll(/@font-face\{font-family:'([^']+)'/g)].map((m) => m[1])

const E = await loadEngine()
// The colours every theme draws for this project: its palette as projectToBrand maps it onto the kit slots (the label colour is derived).
const BRAND_HEXES = E.projectToBrand({ design, projectName: NAME }).colours.filter((c) => c.role !== 'label').map((c) => c.hex)

test('the four kits are in the theme table as guidelines-only Pro themes, only Toolbook is the free kit, and Foundry, Fieldwork, Daybook and Toolbook are offered', () => {
  assert.deepEqual([...V2_THEME_IDS], KITS)
  for (const id of KITS) {
    const t = EXPORT_THEMES.find((x) => x.id === id)
    assert.ok(t, id)
    assert.deepEqual([...t.rows], ['slides'], id)
    assert.deepEqual([...t.pages], ['16x9', 'a4-portrait'], id)
    assert.equal(hasFreeEdition(id, 'slides'), id === '45-uil4b', `${id}: only Toolbook is the free kit`)
    assert.ok(hasFreeEdition(id, 'slides', id), `${id} has the whole book free when it is named the free kit`)
    assert.ok(!hasFreeEdition(id, 'guide', id), `${id}: only the guidelines are free`)
    assert.ok(isThemeExportPro('slides', id), `${id}: the whole book stays Pro`)
  }
  for (const id of ['39-dispatch', '40-doorlist', '41-harvest']) assert.ok(!OFFERED_THEMES.some((t) => t.id === id), id)
  for (const id of ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']) assert.ok(OFFERED_THEMES.some((t) => t.id === id), id)
})

test('the old launch themes are absent from both picker and route table', () => {
  for (const id of OLD_LAUNCH) {
    assert.ok(!EXPORT_THEMES.some((t) => t.id === id), `${id} is retired`)
    assert.ok(!OFFERED_THEMES.some((t) => t.id === id), `${id} is not offered`)
  }
})

for (const theme of KITS) {
  for (const page of ['16x9', 'a4-portrait']) {
    test(`${theme} ${page}: the print document (PDF and PNG pages) draws the project's palette and fonts on every Pro page`, async () => {
      const { html } = await renderThemeExport({ theme, row: 'slides', format: 'pdf', design, projectName: NAME, page, freeEdition: false }, E)
      assert.equal(pagesIn(html), DRAWN[theme], 'Pro gets the whole book')
      assert.ok(BRAND_HEXES.includes(COLOURS[0]) && BRAND_HEXES.length >= 4)
      for (const hex of BRAND_HEXES) assert.ok(hasHex(html, hex), `${hex} is in the book`)
      const fam = faces(html)
      assert.ok(fam.includes('Young Serif'), `the display face is embedded (${[...new Set(fam)].join(', ')})`)
      assert.ok(fam.includes('Commissioner'), 'the body face is embedded')
      assert.ok(/src:url\(data:font\/woff2;base64,/.test(html), 'fonts travel inside the document')
      assert.ok(html.includes(NAME), 'the project name reaches the pages')
      assert.equal(creditsIn(html), 0, 'Pro carries no credit')
      // an offered kit prints no hole where the project has no value (Harvest, not offered yet, still does)
      const copy = html.replace(/<style>[\s\S]*?<\/style>/g, '')
      if (OFFERED_THEMES.some((t) => t.id === theme)) assert.doesNotMatch(copy, />[^<]*\b(?:undefined|NaN)\b/, 'no undefined or NaN printed')
      assert.doesNotMatch(copy, /[\u2013\u2014]/, 'no en or em dash in the copy')
      // what the browser's print window and the PNG rasteriser both need: no script, nothing outside the document, the CSP first
      assert.ok(isPrintSafe(html), 'the document is print safe')
      assert.ok(!/<script/i.test(html))
      assert.ok(!/(?:src|href)="https?:/i.test(html), 'nothing is fetched from the network')
      assert.ok(html.indexOf('Content-Security-Policy') < 300)
    })
  }

  test(`${theme}: the website is a zip with an index of the whole book`, async () => {
    const out = await renderThemeExport({ theme, row: 'slides', format: 'html', design, projectName: NAME, freeEdition: false }, E)
    assert.ok(Buffer.isBuffer(out.zip) || out.zip instanceof Uint8Array, 'a zip')
    assert.match(out.name, new RegExp(`brand-guidelines-${theme}\\.zip$`))
    const text = Buffer.from(out.zip).toString('latin1')
    assert.ok(text.includes('index.html'), 'index.html is in the zip')
  })

  test(`${theme}: a palette of one colour still draws every page`, async () => {
    const one = { ...design, palette: { base: '#F96B76', harmony: 'auto', colors: ['#F96B76'] } }
    const { html } = await renderThemeExport({ theme, row: 'slides', format: 'pdf', design: one, projectName: NAME, page: '16x9', freeEdition: false }, E)
    assert.equal(pagesIn(html), DRAWN[theme])
  })

  test(`${theme}: the live preview draws one page`, async () => {
    const { html } = await renderThemePage({ theme, kind: 'guidelines', page: 'palette', design, projectName: NAME }, E)
    assert.equal(pagesIn(html), 1)
    assert.ok(isPrintSafe(html))
  })
}

// The download route, with the plan read from the account as it is in production.
const USERS = { 'pro-1': { subscription: { status: 'active', currentPeriodEnd: Date.now() + 10 * 86_400_000 } }, 'free-1': {} }
const fakeRes = () => {
  const res = { headers: {}, setHeader(k, v) { res.headers[k] = v }, status(c) { res.code = c; return res }, json(b) { res.body = b; return res }, send(b) { res.buffer = b; return res } }
  return res
}
const ask = async (uid, body) => {
  const res = fakeRes()
  await serveExportDocument({ headers: { authorization: 'Bearer tok' }, body }, res, {
    verifyIdToken: async () => ({ uid }), readUser: async (u) => USERS[u], consume: async () => ({ allowed: true, remaining: 10, retryAfter: 0 }),
  })
  return res
}

for (const theme of KITS) {
  test(`${theme}: a Free account downloading the guidelines ${theme === '45-uil4b' ? 'gets the free kit with the credit' : 'is sent to upgrade'}; Pro gets ${DRAWN[theme]} pages`, async () => {
    for (const page of ['16x9', 'a4-portrait']) {
      for (const format of ['pdf', 'html']) {
        const free = await ask('free-1', { theme, row: 'slides', format, page, design, projectName: NAME })
        if (theme === '45-uil4b') {
          // Toolbook is the free kit: Free gets the whole book, with the credit on every page.
          assert.equal(free.code ?? 200, 200, `${page} ${format}: the free kit downloads`)
          if (format === 'pdf') {
            assert.equal(pagesIn(free.body.html), DRAWN[theme], `${page}: Free gets the whole book`)
            assert.equal(creditsIn(free.body.html), DRAWN[theme], `${page}: a credit on every page`)
          }
          continue
        }
        assert.equal(free.code, 403, `${page} ${format}: a locked kit`)
        assert.equal(free.body.code, 'pro_required')
      }
      const pro = await ask('pro-1', { theme, row: 'slides', format: 'pdf', page, design, projectName: NAME })
      assert.equal(pro.code, 200)
      assert.equal(pagesIn(pro.body.html), DRAWN[theme], `${page}: Pro gets the whole book`)
      assert.equal(creditsIn(pro.body.html), 0, `${page}: Pro carries no credit`)
    }
    const site = await ask('pro-1', { theme, row: 'slides', format: 'html', design, projectName: NAME })
    assert.equal(site.code ?? 200, 200, 'the Pro website downloads')
    assert.equal(site.headers['Content-Type'], 'application/zip')
  })
}

// A logo SVG is inlined into the kit's pages and its website (which runs the kit's own script), so markup that can run, load or link
// out is refused and the monogram is drawn instead.
// Seen to fail: make SVG_HAZARD in api/_lib/exportThemes/v2/index.js match nothing (/(?!)/); every hostile case is then used.
test('a logo SVG that can run, load or link out is not used; a clean one with # references is', async () => {
  const { svgLogo } = await import('../../api/_lib/exportThemes/v2/index.js')
  const logo = (svg) => svgLogo({ logo: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` } })
  assert.ok(logo('<svg viewBox="0 0 10 10"><defs><linearGradient id="g"/></defs><path d="M0 0h10v10z" fill="url(#g)"/><use href="#g"/></svg>'), 'a clean logo is used')
  const hostile = {
    'nested script': '<svg><scr<script></script>ipt>alert(1)</scr<script></script>ipt></svg>',
    'handler after a slash': '<svg><rect/onmouseover=alert(1) width="1"/></svg>',
    'unquoted javascript href': '<svg><a href=javascript:alert(1)><rect/></a></svg>',
    'css import': '<svg><style>@import url(https://x.test/a.css)</style></svg>',
    'external url in a style': '<svg><rect style="fill:url(https://x.test/p)"/></svg>',
    'entity-spelled javascript': '<svg><a href="&#106;avascript:alert(1)"/></svg>',
    'external image': '<svg><image href="https://x.test/i.png"/></svg>',
    'foreign object': '<svg><foreignObject><div>x</div></foreignObject></svg>',
    'animated href': '<svg><a href="#x"><animate attributeName="href" values="java\tscript:alert(1)"/><rect width="1"/></a></svg>',
    'set href': '<svg><a href="#x"><set attributeName="href" to="java\tscript:alert(1)"/><rect width="1"/></a></svg>',
    'animate transform': '<svg><rect width="1"><animateTransform attributeName="transform" type="scale" values="1;2"/></rect></svg>',
  }
  for (const [name, svg] of Object.entries(hostile)) assert.equal(logo(svg), null, name)
  const { html } = await renderThemeExport({ theme: '38-foundry', row: 'slides', format: 'html', design: { ...design, logo: { src: `data:image/svg+xml;base64,${Buffer.from(hostile['handler after a slash']).toString('base64')}` } }, projectName: NAME, freeEdition: false }, E)
    .then(async (out) => ({ html: Buffer.from(out.zip).toString('latin1') }))
  assert.ok(!/onmouseover/i.test(html), 'the hostile logo does not reach the website')
})

test('every page of every offered kit is drawn by its own theme for a project brand, never the plain fallback', async () => {
  const warn = console.warn, fell = []
  console.warn = (...a) => { fell.push(a.join(' ')) }
  try {
    for (const t of OFFERED_THEMES.filter((x) => x.v2)) {
      for (const page of ['16x9', 'a4-portrait']) {
        for (const freeEdition of [false, true]) await renderThemeExport({ theme: t.id, row: 'slides', format: 'pdf', design, projectName: NAME, page, freeEdition }, E)
      }
    }
  } finally { console.warn = warn }
  assert.deepEqual(fell.filter((m) => m.includes('drawn plain')), [])
})

test('a Free project named like the credit still gets the credit plate on every page', async () => {
  for (const t of OFFERED_THEMES.filter((x) => x.v2)) {
    const { html } = await renderThemeExport({ theme: t.id, row: 'slides', format: 'pdf', design, projectName: 'Made with UI L4B', page: '16x9', freeEdition: true }, E)
    const plates = (html.match(/<p class="uil4b-credit">/g) || []).length
    const pages = pagesIn(html)
    assert.equal(pages, DRAWN[t.id], t.id)
    assert.equal(plates, pages, `${t.id}: a plate on every page`)
  }
})

// The project's name and description are user text. Wherever a kit draws them (the document title, the cover, the logo SVGs, the
// website) they are escaped: a raw "&" breaks an SVG file and a raw "<" would be markup. The name is cleaned to letters, digits and
// .,&'- before a kit sees it, so it carries the "&"; the description keeps "<" and quotes, so it carries the markup.
// Seen to fail: take esc() off the title in 08_v2_book/lib/doc.js, or off the label or text in 08_v2_book/lib/site/downloads.js, or
// make esc() in 08_v2_book/lib/blocks.js return its input.
const HOSTILE = 'A&B <script>alert(1)</script> Co'
const HOSTILE_DESIGN = { ...design, identity: { description: 'Tide <script>alert(1)</script> & "<img src=x onerror=alert(1)>" co' } }
// The glyph strip prints the punctuation row as a specimen; it is the kit's own text, not the project's.
const SPECIMEN = `.,;:!?'"()$%&@/+=*#`
const rawAmps = (text) => {
  const body = text.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script>[\s\S]*?<\/script>/g, '').split(SPECIMEN).join('')
  return [...body.matchAll(/&(?![a-zA-Z]+;|#\d+;|#x[0-9a-fA-F]+;)/g)].map((m) => body.slice(Math.max(0, m.index - 40), m.index + 20))
}
const injected = (text) => /<script>alert|alert\(1\)<\/script>|<img src=x/.test(text)
// escaped once, never twice: the name reads A&B, not A&amp;B, in the file a person opens
const twice = (text) => /&amp;(?:amp|lt|gt|quot);/.test(text)

test('a project name and description with "&", "<script>" and an <img> handler are escaped in every kit: print document, website pages and logo files', async () => {
  const { default: JSZip } = await import('jszip')
  const warn = console.warn
  console.warn = () => {}
  const problems = []
  try {
    for (const theme of KITS) {
      for (const freeEdition of [false, true]) {
        const { html } = await renderThemeExport({ theme, row: 'slides', format: 'pdf', design: HOSTILE_DESIGN, projectName: HOSTILE, page: '16x9', freeEdition }, E)
        for (const at of rawAmps(html)) problems.push(`${theme} pdf: ${at}`)
        if (injected(html)) problems.push(`${theme} pdf: script`)
        if (twice(html)) problems.push(`${theme} pdf: escaped twice`)
      }
      const res = await ask('pro-1', { theme, row: 'slides', format: 'html', design: HOSTILE_DESIGN, projectName: HOSTILE })
      assert.equal(res.code ?? 200, 200, theme)
      const zip = await JSZip.loadAsync(res.buffer)
      for (const [name, entry] of Object.entries(zip.files)) {
        if (entry.dir || !/\.(html|svg)$/.test(name)) continue
        const text = await entry.async('string')
        for (const at of rawAmps(text)) problems.push(`${theme} ${name}: ${at}`)
        if (injected(text)) problems.push(`${theme} ${name}: script`)
        if (twice(text)) problems.push(`${theme} ${name}: escaped twice`)
      }
    }
  } finally { console.warn = warn }
  assert.deepEqual(problems, [])
})

// A customer's book, counted by hand (not read back from the engine): the page counts a person is promised, through the real route,
// for the 16:9 and A4 pages (the PNG pages are rasterised from this same print document). Free is refused for three kits, allowed Toolbook.
// Seen to fail: add a page to a kit's PRO list (or drop one) in v2/index.js and the count here is off; let a locked kit through for Free
// in assertThemeAccess and the 403 here is a 200.
const BOOK_PAGES = DRAWN
for (const [theme, pages] of Object.entries(BOOK_PAGES)) {
  test(`${theme}: the route gives ${pages} pages at 16:9 and at A4, and Free is ${theme === '45-uil4b' ? 'allowed the whole book' : 'refused with pro_required'}`, async () => {
    for (const page of ['16x9', 'a4-portrait']) {
      const pro = await ask('pro-1', { theme, row: 'slides', format: 'pdf', page, design, projectName: NAME })
      assert.equal(pro.code, 200, `${page}: Pro downloads`)
      assert.equal(pagesIn(pro.body.html), pages, `${page}: Pro gets ${pages} pages`)
      const free = await ask('free-1', { theme, row: 'slides', format: 'pdf', page, design, projectName: NAME })
      if (theme === '45-uil4b') {
        assert.equal(free.code ?? 200, 200, `${page}: Free gets Toolbook`)
        assert.equal(pagesIn(free.body.html), pages, `${page}: Free gets all ${pages} pages`)
      } else {
        assert.equal(free.code, 403, `${page}: a locked kit`)
        assert.equal(free.body.code, 'pro_required')
      }
    }
  })
}
