import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ToolFrame, { FrameButton, FrameSpace, FrameWork } from '../components/tool/ToolFrame'
import ToolIcon from '../components/tool/ToolIcon'
import Menu from '../components/menu/Menu'
import { menuOpenKey } from '../components/menu/menuModel'
import Dialog from '../components/overlay/Dialog'
import KitPageSheet from '../components/export/KitPageSheet'
import UIKitGuide from '../components/UIKitGuide'
import { useProject } from '../contexts/ProjectContext'
import { useAuth } from '../contexts/AuthContext'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import { useTheme } from '../contexts/ThemeContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import useMediaQuery from '../hooks/useMediaQuery'
import useRowEdge from '../components/tool-previews/semantic/useRowEdge'
import { useCloseOnBack } from '../hooks/useCloseOnBack'
import { buildTokensCss } from '../utils/designTokens'
import { documentProjectName, exportProjectName } from '../utils/projectFileName'
import { semanticPairs, stateTokens, GROUNDS } from '../utils/semanticRoleModel'
import { hexToHsl, textColorForBg } from '../utils/colors'
import { readTypedColour } from '../utils/typedColour'
import useSemanticRoles from '../components/semantic/useSemanticRoles'
import useStudioSync from '../components/semantic/useStudioSync'
import RoleEditor from '../components/semantic/RoleEditor'
import ColourPicker from '../components/semantic/ColourPicker'
import usePhoneRows from '../components/semantic/usePhoneRows'
import OrdersBoard, { Message, MessageAction } from '../components/semantic/OrdersBoard'
import { DRAW_ORDER, roleStyle } from '../components/semantic/ordersContent'
import PairsTable from '../components/semantic/PairsTable'
import ProjectPanel from '../components/semantic/ProjectPanel'
import LargeText from '../components/semantic/LargeText'
import Shortcuts from '../components/semantic/Shortcuts'
import StatusChips from '../components/semantic/StatusChips'
import useProTry from '../components/semantic/ProTry'
import { TRY_VISION, VISIONS, VisionDefs, seeAsFlag, seeAsTry, visionFilter } from '../components/semantic/SeeAs'
import { bothTry } from '../components/semantic/BothThemes'
import { INTRO, SCENES, STATE_BUNDLES, STATE_META, ROLE_IDS, HUE_CHIPS, SOURCES, presetsFor, BASE_HINT, rr } from '../components/semantic/config'
import PreviewStage from '../components/tool-previews/PreviewStage'
import SemanticScene from '../components/tool-previews/semantic/scenes'
import { roleFlag, roleLegend } from '../components/tool-previews/semantic/frame'
import '../styles/deferred/account.css'
import '../styles/deferred/colour.css'
import '../styles/deferred/tool-shell.css'
import '../styles/pages/semantic-color.css'
import '../styles/pages/semantic-large-text.css'

// Ends the sample's opening view between two rows. Its own part, so it starts when the window opens.
function RowEdge({ view, children }) {
  const box = useRef(null)
  useRowEdge(box, view)
  return <div ref={box} style={{ display: 'contents' }}>{children}</div>
}
// The sample is drawn at a width the window can show near its real size: a desktop, or a tablet.
const VIEWPORTS = { full: { width: 1280, height: 600 }, small: { width: 1120, height: 600 }, tablet: { width: 760, height: 600 } }
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const normaliseHex = (s) => /^#?[0-9a-f]{6}$/i.test(s || '') ? `#${s.replace('#', '').toUpperCase()}` : null
const radio = (id, label, checked, onSelect) => ({ id, label, role: 'menuitemradio', checked, onSelect })

