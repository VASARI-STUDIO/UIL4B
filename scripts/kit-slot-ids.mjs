// Slot ids for the v2 kits' page files. A page names every piece of text a person could change by passing `id` to the call that draws it
// (t, T, tx, lab, body, specimen, secNum, and a rect that holds words). The ids live in kit-slot-ids.json: for each page file, one entry per call in
// source order. sync-v2-kits.mjs calls applySlotIds() after its patches, so a re-sync from the kit source puts the same ids back.
//
//   node scripts/kit-slot-ids.mjs --plan <kits folder>   write kit-slot-ids.json from the unedited files under <kits folder>/api/_lib/exportThemes/fonts/v2
//   node scripts/kit-slot-ids.mjs --write <kits folder>  write the page files from <kits folder> with the ids in place
//
// Table entries: a name ('title': id), '!' (fixed: the book works it out, nothing to edit), or '' (leave the call alone), each followed by ~ and a
// short hash of the call's source text ('title~1a2b3c'). A call whose text has changed since the plan no longer matches its entry, and the apply stops.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const TABLE_FILE = join(HERE, 'kit-slot-ids.json')
const V2 = 'api/_lib/exportThemes/fonts/v2/'
export const SLOT_ROOTS = ['03_themes/', '08_v2_book/lib/pages.js']

