export const uses = [
  ['toolbar', 'Toolbar action', 960, 240, 'svg-copy'],
  ['navigation', 'App navigation', 390, 844, 'jsx-copy'],
  ['feature', 'Feature panel', 960, 600, 'svg-download'],
  ['pixels', 'Pixel proof', 720, 720, 'png-download'],
].map(([id, label, width, height, exportId]) => ({
  id, label, scene: id, viewport: { width, height }, exportId,
  caption: 'Sample icon placement. Exports contain the edited icon only. Toolbar and navigation slots are 24px; file size follows the existing export controls. Animated sets use their edited still here.',
}))
