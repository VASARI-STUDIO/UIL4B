// Builds one kit of each type through the download's own path (renderThemeExport) and lists each zip's contents.
//   node scripts/kit-zip-trees.mjs [--out <folder>]   with --out, the four zips are written there for the other checks to read
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { renderThemeExport } from '../api/_lib/exportThemeRoute.js'

export const KITS = ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook']
export const DESIGN = {
  palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C', '#F4F1EA'] },
  fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } },
}

export async function buildKit(theme, { free = false, design = DESIGN, projectName = 'Plain Co' } = {}) {
  return renderThemeExport({ theme, row: 'slides', format: 'html', design, projectName, freeEdition: free })
}

// the entries of a zip (names and sizes), read from the central directory
export function zipEntries(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), n = buf.readUInt16LE(end + 10), out = []
  let p = buf.readUInt32LE(end + 16)
  for (let i = 0; i < n; i++) {
    const comp = buf.readUInt32LE(p + 20), raw = buf.readUInt32LE(p + 24), nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42)
    const name = buf.toString('utf8', p + 46, p + 46 + nl)
    out.push({ name, size: raw, comp, off }); p += 46 + nl + el + cl
  }
  return out
}

if (import.meta.url === new URL(process.argv[1], 'file:///').href || process.argv[1]?.endsWith('kit-zip-trees.mjs')) {
  const o = process.argv.indexOf('--out'), outDir = o > 0 ? process.argv[o + 1] : null
  if (outDir) mkdirSync(outDir, { recursive: true })
  for (const kit of KITS) {
    const r = await buildKit(kit)
    console.log(`\n${kit}  ${r.name}  (${r.zip.length} bytes)`)
    for (const e of zipEntries(r.zip)) console.log(`  ${e.name}  ${e.size}`)
    if (outDir) writeFileSync(join(outDir, `${kit}.zip`), r.zip)
  }
}
