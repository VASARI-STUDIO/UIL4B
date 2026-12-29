// Kettlebird's sample shop: what is in the cart, and the panel that shows it. Nothing here is sold or saved.
import { useCallback, useState } from 'react'

export const PACK = 54
export const FREE_FROM = 2          // 12-packs, any flavours
const SHIPPING = 9
const SUB_OFF = 0.1

export const money = (n) => `$${n.toFixed(2).replace(/\.00$/, '')}`

/** Totals for a cart of { id: quantity }. A subscription pack is 10% off. */
export function cartTotals(lines) {
  const packs = Object.values(lines).reduce((a, n) => a + n, 0)
  const goods = Object.entries(lines).reduce((a, [id, n]) => a + n * PACK * (id === 'sub' ? 1 - SUB_OFF : 1), 0)
  const shipping = packs === 0 || packs >= FREE_FROM ? 0 : SHIPPING
  return { packs, goods, shipping, total: goods + shipping, toFree: Math.max(0, FREE_FROM - packs) }
}

export function useShop() {
  const [lines, setLines] = useState({ 'can-1': 1 })
  const [open, setOpen] = useState(null)   // 'cart' | 'menu' | null
  const [changed, setChanged] = useState(false)
  const change = useCallback((id, by) => { setChanged(true); setLines((was) => {
    const n = Math.min(9, (was[id] || 0) + by)
    const next = { ...was, [id]: n }
    if (n <= 0) delete next[id]
    return next
  }) }, [])
  return { lines, change, changed, open, setOpen, ...cartTotals(lines) }
}
