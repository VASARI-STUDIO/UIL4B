import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AI_LIMITS, FREE_SAVE_LIMITS } from '../../../config/plans'
import { TOOL_COUNT, numberWord } from '../../../config/planFacts'
import { PICKER_THEMES } from '../../../config/exportThemePicker'
import { GALLERY_TIER_LIMITS } from '../../../utils/lockedPreview'
import { usePrices } from '../../../hooks/usePrices'
import { useProLayer } from '../../../contexts/ProLayerContext'
import { freePrice, planPriceFacts } from '../plansPrices'
import { PATH_ARROW } from './phoneCopy'
import Line from './Line'

// Free and Pro on a phone. Amounts come from the same ladder as the wide
// page's plans (plansPrices.js) and the counts from the plan limits.

const PRO = [
  'No “Made with UI L4B” line on any file you hand over',
  `All ${numberWord(PICKER_THEMES.length)} kits, as PNG pages or a website`,
  `${AI_LIMITS.pro.daily} AI generations a day, ${AI_LIMITS.pro.monthly} a month`,
  'Unlimited projects',
]

const FREE = [
  `All ${numberWord(TOOL_COUNT)} tools`,
  'The full Toolbook brand kit',
  `${AI_LIMITS.free.daily} AI generations a day, ${AI_LIMITS.free.monthly} a month`,
  `The first ${GALLERY_TIER_LIMITS.free} of each library`,
  'Every code copy, and one image download from each tool',
  `${FREE_SAVE_LIMITS.projects} saved projects`,
  'A small “Made with UI L4B” line on exported files',
]

export default function PhonePlans() {
  const ref = useRef(null)
  const [near, setNear] = useState(false)
  const { openLayer } = useProLayer()

  useEffect(() => {
    const el = ref.current
    if (!el || near || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true)
    }, { rootMargin: '600px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [near])

  const { prices } = usePrices({ enabled: near })
  const facts = useMemo(() => planPriceFacts(prices), [prices])

  // As on the wide page: with a trial on offer a plain click opens the sign-up
  // layer on yearly; otherwise the link to /plans stands.
  const onGo = (event) => {
    if (!(facts?.trialDays > 0)) return
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    openLayer({ billing: 'yearly' })
  }

  return (
    <section id="plans" ref={ref} className="mh-plans" aria-labelledby="plans-h">
      <h2 id="plans-h" className="mh-h2 mh-pad" tabIndex={-1}><span>Free to build it.</span> <span>Pro to hand it over.</span></h2>

      <div className="mh-pro">
        <div className="mh-row">
          <h3>Pro</h3>
          {facts?.savingLabel && <span className="mh-save">{facts.savingLabel}</span>}
        </div>
        {facts && (
          <>
            <p className="mh-row mh-amount"><span className="mh-price">{facts.perMonth}</span><span>{facts.billedLine}</span></p>
            <p className="mh-sm mh-terms">{facts.termLines.map((line) => <span key={line}>{line}</span>)}</p>
          </>
        )}
        <ul>{PRO.map((line) => <li key={line}>{line}</li>)}</ul>
        <Link className="mh-pill" to="/plans" onClick={onGo}>{facts?.cta || 'Start Pro'}<Line d={PATH_ARROW} /></Link>
        <p className="mh-sm mh-cancel">Cancel any time.</p>
      </div>

      <div className="mh-free">
        <h3>Free</h3>
        <p className="mh-row mh-amount"><span className="mh-price">{freePrice()}</span><span>No card, no time limit</span></p>
        <ul>{FREE.map((line) => <li key={line}>{line}</li>)}</ul>
        <p><Link className="mh-link" to="/plans">Compare every limit</Link></p>
      </div>
    </section>
  )
}
