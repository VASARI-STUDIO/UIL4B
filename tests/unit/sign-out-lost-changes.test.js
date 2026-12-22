// Changes the browser refused to store are dropped on leaving the account, so
// sign-out and an account switch have to say so while they are still unsent.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { anyUnstored, registerUnstoredCheck } from '../../src/utils/unsentTracker.js'
import { stripJs } from '../helpers/strip-comments.js'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8')
const source = (rel) => stripJs(read(rel))

// signOutFlush.js imports extensionless paths Node does not resolve, so it runs
// with its imports removed (as in unsent-tracker.test.js).
const flushModule = vm.runInNewContext(
  `${read('src/utils/signOutFlush.js').replace(/^import\s[^\n]*\n/gm, '').replace(/^export /gm, '')}
;({ changesWouldBeLost, LOST_CHANGES_NOTE })`,
  { setTimeout, clearTimeout, Promise, anyUnsent: () => false, anyUnstored },
)

test('changes are lost only when they are both unstored and unsent', () => {
  for (const [unstored, unsent, lost] of [[true, true, true], [true, false, false], [false, true, false], [false, false, false]]) {
    assert.equal(flushModule.changesWouldBeLost({ isUnstored: () => unstored, isUnsent: () => unsent }), lost, `unstored ${unstored}, unsent ${unsent}`)
  }
})

test('a holder is asked for unstored changes until it leaves', () => {
  let holding = false
  const off = registerUnstoredCheck(() => holding)
  assert.equal(anyUnstored(), false)
  holding = true
  assert.equal(anyUnstored(), true)
  off()
  assert.equal(anyUnstored(), false)
})

test('the message says the changes will be lost', () => {
  assert.equal(flushModule.LOST_CHANGES_NOTE, 'Some changes couldn’t be saved in this browser and haven’t reached your account. If you continue, they will be lost.')
})

test('the saved projects report what storage refused', () => {
  assert.match(source('src/contexts/ProjectContext.jsx'), /registerUnstoredCheck\(\(\) => projectStore\.holding\(\) \|\| tombstoneStore\.holding\(\)\)/)
})

test('the header sign-out rows warn, and staying only closes the warning', () => {
  const src = source('src/components/nav/AccountSwitcher.jsx')
  assert.match(src, /kind: changesWouldBeLost\(\) \? 'losing' : 'unsent'/)
  assert.match(src, /issue\?\.kind === 'losing'[\s\S]*?\{LOST_CHANGES_NOTE\}[\s\S]*?refocusRef\.current = issue\.scope; setIssue\(null\) \}\}>Stay signed in<[\s\S]*?run\(issue\.scope, \{ anyway: true \}\)\}>Continue and lose them</)
})

test('an account switch stops to warn before it switches, and staying only closes the warning', () => {
  const src = source('src/components/nav/AccountSwitcher.jsx')
  assert.match(src, /await flushAccountSync\(\)\s*if \(!anyway && changesWouldBeLost\(\)\) \{[^}]*setLosing\(acct\)\s*return\s*\}\s*const res = await switchAccount\(acct\)/)
  assert.match(src, /\{losing && \([\s\S]*?\{LOST_CHANGES_NOTE\}[\s\S]*?stayedRef\.current = losing\.uid; setLosing\(null\) \}\}>Stay signed in<[\s\S]*?onSwitch\(losing, \{ anyway: true \}\)\}>Continue and lose them</)
})

test('the Settings sign-out row warns, and staying only closes the warning', () => {
  const src = source('src/pages/Settings.jsx')
  assert.match(src, /setSignOutIssue\(changesWouldBeLost\(\) \? 'losing' : 'unsynced'\)/)
  assert.match(src, /signOutIssue === 'losing'\s*\? LOST_CHANGES_NOTE/)
  assert.match(src, /setSignOutIssue\(''\)\} disabled=\{signingOut\}>Stay signed in<[\s\S]*?signOut\(\{ anyway: true \}\)\} disabled=\{signingOut\}>Continue and lose them</)
})
