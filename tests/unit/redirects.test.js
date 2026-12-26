// Retired URLs must be answered with an HTTP 301, once, straight to a live page.
//
// WHAT THIS GUARDS, and why it is not theoretical. Before the 2026-08-20 Create
// route migration, `vercel.json` had **no `redirects` key at all** — 29 rewrites
// and 2 headers, nothing else. A retired URL matched no explicit rewrite, fell
// to the catch-all, and was served `dist/404.html`. That shell contains
// `id="root"` and the app bundle, so it boots the SPA and React Router performs
// the redirect: the USER always arrived. What the crawler got was a document
// carrying `noindex`, with no 301 anywhere, so 24 retired URLs passed no link
// equity to their replacements and nothing in the build noticed.
//
// The migration moved 24 more URLs — the Create tools, the pages most likely to
// hold real search value — so shipping it the old way would have applied that
// leak to all of them at once.
//
// Every test below is written against the OBSERVABLE contract (the emitted
// vercel.json, the route table the router is built from, the built shells) and
// not against the shape of any one file, because "the source text still says
// X" is exactly the assertion this migration broke four times over.
//
// NOT VERIFIED ANYWHERE HERE: what status code Vercel returns in production for
// the catch-all rewrite. This suite cannot reach the live site and
// `npm run preview` does not apply vercel.json. Treat it as unknown.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  HELD_ROUTES,
  LEGACY_REDIRECTS,
  CREATE_ROUTE_MIGRATION,
  CLIENT_REDIRECT_ROUTES,
  EARLY_RETURN_REDIRECTS,
  mergeRedirectQuery,
} from '../../src/data/legacyRoutes.js'
import { CREATE_GROUPS, createRoutes, resolveTool } from '../../src/data/toolTree.js'
import { PAGE_TITLES } from '../../src/data/routeMetaMap.js'
import { buildRedirects, buildRewrites, prerenderRoutes } from '../../scripts/sync-vercel-rewrites.mjs'
import { sitemapRoutes } from '../../scripts/route-matrix.mjs'
import { canonicalUrl } from '../../src/utils/routeMeta.js'

const read = (p) => fs.readFileSync(path.join(process.cwd(), p), 'utf8')
const vercel = () => JSON.parse(read('vercel.json'))
const built = fs.existsSync(path.join(process.cwd(), 'dist', 'index.html'))

// Fragment- and query-stripped destination — `/learn/help#about` routes to the
// page `/learn/help`, and `/feedback?from=support` to `/feedback`.
const destPath = (d) => d.split('#')[0].split('?')[0]

// The Create routes as they stood the day before the migration. Frozen on
// purpose: this is history, not configuration, and the whole point of the test
// is that these exact strings keep 301-ing after nobody remembers them.
const PRE_MIGRATION_CREATE_ROUTES = [
  '/color', '/color/palette', '/color/semantic', '/color/tint', '/color/gradient',
  '/color/contrast', '/icons-emoji', '/icons', '/emoji', '/typography',
  '/fontgallery', '/fontpairs', '/typescale', '/ui-builder-cat', '/ui-builder',
  '/box-shadow', '/imagery', '/file-converter', '/ratio',
  '/ai-tools', '/alt-text', '/ai-prompt', '/landing-prompts',
]
// Aliases added to the migration after the first sweep. They get the same 301 check,
// but stay out of the retired-link scan: a bare `/fonts` also matches font folder
// paths in code (`.../fonts`), which are not links.
const LATER_CREATE_ALIASES = ['/fonts']

for (const [from, to, component] of [
  ['/principles', '/learn/principles', 'DesignPrinciples'],
  ['/help', '/learn/help', 'HelpCentre'],
]) {
  test(`${from} permanently redirects to ${to} at the edge and in the client`, () => {
    assert.deepEqual(vercel().redirects.filter((r) => r.source === from), [
      { source: from, destination: to, permanent: true },
    ])
    assert.deepEqual(CLIENT_REDIRECT_ROUTES.filter(([source]) => source === from), [[from, to]])
    const app = read('src/App.jsx')
    assert.ok(app.includes(`<Route path="${to}" element={<${component} />} />`))
    assert.ok(!app.includes(`<Route path="${from}"`))
  })
}

