// Post-build prerender: give every indexable route its own HTML file carrying
// its own <title>, description, canonical and OG/Twitter tags.
//
// WHY. This is a client-rendered SPA, so `updateRouteMeta()` only runs once a
// browser has executed the bundle. Everything that does NOT execute JS — every
// social unfurler (Facebook, LinkedIn, Slack, X, Discord), and any crawler
// reading raw HTML — was served dist/index.html for every URL. That meant:
//
//   • every shared tool link unfurled as the homepage card — the WORDS were
//     fixed first and the PICTURE was not, so until og:image was written per
//     route as well, a link to the Contrast Checker still showed the homepage;
//   • all ~26 URLs declared the HOMEPAGE as their canonical, which is an
//     explicit instruction to drop them from the index. That fixed the
//     per-ROUTE half of the canonical and left the HOST half unchecked: on
//     2026-09-13 all 40 shells still named a `www` host that does not
//     serve. See SITE_ORIGIN in src/utils/routeMeta.js for the measurement
//     and the decision;
//   • the <noscript> block was homepage copy on every one of them, so a non-JS
//     crawler also saw ~26 byte-identical pages.
//
// This does NOT render React. It clones the built shell per route and rewrites
// the head — which is all that was actually broken. Full SSR would buy little
// here and cost a second rendering path to keep correct.
//
// The route list is the explicit matrix in scripts/route-matrix.mjs (it used to
// be public/sitemap.xml, which could not express a route that must be
// prerendered but NOT advertised — see that file). The copy comes from the same
// src/data/routeMetaMap.js the runtime imports, and the canonical and robots
// directives come from the same src/utils/routeMeta.js functions App.jsx calls
// on every navigation, so the served HTML and the hydrated page cannot
// disagree — there is one implementation of each, not two.

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_DESCRIPTION, PAGE_DESCRIPTIONS, PAGE_TITLES } from '../src/data/routeMetaGated.js'
import { SITE_ORIGIN, canonicalUrl, robotsFor } from '../src/utils/routeMeta.js'
import { prerenderRoutes } from './route-matrix.mjs'
import { DEFAULT_CARD, HOME_CARD, cardFor, cardUrl, twitterCardUrl } from './share-cards.mjs'
import { articleJsonLd, breadcrumbJsonLd, breadcrumbRoutes, toolAppJsonLd } from './route-schema.mjs'
import { JSONLD_MARKER, PRICING_MARKER, homeGraphJsonLd, ladderOffers } from './site-pricing.mjs'
import { buildLlmsTxt } from './llms-txt.mjs'
import { applyPhoneBar } from './phone-bar-shell.mjs'
import { HOME_SHELL_ROUTES, applyHomeShell, assertHomeShellApplied } from './home-shell.mjs'
import { applyPageShell, assertPageShellApplied, faqJsonLd, guideFor, shellContentFor, wantsPageShell } from './page-shell.mjs'
import { toolCardFor } from './shell-copy.mjs'
import { compareCardFor } from './compare-copy.mjs'
import { renderGuideBodies } from './guide-html.mjs'
import { routePageFiles } from '../src/utils/routeChunks.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
/* WHICH BUILD TO PRERENDER. Defaults to `dist`, so `npm run build` and every
 * existing caller are unchanged.
 *
 * It is overridable because several agents run the acceptance suite in ONE
 * checkout, each serving its own `dist-<LANE>` on its own port (pw-lane.config.js).
 * A lane that needs its source change reflected had no way to finish the build:
 * `vite build --outDir dist-lane` works, and then this script wrote 39 shells
 * into `dist/` — the shared directory — which is both wrong for the lane and a
 * way to corrupt everyone else's ground mid-run. One lane worked around it by
 * running a rewritten copy from a scratchpad, which is the signal that the
 * script wanted this flag.
 *
 * Accepts `--out <dir>` or `PRERENDER_OUT`, resolved against the repo root so a
 * lane cannot accidentally address something outside it. */
