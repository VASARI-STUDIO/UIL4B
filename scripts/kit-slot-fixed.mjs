// The text slots that are the book's own working: a folio, a figure, a colour code, text with no words in it. Each is found once, from the kit's sample and a plain project
// render, and written down by slot id in kit-slot-fixed.json: "<kit theme id>|<slot id>": 1. The book reads that table by id (FIXED_IDS in
// 08_v2_book/lib/blocks.js, patched in by kit-slot-patches.mjs), so the words a project draws never decide whether a slot is fixed: a brand called
// "3M" or "H&M" keeps every slot a longer name has.
//
//   node scripts/kit-slot-fixed.mjs            write scripts/kit-slot-fixed.json
//   node scripts/kit-slot-fixed.mjs --check    exit 1 when it is out of date
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { slotProbe } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/blocks.js'
import { KITS, SIZES, renderKitPages } from './kit-render-pages.mjs'

export const FIXED_FILE = join(dirname(fileURLToPath(import.meta.url)), 'kit-slot-fixed.json')

export async function fixedIds() {
  const seen = new Map()   // slot id -> true once any drawing of it holds words
  try {
    for (const kit of KITS) for (const size of SIZES) {
      slotProbe.judge = (e) => { const k = `${e.P.theme.id}|${e.id}`; seen.set(k, Boolean(seen.get(k)) || e.words) }
      for (const shape of ['sample', 'project']) await renderKitPages(kit, shape, size)
    }
  } finally { slotProbe.judge = null }
  // a slot that holds words in any drawing, in the sample or in a plain project, is a slot in every one
  return Object.fromEntries([...seen].filter(([, words]) => !words).map(([k]) => [k, 1]).sort(([a], [b]) => a.localeCompare(b)))
}
export const fixedText = (m) => JSON.stringify(m, null, 1) + '\n'

if (process.argv[1] && process.argv[1].endsWith('kit-slot-fixed.mjs')) {
  const text = fixedText(await fixedIds())
  if (process.argv.includes('--check')) {
    if (!existsSync(FIXED_FILE) || readFileSync(FIXED_FILE, 'utf8').replace(/\r\n/g, '\n') !== text) { console.log('out of date: kit-slot-fixed.json'); process.exit(1) }
  } else { writeFileSync(FIXED_FILE, text); console.log('wrote', Object.keys(JSON.parse(text)).length, 'fixed ids') }
}
