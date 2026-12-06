export const uses = [
  ['website', 'Website page', 1440, 900],
  ['app', 'App screen', 390, 844],
  ['reading', 'Reading page', 960, 1200],
  ['proof', 'Scale proof', 960, 1200],
].map(([id, label, width, height]) => ({
  id, label, scene: id, viewport: { width, height }, exportId: 'scale-css',
  caption: 'Sample scale at the declared logical width. Type retains its computed size, including overflow. Copy exports scale CSS, not the page. Inspect at logical size to read it. Unavailable faces and missing glyphs use a device fallback.',
}))
