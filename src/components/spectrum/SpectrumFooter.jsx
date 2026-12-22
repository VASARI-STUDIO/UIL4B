import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAppearance } from '../../contexts/AppearanceContext'
import { categoryDestination } from '../../data/toolTree'
import FounderNote from '../FounderNote'
import useMediaQuery from '../../hooks/useMediaQuery'
import PhGlyph from './PhGlyph'
import { PH_ARROW_UP_RIGHT } from './phosphorNav'
import { crossRouteHashClick, salesHref } from './salesLinks'
import { TOOL_VOTES_ON } from '../../data/toolVotes'
import { BrandLockup } from '../BrandLogo'
import '../../styles/pages/spectrum-chrome.css'
import '../../styles/pages/home-footer.css'

// The marketing footer — `UIL4B - Spectrum.dc.html` lines 1595-1633.
//
/// The design's composition, reproduced: the display handoff "Save time, and
// save your mind." over the ink "Open the toolkit" pill, then link columns
// headed in the UI sans (Tools / Project / Legal; the mono voice is retired), all in one auto-fit grid
// of 220px floors, and a mono baseline under a hairline carrying the copyright
// line, "© 2026 UI L4B." (the year is computed).
//
// WHERE IT DEPARTS FROM THE FILE, AND WHY:
//
//   · TWO EXTRA COLUMNS, EXPLORE AND SUPPORT. This is the one footer on every
//     page, and the old app footer's destinations have to stay reachable
//     (tests/unit/spectrum-structure.test.js holds that). The
//     three drawn columns have no room for Discover, Learn, Community,
//     Principles, Plans and Sitemap, so they share EXPLORE; Help, Info and
//     Feedback get their own SUPPORT column, with the old footer's heading and
//     order, so a person looking for help finds it under that name. Both sit
//     in the same style, before LEGAL.
//   · ONE PLANS LINK. Explore's /plans is the footer's only Plans link, so the
//     Project column does not repeat it as a #plans anchor.
//   · CREDITS SITS IN LEGAL, where Cookies was. There is no cookies page, so
//     Cookies is dropped; /credits is a licence condition (the CC-BY icon sets
//     and OFL faces ask for their notices to be reachable).
//   · THE BASELINE KEEPS THE AUTHOR'S NOTE AND THE BRISBANE CREDIT beside the
//     copyright line. The note never opens by itself: it is a button a person
//     presses.
//
// "Open the toolkit" enters the app directly for everybody, with no sign-up
// gate.

// The designer credit link in the baseline.
const FOUNDER_PORTFOLIO = 'https://dylan-coleman.com/'

// TOOLS — the design's four labels (1609-1612). Each names a CREATE_GROUPS id,
// and categoryDestination() answers where that category actually opens.
const TOOLS = [
  ['colour', 'Colour'],
  ['type', 'Type'],
  ['icons', 'Assets'],
  ['imagery', 'Imagery'],
]

// PROJECT — the design's three (1617-1619): sections of the sales page, by anchor.
const PROJECT = [
  ['#bookmarks', 'Bookmarks'],
  ['#try', 'Try the tools'],
  ['#exports', 'Exports'],
  ['#examples', 'Examples'],
]

// EXPLORE — the destinations the old app footer reached that the drawn columns do not.
const EXPLORE = [
  ['/discover', 'Discover'],
  ['/learn', 'Learn'],
  ['/community', 'Community'],
  ['/learn/principles', 'Design principles'],
  ['/plans', 'Plans'],
  ...(TOOL_VOTES_ON ? [['/roadmap', 'Roadmap']] : []),
  ['/sitemap', 'Sitemap'],
]

// SUPPORT — the same three links, heading and order as the old app footer's Support.
const SUPPORT = [
  ['/learn/help', 'Help centre'],
  ['/info', 'Info centre'],
  ['/feedback', 'Send feedback'],
]

// COMPARE — the two comparison pages, named as their share cards name them.
// They close the Explore column rather than make a sixth one: the grid is sized for five columns (four on /plans).
// Written out, not read from scripts/compare-copy.mjs: that table is 11KB of page copy the footer would drag into the entry chunk.
const COMPARE_LINKS = [['/compare/coolors', 'UI L4B vs Coolors'], ['/compare/guideit', 'UI L4B vs Guideit']]

// LEGAL — the design's Privacy and Terms (1625-1626), and Credits where Cookies was.
const LEGAL = [
  ['/privacy', 'Privacy'],
  ['/terms', 'Terms'],
  ['/credits', 'Credits'],
]

