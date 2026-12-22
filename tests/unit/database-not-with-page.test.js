// The community and gallery pages draw their own content without the database
// library, so nothing they import statically may reach it. Follows static
// imports only, through the same swaps the build makes.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { DEFERRAL_SEAMS, seamSpecifier } from '../../vite.config.js'

const DATABASE = /^firebase\/(firestore|storage)$/
const PAGES = ['Community', 'CommunityPiece', 'CommunityProfile', 'PaletteGallery', 'GradientGallery']

const STATIC_IMPORT = /^[ \t]*(?:import|export)\s+(?:[^'"();]*?\bfrom\s*)?['"]([^'"]+)['"]/gm

function resolve(from, spec) {
  const seam = DEFERRAL_SEAMS.find(([name]) => seamSpecifier(name).test(spec))
  if (seam) return seam[1]
  const base = path.posix.join(path.posix.dirname(from), spec)
  return ['', '.js', '.jsx', '/index.js', '/index.jsx']
    .map((ext) => base + ext)
    .find((file) => fs.existsSync(file) && fs.statSync(file).isFile())
}

/** The import chain from `entry` to the database library, or null. */
function chainToDatabase(entry) {
  const seen = new Set([entry])
  const queue = [[entry]]
  while (queue.length) {
    const chain = queue.shift()
    const file = chain.at(-1)
    for (const [, spec] of fs.readFileSync(file, 'utf8').matchAll(STATIC_IMPORT)) {
      if (DATABASE.test(spec)) return [...chain, spec]
      if (!spec.startsWith('.')) continue
      const next = resolve(file, spec)
      if (!next || !/\.jsx?$/.test(next) || seen.has(next)) continue
      seen.add(next)
      queue.push([...chain, next])
    }
  }
  return null
}

test('the walk does find the database library where it is imported', () => {
  assert.ok(chainToDatabase('src/utils/communityQueueApi.js'))
  assert.ok(chainToDatabase('src/pages/Admin.jsx'))
})

for (const page of ['src/main.jsx', ...PAGES.map((name) => `src/pages/${name}.jsx`)]) {
  test(`${page} does not load the database library with its first scripts`, () => {
    assert.ok(fs.existsSync(page), `${page} has moved`)
    const chain = chainToDatabase(page)
    assert.equal(chain, null, chain?.join(' -> '))
  })
}
