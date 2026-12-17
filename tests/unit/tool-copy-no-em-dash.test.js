// House style: no em dash in words a person reads. Code comments may keep theirs.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const visible = (p) => fs.readFileSync(path.join(process.cwd(), p), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/(^|\s)\/\/.*$/gm, ' ')

for (const file of ['src/pages/RatioCalculator.jsx', 'src/pages/TypeScale.jsx']) {
  test(`${file} has no em dash outside comments`, () => {
    // Mutation: put an em dash back into a label, a hint or the option template.
    const hits = visible(file).split(/\r?\n/).filter((l) => l.includes('—'))
    assert.deepEqual(hits, [])
  })
}
