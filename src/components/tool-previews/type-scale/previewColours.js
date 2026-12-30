// Which colours a Type Scale preview may be painted in.

// Kettlebird's own colours: main, second, accent, light, deep.
export const SAMPLE_COLOURS = ['#FF5A36', '#FFB59E', '#F6C945', '#FFF6F0', '#6B1E3A']
const HEX = /^#[0-9a-f]{6}$/i

/** The colours a scene may be painted in. `own` comes back only for a Pro member who has a palette. */
export function previewColours({ palette, isPro, choice }) {
  const own = (palette || []).filter((c) => HEX.test(c))
  const has = own.length >= 2
  const showOwn = Boolean(isPro) && has && choice !== 'sample'
  return { own, has, showOwn, colours: showOwn ? own : SAMPLE_COLOURS }
}
