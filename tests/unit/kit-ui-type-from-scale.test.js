import test from 'node:test'
import assert from 'node:assert/strict'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'

const design = (base, ratio) => ({
  palette: { base: '#2B5FD9', colors: ['#2B5FD9', '#F2B33D'] },
  fonts: { heading: { family: 'Inter', weight: 700 }, body: { family: 'Inter', weight: 400 } },
  typeScale: { base, ratio, lineHeight: 1.5 },
})
const sizes = (b) => Object.fromEntries(b.ui.type.map((t) => [t.token, t.size]))

test('the kit code tokens use the project type scale, not a house default', () => {
  const a = sizes(projectToBrand({ design: design(16, 1.5), projectName: 'Tidewater', date: '2026-12-09' }))
  assert.equal(a.body, 16)
  assert.equal(a.headline, Math.round(16 * 1.5 ** 4))
  assert.equal(a.title, Math.round(16 * 1.5 ** 3))
  assert.equal(a.caption, 12, 'nothing under 12 px')
  const b = sizes(projectToBrand({ design: design(18, 1.2), projectName: 'Tidewater', date: '2026-12-09' }))
  assert.equal(b.body, 18)
  assert.equal(b.headline, Math.round(18 * 1.2 ** 4))
  assert.notDeepEqual(a, b, 'two different scales give two different token sets')
})

test('every UI type token has a whole px size and line height', () => {
  const b = projectToBrand({ design: design(15, 1.333), projectName: 'Tidewater', date: '2026-12-09' })
  for (const t of b.ui.type) {
    assert.ok(Number.isInteger(t.size) && Number.isInteger(t.line), t.token)
    assert.ok(t.line >= t.size, t.token)
  }
})

test('the kit code tokens carry the project letter spacing, in em', () => {
  const d = design(16, 1.25)
  d.typeScale.headingSpacing = -0.02
  d.typeScale.bodySpacing = 0.01
  const t = Object.fromEntries(projectToBrand({ design: d, projectName: 'Tidewater', date: '2026-12-09' }).ui.type.map((x) => [x.token, x.tracking]))
  assert.equal(t.headline, -0.02)
  assert.equal(t.title, -0.02)
  assert.equal(t.body, 0.01)
  assert.equal(t.caption, 0.01)
})
