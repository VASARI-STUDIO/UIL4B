// An export never waits for ever and can be cancelled, and a downloaded kit is named after the kit.
//
// MUTATIONS (each turns a test here red): in exportThemeRequest.js drop the setTimeout from `limited`, or its 'abort' listener;
// in exportThemePicker.js leave the order number in themedZipName.
import test from 'node:test'
import assert from 'node:assert/strict'
import { ERROR_LINES, requestKitPage, requestThemeExport } from '../../src/utils/exportThemeRequest.js'
import { themedZipName } from '../../src/config/exportThemePicker.js'
import { failureMessage } from '../../src/utils/exportRefusal.js'

const auth = { auth: { currentUser: { getIdToken: async () => 'token' } } }
// A server that never answers; it rejects only when the request is aborted, as fetch does.
const silent = (seen) => (url, { signal }) => new Promise((_, reject) => {
  seen.signal = signal
  signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
})
const CALLS = {
  'a kit': (opts) => requestThemeExport({ theme: '38-foundry', row: 'guidelines', format: 'zip', design: {}, projectName: 'P' }, { loadAuth: async () => auth, ...opts }),
  'a kit page': (opts) => requestKitPage({ theme: '38-foundry', pageId: 'palette', design: {}, projectName: 'P' }, { loadAuth: async () => auth, ...opts }),
}

for (const [name, call] of Object.entries(CALLS)) {
  test(`${name}: a silent server is given up on, and the request is dropped`, async () => {
    const seen = {}
    const answer = await call({ fetchImpl: silent(seen), timeoutMs: 20 })
    assert.deepEqual(answer, { status: 'error', code: 'timed-out', line: ERROR_LINES['timed-out'] })
    assert.equal(seen.signal.aborted, true)
  })
  test(`${name}: an answer whose body never ends is given up on too`, async () => {
    const answer = await call({ fetchImpl: async () => ({ ok: true, status: 200, headers: new Headers(), json: () => new Promise(() => {}) }), timeoutMs: 20 })
    assert.equal(answer.code, 'timed-out')
  })
  test(`${name}: cancelling ends it at once, with nothing to say`, async () => {
    const seen = {}, control = new AbortController()
    const asked = call({ fetchImpl: silent(seen), signal: control.signal })
    setTimeout(() => control.abort(), 10)
    assert.deepEqual(await asked, { status: 'error', code: 'cancelled', line: '' })
    assert.equal(seen.signal.aborted, true)
    assert.equal((await call({ fetchImpl: silent({}), signal: control.signal })).code, 'cancelled', 'already cancelled before it began')
  })
}

test('the time limit says nothing was downloaded', () => {
  assert.equal(failureMessage(ERROR_LINES['timed-out']), 'This was taking too long, so we stopped it. Try again. Nothing was downloaded.')
})

test('a downloaded kit is named after the kit, with no order number', () => {
  assert.equal(themedZipName('Lumen', 'guidelines-html', '45-uil4b'), 'lumen-brand-guidelines-toolbook.zip')
  assert.equal(themedZipName('Lumen', 'guidelines-png', '43-daybook'), 'lumen-brand-guidelines-daybook-png.zip')
})
