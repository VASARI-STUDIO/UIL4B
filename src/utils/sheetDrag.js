// Drag a phone bottom sheet down by its grip to close it. One listener for every
// `.tl-sheet` that draws a grip; closing presses the sheet's own Close button,
// so focus, history and scroll lock behave exactly as they do on a tap. Only the
// grip and the heading start a drag, so scrolling the sheet's list never does.
const CLOSE_PX = 80
const FLICK_PX = 32
const FLICK_SPEED = 0.5 // px per ms

const still = () => {
  const flag = document.documentElement.dataset.reducedMotion
  if (flag) return flag === 'true'
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function start(e) {
  if (!e.isPrimary || e.button > 0 || !(e.target instanceof Element)) return
  if (e.target.closest('button, a, input, select, textarea')) return
  const handle = e.target.closest('.tl-sheet-grab, .tl-sheet-head')
  const sheet = handle?.closest('.tl-sheet')
  if (!sheet || sheet.scrollTop > 0 || !sheet.querySelector('.tl-sheet-grab')) return

  const { pointerId, clientY: from, timeStamp: at } = e
  let dy = 0
  const move = (ev) => {
    if (ev.pointerId !== pointerId) return
    dy = Math.max(0, ev.clientY - from)
    sheet.style.transition = 'none'
    sheet.style.transform = `translateY(${dy}px)`
  }
  const end = (ev) => {
    if (ev.pointerId !== pointerId) return
    document.removeEventListener('pointermove', move)
    document.removeEventListener('pointerup', end)
    document.removeEventListener('pointercancel', end)
    const speed = dy / Math.max(1, ev.timeStamp - at)
    const close = ev.type === 'pointerup' && (dy > CLOSE_PX || (dy > FLICK_PX && speed > FLICK_SPEED))
    if (close) {
      sheet.querySelector('.tl-sheet-x')?.click()
      // A sheet that stays mounted, or that would not close, must not be left part way down.
      setTimeout(() => { sheet.style.transition = ''; sheet.style.transform = '' }, 400)
      return
    }
    sheet.style.transition = still() ? '' : 'transform var(--dur-2, 180ms) var(--ease-out, ease-out)'
    sheet.style.transform = ''
  }
  document.addEventListener('pointermove', move)
  document.addEventListener('pointerup', end)
  document.addEventListener('pointercancel', end)
}

// Once a sheet has scrolled, a swipe on its heading belongs to the browser again
// (tool-layout.css reads the attribute).
function scrolled(e) {
  if (e.target instanceof Element && e.target.classList.contains('tl-sheet')) e.target.toggleAttribute('data-scrolled', e.target.scrollTop > 0)
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', start)
  document.addEventListener('scroll', scrolled, { capture: true, passive: true })
}
