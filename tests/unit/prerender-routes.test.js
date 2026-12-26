// Prerendering only works if four things agree: the route matrix (which routes
// get a shell), routeMetaMap.js (what each one says), src/utils/routeMeta.js
// (what each one tells a crawler to do), and vercel.json's rewrites (whether
// the prerendered file is ever actually served).
//
// WHAT THIS GUARDS. A client-rendered SPA served one index.html for every URL,
// so every route shipped the HOMEPAGE's title, description and — worst —
// the HOMEPAGE's canonical, telling crawlers to drop 25 URLs. The
// prerender fixes that, but it is silent: if a rewrite is missing, or a route
// has no title, the build still passes and the served HTML quietly reverts to
// the homepage's metadata. Nothing would notice.
//
// The route list used to be public/sitemap.xml itself. It is now the explicit
// matrix in scripts/route-matrix.mjs, because one list could not express a
// route that must be PRERENDERED but NOT ADVERTISED — see that file, and see
// the sitemap-containment test below for what replaced the equality.
//
// So these assert the agreement rather than the mechanism.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { rewriteHead } from '../../scripts/prerender.mjs'
import { applyPricingHtml } from '../../scripts/site-pricing.mjs'
import { buildRewrites, prerenderRoutes } from '../../scripts/sync-vercel-rewrites.mjs'
import {
  CREATE_HOMES_THAT_RENDER,
  allKnownRoutes,
  classifyRoute,
  routeMatrix,
  sitemapRoutes,
  sitemapUrls,
  unadvertised,
} from '../../scripts/route-matrix.mjs'
import { ORIGIN, advertisedRoutes, buildSitemap, lastmodFor } from '../../scripts/sync-sitemap.mjs'
import { isHeldRoute } from '../../src/data/legacyRoutes.js'
import { DEFAULT_DESCRIPTION, PAGE_DESCRIPTIONS, PAGE_TITLES } from '../../src/data/routeMetaMap.js'
import { CREATE_GROUPS, resolveTool } from '../../src/data/toolTree.js'
import { LEARN_ARTICLE_ROUTES } from '../../src/data/learnIndex.js'
import { canonicalUrl, robotsFor } from '../../src/utils/routeMeta.js'
import { articleFor } from '../../scripts/route-schema.mjs'
import { DEFAULT_CARD, cardFor } from '../../scripts/share-cards.mjs'

const read = (p) => fs.readFileSync(path.join(process.cwd(), p), 'utf8')

test('Learn reference pages replace the retired roots in prerender and sitemap routes', () => {
  for (const name of ['principles', 'help']) {
    const old = `/${name}`
    const route = `/learn/${name}`
    assert.equal(classifyRoute(old).prerender, false)
    assert.equal(classifyRoute(route).prerender, true)
    assert.ok(prerenderRoutes().includes(route))
    assert.ok(!prerenderRoutes().includes(old))
    assert.ok(advertisedRoutes().includes(route))
    assert.ok(!advertisedRoutes().includes(old))
  }
})
const vercel = () => JSON.parse(read('vercel.json'))

// Routes deliberately prerendered with the HOMEPAGE's own metadata, because
// they ARE the homepage under another URL. src/utils/routeMeta.js canonicalises
// /home onto /, and a canonicalised duplicate is supposed to carry its target's
// title and description — that is what makes it a duplicate rather than a
// second page competing for the same query. The two assertions below exist to
// catch a route that ships homepage metadata BY ACCIDENT, which is a different
// thing, so the alias is named here rather than weakening the rule.
const CANONICAL_ALIASES = ['/home']

test('every indexable route has its own title — none inherits the homepage', () => {
  const routes = prerenderRoutes()
  assert.ok(routes.length >= 20, `expected the matrix to list real routes, got ${routes.length}`)
  const homeTitle = PAGE_TITLES['/']
  for (const route of routes) {
    const title = PAGE_TITLES[route]
    assert.ok(title, `${route} is in the route matrix but has no entry in routeMetaMap.js`)
    if (CANONICAL_ALIASES.includes(route)) {
      assert.equal(title, homeTitle,
        `${route} is canonicalised onto / and must carry the homepage title, not a rival one`)
      continue
    }
    assert.notEqual(title, homeTitle, `${route} would ship the homepage title`)
  }
})

