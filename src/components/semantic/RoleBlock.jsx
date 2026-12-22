import { useEffect, useRef, useState } from 'react'
import Menu from './Menu'
import SemIcon from './SemIcon'
import StatusChips from './StatusChips'
import { HUE_CHIPS, SOURCES, STATE_META, ROLE_ARCS } from './config'
import { readTypedColour, stillTyping } from '../../utils/typedColour'

const HEX = /^#?[0-9a-f]{6}$/i

// One role: name, a colour well and hex field, one row of hue chips, a More menu
// (Source, Copy ramp, Reset role) and the three measured chips. On a phone it is an
// accordion row; `open` and `onToggle` drive that and are ignored otherwise.
export default function RoleBlock({ role, api, measured, compact, open, onToggle, onCopy }) {
  const meta = STATE_META[role]
  const baseHex = api.baseOf(role)
  const custom = api.isCustom(role)
  const [draft, setDraft] = useState(null)
  // What to say about the last colour given: `at` is the colour the role had when it was said, so the
  // words go as soon as the role moves on some other way (a chip, Reset, a set).
  const [said, setSaid] = useState(null)
  const before = useRef(null)
  const shown = said?.at === baseHex || (draft !== null && said) ? said : null
  const problem = shown?.problem || ''
  const chipsRef = useRef(null)

  // "Choose a hue" in the pairs table lands here.
  useEffect(() => {
    const go = (e) => {
      if (e.detail !== role) return
      if (compact && !open) onToggle()
      requestAnimationFrame(() => requestAnimationFrame(() => chipsRef.current?.querySelector('button')?.focus()))
    }
    window.addEventListener('stc:focus-role', go)
    return () => window.removeEventListener('stc:focus-role', go)
  })

  // Only the hue of a colour is used, so white, greys and black have nothing to give.
  const NO_HUE = 'White, greys and black have no hue to use.'
  const NOT_READ = 'Try #2563EB, rgb() or a name.'
  // Gives the role a colour. `null` when it was taken, else what was wrong with it.
  const take = (hex) => {
    const after = api.applyHex(role, hex)
    if (!after) return NO_HUE
    setSaid({ at: after, from: hex.toUpperCase() })
    return null
  }
  const onHex = (raw) => {
    setDraft(raw)
    const text = raw.trim()
    if (HEX.test(text)) {
      const problemNow = take(text.replace(/^#?/, '#'))
      if (problemNow) setSaid({ at: baseHex, problem: problemNow })
    } else setSaid(stillTyping(raw) ? null : { at: baseHex, problem: NOT_READ })
  }
  // Short hex, rgb(), hsl(), oklch() and names are read once the person leaves the field. Anything that
  // cannot be used puts back the colour from before typing: a half-typed value can pass through a real one.
  const leave = () => {
    if (draft === null) return
    const text = draft.trim()
    setDraft(null)
    if (!text || (HEX.test(text) && !problem)) return
    const read = readTypedColour(text)
    const wrong = read.hex ? take(read.hex) : read.reason === 'transparent' ? 'Use a solid colour.' : NOT_READ
    if (!wrong) return
    const kept = before.current
    if (kept) api.restoreRole(role, kept.role)
    setSaid({ at: kept?.hex || baseHex, problem: wrong })
  }
  const status = measured?.measurable ? (measured.failing ? `${measured.failing} to fix` : 'All pass') : 'Check the hex'
  const bad = !measured?.measurable || measured.failing > 0

  const head = (
    <>
      {compact && <span className="stc-well" style={{ background: baseHex }} aria-hidden="true" />}
      <span className="stc-rb-id">
        <span className="stc-rb-name"><SemIcon name={({ success: 'ok', warning: 'warn', error: 'err', info: 'info' })[role]} size={16} />{meta.label}</span>
        <span className="stc-rb-hex">{baseHex}</span>
      </span>
      <span className={bad ? 'stc-status is-fail' : 'stc-status is-pass'}>
        <SemIcon name={bad ? 'x' : 'check'} size={12} stroke={2.25} />{status}
      </span>
    </>
  )

  const controls = (
    <>
      <div className="stc-rb-row">
        <label className="stc-well stc-well--pick" style={{ background: baseHex }}>
          <input type="color" value={baseHex.toLowerCase()} aria-label={`Pick ${meta.label} colour`}
            onChange={(e) => { setDraft(null); const wrong = take(e.target.value); if (wrong) setSaid({ at: baseHex, problem: wrong }) }} />
        </label>
        <input
          className="stc-hex" type="text" spellCheck={false} enterKeyHint="done" autoComplete="off" autoCapitalize="off"
          aria-label={`${meta.label} hex`} aria-invalid={problem ? true : undefined} aria-describedby={problem ? `stc-hexmsg-${role}` : undefined}
          value={draft ?? baseHex} onChange={(e) => onHex(e.target.value)} 
          onFocus={() => { before.current = { hex: baseHex, role: api.roles[role] } }} onBlur={leave}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
        />
        <Menu
          label={`More for ${meta.label}`} align="end"
          groups={[
            { head: 'Source', items: [...SOURCES.map((s) => ({ label: s.name, pressed: api.sourceOn(role, s.sel), onSelect: () => api.pickSource(role, s.sel) })), { label: 'Custom', pressed: custom, onSelect: () => api.pickCustom(role) }] },
            { head: 'Role', items: [{ label: 'Copy ramp', onSelect: () => onCopy(api.rampCss(role)) }, { label: 'Reset role', onSelect: () => api.resetRole(role) }] },
          ]}
          trigger={(p) => <button type="button" className="stc-icon-btn" aria-label={`More options for ${meta.label}`} {...p}><SemIcon name="dots" size={20} /></button>}
        />
      </div>
      <p className="stc-hexmsg" id={`stc-hexmsg-${role}`} role="status">{problem ? `${problem} Still using ${baseHex}.` : ''}</p>
      <div className="stc-hues" role="group" aria-label={`${meta.label} hue`} ref={chipsRef} id={`stc-hues-${role}`}>
        {HUE_CHIPS[role].map((c) => (
          <button key={c.name} type="button" className="stc-hue" aria-pressed={api.chipOn(role, c)} onClick={() => { api.pickChip(role, c); setDraft(null); setSaid(null) }}>{c.name}</button>
        ))}
      </div>
      {custom && (
        <p className="stc-note" role="status">Custom: {shown?.from && shown.from !== baseHex ? `${shown.from} became ${baseHex}. Only its hue is used` : 'the hue of your colour'}, held inside the {meta.label} range ({Math.round(ROLE_ARCS[role].lo)} to {Math.round(ROLE_ARCS[role].hi)} degrees) so it still reads as {meta.label}.</p>
      )}
      {measured?.measurable
        ? <StatusChips pairs={measured.pairs} />
        : <p className="stc-note" role="status">Could not measure this ramp. Check the hex.</p>}
    </>
  )

  if (compact) {
    return (
      <div className="stc-rb is-compact" data-role={role}>
        <button type="button" className="stc-rb-toggle" aria-expanded={open} aria-controls={`stc-rb-body-${role}`} onClick={onToggle}>
          {head}<SemIcon name="caret" size={16} className="stc-rb-caret" />
        </button>
        {/* Always in the page, so aria-controls has a target; hidden, and empty, while shut. */}
        <div className="stc-rb-body" id={`stc-rb-body-${role}`} hidden={!open}>{open ? controls : null}</div>
      </div>
    )
  }
  return (
    <div className="stc-rb" data-role={role}>
      <div className="stc-rb-head">{head}</div>
      {controls}
    </div>
  )
}
