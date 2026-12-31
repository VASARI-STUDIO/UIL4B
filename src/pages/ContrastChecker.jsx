import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import ColorPickerPop from '../components/ColorPickerPop'
import ToolFrame, { FrameButton, FrameMenu, FrameSpace, FrameWork, FrameSide, FrameStrip, FramePanel } from '../components/tool/ToolFrame'
import ToolIcon from '../components/tool/ToolIcon'
import ColourSliders from '../components/tool/ColourSliders'
import Dialog from '../components/overlay/Dialog'
import useUndoStack from '../hooks/useUndoStack'
import useLargeText from '../hooks/useLargeText'
import useMediaQuery from '../hooks/useMediaQuery'
import { useProject } from '../contexts/ProjectContext'
import { parseHandoff, roleAt, WHITE, NEAR_BLACK } from '../utils/contrastHandoff'
import { failuresFirstGroups, roleName, worstFailingPair } from '../utils/contrastStrip'
import { useTheme } from '../contexts/ThemeContext'
import ContrastPreviewDialog from '../components/tool-previews/contrast/ContrastPreviewDialog.jsx'
import { loadSceneFonts } from '../components/tool-previews/contrast/scenes/sceneParts.js'
import { applyFixToPalette, columnOfColour, pushPaletteHistory, tintFix, undoFixOnPalette } from '../utils/contrastFixes'
import { autoTonalFromSeed, contrastRatio, generateHarmony, nearestPassingLightness } from '../utils/colors'
import { readTypedColour, stillTyping } from '../utils/typedColour'
// The page's own sheet; every rule is scoped under `.cc`, the page root.
import '../styles/pages/contrast.css'

// At most one address write per this many ms: a colour picker drag changes the pair on every frame.
const ADDRESS_MS = 250

// Keeps the pair in the address of the entry the person is on: replaced, never pushed, and written
// past the router, so nothing scrolls, refocuses or re-renders. A pair that arrived is left as it
// came until it changes; `always` writes one the checker chose itself. A role stays only while its
// side still holds the colour that arrived with it.
function useAddressPair(fg, bg, seed, always) {
  const s = useRef({ touched: always, at: 0, timer: 0, idx: undefined, write: () => {} })
  useEffect(() => {
    const st = s.current
    if (fg !== seed.fg || bg !== seed.bg) st.touched = true
    const path = window.location.pathname
    st.write = () => {
      clearTimeout(st.timer)
      st.timer = 0
      if (window.location.pathname !== path) return
      const url = new URL(window.location.href)
      url.searchParams.set('fg', fg.slice(1))
      url.searchParams.set('bg', bg.slice(1))
      if (fg !== seed.fg) url.searchParams.delete('fgRole')
      if (bg !== seed.bg) url.searchParams.delete('bgRole')
      st.at = Date.now()
      st.idx = window.history.state?.idx
      if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
    }
    if (!st.touched) return undefined
    const wait = st.at + ADDRESS_MS - Date.now()
    if (wait <= 0) st.write()
    else st.timer = setTimeout(st.write, wait)
    return () => clearTimeout(st.timer)
  }, [fg, bg, seed])
  // Choosing this tool again (the Tools menu, search) opens its bare address while the pair stays on
  // screen: the pair goes back into it. An address that never held one is left alone.
  const { key } = useLocation()
  const [hadPair] = useState(() => /[?&](fg|bg)=/.test(window.location.search))
  const firstKey = useRef(key)
  useEffect(() => {
    if (key === firstKey.current) return
    firstKey.current = null
    if ((s.current.touched || hadPair) && !/[?&](fg|bg)=/.test(window.location.search)) s.current.write()
  }, [key, hadPair])
  useEffect(() => {
    const st = s.current
    // A reload inside the wait still keeps the last pair.
    const flush = () => { if (st.timer) st.write() }
    // Closing a sheet steps back off its own history entry, onto one that still has the older pair.
    const resync = () => { if (window.history.state?.idx === st.idx) st.write() }
    window.addEventListener('pagehide', flush)
    window.addEventListener('popstate', resync)
    return () => {
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('popstate', resync)
    }
  }, [])
}

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

function normaliseHex(raw) {
  const m = HEX_RE.exec((raw || '').trim())
  if (!m) return null
  let hex = m[1]
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('')
  return `#${hex.toUpperCase()}`
}

// Round DOWN to `dp` places, with no epsilon: binary noise can only ever show a
// value a hundredth low, never lift one across a pass/fail step.
const floorTo = (r, dp) => Math.floor(r * 10 ** dp) / 10 ** dp
const ratioStr = (r) => floorTo(r, 2).toFixed(2)

// The five tests, named as WCAG names them. Non-text contrast (1.4.11) is AA
// only; there is no AAA row for it.
const TESTS = [
  { label: 'Normal text, AA', short: 'Normal AA', min: 4.5 },
  { label: 'Normal text, AAA', short: 'Normal AAA', min: 7 },
  { label: 'Large text, AA', short: 'Large AA', min: 3 },
  { label: 'Large text, AAA', short: 'Large AAA', min: 4.5 },
  { label: 'UI components and graphics, AA', min: 3 },
]

const VERDICTS = {
  aaa: { tone: 'ok', icon: 'check-circle', head: 'Passes AAA for all text', short: 'Passes AAA', brief: 'AAA', note: 'Clears every check.' },
  aa: { tone: 'ok', icon: 'check-circle', head: 'Passes AA for all text', short: 'Passes AA', brief: 'AA', note: 'AAA needs 7:1.' },
  large: { tone: 'warn', icon: 'warning', head: 'Large text and UI parts only', short: 'Large text and UI only', brief: 'Large only', note: 'Normal text needs 4.5:1.' },
  fail: { tone: 'err', icon: 'x-circle', head: 'Fails every WCAG check', short: 'Fails every check', brief: 'Fails', note: 'Large text needs 3:1.' },
}
const verdictOf = (r) => VERDICTS[r >= 7 ? 'aaa' : r >= 4.5 ? 'aa' : r >= 3 ? 'large' : 'fail']
// The pair cards' one-word mark; its tone follows the same thresholds.
const markOf = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large only' : 'Fails')
const toneOf = (r) => (r >= 4.5 ? 'ok' : r >= 3 ? 'warn' : 'err')

