import { Link } from 'react-router-dom'
import { TOOL_COUNT, numberWord, route } from '../spectrum/spectrumFacts'
import { createTools } from '../../data/toolTree'
import { toolGroups } from '../../data/toolGroups'
import { PreviewFrame, ToolRow } from '../tools-map/toolIndexParts'
import { useIntent, useMediaOn } from '../tools-map/toolIndexHooks'
import '../../styles/pages/spectrum-tools.css'
import '../../styles/pages/home-tool-index.css'

// THE REST OF THE TOOLS. The Create menu's own groups (src/data/toolGroups.js), laid open: every listed,
// live, non-beta tool that the showcase above does not demo, derived, never typed. With a fine pointer at
// 1024 and up, one fixed preview frame shows the drawn plate of the row that is hovered or focused; on
// touch and below 1024 each row carries its own thumb. The row and the frame are shared with /tools
// (components/tools-map/toolIndexParts.jsx).

const PREVIEW = '(min-width: 1024px) and (hover: hover) and (pointer: fine)'
const BETA = createTools().filter((t) => t.beta && !t.soon)

// What each tool is for, in a few words, for the phone's small tiles.
const BRIEF = {
  gradient: 'Blends as CSS',
  contrast: 'Test two colours',
  tint: 'Shades from one colour',
  semantic: 'Status colours',
  'font-pair': 'Fonts that match',
  'type-scale': 'A set of text sizes',
  emoji: 'Find and copy',
  ratio: 'Work out sizes',
  'alt-text': 'Describe images',
}

export default function HomeToolIndex({ exclude = [] }) {
  const groups = toolGroups({ exclude })
  const all = groups.flatMap((g) => g.tools)
  const preview = useMediaOn(PREVIEW)
  const [shown, intent] = useIntent(all[0]?.id)
  if (!all.length) return null
  const focused = all.find((t) => t.id === shown) || all[0]
  return (
    <section className="spt hti" id="try-index" aria-labelledby="hti-h" data-preview={preview ? 'true' : 'false'}>
      <h3 className="hti-h" id="hti-h">{`${numberWord(all.length, { capital: true })} more, for the rest of the job.`}</h3>
      <p className="hti-sub">Check contrast, set a type scale, find an emoji or write alt text. Most open without an account, and Alt Text asks you to sign in.</p>
      <div className="hti-body">
        <div className="hti-groups">
          {groups.map((g) => (
            <div key={g.label} className="hti-group" data-hue={g.tools[0].hue}>
              <h4 className="hti-gl"><i className="hti-dot" aria-hidden="true" />{g.label}</h4>
              <ul className="hti-rows">
                {g.tools.map((t) => (
                  <li key={t.id}><ToolRow tool={t} cx="hti" thumb={!preview} brief={BRIEF[t.id]} onIntent={intent} /></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {preview && <PreviewFrame tools={all} focused={focused} cx="hti" />}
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