test('every indexable route has its own description', () => {
  const routes = prerenderRoutes()
  for (const route of routes) {
    const description = PAGE_DESCRIPTIONS[route]
    assert.ok(description, `${route} has no description of its own`)
    if (CANONICAL_ALIASES.includes(route)) continue
    assert.notEqual(description, DEFAULT_DESCRIPTION,
      `${route} would ship the generic default description`)
  }
})

test('THE ONE THAT MATTERS: vercel.json serves the prerendered file for every route', async () => {
  // The catch-all `/((?!api/|assets/).*)` → `/index.html` sends everything to
  // the root shell. Vercel is documented to check the filesystem first, which
  // would make that harmless — but Vite's own preview server does the opposite
  // (its SPA fallback wins), which is exactly how a prerender ships and does
  // nothing while every gate stays green. So each route is matched explicitly,
  // ahead of the catch-all, and this asserts none is missing.
  const routes = prerenderRoutes()
  const rewrites = vercel().rewrites
  for (const route of routes) {
    const hit = rewrites.find(r => r.source === route)
    assert.ok(hit, `vercel.json has no rewrite for ${route} — the catch-all would swallow it`)
    assert.equal(hit.destination, `${route}/index.html`)
  }
})

test('there is no catch-all: an unknown path must be able to answer 404', async () => {
  const rewrites = vercel().rewrites
  // The catch-all `/((?!api/|assets/).*)` → `/404.html` served the right page
  // with status 200 for every unknown path. Each route is now listed by exact
  // path; tests/unit/real-404.test.js walks Vercel's order end to end.
  assert.ok(!rewrites.some(r => r.source.includes('?!') || r.source.includes('(')),
    'a pattern rewrite is back — every unknown path would answer 200 again')
})

test('the API share route survives, and client-only routes still reach the SPA', async () => {
  const rewrites = vercel().rewrites
  assert.equal(rewrites[0].source, '/p/:code', 'the share shortlink must stay first')
  assert.equal(rewrites[0].destination, '/api/share?c=:code')
  // Client-only routes that are deliberately NOT prerendered (they are
  // noindexed, gated or redirect-only) are rewritten, by exact path, to their
  // own noindex shell. It is the same SPA shell, so React still boots and
  // renders the real page; the difference is the head it arrives with.
  for (const clientOnly of ['/settings', '/projects', '/checkout', '/login']) {
    const hit = rewrites.find(r => r.source === clientOnly)
    assert.ok(hit, `${clientOnly} has no rewrite — it would answer 404`)
    assert.equal(hit.destination, `${clientOnly}/index.html`,
      `${clientOnly} must boot the SPA from its own noindex shell`)
  }
  // /discover moved the other way: it is a real page with real content and is
  // now prerendered and advertised.
  //
  // /learn followed it. It was in the list above while it was a landing page
  // over an empty library; it now carries the Learn articles, its hero no
  // longer says "coming soon", and SOON_SURFACES in route-matrix.mjs is empty.
  // Every article gets its own shell for the same reason /discover does.
  assert.ok(rewrites.some(r => r.source === '/discover'),
    '/discover is indexable content and should have its own prerendered shell')
  assert.ok(rewrites.some(r => r.source === '/learn'),
    '/learn has articles on it now and should have its own prerendered shell')
  for (const route of LEARN_ARTICLE_ROUTES) {
    assert.ok(rewrites.some(r => r.source === route),
      `${route} is a published article and needs its own shell`)
  }
})

test('vercel.json is exactly what the generator produces — no hand-edit drift', async () => {
  const expected = buildRewrites(prerenderRoutes())
  assert.deepEqual(vercel().rewrites, expected,
    'run `npm run sync:rewrites` — vercel.json and the sitemap disagree')
})

