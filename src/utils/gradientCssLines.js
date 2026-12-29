// A gradient nested in the line (a mesh layer) breaks inside too, and so does " at ".
function pieces(text, lead) {
  // A picture's address stays in one piece, marked so it can be shown short.
  const end = text.startsWith('"data:') ? text.indexOf('")') + 2 : 0
  if (end > 1) return [{ lead, text: text.slice(0, end), url: true }, { lead: ' ', text: text.slice(end + 1) }]
  if (/^[a-z-]+gradient\(/.test(text)) {
    const [head, ...inner] = cssLineParts(text)
    return [{ lead, text: head.text }, ...inner]
  }
  const at = text.indexOf(' at ')
  return at > 0 ? [{ lead, text: text.slice(0, at) }, { lead: ' ', text: text.slice(at + 1) }] : [{ lead, text }]
}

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
    else if (rest[i] === ')') depth = Math.max(0, depth - 1) // the outer call closing
    else if (rest[i] === ' ' && rest[i - 1] === ',' && depth === 0) {
      args.push(rest.slice(from, i))
      from = i + 1
    }
  }
  args.push(rest.slice(from))
  const parts = args.flatMap((text, i) => pieces(text, i ? ' ' : ''))
  return head ? [{ lead: '', text: head }, ...parts] : parts
}
