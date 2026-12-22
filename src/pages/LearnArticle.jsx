import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import useShortCode from '../hooks/useShortCode'
import NotFound from './NotFound'
import ReadingEnd from '../components/ReadingEnd'
import LearnFaq from '../components/LearnFaq'
import { ContrastSpecimen, TryColourAction } from '../components/ContrastFigures'
import { resetContrastPick } from '../hooks/useContrastPick'
import { LEARN_ARTICLES, findArticle, nextInTopic, readingMinutes, topicAnchorId } from '../data/learnIndex'
import { getArticleSources } from '../data/learn/sources'
import { PAGE_HEADINGS } from '../data/pageHeadings'
import ColourContrast from '../data/learn/colourContrast'
import BrandColour from '../data/learn/brandColour'
import ColourSpaces from '../data/learn/colourSpaces'
import FontLoading from '../data/learn/fontLoading'
import ThemeSystems from '../data/learn/themeSystems'
import TypefaceMetrics from '../data/learn/typefaceMetrics'
import TypeScales from '../data/learn/typeScales'
import ValueProposition from '../data/learn/valueProposition'
// The `learn-article` page stylesheet. Imported here rather than from global.css so
// Vite emits it as this lazy route's own chunk stylesheet — only a visitor who
// opens this page downloads it, and it arrives with the chunk, before paint.
// The stylesheet families this surface needs, split out of the one
// render-blocking global sheet (see src/styles/deferred/). They ride this
// route's own lazy chunk, so they arrive with it and never with the homepage.
import '../styles/deferred/reading.css'
import '../styles/deferred/tool-shell.css'
import '../styles/pages/learn-article.css'
import '../styles/deferred/learn-faq.css'

// The Learn article shell: one layout, every article.
//
// ── Why the prose is a component and not markdown ──────────────────────────
//
// These articles measure things. The contrast article reads this page's own
// custom properties and computes their ratios with the product's own
// contrastRatio(); the type-scale article generates its ladder from the same
// stepPx() the Type Scale tool exports from. A markdown pipeline would have
// meant either shipping a renderer plus a plugin API so prose could call into
// src/utils, or typing the numbers out — and a typed number is a claim about a
// file as it was on the day someone typed it. Every figure in these articles is
// either quoted from a linked standard or produced in front of the reader.
//
// ── Why the bodies are imported statically ─────────────────────────────────
//
// This whole page is already one lazy chunk off App.jsx. Splitting each article
// again would have meant a template-literal dynamic import, which resolves at
// runtime and so cannot be checked by anything. The whole set is still a small
// chunk; a filename the build cannot see is a permanent hazard.
//
// Each body exports ONLY its component, which is why the source lists live in
// src/data/learn/sources.js rather than beside the prose that cites them: an
// array export alongside a component defeats fast refresh for the whole module.
// They are not on the learnIndex.js records either, because that file is in the
// entry chunk and this page is not.
//
// ── Why the contents are generated from metadata ───────────────────────────
//
// `article.sections` in src/data/learnIndex.js is the single list. The contents
// (the rail and the phone disclosure) map it, and so does the prose — each <section id> in the body must
// match an entry, which tests/unit/learn-articles.test.js asserts. A heading
// that exists in the prose and not in the contents (or the reverse) is the
// defect this arrangement makes impossible rather than merely unlikely.

const BODIES = {
  'colour-contrast': ColourContrast,
  'type-scales': TypeScales,
  'typeface-metrics': TypefaceMetrics,
  'font-loading': FontLoading,
  'colour-spaces': ColourSpaces,
  'theme-systems': ThemeSystems,
  'brand-colour': BrandColour,
  'improving-value-proposition': ValueProposition,
}

