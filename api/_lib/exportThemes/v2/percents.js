// Shares (fractions of 1) as whole percentages that add up to 100, for the kit pages that print them. Each is rounded and the largest takes
// what is left, so equal colours print equal numbers and a page that sizes its rows by share keeps its layout.
export function wholePercents(shares) {
  const out = shares.map((s) => Math.round(Math.max(0, Number(s) || 0) * 100))
  const total = out.reduce((a, b) => a + b, 0)
  if (total) out[out.indexOf(Math.max(...out))] += 100 - total
  return out
}
