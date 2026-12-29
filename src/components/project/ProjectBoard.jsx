// The four parts of a project as one board: its colours, its fonts, its status colours and its type
// scale, each drawn from the saved design. A set part opens its tool from anywhere on the tile and
// copies as CSS from its own button; a part that is not set shows the button that sets it.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SEMANTIC_ROLES, semanticShades } from '../../data/semanticPresets'
import { activeColour, keptRamps } from '../../utils/projectTints'
import { loadFont } from '../../utils/googleFonts'
import { scaleSteps } from '../userhome/workspace'
import { on, safeFamily, toHex } from '../workspace/coverArt'
import { guess, measure, wholeWords } from '../workspace/measure'

const ROLE = { success: 'Success', warning: 'Warning', error: 'Error', info: 'Info' }
const PARTS = [
  { id: 'palette', label: 'Palette', openIn: 'Palette Builder' },
  { id: 'fonts', label: 'Font pair', openIn: 'Font Pair' },
  { id: 'type-scale', label: 'Type scale', openIn: 'Type Scale' },
  { id: 'semantic', label: 'Semantic colours', openIn: 'Semantic Colour' },
]

const readable = (c) => { const h = toHex(c); return h ? on(h) : undefined }
const stack = (family) => (family ? `'${family}', Switzer, sans-serif` : undefined)

/** The widest word in ems, a guess first and then measured in the font itself. */
function useWidest(text, family, weight) {
  const face = `${weight} 100px ${family ? `'${family}',` : ''}Switzer,sans-serif`
  const [measured, setMeasured] = useState(null)
  useEffect(() => {
    let live = true
    const arrive = async () => {
      try { if (family) await loadFont(family, [weight]); await document.fonts.load(face, text) } catch { /* measured as it stands */ }
      if (live) setMeasured({ face, text, width: measure(wholeWords(text), face) })
    }
    arrive()
    return () => { live = false }
  }, [face, family, text, weight])
  return measured?.face === face && measured.text === text ? measured.width : guess(wholeWords(text))
}

function Arrow() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
}

// One ramp of tints, with a dot on the step that is the colour it was made from.
function Tints({ from, scale }) {
  const at = scale.findIndex((c) => c.toLowerCase() === from.toLowerCase())
  return (
    <div className="pjv-tn" role="img" title={`Tints of ${from.toUpperCase()}`} aria-label={`${scale.length} tint steps of ${from.toUpperCase()}`}>
      {scale.map((c, i) => <span key={`${c}-${i}`} style={{ background: c, color: readable(c) }}>{i === at && <i />}</span>)}
    </div>
  )
}

function Palette({ slot, tints, design }) {
  const colours = slot.ramp
  const from = activeColour(design)
  // The project's own ramp first, then any kept for another colour.
  const ramps = [
    ...(tints.length > 0 && from ? [{ from, scale: tints }] : []),
    ...keptRamps(design).filter((r) => !from || r.from.toLowerCase() !== from.toLowerCase()),
  ]
  const many = colours.length > 5 ? ' is-many' : ''
  return (
    <>
      <div className={`pjv-pal pal-${Math.min(colours.length, 6)}${many}`} role="img" aria-label={`Palette: ${colours.join(', ')}`}>
        {colours.map((c, i) => <span key={`${c}-${i}`} className="pjv-stop" style={{ background: c, color: readable(c) }}>{c.toUpperCase()}</span>)}
      </div>
      {ramps.map((r) => <Tints key={r.from} from={r.from} scale={r.scale} />)}
    </>
  )
}

function FontPair({ digest, fonts }) {
  const heading = safeFamily(digest.heading) || digest.heading
  const body = safeFamily(digest.body) || digest.body
  const weight = Number(fonts?.heading?.weight) || 800
  const bodyWeight = Number(fonts?.body?.weight) || 400
  const wide = useWidest(heading, heading, weight)
  return (
    <>
      <div className="pj-fit">
        <b style={{ '--w': wide.toFixed(2), '--lines': wholeWords(heading).length, fontFamily: stack(heading), fontWeight: weight }}>{heading}</b>
      </div>
      <p className="pj-body" style={{ fontFamily: stack(body), fontWeight: bodyWeight }}>
        <span className="pj-long">{heading === body ? `${heading} ${weight} for headings, ${bodyWeight} for everything else.` : `${heading} ${weight} for headings, ${body} ${bodyWeight} for everything else.`}</span>
        <span className="pj-short">{`with ${body} ${bodyWeight}`}</span>
      </p>
    </>
  )
}

