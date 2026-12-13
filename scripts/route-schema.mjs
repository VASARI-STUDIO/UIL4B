// PER-ROUTE STRUCTURED DATA — and, at greater length, the three kinds we are
// deliberately not emitting.
//
// The audit named four candidates: BreadcrumbList, Product/Offer on /plans,
// FAQPage on /help, and per-tool SoftwareApplication. Only the first survives,
// and the reasoning matters more than the code, because invented structured
// data is both a slop tell and a manual-action risk — Google's spam policies
// treat markup that does not match the page as grounds for a structured-data
// penalty, and the penalty applies to the whole site, not the page.
//
// ── SHIPPED: BreadcrumbList, on the 8 routes that have a real parent ────────
//
// Breadcrumbs are one of the few schema types that still earn a visible search
// result feature: Google replaces the URL line in a result with the trail. It
// is also the rare one that needs no claim about quality, price or popularity —
// it states where a page sits, which is a fact the router already knows.
//
// EMITTED ONLY WHERE THERE ARE THREE LEVELS. "Home > Palette Generator" is not
// a hierarchy; it is the URL restated, and Google renders the domain for it
// either way. So a breadcrumb goes on a page only when it has a REAL parent
// page — one that exists, renders, and is not a redirect:
//
//   • the five colour tools, under /create/color (the colour landing, which
//     App.jsx renders directly);
//   • the three Discover libraries, under /discover.
//
// The other Create categories have no eligible parent, and this is a fact about
// the app rather than a shortcut: /create/typography, /create/imagery,
// /create/ai-tools and /create/icons-emoji all REDIRECT to their first tool
// (see scripts/route-matrix.mjs). schema.org allows only the LAST item in a
// trail to omit its `item` URL, so an intermediate crumb pointing at a redirect
// would be a link in the hierarchy that is not a page. Those tools get no
// breadcrumb rather than a fabricated one, and they will get one automatically
// on the day a category home becomes a real screen.
//
// ── NOT SHIPPED: FAQPage on /help ──────────────────────────────────────────
//
// /help does have genuine Q&A — the HELP_ANSWERS table in src/data/helpStart.js.
// It is still wrong here, and the decision is UNCHANGED, but one of the two
// reasons it used to rest on has been retired and saying so is the point of
// this note:
//
//   1. GOOGLE STOPPED USING IT. Since August 2023 FAQ rich results are shown
//      only for well-known authoritative government and health sites. On
//      uil4b.com the markup earns no feature at all, so it is pure payload with
//      a policy risk attached. This was always the stronger reason and it is
//      now the only one.
//   2. RETIRED 2026-09-06, when /help was rebuilt as a designed surface rather
//      than a three-tab document. It used to read "the answers are not on the
//      page": the FAQ was one of three tabs, conditionally rendered as
//      `{tab === 'faq' && <FAQTab />}`, so on load the questions were not in
//      the DOM at all. They are now — HelpCentre.jsx renders HELP_ANSWERS
//      unconditionally in a <dl>. Anyone re-deriving this decision from the
//      page must not reach for that argument again; it is false today.
//
//      What has NOT changed is the shell. A prerendered shell contains no React
//      output, so FAQPage markup written into it would still be a claim about
//      content the served document does not carry. That is a reason not to put
//      it in the SHELL, not a reason the page could not carry it at runtime —
//      which is why reason 1 is the one doing the work.
//
// ── NOT SHIPPED: Product/Offer on /plans ───────────────────────────────────
//
// The offers are already published, correctly, as the `offers` array on the
// site-level WebApplication (scripts/site-pricing.mjs) — which every shell
// carries, /plans included. Adding a Product with the same prices would put two
// entities on one page claiming to be the same thing, and Product is the wrong
// type for a subscription to a web app: Google's merchant experiences expect
// product feeds, availability and often reviews, none of which we have or would
// be entitled to invent.
//
// And the thing that would actually earn a rich result there is
// `aggregateRating` — which we do not have, will not fabricate, and which is
// the single most common piece of invented structured data on the web.
//
// ── NOT SHIPPED: SoftwareApplication per tool ──────────────────────────────
//
// True (each tool is a web application) and useless: the software-app rich
// result requires a rating, so without one it renders nothing. Same trade as
// above, same answer.
import { CREATE_GROUPS } from '../src/data/toolTree.js'
import { pageName } from '../src/data/routeMetaMap.js'
import { LEARN_ARTICLES } from '../src/data/learnIndex.js'
import { PAGE_DESCRIPTIONS, PAGE_TITLES } from '../src/data/routeMetaGated.js'
import { CREATE_HOMES_THAT_RENDER } from './route-matrix.mjs'
import { SITE_ORIGIN } from '../src/utils/routeMeta.js'
import { cardFor, cardUrl } from './share-cards.mjs'
import { CURRENCY_CODE, jsonLdScript } from './site-pricing.mjs'
import { COMPARE } from './compare-copy.mjs'

const toolOwnsRoute = (t, route) =>
  norm(t.route) === route || (t.views || []).some((v) => norm(v) === route)

const norm = (p) => {
  const s = String(p || '/').split('?')[0].split('#')[0].toLowerCase()
  return s.length > 1 ? s.replace(/\/+$/, '') : s
}

/**
 * The human name for a route, from the title the page already uses.
 *
 * PAGE_TITLES entries carry the site name at one end; a breadcrumb crumb
 * reading the site name on every level is noise. Derived rather than a second
 * table of names, so a retitled page renames its own crumb.
 */
