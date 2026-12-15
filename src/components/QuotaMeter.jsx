// The AI allowance as one line of text, shown before it runs out rather than after.
//
//  • Nothing renders until a ceiling is low (a quarter left, see utils/aiQuota),
//    so the count appears when it matters and the page does not carry a meter
//    from the first visit. The line is the whole meter: no bars, no pill.
//  • At the wall it says when the allowance comes back, in the viewer's own time
//    ("Back tomorrow at 10:00 am."), or "Back on the 1st." when the monthly
//    ceiling is the one that bit. It never says "midnight" for a UTC reset.
//  • Anyone not on Pro gets one link to the plans, naming what Pro allows.
//  • It does not invent a monthly figure: nothing local counts across days, so
//    until a server response arrives only the daily ceiling can speak.

import { Link } from 'react-router-dom'
import { AI_LIMITS } from '../config/plans'

function localTime(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('en-AU', { hour: 'numeric', minute: '2-digit' }).format(date)
  } catch {
    return ''
  }
}

export default function QuotaMeter({ quota, className = '' }) {
  if (!quota?.daily?.limit) return null
  const { daily, monthly, binding, blocked, resetsAt } = quota
  if (!binding) return null
  const isMonth = binding === 'month'
  const bucket = isMonth ? monthly : daily
  if (!bucket) return null

  const when = isMonth ? 'this month' : 'today'
  const tone = blocked ? 'out' : 'low'
  let text
  if (blocked) {
    const at = localTime(resetsAt)
    text = isMonth ? 'Back on the 1st.' : `Back tomorrow${at ? ` at ${at}` : ''}.`
  } else {
    text = `${bucket.remaining} of ${bucket.limit} left ${when}.`
  }
  const proLimit = isMonth ? AI_LIMITS.pro.monthly : AI_LIMITS.pro.daily

  return (
    <p className={`quota quota--line ${className}`.trim()}>
      {/* aria-live so someone who has just used their last generation is told,
          rather than discovering it from a button that stopped working. */}
      <span className={`quota-msg quota-msg--${tone}`} aria-live="polite">{text}</span>
      {!quota.isPro && proLimit > 0 && (
        <Link className="quota-link" to="/plans">{`Get ${proLimit} a ${isMonth ? 'month' : 'day'} with Pro`}</Link>
      )}
    </p>
  )
}