test('Help fragment aliases redirect directly to the Learn page', () => {
  for (const [from, to] of [['/about', '/learn/help#about'], ['/faq', '/learn/help#faq']]) {
    assert.deepEqual(vercel().redirects.find((r) => r.source === from), {
      source: from, destination: to, permanent: true,
    })
    assert.ok(CLIENT_REDIRECT_ROUTES.some(([source, destination]) => source === from && destination === to))
  }
})

/* ── The redirects themselves ─────────────────────────────────────────────── */

test('every retired URL redirects exactly once', () => {
  const sources = vercel().redirects.map((r) => r.source)
  const seen = new Map()
  for (const s of sources) seen.set(s, (seen.get(s) || 0) + 1)
  const duplicated = [...seen].filter(([, n]) => n > 1).map(([s]) => s)
  assert.deepEqual(duplicated, [],
    `these paths have more than one redirect rule, so which one fires depends on order: ${duplicated.join(', ')}`)
  assert.equal(sources.length, LEGACY_REDIRECTS.length + HELD_ROUTES.length)
})

test('every redirect is permanent, except a page held back for now', () => {
  // Vercel spells 308 as `permanent: true`. It is NOT the default: omit it, or
  // set it false, and Vercel emits a 307/302, which tells Google the old URL is
  // still the canonical one and to keep it indexed — the exact opposite of what
  // a permanent rename needs, and a failure that looks identical in a browser.
  const held = new Set(HELD_ROUTES.map(([from]) => from))
  for (const r of vercel().redirects.filter((r) => !held.has(r.source))) {
    assert.equal(r.permanent, true,
      `${r.source} is not permanent — it would keep the old URL indexed`)
  }
})

test('a held page is sent on by a temporary redirect and is advertised nowhere', async () => {
  const { prerenderRoutes, clientOnlyRoutes } = await import('../../scripts/route-matrix.mjs')
  const config = vercel()
  const sitemap = read('public/sitemap.xml'), llms = read('public/llms.txt')
  const tables = new Set([...LEGACY_REDIRECTS.map(([from]) => from), ...HELD_ROUTES.map(([from]) => from)])
  for (const [from, lands] of [['/auto-builder', '/tools'], ['/create/auto-builder', '/tools'], ['/compare/coolors', '/tools'], ['/compare/guideit', '/tools'], ['/discover/buttons', '/discover']]) {
    const to = HELD_ROUTES.find(([source]) => source === from)?.[1]
    assert.equal(to, lands, `${from} is held`)
    assert.ok(!tables.has(to), `${from} would chain`)
    assert.deepEqual(config.redirects.filter((r) => r.source === from), [{ source: from, destination: to, permanent: false }])
    assert.ok(!config.rewrites.some((r) => r.source === from), `${from} is still served`)
    assert.ok(!prerenderRoutes().includes(from) && !clientOnlyRoutes().includes(from), `${from} still gets a page`)
    assert.ok(!sitemap.includes(`uil4b.com${from}<`), `${from} is in sitemap.xml`)
    assert.ok(!llms.includes(`uil4b.com${from})`), `${from} is in llms.txt`)
  }
})

test('no redirect chains: no destination is itself a redirect source', () => {
  // A chain (/palette → /color/palette → /create/palette) bleeds signal at each
  // hop and Google stops following after a few. This is the assertion that
  // catches the specific mistake the migration invited: leaving the eight old
  // colour/media aliases pointed at paths that were themselves moving.
  const sources = new Set(LEGACY_REDIRECTS.map(([from]) => from))
  const chained = LEGACY_REDIRECTS
    .filter(([, to]) => sources.has(destPath(to)))
    .map(([from, to]) => `${from} → ${to} → (redirects again)`)
  assert.deepEqual(chained, [],
    `retarget these at their FINAL destination instead of adding a hop:\n  ${chained.join('\n  ')}`)
})

