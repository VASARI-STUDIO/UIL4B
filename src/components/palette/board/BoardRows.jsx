import { useLayoutEffect, useRef } from 'react'
import { boardFit, pickerFit } from './boardFit'
import ShirtRail from './ShirtRail'
import BoardIcon from './BoardIcon'

// Under 1024px: the colours as rows, with the shirts picture in what is left.
export default function BoardRows({ count, panel, pickerAt, picked, theme, colors, onPreview, warm, children }) {
  const box = useRef(null)
  useLayoutEffect(() => {
    const el = box.current
    const desk = el.closest('.pal-desk')
    let done = false
    let frame = 0
    const size = () => {
      if (done) return
      const board = el.querySelector('.pal-board')
      // Letting go of the height would send a scrolled list back to the top.
      const at = board.scrollTop
      board.style.height = ''
      board.style.flex = ''
      // With large text the page grows and scrolls, so nothing is sized.
      // Sideways the rows have their own half and share it by flex.
      if (document.documentElement.hasAttribute('data-large-text') || window.matchMedia('(min-width: 560px) and (max-width: 899.98px) and (max-height: 499.98px)').matches) {
        el.removeAttribute('data-nopic')
        desk.removeAttribute('data-tight')
        return
      }
      // The picker sheet is only there while the dot in the panel is pressed.
      const open = !!desk.querySelector('.pal-pickwrap [aria-expanded="true"]')
      const top = board.getBoundingClientRect().top
      // Tablet: rows fill the space, and shrink above the picker.
      if (window.innerWidth >= 768) {
        const pop = open && document.querySelector('.pal-pick-pop')
        if (pop) {
          board.style.flex = 'none'
          board.style.height = `${Math.max(count * 44, window.innerHeight - pop.offsetHeight - top)}px`
        }
        return
      }
      // Measured as if the buttons were their full size, so it can't flip.
      const space = el.clientHeight - (desk.hasAttribute('data-tight') ? 8 : 0)
      const fit = boardFit({ space, count, panel })
      el.style.setProperty('--rh', `${fit.rh}px`)
      el.toggleAttribute('data-nopic', !fit.picture)
      desk.toggleAttribute('data-tight', !!fit.tight)
      board.style.height = `${fit.height}px`
      board.scrollTop = at
      const row = board.children[pickerAt ?? -1]
      if (row && open) {
        const p = pickerFit({ viewport: window.innerHeight, top, rh: fit.rh, count, picked: pickerAt })
        board.style.height = `${p.height}px`
        board.scrollTop = p.scrollTop
        document.documentElement.style.setProperty('--pal-sheet-h', `${p.sheet}px`)
      }
    }
    size()
    const seen = new ResizeObserver(size)
    seen.observe(el)
    // The picker mounts just after its button says it is open.
    const opened = new MutationObserver((changes) => {
      if (!changes.some((c) => c.target.closest('.pal-pickwrap'))) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(size)
    })
    opened.observe(desk, { subtree: true, attributes: true, attributeFilter: ['aria-expanded'] })
    return () => { done = true; cancelAnimationFrame(frame); seen.disconnect(); opened.disconnect(); desk.removeAttribute('data-tight') }
  }, [count, panel, pickerAt])
  // The picked row scrolls into view inside the list.
  useLayoutEffect(() => {
    if (!panel) return undefined
    // With large text the panel sits below the colours: bring it on screen.
    const dock = document.documentElement.hasAttribute('data-large-text') && box.current.closest('.pal-desk').querySelector('.pal-panel')
    if (dock) {
      // After the menu that opened it has gone, and put the page back where it was.
      const later = setTimeout(() => {
        dock.scrollIntoView({ block: 'end', behavior: 'instant' })
        // The page keeps room at its end for the bars, so a panel that only just fits can lose its heading.
        if (dock.getBoundingClientRect().top < 0) dock.scrollIntoView({ block: 'start', behavior: 'instant' })
      }, 250)
      return () => clearTimeout(later)
    }
    if (pickerAt == null) box.current.querySelector('.pal-col.sel')?.scrollIntoView({ block: 'nearest' })
    return undefined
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
