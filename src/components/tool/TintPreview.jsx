import { useLayoutEffect, useState } from 'react'
import { previewColours, ratioSpoken, ratioText } from '../../utils/tintPreview'

// The Tint Generator's Preview view: one small page (UI L4B's own Learn article
// on contrast) drawn in the selected scale, with a tag on each element naming the step
// it uses. Colours reach the CSS as inline custom properties; tint.css only
// reads them. Nothing in it is a control: the page is aria-hidden and the
// legend list says the same facts to a screen reader. The tags are neutral
// chrome, so the palette is spent on the page alone.
function Tag({ className, children, on }) {
  if (!on) return null
  return <span className={`tt-pv-tag ${className}`} aria-hidden="true">{children}</span>
}

// On a tablet the frame is far narrower than the 1046px page, and scaling it down left text at 5px.
// So from 768 to 1024 the page's logical width is the frame's own width. Null anywhere else.
// eslint-disable-next-line react-refresh/only-export-components
export function useTabletPageSize(ref, view) {
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const query = window.matchMedia('(min-width: 768px) and (max-width: 1024px)')
    const run = () => setWidth(query.matches ? el.clientWidth : 0)
    run()
    const observer = new ResizeObserver(run)
    observer.observe(el)
    query.addEventListener('change', run)
    return () => { observer.disconnect(); query.removeEventListener('change', run) }
  }, [ref, view])
  return width ? { width, height: 200 } : null
}

export default function TintPreview({ ramp, count, source, sourceCount, sourceHex, dark = false, showSteps = true }) {
  const { steps, hex } = previewColours(ramp, count, dark)
  const same = steps.head === steps.dark
  // The ends a 13-step ramp has over the 11-step one; no page role takes them.
  const unused = count === 13 ? ['25', '975'] : []
  const style = {
    '--tpv-page': hex.page,
    '--tpv-card': hex.card,
    '--tpv-line': hex.line,
    '--tpv-btn': hex.button,
    '--tpv-btn-ink': hex.buttonInk,
    '--tpv-hover': hex.hover,
    '--tpv-text': hex.text,
    '--tpv-head': hex.head,
    '--tpv-dark': hex.dark,
    '--tpv-dark-ink': hex.darkInk,
    '--tpv-dark-sub': hex.darkSub,
  }
  const scaleTag = sourceCount > 1 ? `Scale ${source} of ${sourceCount} · ` : ''
  return (
    <div
      className={dark ? 'tt-pv is-dark' : 'tt-pv'}
      role="group"
      aria-label={`Preview of the ${count}-step scale on a sample page`}
      aria-describedby="tt-pv-legend"
      style={style}
    >
      <div className="tt-pv-page" aria-hidden="true" tabIndex={-1}>
        <Tag on={showSteps} className="tt-pv-tag--page">
          {sourceCount > 1 && <span className="tt-pv-dot" style={{ '--tt-c': sourceHex }} />}
          {scaleTag}{steps.page} page
        </Tag>
        <div className="tt-pv-body">
          <div className="tt-pv-intro">
            <div className="tt-pv-h">
              Colour contrast and the WCAG thresholds
              <Tag on={showSteps} className="tt-pv-tag--trail">{steps.head} <b>{ratioText(hex.head, hex.page)}</b></Tag>
            </div>
            <p className="tt-pv-meta">
              Learn, colour
              <Tag on={showSteps} className="tt-pv-tag--trail">{steps.text} text <b>{ratioText(hex.text, hex.page)}</b></Tag>
            </p>
            <p className="tt-pv-p">The WCAG contrast thresholds (4.5:1, 3:1 and 7:1), the relative-luminance formula behind them, what counts as large text, and what a ratio cannot see.</p>
          </div>
          <div className="tt-pv-card">
            <Tag on={showSteps} className="tt-pv-tag--corner">{steps.card} {'·'} border {steps.line}</Tag>
            <p className="tt-pv-card-h">Check a pair</p>
            <p className="tt-pv-card-m">Paste two colours and see the ratio and the rule it meets.</p>
            <div className="tt-pv-actions">
              <span className="tt-pv-btn">
                Contrast Checker
                <Tag on={showSteps} className="tt-pv-tag--corner">{steps.button} {'·'} hover {steps.hover} <b>{ratioText(hex.buttonInk, hex.button)}</b></Tag>
              </span>
              <span className="tt-pv-link">Read the article</span>
            </div>
          </div>
          <div className="tt-pv-more">
            <p className="tt-pv-more-h">In this article</p>
            <div className="tt-pv-rows">
              <p className="tt-pv-row"><span>Thresholds</span></p>
              <p className="tt-pv-row"><span>Large text</span></p>
              <p className="tt-pv-row"><span>The formula</span></p>
              <p className="tt-pv-row"><span>A field’s edge</span></p>
            </div>
          </div>
        </div>
        <div className="tt-pv-foot">
          <Tag on={showSteps} className="tt-pv-tag--corner">{steps.dark} dark{same ? ', also headings' : ''}</Tag>
          <div>
            <p className="tt-pv-foot-h">UI L4B</p>
            <p className="tt-pv-foot-m">Tools, Discover, Learn</p>
          </div>
        </div>
      </div>
      <ul id="tt-pv-legend" className="sr-only">
        <li>Page background: step {steps.page}, {hex.page}.</li>
        <li>Card: step {steps.card}, {hex.card}, with a step {steps.line} border, {hex.line}.</li>
        <li>Headings: step {steps.head}, {hex.head}, {ratioSpoken(hex.head, hex.page)} on the page.</li>
        <li>Body text and links: step {steps.text}, {hex.text}, {ratioSpoken(hex.text, hex.page)} on the page.</li>
        <li>Button: step {steps.button}, {hex.button}, going to step {steps.hover}, {hex.hover}, on hover; its text is {hex.buttonInk === '#000000' ? 'black' : 'white'}, {ratioSpoken(hex.buttonInk, hex.button)}.</li>
        <li>Footer: step {steps.dark}, {hex.dark}{same ? ', the same step as the headings' : ''}, with step {steps.darkInk} and step {steps.darkSub} text.</li>
        {unused.length > 0 && <li>Steps {unused.join(' and ')} are not used on this page.</li>}
      </ul>
    </div>
  )
}
