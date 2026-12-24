import { Children, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { themeById } from '../../config/exportFormats'
import { FREE_ACCOUNT_LINE, THEME_FACTS, proRows } from '../../config/planFacts'
import useMediaQuery from '../../hooks/useMediaQuery'
import { usePrices } from '../../hooks/usePrices'
import { useProLayer } from '../../contexts/ProLayerContext'
import { FreeList, ProList } from './PlanLists'
import { freePrice, planPriceFacts } from './plansPrices'
import '../../styles/pages/home-plans.css'

// The homepage's plans section: the Free and Pro cards. Every amount comes
// from plansPrices.js (the plan ladder, with live prices once they arrive) and
// every list line from planFacts.js; nothing here is typed.
//
// Side by side the cards run Free then Pro. Stacked, Pro comes first, because the
// offer is what a thumb or a scroll should reach first. PlanCards changes the
// order in the DOM, so the keyboard and a screen reader meet the cards in the
// order they are seen (home-plans.css stacks them at the same width).
const STACKED = '(max-width: 1199px)'

// The prices are fetched only once the section is within this distance of the
// viewport. The fallback figures render before that.
const NEAR_MARGIN = '600px'

// Two Pro cover pages, as the exports render them. Widths are the encoded
// files in public/home-plans; the sizes attribute says which one is drawn.
const FIGURE_PAGES = [
  {
    id: '10-inuse',
    file: 'pro-inuse-cover',
    widths: [100, 200, 300],
    width: 100,
    height: 141,
    sizes: '(max-width: 767px) 74px, 100px',
  },
  {
    id: '01-presentation',
    file: 'pro-presentation-cover',
    widths: [187, 374, 484],
    width: 242,
    height: 136,
    sizes: '(max-width: 767px) 187px, 242px',
  },
]

const srcSet = (file, widths, ext) => widths.map((w) => `/home-plans/${file}-${w}.${ext} ${w}w`).join(', ')

function PlanFigure() {
  return (
    <figure className="hpl-fig">
      <div className="hpl-fig-row">
        {FIGURE_PAGES.map((page) => {
          const theme = themeById(page.id)
          if (!theme) return null
          return (
            <picture key={page.id}>
              <source type="image/avif" srcSet={srcSet(page.file, page.widths, 'avif')} sizes={page.sizes} />
              <source type="image/webp" srcSet={srcSet(page.file, page.widths, 'webp')} sizes={page.sizes} />
              <img
                className={`hpl-fig-img hpl-fig-img--${page.id}`}
                src={`/home-plans/${page.file}-${page.widths[1]}.webp`}
                alt={`Cover of the ${theme.brand} brand guidelines, in the ${theme.name} theme`}
                width={page.width}
                height={page.height}
                loading="lazy"
                decoding="async"
              />
            </picture>
          )
        })}
      </div>
    </figure>
  )
}

function PlanCards({ children }) {
  const cards = Children.toArray(children)
  return <div className="hpl-grid">{useMediaQuery(STACKED) ? cards.reverse() : cards}</div>
}

export default function HomePlans() {
  const sectionRef = useRef(null)
  const [near, setNear] = useState(false)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const section = sectionRef.current
    // Without an observer the fallback figures stand and nothing is fetched.
    if (!section || near || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true)
    }, { rootMargin: NEAR_MARGIN })
    observer.observe(section)
    return () => observer.disconnect()
  }, [near])

  const { prices } = usePrices({ enabled: near })
  const facts = useMemo(() => planPriceFacts(prices), [prices])
  const proCount = proRows().length
  const { openLayer } = useProLayer()

  // With a trial on offer a plain click opens the sign-up layer on yearly; a
  // modified click, or no trial, keeps the plain link to /plans.
  const onGo = (event) => {
    if (!(facts?.trialDays > 0)) return
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    openLayer({ billing: 'yearly' })
  }

  return (
    <section id="plans" ref={sectionRef} className="hpl" aria-labelledby="plans-h">
      <div className="hpl-wrap">
        <div className="hpl-head">
          <h2 id="plans-h" className="hpl-h2" tabIndex={-1}>
            <span>Free to build it.</span> <span>Pro to hand it over.</span>
          </h2>
        </div>

        <PlanCards>
          <div className="hpl-card hpl-free">
            <h3 className="hpl-plan">Free</h3>
            <p className="hpl-amount">{freePrice()}</p>
            <p className="hpl-note">No card, no time limit.</p>
            <FreeList />
            <div className="hpl-freefoot">
              <Link className="hpl-btn hpl-ghost ui-pill-out" to="/projects">Open the toolkit</Link>
              <p>{FREE_ACCOUNT_LINE}</p>
            </div>
          </div>

          <div className="hpl-card hpl-pro">
            <div className="hpl-prohead">
              <div className="hpl-protext">
                <div className="hpl-planrow">
                  <h3 className="hpl-plan">Pro</h3>
                  {facts?.trialBadge && <span className="hpl-badge">{facts.trialBadge}</span>}
                </div>
                <p className="hpl-tagline">Full access and all {THEME_FACTS.countWord} kits.</p>
                {facts && (
                  <>
                    <p className="hpl-price">
                      <span className="hpl-amount">{facts.perMonth}</span>
                      <span className="hpl-billed">{facts.billedLine}</span>
                      {facts.savingLabel && <span className="hpl-save">{facts.savingLabel}</span>}
                    </p>
                    <p className="hpl-terms">{facts.terms}</p>
                  </>
                )}
              </div>
              {/* ships with the export themes */}
              <PlanFigure />
            </div>

            <ProList collapsed={!expanded} />
            <button
              type="button"
              className="hpl-more"
              aria-expanded={expanded}
              aria-controls="pp-prolist"
              onClick={() => setExpanded((open) => !open)}
            >
              {expanded ? 'Show fewer' : `Show all ${proCount} Pro features`}
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>

            <div className="hpl-foot">
              <Link className="hpl-btn hpl-go" to="/plans" onClick={onGo}>
                {facts?.cta || 'Start Pro'}
              </Link>
              <p className="hpl-small">
                Cancel any time. You pick yearly or monthly on the next page.{' '}
                <Link className="hpl-link" to="/plans#compare">Compare every limit</Link>
              </p>
            </div>
          </div>
        </PlanCards>
      </div>
    </section>
  )
}
