// The words for the 14-day withdrawal: what the confirm step says, and what a
// server answer is shown as. Refusals arrive as `error`; a success sends
// `message` only when nothing was refunded; when money was refunded the line is
// built here from `refunded` (minor units) and `currency`.
import { formatMoney } from '../config/planLadder.js'
import { fromMinorUnits } from './currencyUnits.js'

export const WITHDRAW_COPY = {
  label: '14-day withdrawal',
  helpPaid: 'End Pro now for a full refund. Cancel plan keeps Pro until your period ends.',
  helpTrial: 'End your trial now. Nothing has been charged.',
  button: 'Withdraw from Pro',
  headingPaid: 'Withdraw and get a full refund?',
  headingTrial: 'End your free trial now?',
  bodyPaid: 'Your subscription ends now and Pro stops now. We refund everything you paid, and take nothing off for the days you used Pro. To use Pro again, you would need to subscribe again.',
  bodyTrial: 'Your trial ends now and Pro stops now. Nothing has been charged, so there is nothing to refund. Your account stays on Free.',
  refundLine: 'The refund goes back to the payment method you used, within 14 days.',
  confirmPaid: 'Withdraw and refund',
  confirmTrial: 'End trial now',
  keep: 'Keep Pro',
  busy: 'Withdrawing…',
  noRefund: 'Your subscription has ended. Nothing was refunded.',
  errorFallback: 'We could not complete your withdrawal. It is safe to try again, and you will not be refunded twice. If it keeps failing, contact support.',
}

/** The line shown when money went back. `refunded` is in minor units. */
export function refundedLine(refunded, currency) {
  const code = String(currency || 'aud').toLowerCase()
  const amount = formatMoney(fromMinorUnits(refunded, code), code)
  return `Your subscription has ended and Pro has stopped. We have refunded ${amount} to the payment method you used.`
}

/**
 * What to show for a 200 answer: { tone: 'success' | 'notice', text }.
 * Money refunded is good news; anything else is a plain notice.
 */
export function withdrawSuccess(data) {
  if (Number.isFinite(data?.refunded) && data.refunded > 0) {
    return { tone: 'success', text: refundedLine(data.refunded, data.currency) }
  }
  return { tone: 'notice', text: (typeof data?.message === 'string' && data.message) || WITHDRAW_COPY.noRefund }
}

/** The text for a refused or failed request. The server's own text, else the fallback. */
export function withdrawFailure(error) {
  const text = error?.status && error.status < 500 && error.status !== 401 ? error.message : ''
  // 5xx carries the same promise as the fallback plus a reference; show it too.
  const server = error?.status >= 500 && error.message ? error.message : ''
  return text || server || WITHDRAW_COPY.errorFallback
}
