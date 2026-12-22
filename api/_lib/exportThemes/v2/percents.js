// Shares as whole percentages that add up to 100 (largest remainder), for the kit pages that print them.
export function wholePercents(shares) {
  const v = shares.map((s) => (Number(s) > 0 ? Number(s) : 0))
  const total = v.reduce((a, b) => a + b, 0)
  if (!total) return v
  const exact = v.map((s) => (s * 100) / total), out = exact.map((x) => Math.floor(x + 1e-9))
  const short = 100 - out.reduce((a, b) => a + b, 0)
  exact.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, short).forEach(([, i]) => { out[i] += 1 })
  return out
}
