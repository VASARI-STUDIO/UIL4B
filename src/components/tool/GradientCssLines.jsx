import { cssLineParts } from '../../utils/gradientCssLines'

// The CSS as shown: wrapped lines break between arguments and hang by two spaces.
// Display only. The text content is the copied code, character for character.
export default function CssLines({ code }) {
  const lines = code.split('\n')
  return lines.map((line, i) => (
    <span key={i} className="grd-code-ln">
      {cssLineParts(line).map((part, k) => (
        <span key={k}>{part.lead}<wbr /><span className={part.url ? 'grd-code-url' : undefined}>{part.text}</span></span>
      ))}
      {i < lines.length - 1 ? '\n' : ''}
    </span>
  ))
}