const HELPERS = ['slab', 'kv', 'button', 'pill', 'figure']
const CALL = /(?<![\w.$])(?:(t|T|lab|body|specimen|secNum|rect|slab|kv|button|pill|figure)\(\s*P\w*\s*,\s*\{|tx\(\s*P\w*\s*,\s*'[^']*'\s*,\s*\{)/g

// the index just past the matching close of the bracket at src[i]; strings, template literals and comments are skipped
function closeOf(src, i) {
  const stack = []
  for (let p = i; p < src.length; p++) {
    const c = src[p]
    if (c === "'" || c === '"') { p = skipString(src, p); continue }
    if (c === '`') { p = skipTemplate(src, p); continue }
    if (c === '/' && src[p + 1] === '/') { while (p < src.length && src[p] !== '\n') p++; continue }
    if (c === '/' && src[p + 1] === '*') { p = src.indexOf('*/', p) + 1; continue }
    if (c === '/' && isRegexAt(src, p)) { p = skipRegex(src, p); continue }
    if ('({['.includes(c)) stack.push(c)
    else if (')}]'.includes(c)) { stack.pop(); if (!stack.length) return p + 1 }
  }
  return -1
}
function skipString(src, p) {
  const q = src[p]
  for (p++; p < src.length && src[p] !== q && src[p] !== '\n'; p++) if (src[p] === '\\') p++
  return p
}
const isRegexAt = (src, p) => { let k = p - 1; while (k >= 0 && /[ \t]/.test(src[k])) k--; return k < 0 || '(,=:[!&|?{};+*'.includes(src[k]) || /\b(return|typeof)$/.test(src.slice(Math.max(0, k - 6), k + 1)) }
function skipRegex(src, p) {
  let cls = false
  for (p++; p < src.length && src[p] !== '\n'; p++) {
    if (src[p] === '\\') p++
    else if (src[p] === '[') cls = true
    else if (src[p] === ']') cls = false
    else if (src[p] === '/' && !cls) return p
  }
  return p
}
function skipTemplate(src, p) {
  for (p++; p < src.length && src[p] !== '`'; p++) {
    if (src[p] === '\\') p++
    else if (src[p] === '$' && src[p + 1] === '{') p = closeOf(src, p + 1) - 1
  }
  return p
}
// the top-level `key: value` pairs of the object literal src[open..close)
function props(src, open, close) {
  const out = {}
  let depth = 0, start = open + 1
  const take = (end) => {
    const m = /^\s*([A-Za-z_]\w*)\s*:\s*([\s\S]*?)\s*$/.exec(src.slice(start, end))
    if (m) out[m[1]] = m[2]
    else if (/^\s*([A-Za-z_]\w*)\s*$/.test(src.slice(start, end))) out[src.slice(start, end).trim()] = src.slice(start, end).trim()
  }
  for (let p = open + 1; p < close - 1; p++) {
    const c = src[p]
    if (c === "'" || c === '"') { p = skipString(src, p); continue }
    if (c === '`') { p = skipTemplate(src, p); continue }
    if (c === '/' && src[p + 1] === '/') { while (p < src.length && src[p] !== '\n') p++; continue }
    if (c === '/' && isRegexAt(src, p)) { p = skipRegex(src, p); continue }
    if ('({['.includes(c)) depth++
    else if (')}]'.includes(c)) depth--
    else if (c === ',' && depth === 0) { take(p); start = p + 1 }
  }
  take(close - 1)
  return out
}

// every call to draw: { at (index just after the object's `{`), name, expr, fn } in source order, calls that already carry an id left out
export function findCalls(src) {
  const calls = []
  for (const m of src.matchAll(CALL)) {
    const lineStart = src.lastIndexOf('\n', m.index) + 1
    if (/\/\//.test(src.slice(lineStart, m.index))) continue
    const open = m.index + m[0].length - 1, close = closeOf(src, open)
    if (close < 0) continue
    const pr = props(src, open, close)
    if (pr.id !== undefined || pr.fixed !== undefined) continue
    const fn = m[1] || 'tx'
    if (fn === 'rect' && pr.html === undefined) continue
    const helper = HELPERS.includes(fn)
    const own = helper ? pr.label ?? pr.name ?? pr.rows ?? pr.caption : pr.h ?? pr.html
    if (fn !== 'rect' && own === undefined && pr.html === undefined && !/\.\.\./.test(src.slice(open, close))) continue
    calls.push({ at: open + 1, fn, expr: own ?? pr.html ?? '', text: src.slice(open, close), index: m.index })
  }
  return calls
}

// ---- naming
const FIXED = /\b(ctx\.folio|ctx\.total|ctx\.secNo|ctx\.secName|CREDIT|folio|pad2\(|\.toFixed|ratio\(|verdictWord|hex\b|contrast\()/
const words = (text) => String(text).replace(/\$\{[^}]*\}/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/g, ' ').match(/[A-Za-z]{2,}/g) || []
const STOP = new Set(['the', 'this', 'that', 'and', 'for', 'you', 'your', 'are', 'was', 'with', 'from', 'not', 'but', 'can', 'has', 'have', 'its', 'any', 'all', 'one', 'an', 'of', 'to', 'in', 'by', 'we', 'so', 'no', 'at', 'on', 'or', 'it', 'as', 'if', 'do', 'be', 'is', 'a'])
const slug = (ws) => { const k = ws.filter((w) => !STOP.has(w.toLowerCase())); return (k.length ? k : ws).slice(0, 3).join('-').toLowerCase().slice(0, 24).replace(/-+$/, '') }
// the name a call takes when its text is not a literal: what it is, not how the code builds it
const ROLE = { t: 'text', T: 'text', tx: 'text', lab: 'label', body: 'body', specimen: 'sample', secNum: 'number', rect: 'box', slab: 'swatch', kv: 'row', button: 'button', pill: 'pill', figure: 'figure' }
// properties that are words a reader would recognise (anything else a page's code calls its data is not a name)
const READABLE = new Set(['note', 'sample', 'caption', 'email', 'word', 'lead', 'why', 'step', 'code', 'job', 'write', 'source', 'part', 'parts', 'item', 'price', 'date', 'version', 'kind', 'section', 'contact', 'tagline', 'heading', 'description', 'address', 'status', 'family', 'sentence', 'reading', 'question', 'answer', 'quote', 'label', 'value', 'hours', 'incidents', 'covers', 'chapter', 'subject', 'signoff', 'promise', 'principle', 'example', 'audience', 'client', 'header', 'footer', 'standfirst', 'headline', 'summary', 'detail', 'details', 'action', 'message', 'rule'])
export function nameOf(call) {
  const e = call.expr.trim()
  if (e === '') return ROLE[call.fn] || 'text'
  // the running head and foot every page draws: the footer words are shared by all pages, the section and the folio are worked out
  if (/\bfootBase\b|\bfootY\b/.test(call.text)) return /brand\.name/.test(e) || /^['"`]Made with/.test(e) ? 'all.footer' : '!'
  if (/\bheadBase\b/.test(call.text)) return /ctx\.title/.test(e) ? 'runhead' : '!'
  // a box that holds the brand's mark: named mark, and drawn as a logo slot (see rect() in blocks.js)
  if (call.fn === 'rect' && /html:\s*(?:[^,]*(?:\bmarkOf\(|\bmarkHtml\(|\bcropMark\(|hooks\.mark\()|(?:m|LK|lk)\.html\b)/.test(call.text)) return 'mark'
  // the foot line a kit draws outside a footBase helper (the brand name and "Visual guidelines") is the same shared footer
  if (/^`\$\{\w+\.brand\.name\} Visual guidelines`$/.test(e)) return 'all.footer'
  if (FIXED.test(e)) return '!'
  if (/\bctx\.title\b/.test(e)) return 'title'
  // the brand's name on its own is one shared slot; the name inside a longer line stays the page's own
  if (/^(?:esc\()?(?:\w+\.)*brand\.name\)?$/.test(e)) return 'all.name'
  // a local that the statement set to the brand's name (name = th.brand.name) or to the brand itself (bd = theme.brand): its `name` is the brand's name
  const nm = /^(\w+)\.name$|^name$/.exec(e)
  if (nm && call.before) {
    const bare = nm[1] ? new RegExp(`\\b${nm[1]}\\s*=\\s*\\w+(?:\\.\\w+)*\\.brand\\s*[,;]`) : /\bname\s*=\s*(?:esc\(|String\()?\w+(?:\.\w+)*\.brand\.name\s*[,;)]|\bname\s*=\s*String\(\s*b\.name\s*\|\|\s*''\s*\)/
    if (bare.test(call.before)) return 'all.name'
  }
  if (/\bbrand\.name\b/.test(e)) return 'name'
  if (/\bbrand\.(line|tagline)\b/.test(e)) return 'line'
  if (/^(['"`])/.test(e)) { const w = words(e); return w.length ? slug(w) : '!' }
  // a property that reads as a word names the slot; any other expression (a variable, a map, an escape, a join) takes its role
  const m = /([A-Za-z_]\w*)\s*(?:\)|\]|\})?\s*$/.exec(e)
  if (m && READABLE.has(m[1].replace(/\d+$/, '').toLowerCase())) return m[1].replace(/\d+$/, '').toLowerCase()
  return ROLE[call.fn] || 'text'
}

// statement boundaries: a line that starts a top-level declaration
const STMT = /^(export |const |let |function |async |class |import )/gm
export const hashOf = (text) => createHash('sha1').update(text.replace(/\s+/g, ' ')).digest('hex').slice(0, 6)
export function planFile(src) {
  const calls = findCalls(src), starts = [0, ...[...src.matchAll(STMT)].map((m) => m.index)]
  const stmtOf = (i) => { let k = 0; while (k + 1 < starts.length && starts[k + 1] <= i) k++; return k }
  const seen = new Map(), letters = 'bcdefghijklmnopqrstuvwxyz'
  return calls.map((c) => {
    c.before = src.slice(starts[stmtOf(c.index)], c.index)
    let name = nameOf(c)
    if (name === '!') return '!~' + hashOf(c.text)
    const key = `${stmtOf(c.index)}|${name}`, n = seen.get(key) || 0
    seen.set(key, n + 1)
    return (n && !name.startsWith('all.') ? `${name}-${letters[n - 1] || 'z'}` : name) + '~' + hashOf(c.text)
  })
}

// the file with ids written in; a table whose length does not match the calls found is a source that has moved: throws
export function applySlotIds(rel, src, table = JSON.parse(readFileSync(TABLE_FILE, 'utf8'))) {
  const list = table[rel]
  if (!list) return src
  const calls = findCalls(src)
  if (calls.length !== list.length) throw new Error(`slot ids: ${rel} has ${calls.length} calls to name, the table has ${list.length}; re-plan it`)
  let out = '', last = 0
  calls.forEach((c, i) => {
    const [e, h] = String(list[i]).split('~')
    if (h !== hashOf(c.text)) throw new Error(`slot ids: ${rel}:${src.slice(0, c.index).split('\n').length} is not the call the table was planned for (hash ${hashOf(c.text)}, table ${h}); re-plan it`)
    if (e === '') return
    out += src.slice(last, c.at) + (e === '!' ? ' fixed: true,' : ` id: '${e}',`)
    last = c.at
  })
  return out + src.slice(last)
}

export function slotFiles(root) {
  const out = []
  const walk = (d) => { for (const e of readdirSync(join(root, V2, d), { withFileTypes: true })) { if (e.isDirectory()) { if (e.name !== 'fonts') walk(d + e.name + '/') } else if (e.name.endsWith('.js')) out.push(d + e.name) } }
  walk('03_themes/')
  out.push('08_v2_book/lib/pages.js')
  return out.filter((f) => !/menufiles/.test(f))
}

if (process.argv[1] && process.argv[1].endsWith('kit-slot-ids.mjs')) {
  const [mode, root] = process.argv.slice(2)
  if (mode === '--plan') {
    const table = {}
    for (const f of slotFiles(root)) { const p = planFile(readFileSync(join(root, V2, f), 'utf8')); if (p.length) table[f] = p }
    writeFileSync(TABLE_FILE, JSON.stringify(table, null, 1).replace(/\n\s+("|!)/g, ' $1').replace(/\n\s+\]/g, ' ]') + '\n')
    console.log('planned', Object.keys(table).length, 'files,', Object.values(table).reduce((a, l) => a + l.length, 0), 'calls')
  } else if (mode === '--write') {
    const table = JSON.parse(readFileSync(TABLE_FILE, 'utf8'))
    for (const f of Object.keys(table)) writeFileSync(join(HERE, '..', V2, f), applySlotIds(f, readFileSync(join(root, V2, f), 'utf8'), table))
    console.log('wrote', Object.keys(table).length, 'files')
  }
}
