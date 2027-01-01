import { useState } from 'react'
import { kitRamp } from '../homeExportsData'
import { TOKEN_FORMATS, tokenText, typeSteps } from '../homeExportsKit'
import { Choices, useCopy } from './phoneParts'
import '../../../styles/pages/home-phone.css'

// EXPORTS ON A PHONE: the kit's blue ramp from edge to edge, and one button that copies the whole
// ramp and the type scale in the format picked. The rows show the names that format uses.

const RAMP = kitRamp()
const DRAWN = ['50', '200', '400', '500', '700', '900']
const PAIRS = [...RAMP.map((s) => [`blue-${s.step}`, s.hex]), ...typeSteps().map((s) => [`text-${s.name}`, s.rem])]

// Each row is written the way the picked format names it.
const KEY = [(k) => `--uil4b-${k}`, (k) => `'${k}'`, (k) => `"${k}"`]

export default function PhoneExports() {
  const [format, setFormat] = useState(0)
  const [copied, copy] = useCopy()
  const names = TOKEN_FORMATS.map(([name]) => name)
  const label = copied === 'failed' ? 'Couldn’t copy. Try again' : copied ? 'Copied' : `Copy ${names[format]}`
  return (
    <section id="exports" className="pho pho-exports" aria-labelledby="exports-h">
      <h2 id="exports-h" className="pho-h" tabIndex={-1}>Copy it straight into your code.</h2>
      <p className="pho-sub">Colours as CSS, Tailwind or JSON. Type as CSS or Tailwind. Icons as SVG.</p>
      <ul className="pho-ramp" role="list" aria-label="L4B Blue, light to dark">
        {RAMP.filter((s) => DRAWN.includes(s.step)).map((s) => (
          <li key={s.step} data-main={s.primary || undefined} style={{ background: s.hex, color: s.ink }}><span>{KEY[format](`blue-${s.step}`)}</span><span>{s.hex.toUpperCase()}</span></li>
        ))}
      </ul>
      <Choices label="Format" items={names} value={format} onPick={setFormat} />
      <button type="button" className="pho-btn ui-pill-out" onClick={() => copy(tokenText(PAIRS, format))}><span aria-live="polite">{label}</span></button>
    </section>
  )
}
