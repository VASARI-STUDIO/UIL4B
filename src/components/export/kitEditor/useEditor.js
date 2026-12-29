import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { peekKitSlots } from '../../../utils/kitEdits/slots.js'
import { nextBook } from '../../../utils/kitEdits/thumbs.js'
import { kitJobs, matchFields } from '../../../utils/kitEdits/kitJobs.js'
import { editedPages, pageCounts } from '../../../utils/kitEdits/pageCounts.js'
import { fullIndexFor, needsWords as needsWordsOf, reorder } from '../../../utils/kitEdits/pagesModel.js'
import { BRAND_NAME_HELP, colourWait, drawnColours, editFor, fieldValue, fieldsFor, filterBrandName, liveDefault, pageEdited, pageName } from '../../../utils/kitEdits/editorModel.js'

// The Edit mode's shared state: what the rail, the stage and the foot all read. One place for the tab, the page on the stage, the field
// in focus, the typed drafts, undo and redo, and the one polite message the screen reader hears.
export default function useEditor({ kit, store, version, active, live, liveOk, settled, wantLive, own, ownName, kitEdits, size, design, owner }) {
  const reg = peekKitSlots(kit.id)
  const ready = store.isReady(kit.id) && Boolean(reg)
  const [tab, setTab] = useState('words')
  const [pageId, setPage] = useState('')
  const [focus, setFocusState] = useState(null) // { id, label, reach }
  const [drafts, setDrafts] = useState({})
  const [say, setSay] = useState('')
  const [wiped, setWiped] = useState(null) // the last reset, for its message and Undo: { kit, msg, steps, after }
  // The same message again (a second Undo) still has to be heard, so it differs by a trailing space.
  const announce = useCallback((m) => setSay((was) => (was === m ? `${m}\u00a0` : m)), [])
  const [badName, setBadName] = useState(false) // the last typing in the brand name had a character it can't hold
  const [marked, setMarked] = useState([]) // pages a "Shows on" link asked the Pages tab to mark
  const [swatches, setSwatches] = useState({}) // slot id -> hex, as the page draws it (reported by the frame)
  const [defs, setDefs] = useState({ key: '', map: {} }) // slot id -> the words the page drew before any edit (first seen, per kit and shape)
  const session = useRef({ id: '', n: 0 })
  // The books the page pictures are drawn from (thumbs.js), per kit and page size.
  const bookKey = `${kit.id}|${size}`
  const [held, setHeld] = useState(null)
  useEffect(() => { setHeld((prev) => nextBook(prev, bookKey, liveOk ? live : null)) }, [bookKey, liveOk, live.html, live.count, live.ids]) // eslint-disable-line react-hooks/exhaustive-deps
  const book = held?.key === bookKey ? held : null
  // What one account typed and drew goes when it does. Words typed before a log-in stay.
  const [whose, setWhose] = useState(owner)
  if (whose !== owner) {
    setWhose(owner)
    if (whose) { setDrafts({}); setWiped(null); setSwatches({}); setDefs({ key: '', map: {} }); setHeld(null); setFocusState(null); setSay('') }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const edits = useMemo(() => store.editsFor(kit.id), [store, kit.id, version])
  // A redraw, or one that failed, keeps the last book's pages and words: only a kit or page size not drawn yet falls back to the sample.
  const bookIds = liveOk ? live.ids : own && book ? book.ids : null
  const shape = bookIds ? 'project' : 'sample'
  // Pages that have been off since that book was drawn: one turned on again is in the book before the redraw says so.
  const [offs, setOffs] = useState({ kit: '', ids: [] })
  const wereOff = offs.kit === kit.id ? offs.ids : edits.pages.off
  if (offs.kit !== kit.id || edits.pages.off.some((id) => !wereOff.includes(id))) setOffs({ kit: kit.id, ids: [...new Set([...wereOff, ...edits.pages.off])] })
  const defKey = `${kit.id}|${shape}`
  const editedText = useRef(edits.text)
  useEffect(() => { editedText.current = edits.text }, [edits])
  const counts = useMemo(() => {
    if (!reg) return pageCounts(kit.id, edits, 'sample', { reg: { pages: [], slots: {} } })
    if (!bookIds) return pageCounts(kit.id, edits, 'sample', { reg })
    const live1 = new Set(bookIds)
    const off = new Set(liveOk && settled ? edits.pages.off : [...edits.pages.off, ...wereOff])
    return pageCounts(kit.id, edits, 'project', { reg, base: reg.pages.filter((id) => live1.has(id) || off.has(id)) })
  }, [reg, kit.id, edits, liveOk, settled, bookIds, wereOff])

  // The page on the stage: the one the colour names are on to begin with, and always one that is in the book.
  const home = useMemo(() => {
    if (!reg) return ''
    const f = fieldsFor(kit, reg, '', shape)
    const first = f.colours[0]?.id
    const at = first ? reg.slots[first].pages[0] : 0
    return reg.pages[at] || reg.pages[0] || ''
  }, [reg, kit, shape])
  const needs = useMemo(() => (reg ? needsWordsOf(reg.pages, counts.all) : []), [reg, counts])
  const known = (id) => counts.all.includes(id) || needs.includes(id)
  const current = known(pageId) && pageId ? pageId : counts.ids.includes(home) ? home : counts.ids[0] || home
  const setPageId = useCallback((id) => setPage(id), [])

  const allFields = useMemo(() => fieldsFor(kit, reg, current, shape), [kit, reg, current, shape])
  const edited = useMemo(() => pageEdited(reg, edits, current), [reg, edits, current])
  const changedPages = useMemo(() => (reg ? counts.all.filter((id) => pageEdited(reg, edits, id)).length : 0), [reg, counts, edits])
  const kitName = kit.name
  const nameOfPage = pageName(kit, current)
  const offNow = edits.pages.off.includes(current)
  const inBook = counts.ids.includes(current)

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
      setBadName(f.dropped.length > 0)
      if (f.dropped.length) setSay(`“${f.dropped[0]}” can’t be used in a brand name.`)
    }
    const cps = Array.from(next)
    if (cps.length > field.limit) { next = cps.slice(0, field.limit).join(''); if (cps.length - field.limit > 1) setSay(`Only the first ${field.limit} characters fit.`) }
    const prev = Array.from(drafts[field.id] ?? valueOf(field.id)).length
    if (Array.from(next).length === field.limit && prev < field.limit) setSay(`${field.label} is full: ${field.limit} of ${field.limit}.`)
    setDrafts((d) => ({ ...d, [field.id]: next }))
    store.setText(kit.id, field.id, editFor(next, field.word, field.limit), `${kit.id}:${field.id}:${session.current.n}`)
    return next
  }, [drafts, kit.id, store, valueOf])

  const shown = useCallback((field) => fieldValue(drafts[field.id], valueOf(field.id), field.word, field.limit), [drafts, valueOf])
  // A field left empty takes the kit's word again.
  const leave = useCallback((field) => setDrafts((d) => {
    if (d[field.id] !== '') return d
    const next = { ...d }
    delete next[field.id]
    return next
  }), [])

  // One field back to the kit's word, as its own undo step.
  const putBackName = useCallback((field) => {
    store.resetText(kit.id, field.id, `${kit.id}:${field.id}:back:${Date.now()}`)
    setDrafts((d) => { const next = { ...d }; delete next[field.id]; return next })
  }, [kit.id, store])

  const resetPageWords = useCallback(() => {
    if (!reg) return
    const idx = reg.pages.indexOf(current)
    const group = `${kit.id}:reset:${current}:${Date.now()}`
    let words = false
    for (const id of Object.keys(edits.text)) {
      const s = reg.slots[id]
      if (s && s.brand !== 'name' && s.pages.includes(idx)) words = store.resetText(kit.id, id, group) || words
    }
    const moved = store.resetPage(kit.id, current)
    setDrafts({})
    setSay(`${nameOfPage} reset.`)
    // Its words and its place are two steps of the history, so its Undo takes back as many as were made.
    const steps = Number(words) + Number(moved)
    if (steps) setWiped({ kit: kit.id, msg: `Page reset: ${nameOfPage}.`, steps, after: JSON.stringify(store.editsFor(kit.id)) })
  }, [reg, current, edits, kit.id, store, nameOfPage])

  // ---- the Pages tab: order, on and off, "Add words", "Shows on" links --------------------------------------------------------
  const movePageTo = useCallback((id, to) => {
    const from = counts.all.indexOf(id)
    if (!reg || from < 1 || to === from) return false
    const next = reorder(counts.all, from, to)
    const full = editedPages(reg.pages, edits).all
    if (!store.movePage(kit.id, id, fullIndexFor(full, id, next[to - 1]))) return false
    setSay(`${pageName(kit, id)} moved to ${to + 1} of ${counts.all.length}.`)
    return true
  }, [reg, counts, edits, kit, store])
  const togglePage = useCallback((id) => {
    const on = !counts.ids.includes(id)
    if (!store.setPageOn(kit.id, id, on)) return
    const n = counts.total + (on ? 1 : -1)
    setSay(`${pageName(kit, id)} is ${on ? 'on' : 'off'}. ${n} pages.`)
  }, [counts, kit, store])
  const addWords = useCallback((id) => { setPage(id); setTab('words'); setMarked([]) }, [])
  const showPages = useCallback((ids) => { setMarked(ids); setTab('pages') }, [])
  const goPage = useCallback((id) => { setPage(id); setMarked([]) }, [])
  const resetAllEdits = useCallback(() => {
    if (!store.resetAll(kit.id)) return
    const msg = 'All edits cleared. Undo brings them back.'
    setDrafts({}); setMarked([]); setSay(msg)
    setWiped({ kit: kit.id, msg, steps: 1, after: JSON.stringify(store.editsFor(kit.id)) })
  }, [kit.id, store])
  const takeSwatches = useCallback((list) => setSwatches((m) => { const n = { ...m }; for (const [id, c] of list) n[id] = c; return n }), [])

  // After a colour changes, its automatic name changes too: the next words reported for a colour field replace the old ones.
  const stale = useRef(new Set())
  const colourIds = allFields.colours
  const forgetColourNames = useCallback(() => { for (const f of colourIds) stale.current.add(f.id) }, [colourIds])

  // The first words seen for a slot are kept; a slot the person has already edited is skipped (its page was drawn with the edit).
  const takeDefaults = useCallback((list) => setDefs((prev) => {
    const map = prev.key === defKey ? { ...prev.map } : {}
    for (const [id, text] of list) {
      // A forgotten name stays forgotten until the page reports a different one: the old page can still report before the redraw.
      if (Object.hasOwn(editedText.current, id) || (Object.hasOwn(map, id) && (!stale.current.has(id) || map[id] === text))) continue
      map[id] = text
      stale.current.delete(id)
    }
    return { key: defKey, map }
  }), [defKey])
  const liveWords = defs.key === defKey ? defs.map : null
  // Each field carries the kit's own word for it (`word`), and each colour the job it does, which names the field.
  const jobs = useMemo(() => kitJobs(design), [design])
  const waiting = colourWait(allFields.colours, liveWords, { wanted: wantLive, status: live.status, onColourPage: current === home })
  const [lastJob] = useState(() => new Map()) // field -> the job it was last matched to, for while its name is edited or being redrawn
  // The field whose colour was just changed keeps its job until the page reports another name for it.
  const [pinned, setPinned] = useState(null)
  const holdJob = useCallback((f) => setPinned({ id: f.id, key: f.jobKey, word: liveDefault(f, liveWords) }), [liveWords])
  const fields = useMemo(() => {
    // Their own pages are on the way (or didn't draw): the sample's words are not theirs, so none are shown as if they were.
    const unread = own && shape === 'sample'
    const word = (f, other) => liveDefault(f, liveWords) || other || (shape === 'sample' && !unread ? f.fallback : '')
    const plain = (f) => ({ ...f, word: word(f, f.shared === 'name' && unread ? filterBrandName(ownName).text.trim().slice(0, f.limit) : ''), ...(unread ? { fallback: '' } : {}) })
    const drawn = drawnColours(allFields.colours, liveWords, edits.text)
    const memo = (f) => `${defKey}|${f.id}`
    const matched = matchFields(jobs, drawn.map((f) => ({ id: f.id, word: liveDefault(f, liveWords), paint: swatches[f.id], last: lastJob.get(memo(f)), held: pinned?.id === f.id && pinned.word === liveDefault(f, liveWords) ? pinned.key : '' })), design?.palette?.colors)
    const colours = (waiting ? drawn.filter((f) => Object.hasOwn(edits.text, f.id)) : drawn).map((f) => {
      const job = matched.get(f.id)
      if (job) lastJob.set(memo(f), job.key)
      return { ...f, job: job?.job || '', jobKey: job?.key || '', jobHex: job?.hex || '', label: job?.label || f.label, word: word(f, job?.name) }
    })
    return { name: allFields.name && plain(allFields.name), colours, rest: allFields.rest.map(plain), onPage: allFields.onPage.map(plain), unread }
  }, [allFields, liveWords, edits, jobs, swatches, shape, defKey, design, waiting, own, ownName, pinned])

  const undo = useCallback(() => { if (store.undo()) { setDrafts({}); announce('Undone.') } }, [store, announce])
  const redo = useCallback(() => { if (store.redo()) { setDrafts({}); announce('Redone.') } }, [store, announce])

  // The reset's message goes once anything else changes the edits, so its Undo only ever takes back the reset.
  const resetNote = useMemo(() => (wiped && wiped.kit === kit.id && wiped.after === JSON.stringify(edits) ? wiped : null), [wiped, kit.id, edits])
  const dismissReset = useCallback(() => setWiped(null), [])
  const undoReset = useCallback(() => {
    for (let i = 0; i < (wiped?.steps || 0); i += 1) store.undo()
    setWiped(null)
    setDrafts({})
    announce('Undone.')
  }, [wiped, store, announce])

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
    resetNote, dismissReset, undoReset, book, movePageTo, togglePage, addWords, showPages, goPage, resetAllEdits, holdJob, takeSwatches, swatches, takeDefaults, liveWords, marked, setMarked, needs, offNow, inBook,
    forgetColourNames, reg, ready, waiting, colourPage: home, colourCount: jobs.length, tab, setTab, edits, counts, shape, current, setPageId, fields, edited, changedPages, nameOfPage, kitName,
    badName, focus, setFocus, type, shown, leave, putBackName, say, setSay, announce,
    loadFailed: store.failedFor(kit.id), retryLoad: () => store.prepare(kit.id), undo, redo, resetPageWords, kitEdits, nameHelp: BRAND_NAME_HELP,
    canUndo: store.canUndo(), canRedo: store.canRedo(),
  }
}
