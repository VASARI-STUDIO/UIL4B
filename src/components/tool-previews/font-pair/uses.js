export const uses = [
  ['street', 'Website hero', 1440, 810],
  ['article', 'Article', 960, 1200],
  ['product', 'App screen', 390, 844],
  ['specimen', 'Letterforms', 960, 720],
].map(([id, label, width, height]) => ({
  id, label, scene: id, viewport: { width, height }, exportId: 'pair-css',
  caption: 'Sample pairing. Copy exports the font import, families and weights, not this layout. Missing glyphs use your device fallback.',
}))
