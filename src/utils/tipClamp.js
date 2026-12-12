// Keeps the visible tooltip on icon-only tool controls inside the screen.
//
// The tooltip is a ::after drawn from the control's `data-tip`, so CSS alone
// cannot see how wide it is or where the viewport ends. When a control is
// hovered or focused this measures the text, works out where the tooltip will
// land, and sets two custom properties the stylesheets add to its transform:
// `--tip-dx` slides it back inside the side edges, `--tip-dy` lifts it clear of
// the docked bar at the foot of the screen (a control below the tooltip's room
// gets it above the control instead).

const EDGE = 8
const TIP_H = 27
const GAP = 6
const SELECTOR = '.tl-btn[data-tip], .grd-iconbtn[data-tip]'
const DOCKS = '.tl-dock, .tsc-dock, .fpr-dock'

let probe = null
function textWidth(text) {
  if (!probe) {
    probe = document.createElement('span')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font-size:13px;font-weight:500;line-height:1.2;padding:0 9px'
    document.body.appendChild(probe)
  }
  probe.style.fontFamily = getComputedStyle(document.body).fontFamily
  probe.textContent = text
  return probe.getBoundingClientRect().width
}

function floor() {
  let top = window.innerHeight
  for (const dock of document.querySelectorAll(DOCKS)) {
    const rect = dock.getBoundingClientRect()
    if (rect.height > 0 && rect.width > 0 && rect.top < top && rect.bottom > window.innerHeight - 4) top = rect.top
  }
  return top
}

export function clampTip(el) {
  const text = el.getAttribute('data-tip')
  if (!text) return
  const r = el.getBoundingClientRect()
  const w = textWidth(text)
  const beside = el.classList.contains('grd-iconbtn')
  let left = beside ? r.left - GAP - w : r.right - w
  let top = beside ? r.top + r.height / 2 - TIP_H / 2 : r.bottom + GAP
  let dx = 0
  let dy = 0
  if (left < EDGE) dx = EDGE - left
  else if (left + w > window.innerWidth - EDGE) dx = window.innerWidth - EDGE - (left + w)
  const limit = floor() - EDGE
  if (top + TIP_H > limit) {
    // Beside the control: slide up. Below it: sit above the control instead.
    dy = beside ? limit - (top + TIP_H) : -(r.height + GAP * 2 + TIP_H)
  }
  el.style.setProperty('--tip-dx', `${Math.round(dx)}px`)
  el.style.setProperty('--tip-dy', `${Math.round(dy)}px`)
}

export function installTipClamp() {
  const on = (event) => {
    const el = event.target instanceof Element ? event.target.closest(SELECTOR) : null
    if (el) clampTip(el)
  }
  document.addEventListener('pointerover', on, true)
  document.addEventListener('focusin', on, true)
  return () => {
    document.removeEventListener('pointerover', on, true)
    document.removeEventListener('focusin', on, true)
  }
}
