// Every URL this site has retired, and the live URL that replaced it.
//
// ONE table, TWO consumers, so they can never drift:
//
//   1. `scripts/sync-vercel-rewrites.mjs` writes it into `vercel.json` as real
//      HTTP **301** redirects — the edge answer, and the only one a search
//      engine ever sees;
//   2. `src/App.jsx` renders the same pairs as React Router `<Navigate>`
//      routes — the client-side belt-and-braces, and the only answer that
//      exists under `vite preview` (which does not apply `vercel.json`), which
//      is what the browser-acceptance suite runs against.
//
// `tests/unit/redirects.test.js` fails the build if the two disagree, if any
// redirect is not a 301, if one chains into another, or if one loops.
//
// ── Why 301 and not 302 ──────────────────────────────────────────────────────
// A 302 says "the move is temporary, keep the old URL indexed". Google follows
// it but keeps the ORIGINAL URL in the index and does not consolidate signals
// onto the new one, which is the exact opposite of what a permanent rename
// needs. 301 is the instruction to replace the old URL with the new one and
// carry its ranking signals across. Everything in this table is permanent.
//
// ── Why this table exists at all ─────────────────────────────────────────────
// Before it, `vercel.json` had NO `redirects` key. Retired URLs matched no
// explicit rewrite, fell to the catch-all rewrite, and were served
// `dist/404.html`. That shell boots the SPA and React Router then performs the
// redirect, so **users were fine** — but the served document carries
// `noindex`, and no HTTP 301 existed anywhere, so every retired URL was
// answered with a page that says "do not index this" and passed no link equity
// to its replacement. Both halves are fixed here: the edge answers 301, and the
// client route stays as a fallback.
//
// ── The rule for new entries ────────────────────────────────────────────────
// A redirect must point at a LIVE destination, never at another entry in this
// table. Chains bleed signal at every hop and Google gives up after a few of
// them; the test enforces it, so retarget the old entry rather than adding a
// hop.

import { HELD_LIBRARY_ROUTES } from './toolTree.js'

// All Create tool URLs are /create/<pagetitle>, not /color/ or similar.
//
// `<pagetitle>` is the tool's own id from CREATE_GROUPS where that id already
// stands alone as a name, and the existing final segment for the category
// homes. Three slugs are NOT the bare id, because flattening removed the parent
// segment that had been carrying half the meaning:
//
//   · `semantic`  → `semantic-color`  (semantic *what*?)
//   · `ratio`     → `aspect-ratio`    (ratio *of what*? — and it is the term
//                                      people actually search for)
//
// Old URLs whose tool has no live /create/ page yet (the component builders,
// box shadow, imagery, the AI prompt tools) land on the closest live tool under
// /create/ instead of a "coming soon" page, so the 301 never ends on a thin page.
//
// Run-together words are hyphenated on the way through (`fontgallery` →
// `font-gallery`, `typescale` → `type-scale`): the redirect is being issued
// regardless, so this is the free moment to fix them, and it matches the
// /create/<pagetitle> convention.
export const CREATE_ROUTE_MIGRATION = Object.freeze([
  // Colour
  ['/color', '/create/palette'],
  ['/color/palette', '/create/palette'],
  ['/color/semantic', '/create/semantic-color'],
  ['/color/tint', '/create/tint'],
  ['/color/gradient', '/create/gradient'],
  ['/color/contrast', '/create/contrast'],
  // Icons & Emoji
  ['/icons-emoji', '/create/icons'],
  ['/icons', '/create/icons'],
  ['/emoji', '/create/emoji'],
  // Typography
  ['/typography', '/create/type-scale'],
  ['/fontgallery', '/create/font-gallery'],
  ['/fontpairs', '/create/font-pair'],
  ['/fonts', '/create/font-pair'],
  ['/typescale', '/create/type-scale'],
  // UI components
  ['/ui-builder-cat', '/create/palette'],
  ['/ui-builder', '/create/palette'],
  ['/box-shadow', '/create/gradient'],
  // Imagery & Media
  ['/imagery', '/create/file-converter'],
  ['/file-converter', '/create/file-converter'],
  ['/ratio', '/create/aspect-ratio'],
  // AI Studio
  ['/ai-tools', '/create/alt-text'],
  ['/alt-text', '/create/alt-text'],
  ['/ai-prompt', '/create/alt-text'],
  ['/landing-prompts', '/create/alt-text'],
])

