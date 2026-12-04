import { hctToneRamp } from '../../utils/hctToneRamp'

// The visual on the right of the HCT Pro prompt: the colour being edited, stepped
// through tone at its own hue and chroma, with its own step marked and the three
// values Pro lets you move. Drawn from the colour on the board, never a stock one.
export default function HctProofRamp({ hex }) {
  const ramp = hctToneRamp(hex)
  if (!ramp) return null
  const { hue, chroma, tone, steps } = ramp
  const values = [['Hue', `${Math.round(hue)}°`], ['Chroma', `${Math.round(chroma)}`], ['Tone', `${Math.round(tone)}`]]
  return (
    <div className="pg-hct" role="img" aria-label={`${hex.toUpperCase()} stepped through tone, from ${steps[0].tone} to ${steps[steps.length - 1].tone}. Pro edits its hue, chroma and tone.`}>
      <ul className="pg-hct-ramp" aria-hidden="true">
        {steps.map((s) => (
          <li key={s.tone} className={s.current ? 'is-current' : undefined} style={{ background: s.hex }} data-tone={s.tone} />
        ))}
      </ul>
      <p className="pg-hct-axis" aria-hidden="true"><span>Tone {steps[0].tone}</span><span>{steps[steps.length - 1].tone}</span></p>
      <ul className="pg-hct-vals" aria-hidden="true">
        {values.map(([k, v]) => <li key={k}><span>{k}</span><b>{v}</b></li>)}
      </ul>
      <p className="ui-pro-proof-cap" aria-hidden="true">Your colour, edited in HCT</p>
    </div>
  )
}
