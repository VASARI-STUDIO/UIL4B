// The palette, tints and gradient this page still writes through to the open project.
// None of it is drawn here any more, but a project stores it, so opening this page
// keeps writing exactly what it always wrote (a project saved from here carries the
// same palette, tints and gradient as before). Seeded from the project and written
// back when an input moves; the first run only restates what the project holds.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { generateHarmony, generateTintScale, hslToHex, autoTonalPalette, applyAdjust } from '../../utils/colors'
import { useExport } from '../../contexts/ExportContext'
import { reconcileStudioPalette, sameColours, studioRoleCount, resolveStudioRoles } from '../../utils/studioPalette'
import { tintsNeedWrite } from '../../utils/projectTints'

export default function useStudioSync({ design, setPalette, setTints, setGradient, toast }) {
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

  // The first run is skipped when it would only restate the project's own colours:
  // nothing changed, and a write would drop the Palette Builder's un-lensed `baseColors`.
  const palWroteRef = useRef(false)
  useEffect(() => {
    const first = !palWroteRef.current
    palWroteRef.current = true
    if (first && sameColours(design?.palette?.colors, allColors)) return
    setPalette({ base: baseColor, harmony, mode, globalAdjust, extraColors, overrides, activeIdx: activeColorIdx, colors: allColors, locked: [...locked] })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseColor, harmony, mode, JSON.stringify(globalAdjust), extraColors, JSON.stringify(overrides), activeColorIdx, allColors.join(',')])

  // The gradient is seeded from the project and never changes here, so this is the
  // same round-trip it always was. Dropping it would change what a project stores.
  useEffect(() => {
    setGradient({ stops: gradStops, angle: gradAngle, type: gradType })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradStops, gradAngle, gradType])

  // Tonal randomise: an HCT/Material-3 tonal palette mapped to the five roles. If the
  // solver throws, fall back to HSL random and say so; never white-screen.
  const randomize = useCallback(() => {
    let fresh
    try {
      fresh = autoTonalPalette()
      if (!Array.isArray(fresh) || fresh.length < colors.length || fresh.some((c) => !/^#[0-9a-f]{6}$/i.test(c))) {
        throw new Error('tonal palette invalid')
      }
    } catch {
      fresh = colors.map(() => hslToHex(Math.floor(Math.random() * 360), 50 + Math.floor(Math.random() * 40), 50 + Math.floor(Math.random() * 30)))
      toast?.('Colour engine fell back to a simple random palette')
    }
    if (!locked.has(0)) setBaseColor(fresh[0])
    setOverrides((prev) => {
      const next = { ...prev }
      for (let i = 1; i < roleCount; i++) {
        if (locked.has(i)) next[i] = baseColors[i]
        else next[i] = fresh[i] || hslToHex(Math.floor(Math.random() * 360), 60, 55)
      }
      return next
    })
    setExtraColors((prev) => prev.map((c, i) => {
      if (locked.has(colors.length + i)) return c
      return hslToHex(Math.floor(Math.random() * 360), 50 + Math.floor(Math.random() * 40), 50 + Math.floor(Math.random() * 30))
    }))
  }, [locked, colors, baseColors, roleCount, toast])

  // A fresh tonal palette once on mount, only if no saved or customised palette came in.
  const didInitRandomRef = useRef(false)
  useEffect(() => {
    if (didInitRandomRef.current) return
    didInitRandomRef.current = true
    const pristine = harmony === 'auto' && extraColors.length === 0 && Object.keys(overrides).length === 0 && (baseColor === '#2563EB' || baseColor === '#0051FF')
    if (pristine) randomize()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const activeColor = allColors[activeColorIdx] || allColors[0]
  const tintScale = useMemo(() => generateTintScale({
    hex: activeColor, anchor: 5, hueShift: 0,
    satMin: -satDecay, satMax: satDecay / 2,
    lMin: oled ? 3 : 5, lMax: lumBias, mode: 'perceived',
  }), [activeColor, lumBias, satDecay, oled])

  // An existing ramp (the Tint tool's, or an earlier visit's) is not replaced just by
  // opening this page while it is still made from the active colour. `from` records
  // the colour the ramp was made from.
  const tintWroteRef = useRef(false)
  useEffect(() => {
    const first = !tintWroteRef.current
    tintWroteRef.current = true
    if (first && !tintsNeedWrite(design?.tints, activeColor)) return
    setTints({ lumBias, satDecay, oled, scale: tintScale, from: activeColor })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lumBias, satDecay, oled, tintScale.join(',')])
}
