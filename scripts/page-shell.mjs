// THE BODY OF EVERY OTHER PRERENDERED ROUTE: A HEADING, AN INTRO AND, FOR A
// LEARN GUIDE, THE GUIDE.
//
// ── What was wrong ──────────────────────────────────────────────────────────
//
// Only `/` got a body (scripts/home-shell.mjs). Every tool, Learn and info
// route was served the generic skeleton: grey boxes and "Loading UI L4B". A
// crawler or answer engine that does not run JavaScript read nothing on any of
// them, including seven long guides whose whole value is their text.
//
// ── Where each piece comes from (nothing is typed here) ─────────────────────
//
//   guide h1 / intro   LEARN_ARTICLES `title` and `dek` — the two fields
//                      src/pages/LearnArticle.jsx renders under its own <h1>.
//   guide text         the guide's own component, rendered to static HTML by
//                      scripts/guide-html.mjs. Not extracted or re-typed: the
//                      figures in these guides are computed, so a text scrape
//                      would drop them.
//   every other route  the heading is the page name out of PAGE_TITLES and the
//                      intro is PAGE_DESCRIPTIONS — the head copy the route
//                      already ships. A tool page has no intro paragraph of its
//                      own (its h1 is a small label), so the head copy is the
//                      one description of the tool that exists as data.
//
// ── Why the guide or tool text is visually hidden and the h1 and intro are not ──────
//
// The h1 and intro take the place of the skeleton's title and subtitle boxes,
// at the same position, so they paint with the first frame and the skeleton
// keeps its shape around them. The guide text is a long article whose real
// typography lives in a lazy stylesheet that arrives with the route chunk;
// painted from the render-blocking sheet alone it would flash unstyled and
// then be thrown away. So it is in the document, off-screen and out of the
// accessibility tree (`.boot-prose`), and the whole shell is replaced when
// React mounts. Replacing nodes is not a layout shift: nothing the visitor
// could see moves.
//
// Skeleton markup mirrors index.html's, as scripts/home-shell.mjs's does.
import { LEARN_ARTICLES } from '../src/data/learnIndex.js'
import { createTools } from '../src/data/toolTree.js'
import { pageName } from '../src/data/routeMetaMap.js'
import { DEFAULT_DESCRIPTION, PAGE_DESCRIPTIONS, PAGE_TITLES } from '../src/data/routeMetaGated.js'
import { logoSvg } from '../src/config/brandLogo.js'
import { HOME_SHELL_ROUTES, ROOT_OPEN, AFTER_ROOT } from './home-shell.mjs'
import { makerByHandle, pieceById } from '../src/data/communityShowcase.js'
import { PAGE_HEADINGS } from '../src/data/pageHeadings.js'
import { DEFAULT_LAYOUT, GUIDE_LAYOUT, SHELL_COPY, TOOL_CONTENT, toolLinks, toolSlugFor } from './shell-copy.mjs'
import { jsonLdScript } from './site-pricing.mjs'
import { COMPARE, COMPARE_CHECKED, COMPARE_COLUMN, compareLinks, compareSlugFor } from './compare-copy.mjs'
import { learnFaqFor } from './learn-faq.mjs'

