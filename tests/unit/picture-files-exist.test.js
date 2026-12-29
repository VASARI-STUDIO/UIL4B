import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { stripComments } from '../helpers/strip-comments.js'

const ROOT = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const PUBLIC = join(ROOT, 'public')
// A whole file path written in the source. Paths built from a variable are covered by their own tests.
const PATH = /["'`(\s](\/[\w-]+(?:\/[\w-]+)*\/[\w.-]+\.(?:webp|avif|jpe?g|png))(?=["'`)\s?])/g

const sources = readdirSync(join(ROOT, 'src'), { recursive: true }).map(String).filter((f) => /\.(jsx?|css)$/.test(f))

test('every picture the site names by its full path is in public', () => {
  const missing = []
  let seen = 0
  for (const f of sources) {
    for (const [, path] of stripComments(readFileSync(join(ROOT, 'src', f), 'utf8')).matchAll(PATH)) {
      seen++
      if (!existsSync(join(PUBLIC, path))) missing.push(`${f}: ${path}`)
    }
  }
  assert.ok(seen > 40, `only ${seen} picture paths were found, so the pattern has stopped matching`)
  // Mutation: point the dashboard's alt-text picture at a file that is not there.
  assert.deepEqual(missing, [])
})