// ── The matrix ──────────────────────────────────────────────────────────────

test('THE COMPLETENESS ONE: every route the app can render is classified', () => {
  // The failure this exists for is silence. A route that is neither prerendered
  // nor excluded-with-a-reason is a route nobody decided about — it just falls
  // through to vercel.json's catch-all and is served the noindex 404 shell,
  // which is a real answer given by nobody. That is how a public page stays
  // uncrawlable for a year while every gate stays green.
  const { routes, excluded } = routeMatrix()
  const known = allKnownRoutes()
  assert.ok(known.length >= 60,
    `expected to enumerate the whole route surface, found only ${known.length}`)
  assert.equal(routes.length + excluded.length, known.length,
    'a route is neither in the matrix nor in the exclusion list')
  for (const row of excluded) {
    assert.ok(row.reason && row.reason.length > 12,
      `${row.route} is excluded without a usable reason`)
  }
})

test('no excluded category is empty, or the rule behind it has quietly died', () => {
  // Each of these is a rule that was set by name. If one stops
  // matching anything, either the app changed or the rule broke — and a rule
  // that silently matches nothing excludes nothing.
  const { excluded } = routeMatrix()
  const has = (needle) => excluded.some((r) => r.reason.includes(needle))
  for (const needle of ['retired URL', 'private, authenticated or admin', 'Soon', 'category home']) {
    assert.ok(has(needle), `nothing is excluded as "${needle}" any more`)
  }
})

test('nothing behind RequireAuth or RequireAdmin is prerendered', () => {
  // Stated as paths rather than by re-deriving the rule, because this is the
  // assertion that matters and it must not be able to pass by
  // agreeing with a broken implementation of itself.
  const routes = prerenderRoutes()
  for (const gated of [
    '/projects', '/checkout', '/checkout/return', '/admin', '/style-guide',
    '/settings', '/login', '/onboarding',
  ]) {
    assert.ok(!routes.includes(gated), `${gated} is gated and must never be prerendered`)
  }
})

test('no Soon route is prerendered', () => {
  const routes = prerenderRoutes()
  const soon = []
  for (const group of CREATE_GROUPS) {
    if (group.soon) soon.push(group.home)
    for (const tool of group.tools) if (tool.soon) soon.push(tool.route)
  }
  assert.ok(soon.length >= 4, `expected the Create tree to still hold Soon routes, found ${soon.length}`)
  for (const route of soon) {
    assert.ok(!routes.includes(route), `${route} is still in the workshop and must not be prerendered`)
  }
  // /learn is no longer in this set. SOON_SURFACES in route-matrix.mjs is
  // empty because the surface shipped content; what remains asserted is that
  // the mechanism still only excludes routes the Create tree calls Soon.
  assert.ok(routes.includes('/learn'),
    '/learn has published articles and must be prerendered')
})

test('CANONICAL AND NOINDEX TRUTH: hidden shells are noindex and listed shells are indexable', () => {
  // Hidden tools still get shells; only listed tools get indexable metadata.
  for (const route of prerenderRoutes()) {
    assert.equal(robotsFor(route), resolveTool(route).tool?.hidden ? 'noindex,follow' : 'index,follow,max-image-preview:large',
      `${route} is prerendered but the runtime marks it ${robotsFor(route)}`)
    assert.match(canonicalUrl(route), /^https:\/\/uil4b\.com(\/|\/\S+)$/,
      `${route} has no usable canonical`)
  }
  // /home is the reason this matters: its canonical is NOT origin + its own
  // path. prerender.mjs used to build `ORIGIN + route`, which would have
  // self-canonicalised the site's most-linked URL against the homepage it
  // duplicates. Pinned by value because it is the whole point.
  assert.equal(canonicalUrl('/home'), 'https://uil4b.com/',
    '/home must canonicalise onto the homepage, not onto itself')
})

