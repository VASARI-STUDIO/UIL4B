import { previewColours, ratioText } from '../../../utils/tintPreview.js'
import './preview.css'

export default function TintScene({ use, model }) {
  const { ramp, count } = model
  const { hex, steps } = previewColours(ramp, count)
  const dark = use.id === 'dark'
  const style = { color: dark ? hex.darkInk : hex.text, background: dark ? hex.dark : hex.page,
    '--tap-tint-head': dark ? hex.darkInk : hex.head, '--tap-tint-line': hex.line,
    '--tap-tint-button': hex.button, '--tap-tint-hover': hex.hover, '--tap-tint-button-ink': hex.buttonInk,
    '--tap-tint-sub': dark ? hex.darkSub : hex.text }
  return <div role="group" aria-label={`${use.label} in the current ${count}-step ramp`} className={`tap-tint tap-tint-${use.id}`} style={style}>
    <header><strong>Studio clay</strong><span>Classes / Making / Contact</span></header>
    <div className="tap-tint-body">{use.id === 'class' ? <><div><h3>Wheel throwing for beginners</h3><p>Explore centring, pulling up walls and trimming a foot ring.</p><span className="tap-tint-button">Explore the class</span></div><section><h4>Begin with the basics</h4><p>Learn how to prepare clay and find a comfortable position at the wheel.</p><h4>Shape and refine</h4><p>Practise making a cylinder, then explore the rim and base.</p><h4>Keep learning</h4><p>Read the class notes and bring your questions to the studio.</p></section></> : use.id === 'app' ? <><h3>Studio settings</h3><p>Keep your class notes together.</p><div className="tap-tint-state"><span>Normal</span><span className="tap-tint-button">Save changes</span></div><div className="tap-tint-state"><span>Hover</span><span className="tap-tint-button tap-tint-hover">Save changes</span></div><div className="tap-tint-state"><span>Focus</span><span className="tap-tint-button tap-tint-focus">Save changes</span></div><p className="tap-tint-line">Read class notes</p></> : <><h3>Make something with clay</h3><p className="tap-tint-sub">Ask about the class, the materials or where to begin.</p><span className="tap-tint-contact">Contact the studio</span><p className="tap-tint-sub">Include your question and how you would like us to reply.</p></>}</div>
    <dl className="tap-tint-proof">
      <div><dt>{dark ? 'Dark surface' : 'Page'}</dt><dd>Step {dark ? steps.dark : steps.page}: {dark ? hex.dark : hex.page}</dd></div>
      <div><dt>{dark ? 'Primary text' : 'Heading'}</dt><dd>Step {dark ? steps.darkInk : steps.head}: {ratioText(dark ? hex.darkInk : hex.head, dark ? hex.dark : hex.page)}</dd></div>
      <div><dt>{dark ? 'Secondary text' : 'Body text'}</dt><dd>Step {dark ? steps.darkSub : steps.text}: {ratioText(dark ? hex.darkSub : hex.text, dark ? hex.dark : hex.page)}</dd></div>
      {!dark && <><div><dt>Button / hover</dt><dd>{steps.button} / {steps.hover}: {ratioText(hex.buttonInk, hex.button)} / {ratioText(hex.buttonInk, hex.hover)}</dd></div><div><dt>Line / focus</dt><dd>Step {steps.line}: {ratioText(hex.line, hex.page)} / step {steps.head}: {ratioText(hex.head, hex.page)}</dd></div></>}
    </dl>
  </div>
}
