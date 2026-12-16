// What the Palette Builder loads to open its preview. The page calls this on a hover or focus of
// the Preview button and again when the dialog is rendered; the second call costs nothing.
export function loadPreviewDialog() {
  return import('./PalettePreviewDialog')
}
