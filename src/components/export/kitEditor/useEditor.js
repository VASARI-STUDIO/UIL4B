import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { peekKitSlots } from '../../../utils/kitEdits/slots.js'
import { cleanSlotText } from '../../../utils/kitEdits/clean.js'
import { pageCounts } from '../../../utils/kitEdits/pageCounts.js'
import { BRAND_NAME_HELP, fieldsFor, filterBrandName, pageEdited, pageName } from '../../../utils/kitEdits/editorModel.js'

// The Edit mode's shared state: what the rail, the stage and the foot all read. One place for the tab, the page on the stage, the field
// in focus, the typed drafts, undo and redo, and the one polite message the screen reader hears.
export default function useEditor({ kit, store, version, active, live, liveOk, kitEdits }) {
  const reg = peekKitSlots(kit.id)
  const ready = store.isReady(kit.id) && Boolean(reg)
  const [tab, setTab] = useState('words')
  const [pageId, setPage] = useState('')
  const [focus, setFocusState] = useState(null) // { id, label, reach }
  const [drafts, setDrafts] = useState({})
  const [say, setSay] = useState('')
  const session = useRef({ id: '', n: 0 })

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const edits = useMemo(() => store.editsFor(kit.id), [store, kit.id, version])
  const shape = liveOk ? 'project' : 'sample'
  const counts = useMemo(() => {
    if (!reg) return pageCounts(kit.id, edits, 'sample', { reg: { pages: [], slots: {} } })
    if (!liveOk) return pageCounts(kit.id, edits, 'sample', { reg })
    const live1 = new Set(live.ids || [])
    const off = new Set(edits.pages.off)
    return pageCounts(kit.id, edits, 'project', { reg, base: reg.pages.filter((id) => live1.has(id) || off.has(id)) })
  }, [reg, kit.id, edits, liveOk, live.ids])

  // The page on the stage: the one the colour names are on to begin with, and always one that is in the book.
  const home = useMemo(() => {
    if (!reg) return ''
    const f = fieldsFor(kit, reg, '', shape)
    const first = f.colours[0]?.id
    const at = first ? reg.slots[first].pages[0] : 0
    return reg.pages[at] || reg.pages[0] || ''
  }, [reg, kit, shape])
  const current = counts.ids.includes(pageId) ? pageId : counts.ids.includes(home) ? home : counts.ids[0] || home
  const setPageId = useCallback((id) => setPage(id), [])

  const fields = useMemo(() => fieldsFor(kit, reg, current, shape), [kit, reg, current, shape])
  const edited = useMemo(() => pageEdited(reg, edits, current), [reg, edits, current])
  const changedPages = useMemo(() => (reg ? counts.all.filter((id) => pageEdited(reg, edits, id)).length : 0), [reg, counts, edits])
  const kitName = kit.name
  const nameOfPage = pageName(kit, current)

  const valueOf = useCallback((id) => (Object.hasOwn(edits.text, id) ? edits.text[id] : ''), [edits])

  const setFocus = useCallback((f) => {
    setFocusState(f)
    if (f) {
      session.current = { id: f.id, n: session.current.n + 1 }
      const s = reg?.slots[f.id]
      if (s && s.pages.length && !s.pages.some((i) => reg.pages[i] === current && counts.ids.includes(reg.pages[i]))) {
        const at = s.pages.map((i) => reg.pages[i]).find((p) => counts.ids.includes(p))
        if (at) setPage(at)
      }
    }
  }, [reg, current, counts])

  // Typing: the draft is what the person sees; the store keeps it cleaned. One field focus is one undo step.
  const type = useCallback((field, raw) => {
    let next = raw
    if (field.shared === 'name') {
      const f = filterBrandName(raw)
      next = f.text
      if (f.dropped.length) setSay(`“${f.dropped[0]}” can’t be used in a brand name.`)
    }
    const cps = Array.from(next)
    if (cps.length > field.limit) { next = cps.slice(0, field.limit).join(''); if (cps.length - field.limit > 1) setSay(`Only the first ${field.limit} characters fit.`) }
    const prev = Array.from(drafts[field.id] ?? valueOf(field.id)).length
    if (Array.from(next).length === field.limit && prev < field.limit) setSay(`${field.label} is full: ${field.limit} of ${field.limit}.`)
    setDrafts((d) => ({ ...d, [field.id]: next }))
    store.setText(kit.id, field.id, next, `${kit.id}:${field.id}:${session.current.n}`)
    return next
  }, [drafts, kit.id, store, valueOf])

  const shown = useCallback((field) => {
    const d = drafts[field.id]
    const stored = valueOf(field.id)
    return d !== undefined && cleanSlotText(d, field.limit) === stored ? d : stored
  }, [drafts, valueOf])

  const resetPageWords = useCallback(() => {
    if (!reg) return
    const idx = reg.pages.indexOf(current)
    const group = `${kit.id}:reset:${current}:${Date.now()}`
    for (const id of Object.keys(edits.text)) {
      const s = reg.slots[id]
      if (s && s.brand !== 'name' && s.pages.includes(idx)) store.resetText(kit.id, id, group)
    }
    store.resetPage(kit.id, current)
    setDrafts({})
    setSay(`${nameOfPage} reset.`)
  }, [reg, current, edits, kit.id, store, nameOfPage])

  const undo = useCallback(() => { if (store.undo()) { setDrafts({}); setSay('Undone.') } }, [store])
  const redo = useCallback(() => { if (store.redo()) { setDrafts({}); setSay('Redone.') } }, [store])

  // Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z and Ctrl+Y, anywhere except inside a field (a field's own undo comes first).
  useEffect(() => {
    if (!active) return undefined
    const key = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo() } else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo() }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [active, undo, redo])

  useEffect(() => {
    if (!active) return undefined
    const on = (e) => store.onStorage(e)
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [active, store])

  return {
    reg, ready, tab, setTab, edits, counts, shape, current, setPageId, fields, edited, changedPages, nameOfPage, kitName,
    focus, setFocus, type, shown, say, setSay, undo, redo, resetPageWords, kitEdits, nameHelp: BRAND_NAME_HELP,
    canUndo: store.canUndo(), canRedo: store.canRedo(),
  }
}
