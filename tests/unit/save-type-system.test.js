// A saved type system keeps what was on screen, and the project says so.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { projectSnapshot, typeSystemPatch } from '../../src/utils/designPatch.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { projectDigest } from '../../src/utils/userHome.js'
import { ownFont, ownTypeScale } from '../../src/utils/typeHandoff.js'

const saved = (shown) => projectSnapshot(DEFAULT_DESIGN, { patch: typeSystemPatch(shown) })
const inter = (weight) => ({ family: 'Inter', weight, category: 'sans-serif' })
const set = (design) => Object.fromEntries(projectDigest({ design }).parts.map((p) => [p.id, p.done]))

for (const [name, base, ratio] of [['the tool’s opening scale', 15, 1.618], ['the blank project’s own numbers', 16, 1.25]]) {
  test(`saving ${name} untouched sets the type scale and the pair`, () => {
    const design = saved({ base, ratio, lineHeight: 1.5, headingSpacing: 0, bodySpacing: 0, heading: inter(700), body: inter(400) })
    assert.equal(set(design)['type-scale'], true)
    assert.equal(set(design).fonts, true)
    assert.equal(design.typeScale.base, base)
    assert.equal(design.typeScale.ratio, ratio)
    // Reopened, and exported, it is the same scale and pair.
    assert.equal(ownTypeScale(design)?.ratio, ratio)
    assert.equal(ownFont(design, 'heading')?.family, 'Inter')
  })
}

test('both type tools hand the save what is on screen', () => {
  for (const file of ['TypeScale.jsx', 'FontMatcher.jsx']) {
    assert.match(readFileSync(new URL(`../../src/pages/${file}`, import.meta.url), 'utf8'), /shown(:|=\{)/, file)
  }
  const hook = readFileSync(new URL('../../src/hooks/useSaveTypeSystem.js', import.meta.url), 'utf8')
  assert.match(hook, /saveProject\(trimmed, \{ patch: typeSystemPatch\(shown\) \}\)/)
  assert.match(hook, /overwriteProject\(project\.id, \{ patch: typeSystemPatch\(shown\), fill: /)
})
