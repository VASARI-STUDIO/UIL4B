import { useEffect, useMemo, useRef, useState } from 'react'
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

// One page from each kit the plan gives, drawn by the export kits: Toolbook on Free, and the three Pro adds.
// The kit names come from the theme data, and a kit that is no longer there is an error, so a
// picture can't quietly drop out and leave a hole.
const kitPage = (themeId, src, brand, page, width, height) => {
  const theme = themeById(themeId)
  if (!theme) throw new Error(`no export theme ${themeId}`)
  return { src, width, height, alt: `${page} from the ${brand} brand guidelines, in the ${theme.name} kit` }
}
const FREE_PAGE = kitPage('45-uil4b', '/export-kits/toolbook/16x9/p01.webp', 'UI L4B', 'The cover', 1000, 562)
// The same cover laid out for the taller space it has beside Pro (scripts/render-home-plan-cover.mjs).
const FREE_PAGE_BESIDE = kitPage('45-uil4b', '/home-plans/free-cover.webp', 'UI L4B', 'The cover', 720, 624)
const PRO_PAGES = [
  kitPage('38-foundry', '/home-showcase/foundry-northern-current/social-t.webp', 'Northern Current', 'Posts and banners', 1067, 600),
  kitPage('42-fieldwork', '/home-showcase/fieldwork-shallow-end/cover-t.webp', 'Shallow End', 'The cover', 1067, 600),
  kitPage('43-daybook', '/home-showcase/daybook-saltbush/bags-t.webp', 'Saltbush', 'A carrier bag', 1067, 600),
]

function KitPage({ page }) {
  return <img className="hpl-fig-img" loading="lazy" decoding="async" {...page} />
}

function PlanFigure() {
  return <figure className="hpl-fig"><div>{PRO_PAGES.map((page) => <KitPage key={page.src} page={page} />)}</div></figure>
}

/** Stacked, Pro comes first and each card ends on its button. Side by side, the button follows the price, so both are on
 *  the screen together, and the pictures and the lists come under it. */
function PlanCards({ stacked, free, pro }) {
  const cards = [
    <div key="free" className="hpl-card hpl-free">
      {stacked
        ? <><div className="hpl-freehead">{free.head}{free.figure}</div>{free.list}{free.action}</>
        : <>{free.head}{free.action}{free.figure}<div>{free.list}</div></>}
    </div>,
    <div key="pro" className="hpl-card hpl-pro">
      {stacked
        ? <><div className="hpl-prohead">{pro.head}{pro.figure}</div>{pro.list}{pro.action}</>
        : <>{pro.head}{pro.action}{pro.figure}<div>{pro.list}</div></>}
    </div>,
  ]
  return <div className="hpl-grid">{stacked ? cards.reverse() : cards}</div>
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
  const stacked = useMediaQuery(STACKED)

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

        <PlanCards
          stacked={stacked}
          free={{
            head: (
              <div>
                <h3 className="hpl-plan">Free</h3>
                <div className="hpl-freeprice">
                  <p className="hpl-amount">{freePrice()}</p>
                  <p className="hpl-note">No card, no time limit.</p>
                </div>
              </div>
            ),
            figure: <figure className="hpl-freefig"><KitPage page={stacked ? FREE_PAGE : FREE_PAGE_BESIDE} /></figure>,
            list: <><FreeList /><p className="hpl-account">{FREE_ACCOUNT_LINE}</p></>,
            action: (
              <div className="hpl-foot">
                <Link className="hpl-btn hpl-ghost ui-pill-out" to="/projects">Open the toolkit</Link>
              </div>
            ),
          }}
          pro={{
            head: (
              <div className="hpl-protext">
                <div className="hpl-lead">
                  <div className="hpl-planrow">
                    <h3 className="hpl-plan">Pro</h3>
                    {facts?.trialBadge && <span className="hpl-badge">{facts.trialBadge}</span>}
                  </div>
                  <p className="hpl-tagline">Full access and all {THEME_FACTS.countWord} kits.</p>
                </div>
                {facts && (
                  <div className="hpl-cost">
                    <p className="hpl-price">
                      <span className="hpl-amount">{facts.perMonth}</span>
                      <span className="hpl-billed">{facts.billedLine}</span>
                      {facts.savingLabel && <span className="hpl-save">{facts.savingLabel}</span>}
                    </p>
                    <p className="hpl-terms">{facts.terms}</p>
                  </div>
                )}
              </div>
            ),
            figure: <PlanFigure />,
            list: (
              <>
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
              </>
            ),
            action: (
              <div className="hpl-foot">
                <Link className="hpl-btn hpl-go" to="/plans" onClick={onGo}>
                  {facts?.cta || 'Start Pro'}
                </Link>
                <p className="hpl-small">
                  Cancel any time. You pick yearly or monthly on the next page.{' '}
                  <Link className="hpl-link" to="/plans#compare">Compare every limit</Link>
                </p>
              </div>
            ),
          }}
        />
      </div>
    </section>
  )
}