function resolveOutDir() {
  const flag = process.argv.indexOf('--out')
  const raw = (flag > -1 && process.argv[flag + 1]) || process.env.PRERENDER_OUT || 'dist'
  const resolved = path.resolve(root, raw)
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    console.error(`prerender: --out must stay inside the repository; got ${raw}`)
    process.exit(1)
  }
  return resolved
}
const dist = resolveOutDir()
// Imported, never retyped. A second spelling of the origin here is exactly
// how 40 shells came to advertise a hostname that does not answer.
const ORIGIN = SITE_ORIGIN

/** Escape for an HTML attribute value. Titles carry `|`, descriptions carry
 *  apostrophes and em dashes — none of which may break out of the attribute. */
const attr = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Escape for text between tags (the <title> element). */
const text = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')


/**
 * Drops HTML comments from a served shell. index.html carries several
 * paragraphs of build notes in comments, and every prerendered page would
 * otherwise ship them to each visitor. Script and style bodies are copied
 * through untouched, so a `-->` inside a string cannot swallow the document.
 */
export function stripHtmlComments(html) {
  return html
    .split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/i)
    .map((part, i) => (i % 2 ? part : part.replace(/<!--[\s\S]*?-->\n?/g, '')))
    .join('')
}

/**
 * Rewrite one head. Every replacement is anchored to the exact tag the built
 * index.html contains, and each one asserts it actually matched — a silent
 * no-op here would ship the homepage's metadata again while the build stayed
 * green, which is precisely the failure this script exists to end.
 */
