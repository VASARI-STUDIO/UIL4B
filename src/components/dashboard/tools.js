// What the dashboard's tool launcher knows: the live tools, what this browser has stored about using them, the pins,
// and the brand the previews are drawn on.
//
// Real data only:
//   opens   `toolOpens` in the design-analytics blob (analytics.js, one count per open of a live tool).
//   last    `toolLast`, a time per tool, set by analytics.js on each open. A tool opened before that was recorded has none,
//           so its time is left out rather than guessed (see lastUsedId).
//   pins    this file's own list, kept in this browser.

import { createTools } from '../../data/toolTree'
import { CREATE_TOOL_SEARCH } from '../../data/toolIndex'
import { getDesignAnalytics } from '../../utils/analytics'
import { SYSTEM_PARTS, projectDigest } from '../../utils/userHome'
import { semanticShades } from '../../data/semanticPresets'

const isHex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)

// ── The tools ───────────────────────────────────────────────────────────────

const FAMILY = { colour: 'Colour', type: 'Type', icons: 'Icons', imagery: 'Media', ai: 'Media' }
export const FAMILIES = ['Colour', 'Type', 'Icons', 'Media']

/** The slug a tool is counted under: the last segment of its route (analytics.js keys on it). */
const slugOf = (route) => String(route).split('/').filter(Boolean).pop()

/** The live Create tools, in the nav's order, with the one line a row shows. */
export const TOOLS = createTools()
  .filter((t) => !t.soon)
  .map((t) => ({
    id: t.id,
    name: t.label,
    href: t.route,
    slug: slugOf(t.route),
    family: FAMILY[t.group] || 'Media',
    line: CREATE_TOOL_SEARCH[t.id]?.description || '',
    keywords: CREATE_TOOL_SEARCH[t.id]?.keywords || [],
  }))

export const toolById = (id) => TOOLS.find((t) => t.id === id) || null

/** Three to try first, for an account that has not opened a tool yet. */
export const FIRST_TOOLS = ['palette', 'contrast', 'font-pair'].filter((id) => toolById(id))

// ── Use ─────────────────────────────────────────────────────────────────────

const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0)

/** { id: { opens, last } } for the tools this browser has opened. `last` is a time in ms, or 0 when unknown. */
export function readUse() {
  let data
  try { data = getDesignAnalytics() || {} } catch { data = {} }
  const opens = data.toolOpens || {}
  const last = data.toolLast || {}
  const out = {}
  for (const t of TOOLS) {
    const n = num(opens[t.slug])
    if (n) out[t.id] = { opens: n, last: num(last[t.slug]) }
  }
  return out
}

/** Tools opened before, most recent first when times are kept, else the most opened first. */
export function usedOrder(use) {
  const ids = Object.keys(use)
  const timed = ids.some((id) => use[id].last)
  return {
    timed,
    ids: ids.sort((a, b) => (timed ? use[b].last - use[a].last : 0) || use[b].opens - use[a].opens || TOOLS.findIndex((t) => t.id === a) - TOOLS.findIndex((t) => t.id === b)),
  }
}

/** "3 times", "once" */
export const opensText = (n) => (n === 1 ? 'Opened once' : `Opened ${n} times`)

// ── Pins ────────────────────────────────────────────────────────────────────

const PIN_KEY = 'vs-pinned-tools'
export const PIN_MAX = 8

// The older board shares this key and can store ids no tool here owns. Those are ignored on read and kept on write,
// and reading never rewrites the key. Nothing writes a pin on someone's behalf: a key nobody wrote reads as empty.
const stored = () => {
  try {
    const v = JSON.parse(localStorage.getItem(PIN_KEY))
    return Array.isArray(v) ? v : []
  } catch { return [] }
}

export function readPins() {
  return stored().filter((id) => toolById(id)).slice(0, PIN_MAX)
}

/** Writes the pins made here (at most the cap) and keeps any stored id this board does not own. */
export function writePins(ids) {
  const mine = ids.filter((id) => toolById(id)).slice(0, PIN_MAX)
  const others = stored().filter((id) => !toolById(id))
  try { localStorage.setItem(PIN_KEY, JSON.stringify([...mine, ...others])) } catch { /* private mode or quota: the pin lasts the visit */ }
}

// ── The brand a preview is drawn on ─────────────────────────────────────────

