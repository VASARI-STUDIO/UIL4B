// The kit copy under api/_lib/exportThemes/fonts/v2 is the unedited source plus the patches plus the slot ids table.
//  1. ROUND TRIP: building that again from git into a scratch folder gives the working tree, file for file.
//     MUTATION: edit any file under fonts/v2 by hand (or change a patch in scripts/sync-v2-kits.mjs without re-syncing); the test names the file.
//  2. HASH: a changed call makes the ids step throw, naming the file and line, instead of placing ids by position.
//     MUTATION: in applySlotIds (scripts/kit-slot-ids.mjs) drop the `h !== hashOf(...)` check; the throw test fails.
//  3. LENGTH: a call added or removed also stops the ids step.
//     MUTATION: drop the `calls.length !== list.length` check.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BASE_REF, V2_REL, layerFromGit, readTree } from '../../scripts/kit-slot-layer.mjs'
import { applySlotIds, findCalls, TABLE_FILE } from '../../scripts/kit-slot-ids.mjs'

const ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)))
const haveBase = (() => { try { execFileSync('git', ['cat-file', '-e', `${BASE_REF}^{commit}`], { cwd: ROOT, stdio: 'ignore' }); return true } catch { return false } })()
const skip = haveBase ? false : `git ref ${BASE_REF} is not in this clone`
const table = JSON.parse(readFileSync(TABLE_FILE, 'utf8'))

test('1. the kit copy is the source plus patches plus the ids table', { skip }, () => {
  const dir = mkdtempSync(join(ROOT, 'scripts', '.sync-test-'))
  try {
    const built = readTree(layerFromGit(BASE_REF, dir))
    const have = readTree(join(ROOT, V2_REL))
    const differ = Object.keys({ ...built, ...have }).filter((p) => built[p] !== have[p])
    assert.deepEqual(differ, [], 'files that differ between a rebuild and the working tree')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('2. a changed call stops the ids step with its file and line; 3. so does a missing one', { skip }, () => {
  const dir = mkdtempSync(join(ROOT, 'scripts', '.sync-test-'))
  try {
    const root = layerFromGit(BASE_REF, dir, { ids: false })
    const rel = Object.keys(table).find((f) => table[f].length > 2)
    const src = readFileSync(join(root, rel), 'utf8').replace(/\r\n/g, '\n')
    assert.ok(applySlotIds(rel, src, table).includes("id: '"), 'the unchanged source takes its ids')
    const call = findCalls(src)[1]
    const line = src.slice(0, call.index).split('\n').length
    const changed = src.slice(0, call.at) + ' /* changed */' + src.slice(call.at)
    assert.throws(() => applySlotIds(rel, changed, table), (e) => e.message.includes(`${rel}:${line} `), 'names the file and line of the changed call')
    // a call added to the file: the count no longer matches
    const extra = src + '\n' + src.slice(call.index, call.at - 1) + call.text + '})\n'
    assert.throws(() => applySlotIds(rel, extra, table), /calls to name/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