// Redirects that already shipped as client-side `<Navigate>` routes and had no
// HTTP counterpart. They are the same defect as the block above — a retired URL
// answered with a `noindex` shell — so they are fixed in the same pass.
//
// NOTE the retargeting: the eight that used to land on a colour or media tool
// now point STRAIGHT at that tool's new `/create/*` URL. Leaving them aimed at
// the old path would have built `/palette` → `/color/palette` → `/create/palette`,
// a two-hop chain, on the day this landed.
//
// RETARGETED AGAIN for the same reason: `/color/ui`, `/color-studio`
// and `/export` all pointed at `/create/color`, and the colour landing was
// deleted when Spectrum became `/`. `/create/color` is now a redirect
// source itself, so leaving them would have rebuilt exactly the chain this
// comment warns about — and the first hop would have landed on a URL the edge
// answers with the noindex 404 shell. `/color` in the block above moved with
// them. Every one of them now names the colour group's first tool.
export const RETIRED_ROUTES = Object.freeze([
  ['/welcome', '/home'],
  // Retargeted 2026-09-05. It pointed at /home, the SALES page, which was the
  // right answer while that was the only home there was. It is the wrong answer
  // now: signed-in visitors land on the User Home, and somebody who types
  // /dashboard is asking for a dashboard, not for the page selling them one.
  // /projects is live and is not itself in this table, so this is a single hop.
  ['/dashboard', '/projects'],
  ['/color/ui', '/create/palette'],
  ['/color-studio', '/create/palette'],
  ['/export', '/create/palette'],
  ['/palette', '/create/palette'],
  ['/tints', '/create/tint'],
  ['/gradients', '/create/gradient'],
  ['/contrast', '/create/contrast'],
  ['/imgconvert', '/create/file-converter'],
  ['/video-frames', '/create/file-converter'],
  // The viewer and the converter are one tool under one name.
  ['/create/3d-viewer', '/create/3d-converter'],
  ['/docs', '/learn'],
  ['/docs-design', '/learn'],
  ['/docs-social', '/learn'],
  ['/docs-themes', '/learn'],
  ['/docs-brand', '/learn'],
  ['/docs-seo', '/learn'],
  ['/docs-marketing', '/learn'],
  ['/docs-ai', '/learn'],
  ['/design-reference', '/learn'],
  ['/principles', '/learn/principles'],
  ['/help', '/learn/help'],
  // Not a retired page: /support never existed. It is a support link set outside
  // the repo (failed-payment emails), so it needs to land on the contact page.
  // `from=support` tells the form the visitor came for help; any query on the
  // incoming link (reason, ref) is merged in, at the edge and by
  // `mergeRedirectQuery` in the client router.
  ['/support', '/feedback?from=support'],
  // Another name people guess for the same place. `type=help` opens the form on
  // Help request with the support copy.
  ['/contact', '/feedback?type=help'],
  ['/resources', '/discover'],
  ['/discover/resources', '/discover'],
  ['/prompts', '/discover'],
  ['/pricing', '/plans'],
  ['/site-map', '/sitemap'],
  ['/about', '/learn/help#about'],
  ['/faq', '/learn/help#faq'],
])

// A SURFACE ROOT NOBODY EVER BUILT A PAGE FOR.
//
// Its own group rather than a line in RETIRED_ROUTES, because nothing was
// retired here: /create has never existed. /discover and /learn each answer on
// their own root, /create matched no rewrite, fell through to the catch-all and
// was served dist/404.html — so the Create surface's own root URL answered with
// a noindex "Page not found" shell. MEASURED 2026-09-18 against production:
// GET https://www.uil4b.com/create -> 200, <title>UI L4B | Page not found</title>.
// It is a URL people type and a URL that gets linked, and it was the one entry
// point into the surface that led nowhere.
//
// /create/palette is the destination. It used to be /create/color, on the
// argument that the colour landing was "the only Create category with a LANDING
// rather than a redirect to its first tool (the other four homes bounce), so it
// is the only page in the surface that introduces it instead of dropping the
// visitor straight into a workbench". That argument died with the page:
// ColorLanding was deleted when Spectrum became `/`,
// so all five category homes bounce now and there is nothing to introduce the
// surface with. Leaving `/create` aimed at `/create/color` would have been a
// 301 into a 301.
//
// A real /create landing, sibling to /discover's and /learn's, is a page to
// DESIGN rather than to improvise inside a redirect table — noted for the
// redesign, not attempted here.
//
// ── /create/color, THE ONE THAT WAS A REAL PAGE ──────────────────────────────
//
// This is not the same case as the other four category homes and it must not be
// treated as one. /create/typography, /create/imagery, /create/ai-tools and
// /create/icons-emoji have NEVER been pages: they match no rewrite, are absent
// from public/sitemap.xml, and a visitor who types one gets the catch-all shell
// and a client-side bounce. /create/color WAS a page — prerendered, in the
// sitemap, indexable, with its own title and description in routeMetaMap.js —
// and deleting it without a 301 is precisely the leak the header of this file
// describes: the URL falls to the catch-all, is answered with a document
// carrying `noindex`, and passes no link equity to the tool that replaced it.
//
// So the page's retirement is answered at the EDGE, once, permanently.
//
// ITS CLIENT-SIDE <Navigate> IS DEAD CODE, and that is worth saying out loud
// rather than leaving for someone to discover. `/create/color` is still in
// createRoutes(), so it is still in CHROMELESS_PATHS, so App.jsx's chromeless
// early return catches it ABOVE the router the redirect routes live in. What
// actually answers it under `vite preview` (which applies none of this file) is
// CreateTool.jsx's category-home branch, which sends it to the group's first
// tool — the same destination, computed rather than typed. It stays in the
// table anyway because that is what gives it the 301, and because
// redirects.test.js requires every edge redirect to have a client-side
// counterpart; the counterpart being unreachable is a property of this one
// path, not a licence to drop it.
export const SURFACE_ROOT_ALIASES = Object.freeze([
  ['/create', '/create/palette'],
  ['/create/color', '/create/palette'],
])

