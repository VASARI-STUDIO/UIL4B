// What the Palette Builder loads to open its preview. The page calls this on a hover or focus of
// the Preview button and again when the dialog is rendered; the second call costs nothing.
// The default scene's headline face is fetched at the same time, so the first paint is not a fallback.
const HEAD_FONT = '/fonts/barlow-condensed/BarlowCondensed-700.latin.woff2'
// Its cans too: they are painted from these four pictures (RealCan.jsx), and the plate is bare until they arrive.
const CAN_PICTURES = ['wing', 'wing-map', 'steam', 'steam-map', 'sunrise', 'sunrise-map']
let fontHinted = false
let cansHinted = false

function hintCans() {
  if (cansHinted || typeof Image === 'undefined') return
  cansHinted = true
  for (const file of CAN_PICTURES) new Image().src = `/previews/kettlebird/${file}.webp`
}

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
  hintCans()
  return import('./PalettePreviewDialog')
}
