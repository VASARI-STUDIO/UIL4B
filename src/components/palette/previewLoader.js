// What the Palette Builder loads to open its preview. The page calls this on a hover or focus of
// the Preview button and again when the dialog is rendered; the second call costs nothing.
// The default scene's headline face is fetched at the same time, so the first paint is not a fallback.
const HEAD_FONT = '/fonts/barlow-condensed/BarlowCondensed-700.latin.woff2'
let fontHinted = false

function hintFont() {
  if (fontHinted || typeof document === 'undefined') return
  fontHinted = true
  const link = document.createElement('link')
  link.rel = 'preload'
  link.as = 'font'
  link.type = 'font/woff2'
  link.crossOrigin = 'anonymous'
  link.href = HEAD_FONT
  document.head.appendChild(link)
}

export function loadPreviewDialog() {
  hintFont()
  return import('./PalettePreviewDialog')
}
