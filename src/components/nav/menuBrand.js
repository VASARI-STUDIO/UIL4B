import { useEffect, useMemo } from 'react'
import { useProject } from '../../contexts/ProjectContext'
import { mostRecentProject, projectDigest } from '../../utils/userHome'
import { contrastRatio, mixHex } from '../../utils/colors'
import { STAGE_SHOWS_SAMPLE_BRAND } from './menuModel'

const SAMPLE = {
  name: 'Quarterday', colors: ['#E8B23A', '#F5F5F2', '#16171A', '#2F6B4F', '#C4664A'],
  names: ['Marigold', 'Paper', 'Ledger', 'Fern', 'Clay'],
  heading: 'Literata', body: 'Instrument Sans', scaleBase: 16, scaleRatio: 1.25,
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
    return { ...brand, sample, showOutput: !sample || STAGE_SHOWS_SAMPLE_BRAND, accent, paper, second, ramp, scale, ratio: contrastRatio(accent, paper) }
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
