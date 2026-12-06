export const uses = [
  ['heading', 'Page heading', 1440, 810],
  ['reading', 'Reading text', 960, 1200],
  ['labels', 'App labels', 390, 844],
  ['letters', 'Letterforms', 960, 720],
].map(([id, label, width, height]) => ({
  id, label, scene: id, viewport: { width, height }, exportId: 'font-css',
  caption: 'Sample selected face. Copy exports the font import, family and weight. Missing glyphs use your device fallback. No font file is downloaded.',
}))