function Steps({ word, family, weight, base, ratio, sample }) {
  const wide = useWidest(word, family, weight)
  const steps = scaleSteps(base, ratio)
  const least = steps.at(-1)
  // Every step above the smallest, added up: what has to shrink when the largest does not fit. A phone shows the last four.
  const over = (list) => Math.max(1, list.reduce((n, px) => n + px - least, 0))
  const size = { '--w': wide.toFixed(2), '--least': Math.min(least, 18), '--top': Math.max(1, steps[0] - least), '--sum': over(steps), '--top-s': Math.max(1, steps[2] - least), '--sum-s': over(steps.slice(2)) }
  return (
    <div className={`pj-steps${sample ? ' is-sample' : ''}`} style={size} {...(sample ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `Type sizes: ${steps.join(', ')} pixels` })}>
      {steps.map((px, i) => (
        <div key={i} style={{ '--px': px, '--over': px - least }}>
          <small>{px}</small>
          <span style={{ fontFamily: stack(family), fontWeight: weight }}>{word}</span>
        </div>
      ))}
    </div>
  )
}

function Semantic({ states }) {
  const shades = semanticShades(states)
  const roles = SEMANTIC_ROLES.map((role) => ({ role, label: ROLE[role] || role, c: shades[role][5] }))
  return (
    <div className="pjv-sem" role="img" aria-label={`Semantic colours: ${roles.map((r) => `${r.label} ${r.c}`).join(', ')}`}>
      {roles.map((r) => <span key={r.role} className="pjv-stop" style={{ background: r.c, color: readable(r.c) }}><b>{r.label}</b>{r.c.toUpperCase()}</span>)}
    </div>
  )
}

/**
 * `plan` is coverPlan(coverView(project)); `slots` projectSlots4 by id. `onOpen` loads the project, so
 * the tool a link goes to is working on it. `copied` is the part whose CSS was just copied.
 */
export default function ProjectBoard({ project, slots, digest, plan, copied, onCopy, onOpen }) {
  const design = project.design || {}
  const heading = slots.fonts.done ? safeFamily(digest.heading) : null
  const weight = heading ? Number(design.fonts?.heading?.weight) || 800 : 600
  // The project's own first word, when it is short enough to be set large.
  const first = plan.name.split(/\s+/)[0]
  const word = [...first].length <= 8 ? first : 'Aa'

  const inside = {
    palette: () => <Palette slot={slots.palette} tints={slots.tints?.ramp || []} design={design} />,
    fonts: () => <FontPair digest={digest} fonts={design.fonts} />,
    'type-scale': () => (
      <>
        <Steps word={word} family={heading} weight={weight} base={digest.scaleBase} ratio={digest.scaleRatio} />
        <p className="pjv-note"><span className="pj-long">{slots['type-scale'].detail}</span><span className="pj-short">{`${digest.scaleRatio.toFixed(3)} ratio`}</span></p>
      </>
    ),
    semantic: () => <Semantic states={design.states} />,
  }

  return (
    <div className="pj-board">
      {PARTS.map((b) => {
        const slot = slots[b.id]
        const paint = b.id === 'fonts' && slot.done && plan.field ? { background: plan.field, color: plan.ink } : undefined
        return (
          <section key={b.id} className={`pjv-band pj-${b.id}${slot.done ? '' : ' pjv-empty'}${paint ? ' is-painted' : ''}`} id={`pjv-${b.id}`} aria-labelledby={`pjv-${b.id}-h`} style={paint}>
            <div className="pjv-bh">
              <h2 id={`pjv-${b.id}-h`}>{b.label}</h2>
              {!slot.done && <span className="pjv-bm">Not set</span>}
              {slot.done && (
                <button type="button" className={`pjv-tb pjv-copy${copied === b.id ? ' on' : ''}`} onClick={() => onCopy(b.id)} aria-label={`Copy ${b.label.toLowerCase()} as CSS`}>
                  <span aria-hidden="true">Copy</span><span className="pjv-copied" aria-hidden="true">Copied</span>
                </button>
              )}
              <Link className="pjv-open" to={slot.tool} onClick={onOpen} aria-label={`Open in ${b.openIn}`} title={`Open in ${b.openIn}`}><Arrow /></Link>
            </div>
            {slot.done ? inside[b.id]() : (
              <div className="pj-unset">
                {/* What the part will look like: common sizes, too faint to pass for the project's own. */}
                {b.id === 'type-scale' && <Steps sample word={word} family={heading} weight={weight} base={16} ratio={1.25} />}
                <p>{slot.emptyNote}</p>
                <Link className="ws-btn pnav-ring" to={slot.tool} onClick={onOpen}>{slot.emptyCta}</Link>
              </div>
            )}
          </section>
        )
      })}
      <span className="ws-sr" role="status">{copied ? `Copied ${PARTS.find((b) => b.id === copied)?.label.toLowerCase()} as CSS` : ''}</span>
    </div>
  )
}
