// App Check start-up and fail-open behaviour (src/utils/appCheck.js).
//
// The module reads `import.meta.env`, imports `./sessionHint.js` and dynamically
// imports `firebase/app-check`. Node's runner has no Vite, so each scenario
// loads the real source from a data: URL with those three references pointed at
// per-test stand-ins. A data: URL is a new module each time, so the module's
// own state (started, retried) starts clean. `load` fails if any of the three
// substitutions stops matching, so a refactor cannot leave a silently unreal test.
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const SOURCE = fs.readFileSync(new URL('../../src/utils/appCheck.js', import.meta.url), 'utf8')

function transformed() {
  const swaps = [
    [/import\.meta\.env/g, 'globalThis.__ac.env'],
    [/import \{ readSessionHint \} from '\.\/sessionHint\.js'/, 'const readSessionHint = () => globalThis.__ac.hint'],
    [/import\('firebase\/app-check'\)/g, 'globalThis.__ac.importSdk()'],
  ]
  let out = SOURCE
  for (const [pattern, to] of swaps) {
    assert.ok(pattern.test(out), `appCheck.js no longer contains ${pattern}; update this test's stand-ins`)
    out = out.replace(pattern, to)
  }
  return out
}

let seq = 0
/**
 * Load a fresh copy. `sdk` is the fake firebase/app-check; `env` the Vite env;
 * `host` the page's hostname. Returns the module and counters.
 */