test('no redirect loops, including the long way round', () => {
  // Walking it rather than trusting the no-chains test to imply it: if a future
  // edit ever allows one hop, this is what stops that hop closing a cycle and
  // hanging the browser.
  const next = new Map(LEGACY_REDIRECTS.map(([from, to]) => [from, destPath(to)]))
  for (const [start] of LEGACY_REDIRECTS) {
    const walked = new Set([start])
    let at = next.get(start)
    let hops = 0
    while (at !== undefined && next.has(at)) {
      assert.ok(!walked.has(at), `${start} loops back to ${at}`)
      walked.add(at)
      at = next.get(at)
      assert.ok((hops += 1) < 10, `${start} redirects more than 10 times — that is a cycle`)
    }
  }
})

test('every redirect lands on a page that actually exists', () => {
  for (const [from, to] of LEGACY_REDIRECTS) {
    const dest = destPath(to)
    const real = Boolean(PAGE_TITLES[dest]) || Boolean(resolveTool(dest).group)
    assert.ok(real, `${from} redirects to ${to}, which is not a route this app serves`)
    assert.notEqual(dest, from, `${from} redirects to itself`)
  }
})

test('vercel.json is exactly what the generator produces — no hand-edit drift', () => {
  assert.deepEqual(vercel().redirects, buildRedirects(),
    'run `npm run sync:rewrites` — vercel.json and src/data/legacyRoutes.js disagree')
})

