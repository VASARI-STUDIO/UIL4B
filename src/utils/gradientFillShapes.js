import { PNG_MAX_PX } from './iconDownload.js'

// The shapes a fill can be downloaded in. `layout` is the size the art is laid out
// at before it is scaled up, so the file is the same from any window or phone.
export const FILL_SHAPES = [
  { value: 'wide', label: 'Wide', title: '16:9', layout: [960, 540] },
  { value: 'square', label: 'Square', title: '1:1', layout: [720, 720] },
  { value: 'tall', label: 'Tall', title: '9:16', layout: [540, 960] },
]

/** The file's pixels for a shape: the long side is always PNG_MAX_PX. */
export function fillPngSize(shape) {
  const { layout } = FILL_SHAPES.find((s) => s.value === shape) || FILL_SHAPES[0]
  const scale = PNG_MAX_PX / Math.max(...layout)
  return { width: Math.round(layout[0] * scale), height: Math.round(layout[1] * scale), layout }
}