test('the sitemap is a SUBSET of the matrix, and every extra route is explainable', async () => {
  // Containment, not equality. Everything advertised must be prerendered — an
  // advertised URL served the 404 shell is worse than not advertising it. The
  // reverse is deliberately allowed: /home is prerendered so it stops unfurling
  // as "Page not found", and is kept out of the sitemap because it is
  // canonicalised onto /.
  const routes = prerenderRoutes()
  const sitemap = await sitemapRoutes()
  assert.ok(sitemap.length >= 20, `the sitemap advertises only ${sitemap.length} routes`)
  for (const route of sitemap) {
    assert.ok(routes.includes(route),
      `${route} is advertised in sitemap.xml but gets no prerendered shell`)
  }
  // Hidden tools keep their shells without being advertised. Other omissions
  // must be canonical aliases.
  for (const route of unadvertised(routes, sitemap)) {
    if (resolveTool(route).tool?.hidden) continue
    assert.notEqual(canonicalUrl(route), `https://uil4b.com${route}`,
      `${route} is prerendered, self-canonical and NOT in sitemap.xml — either `
      + 'advertise it or explain why it is prerendered at all')
  }
})

// ── The sitemap is generated, and both directions are asserted ──────────────

test('public/sitemap.xml is exactly what the generator produces — no hand-edit drift', async () => {
  // The same guard vercel.json has had since #325, and for the same reason: a
  // generated file that anyone can hand-edit is a hand-written file with a
  // misleading comment on top. Text comparison, not set comparison — the set is
  // checked below; this catches the origin, the ordering and the shape.
  //
  // Line endings are normalised on BOTH sides, and that is not a softening: the
  // repo has no .gitattributes and this machine checks out with
  // core.autocrlf=true, so the file arrives CRLF on Windows and LF on CI while
  // the generator always writes LF. Comparing raw bytes would fail for every
  // Windows contributor on a clean checkout — a red build that says nothing
  // about the sitemap. Caught by mutation: `git checkout -- public/sitemap.xml`
  // made this test fail while the file was correct.
  const eol = (s) => s.replace(/\r\n/g, '\n')
  assert.equal(eol(read('public/sitemap.xml')), eol(buildSitemap()),
    'run `npm run sync:sitemap` — public/sitemap.xml has drifted from the route matrix')
})

test('THE DIRECTION THAT WAS NOT ASSERTED: every visible self-canonical prerendered route is advertised', async () => {
  // Visible, self-canonical shells are advertised; hidden tools keep shells
  // for direct links without appearing in the sitemap.
  const sitemap = new Set(await sitemapRoutes())
  const missing = prerenderRoutes().filter(
    (route) => !resolveTool(route).tool?.hidden
      && canonicalUrl(route) === `${ORIGIN}${route}` && !sitemap.has(route),
  )
  assert.deepEqual(missing, [],
    'these routes are prerendered and self-canonical but are not in sitemap.xml')
  // And the generator agrees about which routes those are, so the rule above
  // and the rule the file was written from cannot be two different rules.
  assert.deepEqual(advertisedRoutes(), ['/', ...[...sitemap].sort()])
})

test('nothing advertised is a URL we have canonicalised away', async () => {
  // The third leg, and the only one the generator cannot fake its way past:
  // this asks routeMeta.js directly rather than asking sync-sitemap.mjs whether
  // it agrees with itself. Break the generator rule and regenerate, and the two
  // tests above both still pass because both sides moved together — this one
  // does not, because canonicalUrl() has not moved.
  //
  // /home is the case. It is prerendered on purpose and canonicalised onto `/`,
  // so advertising it would be asking Google to crawl a URL whose own head
  // tells it to index a different one.
  for (const route of await sitemapRoutes()) {
    assert.equal(canonicalUrl(route), `${ORIGIN}${route}`,
      `${route} is advertised in sitemap.xml but canonicalises onto `
      + `${canonicalUrl(route)} — advertise the canonical, not the duplicate`)
  }
})

