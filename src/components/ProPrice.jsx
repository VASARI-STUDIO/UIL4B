import { useMemo } from 'react'
import { useSubscription } from '../contexts/SubscriptionContext'
import { usePrices } from '../hooks/usePrices'
import { detectCurrency } from '../utils/currency'
import { leadOffer } from '../config/planLadder'
import './ProPrice.css'

/** The cheapest live plan in the visitor's currency, or null until Stripe has answered. */
export function useLeadOffer() {
  const { prices, settled } = usePrices()
  const currency = useMemo(() => detectCurrency(), [])
  return useMemo(() => (settled ? leadOffer({ prices, currency }) : null), [prices, currency, settled])
}

/**
 * "A$8 a month, billed yearly at A$96. 7 days free, cancel any time."
 * With no live price it draws nothing: a lock never quotes an amount that cannot be charged. A Pro account, or
 * one whose plan is still being read, is never shown an offer.
 */
export default function ProPrice({ className = '', id }) {
  const { isPro, planKnown } = useSubscription() || {}
  const offer = useLeadOffer()
  if (!offer || isPro || !planKnown) return null
  return (
    <span id={id} className={`pro-price ${className}`.trim()}>
      <span><b>{offer.amount} a month</b>{offer.billed && `, ${offer.billed}`}.</span>{' '}
      <span>{offer.terms}</span>
    </span>
  )
}
