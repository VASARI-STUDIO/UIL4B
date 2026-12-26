// The step of a ramp nearest to the colour itself.
export function ownStep(ramp, hex) {
  const rgb = (h) => [1, 3, 5].map((at) => parseInt(h.slice(at, at + 2), 16))
  const target = rgb(hex)
  const far = (t) => rgb(t.hex).reduce((sum, v, k) => sum + (v - target[k]) ** 2, 0)
  return ramp.reduce((best, t, k) => (far(t) < far(ramp[best]) ? k : best), 0)
}