const lum = (hex) => {
  const n = parseInt(hex.slice(1, 7), 16)
  const f = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255)
}
export const contrastOf = (a, b) => {
  const x = lum(a), y = lum(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
/** The first of `list` that reads at 4.5:1 on `bg`; else the best of the list and the app's own near-black and off-white. */
export function readableOn(bg, list) {
  const all = [...list, '#16171A', '#F5F5F2']
  return all.find((c) => contrastOf(bg, c) >= 4.5) || all.reduce((a, c) => (contrastOf(bg, c) > contrastOf(bg, a) ? c : a))
}
/** Whichever of ink or paper reads better on `bg`. */
export const onColour = (bg, ink, paper) => (contrastOf(bg, ink) >= contrastOf(bg, paper) ? ink : paper)

// The app's own neutrals and highlight, labelled on screen as example colours.
export const SAMPLE_BRAND = Object.freeze({
  name: 'Example', example: true, colours: ['#E9FF64', '#16171A', '#6B6B66', '#B9B8B1', '#F5F5F2'],
  ink: '#16171A', paper: '#F5F5F2', accent: '#E9FF64', face: null, weight: 600, scale: [49, 39, 31, 25, 20],
  states: ['#2F7D4F', '#9A6A0C', '#C2412D', '#2F5FA8'].map((c, i) => [['Success', 'Warning', 'Error', 'Info'][i], c]),
})

/** A saved project read as the brand a preview is set in. Ink and paper are the palette's darkest and lightest. */
export function brandOf(project) {
  if (!project) return SAMPLE_BRAND
  const digest = projectDigest(project)
  const colours = [...new Set((digest.colors || []).filter(isHex).map((c) => c.toUpperCase()))]
  if (colours.length < 2) return { ...SAMPLE_BRAND, name: digest.name || SAMPLE_BRAND.name, example: true }
  const byLum = [...colours].sort((a, b) => lum(a) - lum(b))
  const ink = byLum[0], paper = byLum[byLum.length - 1]
  const base = String(project.design?.palette?.base || '').toUpperCase()
  const accent = colours.includes(base) && base !== ink && base !== paper ? base : colours.find((c) => c !== ink && c !== paper) || colours[0]
  const heading = project.design?.fonts?.heading
  const base0 = digest.scaleBase || 16, r = digest.scaleRatio || 1.25
  let states = SAMPLE_BRAND.states
  try {
    const sh = semanticShades(project.design?.states)
    states = [['Success', 'success'], ['Warning', 'warning'], ['Error', 'error'], ['Info', 'info']].map(([l, k]) => [l, sh[k][5]])
  } catch { /* keep the neutral four */ }
  return {
    name: digest.name, example: false, colours, ink, paper, accent,
    face: heading?.family ? heading.family : null, weight: heading?.weight ?? 700,
    scale: [4, 3, 2, 1, 0].map((i) => Math.round(base0 * r ** i)),
    states,
  }
}

/**
 * Up to four contrast cards that differ: every pair of the brand's colours, one per ratio to a decimal, spread from the
 * strongest to the weakest. A pair and its reverse read the same, so only one of them is drawn.
 */
export function contrastCards(b) {
  const cs = b.colours
  const seen = new Set()
  const all = []
  for (let i = 0; i < cs.length; i++) {
    for (let j = i + 1; j < cs.length; j++) {
      const bg = lum(cs[i]) >= lum(cs[j]) ? cs[i] : cs[j]
      const fg = bg === cs[i] ? cs[j] : cs[i]
      const r = contrastOf(bg, fg)
      const key = r.toFixed(1)
      if (seen.has(key)) continue
      seen.add(key)
      all.push({ bg, fg, r })
    }
  }
  all.sort((a, c) => c.r - a.r)
  if (all.length <= 4) return all
  const pick = [0, Math.round((all.length - 1) / 3), Math.round(((all.length - 1) * 2) / 3), all.length - 1]
  return [...new Set(pick)].map((i) => all[i])
}

export const verdict = (r) => (r >= 4.5 ? 'Passes for body text' : r >= 3 ? 'Large text only' : 'Fails for text')

// What the stage says about the brand it is set in, for the four tools that are a part of a brand. One line, from
// fields the project already stores. `null` for every other tool, so the stage shows nothing there.
const PART_WORDS = { palette: 'palette', 'type-scale': 'type scale', fonts: 'font pair', semantic: 'status colours' }

export function partLineOf(project, tool) {
  const part = tool && SYSTEM_PARTS.find((p) => p.tool === tool.href)
  if (!part) return null
  if (!project) return { plain: "UI L4B's own kit, until you make a brand." }
  const digest = projectDigest(project)
  const mine = digest.parts.find((p) => p.id === part.id)
  const name = digest.name
  if (!mine?.done) return { name, rest: ` has no ${PART_WORDS[part.id]} yet. Open ${tool.name} to make one.` }
  if (part.id === 'palette') {
    const n = (digest.colors || []).filter(isHex).length
    return { name, rest: ` has a palette: ${n} ${n === 1 ? 'colour' : 'colours'}.` }
  }
  if (part.id === 'type-scale') return { name, rest: ` has a type scale: ${digest.scaleBase}px base, ratio ${digest.scaleRatio}.` }
  if (part.id === 'fonts') return { name, rest: ` has a font pair: ${digest.heading} and ${digest.body}.` }
  return { name, rest: ' has status colours set.' }
}
