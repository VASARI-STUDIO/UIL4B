import { useCallback, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AI_LIMITS, FREE_SAVE_LIMITS } from '../../../config/plans'
import { COLOUR_SYSTEMS, FREE_COLOUR_SYSTEMS } from '../../../config/colourSystems'
import { THEME_FACTS, TOOL_COUNT } from '../../../config/planFacts'
import { freeEditionKitNames } from '../../../config/exportThemePicker'
import { usePrices } from '../../../hooks/usePrices'
import { useProLayer } from '../../../contexts/ProLayerContext'
import { useNear } from '../try/useNear'
import { freePrice, planPriceFacts } from '../plansPrices'
import '../../../styles/pages/home-phone.css'

// THE PLANS ON A PHONE: Free beside Pro in one table. Every price comes from plansPrices.js and every
// limit from the module that enforces it.

const all = (n) => `All ${n}`
const ROWS = [
  ['Tools', all(TOOL_COUNT), all(TOOL_COUNT)],
  ['Brand kits', String(THEME_FACTS.freeCount + (freeEditionKitNames() ? 1 : 0)), all(THEME_FACTS.count)],
  ['Saved projects', String(FREE_SAVE_LIMITS.projects), 'Unlimited'],
  ['AI uses a day', String(AI_LIMITS.free.daily), String(AI_LIMITS.pro.daily)],
  ['Colour systems', String(FREE_COLOUR_SYSTEMS.length), all(COLOUR_SYSTEMS.length)],
  ['Files without our name', 'No', 'Yes'],
]

export default function PhonePlans() {
  const section = useRef(null)
  const [near, setNear] = useState(false)
  useNear(section, useCallback(() => setNear(true), []))
  const { prices } = usePrices({ enabled: near })
  const facts = useMemo(() => planPriceFacts(prices), [prices])
  const { openLayer } = useProLayer()

  // With a trial on offer a plain press opens the sign-up layer; a modified one follows the link.
  const onGo = (e) => {
    if (!(facts?.trialDays > 0) || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    openLayer({ billing: 'yearly' })
  }

  return (
    <section id="plans" ref={section} className="pho pho-plans" aria-labelledby="plans-h">
      <h2 id="plans-h" className="pho-h" tabIndex={-1}>Free to build it. Pro to hand it over.</h2>
      <div className="pho-tw">
        <span className="pho-ring ui-pill-out" aria-hidden="true" />
        <table role="table">
          <colgroup><col /><col /><col /></colgroup>
          <thead role="rowgroup">
            <tr role="row">
              <td role="cell" />
              <th role="columnheader" scope="col">Free<strong>{freePrice()}</strong><small>No card</small></th>
              <th role="columnheader" scope="col">Pro{facts && <><strong>{facts.perMonth}</strong><small>{facts.billedLine}</small></>}</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {ROWS.map(([what, free, pro]) => (
              <tr key={what} role="row"><th role="rowheader" scope="row">{what}</th><td role="cell">{free}</td><td role="cell">{pro}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pho-act">
        <Link className="pho-btn pho-btn--fill" to="/plans" onClick={onGo}>{facts?.cta || 'Start Pro'}</Link>
        <Link className="pho-btn ui-pill-out" to="/projects">Use it free</Link>
      </div>
      <p className="pho-terms">{facts?.terms} Cancel any time. <Link className="pho-link" to="/plans#compare">Compare every limit</Link></p>
    </section>
  )
}