test('the edge and the client answer the same question the same way', () => {
  // App.jsx renders CLIENT_REDIRECT_ROUTES as <Navigate>; vercel.json emits the
  // 301s. Two implementations of one decision is how they drift, so both come
  // off the same table — and the split has to stay complete.
  const covered = [...CLIENT_REDIRECT_ROUTES.map(([from]) => from), ...EARLY_RETURN_REDIRECTS].sort()
  // A held Create page is dispatched above the router, so only the edge can hold it.
  const held = HELD_ROUTES.map(([from]) => from).filter((from) => !from.startsWith('/create/'))
  assert.deepEqual(covered, [...LEGACY_REDIRECTS.map(([from]) => from), ...held].sort(),
    'a retired path is redirected at the edge but has no client-side fallback (or vice versa)')

  // …and App.jsx has to actually render them. Checked against the source
  // because there is nothing else to check: with the 301s in place the client
  // fallback is invisible in production, so it can be deleted and every other
  // test here stays green while `vite preview` — the thing the browser
  // acceptance suite runs against — starts 404-ing 24 retired URLs.
  const app = read('src/App.jsx')
  assert.match(app, /CLIENT_REDIRECT_ROUTES\.map\(/,
    'App.jsx no longer renders the client-side redirect fallback')
  assert.match(app, /<Route[^>]*path=\{from\}[^>]*element=\{<(?:Navigate|LegacyRedirect) to=\{to\}/,
    'the mapped redirect routes no longer render a <Navigate> (via LegacyRedirect)')
  for (const early of EARLY_RETURN_REDIRECTS) {
    assert.ok(app.includes(`'${early}'`),
      `${early} is listed as an early-return redirect but App.jsx does not mention it`)
  }
})

test('every client-side retired path lands on its destination and keeps the visitor\'s query', () => {
  // The client router redirects through mergeRedirectQuery. Walked over the whole
  // table rather than over /support alone, so a retired path that quietly drops
  // utm_* tags or a #fragment on the way through is named here.
  const incoming = '?utm_source=email&ref=abc'
  for (const [from, to] of CLIENT_REDIRECT_ROUTES) {
    const landed = mergeRedirectQuery(to, incoming)
    const url = new URL(landed, 'https://example.test')
    assert.equal(url.pathname, destPath(to), `${from} no longer lands on ${destPath(to)} (got ${landed})`)
    assert.equal(url.hash, to.includes('#') ? `#${to.split('#')[1]}` : '', `${from} lost or invented a fragment`)
    assert.equal(url.searchParams.get('utm_source'), 'email', `${from} dropped the visitor's utm_source`)
    assert.equal(url.searchParams.get('ref'), 'abc', `${from} dropped the visitor's ref`)
    // The destination's own parameters survive beside the visitor's.
    const own = new URLSearchParams(to.split('#')[0].split('?')[1] || '')
    for (const [key, value] of own) assert.equal(url.searchParams.get(key), value, `${from} lost its own ${key}`)
    // With nothing incoming the destination comes back exactly as listed.
    assert.equal(mergeRedirectQuery(to, ''), to)
  }
})

test('mergeRedirectQuery keeps every repeated incoming value and lets the destination\'s own keys win', () => {
  const landed = new URL(mergeRedirectQuery('/feedback?from=support', '?ref=invoice&ref=retry&from=other'), 'https://example.test')
  assert.deepEqual(landed.searchParams.getAll('ref'), ['invoice', 'retry'])
  assert.deepEqual(landed.searchParams.getAll('from'), ['support'])
})

/* ── The Create migration specifically ────────────────────────────────────── */

test('every pre-migration Create URL has exactly one 301 to a /create/ route', () => {
  const bySource = new Map(vercel().redirects.map((r) => [r.source, r]))
  for (const old of [...PRE_MIGRATION_CREATE_ROUTES, ...LATER_CREATE_ALIASES]) {
    const hit = bySource.get(old)
    assert.ok(hit, `${old} was a live Create URL and now 404s — it must 301`)
    assert.equal(hit.permanent, true, `${old} must be a 301`)
    assert.match(hit.destination, /^\/create\//,
      `${old} must land under /create/ (founder decision 4, 2026-08-20)`)
  }
  assert.equal(CREATE_ROUTE_MIGRATION.length,
    PRE_MIGRATION_CREATE_ROUTES.length + LATER_CREATE_ALIASES.length)
})

test('no pre-migration Create URL is still served as a live route', () => {
  const live = new Set(createRoutes())
  for (const old of PRE_MIGRATION_CREATE_ROUTES) {
    assert.ok(!live.has(old),
      `${old} is both a live route and a redirect source — the redirect would never fire`)
  }
})

test('every route in CREATE_GROUPS resolves', () => {
  // CREATE_GROUPS is the owner: createRoutes() builds the router's Create table
  // from exactly these values, so a route here that resolves to nothing is a
  // page that renders the 404 while the nav still links to it.
  const routes = createRoutes()
  for (const group of CREATE_GROUPS) {
    for (const route of [group.home, ...group.tools.map((t) => t.route)]) {
      assert.match(route, /^\/create\/[a-z0-9-]+$/,
        `${route} is not a lowercase, hyphenated /create/<pagetitle> path`)
      assert.ok(routes.includes(route), `${route} is not in the router's Create table`)
      assert.ok(resolveTool(route).group, `${route} resolves to no Create group`)
      assert.ok(PAGE_TITLES[route], `${route} has no title — it would ship the homepage's`)
    }
  }
})

test('the slugs are unique, so no two tools claim one URL', () => {
  const routes = CREATE_GROUPS.flatMap((g) => [g.home, ...g.tools.map((t) => t.route)])
  assert.equal(new Set(routes).size, routes.length,
    `two Create entries share a route: ${routes.filter((r, i) => routes.indexOf(r) !== i).join(', ')}`)
})

// The boundary rule the scan below uses for one retired path. A `/` straight after `<` is the
// closing tag of an XML element (`</color>` in the Android colours file), not a link.
function retiredLinkRe(old) {
  return new RegExp(`(?<=\\.com|[^\\w.<-]|^)${old.replace(/[-/]/g, '\\$&')}(?![\\w/-])`)
}

test('CONTROL: the retired-URL boundary ignores a closing XML tag and still catches a real link', () => {
  const re = retiredLinkRe('/color')
  assert.equal(re.test('<color name="x">#fff</color>'), false, 'a closing tag is not a link')
  assert.equal(re.test("to: '/color'"), true)
  assert.equal(re.test('<a href="/color">'), true)
  assert.equal(re.test('https://uil4b.com/color'), true)
  assert.equal(re.test('/color/ui'), false)
})

test('nothing shipped still links to a retired Create URL', () => {
  // FOUND THIS WAY, which is why it is a test and not a comment. The migration
  // sweep matched on file extension and so walked straight past
  // `public/llms.txt`, which listed twelve Create tools by absolute URL. Every
  // one of them would still have RESOLVED — that is what the 301s are for — so
  // no other test here, and no gate, would have gone red. It would simply have
  // shipped a curated index of our own site pointing at the old names.
  //
  // Scoped to the 24 Create paths on purpose. `tools.jsx` legitimately still
  // carries retired /docs-* and /resources entries (it is the stale
  // Sidebar/search registry, retired separately), and App.jsx names /color/ui
  // because it is a redirect SOURCE.
  const roots = ['src', 'public', 'api']
  // The 10-inuse guidelines module strips a declaration with the regex literal
  // /box-shadow[^;]*;?/, which reads like a path to this scan but is no link. The Fieldwork kit's tokens rewrite a declaration
  // with /box-shadow:0 0 0 1px/g, the same kind of regex literal.
  const skip = new Set([
    path.join('src', 'data', 'legacyRoutes.js'),
    path.join('api', '_lib', 'exportThemes', 'themes', '10-inuse', 'guidelines.js'),
    path.join('api', '_lib', 'exportThemes', 'fonts', 'v2', '03_themes', '42_fieldwork', 'tokens.js'),
  ])
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) return walk(full)
    return /\.(js|jsx|mjs|json|xml|txt|html|md)$/.test(e.name) ? [full] : []
  })

  const offences = []
  for (const root of roots) {
    for (const file of walk(path.join(process.cwd(), root))) {
      const rel = path.relative(process.cwd(), file)
      if (skip.has(rel)) continue
      const body = fs.readFileSync(file, 'utf8')
      for (const old of PRE_MIGRATION_CREATE_ROUTES) {
        // The same boundary rule the migration itself was performed with:
        //  · a following word char, hyphen or slash means a different, longer
        //    path — /icons must not match inside /icons-emoji, and /color must
        //    not match inside /color/ui, which is a redirect SOURCE and belongs
        //    in App.jsx. Every deeper retired path is in this list in its own
        //    right, so nothing is lost by requiring an exact segment match;
        //  · a preceding word char or hyphen means a deeper segment, so /color
        //    does NOT match inside /create/color — EXCEPT after `.com`, which
        //    is an absolute URL and exactly the case llms.txt got wrong;
        //  · a preceding dot is a relative module path (./color.js), not a link.
        const re = retiredLinkRe(old)
        if (re.test(body)) offences.push(`${rel} → ${old}`)
      }
    }
  }
  assert.deepEqual(offences, [],
    `these still name a retired Create URL:\n  ${offences.join('\n  ')}`)
})

