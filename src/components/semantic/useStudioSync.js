// The palette, tints and gradient this page still writes through to the open project.
// None of it is drawn here any more, but a project stores it, so opening this page
// keeps writing exactly what it always wrote (a project saved from here carries the
// same palette, tints and gradient as before). Seeded from the project and written
// back when an input moves; the first run only restates what the project holds.
import { useEffect, useMemo, useRef, useState } from 'react'
import { generateHarmony, applyAdjust } from '../../utils/colors'
import { useExport } from '../../contexts/ExportContext'
import { reconcileStudioPalette, sameColours, studioRoleCount, resolveStudioRoles } from '../../utils/studioPalette'
import { tintsFor, tintsNeedWrite } from '../../utils/projectTints'
import { partsPresent } from '../../utils/userHome'

export default function useStudioSync({ design, setPalette, setTints, setGradient }) {
  const [baseColor, setBaseColor] = useState(() => design?.palette?.base || '#2563EB')
  const [harmony] = useState(() => design?.palette?.harmony || 'auto')
  const [mode] = useState(() => design?.palette?.mode || 'auto')
  // The saved colour list wins over base + harmony (see utils/studioPalette.js):
  // opening a saved project must read the palette it has, not rebuild a smaller one
  // from its base and write that back.
  const [reconciled] = useState(() => reconcileStudioPalette(design?.palette))
  const [globalAdjust, setGlobalAdjust] = useState(() => reconciled?.globalAdjust || design?.palette?.globalAdjust || { h: 0, s: 0, b: 0, temp: 0 })
  const [extraColors, setExtraColors] = useState(() => reconciled?.extraColors || design?.palette?.extraColors || [])
  // The Palette Builder persists the full palette in `colors`, which base + harmony
  // cannot reproduce. Pin any role the generator would not regenerate as an override
  // so the palette survives the tool switch. Skipped when a global-adjust lens is
  // baked into `colors` (pinning the adjusted colours would apply it twice).
  const [overrides, setOverrides] = useState(() => {
    if (reconciled) return reconciled.overrides
    const p = design?.palette || {}
    const stored = p.overrides || {}
    const full = Array.isArray(p.colors) ? p.colors : null
    const adj = p.globalAdjust
    const zeroAdj = !adj || (!adj.h && !adj.s && !adj.b && !adj.temp)
    if (!full || full.length < 2 || !zeroAdj) return stored
    const gen = generateHarmony(p.base || '#2563EB', p.harmony || 'auto')
    const merged = { ...stored }
    for (let i = 0; i < gen.length; i++) {
      const c = full[i]
      if (c && gen[i] && !merged[i] && c.toUpperCase() !== gen[i].toUpperCase()) merged[i] = c
    }
    return merged
  })
  const [activeColorIdx] = useState(() => design?.palette?.activeIdx || 0)
  const [locked] = useState(() => new Set(design?.palette?.locked || []))

  const lumBias = design?.tints?.lumBias ?? 82
  const satDecay = design?.tints?.satDecay ?? 12
  const oled = design?.tints?.oled ?? true

  const [gradStops] = useState(() => design?.gradient?.stops || [{ color: null, position: 0 }, { color: null, position: 100 }])
  const [gradAngle] = useState(() => design?.gradient?.angle ?? 135)
  const [gradType] = useState(() => design?.gradient?.type || 'Linear')

  const colors = useMemo(() => generateHarmony(baseColor, harmony), [baseColor, harmony])
  const roleCount = studioRoleCount(colors, reconciled)
  const resolvedColors = useMemo(() => resolveStudioRoles(colors, overrides, roleCount), [colors, overrides, roleCount])
  // The raw palette (generator + overrides + extras); the global adjust is a lens on top.
  const baseColors = useMemo(() => [...resolvedColors, ...extraColors], [resolvedColors, extraColors])
  const allColors = useMemo(() => applyAdjust(baseColors, globalAdjust), [baseColors, globalAdjust])

  const registerPaletteTaker = useExport()?.registerPaletteTaker
  useEffect(() => registerPaletteTaker?.((palette) => {
    const next = reconcileStudioPalette(palette)
    if (!next) return
    if (palette.base) setBaseColor(palette.base)
    setOverrides(next.overrides)
    setExtraColors(next.extraColors)
    setGlobalAdjust(next.globalAdjust)
  }), [registerPaletteTaker])

  // Skipped when it would only restate the project's own colours:
  // nothing changed, and a write would drop the Palette Builder's un-lensed `baseColors`.
  // It is skipped for a design with no palette too: opening this page is not choosing one, and
  // the five generated colours would count as a palette and be saved over a project's own.
  useEffect(() => {
    if (sameColours(design?.palette?.colors, allColors) || !partsPresent(design).palette) return
    setPalette({ base: baseColor, harmony, mode, globalAdjust, extraColors, overrides, activeIdx: activeColorIdx, colors: allColors, locked: [...locked] })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseColor, harmony, mode, JSON.stringify(globalAdjust), extraColors, JSON.stringify(overrides), activeColorIdx, allColors.join(',')])

  // The gradient is seeded from the project and never changes here, so this is the
  // same round-trip it always was. Dropping it would change what a project stores.
  useEffect(() => {
    setGradient({ stops: gradStops, angle: gradAngle, type: gradType })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradStops, gradAngle, gradType])

  const activeColor = allColors[activeColorIdx] || allColors[0]
  const tintScale = useMemo(() => tintsFor(activeColor).scale, [activeColor])

  // An existing ramp (the Tint tool's, or an earlier visit's) is not replaced just by
  // opening this page while it is still made from the active colour. `from` records
  // the colour the ramp was made from.
  const tintWroteRef = useRef(false)
  useEffect(() => {
    const first = !tintWroteRef.current
    tintWroteRef.current = true
    if (first && !tintsNeedWrite(design?.tints, activeColor)) return
    setTints({ lumBias, satDecay, oled, scale: tintScale, from: activeColor, curve: 0 })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lumBias, satDecay, oled, tintScale.join(',')])
}
