// An OBJ with a huge face count is refused by a cheap pre-scan, before
// OBJLoader's synchronous parse can freeze the tab.
import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const load = (p) => import(pathToFileURL(path.join(process.cwd(), p)).href)
const { countObjTriangles, assertObjWithinCap, OBJ_TOO_MANY_FACES } = await load('src/utils/mesh/objCap.js')

test('counts the triangles a quad and a triangle fan into', () => {
  assert.equal(countObjTriangles('v 0 0 0\nf 1 2 3 4\nf 1 2 3\n'), 3)
})

test('a file under the cap is accepted', () => {
  assert.doesNotThrow(() => assertObjWithinCap('f 1 2 3\n'.repeat(100), 1000))
})

test('a file with too many faces is refused, and the scan stops early', () => {
  const text = 'f 1 2 3\n'.repeat(2000)
  assert.throws(() => assertObjWithinCap(text, 1000), (e) => e.message === OBJ_TOO_MANY_FACES && e.limit === 1000)
  assert.ok(countObjTriangles(text, 1000) <= 1001, 'stops counting once past the cap')
})

test('one face with millions of corners is refused quickly', () => {
  const fan = `f ${'1 '.repeat(200000)}\n`
  const t = performance.now()
  assert.throws(() => assertObjWithinCap(fan, 1000))
  assert.ok(performance.now() - t < 1000)
})

// The default cap is the one the tool actually uses (meshEngine calls assertObjWithinCap(objText) with no cap),
// so the tests above, which pass their own cap, cannot catch it being raised to a freeze-the-tab number.
const { OBJ_TRIANGLE_CAP } = await load('src/utils/mesh/objCap.js')

test('the default cap is five million triangles', () => {
  assert.equal(OBJ_TRIANGLE_CAP, 5_000_000)
})

test('with no cap given, a file over five million triangles is refused', () => {
  const text = 'f 1 2 3 4\n'.repeat(2_600_000) // 2 triangles each, 5.2 million
  assert.throws(() => assertObjWithinCap(text), (e) => e.message === OBJ_TOO_MANY_FACES && e.limit === 5_000_000)
})