export function crumbName(route) {
  const r = norm(route)
  return SHORT_CRUMBS[r] || COMPARE_CRUMBS[r] || pageName(PAGE_TITLES[r])
}

// A comparison's crumb is its short name ("UI L4B vs Coolors"), not its search title.
const COMPARE_CRUMBS = Object.freeze(Object.fromEntries(Object.values(COMPARE).map((c) => [c.route, c.card.name])))

// The four hub pages carry a keyword title for search; a trail wants the short
// name people click on.
const SHORT_CRUMBS = Object.freeze({
  '/learn': 'Learn',
  '/tools': 'Tools',
  '/discover': 'Discover',
  '/community': 'Community',
})

/**
 * The route's parent page, or null when it has none that is a real page.
 *
 * Derived: /discover/* sits under /discover, and a Create tool sits under its
 * group home ONLY when that home renders rather than redirecting.
 */
export function parentOf(pathname) {
  const route = norm(pathname)
  if (route.startsWith('/discover/')) return '/discover'
  if (route.startsWith('/learn/')) return '/learn'
  // No /compare hub page exists, so a comparison sits under the Tools hub, the nearest real page.
  if (route.startsWith('/compare/')) return '/tools'
  const group = CREATE_GROUPS.find((g) => g.tools.some((t) => toolOwnsRoute(t, route)))
  if (!group) return null
  const home = norm(group.home)
  if (home === route) return null
  // A category home that only redirects is no parent. The /tools hub lists
  // every tool and does render, so it is the real parent in that case.
  return CREATE_HOMES_THAT_RENDER.includes(home) ? home : '/tools'
}

/**
 * The BreadcrumbList for a route, or null when the trail would be two levels.
 *
 * `item` is present on every position except the last, which is what
 * schema.org's breadcrumb guidance asks for — the final crumb IS the page being
 * described, so naming its own URL adds nothing.
 */
export function breadcrumbFor(pathname, origin) {
  const route = norm(pathname)
  const parent = parentOf(route)
  if (!parent) return null
  const leaf = crumbName(route)
  const parentName = crumbName(parent)
  if (!leaf || !parentName) return null

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: parentName, item: `${origin}${parent}` },
      { '@type': 'ListItem', position: 3, name: leaf },
    ],
  }
}

/** That breadcrumb as a script tag, or '' when the route has no real parent. */
export function breadcrumbJsonLd(pathname, origin) {
  const crumb = breadcrumbFor(pathname, origin)
  if (!crumb) return ''
  return `<script type="application/ld+json">\n${JSON.stringify(crumb, null, 2)}\n</script>\n`
}

/** Every route that gets a breadcrumb — for the tests, and for the build log. */
export function breadcrumbRoutes(routes, origin = SITE_ORIGIN) {
  return routes.filter((r) => breadcrumbFor(r, origin))
}

// ── Article, on the Learn guides only ──────────────────────────────────────
//
// Every field is the guide's own registry record (src/data/learnIndex.js), so
// the markup describes the page and nothing else. The author and publisher are
// the organisation: the guides carry no byline, and a person's name here would
// be invented. `dateModified` is the guide's review date; there is no
// first-published date on record, so `datePublished` is left out rather than
// guessed. `image` is the guide's share card. FAQPage is added by page-shell.mjs from scripts/learn-faq.mjs; HowTo stays out:
// the guides have no numbered
// procedure content to mark up.
const PUBLISHER = Object.freeze({ '@type': 'Organization', name: 'UI L4B' })

/** The Article block for a `/learn/<slug>` guide, or null for any other route. */
export function articleFor(pathname, origin) {
  const route = norm(pathname)
  const m = /^\/learn\/([^/]+)$/.exec(route)
  const article = m && LEARN_ARTICLES.find((a) => a.slug === m[1])
  if (!article) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.description,
    dateModified: article.updated,
    image: cardUrl(origin, cardFor(route)),
    inLanguage: 'en-AU',
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${origin}${route}` },
    author: PUBLISHER,
    publisher: PUBLISHER,
  }
}

/** That Article as a script tag, or '' for a route that is not a guide. */
export function articleJsonLd(pathname, origin) {
  const article = articleFor(pathname, origin)
  if (!article) return ''
  return `<script type="application/ld+json">\n${JSON.stringify(article, null, 2)}\n</script>\n`
}

// ── SoftwareApplication, on every Create tool shell ─────────────────────────
//
// Name, URL and description come from the page's own title and description, so
// the markup states what the page already says. The price is 0 in the site's
// currency, which is true of the tool itself (every core tool is free); the paid
// tiers stay on the site-level block. No rating, review or count is claimed.

/** The SoftwareApplication for a `/create/*` tool route, or null for any other. */
export function toolAppFor(pathname, origin) {
  const route = norm(pathname)
  if (!route.startsWith('/create/')) return null
  const tool = CREATE_GROUPS.flatMap((g) => g.tools).find((t) => toolOwnsRoute(t, route))
  const name = crumbName(route)
  if (!tool || !name) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name,
    url: `${origin}${route}`,
    description: PAGE_DESCRIPTIONS[route],
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Web',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: CURRENCY_CODE },
    isPartOf: { '@type': 'WebApplication', name: 'UI L4B', url: `${origin}/` },
  }
}

/** That entity as a script tag, or '' when the route is not a Create tool. */
export function toolAppJsonLd(pathname, origin) {
  const app = toolAppFor(pathname, origin)
  return app ? `${jsonLdScript(app)}\n` : ''
}