// Pages held back for now. A TEMPORARY redirect at the edge: a held page may come
// back, so its address is not handed over for good. To bring one back, delete its
// line and run `npm run sync:rewrites`. A held page gets no shell, sitemap entry or
// llms.txt line (scripts/route-matrix.mjs). A Discover library is held by its own row
// in data/toolTree.js instead.
export const HELD_ROUTES = Object.freeze([
  ['/auto-builder', '/tools'],
  ['/create/auto-builder', '/tools'],
  ['/compare/coolors', '/tools'],
  ['/compare/guideit', '/tools'],
  ...HELD_LIBRARY_ROUTES.map((route) => [route, '/discover']),
])

/** Whether a page is held back for now. */
export const isHeldRoute = (route) => HELD_ROUTES.some(([from]) => from === route)

// The permanent set, in the order it is written to vercel.json.
export const LEGACY_REDIRECTS = Object.freeze([
  ...CREATE_ROUTE_MIGRATION,
  ...RETIRED_ROUTES,
  ...SURFACE_ROOT_ALIASES,
])

// Two of these are answered by an early return in App.jsx, ABOVE the router, so
// rendering a `<Route>` for them as well would be dead code. `/color/ui` needs
// the early return because the acceptance suite asserts it lands on the colour
// landing without re-entering the tool dispatcher; `/welcome` sits beside it.
export const EARLY_RETURN_REDIRECTS = Object.freeze(['/welcome', '/color/ui'])

// The pairs App.jsx renders as `<Navigate>` routes. /create/auto-builder is a Create
// route, which App.jsx dispatches above the router, so the edge alone holds it.
export const CLIENT_REDIRECT_ROUTES = Object.freeze([
  ...LEGACY_REDIRECTS.filter(([from]) => !EARLY_RETURN_REDIRECTS.includes(from)),
  ...HELD_ROUTES.filter(([from]) => !from.startsWith('/create/')),
])

/**
 * The client router's version of what the edge does for a redirect with a
 * query: the destination's own parameters plus whatever the visitor arrived
 * with. A parameter the destination names keeps the destination's value; a
 * `#fragment` on the destination is kept.
 */
export function mergeRedirectQuery(destination, incomingSearch = '') {
  const hashAt = destination.indexOf('#')
  const hash = hashAt === -1 ? '' : destination.slice(hashAt)
  const noHash = hashAt === -1 ? destination : destination.slice(0, hashAt)
  const queryAt = noHash.indexOf('?')
  const pathname = queryAt === -1 ? noHash : noHash.slice(0, queryAt)
  const merged = new URLSearchParams(queryAt === -1 ? '' : noHash.slice(queryAt + 1))
  // Snapshot the destination's own keys first: checking the growing result
  // would drop every repeat of an incoming key (?ref=a&ref=b keeping only a).
  const ownKeys = new Set(merged.keys())
  for (const [key, value] of new URLSearchParams(incomingSearch)) {
    if (!ownKeys.has(key)) merged.append(key, value)
  }
  const query = merged.toString()
  return `${pathname}${query ? `?${query}` : ''}${hash}`
}
