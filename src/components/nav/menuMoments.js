export const HOVER_FINE = '(hover: hover) and (pointer: fine)'
export const INTENT_MS = 80

export const MOMENT_OF = {
  palette: 'palette', semantic: 'semantic', tint: 'tint', gradient: 'gradient', contrast: 'contrast',
  'font-gallery': 'font-gallery', 'font-pair': 'font-pair', 'type-scale': 'type-scale',
  icons: 'icons', 'icon-library': 'icons', emoji: 'emoji', 'file-converter': 'file-converter',
  ratio: 'ratio', '3d-converter': 'model', 'alt-text': 'alt-text',
  'palette-library': 'palette-library', 'gradient-gallery': 'gradient-gallery',
  'button-library': 'button-library', inspiration: 'inspiration', help: 'help', principles: 'guide',
  'learn-colour-contrast': 'guide', 'learn-type-scales': 'guide', 'learn-typeface-metrics': 'guide',
  'learn-font-loading': 'guide', 'learn-colour-spaces': 'guide', 'learn-theme-systems': 'guide',
  'learn-brand-colour': 'guide', 'learn-improving-value-proposition': 'guide',
}

export function finePointer() {
  return typeof window !== 'undefined' && !!window.matchMedia?.(HOVER_FINE).matches
}

export function reducedMotion() {
  if (typeof document === 'undefined') return false
  const setting = document.documentElement.dataset.reducedMotion
  if (setting === 'true') return true
  if (setting === 'false') return false
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

let warming
export function warmFaces() {
  if (!warming && typeof document !== 'undefined' && document.fonts?.load && !navigator.connection?.saveData) {
    warming = Promise.all([
      '700 19px "Big Shoulders Display"', '600 17px "Instrument Sans"', '600 17px Literata',
    ].map((face) => document.fonts.load(face).catch(() => [])))
  }
  return warming || Promise.resolve()
}
