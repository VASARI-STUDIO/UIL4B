import { useMemo } from 'react'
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
 * With no live price it draws nothing: a lock never quotes an amount that cannot be charged.
 */
export default function ProPrice({ className = '' }) {
  const offer = useLeadOffer()
  if (!offer) return null
  return (
    <span className={`pro-price ${className}`.trim()}>
      <span><b>{offer.amount} a month</b>{offer.billed && `, ${offer.billed}`}.</span>{' '}
      <span>{offer.terms}</span>
    </span>
  )
}