// A field shows its hint only once the raw value is invalid AND long enough to
// be a finished attempt, so "#6B" mid-typing stays quiet. Leaving the field
// with a value that cannot be read is always a finished attempt: see HexField.
const showsHint = (raw, valid) => !valid && (raw || '').trim().length >= 4 && !stillTyping(raw) && !readTypedColour(raw).hex

// The kit: the person's palette, named by its role. Falls back to the colours
// the saved base + system generate, which is what the Palette Builder would
// show them, so the list is never empty and never invented. `own` says which:
// at least two distinct valid colours of the person's own, or the generated ones.
function kitFrom(palette) {
  const harmony = palette?.harmony || 'auto'
  const named = (list) => {
    const seen = new Set()
    return list.map(normaliseHex)
      .map((hex, i) => ({ hex, role: roleAt(i), name: roleName(roleAt(i), harmony) }))
      .filter((c) => c.hex && (seen.has(c.hex) ? false : (seen.add(c.hex), true)))
  }
  const mine = named(palette?.colors || [])
  if (mine.length >= 2) return { colours: mine, own: true }
  const base = normaliseHex(palette?.base) || '#0051FF'
  const generated = harmony === 'auto' ? autoTonalFromSeed(base) : generateHarmony(base, harmony)
  return { colours: named(generated), own: false }
}

// Pairs drawn from the kit: every colour on its lightest and darkest member,
// and the lightest on the darkest — the pairings a UI actually uses.
function pairsFrom(kit) {
  if (kit.length < 2) return []
  const lum = (hex) => contrastRatio(hex, '#000000')
  const sorted = [...kit].sort((a, b) => lum(a.hex) - lum(b.hex))
  const dark = sorted[0]
  const light = sorted[sorted.length - 1]
  const out = []
  const push = (fg, bg) => {
    if (fg.hex === bg.hex || out.some((p) => p.fg === fg.hex && p.bg === bg.hex)) return
    out.push({
      label: `${fg.name} on ${bg.name.toLowerCase()}`, fg: fg.hex, bg: bg.hex, fgRole: fg.role, bgRole: bg.role,
      ratio: contrastRatio(fg.hex, bg.hex),
    })
  }
  push(light, dark)
  push(dark, light)
  for (const c of kit) { push(c, dark); push(c, light) }
  return out.slice(0, 8)
}

function pairRef(fg, bg) {
  return (el) => {
    if (!el) return
    el.style.setProperty('--cc-fg', fg)
    el.style.setProperty('--cc-bg', bg)
  }
}
// How far the big number's first digit is drawn from its own left edge, in em, so the number
// can start on the same line as the samples under it.
const DIGIT_INSET = { 1: 0.12, 2: 0.048, 3: 0.03, 4: 0.037, 5: 0.04, 6: 0.037, 7: 0.055, 8: 0.04, 9: 0.035 }

function HexField({ id, label, raw, valid, committed, onRaw, onBlur, onRead, result = null, sheet = false }) {
  const hintId = `${id}-hint`
  const bad = showsHint(raw, valid)
  // Leaving the field, or pressing Enter, finishes an attempt. What cannot be read stays in the
  // field to be corrected, and the page keeps the last good colour.
  const [finished, setFinished] = useState(false)
  const refused = finished && !valid
  // The colour before typing began. A half-typed word or hex can pass through a real one ("dee" in
  // "deeppurple"), so a refused value goes back to this and not to whatever was last read on the way.
  const before = useRef(committed)
  const setRaw = (value) => {
    setFinished(false)
    onRaw(value)
  }
  // The field closes, or changes side, without its unread text.
  const clear = useRef(onBlur)
  useEffect(() => { const drop = clear.current; return () => drop() }, [])
  // rgb(), hsl(), oklch() and names are read once the person is done with the field, and become a hex.
  // True when the field now holds a colour.
  const read = () => {
    // An emptied field goes back to the colour in use, so there is nothing left to refuse.
    if (valid || !(raw || '').trim()) { setFinished(false); onBlur(); before.current = normaliseHex(raw) || committed; return true }
    const typed = readTypedColour(raw)
    if (typed.hex) { setRaw(typed.hex); before.current = normaliseHex(typed.hex); return true }
    if (committed !== before.current) onRaw(before.current)
    onRaw(raw)
    setFinished(true)
    return false
  }
  const shown = (raw || '').trim()
  return (
    <div className="cc-field">
      <label className="sr-only" htmlFor={id}>{label}</label>
      <div className="cc-field-row">
        <input
          id={id}
          type="text"
          className={bad ? 'cc-hex-input cc-hex-input--bad' : 'cc-hex-input'}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          onFocus={() => { before.current = committed }}
          onBlur={read}
          // Enter reads the value and keeps the caret here, so the keyboard never loses its place.
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape' && !valid) {
              e.preventDefault()
              setRaw(before.current)
              onBlur()
              return
            }
            if (e.key !== 'Enter') return
            // Or the same press would also work the button focus moves to.
            e.preventDefault()
            if (read()) onRead?.()
            else {
              // From its first letter, so a long entry can be read.
              const field = e.currentTarget
              field.setSelectionRange(0, field.value.length, 'backward')
              requestAnimationFrame(() => { field.scrollLeft = 0 })
            }
          }}
          inputMode="text"
          autoCapitalize="characters"
          enterKeyHint="done"
          spellCheck="false"
          autoComplete="off"
          aria-invalid={bad || refused}
          aria-describedby={hintId}
        />
        <ColorPickerPop
          value={committed}
          onChange={(hex) => setRaw(hex.toUpperCase())}
          ariaLabel={`Pick ${label.toLowerCase()}`}
          title={label.split(' ')[0]}
          triggerClassName="cc-picker"
          portal={sheet}
          popClassName={`cc-pop${sheet ? ' cc-picker-sheet' : ''}`}
          closeX
          keepTyped
          headNote={result}
          // Back closes the sheet with focus still inside it, so it goes back to the button.
          onClose={() => requestAnimationFrame(() => {
            if (document.activeElement === document.body) document.querySelector('.cc .cc-picker')?.focus({ preventScroll: true })
          })}
        />
      </div>
      <p id={hintId} className="cc-hint cc-hint--bad" aria-live="polite">
        {(bad || refused) && (
          <>
            <ToolIcon name="warning" size={14} className="cc-hint-ico" />
            <span>{readTypedColour(raw).reason === 'transparent' ? 'That colour is see-through. Use a solid one.' : refused ? `“${shown.length > 14 ? `${shown.slice(0, 13)}…` : shown}” is not a colour. Try #1A2B3C, rgb() or a name.` : 'Try #1A2B3C, rgb() or a name.'}</span>
          </>
        )}
      </p>
    </div>
  )
}

