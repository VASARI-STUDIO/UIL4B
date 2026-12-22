// Swapping width and height on the aspect calculator. The calculator holds a
// ratio and the one dimension it was given, so a swap turns the ratio over and
// hands that dimension to the other side: the known width becomes the known
// height. Nothing is re-derived from a rounded pixel count, so the output is the
// exact transpose and a second swap restores the input as typed.
export function swapSize({ rw, rh, side, known }) {
  // Width x height holds the full size in the ratio inputs, with `known`
  // following the width.
  if (side === 'both') return { rw: rh, rh: rw, side, known: rh }
  return { rw: rh, rh: rw, side: side === 'width' ? 'height' : 'width', known }
}
