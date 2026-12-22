// A family name for a narrow phone label: it wraps between words and never inside one. A single
// word wider than the label ends in an ellipsis.
export default function FamilyWords({ name }) {
  return String(name || '').split(/\s+/).filter(Boolean).flatMap((word, i) => [
    i ? ' ' : null,
    <span key={`${i}-${word}`} className="fam-word">{word}</span>,
  ])
}
