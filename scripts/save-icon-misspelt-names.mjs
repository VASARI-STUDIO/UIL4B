// Saves the icons filed under the wrong spellings in src/data/iconSpellings.js, so a search for the
// right word finds them without asking for each. Run it after changing that list.
//   node scripts/save-icon-misspelt-names.mjs
import { writeFileSync } from 'node:fs'
import { RIGHT_SPELLING } from '../src/data/iconSpellings.js'

const found = new Set()
for (const wrong of RIGHT_SPELLING.keys()) {
  const res = await fetch(`https://api.iconify.design/search?${new URLSearchParams({ query: wrong, limit: '999' })}`)
  if (!res.ok) throw new Error(`no answer for ${wrong}: ${res.status}`)
  for (const id of (await res.json()).icons ?? []) if (id.split(':')[1].split('-').includes(wrong)) found.add(id)
  await new Promise(resolve => setTimeout(resolve, 150))
}
writeFileSync(new URL('../src/data/iconMisspeltNames.js', import.meta.url),
  `// Icons filed under a wrong spelling. Written by scripts/save-icon-misspelt-names.mjs.\nexport const ICON_MISSPELT_NAMES = '${[...found].sort().join(' ')}'\n`)
console.log(`${found.size} icons`)
