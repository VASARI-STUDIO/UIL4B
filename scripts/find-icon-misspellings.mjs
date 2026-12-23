// Lists icon-name words that look like a misspelling of a much commoner word, to be checked by
// hand before any goes into src/data/iconSpellings.js. Reads the saved pack name lists.
//   node scripts/find-icon-misspellings.mjs
import { readdirSync, readFileSync } from 'node:fs'
import { editDistance } from '../src/utils/iconSearch.js'

const dir = new URL('../public/iconify/collections/', import.meta.url)
const count = new Map()
const example = new Map()
for (const file of readdirSync(dir)) {
  const d = JSON.parse(readFileSync(new URL(file, dir), 'utf8'))
  for (const name of new Set([...(d.uncategorized ?? []), ...Object.values(d.categories ?? {}).flat()])) {
    for (const part of new Set(name.split('-'))) {
      if (!/^[a-z]{4,}$/.test(part)) continue
      count.set(part, (count.get(part) ?? 0) + 1)
      if (!example.has(part)) example.set(part, `${file.replace('.json', '')}:${name}`)
    }
  }
}
const common = [...count].filter(([, n]) => n >= 6)
for (const [word, n] of [...count].sort()) {
  const near = common.filter(([good, m]) => m >= n * 4 && good.length >= 5 && good[0] === word[0]
    && word.length >= 5 && `${good}s` !== word && `${word}s` !== good && `${good}d` !== word
    && editDistance(word, good, 1) === 1).sort((a, b) => b[1] - a[1])
  if (near.length) console.log(`${word}(${n})>${near[0][0]} ${example.get(word)}`)
}