test('every advertised URL is absolute, on the canonical origin, and listed once', async () => {
  // sitemapRoutes() keeps only the pathname, so until now none of these three
  // could fail. An entry on http://uil4b.com is a different site to a crawler;
  // a duplicate `<loc>` was silently de-duplicated by the parser.
  const urls = await sitemapUrls()
  assert.ok(urls.length >= 20, `the sitemap advertises only ${urls.length} URLs`)
  assert.equal(new Set(urls).size, urls.length, 'a URL is advertised more than once')
  for (const loc of urls) {
    assert.ok(loc.startsWith(`${ORIGIN}/`),
      `${loc} is not on ${ORIGIN} — a crawler treats another host as another site`)
  }
  // The homepage is the entry the pathname parser drops on the floor, so it is
  // the one that could have gone missing without a single test noticing.
  assert.ok(urls.includes(`${ORIGIN}/`), 'the homepage is not advertised at all')
  // The origin is not written down here or in the generator: both ask
  // routeMeta.js, which is what stamps every canonical the site serves.
  assert.equal(ORIGIN, canonicalUrl('/').replace(/\/$/, ''))
})

test('the sitemap carries no hand-kept per-URL data left to go stale', async () => {
  // priority and changefreq are ignored by Google; lastmod was hand-typed and
  // had not been touched since 2026-08-22 while the pages behind it moved
  // through #325 and #332 — a lastmod a crawler learns to distrust is worse
  // than none. See scripts/sync-sitemap.mjs. Asserted rather than merely done,
  // because re-adding one by hand is exactly how this file rotted the first time.
  const xml = read('public/sitemap.xml')
  for (const field of ['priority', 'changefreq']) {
    assert.ok(!xml.includes(`<${field}>`),
      `sitemap.xml carries a hand-kept <${field}> again — it is not derived from anything`)
  }
  // lastmod is allowed on the Learn guides only, and only the registry's own
  // review date (`updated`), so it is derived and moves with the guide.
  const entries = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>(<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)]
  assert.ok(entries.length > 20, 'could not read the sitemap entries')
  for (const [, loc, , date] of entries) {
    const route = loc.replace(ORIGIN, '')
    if (date) {
      assert.ok(route.startsWith('/learn/'), `${route} carries a lastmod but is not a Learn guide`)
      assert.equal(`<lastmod>${date}</lastmod>`, lastmodFor(route), `${route}'s lastmod is not its review date`)
      assert.match(date, /^\d{4}-\d{2}-\d{2}$/)
    }
  }
  assert.ok(entries.some((e) => e[3]), 'no Learn guide carries a lastmod')
})