/* ── The redirect layer against the rewrite layer ─────────────────────────── */

test('no path is both redirected and rewritten', async () => {
  // Vercel evaluates redirects before rewrites, so a path in both would 301 and
  // its rewrite would be dead — harmless today, but it means one of the two is
  // wrong and nothing would say which.
  const rewrites = buildRewrites(prerenderRoutes())
  const explicit = new Set(rewrites.filter((r) => !r.source.includes('?!')).map((r) => r.source))
  for (const [from] of LEGACY_REDIRECTS) {
    assert.ok(!explicit.has(from),
      `${from} has both a 301 and an explicit rewrite — it is being prerendered AND redirected`)
  }
})

test('every live Create tool is advertised in the sitemap', async () => {
  // The counterpart to the redirects: a 301 into a page the sitemap never names
  // hands Google a destination it has no reason to crawl.
  const advertised = new Set(await sitemapRoutes())
  for (const group of CREATE_GROUPS) {
    if (group.soon) continue
    for (const tool of group.tools) {
      if (tool.soon || tool.hidden) continue
      assert.ok(advertised.has(tool.route),
        `${tool.route} is live but missing from public/sitemap.xml`)
    }
  }
})

test('no still-building Create route is advertised', async () => {
  const advertised = new Set(await sitemapRoutes())
  for (const group of CREATE_GROUPS) {
    for (const tool of group.tools) {
      if (!tool.soon && !group.soon) continue
      assert.ok(!advertised.has(tool.route),
        `${tool.route} renders the workshop state but is advertised as indexable`)
    }
  }
})