// THE CURTAIN REVEAL (`reveal`): the footer sits still at the bottom of the
// window, under <main>, and the page scrolls up off it. Sticky, not fixed, so
// the footer keeps its own place in the flow and nothing moves when it turns
// on or off. It runs only while the whole footer fits the window — a taller
// footer would have its top hidden for good — and never under reduced motion;
// otherwise the footer is in normal flow. Until the first measurement it is in
// normal flow too, so the prerendered page never depends on it.
//
// A pinned footer counts as on screen to the browser even while <main> covers
// it, so a click that first scrolls a footer link into view (a script, an
// assistive tool) would find nothing to scroll and land on the page instead.
// So the pin (`data-curtain-near`) is applied only once the footer is on the
// verge of coming into view; further up it is plainly off screen and the
// browser scrolls to it as usual.
function pageMain(footer) {
  return footer.parentElement?.querySelector(':scope > main') || null
}

function useCurtain(ref, wanted) {
  const [fits, setFits] = useState(false)
  useEffect(() => {
    const footer = ref.current
    if (!wanted || !footer || typeof ResizeObserver === 'undefined') return undefined
    const main = pageMain(footer)
    const place = () => {
      const near = !!main && main.getBoundingClientRect().bottom < window.innerHeight
      footer.toggleAttribute('data-curtain-near', near)
    }
    const measure = () => { setFits(footer.offsetHeight <= window.innerHeight); place() }
    const observer = new ResizeObserver(measure)
    observer.observe(footer)
    if (main) observer.observe(main)
    window.addEventListener('resize', measure, { passive: true })
    window.addEventListener('scroll', place, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', place)
      footer.removeAttribute('data-curtain-near')
      setFits(false)
    }
  }, [ref, wanted])
  return wanted && fits
}

// Keyboard focus landing in a footer that is still under <main> would be
// hidden, because the browser sees the sticky footer as already on screen and
// does not scroll. So focus arriving there scrolls the page to its end, which
// uncovers the whole footer. A control that is already below the page's edge is
// left alone: a pointer press focuses it too, and the page must not move
// between that press and the release, or the release lands somewhere else and
// the click is lost.
function uncoverFooter(event) {
  const footer = event.currentTarget
  const main = pageMain(footer)
  if (!main) return
  // A dialog opened from the footer is a fixed overlay, not part of the footer's box.
  if (event.target.closest('[role="dialog"]')) return
  const mainBottom = main.getBoundingClientRect().bottom
  if (event.target.getBoundingClientRect().top >= mainBottom) return
  const covered = mainBottom - (window.innerHeight - footer.offsetHeight)
  if (covered > 0) window.scrollBy({ top: covered, behavior: 'instant' })
}

function Column({ heading, className = '', children }) {
  return (
    <div className={className ? `sp-footer-col ${className}` : 'sp-footer-col'}>
      <h3 className="sp-footer-col-h">{heading}</h3>
      <ul>{children}</ul>
    </div>
  )
}

// The sales page on a phone: the same links in three closed groups, on a plain
// dark ground. `<details>` opens without script and is announced as a disclosure.
const FOLDS = [
  ['Tools', [['/tools', 'All tools'], ...TOOLS.map(([groupId, label]) => [categoryDestination(groupId), label])]],
  ['Explore', [...EXPLORE, ...COMPARE_LINKS]],
  ['Support and legal', [...SUPPORT, ...LEGAL]],
]

function FoldedFooter() {
  return (
    <footer className="sp-footer sp-footer--fold">
      <nav aria-label="Footer">
        <h2 className="sr-only">Site links</h2>
        {FOLDS.map(([heading, links]) => (
          <details key={heading} className="sp-fold">
            <summary>
              {heading}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /><path className="sp-fold-v" d="M12 5v14" /></svg>
            </summary>
            <ul>{links.map(([to, label]) => <li key={to}><NavLink to={to}>{label}</NavLink></li>)}</ul>
          </details>
        ))}
      </nav>
      <div className="sp-fold-base">
        <p><span className="sp-footer-copy">© {new Date().getFullYear()} UI L4B.</span> <FounderNote /></p>
        <p>Built in Brisbane by <a className="sp-footer-attrib" href={FOUNDER_PORTFOLIO} target="_blank" rel="noopener noreferrer">Dylan Coleman<span className="sr-only"> (opens in a new tab)</span></a></p>
      </div>
    </footer>
  )
}

// The homepage's rising light, drawn on the footer's own box. Hue is one oklch
// gradient and intensity is a separate eased mask (home-footer.css), so there is
// no blur and no filter. It stays under the footer's top edge.
function Sky() {
  return (
    <div className="sp-footer-sky" aria-hidden="true">
      <div className="sp-footer-horizon" />
      <div className="sp-footer-core" />
    </div>
  )
}

// `notice` is a small-print row between the link columns and the baseline: the
// licence credits a library page owes, kept inside the contentinfo landmark.
// `home` is the homepage's closing look: the rising light, the wordmark, the
// "Save time" line without a second call to action (the final call above has
// it), and the Legal column kept at every width. Every other page leaves it off.
// `pageColumn={false}` drops the "This page" column (the homepage's section
// anchors) for a page that has none to offer; it only applies with `home`.
// `inApp` is the footer inside the app: no sales close, and links in ink rather than the link colour.
// `theme` pins the footer to one theme's tokens, for a page drawn in that theme whatever the site theme is.
// `folded` is the sales page's footer on a phone, in place of all the above.
export default function SpectrumFooter({ folded = false, ...props }) {
  return folded ? <FoldedFooter /> : <FullFooter {...props} />
}

