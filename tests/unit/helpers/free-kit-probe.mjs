// Child process for the tests that need the free guideline kit SET. FREE_KIT is a constant (null while no kit is free), so a test
// cannot flip it in its own process; this script rewrites that one line as the module loads, then prints what the plan copy and the
// homepage copy say, as JSON. Usage: node free-kit-probe.mjs <kit id | null>
import { register, registerHooks } from 'node:module'

const kit = process.argv[2]
// The argument 'null' means no free kit; any other value is a kit id.
const needle = /export const FREE_KIT = [^\n]*/
const line = `export const FREE_KIT = ${kit === 'null' ? 'null' : JSON.stringify(kit)}`
const swap = (url, source) => {
  if (!url.endsWith('/src/data/exportThemes.js')) return source
  const text = String(source)
  if (!needle.test(text)) throw new Error('FREE_KIT is no longer declared as `export const FREE_KIT = ...`; update this probe')
  return text.replace(needle, line)
}

if (typeof registerHooks === 'function') {
  registerHooks({ load: (url, context, next) => { const r = next(url, context); return url.endsWith('/src/data/exportThemes.js') ? { ...r, source: swap(url, r.source) } : r } })
} else {
  const hook = `export async function load(url, ctx, next) { const r = await next(url, ctx); if (url.endsWith('/src/data/exportThemes.js')) { r.source = String(r.source).replace(/export const FREE_KIT = [^\\n]*/, ${JSON.stringify(line)}) } return r }`
  register(`data:text/javascript,${encodeURIComponent(hook)}`)
}

const facts = await import('../../../src/config/planFacts.js')
const home = await import('../../../src/components/home/homeExportsData.js')
const { FREE_KIT } = await import('../../../src/data/exportThemes.js')
const { THEME_FACTS } = facts

process.stdout.write(JSON.stringify({
  freeKit: FREE_KIT,
  freeThemedLine: facts.freeThemedLine(true),
  freePoint: facts.FREE_POINTS[2],
  freeLine: facts.freeLines(true)[2],
  freeNote: THEME_FACTS.freeNote,
  freeOnlyLine: THEME_FACTS.freeOnlyLine,
  showcaseNote: THEME_FACTS.showcaseNote,
  guidelinesTag: home.exportRows(true).find((r) => r.id === 'brand-guidelines').tag,
  homeNote: home.exportCopy(true).note,
  count: THEME_FACTS.count,
  proCount: THEME_FACTS.proCount,
  themesRow: facts.PRO_VALUE.flatMap((g) => g.rows).find((r) => r.label === 'Export themes'),
  guidelinesRow: facts.PRO_VALUE.flatMap((g) => g.rows).find((r) => r.label === 'Brand guidelines (presentation)'),
  proThemesRow: facts.PRO_ROWS.find((r) => r.id === 'export-themes'),
}))