function BrandColour({ value, onChange }) {
  const [draft, setDraft] = useState(null)
  // A refused entry stays in the field to be put right, until the colour itself changes.
  const [refused, setRefused] = useState(null)
  const kept = refused?.at === value ? refused : null
  const error = kept?.say || ''
  const accept = () => {
    if (draft === null) return
    const read = readTypedColour(draft)
    setDraft(null)
    if (read.hex) { onChange(read.hex.toUpperCase()); setRefused(null) }
    else setRefused({ at: value, text: draft, say: read.reason === 'transparent' ? 'Use a solid colour.' : `Not a colour. Try ${value}.` })
  }
  // Enter keeps the field, so the reason is brought into view. Leaving it does not scroll: the tap that left it has to land.
  const enter = (e) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    e.preventDefault()
    accept()
    requestAnimationFrame(() => document.getElementById('sc-brand-error')?.scrollIntoView({ block: 'nearest' }))
  }
  return <div className="sc-brand" style={{ '--sc-fill': value, '--sc-ink': textColorForBg(value) }}>
    <div><label htmlFor="sc-brand" className={error ? 'sr-only' : undefined}>Your colour</label>{error && <span id="sc-brand-error" className="sc-brand-error" role="status" data-short={error.startsWith('Not') ? 'Not a colour.' : 'Not see-through.'}><span>{error}</span></span>}<input id="sc-brand" aria-describedby={error ? 'sc-brand-error' : undefined} aria-invalid={!!error} value={draft ?? kept?.text ?? value} spellCheck={false} autoComplete="off" autoCapitalize="off" enterKeyHint="done"
      onChange={(e) => { setDraft(e.target.value); setRefused(null); const h = normaliseHex(e.target.value); if (h && /^#?[0-9a-f]{6}$/i.test(e.target.value.trim())) onChange(h) }} onBlur={accept} onKeyDown={enter} /></div>
    <ColourPicker className="sc-brand-picker" value={value} label="Pick your comparison colour"
      result={<span className="sc-picker-comparison" style={{ background: value, color: textColorForBg(value) }}>Your colour {value}</span>}
      onChange={(hex) => { setDraft(null); setRefused(null); onChange(hex.toUpperCase()) }}>
      <ToolIcon name="pencil-simple" size={20} />
    </ColourPicker>
  </div>
}

export default function ColorStudio({ onCopy, toast }) {
  const { design, setPalette, setStates, setTints, setGradient, canSaveProjects, projects } = useProject()
  const { user } = useAuth()
  const { requireLogin } = useLoginPrompt()
  const { theme } = useTheme()
  const navigate = useNavigate()
  const phone = useMediaQuery('(max-width: 767px)')
  // Here the tab bar steps aside (semantic-color.css), and it holds the only link to the dashboard at this width.
  const sideways = useMediaQuery('(min-width: 540px) and (max-width: 767px) and (max-height: 479px)')
  const touch = useMediaQuery('(pointer: coarse)')
  const wide = useMediaQuery('(min-width: 1000px)')
  const roomy = useMediaQuery('(min-width: 1280px)')
  const tiny = useMediaQuery('(max-width: 359px)')
  const api = useSemanticRoles(design, setStates)
  useStudioSync({ design, setPalette, setTints, setGradient })
  const [initial] = useState(api.snapshot)
  const [initialCodes] = useState(() => DRAW_ORDER.map(api.baseOf))
  const [brand, setBrand] = useState(() => normaliseHex(design?.palette?.base) || '#2563EB')
  const [pickedMode, setPickedMode] = useState(null)
  const mode = pickedMode || (theme === 'dark' ? 'dark' : 'light')
  const [editing, setEditing] = useState(null)
  const editorOpener = useRef(null)
  const [menu, setMenu] = useState(null)
  const [windowId, setWindowId] = useState(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [projectPanel, setProjectPanel] = useState(null)
  const [sceneId, setSceneId] = useState('app')
  const [previewMode, setPreviewMode] = useState(null)
  const [previewRoles, setPreviewRoles] = useState(false)
  const [detailsRole, setDetailsRole] = useState('error')
  const [history, setHistory] = useState({ past: [], future: [], key: '', at: 0 })
  const [resetAction, setResetAction] = useState(null)
  const [panelRight, setPanelRight] = useState(16)
  const [pendingChange, setPendingChange] = useState(null)
  const shortcuts = useRef(null)
  const messageOpener = useRef(null)
  const clearResetMessage = () => setResetAction(null)
  const copy = (value, message) => { clearResetMessage(); if (!message) return onCopy?.(value); return onCopy?.(value, { quiet: true })?.then?.((ok) => { if (ok) toast?.(message, 'success') }) }
  const snapshot = () => ({ ...api.snapshot(), brand })
  const remember = (before, key = '') => {
    clearResetMessage()
    setHistory((h) => {
      const at = Date.now()
      return { past: key && key === h.key && at - h.at < 1000 ? h.past : [...h.past, before].slice(-100), future: [], key, at }
    })
  }
  const change = (fn, key = '', reset = false) => { setPendingChange({ before: snapshot(), key, reset }); return fn() }
  useLayoutEffect(() => {
    const pending = pendingChange
    if (!pending) return
    setPendingChange(null)
    if (pending && JSON.stringify(pending.before) !== JSON.stringify(snapshot())) {
      remember(pending.before, pending.key)
      if (pending.reset) {
        const onAction = () => shortcuts.current.undo()
        setResetAction(() => onAction)
      }
    }
  }, [pendingChange, api, brand]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!resetAction) return undefined
    const timer = setTimeout(() => { if (!document.activeElement.closest('.sc-reset-message')) setResetAction(null) }, 6000)
    return () => clearTimeout(timer)
  }, [resetAction])
  useEffect(() => {
    const rememberFocus = (e) => { if (e.target.closest('.sc.tf')) messageOpener.current = e.target }
    const returnFocus = (e) => {
      if (!e.target.closest('.toast-x, .toast-action, .sc-message-undo, .sc-message-close')) return
      requestAnimationFrame(() => {
        if (document.activeElement === document.body || document.activeElement.closest('.toast, .sc-reset-message')) (messageOpener.current?.isConnected ? messageOpener.current : document.getElementById('sc-edit-error'))?.focus({ preventScroll: true })
      })
    }
    document.addEventListener('focusin', rememberFocus)
    document.addEventListener('click', returnFocus, true)
    return () => { document.removeEventListener('focusin', rememberFocus); document.removeEventListener('click', returnFocus, true) }
  }, [])
  const restore = (s) => { api.restore(s); setBrand(s.brand) }
  const undo = () => {
    if (!history.past.length) return
    clearResetMessage()
    restore(history.past[history.past.length - 1])
    setHistory({ past: history.past.slice(0, -1), future: [snapshot(), ...history.future], key: '', at: 0 })
  }
  const redo = () => {
    if (!history.future.length) return
    clearResetMessage()
    restore(history.future[0])
    setHistory({ past: [...history.past, snapshot()], future: history.future.slice(1), key: '', at: 0 })
  }
  const editApi = { ...api,
    applyHex: (r, raw) => normaliseHex(raw) === api.baseOf(r) ? api.baseOf(r) : change(() => api.applyHex(r, raw), `code-${r}`),
    restoreRole: (r, value) => change(() => api.restoreRole(r, value), `hue-${r}`),
  }
  const closeEditor = useCallback(() => {
    setEditing(null)
    requestAnimationFrame(() => { const opener = editorOpener.current; (opener?.isConnected ? opener : document.getElementById(`sc-edit-${opener?.dataset?.role || 'error'}`))?.focus({ preventScroll: true }) })
  }, [])
  useCloseOnBack(!!editing, closeEditor)
  useCloseOnBack(!!menu && !phone, () => { const anchor = menu?.anchor; setMenu(null); requestAnimationFrame(() => anchor?.focus({ preventScroll: true })) })
  useEffect(() => {
    if (!menu) return undefined
    const anchor = menu.anchor
    return () => { setTimeout(() => { if (document.activeElement === document.body && anchor?.isConnected) anchor.focus({ preventScroll: true }) }, 180) }
  }, [menu])
  const edit = (r, opener) => {
    if (r === editing) { closeEditor(); return }
    editorOpener.current = opener || document.getElementById(`sc-edit-${r}`)
    setEditing(r)
  }
  useEffect(() => {
    if (!editing) return undefined
    const onEscape = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role="dialog"], [role="menu"]')) { e.preventDefault(); closeEditor() } }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [editing, closeEditor])
  useEffect(() => { shortcuts.current = { undo, redo } })
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.target.closest('input, textarea, select, [contenteditable="true"]') || document.querySelector('[role="dialog"], [role="menu"]')) return
      const key = e.key.toLowerCase()
      const redoKey = key === 'y' && e.ctrlKey && !e.metaKey && !e.shiftKey
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (key === 'z' || redoKey)) { e.preventDefault(); shortcuts.current[e.shiftKey || redoKey ? 'redo' : 'undo']() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    const focusRole = (e) => {
      const r = e.detail
      if (!ROLE_IDS.includes(r)) return
      setWindowId(null); editorOpener.current = document.getElementById(`sc-edit-${r}`); setEditing(r)
      requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`sc-hue-${r}`)?.focus()))
    }
    window.addEventListener('stc:focus-role', focusRole)
    return () => window.removeEventListener('stc:focus-role', focusRole)
  }, [])

  const pairs = useMemo(() => Object.fromEntries(['light', 'dark'].map((m) => {
    const measured = semanticPairs(api.live, m)
    return [m, DRAW_ORDER.map((r) => measured.find((p) => p.role === r))]
  })), [api.live])
  const tokens = useMemo(() => ({ light: stateTokens(api.live, 'light'), dark: stateTokens(api.live, 'dark') }), [api.live])
  const [vision, setVision] = useState('typical')
  const [compare, setCompare] = useState(false)
  const [trialing, setTrialing] = useState(false)
  const snapRef = useRef(null)
  const rows = usePhoneRows(phone && editing)
  const { isPro: proUser, tryPro, popup } = useProTry()
  const entitled = proUser || trialing
  const shownVision = entitled ? vision : 'typical'
  const shownBoth = entitled && compare
  const [wasEntitled, setWasEntitled] = useState(entitled)
  if (wasEntitled !== entitled) {
    setWasEntitled(entitled)
    if (!entitled) { setVision('typical'); setCompare(false) }
  }
  const rollBack = useCallback(() => {
    const snap = snapRef.current; snapRef.current = null
    if (snap) { setVision(snap.vision); setCompare(snap.both) }
    setTrialing(false)
  }, [])
  const startTrial = () => { if (!snapRef.current) snapRef.current = { vision: shownVision, both: shownBoth }; setTrialing(true) }
  const tryVision = () => { startTrial(); setVision(TRY_VISION); tryPro(seeAsTry({ live: api.live, mode }), rollBack) }
  const tryBoth = () => { startTrial(); setCompare(true); tryPro(bothTry({ live: api.live }), rollBack) }
  const filter = visionFilter(shownVision)
  const shownModes = shownBoth ? ['light', 'dark'] : [mode]
  const flag = seeAsFlag({ live: api.live, mode, both: shownBoth, vision: shownVision })
  const failures = ['light', 'dark'].reduce((n, m) => n + pairs[m].reduce((sum, r) => sum + r.failing, 0), 0)
  // A status colour that sits on your colour's hue can be taken for it, so the line says so.
  const [brandHue, brandSat] = hexToHsl(brand)
  const apart = (r) => { const d = Math.abs(hexToHsl(api.baseOf(r))[0] - brandHue) % 360; return Math.min(d, 360 - d) }
  const near = brandSat < 12 ? null : DRAW_ORDER.filter((r) => apart(r) <= 15).sort((a, b) => apart(a) - apart(b))[0]
  const summary = flag?.text || (failures ? `${failures} text pairs to check. Open Text pairs.` : near ? `${phone ? 'Easy' : 'All four are easy'} to read. ${STATE_META[near].label} is close to your colour.` : 'All four are easy to read, in light and dark.')
  const summaryLine = <p className={flag ? 'sc-summary' : 'sc-summary sc-summary--short'} role="status" style={{ '--sc-fill': brand, '--sc-ink': textColorForBg(brand) }}><span>{!flag && !failures && near ? <>{phone ? 'Easy' : 'All four are easy'} to read. <button type="button" className="sc-vision-off" onClick={(e) => edit(near, e.currentTarget)}>{STATE_META[near].label}</button> is close to your colour.</> : summary}{flag && !trialing && <> <button type="button" className="sc-vision-off" onClick={() => setVision('typical')}>Turn off</button></>}</span></p>
  const { isPro } = useSubscription() || {}
  const tokensCSS = useMemo(() => buildTokensCss(design, { projectName: documentProjectName(exportProjectName({ projects, design })), watermark: !isPro, scope: 'semantic', modes: true }), [design, projects, isPro])
  const copyCss = () => copy(tokensCSS, 'CSS copied')
  const openMenu = (id, e, r) => {
    const anchor = e.currentTarget
    const keyboard = e.detail === 0 || !!e.key
    setMenu((m) => m?.id === id && m?.role === r ? null : { id, role: r, anchor, keyboard })
  }
  const menuKeys = (id, r) => (e) => { const at = menuOpenKey(e); if (at) { e.preventDefault(); openMenu(id, e, r) } }
  const subMenu = (id, r) => setMenu({ ...menu, id, role: r || menu?.role, keyboard: true })
  // Save and Open sit under the button that opened them.
  const placePanel = () => { const at = menu?.anchor?.getBoundingClientRect(); setPanelRight(at ? Math.round(window.innerWidth - at.right) : 16) }
  const saveProject = async () => {
    placePanel()
    if (canSaveProjects) { setProjectPanel('save'); return }
    if (await requireLogin('save these colours to a project', { free: true, signup: true })) setProjectPanel('save')
  }
  // A row that opens another menu carries an arrow.
  const opens = (value) => <span className="sc-row-opens">{value}<ToolIcon name="caret-right" size={14} /></span>
  const saveItems = [
    { id: 'codes', label: 'Copy the four hex codes', onSelect: () => copy(DRAW_ORDER.map((r) => `${STATE_META[r].label} ${api.baseOf(r)}`).join('\n'), 'Four codes copied') },
    { id: 'download', label: 'Download status colours page', onSelect: () => setExportOpen(true) },
    ...(canSaveProjects || !user ? [{ id: 'save', label: 'Save to a project', onSelect: saveProject }] : []),
    ...(canSaveProjects || projects.length > 0 ? ['sep', { id: 'open', label: 'Open a project', onSelect: () => { placePanel(); setProjectPanel('open') } }] : []),
  ]
  const mainItems = [
    ...(phone ? [{ id: 'preview', label: 'Preview', onSelect: () => { setPreviewMode(mode); setWindowId('preview') } }, { id: 'from', label: 'Start from', value: opens(), onSelect: () => subMenu('start') }] : []),
    ...((!wide && !phone) || (phone && editing) ? [{ id: 'pairs', label: 'Text pairs', onSelect: () => setWindowId('pairs') }] : []),
    { id: 'both', label: 'Both themes', pro: !proUser, ...(!proUser ? {} : phone ? { value: shownBoth ? 'On' : 'Off' } : { role: 'menuitemcheckbox', checked: shownBoth }), onSelect: () => proUser ? setCompare(!compare) : tryBoth() },
    { id: 'vision', label: 'See as colour-blind', value: proUser ? opens(shownVision === 'typical' ? undefined : VISIONS.find((v) => v.id === shownVision)?.label) : undefined, pro: !proUser, onSelect: () => proUser ? subMenu('vision') : tryVision() },
    { id: 'base', label: 'Base step', value: opens(api.baseStep), onSelect: () => subMenu('base') },
    ...(phone && editing ? [{ id: 'save', label: 'Save or share', value: opens(), onSelect: () => subMenu('save') }, { id: 'css', label: 'Copy CSS', onSelect: copyCss }] : []),
    'sep',
    { id: 'roles', label: 'Show roles in Preview', onSelect: () => {
      setPreviewRoles(false); setPreviewMode(mode); setWindowId('preview')
      // The outlines are measured, so they wait until the window has stopped opening.
      setTimeout(() => Promise.allSettled((document.querySelector('.sc-preview-dialog')?.getAnimations({ subtree: true }) || []).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)).then(() => setPreviewRoles(true)), 60)
    } },
    { id: 'reset', label: 'Reset all four', disabled: api.isDefault, onSelect: () => change(api.resetAll, '', true) },
    ...(phone && touch ? [] : [{ id: 'shortcuts', label: 'Keyboard shortcuts', onSelect: () => setWindowId('shortcuts') }]),
    { id: 'about', label: 'About this page', onSelect: () => setWindowId('about') },
    ...(sideways ? [{ id: 'dashboard', label: 'Go to your dashboard', onSelect: () => navigate('/projects') }] : []),
  ]
  const set = (name, codes) => <span className="sc-set"><span>{name}</span><span className="sc-set-dots" aria-hidden="true">{codes.map((hex, i) => <i key={DRAW_ORDER[i]} style={{ background: hex }} />)}</span></span>
  const startItems = [
    { id: 'current', label: set('Your current colours', initialCodes), onSelect: () => change(() => api.restore(initial)) },
    ...STATE_BUNDLES.map((b, i) => radio(b.name, set(b.name, DRAW_ORDER.map((r) => presetsFor(r, api.infoHue)[r === 'info' && api.infoHue === 'purple' ? b.purple : b.config[r]].shades[api.baseIdx])), api.activeBundle === i, () => change(() => api.pickBundle(i)))),
  ]
  const role = menu?.role || editing || 'error'
  const roleItems = [
    ...(!phone && editing !== role ? [{ id: 'change', label: 'Edit colour', onSelect: () => edit(role) }] : []),
    ...(phone ? [{ id: 'copy', label: `Copy ${api.baseOf(role)}`, onSelect: () => copy(api.baseOf(role)) }] : []),
    { id: 'ramp', label: 'Copy all shades', onSelect: () => copy(api.rampCss(role)) },
    { id: 'hues', label: 'Choose a hue', value: opens(), onSelect: () => subMenu('hues', role) },
    { id: 'source', label: 'Source', value: opens(), onSelect: () => subMenu('source', role) },
    { id: 'details', label: 'Details', onSelect: () => { setDetailsRole(role); setWindowId('details') } },
    { id: 'reset', label: 'Reset this colour', disabled: api.isDefaultRole(role), onSelect: () => change(() => api.resetRole(role)) },
  ]
  const ownSource = !api.isCustom(role) && !SOURCES.some((s) => api.sourceOn(role, s.sel))
  const lists = {
    main: mainItems, start: startItems, save: saveItems, role: roleItems,
    base: [...['400', '500', '600'].map((s) => radio(s, s, api.baseStep === s, () => change(() => api.setBaseStep(s)))), { type: 'note', text: <>{BASE_HINT} <span style={{ whiteSpace: 'nowrap' }}>--color-success</span>. It also changes the shade you see here.</> }],
    vision: VISIONS.map((v) => radio(v.id, v.label, shownVision === v.id, () => setVision(v.id))),
    hues: HUE_CHIPS[role].map((chip) => ({ ...radio(chip.name, chip.name, api.chipOn(role, chip), () => change(() => api.pickChip(role, chip))), chip: presetsFor(role, chip.hue || api.infoHue)[chip.sel].shades[api.baseIdx] })),
    source: [radio('own', 'UI L4B', ownSource, () => { if (!ownSource) change(() => api.resetRole(role)) }), ...SOURCES.map((s) => radio(s.name, s.name, api.sourceOn(role, s.sel), () => change(() => api.pickSource(role, s.sel)))), radio('custom', 'Custom', api.isCustom(role), () => change(() => api.pickCustom(role)))],
  }
  const menuNames = { main: 'More', start: 'Start from', save: 'Save or share', role: `More for ${STATE_META[role].label}`, base: 'Base step', vision: 'See as colour-blind', roles: 'Show roles', hues: `${STATE_META[role].label} hue`, source: `${STATE_META[role].label} source` }
  const menuButton = (id, label, props = {}) => <FrameButton aria-haspopup="menu" aria-expanded={menu?.id === id} onClick={(e) => openMenu(id, e)} onKeyDown={menuKeys(id)} {...props}>{label}</FrameButton>
  const saveButton = (outlined) => menuButton('save', 'Save or share', { kind: outlined ? 'out' : 'plain' })
  const bar = <>
    <div className="sc-theme" role="group" aria-label="Theme shown">{['light', 'dark'].map((m) => <FrameButton key={m} aria-pressed={shownBoth || mode === m} onClick={() => { setPickedMode(m); setCompare(false) }}>{cap(m)}</FrameButton>)}</div>
    {!phone && menuButton('start', <><span className="sc-start-label">Start from</span><span className="sc-start-value">{api.activeBundle >= 0 ? STATE_BUNDLES[api.activeBundle].name : 'Custom'}</span><ToolIcon name="caret-down" size={14} /></>)}
    <FrameButton icon="arrow-counter-clockwise" aria-label="Undo" title="Undo (Ctrl+Z)" aria-disabled={!history.past.length} onClick={undo} />
    <FrameButton icon="arrow-clockwise" aria-label="Redo" title="Redo (Ctrl+Shift+Z or Ctrl+Y)" aria-disabled={!history.future.length} onClick={redo} />
    <FrameSpace />
    {!phone && <>{wide && <FrameButton onClick={() => setWindowId('pairs')} aria-haspopup="dialog">Text pairs</FrameButton>}{saveButton(false)}</>}
    {menuButton('main', null, { icon: 'dots-three', 'aria-label': 'More' })}
    {!phone && <><FrameButton kind="out" aria-haspopup="dialog" onClick={() => { setPreviewMode(mode); setWindowId('preview') }}>Preview</FrameButton><FrameButton kind={projectPanel ? 'out' : 'fill'} onClick={copyCss}>Copy CSS</FrameButton></>}
  </>
  // An open colour menu outlines the colour it belongs to.
  const outlined = (['role', 'hues', 'source'].includes(menu?.id) && menu.role) || editing
  const editor = editing && <RoleEditor key={editing} role={editing} api={editApi} summary={summary} menuOpen={!!menu && menu.role === editing} onMore={(e) => openMenu('role', e, editing)} onDone={closeEditor}
    result={<span className={`sc-picker-result sc-picker-result--${editing}`} style={{ ...roleStyle(tokens[mode][editing]), '--sc-body': mode === 'dark' ? '#F1F0EC' : '#121418' }}><Message role={editing} short /></span>} />
  const pMode = previewMode || mode
  // On a phone the open colour comes first, in the page as on the screen.
  const rowOrder = editing ? [editing, ...DRAW_ORDER.filter((r) => r !== editing)] : DRAW_ORDER
  const inkLine = (t) => `${t.rest.ink === '#FFFFFF' ? 'White' : 'Black'} text ${rr(t.rest.ratio)} ${t.rest.ratio >= 7 ? 'AAA' : t.rest.ratio >= 4.5 ? 'AA' : 'Fail'}`
  const legend = roleLegend(pairs[pMode], tokens[pMode], api.baseOf)
  const scene = SCENES.find((s) => s.id === sceneId)

  return <ToolFrame title="Semantic Colour" titleId="stc-title" className="stc sc" bar={bar} panelOpen={phone && !!editing} data-both={shownBoth ? '' : undefined}>
    <VisionDefs />
    <FrameWork ref={rows} className={phone ? 'sc-rows' : 'sc-board'} data-focus={editing || undefined} style={{ filter }}>
      {phone ? rowOrder.map((r) => <button type="button" key={r} id={`sc-edit-${r}`} data-role={r} className="sc-phone-role" aria-description={`Change ${STATE_META[r].label}`} aria-pressed={editing === r} onClick={(e) => edit(r, e.currentTarget)}>
        <span className="sc-phone-code" style={roleStyle(tokens[mode][r])}><span>{STATE_META[r].label}</span><span>{api.baseOf(r)}</span><ToolIcon name="pencil-simple" size={14} />{editing === r && <><small className="sc-phone-ratio">{inkLine(tokens[mode][r])}</small><span className="sc-all-four"><ToolIcon name="squares-four" size={18} />All four</span></>}</span>
        <span className="sc-phone-halves">{shownModes.map((m) => <span key={m} className="sc-phone-half" style={{ ...roleStyle(tokens[m][r]), '--sc-page': GROUNDS[m], '--sc-body': m === 'dark' ? '#F1F0EC' : '#121418' }}>
          <span className="sc-phone-message"><Message role={r} short={editing !== r || shownBoth} compact={shownBoth} />{editing === r && !shownBoth && <span className="sc-phone-action"><MessageAction role={r} /></span>}{shownBoth && <small className="sc-phone-mode">{cap(m)}</small>}</span>
        </span>)}</span>
      </button>) : <>
        <div className="sc-colours">{DRAW_ORDER.map((r) => <section key={r} className="sc-colour" data-selected={outlined === r ? '' : undefined} aria-label={STATE_META[r].label}>
          {/* The fill and its label are the same in light and dark, so one band serves both. */}
          {[mode].map((m) => { const t = tokens[m][r]; return <div key={m} className="sc-colour-half" style={roleStyle(t)}>
            <div className="sc-colour-head"><button type="button" id={`sc-edit-${r}`} data-role={r} className="sc-colour-name" aria-pressed={editing === r} onClick={(e) => edit(r, e.currentTarget)}>{STATE_META[r].label}</button>
              {editing !== r && <button type="button" className="sc-role-more" aria-label={`More for ${STATE_META[r].label}`} aria-haspopup="menu" aria-expanded={menu?.id === 'role' && menu?.role === r} onClick={(e) => openMenu('role', e, r)} onKeyDown={menuKeys('role', r)}><ToolIcon name="dots-three" size={20} /></button>}
            </div>
            <div className="sc-colour-foot"><button type="button" className="sc-copy-code" aria-label={`Copy ${api.baseOf(r)}`} onClick={() => copy(api.baseOf(r))}>{api.baseOf(r)}<ToolIcon name="copy" size={16} /></button><span className="sc-colour-ratio">{inkLine(t)}</span></div>
            {editing === r && <>
              <dl className="sc-uses">{[['Message background', t.wash], ['Message text', t.text], ['Buttons and bars', t.rest.fill]].map(([name, hex]) => <div key={name}><dt><i style={{ background: hex }} />{name}</dt><dd>{hex.toUpperCase()}</dd></div>)}</dl>
              <button type="button" className="sc-all-four" onClick={closeEditor}><ToolIcon name="squares-four" size={18} />All four</button>
            </>}
          </div> })}
        </section>)}</div>
        <div className="sc-screens">{shownModes.map((m) => <OrdersBoard key={m} tokens={tokens[m]} mode={m} brand={brand} onEdit={edit} focus={editing} />)}</div>
      </>}
    </FrameWork>
    {resetAction && <div className="sc-reset-message" role="status"><span>Colours reset</span><FrameButton className="sc-message-undo" onClick={resetAction}>Undo</FrameButton><FrameButton className="sc-message-close" icon="x" aria-label="Dismiss" onClick={clearResetMessage} /></div>}
    <div className={`sc-bottom${editing ? ' sc-bottom--edit' : ''}`} style={{ '--sc-fill': brand, '--sc-ink': textColorForBg(brand) }}>
      <BrandColour value={brand} onChange={(hex) => { if (hex !== brand) change(() => setBrand(hex), 'brand') }} />
      {!phone && (editor || summaryLine)}
    </div>
    {phone && (editing ? <section className="sc-phone-editor" aria-label={`Change ${STATE_META[editing].label}`}>{editor}</section> : <>{summaryLine}<div className="sc-phone-actions"><FrameButton aria-haspopup="dialog" onClick={() => setWindowId('pairs')}>Text pairs</FrameButton>{saveButton(true)}<FrameButton kind="fill" onClick={copyCss}>Copy CSS</FrameButton></div></>)}
    {/* eslint-disable-next-line react-hooks/refs -- the anchor is an element kept in state, not a ref */}
    <Menu key={`${menu?.id}-${menu?.role || ''}`} open={!!menu} onClose={() => setMenu(null)} anchor={menu?.anchor} label={menuNames[menu?.id] || 'More'} head={menu && (['base', 'vision', 'role', 'hues', 'source'].includes(menu.id) || (phone && menu.id === 'start')) ? { title: menu.id === 'role' ? STATE_META[role].label : menuNames[menu.id] } : null} items={lists[menu?.id] || []} viaKeyboard={menu?.keyboard} width={menu?.id === 'start' ? 320 : 260} className="sc-menu" />
    <Dialog open={windowId === 'pairs'} onClose={() => setWindowId(null)} title="Text pairs" size="l" closeOnScrim showClose className="stc sc-pairs-dialog"><PairsTable light={pairs.light} dark={pairs.dark} mode={mode} baseOf={api.baseOf} phone={phone} /></Dialog>
    <Dialog open={windowId === 'preview'} onClose={() => setWindowId(null)} title="Preview" size="l" closeOnScrim className="stc sc-preview-dialog">
      <RowEdge view={`${sceneId} ${phone} ${wide} ${roomy} ${pMode} ${previewRoles}`}><PreviewStage title="Preview" onClose={() => setWindowId(null)} layout={phone ? 'phone' : 'tabs'} scenes={SCENES} sceneId={sceneId} sceneName={scene.name} onScene={setSceneId} theme={pMode} onTheme={setPreviewMode} checkLabel="Show roles" check={previewRoles} onCheckChange={setPreviewRoles} legendFold traceNamed legendTitle={phone ? 'Roles' : undefined} legend={shownBoth ? [] : legend}
        flag={seeAsFlag({ live: api.live, mode: pMode, both: shownBoth, vision: shownVision }) || roleFlag(pairs[pMode], pMode)}
        panes={(shownBoth ? ['light', 'dark'] : [pMode]).map((m) => ({ key: shownBoth ? m : 'light', label: shownBoth ? cap(m) : undefined, node: <SemanticScene live={api.live} mode={m} scene={sceneId} filter={filter} phone={phone} brand={brand} /> }))} viewport={phone ? { width: tiny ? 320 : 360, height: 200 } : VIEWPORTS[shownBoth ? 'tablet' : roomy ? 'full' : wide ? 'small' : 'tablet']} /></RowEdge>
    </Dialog>
    <Dialog open={windowId === 'details'} onClose={() => setWindowId(null)} title={`${STATE_META[detailsRole].label} details`} size="m" closeOnScrim showClose className="stc sc-info-dialog"><p>{{ error: 'Error is for things that failed or cannot continue.', warning: 'Warning is for things that need attention before continuing.', success: 'Success is for things that are complete or ready.', info: 'Information is for things to know or work in progress.' }[detailsRole]}</p>{['light', 'dark'].map((m) => { const measured = pairs[m].find((p) => p.role === detailsRole); return <section key={m}><h3>{cap(m)} · Base {api.baseStep}</h3>{measured.measurable ? <StatusChips pairs={measured.pairs} fillStep={api.baseStep} /> : <p>Could not measure this ramp. Check the hex.</p>}</section> })}</Dialog>
    <Dialog open={windowId === 'shortcuts'} onClose={() => setWindowId(null)} title="Keyboard shortcuts" size="m" closeOnScrim showClose className="sc-info-dialog"><Shortcuts /></Dialog>
    <Dialog open={windowId === 'about'} onClose={() => setWindowId(null)} title="About this page" size="m" closeOnScrim showClose className="sc-info-dialog"><p>{INTRO}</p><p>Paste a colour and we use its hue, kept close to its role, so an error still looks like an error.</p><p>Your colour is only there to compare. Changing it never changes the four colours or your saved palette.</p><p>Base step picks the shade you see, and the one that gets the plain name in the CSS, such as <span className="sc-nobreak">--color-success</span>. Light and dark share the same shades.</p><p>The orders page is a sample. Preview has three more: App screen, Form and States.</p></Dialog>
    {projectPanel && <ProjectPanel mode={projectPanel} right={panelRight} toast={toast} onSaveInstead={saveProject} onClose={() => setProjectPanel(null)} />}
    <LargeText editing={editing} phone={phone} />
    {exportOpen && <KitPageSheet tool="semantic" design={design} swatches={DRAW_ORDER.map(api.baseOf)} projectName={exportProjectName({ projects, design })} onClose={() => setExportOpen(false)} />}
    {popup}
    <UIKitGuide step="semantic" />
  </ToolFrame>
}