function FullFooter({ toolkitTo = '/projects', reveal = false, notice = null, home = false, pageColumn = true, inApp = false, theme }) {
  const year = new Date().getFullYear()
  const { pathname } = useLocation()
  const { reducedMotion } = useAppearance() || {}
  const footerRef = useRef(null)
  // A phone's toolbar resizes the window as it scrolls, which would switch the
  // curtain on and off mid-scroll, so a coarse pointer gets a plain footer.
  const coarse = useMediaQuery('(pointer: coarse)')
  const curtain = useCurtain(footerRef, reveal && !reducedMotion && !coarse)

  return (
    <footer
      ref={footerRef}
      className={home ? `sp-footer sp-footer--home${pageColumn ? '' : ' sp-footer--no-page'}` : `sp-footer${inApp ? ' sp-footer--app' : ''}`}
      data-theme={theme}
      data-curtain={curtain || undefined}
      onFocus={curtain ? uncoverFooter : undefined}
    >
      {home && <Sky />}
      <div className="sp-footer-inner">
        <div className="sp-footer-grid">
          {!inApp && (
            <div className="sp-footer-brand">
              <p className="sp-footer-say">Save time, and save your mind.</p>
              {!home && (
                <Link className="sp-footer-cta" to={toolkitTo}>
                  <span>Open the toolkit</span>
                  <span className="sp-footer-cta-icon" aria-hidden="true"><PhGlyph d={PH_ARROW_UP_RIGHT} size={13} /></span>
                </Link>
              )}
            </div>
          )}

          {/* `display:contents`, so the columns are cells of the one grid
              while still sitting inside a Footer navigation landmark. */}
          <nav className="sp-footer-links" aria-label="Footer">
            <h2 className="sr-only">Site links</h2>
            <Column heading="Tools">
              <li><NavLink to="/tools">All tools</NavLink></li>
              {TOOLS.map(([groupId, label]) => (
                <li key={groupId}><NavLink to={categoryDestination(groupId)}>{label}</NavLink></li>
              ))}
            </Column>
            {(pageColumn || !home) && (
              <Column heading={home ? 'This page' : 'Project'}>
                {PROJECT.map(([hash, label]) => {
                  const href = salesHref(hash, pathname)
                  return (
                    <li key={hash}>
                      {href.startsWith('#')
                        ? <a href={href}>{label}</a>
                        : <Link to={href} onClick={crossRouteHashClick(href)}>{label}</Link>}
                    </li>
                  )
                })}
              </Column>
            )}
            <Column heading="Explore">
              {[...EXPLORE, ...COMPARE_LINKS].map(([to, label]) => (
                <li key={to}><NavLink to={to}>{label}</NavLink></li>
              ))}
            </Column>
            <Column heading="Support">
              {SUPPORT.map(([to, label]) => (
                <li key={to}><NavLink to={to}>{label}</NavLink></li>
              ))}
            </Column>
            {/* The three legal links are in the page twice: here as the fourth
                column from 761px up, and in the baseline row below on a phone.
                CSS shows one and hides the other (display:none also drops it from
                the accessibility tree), so the prerendered tree is right at
                every width and nothing reflows after hydration. */}
            <Column heading="Legal" className="sp-footer-col--legal">
              {LEGAL.map(([to, label]) => (
                <li key={to}><NavLink to={to}>{label}</NavLink></li>
              ))}
            </Column>
          </nav>
        </div>

        {notice}

        <div className="sp-footer-legal">
          <span className="sp-footer-copy">© {year} UI L4B.</span>
          <FounderNote />
          {!home && (
            <nav className="sp-footer-legal-links" aria-label="Legal">
              {LEGAL.map(([to, label]) => (
                <NavLink key={to} to={to}>{label}</NavLink>
              ))}
            </nav>
          )}
          <span className="sp-footer-place">
            Built in Brisbane by{' '}
            <a
              className="sp-footer-attrib"
              href={FOUNDER_PORTFOLIO}
              target="_blank"
              rel="noopener noreferrer"
            >
              Dylan Coleman
              {home
                ? (
                  <span className="mi-go sp-footer-attrib-icon" aria-hidden="true">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M7 17L17 7M8 7h9v9" /></svg>
                  </span>
                )
                : <span aria-hidden="true"> ↗</span>}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </span>
        </div>

        {home && (
          <div className="sp-footer-mark">
            <BrandLockup label="UI L4B" />
          </div>
        )}
      </div>
    </footer>
  )
}