/* ── No canonical destination serves noindex ──────────────────────────────── */

test('every listed prerendered route is indexable and serves the runtime\'s own canonical', {
  skip: !built && 'run `npm run build` first',
}, async () => {
  // Listed destinations must remain indexable. Hidden tools keep their shells
  // for direct links but deliberately opt out of indexing.
  //
  // The canonical is compared against canonicalUrl() rather than against
  // `origin + route`. Those agree on every route but one, and the exception is
  // the point: /home is canonicalised onto `/`, so a self-canonical assertion
  // would demand the shell contradict what App.jsx writes a moment later.
  // Comparing against the function the runtime uses keeps this a check that the
  // SERVED head matches the HYDRATED head, which is what it was always for.
  for (const route of prerenderRoutes()) {
    if (resolveTool(route).tool?.hidden) continue
    const html = read(`dist${route}/index.html`)
    const robots = html.match(/<meta\s+name="robots"\s+content="([^"]*)"/)?.[1]
    assert.ok(robots, `dist${route}/index.html has no robots tag at all`)
    assert.ok(!robots.includes('noindex'),
      `${route} is a canonical destination but serves ${robots}`)
    const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/)?.[1]
    assert.equal(canonical, canonicalUrl(route),
      `dist${route}/index.html serves a canonical the runtime would not write`)
  }
})

test('every hidden tool is held offline, or served noindex,follow with no canonical', {
  skip: !built && 'run `npm run build` first',
}, () => {
  const hiddenRoutes = prerenderRoutes().filter((route) => resolveTool(route).tool?.hidden)
  const held = new Set(HELD_ROUTES.map(([from]) => from))
  const hiddenTools = CREATE_GROUPS.filter((g) => !g.soon).flatMap((g) => g.tools).filter((t) => t.hidden && !t.soon).map((t) => t.route)
  for (const path of hiddenTools) {
    assert.ok(held.has(path) || hiddenRoutes.includes(path), `${path} is hidden but is neither held nor served as a noindex shell`)
  }
  for (const route of hiddenRoutes) {
    const html = read(`dist${route}/index.html`)
    const robots = html.match(/<meta\s+name="robots"\s+content="([^"]*)"/)?.[1]
    assert.equal(robots, 'noindex,follow', `${route} must not be indexed but must allow link following`)
    assert.doesNotMatch(html, /<link\s+rel="canonical"/,
      `${route} is hidden and must not assert a canonical`)
  }
})

test('every prerendered 301 destination is indexable or a hidden-tool shell', {
  skip: !built && 'run `npm run build` first',
}, async () => {
  const prerendered = new Set(prerenderRoutes())
  for (const [from, to] of LEGACY_REDIRECTS) {
    const dest = destPath(to)
    if (!prerendered.has(dest)) continue
    if (resolveTool(dest).tool?.hidden) continue
    const html = read(`dist${dest}/index.html`)
    assert.doesNotMatch(html, /content="[^"]*noindex/,
      `${from} 301s to ${dest}, which is served noindex — the link equity goes nowhere`)
  }
})