export default function ContrastChecker({ onCopy, toast }) {
  const { design, setPalette } = useProject()
  // The palette as of the latest render, for an Undo that runs after later edits.
  const paletteRef = useRef(design?.palette)
  useEffect(() => { paletteRef.current = design?.palette }, [design?.palette])
  // A shared link (?fg=6B7280&bg=FFFFFF) seeds the pair once on load. Each side
  // is validated on its own; an invalid or missing value falls back to the
  // default.
  // With no pair in the address and a palette of the person's own, the checker
  // opens on that palette's worst failing pair, so the fixes are what first shows.
  const [searchParams] = useSearchParams()
  const [seed] = useState(() => {
    const given = { fg: normaliseHex(searchParams.get('fg')), bg: normaliseHex(searchParams.get('bg')) }
    if (!given.fg && !given.bg) {
      const { colours, own } = kitFrom(design?.palette)
      const worst = own ? worstFailingPair(pairsFrom(colours)) : null
      if (worst) return { fg: worst.fg, bg: worst.bg, auto: true }
    }
    return { fg: given.fg || '#6B7280', bg: given.bg || '#FFFFFF', auto: false }
  })
  // A link whose colours cannot be read says so, or the sample pair would pass for the link's own.
  const badLink = useRef(['fg', 'bg'].filter((side) => searchParams.get(side) && !normaliseHex(searchParams.get(side))))
  useEffect(() => {
    const [side, other] = badLink.current
    if (!side) return
    badLink.current = []
    toast?.(other
      ? `This link’s colours could not be read. Showing ${seed.fg} on ${seed.bg}.`
      : `This link’s ${side === 'fg' ? 'text' : 'background'} colour could not be read. Showing ${seed[side]}.`, 'error')
  }, [toast, seed])
  // The Palette Builder adds where it came from and what each side is in the
  // palette (utils/contrastHandoff). Read once like the pair, so a reload of the
  // same address keeps both the pair and the way back. A role is only kept when
  // its side's colour came in the address too, or it would name the default grey.
  const [handoff] = useState(() => {
    const h = parseHandoff(searchParams)
    return {
      ...h,
      fgRole: normaliseHex(searchParams.get('fg')) ? h.fgRole : null,
      bgRole: normaliseHex(searchParams.get('bg')) ? h.bgRole : null,
    }
  })
  // One history for the page. `applied` lists the fixes written to the palette by then, so stepping
  // over one of those steps moves the palette with the pair (see `step`).
  const history = useUndoStack({ fg: seed.fg, bg: seed.bg, applied: [] })
  const { fg, bg, applied } = history.value
  const [fgInput, setFgInput] = useState(null)
  const [bgInput, setBgInput] = useState(null)
  const setFg = (next, options) => history.set((now) => ({ ...now, fg: typeof next === 'function' ? next(now.fg) : next }), options)
  const setBg = (next, options) => history.set((now) => ({ ...now, bg: typeof next === 'function' ? next(now.bg) : next }), options)
  useAddressPair(fg, bg, seed, seed.auto)
  const [target, setTarget] = useState('text')
  const phone = useMediaQuery('(max-width: 767px)')
  // Narrower phones keep Preview in the More menu.
  const wideEnough = useMediaQuery('(min-width: 390px)')
  const backNamed = useMediaQuery('(min-width: 768px)')
  // With enlarged text the toolbar stays one row: what no longer fits is in the More menu.
  const probe = useRef(null)
  const large = useLargeText(probe) === 'more'
  const stepsInMenu = useMediaQuery('(max-width: 389px)') && large
  const roomForPreview = wideEnough && !large
  const [check, setCheck] = useState(true)
  const { theme: siteTheme } = useTheme()
  const previewTheme = siteTheme === 'dark' ? 'dark' : 'light'
  const [panel, setPanel] = useState(null)
  const [startOpen, setStartOpen] = useState(false)
  const [levelsOpen, setLevelsOpen] = useState(false)
  const fgRaw = fgInput ?? fg
  const bgRaw = bgInput ?? bg
  const fgValid = normaliseHex(fgRaw) != null
  const bgValid = normaliseHex(bgRaw) != null
  const setSide = (setRaw, setCommitted, side) => (raw) => {
    setRaw(raw)
    const norm = normaliseHex(raw)
    if (norm) setCommitted(norm, { key: `type-${side}` })
  }
  const setFgHex = (hex, options) => { setFg(hex, options); setFgInput(null) }
  const setBgHex = (hex, options) => { setBg(hex, options); setBgInput(null) }
  const setPair = (next) => { history.set((now) => ({ ...now, ...next })); setFgInput(null); setBgInput(null) }
  const swap = () => setPair({ fg: bg, bg: fg })
  // This render's undo and redo, for the key listener and for a message that outlives its render.
  const live = useRef({})
  useEffect(() => {
    const onKey = (e) => {
      const key = e.key.toLowerCase()
      const redoKey = key === 'y' && e.ctrlKey && !e.metaKey && !e.shiftKey
      if (!(e.ctrlKey || e.metaKey) || e.altKey || (key !== 'z' && !redoKey)) return
      if (e.target.closest('input:not([type="range"]), textarea, select, [contenteditable]:not([contenteditable="false"]), [role="dialog"], [role="menu"]') || document.querySelector('[role="dialog"]')) return
      e.preventDefault()
      if (redoKey || e.shiftKey) live.current.redo()
      else live.current.undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const ratio = useMemo(() => contrastRatio(fg, bg), [fg, bg])
  const ratioText = ratioStr(ratio)
  // The big figure and the row under it print the same decimals. Rounded down, so a failing pair never reads as a pass.
  const ratioShort = floorTo(ratio, 1).toFixed(1)
  const verdict = verdictOf(ratio)
  const passes = (min) => ratio >= min

  const harmony = design?.palette?.harmony || 'auto'
  const { colours: kit, own: hasPalette } = useMemo(() => kitFrom(design?.palette), [design?.palette])
  const pairs = useMemo(() => pairsFrom(kit), [kit])
  const pairGroups = useMemo(() => failuresFirstGroups(pairs), [pairs])
  const passingPairs = pairs.filter((p) => p.ratio >= 4.5).length
  // Nine swatches, as drawn: the kit in slot order, then the two poles every kit
  // is read against.
  const swatches = useMemo(() => {
    const out = kit.map((c) => ({ hex: c.hex, name: c.name }))
    for (const pole of [{ hex: '#FFFFFF', name: 'White' }, { hex: '#0B0C0E', name: 'Near black' }]) {
      if (!out.some((s) => s.hex === pole.hex)) out.push(pole)
    }
    return out
  }, [kit])

  // NEAREST PASSING COLOURS. The next level this pair misses: AA body (4.5:1)
  // first, then AAA body (7:1). nearestPassingLightness scans both directions
  // and returns the smaller move; each candidate is re-verified before it is
  // offered, and carries the pair it produces so the row can show it.
  const goal = ratio < 4.5 ? { min: 4.5, level: 'AA' } : ratio < 7 ? { min: 7, level: 'AAA' } : null
  const goalMin = goal ? goal.min : 0
  const fixes = useMemo(() => {
    if (!goalMin) return []
    const out = []
    const lightness = (hex) => contrastRatio(hex, '#000000')
    const newFg = nearestPassingLightness(fg, bg, goalMin)
    if (newFg && contrastRatio(newFg, bg) >= goalMin) {
      const hex = newFg.toUpperCase()
      out.push({
        key: 'fg', side: 'text', hex, fg: hex, bg,
        ratio: contrastRatio(hex, bg), verb: lightness(hex) > lightness(fg) ? 'Lighten' : 'Darken',
      })
    }
    const newBg = nearestPassingLightness(bg, fg, goalMin)
    if (newBg && contrastRatio(fg, newBg) >= goalMin) {
      const hex = newBg.toUpperCase()
      out.push({
        key: 'bg', side: 'background', hex, fg, bg: hex,
        ratio: contrastRatio(fg, hex), verb: lightness(hex) > lightness(bg) ? 'Lighten' : 'Darken',
      })
    }
    return out
  }, [fg, bg, goalMin])
  // A fix that is used leaves the list, and its button with it: focus goes to the next fix, or to
  // the verdict (on a phone, the panel's Done) when there is none.
  const keepPlace = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    if (document.activeElement && document.activeElement !== document.body) return
    const next = ['.cc-fix-use', '.cc-verdict-t', '.tf-done'].map((s) => document.querySelector(`.cc ${s}`)).find(Boolean)
    next?.focus({ preventScroll: true })
  }))
  const applyFix = (fix) => { (fix.side === 'text' ? setFgHex : setBgHex)(fix.hex); keepPlace() }

  const current = target === 'text' ? fg : bg

  // A side keeps the role it arrived with only while it still holds the colour
  // that came with it; once it is changed it is no longer that palette colour.
  // An address is only a claim, so a role is believed only when this palette backs it:
  // a palette of the person's own, and the slot's colour is the one in the address
  // (white, canvas and near black are checked against their fixed hex). A pasted or
  // stale link then names nothing, and the fallbacks below take over.
  const trustRole = (hex, role) => {
    if (!role || !hasPalette) return null
    const same = (a, b) => String(a).toUpperCase() === String(b).toUpperCase()
    if (role === 'white' || role === 'canvas') return same(hex, WHITE) ? role : null
    if (role === 'near-black') return same(hex, NEAR_BLACK) ? role : null
    // Checked against every colour the palette holds, not only the strip's
    // first seven: a hand-off from the 8th to 10th column names its colour too.
    const i = (design?.palette?.colors || []).findIndex((_, k) => roleAt(k) === role)
    return i >= 0 && same(normaliseHex(design.palette.colors[i]), hex) ? role : null
  }
  const seedFgRole = trustRole(seed.fg, handoff.fgRole)
  const seedBgRole = trustRole(seed.bg, handoff.bgRole)
  const fgRole = fg === seed.fg ? seedFgRole : null
  const bgRole = bg === seed.bg ? seedBgRole : null
  // What a fix row calls a side: the role it arrived with while it is unchanged,
  // otherwise the strip colour with exactly its hex (palette only), otherwise the
  // side's own word. A direct visit with no palette keeps "text" and "background".
  const sideName = (hex, role, word) => {
    if (role) return roleName(role, harmony) || word
    if (!hasPalette) return word
    return swatches.find((s) => s.hex === hex)?.name || word
  }
  // What a field's label adds after its word: the same name, or nothing where a
  // fix row would fall back to the side's own word.
  const sideRole = (hex, role) => sideName(hex, role, null)
  const sideNames = { text: sideName(fg, fgRole, 'text'), background: sideName(bg, bgRole, 'background') }

  // A side that is one of the palette's own colours is fixed with a step of its
  // own tint ramp; any other colour keeps the nearest-lightness hex above.
  const ownedName = (hex, role) => (hasPalette
    ? (role ? roleName(role, harmony) : swatches.find((s) => s.hex === hex)?.name)
    : null) || null
  const shownFixes = fixes.map((fix) => {
    const sideHex = fix.side === 'text' ? fg : bg
    const role = fix.side === 'text' ? fgRole : bgRole
    const name = ownedName(sideHex, role)
    if (!name) return fix
    // The palette column this side is, found by its colour so a hand-off, a
    // saved palette and a swatch tap all reach the same column. -1 for white,
    // near black and any typed colour: those have no column to write to.
    const column = columnOfColour(design?.palette?.colors, sideHex, role)
    const t = tintFix(sideHex, fix.side === 'text' ? bg : fg, goalMin)
    if (!t) return { ...fix, name, column }
    return {
      ...fix,
      hex: t.hex,
      ratio: t.ratio,
      fg: fix.side === 'text' ? t.hex : fg,
      bg: fix.side === 'text' ? bg : t.hex,
      tint: t.label,
      name,
      column,
    }
  })
  // Every fix written to the palette on this visit, by the id its history step carries.
  const changes = useRef(new Map())
  const paletteMessage = (id) => toast?.(`${changes.current.get(id).name} updated in your palette.`, 'success', {
    action: { label: 'Undo', onAction: () => live.current.undoApply(id) },
  })
  const applyToPalette = (fix) => {
    const before = design?.palette
    const res = applyFixToPalette(before, fix.column, fix.hex)
    if (!res) return
    const id = changes.current.size + 1
    const text = fix.side === 'text'
    changes.current.set(id, {
      before, after: res.palette, index: fix.column, hex: fix.hex, name: fix.name,
      side: text ? 'fg' : 'bg', previous: text ? fg : bg,
    })
    pushPaletteHistory(res.entry)
    setPalette(res.palette)
    history.set((now) => ({ ...now, [text ? 'fg' : 'bg']: fix.hex, applied: [...now.applied, id] }))
    ;(text ? setFgInput : setBgInput)(null)
    paletteMessage(id)
    keepPlace()
  }
  // The palette follows the history: a fix that is no longer in the step being shown comes off it,
  // and one that is back goes on again. It reads the palette as it is now, so a colour edited since
  // is left alone, and the message says so.
  const followPalette = (to) => {
    const off = applied.filter((id) => !to.applied.includes(id)).reverse()
    const on = to.applied.filter((id) => !applied.includes(id))
    if (!off.length && !on.length) return
    const start = paletteRef.current
    let palette = start
    let refused = false
    for (const id of off) {
      const restored = undoFixOnPalette(palette, changes.current.get(id))
      if (restored) palette = restored
      else refused = true
    }
    for (const id of on) {
      const change = changes.current.get(id)
      const was = normaliseHex(change.before.colors[change.index])
      const res = normaliseHex(palette?.colors?.[change.index]) === was ? applyFixToPalette(palette, change.index, change.hex) : null
      if (res) {
        changes.current.set(id, { ...change, before: palette, after: res.palette })
        palette = res.palette
      } else refused = true
    }
    if (palette !== start) {
      paletteRef.current = palette
      setPalette(palette)
    }
    if (refused) toast?.('That colour has changed since, so it was left as it is.', 'info')
    else if (on.length) paletteMessage(on[on.length - 1])
    else toast?.(`${changes.current.get(off[off.length - 1]).name} put back in your palette.`, 'success')
  }
  const step = (to, move) => {
    if (!to) return
    followPalette(to)
    move()
    setFgInput(null)
    setBgInput(null)
  }
  const undo = () => step(history.previous, history.undo)
  const redo = () => step(history.next, history.redo)
  // The message's Undo is the bar's Undo while the fix is the last step. After later steps it takes
  // only the fix back, as a step of its own, and leaves a side that has moved on.
  const undoApply = (id) => {
    if (!applied.includes(id)) return
    keepPlace()
    if (history.previous && !history.previous.applied.includes(id)) { undo(); return }
    const { side, hex, previous } = changes.current.get(id)
    const to = { fg, bg, applied: applied.filter((n) => n !== id) }
    if (to[side] === hex) to[side] = previous
    step(to, () => history.set(to))
  }
  useEffect(() => { live.current = { undo, redo, undoApply } })

  // PALETTE CONTEXT. With a palette, the preview chrome (top bar, side column, notes) is painted
  // in its roles; the footer switch turns that off. The pair column is never changed.
  const [aroundOn, setAroundOn] = useState(true)
  const context = hasPalette && aroundOn
  // Opened from the Palette Builder: the toolbar's way back names the palette
  // and says plainly that a fix made here stays here.
  const back = handoff.from === 'palette'
    ? {
        to: '/create/palette',
        label: 'Back to palette',
        text: backNamed ? 'Palette' : undefined,
        hint: applied.length
          ? `Back to your palette. ${applied.length} ${applied.length === 1 ? 'change' : 'changes'} applied.`
          : 'Back to your palette. Fixes stay here until you apply them.',
        history: false,
      }
    : undefined


  // ── Taking the result away ──
  // The message says what was copied, so it is also up long enough to read.
  const copyOut = async (text, said) => { if (await onCopy?.(text, { quiet: true })) toast?.(said) }
  const resultText = () => [
    `Text ${fg} on background ${bg}`,
    `Contrast ${ratioText}:1 (WCAG 2.2)`,
    ...TESTS.map((t) => `${t.label} ${t.min}:1: ${passes(t.min) ? 'Pass' : 'Fail'}`),
  ].join('\n')
  const cssText = () => {
    const best = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : null
    const note = best ? `${ratioText}:1, WCAG 2.2 ${best} for normal text` : `${ratioText}:1, below WCAG 2.2 AA for normal text`
    return `--color-text: ${fg};\n--color-background: ${bg}; /* ${note} */`
  }
  const linkText = () => `${window.location.origin}/create/contrast?fg=${fg.slice(1)}&bg=${bg.slice(1)}`
  const copyItems = [
    { id: 'result', label: 'Copy result', onSelect: () => copyOut(resultText(), `Copied the result, ${ratioText}:1 for ${fg} on ${bg}.`) },
    { id: 'css', label: 'Copy CSS', onSelect: () => copyOut(cssText(), 'Copied the CSS, with the ratio in a comment.') },
    ...(phone || large ? [{ id: 'link', label: 'Copy link', onSelect: () => copyOut(linkText(), 'Copied a link that opens this pair of colours.') }] : []),
  ]

  // A stage that scrolls is a stop for the Tab key, so the arrow keys can reach every sample.
  const stage = useRef(null)
  const [stageScrolls, setStageScrolls] = useState(false)
  useEffect(() => {
    const el = stage.current
    const run = () => setStageScrolls(el.scrollHeight > el.clientHeight + 1)
    const watch = new ResizeObserver(run)
    watch.observe(el)
    watch.observe(el.firstElementChild)
    return () => watch.disconnect()
  }, [])

  const [dialogOpen, setDialogOpen] = useState(false)
  const dialogOpener = useRef(null)
  const openDialog = (e) => { dialogOpener.current = e?.currentTarget || document.querySelector('.cc .tf-more'); setDialogOpen(true) }
  const closeDialog = () => {
    setDialogOpen(false)
    requestAnimationFrame(() => { if (dialogOpener.current?.isConnected) dialogOpener.current.focus({ preventScroll: true }) })
  }
  const swatchName = (hex) => swatches.find((s) => s.hex === hex)?.name
  const chosenRole = target === 'text' ? sideRole(fg, fgRole) : sideRole(bg, bgRole)
  const chosenName = target === 'text' ? 'Text' : 'Background'
  // The picker can cover the sample and the result, so its heading carries the result.
  // A phone's sheet covers every sample, so there it shows the pair itself.
  const pickerResult = <span className="cc-picker-result">{phone && <span className="cc-picker-pair" style={{ color: fg, backgroundColor: bg }} aria-hidden="true">Aa</span>}<ToolIcon name={verdict.icon} size={16} className={`cc-tone--${verdict.tone}`} /><b>{ratioText}:1</b><span className="cc-picker-level">{` ${verdict.brief}`}</span></span>
  const editField = (
    <HexField
      key={target}
      id={target === 'text' ? 'cc-fg' : 'cc-bg'} label={`${chosenName} colour`}
      raw={target === 'text' ? fgRaw : bgRaw} valid={target === 'text' ? fgValid : bgValid} committed={current}
      onRaw={target === 'text' ? setSide(setFgInput, setFg, 'fg') : setSide(setBgInput, setBg, 'bg')}
      onBlur={() => (target === 'text' ? setFgInput(null) : setBgInput(null))}
      // A colour that reads puts the phone's keyboard away, so the sliders and the result come back.
      result={pickerResult}
      sheet={phone}
      onRead={phone ? () => document.querySelector('.cc .tf-done')?.focus({ preventScroll: true }) : undefined}
    />
  )
  const sliders = <ColourSliders value={current} name={chosenName} inline={phone} onChange={(hex, options) => (target === 'text' ? setFgHex : setBgHex)(hex, { key: `slide-${target}`, ...options })} />
  const choose = (side) => { setTarget(side); if (phone) setPanel('edit') }
  const picks = ['text', 'background'].map((side) => {
    const hex = side === 'text' ? fg : bg
    const role = side === 'text' ? sideRole(fg, fgRole) : sideRole(bg, bgRole)
    return (
      <FrameButton key={side} id={`cc-pick-${side}`} aria-pressed={phone ? undefined : target === side} onClick={() => choose(side)}>
        <span className="cc-dot" style={{ background: hex }} aria-hidden="true" />
        {phone ? <><span className="cc-pick-code">{side === 'text' ? 'Text' : 'Background'} <b>{hex}</b></span><ToolIcon name="caret-down" size={16} className="cc-pick-caret" /></> : <>{side === 'text' ? 'Text' : 'Background'}{role && <small className="cc-pick-role" title={role}>{role}</small>}</>}
      </FrameButton>
    )
  })
  // On a tablet the strip has no room for the names, so the verdict carries them.
  const textRole = sideRole(fg, fgRole)
  const groundRole = sideRole(bg, bgRole)
  const roles = textRole && groundRole ? `${textRole} on ${groundRole.toLowerCase()}` : textRole ? `Text: ${textRole}` : groundRole ? `Background: ${groundRole}` : null
  const verdictBlock = (
    <div className="cc-verdict">
      <ToolIcon name={verdict.icon} size={20} className={`cc-tone--${verdict.tone}`} />
      <div>
        <b className="cc-verdict-t" tabIndex={-1}>{verdict.head}</b><small>{ratioText}:1. {verdict.note}</small>
        {roles && <small className="cc-verdict-roles">{roles}</small>}
      </div>
    </div>
  )
  const checks = (
    <ul className="cc-tests">
      {TESTS.map((t) => {
        const pass = passes(t.min)
        return (
          <li key={t.label} className={`cc-check cc-check--${pass ? 'pass' : 'fail'}`}>
            <span>{t.label === 'UI components and graphics, AA' ? 'UI parts and graphics, AA' : t.label}</span><span className="cc-check-need">{t.min}:1</span>
            <b className={`cc-tone--${pass ? 'ok' : 'err'}`}><ToolIcon name={pass ? 'check-circle' : 'x-circle'} size={16} />{pass ? 'Pass' : 'Fail'}</b>
          </li>
        )
      })}
    </ul>
  )
  const copyFix = (fix) => copyOut(fix.hex, `Copied ${fix.hex}. Your colours have not changed.`)
  const fixList = goal && (
    <section className="cc-fixes-sec">
      <h2>{fixes.length ? `Change one colour to reach ${goal.min}:1` : 'Neither colour can fix this alone'}</h2>
      {shownFixes.map((fix) => (
        <div key={fix.key} className="cc-fix">
          <span className="cc-fix-chip" ref={pairRef(fix.fg, fix.bg)} aria-hidden="true">{floorTo(fix.ratio, 1).toFixed(1)}</span>
          <span className="cc-fix-desc">
            <span>{fix.tint ? `${fix.name}\u00a0${fix.tint}` : `${fix.verb} ${sideNames[fix.side]}`}</span>
            <small>{fix.tint && `${fix.side === 'text' ? 'Text' : 'Background'} `}{fix.hex}</small>
          </span>
          <FrameButton kind="out" className="cc-fix-use" aria-label={`Use ${fix.hex} for the ${fix.side}, ${ratioStr(fix.ratio)} to 1`} onClick={() => applyFix(fix)}>Use</FrameButton>
          {fix.column >= 0 ? <FrameMenu label={`More for ${fix.hex}`} items={[
            { id: 'apply', label: 'Apply to palette', onSelect: () => applyToPalette(fix) },
            { id: 'copy', label: 'Copy code', onSelect: () => copyFix(fix) },
          ]} /> : <FrameButton icon="copy" aria-label={`Copy ${fix.hex}`} onClick={() => copyFix(fix)} />}
        </div>
      ))}
      {!fixes.length && <p className="cc-lede">Neither colour can reach {goal.min}:1 on its own here: they sit too close in lightness. Change both, or start from a palette pair.</p>}
    </section>
  )
  const levelsButton = <button type="button" className="cc-levels" onClick={() => setLevelsOpen(true)}>What the levels mean</button>
  const moreItems = [
    ...(phone && !roomForPreview ? [{ id: 'preview', label: 'Preview', onSelect: () => openDialog() }] : []),
    ...copyItems,
    ...(stepsInMenu ? ['sep', { id: 'undo', label: 'Undo', disabled: !history.canUndo, onSelect: undo }, { id: 'redo', label: 'Redo', disabled: !history.canRedo, onSelect: redo }] : []),
    'sep',
    ...(hasPalette ? [{ id: 'around', label: 'Use palette colours in Preview', role: 'menuitemcheckbox', checked: aroundOn, onSelect: () => setAroundOn(!aroundOn) }] : []),
    { id: 'sizes', label: 'Show size labels', role: 'menuitemcheckbox', checked: check, onSelect: () => setCheck(!check) },
    'sep',
    { id: 'reset', label: 'Reset colours', onSelect: () => setPair({ fg: '#6B7280', bg: '#FFFFFF' }) },
  ]
  const helpItems = phone ? [{ id: 'levels', label: 'What the levels mean', onSelect: () => setLevelsOpen(true) }] : []
  const copyCodes = (
    <FrameButton kind="fill" className="cc-copy-codes" aria-label="Copy codes" onClick={() => copyOut(`Text ${fg}\nBackground ${bg}`, phone ? `Copied ${fg} and ${bg}.` : `Copied text ${fg} and background ${bg}.`)}>
      {phone || large ? 'Copy' : 'Copy codes'}
    </FrameButton>
  )
  const bar = (
    <>
      <FrameButton className="cc-start" aria-haspopup="dialog" aria-expanded={startOpen} onClick={() => setStartOpen(true)}>Start from</FrameButton>
      <FrameButton className="cc-swap" icon="arrows-left-right" aria-label="Swap text and background" onClick={swap}><span>Swap</span></FrameButton>
      {!stepsInMenu && <><FrameButton icon="arrow-counter-clockwise" aria-label="Undo" aria-disabled={!history.canUndo} onClick={undo} />
      <FrameButton icon="arrow-clockwise" aria-label="Redo" aria-disabled={!history.canRedo} onClick={redo} /></>}
      <FrameSpace />
      {phone && roomForPreview && <FrameButton className="cc-preview" onPointerDown={loadSceneFonts} aria-haspopup="dialog" aria-expanded={dialogOpen} onClick={openDialog}>Preview</FrameButton>}
      {/* Before Copy link, so the open menu ends where the results begin. */}
      <FrameMenu feedback={helpItems} width={large ? 352 : hasPalette ? 288 : undefined} items={moreItems} />
      {!phone && !large && <FrameButton onClick={() => copyOut(linkText(), 'Copied a link that opens this pair of colours.')}>Copy link</FrameButton>}
      {!phone && <>
        <FrameButton kind="out" onPointerEnter={loadSceneFonts} onFocus={loadSceneFonts} aria-haspopup="dialog" aria-expanded={dialogOpen} onClick={openDialog}>Preview</FrameButton>
        {copyCodes}
      </>}
    </>
  )
  const cap = (label, min) => check && <span className="cc-cap">{label}, needs {min}:1{passes(min) ? '' : '. Fails'}</span>

  return (
    <ToolFrame
      className="cc" title="Contrast Checker" titleId="cc-title" back={back} bar={bar} panelOpen={phone && !!panel}
      data-large={large ? '' : undefined} data-from={handoff.from || undefined} data-fg-role={fgRole || undefined} data-bg-role={bgRole || undefined}
    >
      <span className="xk-probe" ref={probe} aria-hidden="true">Aa</span>
      <span className="sr-only" aria-live="polite">{`${ratioText} to 1. ${verdict.head}.`}</span>
      <FrameWork>
        <section
          ref={stage}
          className="cc-stage"
          data-scrolls={stageScrolls ? '' : undefined}
          tabIndex={stageScrolls ? 0 : undefined}
          style={{
            '--cc-fg': fg, '--cc-bg': bg, '--cc-weight': fg === '#FFFFFF' ? 360 : 400,
            '--cc-caption': contrastRatio(bg, '#000000') >= contrastRatio(bg, '#FFFFFF') ? '#000000' : '#FFFFFF',
          }}
          aria-label={`${fg} text on ${bg}, ${ratioText} to 1`}
        >
          <div className="cc-sample">
            <div className="cc-num"><div className={`cc-ratio-num${ratio >= 10 ? ' cc-ratio-num--wide' : ''}`} style={{ marginLeft: `${-DIGIT_INSET[ratioText[0]]}em` }} aria-hidden="true">{ratioShort}<i>:1</i></div></div>
            <div className="cc-sample-form">{check && <span className="cc-cap">Edges need 3:1, words 4.5:1{passes(4.5) ? '' : passes(3) ? '. Words fail' : '. Fails'}</span>}<div><span className="cc-sample-field">sam@example.com</span><span className="cc-sample-send">Send</span></div></div>
            <div className="cc-sample-large">{cap('24 px', 3)}Easy to read at a glance?</div>
            <div className="cc-sample-bold">{cap('18.66 px bold', 3)}Bold holds up at a smaller size.</div>
            <div className="cc-sample-body">{cap('16 px', 4.5)}<span className="cc-body-long">The ratio compares</span><span className="cc-body-short">Compares</span> how light two colours are.<span className="cc-body-hue"> It ignores hue.</span></div>
          </div>
        </section>
        {!phone && <FrameSide label="Contrast result">{verdictBlock}{checks}{fixList}{levelsButton}</FrameSide>}
      </FrameWork>
      {phone ? (
        panel === 'details' ? <FramePanel title={verdict.head} note={<>{ratioText}:1. {verdict.note}{roles && <span className="cc-note-roles">{roles}</span>}</>} returnTo="cc-details" onClose={() => setPanel(null)} scroll className="cc-details-panel" tools={<ToolIcon name={verdict.icon} size={20} className={`cc-panel-ico cc-tone--${verdict.tone}`} />}>{fixList}{checks}{levelsButton}</FramePanel> : <>
          <button type="button" id="cc-details" className="cc-details" aria-expanded="false" onClick={() => setPanel('details')}>
            <ToolIcon name={verdict.icon} size={20} className={`cc-tone--${verdict.tone}`} /><b><span className="cc-row-ratio">{ratioShort}:1</span> <span className="cc-row-long">{verdict.head}</span><span className="cc-row-short">{verdict.short}</span>{roles && <small>{roles}</small>}</b><span className="cc-row-more">{ratio < 4.5 && fixes.length ? 'Fix it' : 'Details'}<ToolIcon name="caret-right" size={20} /></span>
          </button>
          {panel === 'edit' ? <FramePanel title={chosenName} note={chosenRole} tools={editField} returnTo={`cc-pick-${target}`} onClose={() => setPanel(null)}>{sliders}</FramePanel> : <div className="cc-phone-actions">{picks}{copyCodes}</div>}
        </>
      ) : <FrameStrip label="Colour"><div className="cc-pick">{picks}{editField}</div>{sliders}</FrameStrip>}
      <Dialog open={startOpen} onClose={() => setStartOpen(false)} title="Start from" size="m" closeOnScrim showClose className={`cc-start-dialog tf-outline${large ? ' cc-large' : ''}`}>
        <section>
          <h3>{hasPalette ? 'Your palette' : 'Sample colours'}</h3>
          <div className="cc-targets" role="group" aria-label="Swatches change the">
            {['text', 'background'].map((side) => <button key={side} type="button" aria-pressed={target === side} onClick={() => setTarget(side)}><span className="cc-dot" style={{ background: side === 'text' ? fg : bg }} aria-hidden="true" />{side === 'text' ? 'Text' : 'Background'}{swatchName(side === 'text' ? fg : bg) && <small className="cc-pick-role">{swatchName(side === 'text' ? fg : bg)}</small>}</button>)}
          </div>
          <div className="cc-swatches" role="group" aria-label={`Palette colours for the ${target}`}>
            {swatches.map((swatch) => <button key={swatch.hex} type="button" className="cc-swatch" aria-label={`${swatch.name}, ${swatch.hex}`} aria-pressed={swatch.hex === current} onClick={() => { (target === 'text' ? setFgHex : setBgHex)(swatch.hex); setStartOpen(false) }}><span style={{ background: swatch.hex }} aria-hidden="true" /></button>)}
          </div>
        </section>
        <p className="cc-pairs-summary">{passingPairs} of {pairs.length} pairs pass AA for normal text</p>
        <p className="cc-lede">{hasPalette ? 'Choose a pair to check it.' : <>These are samples. <Link to="/create/palette">Build a palette</Link> to check your own.</>}</p>
        {pairGroups.map((group) => <section key={group.job} className="cc-pair-group">
          <h3>{group.title}</h3>{group.note && <p className="cc-lede">{group.note}</p>}
          <div className="cc-pair-grid">{group.pairs.map((p) => <button key={`${p.fg}-${p.bg}`} type="button" className="cc-pair" aria-pressed={p.fg === fg && p.bg === bg} aria-label={`Check ${p.label}, ${ratioStr(p.ratio)} to 1, ${markOf(p.ratio)}`} onClick={() => { setPair({ fg: p.fg, bg: p.bg }); setStartOpen(false) }}>
            <span className="cc-pair-chip" ref={pairRef(p.fg, p.bg)} aria-hidden="true">Aa</span><span>{p.label}<small className={`cc-tone--${toneOf(p.ratio)}`}><ToolIcon name={p.ratio >= 4.5 ? 'check-circle' : p.ratio >= 3 ? 'warning' : 'x-circle'} size={15} />{ratioStr(p.ratio)}:1 {markOf(p.ratio)}</small></span>
          </button>)}</div>
        </section>)}
      </Dialog>
      <Dialog open={levelsOpen} onClose={() => setLevelsOpen(false)} title="What the levels mean" size="m" closeOnScrim showClose className={`cc-levels-dialog tf-outline${large ? ' cc-large' : ''}`}>
        <p><strong>AA</strong> is the usual target: 4.5:1 for normal text, 3:1 for large text, icons and input borders.</p>
        <p><strong>AAA</strong> is stricter: 7:1 for normal text and 4.5:1 for large text. UI&nbsp;parts have no AAA&nbsp;level.</p>
        <p><strong>Large text</strong> starts at 24&nbsp;px, or 18.66&nbsp;px bold.</p>
        <a href="/learn/colour-contrast" target="_blank" rel="noopener">How contrast is measured<ToolIcon name="arrow-square-out" size={14} /><span className="sr-only"> (opens in a new tab)</span></a>
      </Dialog>
      {dialogOpen && <ContrastPreviewDialog fg={fg} bg={bg} ratio={ratio} initialTheme={previewTheme} paletteColors={context ? design?.palette?.colors : null} large={large} onClose={closeDialog} />}
    </ToolFrame>
  )
}