async function load({ env = { MODE: 'production', VITE_APPCHECK_SITE_KEY: 'site-key' }, host = 'uil4b.com', hint = false, sdk = {} } = {}) {
  const counts = { imports: 0, inits: 0 }
  const fake = {
    initializeAppCheck: (app, opts) => { counts.inits += 1; return { app, opts } },
    ReCaptchaEnterpriseProvider: class { constructor(key) { this.key = key } },
    getToken: async () => ({ token: 't' }),
    ...sdk,
  }
  globalThis.window = { location: { hostname: host } }
  globalThis.self = globalThis
  globalThis.__ac = {
    env,
    hint,
    importSdk: sdk.importSdk || (async () => { counts.imports += 1; return fake }),
  }
  const mod = await import(`data:text/javascript;base64,${Buffer.from(`${transformed()}\n// ${seq += 1}`).toString('base64')}`)
  return { mod, counts }
}

afterEach(() => {
  delete globalThis.window
  delete globalThis.__ac
  delete globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN
})

const APP = { name: 'app' }
const silenceWarn = () => { const orig = console.warn; console.warn = () => {}; return () => { console.warn = orig } }

test('with no site key it resolves null and never imports the SDK', async () => {
  const { mod, counts } = await load({ env: { MODE: 'production' } })
  mod.registerAppCheckApp(APP)
  assert.equal(await mod.ensureAppCheck(), null)
  assert.equal(counts.imports, 0)
})

test('in test mode it resolves null and never imports the SDK', async () => {
  const { mod, counts } = await load({ env: { MODE: 'test', VITE_APPCHECK_SITE_KEY: 'site-key' } })
  mod.registerAppCheckApp(APP)
  assert.equal(await mod.ensureAppCheck(), null)
  assert.equal(counts.imports, 0)
})

test('on localhost without a debug token it resolves null; a debug token starts it', async () => {
  const off = await load({ host: 'localhost' })
  off.mod.registerAppCheckApp(APP)
  assert.equal(await off.mod.ensureAppCheck(), null)
  assert.equal(off.counts.imports, 0)

  const on = await load({ host: 'localhost', env: { MODE: 'development', DEV: true, VITE_APPCHECK_SITE_KEY: 'k', VITE_APPCHECK_DEBUG_TOKEN: 'dbg' } })
  on.mod.registerAppCheckApp(APP)
  assert.ok(await on.mod.ensureAppCheck())
  assert.equal(globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN, 'dbg')
})

test('a production build ignores the debug token even when the variable is set', async () => {
  const { mod, counts } = await load({ host: 'localhost', env: { MODE: 'production', DEV: false, VITE_APPCHECK_SITE_KEY: 'k', VITE_APPCHECK_DEBUG_TOKEN: 'dbg' } })
  mod.registerAppCheckApp(APP)
  assert.equal(await mod.ensureAppCheck(), null)
  assert.equal(counts.imports, 0)
  assert.equal(globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN, undefined)
})

test('two calls give one import and one init, and the same promise', async () => {
  const { mod, counts } = await load()
  mod.registerAppCheckApp(APP)
  const a = mod.ensureAppCheck()
  const b = mod.ensureAppCheck()
  assert.equal(a, b)
  await a
  assert.deepEqual(counts, { imports: 1, inits: 1 })
})

test('registering the app starts App Check only when a saved-session hint exists', async () => {
  const without = await load({ hint: false })
  without.mod.registerAppCheckApp(APP)
  await new Promise((r) => setTimeout(r, 20))
  assert.equal(without.counts.imports, 0)

  const withHint = await load({ hint: true })
  withHint.mod.registerAppCheckApp(APP)
  await new Promise((r) => setTimeout(r, 20))
  assert.equal(withHint.counts.inits, 1)
})

test('withAppCheck runs fn after the token resolves', async () => {
  const order = []
  const { mod } = await load({ sdk: { getToken: async () => { await new Promise((r) => setTimeout(r, 10)); order.push('token'); return {} } } })
  mod.registerAppCheckApp(APP)
  const result = await mod.withAppCheck(() => { order.push('fn'); return 'done' })
  assert.equal(result, 'done')
  assert.deepEqual(order.slice(-2), ['token', 'fn'])
})

test('withAppCheck runs fn after the timeout when the token never resolves', async () => {
  const { mod } = await load({ sdk: { getToken: () => new Promise(() => {}) } })
  mod.registerAppCheckApp(APP)
  const start = Date.now()
  const result = await mod.withAppCheck(() => 'ran', 60)
  const waited = Date.now() - start
  assert.equal(result, 'ran')
  assert.ok(waited >= 55 && waited < 1000, `waited ${waited}ms`)
})

test('withAppCheck still runs fn, without throwing, when the token rejects', async () => {
  const restore = silenceWarn()
  try {
    const { mod } = await load({ sdk: { getToken: async () => { throw Object.assign(new Error('x'), { code: 'appCheck/fetch-status-error' }) } } })
    mod.registerAppCheckApp(APP)
    assert.equal(await mod.withAppCheck(() => 'ran', 500), 'ran')
  } finally { restore() }
})

test('withAppCheck hands fn\'s own rejection through unchanged', async () => {
  const { mod } = await load({ env: { MODE: 'test' } })
  const err = Object.assign(new Error('bad'), { code: 'auth/wrong-password' })
  await assert.rejects(mod.withAppCheck(() => { throw err }), (e) => e === err)
})

test('after one failed init the next call retries; after a second failure it stays failed', async () => {
  const restore = silenceWarn()
  try {
    let attempts = 0
    const { mod } = await load({ sdk: { importSdk: async () => { attempts += 1; throw new Error('chunk failed') } } })
    mod.registerAppCheckApp(APP)
    assert.equal(await mod.ensureAppCheck(), null)
    assert.equal(attempts, 1)
    assert.equal(await mod.ensureAppCheck(), null) // retry
    assert.equal(attempts, 2)
    assert.equal(await mod.ensureAppCheck(), null) // stays failed
    assert.equal(await mod.ensureAppCheck(), null)
    assert.equal(attempts, 2)
  } finally { restore() }
})

test('a retry that succeeds gives an instance', async () => {
  const restore = silenceWarn()
  try {
    let attempts = 0
    const good = { initializeAppCheck: () => ({ ok: true }), ReCaptchaEnterpriseProvider: class {}, getToken: async () => ({}) }
    const { mod } = await load({ sdk: { importSdk: async () => { attempts += 1; if (attempts === 1) throw new Error('once'); return good } } })
    mod.registerAppCheckApp(APP)
    assert.equal(await mod.ensureAppCheck(), null)
    assert.deepEqual(await mod.ensureAppCheck(), { ok: true })
  } finally { restore() }
})

test('the debug token is read only behind a DEV guard, and the SDK is never a static import', () => {
  assert.match(SOURCE, /import\.meta\.env\.DEV \? import\.meta\.env\.VITE_APPCHECK_DEBUG_TOKEN : undefined/)
  assert.equal((SOURCE.match(/VITE_APPCHECK_DEBUG_TOKEN/g) || []).length, 1)
  assert.doesNotMatch(SOURCE, /^import .*['"]firebase\//m)
})