export function rewriteHead(html, { title, shareTitle = title, description, robots, canonical, card, schema = '', replaceSiteApp = false, keepNoscript = false, ogType }) {
  const misses = []
  const sub = (label, re, next) => {
    if (!re.test(html)) { misses.push(label); return }
    html = html.replace(re, next)
  }

  // The 404 shell needs `noindex` in the SERVED html, not just after React has
  // run — a crawler that does not execute JS is exactly the reader that would
  // otherwise index it.
  //
  // SUBSTITUTED, never inserted. index.html already ships a static
  // `<meta name="robots" content="index,follow">`, so appending produced two
  // contradictory robots tags in one head. Google resolves that conflict by
  // taking the most restrictive, so it happened to behave — but shipping a
  // contradiction and relying on a tie-break rule is not the same as being
  // correct, and the next reader has no way to tell which one is intended.
  if (robots) {
    sub('robots', /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
      `<meta name="robots" content="${attr(robots)}" />`)
  }

  sub('title', /<title>[\s\S]*?<\/title>/, `<title>${text(title)}</title>`)
  sub('description', /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${attr(description)}" />`)
  // A shell carrying `noindex` gets NO canonical. Asserting "this is the
  // authoritative version of this page" in the same head that says "do not keep
  // this" is a contradiction, and pointing it at `/` instead would funnel every
  // typo's signals into the homepage. Saying nothing is the honest option.
  if (robots && robots.includes('noindex')) {
    sub('canonical', /\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, '')
  } else {
    sub('canonical', /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
      `<link rel="canonical" href="${attr(canonical)}" />`)
  }
  // A Learn guide is an article to an unfurler, not the web app. Every other
  // shell keeps the `website` type index.html carries.
  if (ogType) {
    sub('og:type', /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:type" content="${attr(ogType)}" />`)
  }
  sub('og:title', /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${attr(shareTitle)}" />`)
  sub('og:description', /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${attr(description)}" />`)
  sub('og:url', /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${attr(canonical)}" />`)
  // The site is written in Australian English and index.html says lang="en-AU",
  // but the shell names no og:locale, so unfurlers assume en_US. Inserted after
  // og:site_name, and skipped if the shell ever starts carrying one itself.
  if (!/property="og:locale"/.test(html)) {
    sub('og:locale', /(<meta\s+property="og:site_name"\s+content="[^"]*"\s*\/?>)/,
      '$1\n<meta property="og:locale" content="en_AU" />')
  }
  sub('twitter:title', /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${attr(shareTitle)}" />`)
  sub('twitter:description', /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${attr(description)}" />`)

  // ── The share card ────────────────────────────────────────────────────────
  //
  // The half of the unfurl this script did not fix the first time. Titles and
  // descriptions were already per-route; og:image was not, so every one of the
  // shells pointed at /previews/og-image.png and a link to any tool showed the
  // homepage picture. See scripts/share-cards.mjs for why the answer is one
  // card per SECTION rather than 28 pieces of per-route art.
  //
  // og:image:alt moves with the image. An alt that still describes the homepage
  // card while the image is the Colour card is worse than no alt: it is a wrong
  // description read aloud to exactly the people who cannot see the picture.
  if (card) {
    const src = cardUrl(ORIGIN, card)
    sub('og:image', /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:image" content="${attr(src)}" />`)
    sub('og:image:alt', /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:image:alt" content="${attr(card.alt)}" />`)
    sub('twitter:image', /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/,
      `<meta name="twitter:image" content="${attr(twitterCardUrl(ORIGIN, card))}" />`)
  }

  // ── Per-route structured data ─────────────────────────────────────────────
  //
  // Appended as its own <script>, beside the site-level WebApplication block
  // rather than merged into it: they describe different entities, and multiple
  // ld+json blocks in one head is the shape every consumer expects. Inserted
  // before </head> and asserted like every other replacement — a silent miss
  // here would drop the schema while the build stayed green.
  // A tool shell carries its own application entity. The site-level block is
  // dropped there, so one page does not describe two different web apps.
  if (replaceSiteApp) {
    sub('site application', /<script type="application\/ld\+json">\s*\{(?:(?!<\/script>)[\s\S])*?"@type": "WebApplication"[\s\S]*?<\/script>\n?/, '')
  }
  if (schema) {
    sub('schema', /<\/head>/, `${schema}</head>`)
  }

  // The <noscript> fallback was the homepage's own sales copy, repeated on
  // every URL. Replaced with something true for the page it is actually on;
  // `keepNoscript` is for the one page that carries the pricing block: it keeps
  // that block and takes its heading and intro from the same title and
  // description as the head, so the two cannot describe different products.
  if (keepNoscript) {
    sub('noscript heading', /(<noscript>\s*<div[^>]*>\s*)<h1>[^<]*<\/h1>/,
      (_, open) => `${open}<p><strong>${text(title)}</strong></p><p>${text(description)}</p>`)
  } else {
    html = html.replace(
      /<noscript>[\s\S]*?<\/noscript>/,
      `<noscript><p><strong>${text(title)}</strong></p><p>${text(description)}</p>`
      + `<p>UI L4B needs JavaScript enabled. <a href="${attr(ORIGIN)}/">Return to the homepage</a>.</p></noscript>`,
    )
  }

  return { html, misses }
}

/**
 * The built shell must carry the ladder's price, not a placeholder.
 *
 * vite.config.js's `transformIndexHtml` hook fills index.html's pricing markers
 * from src/config/planLadder.js. This asserts it actually ran and actually
 * produced the ladder's amounts — because the way that hook fails is silently:
 * a plugin dropped from the array, an `order` change, a marker renamed in one
 * file and not the other. Every one of those leaves a green build serving a
 * page whose price is missing or stale, which is the exact failure the
 * derivation was built to end. Cheap to check here, and this is the only step
 * that reads the finished shell.
 */
function assertPricingSubstituted(html) {
  for (const marker of [JSONLD_MARKER, PRICING_MARKER]) {
    if (html.includes(marker)) {
      console.error(`prerender: dist/index.html still contains ${marker}.`)
      console.error('prerender: the pricing hook in vite.config.js did not run — the shell has no price.')
      process.exit(1)
    }
  }
  const missing = ladderOffers()
    .filter((offer) => !html.includes(`"price": "${offer.price}"`))
    .map((offer) => `${offer.name} (${offer.price})`)
  if (missing.length) {
    console.error(`prerender: dist/index.html does not quote the plan ladder: ${missing.join(', ')}.`)
    console.error('prerender: the JSON-LD offers and src/config/planLadder.js disagree.')
    process.exit(1)
  }
}

/**
 * The <link>s that make a route's page download beside the entry, not after it.
 *
 * Without them the browser learns the page's chunk exists only once the entry
 * has run and React asks for it (~3.5 s on Slow 4G), then fetches it (another
 * 0.4 to 3 s). With them it is requested while the entry is still downloading.
 * `files` come from src/utils/routeChunks.js, the same table main.jsx uses to
 * wait for the chunk; the hashed names come from Vite's manifest.
 *
 * Chunks the entry already imports are skipped (they are in flight anyway), and
 * a page file that does not exist is an error, not a silent no-op. A real page
 * the manifest has no key for (folded into a shared chunk) gets a warning.
 */
export function preloadLinks(manifest, files) {
  const entry = manifest['index.html']
  if (!entry) throw new Error('prerender: dist/.vite/manifest.json has no index.html entry')
  const inEntry = new Set()
  const walk = (key, seen, out) => {
    const chunk = manifest[key]
    if (!chunk || seen.has(key)) return
    seen.add(key)
    out.push(chunk)
    for (const dep of chunk.imports || []) walk(dep, seen, out)
  }
  const entryChunks = []
  walk('index.html', new Set(), entryChunks)
  entryChunks.forEach((c) => inEntry.add(c.file))

  const scripts = new Set()
  const styles = new Set()
  for (const file of files) {
    if (!manifest[file]) {
      // A page file that exists but has no manifest key was folded into a
      // shared chunk (a test fixture importing it statically does this). No
      // chunk of its own means nothing to preload: warn and move on. A file
      // that does not exist is a wrong name, and that still throws.
      if (!existsSync(path.join(root, file))) {
        throw new Error(`prerender: ${file} is not in the Vite manifest (is it still a lazy page?)`)
      }
      console.warn(`prerender: ${file} has no Vite manifest entry (folded into a shared chunk); no modulepreload written for it`)
      continue
    }
    const chunks = []
    walk(file, new Set(), chunks)
    for (const c of chunks) {
      if (!inEntry.has(c.file)) scripts.add(c.file)
      for (const css of c.css || []) styles.add(css)
    }
  }
  // CSS the entry already carries is not preloaded again.
  for (const c of entryChunks) for (const css of c.css || []) styles.delete(css)
  const links = [
    ...[...scripts].map((f) => `<link rel="modulepreload" crossorigin href="/${attr(f)}" />`),
    ...[...styles].map((f) => `<link rel="preload" as="style" crossorigin href="/${attr(f)}" />`),
  ]
  return links.join('\n')
}

/*
 * The builder route's first wave is bandwidth-bound: render-blocking CSS, the
 * entry and the framework chunk all queue behind the two head font preloads.
 * Both fonts still load early, but at low priority, so the CSS and scripts go
 * first. Text paints in 'Switzer Fallback' (size-adjusted, font-display swap)
 * until the file lands, so the swap moves nothing. Only this route is changed;
 * every other page keeps the default-priority preloads from index.html.
 */
export function lowFontPreloads(html) {
  return html.replace(/<link rel="preload" href="\/fonts\/[^"]+" as="font"/g, (m) => `${m} fetchpriority="low"`)
}

async function main() {
  if (!existsSync(path.join(dist, 'index.html'))) {
    console.error('prerender: dist/index.html not found — run `vite build` first.')
    process.exit(1)
  }
  const shell = await readFile(path.join(dist, 'index.html'), 'utf8')
  assertPricingSubstituted(shell)
  const manifest = JSON.parse(await readFile(path.join(dist, '.vite', 'manifest.json'), 'utf8'))
  const routes = prerenderRoutes()
  if (!routes.length) {
    console.error('prerender: the route matrix is empty — see scripts/route-matrix.mjs')
    process.exit(1)
  }

  const allMisses = new Set()
  const untitled = []

  // The Learn guides, rendered once. Skipped when the matrix holds no guide, so
  // a run over a trimmed route list never starts the renderer for nothing.
  const guideBodies = routes.some((r) => guideFor(r)) ? await renderGuideBodies() : {}

  for (const route of routes) {
    const title = PAGE_TITLES[route]
    const description = PAGE_DESCRIPTIONS[route] || DEFAULT_DESCRIPTION
    // A sitemap route with no title of its own would be emitted carrying the
    // homepage's — the exact bug this script fixes — so it is reported rather
    // than quietly written.
    if (!title) { untitled.push(route); continue }

    // Canonical and robots come from the runtime's own functions rather than
    // being rebuilt here. The old `ORIGIN + route` was right for every route
    // this script happened to emit and WRONG for /home, which routeMeta.js
    // canonicalises onto `/` — exactly the kind of near-miss that survives a
    // review because it is correct on 27 of 28 rows.
    const toolApp = toolAppJsonLd(route, ORIGIN)
    const { html, misses } = rewriteHead(shell, {
      title,
      description,
      robots: robotsFor(route),
      canonical: canonicalUrl(route),
      card: route === '/home' ? HOME_CARD : (toolCardFor(route) || compareCardFor(route) || cardFor(route)),
      schema: toolApp + faqJsonLd(route) + breadcrumbJsonLd(route, ORIGIN) + articleJsonLd(route, ORIGIN),
      replaceSiteApp: !!toolApp,
      ogType: guideFor(route) ? 'article' : undefined,
    })
    misses.forEach(m => allMisses.add(m))

    // ── The one route whose BODY is rewritten too ───────────────────────────
    //
    // Everything above this line rewrites heads, which is what the comment at
    // the top of this file means by "This does NOT render React". That is still
    // true: nothing here runs a component. What `/` additionally gets is its
    // HEADLINE — one <h1>, in the markup the hydrated page uses, out of the
    // positioning sentence in src/data/positioning.js.
    //
    // It is scoped to the two sales-page URLs and the 404 shell never sees it.
    // See scripts/home-shell.mjs for the measurement that motivated it and for
    // why the markup is the hydrated markup element for element.
    //
    // EVERY OTHER ROUTE gets a heading and an intro, and a Learn guide its
    // text, in place of the skeleton's empty title boxes — see
    // scripts/page-shell.mjs for where each piece comes from and why.
    let body = html
    if (HOME_SHELL_ROUTES.has(route)) {
      body = applyHomeShell(html)
      assertHomeShellApplied(body, `${route}/index.html`)
    } else if (wantsPageShell(route)) {
      const content = shellContentFor(route, guideBodies)
      body = applyPageShell(html, content)
      assertPageShellApplied(body, content, `${route}/index.html`)
    }

    const preload = preloadLinks(manifest, routePageFiles(route))
    if (preload) body = body.replace('</head>', () => `${preload}\n</head>`)
    if (route === '/create/palette') body = lowFontPreloads(body)

    const dir = path.join(dist, route.replace(/^\//, ''))
    await mkdir(dir, { recursive: true })
    body = applyPhoneBar(body, route)
    await writeFile(path.join(dir, 'index.html'), stripHtmlComments(body), 'utf8')
  }

  // ── `/`, the one shell that is not a matrix route ─────────────────────────
  //
  // The route matrix carries `/home`, not `/` — routeMeta.js canonicalises the
  // first onto the second — so the front door is written here, in place, over
  // dist/index.html. That file's own head is the site-wide default, not the
  // homepage's, so the head is rewritten from the same title and description
  // tables as every other shell, plus the homepage's own share image, and the
  // body from the same function the `/home` shell uses. Its <noscript> keeps
  // the sales copy and prices index.html carries.
  const homeHead = rewriteHead(shell, {
    title: PAGE_TITLES['/'],
    description: PAGE_DESCRIPTIONS['/'] || DEFAULT_DESCRIPTION,
    canonical: canonicalUrl('/'),
    card: HOME_CARD,
    schema: homeGraphJsonLd(),
    keepNoscript: true,
  })
  homeHead.misses.forEach(m => allMisses.add(m))
  const homeShell = applyHomeShell(homeHead.html)
  assertHomeShellApplied(homeShell, 'dist/index.html')
  await writeFile(path.join(dist, 'index.html'), stripHtmlComments(applyPhoneBar(homeShell, '/')), 'utf8')

  // ── The 404 shell ─────────────────────────────────────────────────────────
  // vercel.json's catch-all serves this for every URL that matched no explicit
  // route, so it is what a crawler receives for a typo, a dead backlink or a
  // hallucinated URL. It previously received dist/index.html: status 200,
  // `index,follow`, and the homepage's content and canonical — an instruction
  // to index unlimited duplicates of the homepage.
  //
  // It carries NO canonical of its own. Pointing every unknown URL at `/` would
  // consolidate junk into the homepage's signals, and self-canonicalising would
  // assert the page is real. `noindex` says the true thing: don't keep this.
  // No card of its own and no breadcrumb: a page that does not exist has no
  // place in a hierarchy, and drawing it a card would be dressing up a dead
  // end. It keeps the site card, which is the honest picture for "you are on
  // uil4b.com, but not on a page".
  //
  // The same file is the shell for the private client-only routes (/projects,
  // /settings, /login, /onboarding, /checkout), so a link to one of those
  // unfurls from this head. The <title> stays "Page not found" for a real 404
  // (App.jsx sets the same string), but the share title is the bare brand,
  // which is true for both, and og:url is the site root, not a /404 path that
  // does not exist. A noindex shell writes no canonical, so `canonical` here
  // only feeds og:url.
  const notFound = rewriteHead(shell, {
    title: 'Page not found | UI L4B',
    shareTitle: 'UI L4B',
    description: 'That page does not exist. Browse the tools, or head back to the homepage.',
    robots: 'noindex,follow',
    canonical: `${ORIGIN}/`,
    card: DEFAULT_CARD,
  })
  notFound.misses.forEach(m => allMisses.add(m))
  // The private routes have no shell of their own (this file serves them), so a
  // static <link> cannot name their page chunk. A small script, run before the
  // entry downloads, writes the same links for the path being loaded.
  const privateLinks = {}
  for (const r of ['/projects', '/settings', '/checkout']) {
    const links = preloadLinks(manifest, routePageFiles(r))
    if (links) privateLinks[r] = links
  }
  const privateScript = `<script>(function(){var m=${JSON.stringify(privateLinks).replace(/</g, '\\u003c')},l=m[location.pathname.replace(/\\/+$/,'')];if(l)document.head.insertAdjacentHTML('beforeend',l)})()</script>`
  notFound.html = notFound.html.replace('</head>', () => `${privateScript}\n</head>`)
  await writeFile(path.join(dist, '404.html'), stripHtmlComments(notFound.html), 'utf8')

  if (allMisses.size) {
    console.error(`prerender: these tags were not found in dist/index.html and were NOT rewritten: ${[...allMisses].join(', ')}`)
    console.error('prerender: index.html has changed shape — fix the patterns rather than shipping homepage metadata.')
    process.exit(1)
  }
  if (untitled.length) {
    console.error(`prerender: sitemap routes with no entry in routeMetaMap.js: ${untitled.join(', ')}`)
    process.exit(1)
  }

  // ── llms.txt ─────────────────────────────────────────────────────────────
  // The served copy is written here from the same generator that writes the
  // committed public/llms.txt (`npm run sync:llms`), for the same reason the
  // route shells are: a file read by a machine deciding what this product IS
  // must be derived at build time, not copied from whatever was last committed.
  // Vite has already copied public/ into dist/ by now, so this overwrites it.
  await writeFile(path.join(dist, 'llms.txt'), buildLlmsTxt(), 'utf8')
  console.log('prerender: wrote llms.txt from positioning.js and the config truth tables')

  // The counts are printed because they are the only place a human sees the
  // matrix move. A route silently dropping out of the matrix, or a whole
  // section of share cards going missing, changes a number here.
  const carded = routes.filter((r) => cardFor(r).id !== DEFAULT_CARD.id).length
  const crumbed = breadcrumbRoutes(routes, ORIGIN).length
  console.log(
    `prerender: wrote ${routes.length} route shells + a noindex 404 shell `
    + `(${carded} on a section share card, ${crumbed} with a BreadcrumbList).`,
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error('prerender failed:', err); process.exit(1) })
}