// One sentence saying what the tool does with what the reader has just read.
// Held here rather than in learnIndex.js because it is this page's copy, and
// learnIndex.js has to stay parseable by the Node build scripts.
const TOOL_LEDE = {
  'colour-contrast': 'The Contrast Checker runs the formula above on any pair, gives the verdict against all five WCAG tests at once (four for text, one for UI components and graphics), and offers the nearest passing colour when a pair falls short.',
  'type-scales': 'The Type Scale Generator builds the ladder from a base and a ratio at each end of the range, previews it at three viewport widths in real families, and exports the clamp() for every step (with Fluid on, the default).',
  'typeface-metrics': 'The Font Gallery draws the full catalogue as specimens rather than as names, filters it by category, and puts two or three families side by side at the same size — which is the only way to see the difference this article measures.',
  'font-loading': 'The Font Pairing tool ends at the import and the CSS for the two families it suggests, which is the declaration this article is about: it is what decides how many files are fetched and what the reader looks at while they arrive.',
  'colour-spaces': 'The Tint Scale Generator builds a 9, 11 or 13 step ramp from one colour, and its Spacing control is exactly the choice this article is about: Perceived spaces the steps by OKLCH lightness, Linear by actual light. The two are visibly different on the same seed.',
  'theme-systems': 'The Semantic Colour Generator builds the role layer this article describes: it derives error, success, warning and info from hue arcs that keep each one legible as itself, then, in its Light and Dark preview, picks the step that clears 4.5:1 for text and 3:1 for a boundary against that scene’s background.',
  'brand-colour': 'The Palette Generator starts from one seed, builds the harmony and the tonal ramp from it, and rates each colour it produces against black and white ink — so the value that clears a threshold and the value that does not are on screen together rather than checked one at a time afterwards.',
  'improving-value-proposition': 'The Palette Generator starts from one seed colour and rates each colour it makes against black and white ink, which is a quick way to pick the single accent colour this article says a view should have, and to check it before it carries a button or a price.',
}

// The try-it heading. One guide has its own line; the rest name the tool.
const TRY_HEAD = {
  'colour-contrast': 'Check your own colours.',
}

// The page heading and lead where a guide's page words differ from its index
// title and dek. The index title stays the <title>, the card and the menu entry.
const HERO = {
  'colour-contrast': {
    title: PAGE_HEADINGS['/learn/colour-contrast'],
    lead: 'Most text needs a contrast ratio of at least 4.5:1 against its background. Large text, and the outline of a field or a checkbox you need to see, need 3:1. The stricter AAA level asks for 7:1. Pick a grey and see which it clears.',
  },
}

export default function LearnArticle() {
  const { slug } = useParams()
  const article = findArticle(slug)

  // An unknown slug is a genuine 404, not a redirect to the Learn landing. A
  // redirect would answer a dead URL with 200 and real content, which is the
  // soft-404 pattern src/pages/NotFound.jsx exists to stop.
  if (!article || !BODIES[article.slug]) return <NotFound />

  return <Article key={article.slug} article={article} />
}

