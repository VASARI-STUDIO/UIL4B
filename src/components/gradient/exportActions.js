// What the panel footer and the export dialog do with a state: the text of each code
// format, a copy to the clipboard, and the SVG and PNG downloads. Nothing here knows
// about the page; a caller handles accounts, Pro and toasts.

import { USES } from '../../utils/gradientCapabilities.js'
import { gradientSlug, stateCss, stateCssVariable, stateSvg, tailwindV3, tailwindV4 } from '../../utils/gradientExport.js'
import { canvasToPngBlob, pngFileName, renderPng } from '../../utils/gradientPng.js'

export const COPY_LABELS = { css: 'Copy CSS', cssvar: 'Copy CSS variable', tw: 'Copy Tailwind' }

/** Tailwind needs a single gradient function and no grain layer (a data URI does not fit a class). */
export const hasTailwind = (state, use) => state.grain === 'off' && tailwindV3(state, { use }) !== null

/** The code for a format: 'css', 'cssvar' or 'tw'. `display` keeps the long grain URI out of a preview. */
export function codeText(kind, state, use, { display = false } = {}) {
  if (kind === 'cssvar') return stateCssVariable(state, { use })
  if (kind === 'tw') {
    const v3 = tailwindV3(state, { use })
    const v4 = tailwindV4(state, { use })
    return v4 ? `${v3}\n${v4}` : v3 || ''
  }
  return stateCss(state, { use, display })
}

/** Copy `text`; resolves true when it reached the clipboard. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // An insecure origin or a denied permission: fall back to a selected textarea.
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
    document.body.appendChild(ta)
    ta.select()
    let ok
    try { ok = document.execCommand('copy') } catch { ok = false }
    ta.remove()
    return ok
  }
}

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Download the state as an SVG at the use's own pixel size. False when the type has no SVG form. */
export function downloadSvg(state, use) {
  const [w, h] = USES[use].px
  const svg = stateSvg(state, w, h, { use })
  if (!svg) return false
  saveBlob(new Blob([svg], { type: 'image/svg+xml' }), `gradient-${gradientSlug(state.name)}.svg`)
  return true
}

/** Draw and download the state as a PNG of exactly w x h. */
export async function downloadPng(state, use, w, h) {
  const blob = await canvasToPngBlob(renderPng(state, w, h, { use }))
  saveBlob(blob, pngFileName(gradientSlug(state.name), w, h))
}
