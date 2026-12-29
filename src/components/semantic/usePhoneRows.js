import { useLayoutEffect, useRef } from 'react'
import { stillMotion } from './useCloseUp'

const MOVE = { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' }

/**
 * On a phone the pressed colour grows to the top and the others fold into a row. Only that colour travels; the rest are
 * already in place, so nothing crosses anything else. Going back, the list is simply there and its messages fade in.
 */
export default function usePhoneRows(open) {
  const rows = useRef(null)
  const was = useRef({ open: null, at: {} })
  useLayoutEffect(() => {
    const el = rows.current
    if (!el) return
    const at = {}
    const moves = was.current.open !== open && !stillMotion() && !!el.animate
    for (const row of el.querySelectorAll('.sc-phone-role')) {
      const block = row.querySelector('.sc-phone-code')
      const r = block.getBoundingClientRect()
      const old = was.current.at[row.dataset.role]
      at[row.dataset.role] = r
      if (!moves || !old || (open && open !== row.dataset.role)) continue
      row.querySelector('.sc-phone-halves').animate([{ opacity: 0 }, { opacity: 1 }], MOVE)
      if (!open) continue
      const over = { minHeight: 0, zIndex: 2, overflow: 'hidden' }
      block.animate([
        { translate: `${old.left - r.left}px ${old.top - r.top}px`, width: `${old.width}px`, height: `${old.height}px`, ...over },
        { translate: '0 0', width: `${r.width}px`, height: `${r.height}px`, ...over },
      ], MOVE)
      block.querySelector('.sc-all-four')?.animate([{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }], MOVE)
    }
    was.current = { open, at }
  }, [open])
  return rows
}
