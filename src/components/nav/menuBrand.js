import { useEffect, useMemo } from 'react'
import { useProject } from '../../contexts/ProjectContext'
import { mostRecentProject, projectDigest } from '../../utils/userHome'
import { contrastRatio, mixHex } from '../../utils/colors'
import { BRAND, BLUE, BLUE_700, COLOUR_NAMES, INK, IVORY, TYPE, WHITE } from '../home/uil4bKit'

const SAMPLE_COLOURS = [BLUE, IVORY, INK, WHITE, BLUE_700]

const SAMPLE = {
  name: BRAND, colors: SAMPLE_COLOURS, names: SAMPLE_COLOURS.map((hex) => COLOUR_NAMES[hex]),
  heading: TYPE.family, body: TYPE.family, scaleBase: 16, scaleRatio: 1.25,
}

export function useMenuBrand() {
  const { projects } = useProject()
  const brand = useMemo(() => {
    const digest = projectDigest(mostRecentProject(projects))
    const colors = digest.colors.filter((hex) => /^#[0-9a-f]{6}$/i.test(hex))
    const sample = colors.length < 2
    const brand = sample ? SAMPLE : { ...digest, colors, names: colors.map((_, i) => `Colour ${i + 1}`) }
    const [accent, paper] = brand.colors
    const second = brand.colors.at(-1)
    const ramp = Array.from({ length: 9 }, (_, i) => i < 4 ? mixHex(accent, '#ffffff', (4 - i) / 5) : mixHex(accent, '#16171a', (i - 4) / 5))
    const scale = Array.from({ length: 5 }, (_, i) => Math.round(brand.scaleBase * brand.scaleRatio ** i))
    return { ...brand, sample, accent, paper, second, ramp, scale, ratio: contrastRatio(accent, paper) }
  }, [projects])
  useEffect(() => {
    if (brand.sample || navigator.connection?.saveData) return
    const hosted = new Set(['Switzer', 'Geist', 'Literata', 'Instrument Sans', 'Big Shoulders Display'])
    const families = [...new Set([brand.heading, brand.body])].filter((family) => !hosted.has(family))
    if (families.length) import('../../utils/googleFonts').then(({ loadFont }) => {
      families.forEach((family) => loadFont(family, [400, 600]))
    }).catch(() => {})
  }, [brand.sample, brand.heading, brand.body])
  return brand
}

export const formatRatio = (ratio) => `${(Math.floor(ratio * 10) / 10).toFixed(1)}:1`
export const contrastGrade = (ratio) => ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large text only' : 'Fails'
