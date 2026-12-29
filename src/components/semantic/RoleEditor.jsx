import { useEffect, useMemo, useRef, useState } from 'react'
import { FrameButton } from '../tool/ToolFrame'
import ToolIcon from '../tool/ToolIcon'
import useMediaQuery from '../../hooks/useMediaQuery'
import { readTypedColour, stillTyping } from '../../utils/typedColour'
import { hexToHsl, hslToHex, textColorForBg } from '../../utils/colors'
import { ROLE_ARCS, STATE_META, presetColourName, pickerPresets } from './config'
import ColourPicker from './ColourPicker'

const HEX = /^#?[0-9a-f]{6}$/i
const RANGES = { error: 'purple and orange-red', warning: 'orange-red and yellow-green', success: 'yellow-green and blue-green', info: 'blue-green and purple' }

// The plain name of a hue, up to each limit. The names match the ones offered under Choose a hue.
const HUES = [[10, 'Red'], [32, 'Orange'], [43, 'Amber'], [66, 'Yellow'], [95, 'Lime'], [152, 'Green'], [166, 'Emerald'], [184, 'Teal'], [194, 'Cyan'], [208, 'Sky'], [231, 'Blue'], [250, 'Indigo'], [295, 'Purple'], [338, 'Pink'], [354, 'Rose'], [360, 'Red']]

