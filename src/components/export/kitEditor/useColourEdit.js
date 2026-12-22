import { useCallback, useEffect, useRef, useState } from 'react'
import { useExport } from '../../../contexts/ExportContext.jsx'
import { useProject } from '../../../contexts/ProjectContext.jsx'
import { normaliseHex, readSavedPalette } from '../../../utils/paletteAdjust.js'
import { colourIndex, noteChange, pendingChanges, replaceColour, savePlan } from '../../../utils/kitEdits/colourChange.js'

const sameList = (a, b) => (a?.colors || []).join().toUpperCase() === (b?.colors || []).join().toUpperCase()

// Changing a project colour from a colour field: which colour each field names, the write to the open design (and to the
// tool behind, when it keeps its own copy), one undo step per change, and saving only the changed colours to the project.
export default function useColourEdit({ design, name, project, ed, store, runner, refused }) {
  const { projects, setPalette, updateProject, saveProject } = useProject()
  const { takePalette } = useExport()
  const [open, setOpen] = useState(null) // the field whose picker is changing a colour, and that colour's place
  const [note, setNote] = useState('')
  const step = useRef(null) // the change the open picker is making
  const count = useRef(0)

  const palette = design?.palette
  const latest = useRef(palette)
  useEffect(() => { latest.current = palette }, [palette])

  const sourceId = design?.source?.projectId
  const otherOpen = Boolean(project) && String(sourceId) !== String(project.id)
  const target = project || projects.find((p) => String(p.id) === String(sourceId)) || null

  // A field names the project colour its swatch is drawn in; a colour the project doesn't own gets no picker. While a
  // picker is changing one, the field keeps that place: the page can draw the new colour in another role.
  const placeOf = (fieldId) => (open?.fieldId === fieldId ? open.index : colourIndex(palette, ed.swatches[fieldId]))

  const write = useCallback((next) => {
    const was = latest.current?.colors || []
    // The swatches follow at once; the page reports what it really drew when it redraws.
    ed.takeSwatches(Object.entries(ed.swatches).flatMap(([id, hex]) => {
      const i = was.findIndex((c) => normaliseHex(c) === normaliseHex(hex))
      return i >= 0 && next.colors[i] !== was[i] ? [[id, next.colors[i].toLowerCase()]] : []
    }))
    latest.current = next
    setPalette(next)
    takePalette(next)
    ed.forgetColourNames()
    setNote('')
    if (refused) runner.reset()
  }, [setPalette, takePalette, ed, refused, runner])
  // The undo history outlives a render, so it calls whatever is current.
  const writeRef = useRef(write)
  useEffect(() => { writeRef.current = write }, [write])

  // Undo and Redo: the palette exactly as it was when nothing else has touched the colours since, else only this colour.
  const restore = useCallback((target_, expected, index) => {
    const now = latest.current
    let next
    if (sameList(now, expected)) {
      const saved = readSavedPalette(target_)
      next = { ...target_, baseColors: saved.colors, globalAdjust: saved.adjust, overrides: target_.overrides || {}, colourChanges: target_.colourChanges || [] }
    } else {
      const from = expected.colors[index], to = target_.colors[index]
      next = replaceColour(now, from, to, index)
      if (!next) return
      next.colourChanges = noteChange(now.colourChanges, from, to)
    }
    writeRef.current(next)
  }, [])

  const change = useCallback((fieldId, hex) => {
    const before = latest.current
    const index = step.current?.fieldId === fieldId ? step.current.index : colourIndex(before, ed.swatches[fieldId])
    if (!before || index < 0) return
    const from = before.colors[index]
    if (normaliseHex(from) === normaliseHex(hex)) return
    const next = replaceColour(before, from, hex, index)
    if (!next) return
    next.colourChanges = noteChange(before.colourChanges, from, hex)
    if (step.current?.fieldId !== fieldId) step.current = { fieldId, n: ++count.current, index, before, after: next }
    setOpen({ fieldId, index })
    const s = step.current
    s.after = next
    write(next)
    store.record({ undo: () => restore(s.before, s.after, s.index), redo: () => restore(s.after, s.before, s.index) }, `colour:${s.n}`)
  }, [ed.swatches, write, restore, store])
  const endChange = useCallback(() => { step.current = null; setOpen(null) }, [])

  const pending = pendingChanges(palette, target?.design?.palette)

  const save = () => {
    if (!target) {
      try { saveProject(name); setNote('Project saved.') } catch (e) { setNote(e.message) }
      return
    }
    const plan = savePlan(target.design?.palette, pending)
    if (plan.changed) updateProject(target.id, { design: { ...target.design, palette: plan.palette } })
    setPalette({ colourChanges: plan.missing })
    setNote(plan.missing.length
      ? `${target.name} no longer has ${plan.missing.map((c) => c.from).join(', ')}, so that colour wasn’t changed there.`
      : `Saved to ${target.name}.`)
  }

  return {
    colourOf: (fieldId) => (otherOpen ? '' : normaliseHex(palette?.colors?.[placeOf(fieldId)]) || ''),
    blocked: otherOpen ? 'Open this project to change its colours.' : '',
    change, endChange, save, note,
    unsaved: pending.length > 0,
    saveLabel: target ? `Save to ${target.name}` : 'Save as a project',
    // The server refuses a one-page PNG whose colours can't be told apart, without saying which pair.
    refused: Boolean(refused) && ed.canUndo && pending.length > 0,
    undo: ed.undo,
  }
}