const text = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const attr = (s) => text(s).replace(/"/g, '&quot;')

const norm = (p) => {
  const s = String(p || '/').split('?')[0].split('#')[0].toLowerCase()
  return s.length > 1 ? s.replace(/\/+$/, '') : s
}

/** The registry record for a `/learn/<slug>` route that is a registered guide. */
export function guideFor(route) {
  const m = /^\/learn\/([^/]+)$/.exec(norm(route))
  return m ? LEARN_ARTICLES.find((a) => a.slug === m[1]) : undefined
}

/** Does this route's shell get the heading-and-intro body? Not `/`, not the 404. */
export const wantsPageShell = (route) => !HOME_SHELL_ROUTES.has(norm(route)) && Boolean(PAGE_TITLES[norm(route)])

/**
 * A guide's rendered body made safe to sit in the shell. Ids are dropped:
 * a `#section` link into the page would otherwise scroll to this copy and stay
 * there when React replaces it, and the hidden copy has no use for them.
 */
export function stripForShell(html) {
  return html
    .replace(/\s(?:id|tabindex|aria-labelledby|aria-describedby)="[^"]*"/g, '')
}

/**
 * The hub pages list their children as plain links, so a crawler that does not
 * run JavaScript can still reach every guide from /learn and every tool from
 * /tools. Same order and names the hydrated page uses.
 */
export function hubProseFor(route) {
  const list = (rows) => `<section><ul>${rows.map(([href, label, note]) => `<li><a href="${attr(href)}">${text(label)}</a>${note ? `: ${text(note)}` : ''}</li>`).join('')}</ul></section>`
  if (route === '/learn') {
    return list(LEARN_ARTICLES.map((a) => [`/learn/${a.slug}`, a.title, a.dek]))
  }
  if (route === '/tools') {
    return list(createTools().filter((t) => !t.soon && PAGE_TITLES[t.route])
      .map((t) => [t.route, pageName(PAGE_TITLES[t.route]), PAGE_DESCRIPTIONS[t.route]]))
  }
  return ''
}

/**
 * A tool page's answer-first body: the opener, a facts list, and plain
 * links to its Learn guide and sibling tools. Hidden like a guide's text (see the
 * top of this file), so the page a visitor sees does not change.
 */
export function toolProseFor(slug) {
  const t = TOOL_CONTENT[slug]
  const links = toolLinks(slug, (s) => LEARN_ARTICLES.find((x) => x.slug === s)?.title)
  return `<section><h2>About the ${text(t.name)}</h2><p>${text(t.opener)}</p>`
    + `<h2>Facts</h2><ul>${t.facts.map((f) => `<li>${text(f)}</li>`).join('')}</ul>`
    + `<h2>Keep going</h2><ul>${links.map(([href, label]) => `<li><a href="${attr(href)}">${text(label)}</a></li>`).join('')}</ul>`
    + '</section>'
}

const faqPage = (rows) => `${jsonLdScript({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: rows.map(([q, a]) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
})}\n`

const faqProse = (rows) => `<h2>Questions</h2>${rows.map(([q, a]) => `<h3>${text(q)}</h3><p>${text(a)}</p>`).join('')}`

/** The questions a route shows, whichever kind of page it is, or undefined. */
export function faqRowsFor(route) {
  const r = norm(route)
  // A tool page shows no questions, so it carries no FAQPage data either
  // (TOOL_CONTENT[slug].faq is kept for a later home for them).
  const compare = compareSlugFor(r)
  if (compare) return COMPARE[compare].faq
  const article = guideFor(r)
  return article ? learnFaqFor(article.slug) : undefined
}

/** FAQPage data for any route that shows questions (a tool, a comparison, a Learn guide). '' elsewhere. */
export function faqJsonLd(route) {
  const rows = faqRowsFor(route)
  return rows ? faqPage(rows) : ''
}

/**
 * A comparison page's body, as the hidden shell prose. Same rows the page draws
 * (src/pages/Compare.jsx reads scripts/compare-copy.mjs too).
 */
export function compareProseFor(slug) {
  const c = COMPARE[slug]
  const rows = c.rows.filter(([, , ours]) => ours)
  return '<section>'
    + `<h2>The difference at a glance</h2><table><thead><tr><th>What</th><th>${text(c.rival)}</th><th>UI L4B</th></tr></thead><tbody>`
    + rows.map(([k, theirs, ours]) => `<tr><th>${text(k)}</th><td>${text(theirs)}</td><td>${text(ours)}</td></tr>`).join('')
    + '</tbody></table>'
    + `<h2>When to pick ${text(c.rival)}</h2><ul>${c.pickRival.map((s) => `<li>${text(s)}</li>`).join('')}</ul>`
    + '<h2>When to pick UI L4B</h2>'
    + `<ul>${c.pickUs.map((s) => `<li>${text(s)}</li>`).join('')}</ul>`
    + faqProse(c.faq)
    + `<h2>Sources</h2><p>Facts about ${text(c.rival)} are from its own pages, read on ${COMPARE_CHECKED}.</p>`
    + `<ul>${c.sources.map(([label, href]) => `<li><a href="${attr(href)}">${text(label)}</a></li>`).join('')}</ul>`
    + `<h2>Try it in UI L4B</h2><ul>${compareLinks(slug).map(([href, label]) => `<li><a href="${attr(href)}">${text(label)}</a></li>`).join('')}</ul>`
    + '</section>'
}

/** A community piece or maker page is headed by its own name, from the data the page draws. */
function dataHeading(route) {
  const [, section, id] = /^\/(community|u)\/([^/]+)$/.exec(route) || []
  if (section === 'community') return pieceById(id)?.title
  if (section === 'u') return makerByHandle(id)?.name
  return undefined
}

/**
 * What the shell for a route says.
 *   { h1, intro, prose }  prose is trusted HTML (rendered by React) or ''.
 * `guideBodies` is `{ [slug]: html }` from scripts/guide-html.mjs.
 */
export function shellContentFor(route, guideBodies = {}) {
  const r = norm(route)
  const article = guideFor(r)
  if (article) {
    const body = guideBodies[article.slug]
    if (!body) throw new Error(`page-shell: no rendered body for the guide ${article.slug}`)
    const sources = (article.sources || [])
      .map((s) => `<li><a href="${attr(s.href)}">${text(s.label)}</a></li>`).join('')
    const faq = learnFaqFor(article.slug)
    const prose = `<article>${stripForShell(body)}`
      + (faq ? `<section>${faqProse(faq)}</section>` : '')
      + `<p><a href="${attr(article.toolTo)}">Use it in the ${text(article.toolLabel)}</a></p>`
      + (sources ? `<h2>Sources</h2><ul>${sources}</ul>` : '')
      + '</article>'
    return { h1: PAGE_HEADINGS[r] || article.title, intro: article.dek, prose, ...GUIDE_LAYOUT }
  }
  const compare = compareSlugFor(r)
  if (compare) {
    // The page's own h1 and opener, in the column src/pages/Compare.jsx uses.
    const c = COMPARE[compare]
    return { h1: c.h1, intro: c.opener, prose: compareProseFor(compare), size: 'display', w: COMPARE_COLUMN }
  }
  // The page's own heading, intro and column where scripts/shell-copy.mjs has
  // them, so the shell does not change words or position when React mounts.
  const own = SHELL_COPY[r]
  return {
    h1: dataHeading(r) || own?.h1 || pageName(PAGE_TITLES[r]) || PAGE_TITLES[r],
    intro: own?.intro || PAGE_DESCRIPTIONS[r] || DEFAULT_DESCRIPTION,
    prose: toolSlugFor(r) ? toolProseFor(toolSlugFor(r)) : hubProseFor(r) || guideBodies[r] || '',
    size: own?.size || DEFAULT_LAYOUT.size,
    w: own?.w || DEFAULT_LAYOUT.w,
  }
}

/** The `#root` contents for a route's shell. */
export function pageShellRoot({ h1, intro, prose, size = DEFAULT_LAYOUT.size, w = DEFAULT_LAYOUT.w }) {
  return `${ROOT_OPEN}
  <div class="boot-shell boot-shell-page" id="boot-shell">
    <span class="boot-status" role="status" aria-live="polite">Loading UI L4B</span>
    <div class="boot-decoration" aria-hidden="true">
      <div class="boot-nav">
        ${logoSvg({ attrs: 'class="boot-mark" aria-hidden="true" focusable="false"' })}
        <span class="boot-nav-lines"><i class="boot-line"></i><i class="boot-line"></i><i class="boot-line"></i></span>
        <span class="boot-actions"><i class="boot-action"></i><i class="boot-action"></i></span>
      </div>
    </div>
    <div class="boot-page boot-page--${size}" style="--boot-w:${Number(w)}px">
      <h1 class="boot-h1">${text(h1)}</h1>
      <p class="boot-intro">${text(intro)}</p>${prose ? `
      <div class="boot-prose" aria-hidden="true">${prose}</div>` : ''}
    </div>
  </div>
</div>
`
}

/** Swap the generic skeleton for the route's. Throws, like applyHomeShell, if the anchors moved. */
export function applyPageShell(html, content) {
  const open = html.indexOf(ROOT_OPEN)
  const after = html.indexOf(AFTER_ROOT)
  if (open === -1 || after === -1 || after < open) {
    throw new Error(
      `page-shell: could not find ${ROOT_OPEN} … ${AFTER_ROOT} in the built shell. `
      + 'index.html has changed shape — fix the anchors rather than shipping a bare skeleton.',
    )
  }
  return html.slice(0, open) + pageShellRoot(content) + html.slice(after)
}

/** Read the written file back and prove the heading and intro are in it. */
export function assertPageShellApplied(html, content, where) {
  const wanted = [
    ['the h1', `<h1 class="boot-h1">${text(content.h1)}</h1>`],
    ['the intro', `<p class="boot-intro">${text(content.intro)}</p>`],
  ]
  if (content.prose) wanted.push(['the guide or tool text', '<div class="boot-prose"'])
  const missing = wanted.filter(([, needle]) => !html.includes(needle)).map(([label]) => label)
  if (missing.length) {
    throw new Error(`page-shell: ${where} was written without ${missing.join(', ')}. A crawler would read only "Loading UI L4B".`)
  }
}
