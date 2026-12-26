// Cuts one line of gradient CSS into the pieces that must not break: the opening
// "name: fn(", then each argument. `lead` is the space before a piece, so joining
// lead + text over all pieces gives the line back exactly.
export function cssLineParts(line) {
  const open = line.indexOf('(')
  const head = open < 0 ? '' : line.slice(0, open + 1)
  const rest = line.slice(head.length)
  // A comma inside brackets, as in rgb(0, 0, 0), is part of its argument.
  const args = []
  let depth = 0
  let from = 0
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '(') depth++
    else if (rest[i] === ')') depth--
    else if (rest[i] === ' ' && rest[i - 1] === ',' && depth === 0) {
      args.push(rest.slice(from, i))
      from = i + 1
    }
  }
  args.push(rest.slice(from))
  const parts = args.map((text, i) => ({ lead: i ? ' ' : '', text }))
  return head ? [{ lead: '', text: head }, ...parts] : parts
}
