import { useLayoutEffect, useRef } from 'react'
import { boardFit, pickerFit } from './boardFit'
import ShirtRail from './ShirtRail'
import BoardIcon from './BoardIcon'

// Under 1024px: the colours as rows, with the shirts picture in what is left.
export default function BoardRows({ count, panel, pickerAt, picked, theme, colors, onPreview, warm, children }) {
  const box = useRef(null)
  useLayoutEffect(() => {
    const el = box.current
    let done = false
    const size = () => {
      if (done) return
      const board = el.querySelector('.pal-board')
      // With large text the page grows and scrolls, so nothing is sized.
      // Sideways the rows have their own half and share it by flex.
      if (document.documentElement.hasAttribute('data-large-text') || window.matchMedia('(min-width: 560px) and (max-width: 899.98px) and (max-height: 499.98px)').matches) {
        el.removeAttribute('data-nopic')
        board.style.height = ''
        return
      }
      const fit = boardFit({ space: el.clientHeight, count, panel })
      el.style.setProperty('--rh', `${fit.rh}px`)
      el.toggleAttribute('data-nopic', !fit.picture && !panel)
      board.style.height = `${fit.height}px`
      const row = board.children[pickerAt ?? -1]
      if (row && window.innerWidth < 768) {
        const p = pickerFit({ viewport: window.innerHeight, top: board.getBoundingClientRect().top, rh: fit.rh, count, picked: pickerAt })
        board.style.height = `${p.height}px`
        board.scrollTop = p.scrollTop
        document.documentElement.style.setProperty('--pal-sheet-h', `${p.sheet}px`)
      }
    }
    size()
    const seen = new ResizeObserver(size)
    seen.observe(el)
    return () => { done = true; seen.disconnect() }
  }, [count, panel, pickerAt])
  // The picked row scrolls into view inside the list.
  useLayoutEffect(() => {
    if (panel && pickerAt == null) box.current.querySelector('.pal-col.sel')?.scrollIntoView({ block: 'nearest' })
  }, [panel, pickerAt, picked])

  return (
    <div className="pal-main" ref={box}>
      {children}
      <button type="button" className="pal-pic" aria-label="Preview your palette on real designs" aria-haspopup="dialog" {...warm} onClick={onPreview}>
        <ShirtRail colors={colors} theme={theme} />
        <span className="pal-mk"><BoardIcon name="full" size={16} /></span>
      </button>
    </div>
  )
}