export default function RoleEditor({ role, api, menuOpen = false, onMore, onDone, result, summary }) {
  const meta = STATE_META[role]
  const baseHex = api.baseOf(role)
  const [draft, setDraft] = useState(null)
  const [said, setSaid] = useState(null)
  const before = useRef(null)
  const done = useRef(null)
  const code = useRef(null)
  const phone = useMediaQuery('(max-width: 767px)')
  const wide = useMediaQuery('(min-width: 1200px)')
  useEffect(() => { (phone ? done : code).current?.focus({ preventScroll: true }) }, [phone, role])
  const arc = ROLE_ARCS[role]
  // The picker offers this role's own colours, not greys, which have no hue to take.
  const swatchNames = useMemo(() => Object.fromEntries([...pickerPresets(role, api.infoHue)].reverse().map((p) => [p.shades[api.baseIdx].toLowerCase(), presetColourName(role, api.infoHue, p.name)])), [role, api.infoHue, api.baseIdx])
  const swatches = useMemo(() => [...new Set(pickerPresets(role, api.infoHue).map((p) => p.shades[api.baseIdx].toLowerCase()))], [role, api.infoHue, api.baseIdx])
  const notRead = `Not a colour. Try ${baseHex}, rgb() or a name.`
  const shown = said?.at === baseHex || (draft !== null && said) ? said : null
  const problem = shown?.problem || ''
  const take = (hex) => {
    const after = api.applyHex(role, hex)
    if (!after) return 'This colour is too close to grey.'
    setSaid({ at: after, changed: after.toLowerCase() !== hex.toLowerCase() })
    return null
  }
  const type = (raw) => {
    // A refused code goes back to the colour from before this edit, not from before the field was opened.
    if (draft === null) before.current = { hex: baseHex, role: api.roles[role] }
    setDraft(raw)
    if (HEX.test(raw.trim())) {
      const wrong = take(raw.trim().replace(/^#?/, '#'))
      if (wrong) setSaid({ at: baseHex, problem: wrong })
    } else setSaid(stillTyping(raw) ? null : { at: baseHex, problem: notRead })
  }
  const leave = () => {
    if (draft === null) return
    const raw = draft.trim()
    setDraft(null)
    if (!raw || (HEX.test(raw) && !problem)) return
    const read = readTypedColour(raw)
    const wrong = read.hex ? take(read.hex) : read.reason === 'transparent' ? 'Use a solid colour.' : notRead
    if (!wrong) return
    const kept = before.current
    if (kept) api.restoreRole(role, kept.role)
    // The refused entry stays in the field to be put right, until the colour itself changes.
    setSaid({ at: kept?.hex || baseHex, problem: wrong, typed: raw })
  }
  let hue = api.isCustom(role) ? api.roles[role].custom : hexToHsl(baseHex)[0]
  const mid = (arc.lo + arc.hi) / 2
  while (hue - mid > 180) hue -= 360
  while (hue - mid < -180) hue += 360
  hue = Math.max(arc.lo, Math.min(arc.hi, hue))
  // Red sits either side of 0, so the slider runs below it; the name is read from the usual 0 to 359.
  const degrees = ((Math.round(hue) % 360) + 360) % 360
  const hueName = HUES.find(([limit]) => degrees < limit)[1]
  const customNote = shown?.changed
    ? `Only the hue is kept. We used ${baseHex}.`
    : api.isCustom(role)
    ? `Stays between ${RANGES[role]}. We used ${baseHex}.`
    : 'Only the hue is kept. We set the shade.'
  const note = problem ? problem.startsWith('Not a') ? problem : `${problem} Showing ${baseHex}.` : customNote
  // With enlarged text on a phone held sideways, a message drawn on two lines would cover the colour. This is drawn there instead.
  const short = note.startsWith('Not a') ? `Not a colour. Try ${baseHex}.`
    : note.startsWith('This') ? `Too close to grey. Showing ${baseHex}.`
    : note.startsWith('Stays') ? `Stays in its range. We used ${baseHex}.` : undefined
  // On a wide strip the hue bar sits between the code and Done, so it is reached between them too.
  const hueRow = <label className="tf-slide tf-slide--row sc-hue"><span>Hue</span><input id={`sc-hue-${role}`} type="range" min={Math.ceil(arc.lo)} max={Math.floor(arc.hi)} value={Math.round(hue)} aria-label={`${meta.label} hue`} aria-valuetext={hueName}
      style={{ '--tf-track': `linear-gradient(90deg, ${hslToHex(arc.lo, 70, 50)}, ${hslToHex(mid, 70, 50)}, ${hslToHex(arc.hi, 70, 50)})`, '--tf-thumb': baseHex }}
      onChange={(e) => { setDraft(null); setSaid(null); api.restoreRole(role, { custom: Number(e.target.value) }) }} /><output>{hueName}</output></label>
  return <div className="sc-editor">
    <div className="sc-editor-head"><b>{meta.label}</b>
      <div className="sc-edit-code">
        <input ref={code} id={`sc-code-${role}`} aria-label={`${meta.label} hex`} type="text" spellCheck={false} autoComplete="off" autoCapitalize="off" enterKeyHint="done"
          aria-invalid={problem ? true : undefined} aria-describedby={`sc-edit-feedback-${role}`} value={draft ?? shown?.typed ?? baseHex}
          onChange={(e) => type(e.target.value)} onBlur={leave}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); leave() } }} />
        <ColourPicker className="sc-role-picker" hueOnly value={baseHex} label={`${meta.label} colour`} swatches={swatches} swatchNames={swatchNames}
          result={<><span className="sc-picker-note">Only the hue is kept. We set the shade.</span>{result}</>}
          onChange={(hex) => { setDraft(null); const wrong = take(hex); if (wrong) setSaid({ at: baseHex, problem: wrong }) }}><span className="sc-role-pencil" style={{ background: baseHex, color: textColorForBg(baseHex) }}><ToolIcon name="pencil-simple" size={16} /></span></ColourPicker>
      </div>
      {wide && hueRow}
      <FrameButton icon="dots-three" aria-label={`More for ${meta.label}`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={onMore} />
      <FrameButton ref={done} kind="out" onClick={onDone}>Done</FrameButton>
    </div>
    {!wide && hueRow}
    {/* Seen while the picker is open, in the room the hue bar leaves. */}
    <p className="sc-editor-summary">{summary}</p>
    <p id={`sc-edit-feedback-${role}`} className={problem ? 'sc-editor-note sc-editor-error' : 'sc-editor-note'} data-short={short} role="status"><span>{note}</span></p>
  </div>
}
