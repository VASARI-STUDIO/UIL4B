// toolGroups(): the one list the header menu, the home tool index and /tools read.
import test from 'node:test'
import assert from 'node:assert/strict'
import { NAV_SECTIONS, createTools } from '../../src/data/toolTree.js'
import { toolGroups } from '../../src/data/toolGroups.js'
import { menuFamilies } from '../../src/components/nav/menuModel.js'

const menuColumns = () => NAV_SECTIONS.find((s) => s.id === 'create').columns.flat()

test('group labels are the header menu labels, in the menu order', () => {
  const labels = toolGroups({ includeBeta: true }).map((g) => g.label)
  const menu = menuColumns().filter((g) => g.tools.some((t) => !t.soon)).map((g) => g.label)
  assert.deepEqual(labels, menu)
  assert.ok(!labels.includes('Icons & emoji') && !labels.includes('Images & AI'))
})

test('no unbuilt tool is ever listed, and beta tools only when asked for', () => {
  const soon = new Set(createTools().filter((t) => t.soon).map((t) => t.id))
  const beta = new Set(createTools().filter((t) => t.beta && !t.soon).map((t) => t.id))
  const plain = toolGroups().flatMap((g) => g.tools)
  const withBeta = toolGroups({ includeBeta: true }).flatMap((g) => g.tools)
  assert.ok(plain.every((t) => !soon.has(t.id) && !beta.has(t.id)))
  assert.ok(withBeta.every((t) => !soon.has(t.id)))
  assert.equal(withBeta.length - plain.length, beta.size)
})

test('exclude removes tools, and a group emptied by it disappears', () => {
  const all = toolGroups()
  const first = all[0]
  const left = toolGroups({ exclude: first.tools.map((t) => t.id) })
  assert.ok(!left.some((g) => g.label === first.label))
  assert.equal(left.length, all.length - 1)
})

test('betaGroup lists every live tool exactly once, beta last, other groups in menu order', () => {
  const live = createTools().filter((t) => !t.soon).map((t) => t.id).sort()
  const groups = toolGroups({ betaGroup: true })
  const ids = groups.flatMap((g) => g.tools.map((t) => t.id))
  assert.deepEqual([...ids].sort(), live)
  assert.equal(new Set(ids).size, ids.length)
  const beta = createTools().filter((t) => t.beta && !t.soon)
  if (beta.length) {
    assert.equal(groups.at(-1).label, 'Beta')
    assert.deepEqual(groups.at(-1).tools.map((t) => t.id).sort(), beta.map((t) => t.id).sort())
  }
  const plain = toolGroups().map((g) => g.label)
  assert.deepEqual(groups.filter((g) => !g.beta).map((g) => g.label), plain)
})

test('the header menu lists the same groups, in the same order, with the same tools, as toolGroups()', () => {
  const create = NAV_SECTIONS.find((s) => s.id === 'create')
  const fam = menuFamilies(create).families.filter((f) => f.label !== 'Soon')
  const groups = toolGroups({ includeBeta: true })
  assert.deepEqual(fam.map((f) => f.label), groups.map((g) => g.label))
  assert.deepEqual(fam.map((f) => f.tools.map((t) => t.id)), groups.map((g) => g.tools.map((t) => t.id)))
  assert.ok(fam.map((f) => f.label).includes('Typography') && !fam.some((f) => f.label === 'Type'))
})
