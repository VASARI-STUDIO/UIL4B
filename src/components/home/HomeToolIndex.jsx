import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ToolArt from '../spectrum/ToolArt'
import { TOOL_COUNT, numberWord, route } from '../spectrum/spectrumFacts'
import { createTools } from '../../data/toolTree'
import { toolGroups } from '../../data/toolGroups'
import { CREATE_TOOL_SEARCH } from '../../data/toolIndex'
import '../../styles/pages/spectrum-tools.css'
import '../../styles/pages/home-tool-index.css'

// THE REST OF THE TOOLS. The Create menu's own groups (src/data/toolGroups.js), laid open: every listed,
// live, non-beta tool that the showcase above does not demo, derived, never typed. With a fine pointer at
// 1024 and up, one fixed preview frame shows the drawn plate of the row that is hovered or focused; on
// touch and below 1024 each row carries its own thumb. The plates are inline SVG (ToolArt), so no network.

const PREVIEW = '(min-width: 1024px) and (hover: hover) and (pointer: fine)'
const INTENT_MS = 80
const describe = (id) => CREATE_TOOL_SEARCH[id]?.description || ''
const BETA = createTools().filter((t) => t.beta && !t.soon)

function usePreview() {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(PREVIEW).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(PREVIEW)
    if (!mq) return undefined
    const sync = () => setOn(mq.matches)
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return on
}

export default function HomeToolIndex({ exclude = [] }) {
  const groups = toolGroups({ exclude })
  const all = groups.flatMap((g) => g.tools)
  const preview = usePreview()
  const [shown, setShown] = useState(all[0]?.id)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  if (!all.length) return null
  const intent = (id) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setShown(id), INTENT_MS)
  }
  const focused = all.find((t) => t.id === shown) || all[0]
  return (
    <section className="spt hti" id="try-index" aria-labelledby="hti-h" data-preview={preview ? 'true' : 'false'}>
      <h3 className="hti-h" id="hti-h">{`${numberWord(all.length, { capital: true })} more, for the rest of the job.`}</h3>
      <p className="hti-sub">Check contrast, set a type scale, find an emoji or write alt text. Each one opens without an account.</p>
      <div className="hti-body">
        <div className="hti-groups">
          {groups.map((g) => (
            <div key={g.label} className="hti-group" data-hue={g.tools[0].hue}>
              <h4 className="hti-gl"><i className="hti-dot" aria-hidden="true" />{g.label}</h4>
              <ul className="hti-rows">
                {g.tools.map((t) => (
                  <li key={t.id}>
                    <Link
                      className="hti-row"
                      to={route(t.id)}
                      aria-describedby={`hti-d-${t.id}`}
                      onPointerEnter={() => intent(t.id)}
                      onFocus={() => intent(t.id)}
                    >
                      {!preview && <span className="hti-thumb"><ToolArt id={t.id} size="thumb" /></span>}
                      <span className="hti-text">
                        <b className="hti-name">{t.label}</b>
                        <span className="hti-desc" id={`hti-d-${t.id}`}>{describe(t.id)}</span>
                      </span>
                      <svg className="hti-go" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M7 17L17 7M8 7h9v9" /></svg>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {preview && (
          <div className="hti-pv" aria-hidden="true">
            <div className="hti-frame">
              {all.map((t) => (
                <div key={t.id} className="hti-plate" data-on={t.id === focused.id ? 'true' : 'false'}><ToolArt id={t.id} size="card" /></div>
              ))}
            </div>
            <p className="hti-cap"><b>{focused.label}</b><span className="hti-route">{focused.route}</span></p>
          </div>
        )}
      </div>
      <div className="hti-foot">
        <Link className="hti-all" to="/tools">{`See all ${TOOL_COUNT} tools`}</Link>
        {BETA.length > 0 && (
          <p className="hti-beta">
            {BETA.map((t, i) => <span key={t.id}>{i > 0 ? ' and ' : ''}<Link to={route(t.id)}>{t.label}</Link></span>)}
            {BETA.length > 1 ? ' are in beta.' : ' is in beta.'}
          </p>
        )}
      </div>
    </section>
  )
}