function Article({ article }) {
  const Body = BODIES[article.slug]
  const sources = getArticleSources(article.slug)
  const contentsRef = useRef(null)
  const proseRef = useRef(null)
  useShortCode(proseRef)
  useFocusableHeadings(article.sections)
  useEffect(() => resetContrastPick, [])
  const specimen = article.slug === 'colour-contrast'
  const next = nextInTopic(article.slug)
  const nextInSameTopic = Boolean(next) && next.topic === article.topic
  const minutes = readingMinutes(article.words)
  const hero = { title: article.title, lead: article.dek, ...HERO[article.slug] }

  // Choosing a section from the phone contents folds it away, then puts focus on
  // that section's heading. The anchor's own jump runs after this handler, so
  // the focus waits a frame: a fragment jump onto a non-focusable section
  // would otherwise take focus back.
  const chooseSection = (id) => {
    if (contentsRef.current) contentsRef.current.open = false
    requestAnimationFrame(() => {
      document.getElementById(id)?.querySelector('h2')?.focus({ preventScroll: true })
    })
  }

  return (
    <div className="sec lart">
      <header className={`lart-hero${specimen ? ' lart-hero--spec' : ''}`}>
        <div className="lart-head">
          <nav className="lart-crumb" aria-label="Breadcrumb">
            <Link to="/learn">Learn</Link>
            <span aria-hidden="true">/</span>
            <Link to={`/learn#${topicAnchorId(article.topic)}`}>{article.topic}</Link>
          </nav>
          <h1>{hero.title}</h1>
          <p className="lart-dek">{hero.lead}</p>
          <p className="lart-meta">
            <span>{minutes} min read</span>
            <span>Reviewed <time dateTime={article.updated}>{formatDate(article.updated)}</time></span>
          </p>
          {specimen && (
            <nav className="lart-toc-inline" aria-labelledby="lart-toc-i-h">
              <h2 className="lart-toc-h" id="lart-toc-i-h">In this guide</h2>
              <ol>
                {article.sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} onClick={() => chooseSection(s.id)}>{s.title}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </div>

        {specimen && <ContrastSpecimen />}

        {/* The wide-screen list and the phone disclosure are the same list
            from article.sections. CSS shows one of them, so only one landmark
            is ever exposed. */}
        {!specimen && (
          <nav className="lart-toc" aria-labelledby="lart-toc-h">
            <h2 className="lart-toc-h" id="lart-toc-h">In this guide</h2>
            <ol>
              {article.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} onClick={() => chooseSection(s.id)}>{s.title}</a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <nav className="lart-toc-nav" aria-labelledby="lart-toc-m-h">
          <details className="lart-toc-m" ref={contentsRef}>
            <summary>
              <span className="lart-toc-m-name" id="lart-toc-m-h">In this guide</span>
              <span className="lart-toc-m-count">{article.sections.length} sections</span>
              <Chevron />
            </summary>
            <ol>
              {article.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} onClick={() => chooseSection(s.id)}>{s.title}</a>
                </li>
              ))}
            </ol>
          </details>
        </nav>
      </header>

      <article className={`lart-prose${specimen ? ' lart-prose--wide' : ''}`} ref={proseRef}>
        <Body />
      </article>

      <LearnFaq slug={article.slug} toolTo={article.toolTo} toolLabel={article.toolLabel} />

      {/* The end of the guide has one filled action: the tool that does the
          thing the article describes. Further reading and the citations
          follow it. */}
      <aside className="lart-next" aria-labelledby="lart-next-h">
        <div className="lart-next-copy">
          <h2 id="lart-next-h">{TRY_HEAD[article.slug] || `Try it in the ${article.toolLabel}.`}</h2>
          <p className="lart-next-lede">{TOOL_LEDE[article.slug]}</p>
        </div>
        {specimen ? (
          <TryColourAction to={article.toolTo} label={article.toolLabel} />
        ) : (
          <Link className="lart-next-go" to={article.toolTo}>
            Open in {article.toolLabel}
          </Link>
        )}
      </aside>

      <nav className="lart-onward" aria-labelledby="lart-onward-h">
        <h2 className="lart-onward-label" id="lart-onward-h">Keep reading</h2>
        <ul>
          {next && next.slug !== article.slug && BODIES[next.slug] && (
            <li>
              <Link className="lart-onward-row lart-onward-lead" to={`/learn/${next.slug}`}>
                <span className="lart-onward-text">
                  <span className="lart-onward-kicker">
                    {nextInSameTopic ? `Next in ${article.topic}` : 'Read next'}
                    <span className="sr-only">: </span>
                  </span>
                  <span className="lart-onward-title">{next.title}</span>
                  <span className="lart-onward-dek">{next.dek}</span>
                </span>
                <span className="lart-onward-go" aria-hidden="true">{specimen ? <ArrowIcon /> : '\u2192'}</span>
              </Link>
            </li>
          )}
          <li>
            <Link className="lart-onward-row" to="/learn">
              <span className="lart-onward-text">
                <span className="lart-onward-title">All {LEARN_ARTICLES.length} guides</span>
              </span>
              <span className="lart-onward-go" aria-hidden="true">{specimen ? <ArrowIcon /> : '\u2192'}</span>
            </Link>
          </li>
        </ul>
      </nav>

      <ReadingEnd />

      {sources.length > 0 && (
        <details className="lart-sources">
          <summary>
            <span>Sources ({sources.length})</span>
            <Chevron />
          </summary>
          <ul>
            {sources.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noreferrer noopener">{s.label}</a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

function ArrowIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

// The disclosure arrow. currentColor, so it follows the summary's text colour.
function Chevron() {
  return (
    <svg className="lart-chev" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M3.5 6l4.5 4.5L12.5 6" />
    </svg>
  )
}

/**
 * Lets a section heading take script focus (tabindex -1: focusable, not in the
 * tab order). Set here after mount, so the article bodies stay plain prose.
 */
function useFocusableHeadings(sections) {
  useEffect(() => {
    sections.forEach((s) => {
      document.getElementById(s.id)?.querySelector('h2')?.setAttribute('tabindex', '-1')
    })
  }, [sections])
}

function formatDate(iso) {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}
