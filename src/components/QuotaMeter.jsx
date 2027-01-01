// The AI allowance as one line of text, shown before it runs out rather than after.
//
//  • Nothing renders until a ceiling is low (a quarter left, see utils/aiQuota),
//    so the count appears when it matters and the page does not carry a meter
//    from the first visit. The line is the whole meter: no bars, no pill.
//  • At the wall it says when the allowance comes back, on the viewer's own
//    calendar (utils/aiQuota, nextAllowanceLine).
//  • Anyone not on Pro gets one link to the plans, naming what Pro allows. A page
//    with its own plans button passes `planButton`, and the wall line is plain text.
//  • It does not invent a monthly figure: nothing local counts across days, so
//    until a server response arrives only the daily ceiling can speak.

import { Link } from 'react-router-dom'
import ProPrice from './ProPrice'
import { AI_LIMITS } from '../config/plans'
import { nextAllowanceLine } from '../utils/aiQuota'

export default function QuotaMeter({ quota, className = '', planButton = false }) {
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
    // The hook's line, which never promises a day more than the month still holds.
    text = quota.message || nextAllowanceLine({ limit: bucket.limit, resetsAt, isMonth })
  } else {
    text = `${bucket.remaining} of ${bucket.limit} left ${when}.`
  }
  const proLimit = isMonth ? AI_LIMITS.pro.monthly : AI_LIMITS.pro.daily

  return (
    <p className={`quota quota--line ${className}`.trim()}>
      {/* aria-live so someone who has just used their last generation is told,
          rather than discovering it from a button that stopped working. */}
      <span className={`quota-msg quota-msg--${tone}`} aria-live="polite">{text}</span>
      {!quota.isPro && proLimit > 0 && (blocked ? (
        <span className="quota-msg">
          Pro gives you {AI_LIMITS.pro.daily} a day.
          {!planButton && <> <Link className="quota-link" to="/plans">See what Pro adds</Link></>}
          <ProPrice />
        </span>
      ) : (
        <Link className="quota-link" to="/plans">{`Get ${proLimit} a ${isMonth ? 'month' : 'day'} with Pro`}</Link>
      ))}
    </p>
  )
}