test('the category-home assumption is still true in the code it describes', () => {
  // scripts/route-matrix.mjs excludes EVERY Create category home because
  // CreateTool.jsx redirects them to their first tool. LIVE_TOOLS lives in a
  // .jsx module Node cannot import, so that is the one fact in the matrix which
  // is asserted rather than derived — and an unchecked assumption is just a
  // parallel list with better manners. This reads both source files.
  //
  // THE EXCEPTION IS GONE, 2026-09-18. `/create/color` was kept because App.jsx
  // intercepted it above CreateTool and rendered ColorLanding; that landing was
  // deleted when Spectrum became `/`, so the intercept went with
  // it and CREATE_HOMES_THAT_RENDER is empty. Both halves are asserted below —
  // the empty list, and the absence of the intercept — because an empty list
  // that App.jsx quietly contradicts is the same defect in the other
  // direction.
  const createTool = read('src/pages/CreateTool.jsx')
  const app = read('src/App.jsx')

  // The redirect branch that makes a category home not-a-page.
  assert.match(createTool, /if \(isHome && !group\.soon && !homeIsLive/,
    'CreateTool.jsx no longer redirects live category homes to their first tool — '
    + 'the four homes excluded from the matrix may now be real pages')

  assert.deepEqual([...CREATE_HOMES_THAT_RENDER], [])
  assert.ok(!/bare === '\/create\/color'/.test(app),
    'App.jsx intercepts /create/color above CreateTool again, so it renders a page '
    + 'and CREATE_HOMES_THAT_RENDER must say so — otherwise the route gets no shell')

  // And no excluded home has quietly become a live screen.
  const liveBlock = createTool.slice(createTool.indexOf('const LIVE_TOOLS'))
  for (const group of CREATE_GROUPS) {
    if (CREATE_HOMES_THAT_RENDER.includes(group.home)) continue
    assert.ok(!liveBlock.includes(`'${group.home}':`),
      `${group.home} is now in LIVE_TOOLS, so it renders a real screen and should `
      + 'be prerendered rather than excluded as a redirect')
  }
})

test('classifyRoute gives the FIRST true reason, not just any true one', () => {
  // A route can be several things at once. `/typography` is a retired URL that
  // points at a category home that redirects; the honest answer is the one the
  // edge acts on first, because that is what actually happens to the request.
  assert.equal(classifyRoute('/typography').prerender, false)
  assert.match(classifyRoute('/typography').reason, /retired URL/)
  assert.match(classifyRoute('/create/typography').reason, /category home/)
  assert.match(classifyRoute('/create/box-shadow').reason, /Soon/)
  assert.match(classifyRoute('/projects').reason, /private/)
  assert.equal(classifyRoute('/create/palette').prerender, true)
  // Trailing slashes and casing must not create a second answer.
  assert.equal(classifyRoute('/Create/Palette/').prerender, true)
})

test('every shell says og:locale en_AU, once, and a guide says it is written in en-AU', () => {
  const shell = applyPricingHtml(read('index.html'))
  for (const route of ['/create/palette', '/learn/help']) {
    const { html, misses } = rewriteHead(shell, {
      title: PAGE_TITLES[route],
      description: PAGE_DESCRIPTIONS[route],
      robots: robotsFor(route),
      canonical: canonicalUrl(route),
      card: cardFor(route),
    })
    assert.deepEqual(misses, [])
    assert.equal(html.match(/<meta property="og:locale"/g)?.length, 1, `${route}: og:locale is not there exactly once`)
    assert.ok(html.includes('<meta property="og:locale" content="en_AU" />'))
  }
  const guide = articleFor(LEARN_ARTICLE_ROUTES[0], ORIGIN)
  assert.ok(guide, 'no guide to check')
  assert.equal(guide.inLanguage, 'en-AU')
})

test('the routes that unfurled as the logo card each get a section card', () => {
  for (const [route, id] of [
    ['/create/icons/groups', 'icons'],
    ['/discover/buttons', 'discover'],
    ['/learn/help', 'learn'],
    ['/learn/principles', 'learn'],
  ].filter(([r]) => !isHeldRoute(r))) {
    const card = cardFor(route)
    assert.equal(card.id, id, `${route} unfurls as ${card.id}`)
    assert.notEqual(card.id, DEFAULT_CARD.id)
    assert.ok(fs.existsSync(path.join(process.cwd(), 'public/previews', card.file)), `${card.file} is not committed`)
  }
})

test('prerender writes noindex for hidden tools and index for listed tools', () => {
  const shell = applyPricingHtml(read('index.html'))
  for (const [route, robots] of [
    ['/create/auto-builder', 'noindex,follow'],
    ['/create/palette', 'index,follow,max-image-preview:large'],
  ]) {
    const { html, misses } = rewriteHead(shell, {
      title: PAGE_TITLES[route],
      description: PAGE_DESCRIPTIONS[route],
      robots: robotsFor(route),
      canonical: canonicalUrl(route),
    })
    assert.deepEqual(misses, [])
    assert.ok(html.includes(`<meta name="robots" content="${robots}"`))
    if (route === '/create/auto-builder') assert.doesNotMatch(html, /<link rel="canonical"/)
    else assert.ok(html.includes(`<link rel="canonical" href="${canonicalUrl(route)}"`))
  }
})
