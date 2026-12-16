// The prompt tool runs OpenRouter as primary and Gemini as fallback, and the
// fallback is SILENT: a wrong, revoked or rate-limited OpenRouter key produces a
// perfectly good generation from Gemini, so the app looks healthy while the
// primary provider is dead. Nothing in the UI changes. Nothing is counted.
//
// WHAT THIS GUARDS. The only way anyone can tell the two apart is the `provider`
// field on the generation response, and the durable record that a failover
// happened is the provider-health counter plus one console.error line. All of
// it is easy to lose in a refactor, and losing any of it is invisible — which
// is the same fault one level up.
//
// The owner procedure for closing `openrouter-path-verification` is to read
// `provider` in devtools. These tests are what keep that procedure from
// quietly becoming impossible.
//
// ── WHAT CHANGED, AND WHY (2026-09-08) ──────────────────────────────────────
//
// The provider race used to be asserted by REGEX over the body of
// runGeneratePrompt: a match for `provider = 'openrouter'`, one for the
// `console.error('OpenRouter failed` inside a catch, an index comparison to
// prove callOpenRouter came before callGemini, and `configured:` values read
// out of the TASKS literal with a capture group. All of it proved the source
// CONTAINED those things. None of it proved a dead OpenRouter produced a
// response that said gemini, or that the health counter was written before the
// 502 went out, or that the alert did not fire twice in a day — the three
// things a refactor is most likely to break while leaving every string in
// place.
//
// api/ai.js is plain ESM, but it cannot be driven through its default export
// here: the handler verifies a Firebase ID token before it reaches any task,
// and runGeneratePrompt is not exported. So the module body is EXECUTED under
// node:vm with its eight _lib imports replaced by stubs that record what they
// are asked to do (a Firestore that keeps the documents it is handed, a fetch
// that answers per host and logs the order it was called in, a console that
// keeps its error lines) and with process.env under the test's control, which
// is what lets one file exercise "OpenRouter key missing", "both keys set" and
// "alerting unprovisioned" against the same source. Same harness shape as
// modal-contract.test.js and reduced-motion-resolution.test.js.
//
// The pure exports — buildProviderHealthPatch, summariseProviderHealth,
// describeProvider — were already imported for real and stay that way.
//
// WHAT STAYS A SOURCE ASSERTION, and why, one by one:
//   · src/pages/AiPromptGenerator.jsx and src/pages/Admin.jsx: .jsx cannot be
//     loaded here, and what is guarded on each is a WIRING LINE — that the
//     page keeps `data.provider` off the response, hands it to describeProvider,
//     and fetches the diagnostic behind the admin check. The behaviour on the
//     other side of each line (what describeProvider returns; what the
//     diagnostic refuses to a non-admin) is executed below, so the regex is
//     only ever proving the page still calls it. A helper that is right and
//     unwired is the failure this repository has already paid for.
//   · docs/OWNER-ACTIONS.md: the document is the artefact.
//   · the api/ route count: the files on disk are the artefact.
//   · firestore.rules: rules cannot be evaluated outside the emulator, and the
//     emulator layer is tests/rules/firestore-rules.test.js, which proves a
//     signed-in client and an anonymous one are both refused provider-health.
//     That suite needs a JDK and does not run under `npm run test:unit`, so the
//     one-line absence check is kept here so every unit run still checks the
//     property the code comment in api/ai.js relies on; the collection NAME is
//     pinned behaviourally below, from the path the executed write goes to.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { mailFrom, sendingDomainConfigured, REPLY_TO } from '../../api/_lib/mail.js'
import vm from 'node:vm'
import { timingSafeEqual as nodeTimingSafeEqual } from 'node:crypto'

import { cleanKey } from '../../api/_lib/env.js'
import { usageDayKey, usageMonthKey } from '../../api/_lib/aiUsage.js'
import {
  altTextGenerationConfig,
  altTextOutcome,
  altTextCutoffReply,
  ALT_TEXT_CUTOFF_REFUND_CAP,
  ALT_TEXT_CUTOFF_ERRORS,
  thinkingConfigFor,
} from '../../api/_lib/altText.js'
import { classifyGeminiFinish, emptyReplyError, MAX_TOKENS_EMPTY_MESSAGE } from '../../api/_lib/geminiFinish.js'
import {
  geminiRegionBlocked, REGION_BLOCKED_STATUS, REGION_BLOCKED_CODE, REGION_BLOCKED_ERROR,
} from '../../api/_lib/geoBlock.js'
import { emailGateBody } from '../../api/_lib/emailGate.js'
import { stripJs } from '../helpers/strip-comments.js'

const AI_PATH = 'api/ai.js'

// ── Loading api/ai.js ───────────────────────────────────────────────────────

const aiSource = fs.readFileSync(path.join(process.cwd(), AI_PATH), 'utf8')

const INC = Symbol('FieldValue.increment(1)')
const OPENROUTER_KEY = 'sk-or-v1-0123456789abcdef0123456789abcdef'
const GEMINI_KEY = 'AIzaSy-gemini-0123456789abcdef'

/** A Response-like object for the fetch stub. */
const ok = (json) => ({ ok: true, status: 200, json: async () => json, text: async () => JSON.stringify(json) })
const fail = (status, text = '') => ({ ok: false, status, json: async () => ({}), text: async () => text })

const OPENROUTER_ANSWER = ok({ choices: [{ message: { content: 'A prompt from OpenRouter' } }] })
const GEMINI_ANSWER = ok({ candidates: [{ content: { parts: [{ text: 'A prompt from Gemini' }] } }] })

/**
 * Execute api/ai.js against stubs, and hand back the things a test drives —
 * runGeneratePrompt, the task registry, the HTTP handler — plus the ledgers the
 * stubs kept: every fetch in order, every Firestore write, every console.error.
 */
function loadAi({
  env = { OPENROUTER_API_KEY: OPENROUTER_KEY, GEMINI_API_KEY: GEMINI_KEY },
  openrouter = OPENROUTER_ANSWER,
  gemini = GEMINI_ANSWER,
  admin = { ok: true },
  credential = null,
  stubs = {},
} = {}) {
  let out = aiSource

  const rewrite = (re, to, what) => {
    assert.match(out, re,
      `this harness could not find ${what} in ${AI_PATH}. The file was refactored; `
      + 'update the rewrite so this test keeps executing the real source. Do NOT delete '
      + 'the test — it guards a failover that is silent by design.')
    out = out.replace(re, to)
  }

  // Every import, single- or multi-line. Non-greedy up to the first
  // ` from '…'` so a braced list stops at its own module specifier.
  const IMPORT = /^import\s[\s\S]*?\sfrom\s+'[^']+'\r?\n/m
  let imports = 0
  while (IMPORT.test(out)) { rewrite(IMPORT, '', `import #${imports + 1}`); imports += 1 }
  assert.ok(imports >= 6, `${AI_PATH} has ${imports} imports; the harness expected its _lib block`)
  assert.ok(!/^\s*import\s/m.test(out), `${AI_PATH} still has an import the harness did not strip`)

  rewrite(/^export default async function handler/m, 'async function handler', 'the default export')
  while (/^export (const|function) /m.test(out)) {
    rewrite(/^export (const|function) /m, '$1 ', 'a named export')
  }
  assert.ok(!/^\s*export\s/m.test(out), `${AI_PATH} still has an export the harness did not strip`)

  // ── the ledgers ──
  const fetches = []
  const writes = []
  const errors = []
  const store = new Map()        // Firestore documents by path
  const created = new Set()      // paths .create() has been called on

  const docRef = (docPath) => ({
    path: docPath,
    async set(data, opts) { writes.push({ path: docPath, data, opts }); store.set(docPath, { ...(store.get(docPath) || {}), ...data }) },
    async create(data) {
      if (created.has(docPath)) throw new Error(`${docPath} already exists`)
      created.add(docPath)
      writes.push({ path: docPath, data, create: true })
      store.set(docPath, data)
    },
    async get() { return { data: () => store.get(docPath) } },
  })
  const db = {
    doc: docRef,
    async getAll(...refs) { return refs.map((r) => ({ data: () => store.get(r.path) })) },
  }

  const sandbox = {
    console: { error: (...a) => errors.push(a.map(String).join(' ')), log() {}, warn() {} },
    process: { env: { ...env }, version: process.version },
    fetch: async (url, opts) => {
      fetches.push({ url, opts })
      if (url.startsWith('https://openrouter.ai/')) return openrouter
      if (url.startsWith('https://generativelanguage.googleapis.com/')) return gemini
      if (url.startsWith('https://api.resend.com/')) return ok({ id: 'email' })
      throw new Error(`unexpected fetch to ${url}`)
    },
    setTimeout, clearTimeout, AbortController, Buffer,
    // api/_lib stubs — only what the paths under test touch; the rest throw
    // so a test that wanders into them says so.
    cleanKey,
    nodeTimingSafeEqual,
    // api/_lib/mail.js — the outbound sender. Stubbed with the REAL helpers
    // rather than a literal so a change to the fallback shows up here: the
    // diagnostic prints mailFrom()'s answer, and the two failover tests below
    // assert an email was sent with it.
    mailFrom: () => mailFrom({ ...env }),
    sendingDomainConfigured: () => sendingDomainConfigured({ ...env }),
    REPLY_TO,
    adminDb: () => db,
    adminAuth: () => ({ verifyIdToken: async () => { throw new Error('not modelled here') } }),
    credentialProblem: () => credential,
    FieldValueIncrement: async () => INC,
    requireAdmin: async () => admin,
    // api/_lib/aiUsage.js — the real day and month keys, so the provider-health
    // window reads the same documents the handler writes.
    usageDayKey, usageMonthKey,
    serveUsage: () => { throw new Error('not modelled here') },
    planForUser: () => { throw new Error('not modelled here') },
    dailyLimitFor: () => { throw new Error('not modelled here') },
    monthlyLimitFor: () => { throw new Error('not modelled here') },
    modelFor: () => { throw new Error('not modelled here') },
    classifyGeminiFinish,
    emptyReplyError,
    MAX_TOKENS_EMPTY_MESSAGE,
    BRAND_STARTER_TOOL_ID: 'brand-starter',
    MAX_PROMPT_CHARS: 0, MIN_PROMPT_CHARS: 0, PALETTE_MIN_ROLES: 0, PALETTE_MAX_ROLES: 0,
    BASE_MIN: 0, BASE_MAX: 0, RATIO_MIN: 0, RATIO_MAX: 0,
    fontChoiceList: () => [], generationBucket: () => ({}), exhaustedError: () => ({}),
    parseStarterJson: () => ({}), sanitizeBrandStarter: () => ({}), runMeteredTask: () => {},
    altTextGenerationConfig: () => { throw new Error('not modelled here') },
    altTextOutcome: () => { throw new Error('not modelled here') },
    altTextCutoffReply: () => { throw new Error('not modelled here') },
    ALT_TEXT_CUTOFF_REFUND_CAP,
    aiAccountRefusal: () => { throw new Error('not modelled here') },
    aiSharedRefusal: () => { throw new Error('not modelled here') },
    imagePayloadProblem: () => null,
    accountAgeFor: async () => null,
    // The real, pure thinking-config picker the Gemini calls use.
    thinkingConfigFor,
    // api/_lib/geoBlock.js — the real, pure region gate.
    geminiRegionBlocked, REGION_BLOCKED_STATUS, REGION_BLOCKED_CODE, REGION_BLOCKED_ERROR,
    // api/_lib/emailGate.js — the real, pure email gate.
    emailGateBody,
    // api/_lib/http.js — the response shape is the real one; only the log
    // line goes to the ledger, so a test can read what was kept server-side.
    failRequest: (res, { status = 500, scope, message, err = null }) => {
      errors.push(`${scope} failed: ${err?.message || ''}`)
      return res.status(status).json({ error: message })
    },
    // Per-test replacements for the stubs above, for the paths a test drives.
    ...stubs,
  }

  const body = `(function(){\n${out}\n;return { runGeneratePrompt, TASKS, handler, PROVIDER_HEALTH };\n})()`
  const api = vm.runInNewContext(body, sandbox, { filename: AI_PATH })

  /** A res the way Vercel hands one to a route: chainable status().json(). */
  const response = () => ({
    statusCode: 200, headers: {}, body: undefined,
    status(code) { this.statusCode = code; return this },
    json(payload) { this.body = payload; return this },
    setHeader(k, v) { this.headers[k] = v },
  })

  const METER = { plan: { id: 'free' }, limit: 5, used: 1, monthUsed: 3, monthLimit: 60 }

  /** One generate-prompt call. Returns { result, res } — result is the body
   *  runGeneratePrompt returns on success, undefined when it answered via res. */
  const generate = async (description = 'a red bicycle at dusk') => {
    const res = response()
    const result = await api.runGeneratePrompt({ body: { description } }, res, METER)
    // On the error paths the function returns whatever res.json() returned —
    // the res itself here — so a generation is only a generation when it is
    // not the response object.
    return { result: result === res ? undefined : result, res }
  }

  return { ...api, fetches, writes, errors, store, response, generate }
}

const hosts = (ai) => ai.fetches.map((f) => new URL(f.url).hostname)
const healthWrites = (ai) => ai.writes.filter((w) => !w.create)

// ── The harness runs the real file ──────────────────────────────────────────

test('the harness executes api/ai.js, so nothing below is vacuous', () => {
  // Positive control. If the rewrites produced a module that defined nothing,
  // every "was not called" assertion below would pass on it.
  const ai = loadAi()
  assert.equal(typeof ai.runGeneratePrompt, 'function')
  assert.equal(typeof ai.handler, 'function')
  assert.deepEqual(Object.keys(ai.TASKS).sort(), ['alt-text', 'brand-starter', 'generate-prompt', 'scan-photo'],
    'the task registry changed shape — check the harness still reaches the real one')
})

// ── The race, EXECUTED ──────────────────────────────────────────────────────

test('THE ONE THAT MATTERS: a generation says which provider served it', async () => {
  // Without this field there is NO way, from outside the deployment, to tell a
  // healthy OpenRouter from a dead one — both return a good prompt. It is the
  // whole of the owner procedure for checking it.
  const healthy = loadAi()
  const { result } = await healthy.generate()
  assert.ok(result, 'a healthy OpenRouter did not produce a generation')
  assert.equal(result.provider, 'openrouter', 'a response served by OpenRouter does not say so')
  assert.equal(result.prompt, 'A prompt from OpenRouter')

  const dead = loadAi({ openrouter: fail(401, '{"error":"invalid key"}') })
  const fallback = (await dead.generate()).result
  assert.ok(fallback, 'a dead OpenRouter took the tool down instead of failing over')
  assert.equal(fallback.provider, 'gemini', 'a response served by the Gemini fallback does not say so')
  assert.equal(fallback.prompt, 'A prompt from Gemini')

  assert.notEqual(result.provider, fallback.provider,
    'the two providers report the same name — the field could not distinguish them')
})

test('OpenRouter is the primary: it is tried first, and Gemini only if nothing came back', async () => {
  // If the order ever reverses, "primary provider" becomes a false statement in
  // the docs, the backlog and the module board — and every response would say
  // gemini, which reads as a failure that has not happened.
  const healthy = loadAi()
  await healthy.generate()
  assert.deepEqual(hosts(healthy), ['openrouter.ai'],
    'with OpenRouter healthy, Gemini was called anyway (or OpenRouter was not)')

  const dead = loadAi({ openrouter: fail(500, 'upstream down') })
  await dead.generate()
  assert.deepEqual(hosts(dead), ['openrouter.ai', 'generativelanguage.googleapis.com'],
    'Gemini must be attempted AFTER OpenRouter fails, and only then')
})

test('OpenRouter is used when the key is stored under the OPEN_ROUTER_API name', async () => {
  // OPEN_ROUTER_API is an accepted alias for the key. Without it the key reads as
  // absent and generation falls through to Gemini.
  const ai = loadAi({ env: { OPEN_ROUTER_API: OPENROUTER_KEY, GEMINI_API_KEY: GEMINI_KEY } })
  const { result } = await ai.generate()
  assert.equal(result.provider, 'openrouter', 'the OPEN_ROUTER_API alias was not picked up')
  assert.deepEqual(hosts(ai), ['openrouter.ai'])
  assert.equal(ai.fetches[0].opts.headers.Authorization, `Bearer ${OPENROUTER_KEY}`)

  // The canonical name still wins when both are set.
  const both = loadAi({ env: { OPENROUTER_API_KEY: OPENROUTER_KEY, OPEN_ROUTER_API: 'sk-or-v1-other' } })
  await both.generate()
  assert.equal(both.fetches[0].opts.headers.Authorization, `Bearer ${OPENROUTER_KEY}`)
})

test('the OpenRouter request keeps prompts on an allowlist of US zero-retention hosts', async () => {
  const ai = loadAi()
  await ai.generate()
  const sent = JSON.parse(ai.fetches[0].opts.body)
  // The exact object: widening the allowlist, dropping a privacy flag or going
  // back to a denylist (`ignore`) all fail here.
  assert.deepEqual(sent.provider, { only: ['deepinfra'], data_collection: 'deny', zdr: true })
  assert.deepEqual(sent.provider.only, ['deepinfra'], 'only the US host may be routed to')
  assert.equal(sent.provider.data_collection, 'deny')
  assert.equal(sent.provider.zdr, true)
  assert.equal('ignore' in sent.provider, false, 'a denylist must not return')
})

test('a missing OpenRouter key is not a failover, it is a configuration', async () => {
  // Only Gemini is configured: the tool still works, the response still names
  // its provider, and nothing is counted as a FAILURE — no primary was tried.
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY } })
  const { result } = await ai.generate()
  assert.equal(result.provider, 'gemini')
  assert.deepEqual(hosts(ai), ['generativelanguage.googleapis.com'], 'OpenRouter was called without a key')
  const [write] = healthWrites(ai)
  assert.ok(write, 'the generation was not recorded at all')
  assert.equal(write.data.geminiOk, INC)
  assert.equal(write.data.openrouterFail, undefined, 'an untried primary was counted as a failure')
  assert.equal(write.data.lastFailoverAt, undefined, 'an untried primary was stamped as a failover')
})

test('a failover is not silent on the server, even though it is silent to the user', async () => {
  // One console.error is a thin record, but it is the ONLY immediate one: no
  // operator surface sees the request. Deleting it would leave the function
  // log with nothing to grep for.
  const ai = loadAi({ openrouter: fail(401, '{"error":"invalid key"}') })
  await ai.generate()
  assert.ok(ai.errors.some((line) => /OpenRouter failed/.test(line)),
    `the OpenRouter failure was swallowed without logging — a dead primary provider leaves no trace. Logged: ${JSON.stringify(ai.errors)}`)
  assert.ok(ai.errors.some((line) => /401/.test(line)), 'the log line does not carry the HTTP status')

  const healthy = loadAi()
  await healthy.generate()
  assert.deepEqual(healthy.errors, [], 'a healthy generation logged an error')
})

test('a failover is COUNTED, with the status, to the collection no client can reach', async () => {
  const ai = loadAi({ openrouter: fail(429, 'rate limited') })
  await ai.generate()
  const [write] = healthWrites(ai)
  assert.ok(write, 'nothing was written to provider health on a failover')
  assert.match(write.path, /^provider-health\/\d{4}-\d{2}-\d{2}$/,
    'the health counter is not a per-day document under provider-health/ — the rules test in '
    + 'tests/rules/firestore-rules.test.js proves THAT name is unreachable from a client, so a rename here must rename it there')
  assert.equal(write.path.split('/')[0], ai.PROVIDER_HEALTH)
  assert.equal(write.opts?.merge, true, 'the day document is overwritten rather than merged — a second request wipes the first')
  assert.equal(write.data.openrouterFail, INC)
  assert.equal(write.data.geminiOk, INC)
  assert.equal(write.data.lastFailoverStatus, '429', '429 vs 401 is out-of-credit vs wrong-key; the status is lost')
  assert.equal(write.data.lastFailoverServedBy, 'gemini')
})

test('the counter never persists the provider response body', async () => {
  // err.detail is the raw upstream body. Gateways have echoed the offending key
  // back inside one, and a health counter is not worth writing a credential
  // into Firestore for.
  const ai = loadAi({ openrouter: fail(401, `{"error":"invalid key ${OPENROUTER_KEY}"}`) })
  await ai.generate()
  const written = JSON.stringify(ai.writes.map((w) => w.data))
  assert.doesNotMatch(written, new RegExp(OPENROUTER_KEY), 'the raw provider response body was written to Firestore')
  assert.ok(!('lastFailoverDetail' in healthWrites(ai)[0].data), 'err.detail is persisted verbatim')
})

test('a provider failure never puts the upstream body or message in the response', async () => {
  // err.detail is the raw upstream body and err.message can quote the
  // provider's own error text. Both stay in the server log; the caller gets
  // fixed text, on the key-rejected answer and on the total-outage answer.
  const UPSTREAM = `invalid key ${OPENROUTER_KEY}`
  const rejected = loadAi({ openrouter: fail(401, UPSTREAM), gemini: fail(403, UPSTREAM) })
  const a = (await rejected.generate()).res
  assert.equal(a.statusCode, 502)
  assert.ok(!('detail' in a.body), `the 502 carried the upstream body: ${JSON.stringify(a.body)}`)
  assert.doesNotMatch(JSON.stringify(a.body), new RegExp(OPENROUTER_KEY))

  const down = loadAi({ openrouter: ok({ error: { message: `quota for ${OPENROUTER_KEY} spent` } }), gemini: fail(503, UPSTREAM) })
  const b = (await down.generate()).res
  assert.equal(b.statusCode, 502)
  assert.ok(!('detail' in b.body), `the 502 carried the upstream body: ${JSON.stringify(b.body)}`)
  assert.doesNotMatch(JSON.stringify(b.body), new RegExp(`${OPENROUTER_KEY}|Gemini 503`), 'the provider message reached the caller')
  assert.ok(down.errors.some((l) => l.includes('Gemini 503')), 'the provider message was not logged server-side')
})

test('the outcome is recorded BEFORE the error returns, so an outage is not lost', async () => {
  // Both providers down is the case worth waking someone for, and it is also
  // the path that returns early — so it is the one most easily left uncounted.
  const ai = loadAi({ openrouter: fail(500, 'or down'), gemini: fail(503, 'gem down') })
  const { result, res } = await ai.generate()
  assert.equal(result, undefined, 'a total outage returned a generation')
  assert.equal(res.statusCode, 502)
  assert.match(res.body.error, /unavailable/)
  const [write] = healthWrites(ai)
  assert.ok(write, 'a request that no provider served was not recorded — the total outage is invisible')
  assert.equal(write.data.noProvider, INC)
  assert.equal(write.data.openrouterFail, INC)
  assert.equal(write.data.geminiFail, INC)
  assert.equal(write.data.lastFailoverServedBy, 'nothing')
})

test('a rejected key is reported as a rejected key, and a rate limit as a retry', async () => {
  const rejected = loadAi({ openrouter: fail(401, 'bad key'), gemini: fail(403, 'bad key') })
  const a = (await rejected.generate()).res
  assert.equal(a.statusCode, 502)
  assert.match(a.body.error, /rejected the API key \(403\)/)
  assert.match(a.body.error, /OPENROUTER_API_KEY/, 'the message does not name the env var to fix')

  const limited = loadAi({ openrouter: fail(500, 'down'), gemini: fail(429, 'slow down') })
  const b = (await limited.generate()).res
  assert.equal(b.statusCode, 429)
  assert.equal(b.body.retryAfter, 10)
})

// ── The alt-text task, EXECUTED ─────────────────────────────────────────────

const ALT_STUBS = { modelFor: () => 'gemini-2.5-flash', altTextGenerationConfig, altTextOutcome, altTextCutoffReply }
const geminiReply = (finishReason, text) => ok({
  candidates: [{ content: { parts: text === undefined ? [] : [{ text }], role: 'model' }, finishReason }],
  usageMetadata: { thoughtsTokenCount: 280, candidatesTokenCount: 20 },
})
// `refundCapped` is what runMeteredTask hands the runner; the stub records the
// call and answers as the daily cap would ('refunded' | 'limit' | 'kept').
const altText = async (ai, { refund = 'refunded', tone = 'detailed' } = {}) => {
  const res = ai.response()
  const body = { task: 'alt-text', image: 'aGVsbG8=', mimeType: 'image/jpeg', tone }
  const calls = { refundCapped: 0 }
  const refundCapped = async () => { calls.refundCapped += 1; return refund }
  const result = await ai.TASKS['alt-text'].run({ body }, res, { plan: { id: 'free' }, limit: 5, used: 1, monthUsed: 3, monthLimit: 60, refundCapped })
  return { result: result === res ? undefined : result, res, calls }
}

test('alt-text sends Gemini a capped thinking budget and a generous ceiling', async () => {
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('STOP', 'A finished sentence.'), stubs: ALT_STUBS })
  await altText(ai)
  assert.deepEqual(hosts(ai), ['generativelanguage.googleapis.com'])
  const cfg = JSON.parse(ai.fetches[0].opts.body).generationConfig
  assert.deepEqual(cfg.thinkingConfig, { thinkingBudget: 0 },
    'without this, Gemini 2.5 spends the output ceiling on thinking and the reply stops mid-sentence')
  assert.ok(cfg.maxOutputTokens >= 1024, `ceiling ${cfg.maxOutputTokens} is too tight for thinking plus answer`)
})

test('alt-text: a finished reply is the result', async () => {
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('STOP', 'A finished sentence.'), stubs: ALT_STUBS })
  const { result } = await altText(ai)
  assert.equal(result?.altText, 'A finished sentence.')
  assert.ok(!('truncated' in result), 'a partial-answer flag is on the payload')
})

test('alt-text: a reply cut off at the ceiling answers as an error and returns no text', async () => {
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('MAX_TOKENS', 'Two people walk a dog along a'), stubs: ALT_STUBS })
  const { result, res } = await altText(ai)
  // Answering through res (result undefined) is what makes the metered unit refund.
  assert.equal(result, undefined, 'a cut-off reply was returned as a generation')
  assert.equal(res.statusCode, 502)
  assert.equal(res.body.finishReason, 'MAX_TOKENS')
  assert.equal(res.body.quotaSpent, false)
  assert.doesNotMatch(JSON.stringify(res.body), /walk a dog/, 'the partial text reached the client')
  assert.ok(ai.errors.some((line) => /token ceiling/.test(line)), 'a cut-off left no trace in the function log')
})

test('alt-text: a cut-off reply asks for the capped refund, and says what happened to the allowance', async () => {
  const cut = () => loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('MAX_TOKENS', 'Two people walk a dog along a'), stubs: ALT_STUBS })

  const granted = await altText(cut(), { refund: 'refunded' })
  assert.equal(granted.calls.refundCapped, 1, 'a cut-off reply must go through the capped refund')
  assert.equal(granted.res.body.quotaSpent, false)
  assert.equal(granted.res.body.error, ALT_TEXT_CUTOFF_ERRORS.refunded)
  assert.match(granted.res.body.error, /Nothing came off your allowance/)
  assert.ok(!('usage' in granted.res.body), 'a refunded attempt must not report a spent unit')

  const limit = await altText(cut(), { refund: 'limit' })
  assert.equal(limit.res.statusCode, 502)
  assert.equal(limit.res.body.quotaSpent, true, 'past the cap the unit stays spent and the reply must say so')
  assert.equal(limit.res.body.error, ALT_TEXT_CUTOFF_ERRORS.limit)
  // Round-tripped as it goes over the wire; the object itself is from the vm realm.
  assert.deepEqual(JSON.parse(JSON.stringify(limit.res.body.usage ?? null)), { used: 2, limit: 5, remaining: 3, monthUsed: 4, monthLimit: 60, monthRemaining: 56 },
    'a counted attempt must carry the new usage so the meter shows it')

  const kept = await altText(cut(), { refund: 'kept' })
  assert.equal(kept.res.body.quotaSpent, true)
  assert.equal(kept.res.body.error, ALT_TEXT_CUTOFF_ERRORS.kept)

  for (const { res } of [limit, kept]) {
    assert.doesNotMatch(res.body.error, /Nothing came off your allowance/, 'an unrefunded attempt was told it was free')
  }
  assert.doesNotMatch(kept.res.body.error, /daily limit/, 'a store failure was blamed on the daily limit')
})

test('alt-text: MAX_TOKENS with no text is the same cut-off, not an empty response', async () => {
  // Thinking can use the whole ceiling, leaving no parts at all.
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('MAX_TOKENS', undefined), stubs: ALT_STUBS })
  const { result, res, calls } = await altText(ai)
  assert.equal(result, undefined)
  assert.equal(res.statusCode, 502)
  assert.equal(calls.refundCapped, 1, 'a cut-off with no text must settle through the capped refund too')
  assert.equal(res.body.error, ALT_TEXT_CUTOFF_ERRORS.refunded)
  assert.doesNotMatch(res.body.error, /Empty response/)
  assert.ok(ai.errors.some((line) => /token ceiling/.test(line)), 'a cut-off with no text left no trace in the function log')
})

test('alt-text: a tone that is not one of its own modes falls back to concise', async () => {
  for (const tone of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('STOP', 'A finished sentence.'), stubs: ALT_STUBS })
    const { result } = await altText(ai, { tone })
    assert.equal(result?.tone, 'concise', `tone "${tone}" was accepted as a mode`)
    const sent = JSON.parse(ai.fetches[0].opts.body)
    assert.equal(sent.generationConfig.temperature, 0.4, `tone "${tone}" sent no temperature`)
    assert.match(sent.contents[0].parts[0].text, /under 125 characters/, `tone "${tone}" sent no length instruction`)
  }
})

test('alt-text: a version-less model alias still gets a thinking cap', async () => {
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('STOP', 'A finished sentence.'), stubs: { ...ALT_STUBS, modelFor: () => 'gemini-flash-latest' } })
  await altText(ai)
  const cfg = JSON.parse(ai.fetches[0].opts.body).generationConfig
  assert.deepEqual(cfg.thinkingConfig, { thinkingBudget: 512 })
  assert.match(ai.fetches[0].url, /models\/gemini-flash-latest:generateContent/)
})

test('alt-text: a refusal that is not a cut-off does not use the capped refund', async () => {
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('SAFETY', ''), stubs: ALT_STUBS })
  const { res, calls } = await altText(ai)
  assert.equal(res.statusCode, 422)
  assert.equal(calls.refundCapped, 0)
  assert.equal(res.body.quotaSpent, false)
})

// ── A reply that ran out of room before it wrote anything, EXECUTED ─────────

const openrouterReply = (finishReason, content) => ok({ choices: [{ message: { content }, finish_reason: finishReason }] })
const NO_ROOM = /ran out of room before it wrote anything\. Try again, or shorten the request\./
const brandStarter = async (ai) => {
  const res = ai.response()
  const result = await ai.TASKS['brand-starter'].run({ body: { description: 'a calm booking app for dog groomers' } }, res, { plan: { id: 'free' }, bucket: { limit: 1, period: 'life' }, used: 0 })
  return { result: result === res ? undefined : result, res }
}
const scanPhoto = async (ai) => {
  const res = ai.response()
  const result = await ai.TASKS['scan-photo'].run({ body: { image: 'aGVsbG8=', mimeType: 'image/jpeg' } }, res)
  return { result: result === res ? undefined : result, res }
}

test('generate-prompt: Gemini MAX_TOKENS with no text says the model ran out of room', async () => {
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('MAX_TOKENS', undefined) })
  const { result, res } = await ai.generate()
  // Answering through res with no result is what makes the metered unit refund.
  assert.equal(result, undefined)
  assert.equal(res.statusCode, 502)
  assert.equal(res.body.error, MAX_TOKENS_EMPTY_MESSAGE)
  assert.match(res.body.error, NO_ROOM)
  assert.equal(res.body.finishReason, 'MAX_TOKENS')
  assert.doesNotMatch(res.body.error, /unavailable|empty response/i, 'the generic empty-reply text was used')
})

test('generate-prompt: an empty Gemini reply that is not a cut-off keeps the generic message', async () => {
  for (const reply of [geminiReply('STOP', ''), geminiReply(undefined, undefined)]) {
    const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: reply })
    const { result, res } = await ai.generate()
    assert.equal(result, undefined)
    assert.equal(res.statusCode, 502)
    assert.match(res.body.error, /AI providers unavailable/)
    assert.ok(ai.errors.some((l) => l.includes('Gemini returned empty response')), 'the reason was not logged server-side')
    assert.doesNotMatch(res.body.error, NO_ROOM)
    assert.ok(!('finishReason' in res.body))
  }
})

test('generate-prompt: OpenRouter finish_reason length with no content says the same, and Gemini still gets its turn', async () => {
  const both = loadAi({ openrouter: openrouterReply('length', ''), gemini: geminiReply('MAX_TOKENS', undefined) })
  const a = await both.generate()
  assert.equal(a.res.statusCode, 502)
  assert.equal(a.res.body.error, MAX_TOKENS_EMPTY_MESSAGE)
  assert.deepEqual(hosts(both), ['openrouter.ai', 'generativelanguage.googleapis.com'])

  // With OpenRouter alone, its own finish reason is what the message rests on.
  const solo = loadAi({ env: { OPENROUTER_API_KEY: OPENROUTER_KEY }, openrouter: openrouterReply('length', '') })
  const s = await solo.generate()
  assert.equal(s.res.body.error, MAX_TOKENS_EMPTY_MESSAGE)
  assert.equal(s.res.body.finishReason, 'length')

  // A fallback that does produce text is still a success.
  const recovered = loadAi({ openrouter: openrouterReply('length', '') })
  const b = await recovered.generate()
  assert.equal(b.result?.provider, 'gemini')

  // An OpenRouter reply that is empty for another reason is not a cut-off.
  const plain = loadAi({ openrouter: openrouterReply('stop', ''), gemini: geminiReply('STOP', '') })
  const c = await plain.generate()
  assert.match(c.res.body.error, /AI providers unavailable/)
})

test('generate-prompt: a cut-off reply with some text is still returned as before', async () => {
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('MAX_TOKENS', 'A red bicycle at dusk, warm') })
  const { result } = await ai.generate()
  assert.equal(result?.prompt, 'A red bicycle at dusk, warm')
})

test('brand-starter: MAX_TOKENS with no text says the model ran out of room and that nothing was used', async () => {
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('MAX_TOKENS', undefined) })
  const { result, res } = await brandStarter(ai)
  assert.equal(result, undefined)
  assert.equal(res.statusCode, 502)
  assert.match(res.body.error, NO_ROOM)
  assert.match(res.body.error, /allowance is untouched/)
  assert.equal(res.body.quotaSpent, false)
  assert.doesNotMatch(res.body.error, /could not be reached/)

  const generic = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('STOP', '') })
  const g = await brandStarter(generic)
  assert.match(g.res.body.error, /could not be reached/)
  assert.doesNotMatch(g.res.body.error, NO_ROOM)
})

test('scan-photo: MAX_TOKENS with no text says the model ran out of room', async () => {
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('MAX_TOKENS', undefined) })
  const { result, res } = await scanPhoto(ai)
  assert.equal(result, undefined)
  assert.equal(res.statusCode, 502)
  assert.equal(res.body.error, MAX_TOKENS_EMPTY_MESSAGE)
  assert.equal(res.body.finishReason, 'MAX_TOKENS')
  assert.ok(ai.errors.some((line) => /token ceiling/.test(line)), 'the cut-off left no trace in the function log')

  // Any other unreadable reply keeps its own message.
  const other = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, gemini: geminiReply('STOP', '') })
  const o = await scanPhoto(other)
  assert.equal(o.res.body.error, 'Could not parse AI response')
})

test('the classifier names a no-text MAX_TOKENS reply, and nothing else, truncated_empty', () => {
  const v = classifyGeminiFinish({ candidates: [{ finishReason: 'MAX_TOKENS', content: { role: 'model' } }] })
  assert.equal(v.status, 'truncated_empty')
  assert.equal(v.reason, 'MAX_TOKENS')
  assert.equal(v.text, '')
  assert.equal(classifyGeminiFinish({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: ' ' }] } }] }).status, 'truncated_empty')
  assert.equal(classifyGeminiFinish({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'half a' }] } }] }).status, 'truncated')
  assert.equal(classifyGeminiFinish({ candidates: [{ finishReason: 'STOP' }] }).status, 'empty')
  assert.equal(classifyGeminiFinish({ candidates: [{ finishReason: 'SAFETY' }] }).status, 'blocked')
  assert.equal(emptyReplyError('Gemini').truncatedEmpty, undefined)
  assert.equal(emptyReplyError('Gemini', { truncatedEmpty: true, finishReason: 'MAX_TOKENS' }).truncatedEmpty, true)
})

// ── Which tasks each key unlocks, EXECUTED per configuration ────────────────

test('the prompt tool survives an OpenRouter outage, and the vision tools still require Gemini', () => {
  // This is also why an unauthenticated probe of /api/ai cannot isolate the
  // OpenRouter key: generate-prompt is configured when EITHER key is present,
  // so its 401 says nothing about which one.
  const configured = (env) => {
    const { TASKS } = loadAi({ env })
    return Object.fromEntries(Object.entries(TASKS).map(([name, t]) => [name, t.configured()]))
  }
  assert.deepEqual(configured({ OPENROUTER_API_KEY: OPENROUTER_KEY }), {
    'alt-text': false, 'scan-photo': false, 'generate-prompt': true, 'brand-starter': true,
  }, 'with only OpenRouter: the text tasks must work and the vision tasks must not')
  assert.deepEqual(configured({ GEMINI_API_KEY: GEMINI_KEY }), {
    'alt-text': true, 'scan-photo': true, 'generate-prompt': true, 'brand-starter': true,
  }, 'with only Gemini: everything must work — an OpenRouter outage would otherwise take the prompt tool down')
  assert.deepEqual(configured({}), {
    'alt-text': false, 'scan-photo': false, 'generate-prompt': false, 'brand-starter': false,
  })
  // The key's wrapping quotes and trailing newline — the deployment-dashboard
  // paste — are stripped before the presence check, or "set" means "broken".
  assert.equal(configured({ GEMINI_API_KEY: `"${GEMINI_KEY}"\n` })['alt-text'], true)
  assert.equal(configured({ GEMINI_API_KEY: '""' })['alt-text'], false, 'an empty quoted key counts as configured')
})

// ── The diagnostic, EXECUTED ────────────────────────────────────────────────

const diagRequest = (query = { diag: '1' }) => ({ method: 'GET', query, headers: {} })

test('the diagnostic reports that a key EXISTS, never what it is', async () => {
  // It also cannot report that a key WORKS, which is the point of the owner
  // action: "set (73 chars)" is what a revoked key looks like too.
  const ai = loadAi()
  const res = ai.response()
  await ai.handler(diagRequest(), res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.openrouterKey, `set (${OPENROUTER_KEY.length} chars)`)
  assert.equal(res.body.geminiKey, `set (${GEMINI_KEY.length} chars)`)
  const text = JSON.stringify(res.body)
  assert.doesNotMatch(text, new RegExp(OPENROUTER_KEY), 'the diagnostic returns the OpenRouter key itself')
  assert.doesNotMatch(text, new RegExp(GEMINI_KEY), 'the diagnostic returns the Gemini key itself')

  const bare = loadAi({ env: {} })
  const none = bare.response()
  await bare.handler(diagRequest(), none)
  assert.equal(none.body.openrouterKey, 'MISSING')
  assert.equal(none.body.geminiKey, 'MISSING')
})

test('the health verdict rides on the admin diagnostic, behind the gate it already has', async () => {
  // /api holds twelve route files and the Vercel limit on this plan is twelve,
  // so a health endpoint of its own is not available even in principle. The
  // diag GET is gated on a verified administrator, which is the precedent —
  // and the gate has to run BEFORE the health block is assembled, or the
  // seven-day failure history is readable by anyone.
  const asAdmin = loadAi()
  const res = asAdmin.response()
  await asAdmin.handler(diagRequest(), res)
  assert.ok(res.body.providerHealth, 'the diagnostic no longer returns the provider health block')
  assert.equal(res.body.providerHealth.status, 'no-data', 'an empty week must read as no-data, not ok')

  const asStranger = loadAi({ admin: { ok: false, status: 401 } })
  const refused = asStranger.response()
  await asStranger.handler(diagRequest(), refused)
  assert.equal(refused.statusCode, 404, 'a non-admin learns the diagnostic exists (or reads it)')
  assert.equal(refused.body.providerHealth, undefined, 'the health block is returned to a caller who is not the admin')
  assert.equal(refused.body.openrouterKey, undefined, 'the key presence is returned to a caller who is not the admin')
  assert.deepEqual(asStranger.writes, [], 'a refused diagnostic touched Firestore')

  const routes = fs.readdirSync(path.join(process.cwd(), 'api')).filter((f) => f.endsWith('.js'))
  assert.ok(routes.length <= 12,
    `/api holds ${routes.length} route files and Vercel allows 12 on this plan — a route was added, not reused`)
})

test('the break-glass exists only when DIAG_CODE is set, and a GET without ?diag is a 405', async () => {
  // The code travels in the x-diag-code header; ?diag=1 only selects the diagnostic.
  const withCode = (code) => ({ method: 'GET', query: { diag: '1' }, headers: { 'x-diag-code': code } })

  const shipped = loadAi({ admin: { ok: false, status: 401 } })
  const guessed = shipped.response()
  await shipped.handler(withCode('letmein'), guessed)
  assert.equal(guessed.statusCode, 404, 'with DIAG_CODE unset, some code let a non-admin in')

  const provisioned = loadAi({
    env: { OPENROUTER_API_KEY: OPENROUTER_KEY, GEMINI_API_KEY: GEMINI_KEY, DIAG_CODE: 'letmein' },
    admin: { ok: false, status: 401 },
  })
  const opened = provisioned.response()
  await provisioned.handler(withCode('letmein'), opened)
  assert.equal(opened.statusCode, 200, 'the break-glass code did not open the diagnostic when the admin credential is the thing that is broken')
  const wrong = provisioned.response()
  await provisioned.handler(withCode('letmeinx'), wrong)
  assert.equal(wrong.statusCode, 404)

  const plain = loadAi()
  const nope = plain.response()
  await plain.handler({ method: 'GET', query: {}, headers: {} }, nope)
  assert.equal(nope.statusCode, 405)
})

test('the break-glass code is never read from the query string', async () => {
  const provisioned = loadAi({
    env: { OPENROUTER_API_KEY: OPENROUTER_KEY, GEMINI_API_KEY: GEMINI_KEY, DIAG_CODE: 'letmein' },
    admin: { ok: false, status: 401 },
  })
  // The right code, but in the URL where request logs would keep it.
  const inQuery = provisioned.response()
  await provisioned.handler({ method: 'GET', query: { diag: 'letmein' }, headers: {} }, inQuery)
  assert.equal(inQuery.statusCode, 404, 'a code in the query string opened the diagnostic')
  const otherKey = provisioned.response()
  await provisioned.handler({ method: 'GET', query: { diag: '1', code: 'letmein' }, headers: {} }, otherKey)
  assert.equal(otherKey.statusCode, 404)
  // A repeated header reaches Node joined with a comma, so it is not the code.
  const joined = provisioned.response()
  await provisioned.handler({ method: 'GET', query: { diag: '1' }, headers: { 'x-diag-code': 'letmein, letmein' } }, joined)
  assert.equal(joined.statusCode, 404)
})

// ── A storage failure tells the caller nothing about the storage ────────────

test('a failed plan or usage read returns fixed text and keeps the detail in the log', async () => {
  const DETAIL = 'PERMISSION_DENIED: Missing or insufficient permissions on projects/uil4b-prod'
  // The attempt limits are not under test here; null lets the request reach the plan and usage reads.
  const signedIn = { adminAuth: () => ({ verifyIdToken: async () => ({ uid: 'u1', email: 'a@example.com', email_verified: true }) }), aiAccountRefusal: async () => null, aiSharedRefusal: async () => null }
  const post = { method: 'POST', query: {}, headers: { authorization: 'Bearer t' }, body: { task: 'generate-prompt', description: 'a red bicycle' } }

  const planFails = loadAi({ stubs: { ...signedIn, planForUser: () => { throw new Error(DETAIL) } } })
  const res = planFails.response()
  await planFails.handler(post, res)
  assert.equal(res.statusCode, 500)
  assert.ok(!JSON.stringify(res.body).includes('PERMISSION_DENIED'), `the 500 echoed the Firestore error: ${JSON.stringify(res.body)}`)
  assert.ok(planFails.errors.some((l) => l.includes(DETAIL)), 'the real error was not logged server-side')

  const storeFails = loadAi({
    stubs: {
      ...signedIn,
      planForUser: () => ({ id: 'free' }),
      dailyLimitFor: () => 5,
      monthlyLimitFor: () => 60,
      runMeteredTask: async () => ({ ok: false, storeError: new Error(DETAIL) }),
    },
  })
  const res2 = storeFails.response()
  await storeFails.handler(post, res2)
  assert.equal(res2.statusCode, 500)
  assert.ok(!JSON.stringify(res2.body).includes('PERMISSION_DENIED'), `the 500 echoed the store error: ${JSON.stringify(res2.body)}`)
  assert.ok(storeFails.errors.some((l) => l.includes(DETAIL)), 'the real error was not logged server-side')
})

// ── The alert, EXECUTED ─────────────────────────────────────────────────────

const ALERTING = {
  OPENROUTER_API_KEY: OPENROUTER_KEY, GEMINI_API_KEY: GEMINI_KEY,
  RESEND_API_KEY: 're_test_key', SUPPORT_NOTIFY_EMAIL: 'founder@example.com',
}
const resendCalls = (ai) => ai.fetches.filter((f) => f.url.startsWith('https://api.resend.com/'))

test('the alert is opt-in: unprovisioned, a failover sends nowhere and still counts', async () => {
  const ai = loadAi({ openrouter: fail(401, 'bad key') })
  await ai.generate()
  assert.deepEqual(resendCalls(ai), [], 'an unprovisioned alert path tried to send email')
  assert.equal(healthWrites(ai).length, 1, 'the counter was skipped because the alert was')
  assert.deepEqual(ai.errors.filter((l) => /alert/.test(l)), [], 'an unprovisioned alert path logged an error instead of staying silent')
})

test('provisioned, the FIRST failover of the day emails the operator and the second does not', async () => {
  const ai = loadAi({ env: ALERTING, openrouter: fail(401, 'bad key') })
  await ai.generate()
  assert.equal(resendCalls(ai).length, 1, 'the first failover of the day did not send the alert')
  const mail = JSON.parse(resendCalls(ai)[0].opts.body)
  assert.deepEqual(mail.to, ['founder@example.com'])
  assert.match(mail.subject, /OpenRouter/)
  assert.match(mail.text, /Gemini fallback answered/, 'the mail does not say the product still looks fine, which is the whole point')
  assert.match(mail.text, /401/, 'the mail does not carry the status the founder needs to choose a fix')
  assert.equal(resendCalls(ai)[0].opts.headers.Authorization, 'Bearer re_test_key')

  await ai.generate()
  await ai.generate()
  assert.equal(resendCalls(ai).length, 1,
    'a provider outage sends one email per REQUEST — the once-a-day marker is not being created with create()')
  assert.equal(healthWrites(ai).length, 3, 'the dedupe also swallowed the counter')
})

test('a healthy day sends nothing, and a total outage says the tool is down', async () => {
  const healthy = loadAi({ env: ALERTING })
  await healthy.generate()
  assert.deepEqual(resendCalls(healthy), [], 'a healthy generation emailed the operator')

  const down = loadAi({ env: ALERTING, openrouter: fail(500, 'or'), gemini: fail(500, 'gem') })
  await down.generate()
  assert.equal(resendCalls(down).length, 1)
  assert.match(JSON.parse(resendCalls(down)[0].opts.body).text, /DOWN/)
})

// ── the failover stops being invisible ───────────────────────────────────────
//
// Everything above pins that the DISTINCTION exists — that a response says which
// provider served it, and that the server counts it. None of it pins that anyone
// ever finds out in the product. Three surfaces say so, and each is guarded
// here: the badge on the result in the prompt tool, the durable per-day
// counters, and the verdict on the admin diagnostic. This file rather than
// api-abuse-hardening.test.js because this is the provider-path class, not the
// abuse class — the hardening file exists for surfaces reachable without
// credentials, and none of this is.

const {
  buildProviderHealthPatch,
  summariseProviderHealth,
} = await import('../../api/ai.js')
const { describeProvider, providerBadgeStyle } = await import('../../src/utils/aiProvider.js')

// Comments stripped, for the reason the top of this file already gives: these
// files EXPLAIN the failover at length, and an assertion that matched the
// explanation would stay green while guarding nothing. Caught in the act —
// swapping the admin fetch to a different endpoint left this suite green,
// because the comment above the fetch still named the old URL.
const srcFile = (f) => stripJs(fs.readFileSync(path.join(process.cwd(), 'src', f), 'utf8'))

// ── docs/OWNER-ACTIONS.md IS LOCAL-ONLY SINCE 2026-09-16 ────────────────────
// The repository is public and that document is the owner's own console and
// credential worklist, so it is kept on one machine and out of every
// clone (.gitignore carries the decision and the reason). The one test below
// that reads it SKIPS WITH A REASON where it is absent and runs in full where
// it is present — it must not go quietly green, because "the document does not
// contain the wrong sentence" is trivially true of a document that is not
// there, and the wrong sentence is the entire subject of the test.
const OWNER_ACTIONS = path.join(process.cwd(), 'docs/OWNER-ACTIONS.md')
const NO_OWNER_ACTIONS = !fs.existsSync(OWNER_ACTIONS)
  && 'docs/OWNER-ACTIONS.md is not in this checkout — it is local-only, by the founder '
  + 'decision of 2026-09-16 recorded in .gitignore — so the founder procedure this '
  + 'reads cannot be checked here.'

// ── the badge ────────────────────────────────────────────────────────────────

test('the two providers are visually distinguishable, or the badge proves nothing', () => {
  const primary = describeProvider('openrouter')
  const fallback = describeProvider('gemini')
  assert.equal(primary.fallback, false, 'the primary provider is labelled as a fallback')
  assert.equal(fallback.fallback, true, 'the Gemini fallback is not marked as one — it would read as the healthy state')
  assert.notEqual(primary.label, fallback.label,
    'both providers render the same text, so the badge cannot tell a healthy OpenRouter from a dead one')
  assert.match(fallback.label, /fallback/i,
    'the fallback badge does not say it is a fallback — "Gemini" alone means nothing to anyone who does not know the architecture')
  assert.notEqual(
    providerBadgeStyle(primary).color, providerBadgeStyle(fallback).color,
    'the healthy and failed states are the same colour — the badge would have to be read to be noticed')
})

test('the badge describes exactly the names the server can send', async () => {
  // The server's vocabulary and the badge's are two files. This drives one
  // into the other: whatever runGeneratePrompt reports, describeProvider must
  // know, or a real failover renders as "unknown provider" — which is louder
  // than silence, but wrong.
  const served = []
  for (const openrouter of [OPENROUTER_ANSWER, fail(401, 'x')]) {
    const ai = loadAi({ openrouter })
    served.push((await ai.generate()).result.provider)
  }
  for (const name of served) {
    const badge = describeProvider(name)
    assert.ok(badge, `the server reported provider ${JSON.stringify(name)} and the badge renders nothing for it`)
    assert.doesNotMatch(badge.label, /unrecognised/i,
      `the badge for ${name} fell through to the unrecognised-name branch — the server and the badge disagree on the vocabulary`)
    assert.equal(badge.fallback, name !== 'openrouter', `the badge marks ${name} wrongly as ${badge.fallback ? 'a fallback' : 'the primary'}`)
  }
})

test('an unrecognised provider fails loud, and a missing one renders nothing', () => {
  // If the server ever reports a third provider, treating the unknown name as
  // healthy would reinstate exactly the silence this item removed.
  const odd = describeProvider('some-new-gateway')
  assert.equal(odd.fallback, true, 'an unrecognised provider is presented as the healthy primary')
  assert.match(odd.label, /some-new-gateway/, 'the unrecognised provider name is hidden from the operator')
  for (const empty of [null, undefined, '', 0, {}]) {
    assert.equal(describeProvider(empty), null,
      'an absent provider produces a badge anyway, which would invent a status that was never reported')
  }
})

test('THE ONE THAT MATTERS: the prompt tool keeps `provider` and renders it', () => {
  // SOURCE ASSERTION, kept on purpose — see the header. The page used to
  // destructure data.prompt and data.platform and drop data.provider on the
  // floor. That single omission is what made a dead OpenRouter invisible
  // everywhere except a devtools Network tab. What is guarded here is the
  // wiring: that the page still carries the field and still hands it to
  // describeProvider, whose behaviour is executed above.
  //
  // WAS TWO PAGES. `pages/LandingPromptGenerator.jsx` was deleted in the
  // 2026-09-06 dead-source sweep — no importer, no route, absent from every
  // sourcemap in a production build — and this loop read it from disk by path,
  // so it failed with ENOENT rather than an assertion, which is how the
  // reference was proven load-bearing before it was removed.
  // AiPromptGenerator.jsx is deliberately NOT deleted: it is the only caller of
  // the OpenRouter path, and the owner still has to
  // choose between wiring it and cancelling OpenRouter. So this test still
  // guards the surface the item is about, on the one page that can reach it.
  for (const page of ['pages/AiPromptGenerator.jsx']) {
    const src = srcFile(page)
    assert.match(src, /provider:\s*data\.provider/,
      `${page} drops data.provider off the response again — the failover is invisible on this page`)
    assert.match(src, /describeProvider\(r\.provider\)/,
      `${page} stores the provider but never renders it, which is the same silence one step later`)
    assert.match(src, /<ProviderBadge provider=\{describeProvider\(r\.provider\)\}/,
      `${page} describes the provider but does not render the badge`)
  }
  assert.match(srcFile('components/ProviderBadge.jsx'), /data-testid="ai-provider-badge"/,
    'the provider badge renders without a stable hook to find it by')
})

// ── the durable counters (pure) ──────────────────────────────────────────────

const NOW = '2026-09-03T10:00:00.000Z'

test('a failover is COUNTED, not just logged into a log nobody reads', () => {
  const patch = buildProviderHealthPatch(
    { openrouterFailed: Object.assign(new Error('OpenRouter 401'), { status: 401 }), geminiFailed: null, served: 'gemini' },
    INC, NOW,
  )
  assert.equal(patch.openrouterFail, INC, 'the OpenRouter failure is not counted')
  assert.equal(patch.geminiOk, INC, 'the fallback generation is not counted, so the two cannot be compared')
  assert.equal(patch.openrouterOk, undefined, 'a failed OpenRouter call was counted as a success')
  assert.equal(patch.lastFailoverStatus, '401', 'the HTTP status is lost — 401 vs 429 is wrong-key vs out-of-credit')
  assert.equal(patch.lastFailoverServedBy, 'gemini')
  assert.ok(patch.lastFailoverAt, 'a failover with no timestamp cannot be aged')
})

test('a healthy generation is counted too, or a rate can never be computed', () => {
  const patch = buildProviderHealthPatch({ openrouterFailed: null, geminiFailed: null, served: 'openrouter' }, INC, NOW)
  assert.equal(patch.openrouterOk, INC)
  assert.equal(patch.openrouterFail, undefined)
  assert.equal(patch.noProvider, undefined)
  assert.equal(patch.lastFailoverAt, undefined, 'a successful call stamped a failover time')
})

test('a TOTAL outage is counted as its own thing', () => {
  const patch = buildProviderHealthPatch(
    { openrouterFailed: new Error('OpenRouter 500'), geminiFailed: new Error('Gemini 503'), served: '' },
    INC, NOW,
  )
  assert.equal(patch.noProvider, INC, 'a request that no provider served was not recorded as an outage')
  assert.equal(patch.openrouterFail, INC)
  assert.equal(patch.geminiFail, INC)
  assert.equal(patch.lastFailoverServedBy, 'nothing')
})

test('the counters live where no client can reach them, and that needed no rules change', () => {
  // SOURCE ASSERTION, kept on purpose — see the header. firestore.rules
  // default-denies anything it does not match, which is the same property
  // daily-usage relies on. The emulator proves the refusal
  // (tests/rules/firestore-rules.test.js, "provider-health is unreachable");
  // this line keeps the property on every unit run, and the collection name it
  // relies on is pinned above from the path the executed write actually took.
  const rules = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf8')
  assert.doesNotMatch(rules, /provider-health/,
    'firestore.rules now matches provider-health — the counters are reachable from a client')
})

// ── the verdict an operator reads (pure) ─────────────────────────────────────

const day = (date, data) => ({ date, data })

test('a week of clean traffic reads as ok', () => {
  const v = summariseProviderHealth([day('2026-09-03', { openrouterOk: 12 }), day('2026-09-02', { openrouterOk: 8 })])
  assert.equal(v.status, 'ok')
  assert.equal(v.totals.openrouterOk, 20)
  assert.match(v.summary, /20/)
})

test('THE ONE THAT MATTERS: a dead primary reads as failing, in words that say what happened', () => {
  const v = summariseProviderHealth([
    day('2026-09-03', { openrouterFail: 9, geminiOk: 9, lastFailoverAt: '2026-09-03T09:00:00.000Z', lastFailoverStatus: '401' }),
    day('2026-09-02', { openrouterFail: 4, geminiOk: 4, lastFailoverAt: '2026-09-02T09:00:00.000Z', lastFailoverStatus: '401' }),
  ])
  assert.equal(v.status, 'failing',
    'every generation came from the fallback and the panel does not call that a failure')
  assert.match(v.summary, /EVERY generation came from the Gemini fallback/,
    'the verdict does not say the thing an operator has to understand: the app looked fine the whole time')
  assert.equal(v.lastFailover.at, '2026-09-03T09:00:00.000Z', 'the most recent failover is not the one reported')
  assert.equal(v.lastFailover.status, '401')
})

test('SILENCE IS NOT HEALTH: no traffic must never read as a pass', () => {
  // This is the exact trap the previous owner action fell into — "set (73
  // chars)" was read as "available" and a check that never ran was recorded as
  // a pass. An empty week must say so in as many words.
  const v = summariseProviderHealth([day('2026-09-03', {}), day('2026-09-02', null)])
  assert.equal(v.status, 'no-data', 'an untested week is being reported as healthy')
  assert.notEqual(v.status, 'ok')
  assert.match(v.summary, /not a pass/i,
    'the empty verdict does not warn that it proves nothing, so it will be read as a pass')
})

test('an intermittent primary is degraded, not ok and not failing', () => {
  const v = summariseProviderHealth([day('2026-09-03', { openrouterOk: 7, openrouterFail: 3, geminiOk: 3 })])
  assert.equal(v.status, 'degraded')
  assert.match(v.summary, /3 of 10/)
})

test('one healthy generation reads as the only one, not "all 1"', () => {
  const one = summariseProviderHealth([day('2026-09-03', { openrouterOk: 1 })])
  assert.equal(one.status, 'ok')
  assert.match(one.summary, /^OpenRouter served the only generation in the last \d+ days\.$/)
  const two = summariseProviderHealth([day('2026-09-03', { openrouterOk: 2 })])
  assert.match(two.summary, /^OpenRouter served all 2 generations/)
})

test('the Brand Starter prompt asks for Australian English and no first person in the rationale', () => {
  const src = fs.readFileSync(path.join(process.cwd(), AI_PATH), 'utf8')
  const prompt = src.slice(src.indexOf('const STARTER_SYSTEM_PROMPT'), src.indexOf('async function runBrandStarter'))
  assert.match(prompt, /Australian English/)
  assert.match(prompt, /never as yourself: no "I", "we" or "my"/)
  assert.doesNotMatch(prompt, /what you did about it/)
})

test('the panel says out loud when nothing will come and find the operator', () => {
  // Counters only work if someone looks. Whether anyone is TOLD depends on an
  // env pair the owner has to provision, so the absence is stated rather than
  // left as an empty field that reads like "fine".
  const off = summariseProviderHealth([day('2026-09-03', { openrouterOk: 1 })], { alerting: false })
  assert.match(off.alerting, /^OFF/, 'an unprovisioned alert path is not flagged as off')
  assert.match(off.alerting, /RESEND_API_KEY/, 'the panel does not name what has to be set')
  assert.match(off.alerting, /SUPPORT_NOTIFY_EMAIL/)
  const on = summariseProviderHealth([day('2026-09-03', { openrouterOk: 1 })], { alerting: true })
  assert.match(on.alerting, /^on/)

  // And the executed diagnostic reports the SAME thing from the real env.
  const provisioned = loadAi({ env: ALERTING })
  const res = provisioned.response()
  return provisioned.handler(diagRequest(), res).then(() => {
    assert.match(res.body.providerHealth.alerting, /^on/, 'a provisioned alert path is reported as off on the diagnostic')
  })
})

// ── the admin surface, and the owner's procedure ────────────────────────────

test('the Admin overview renders the verdict, and never on a page a non-admin can load', () => {
  // SOURCE ASSERTION, kept on purpose — see the header. Admin.jsx cannot be
  // loaded here; what is guarded is the wiring — that the page still fetches
  // THIS diagnostic, behind THIS check, and shows the sentence rather than a
  // light. What the diagnostic refuses to a non-admin is executed above.
  const admin = srcFile('pages/Admin.jsx')
  assert.match(admin, /\/api\/ai\?diag=1/, 'the admin page no longer reads the diagnostic')
  assert.match(admin, /AI provider health/, 'there is no provider-health card on the admin page')
  assert.match(admin, /isAdminUser \|\| tab !== 'overview'/,
    'the diagnostic is fetched without checking the viewer is the admin, or on every tab')
  assert.match(admin, /aiHealth\.summary/, 'the card shows a status light with no sentence explaining it')
})

test('the owner action does not tell the founder the diagnostic can close it', { skip: NO_OWNER_ACTIONS }, () => {
  // SOURCE ASSERTION over a document, which is the artefact. The previous
  // wording said "confirm the diagnostic now reports OpenRouter as available".
  // It cannot: it reports presence, which was already confirmed on 2026-08-07.
  // Following that instruction would have recorded a PASS for a check that
  // never ran — the silent failover reproduced in the runbook.
  const doc = fs.readFileSync(OWNER_ACTIONS, 'utf8')
  assert.ok(doc.length > 1000,
    `docs/OWNER-ACTIONS.md read as ${doc.length} bytes — an empty or truncated document `
    + 'satisfies every doesNotMatch below without satisfying anything')
  assert.doesNotMatch(doc, /diagnostic now reports OpenRouter as available/,
    'OWNER-ACTIONS.md asks for a confirmation the diagnostic is incapable of giving')
  assert.match(doc, /provider: "openrouter"/,
    'OWNER-ACTIONS.md must name the `provider` field and the value that means PASS — it is the only thing that closes this')
  assert.match(doc, /provider: "gemini"/,
    'OWNER-ACTIONS.md must say what a silent failover looks like, or the founder cannot recognise the failure')
})

// ── The region gate, EXECUTED ───────────────────────────────────────────────
//
// Google's Gemini terms don't let the free tier serve the EEA, UK or CH, so
// api/ai.js refuses those visitors on the Gemini-only tasks (451) and skips the
// Gemini fallback on the text tasks. The country list is tested on its own in
// ai-region-block.test.js; what is pinned HERE is where in the request the gate
// sits, because a gate in the wrong place passes every list test: after auth (a
// stranger learns nothing), before the quota reservation and the provider fetch
// (a refused request costs nothing and calls nobody).

const from = (country) => (country ? { 'x-vercel-ip-country': country } : {})

const REGION_STUBS = {
  ...ALT_STUBS,
  adminAuth: () => ({ verifyIdToken: async () => ({ uid: 'u', email_verified: true }) }),
  planForUser: () => ({ id: 'free' }),
  dailyLimitFor: () => 5,
  monthlyLimitFor: () => 60,
  generationBucket: () => ({ suffix: 'life', limit: 1, period: 'life' }),
  MAX_PROMPT_CHARS: 500, MIN_PROMPT_CHARS: 3,
  parseStarterJson: () => ({ ok: true }),
  sanitizeBrandStarter: () => ({ ok: true, starter: { name: 'x' } }),
  // The attempt limits (api/_lib/aiLimits.js) run before and after the quota
  // reservation. Null is "not refused". They are tested for real, with the
  // real counters, in ai-attempt-limits.test.js; this block is about the region
  // gate, so a request that passes the gate must also get past them here.
  aiAccountRefusal: async () => null,
  aiSharedRefusal: async () => null,
  // The reservation is a Firestore write in the real runMeteredTask, so the
  // stub makes one: a test can then say "a refused request wrote nothing".
  runMeteredTask: async ({ meters, run }) => {
    for (const m of meters) await m.ref.set({ [m.field]: 1 }, { merge: true })
    const result = await run(meters.map(() => 0), { refundCapped: async () => 'kept' })
    return { ok: true, result, counts: meters.map(() => 1) }
  },
}
const SCAN_ANSWER = ok({ candidates: [{ content: { parts: [{ text: '[]' }] }, finishReason: 'STOP' }] })
const BOTH_KEYS = { OPENROUTER_API_KEY: OPENROUTER_KEY, GEMINI_API_KEY: GEMINI_KEY }
const FREE_METER = { plan: { id: 'free' }, limit: 5, used: 1, monthUsed: 3, monthLimit: 60 }

const post = async (ai, { task, country, auth = true }) => {
  const res = ai.response()
  await ai.handler({
    method: 'POST',
    query: {},
    headers: { ...(auth ? { authorization: 'Bearer token' } : {}), ...from(country) },
    body: { task, image: 'aGVsbG8=', mimeType: 'image/jpeg', description: 'a calm booking app for dog groomers' },
  }, res)
  return res
}
const refusedByRegion = (res) => res.statusCode === 451 && res.body?.code === 'region-unavailable'

test('GET /api/ai?region=1 tells a German visitor they are blocked, and says not to cache it', async () => {
  const ai = loadAi({ env: BOTH_KEYS })
  const res = ai.response()
  await ai.handler({ method: 'GET', query: { region: '1' }, headers: from('DE') }, res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.blocked, true)
  assert.deepEqual(Object.keys(res.body), ['blocked'], 'the region answer carries more than the one fact')
  assert.match(res.headers['Cache-Control'], /no-store/, 'a per-visitor answer must not be cacheable or one country would serve another')
  assert.deepEqual(ai.fetches, [], 'the region check called a provider')
  assert.deepEqual(ai.writes, [], 'the region check touched Firestore')
})

test('GET /api/ai?region=1 says open for Australia and for a request with no country header', async () => {
  for (const headers of [from('AU'), {}]) {
    const ai = loadAi({ env: BOTH_KEYS })
    const res = ai.response()
    await ai.handler({ method: 'GET', query: { region: '1' }, headers }, res)
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.blocked, false, `headers ${JSON.stringify(headers)} read as blocked`)
    assert.deepEqual(ai.fetches, [])
  }
})

test('the vision tasks refuse a signed-in German visitor with 451 before anything is spent or sent', async () => {
  for (const task of ['alt-text', 'scan-photo']) {
    const ai = loadAi({ env: BOTH_KEYS, gemini: SCAN_ANSWER, stubs: REGION_STUBS })
    const res = await post(ai, { task, country: 'DE' })
    assert.equal(res.statusCode, 451, `${task} from DE answered ${res.statusCode}`)
    assert.equal(res.body.code, 'region-unavailable')
    assert.equal(res.body.quotaSpent, false)
    assert.equal(res.body.error, REGION_BLOCKED_ERROR)
    assert.deepEqual(ai.fetches, [], `${task}: a refused request still called a provider`)
    assert.deepEqual(ai.writes, [], `${task}: a refused request still reserved quota or wrote health`)
  }
})

test('the same vision calls from Australia are not refused and do reach Gemini', async () => {
  for (const task of ['alt-text', 'scan-photo']) {
    const gemini = task === 'scan-photo' ? SCAN_ANSWER : geminiReply('STOP', 'A finished sentence.')
    const ai = loadAi({ env: BOTH_KEYS, gemini, stubs: REGION_STUBS })
    const res = await post(ai, { task, country: 'AU' })
    assert.ok(!refusedByRegion(res), `${task} from AU was refused by region`)
    assert.ok(hosts(ai).includes('generativelanguage.googleapis.com'), `${task} from AU never reached Gemini — the gate may be refusing everyone`)
  }
})

test('a Gemini-only task refuses a blocked visitor even when an OpenRouter key exists', async () => {
  // OpenRouter cannot read an image here, so the key's presence must not let a
  // UK visitor through to Gemini.
  const ai = loadAi({ env: BOTH_KEYS, stubs: REGION_STUBS })
  const res = await post(ai, { task: 'alt-text', country: 'GB' })
  assert.ok(refusedByRegion(res))
  assert.deepEqual(ai.fetches, [])
})

test('generate-prompt from Germany with only a Gemini key is refused with 451', async () => {
  const ai = loadAi({ env: { GEMINI_API_KEY: GEMINI_KEY }, stubs: REGION_STUBS })
  const res = await post(ai, { task: 'generate-prompt', country: 'DE' })
  assert.ok(refusedByRegion(res), `answered ${res.statusCode} ${JSON.stringify(res.body)}`)
  assert.deepEqual(ai.fetches, [])
  assert.deepEqual(ai.writes, [])
})

test('generate-prompt from Germany with an OpenRouter key is served by OpenRouter, not refused', async () => {
  const ai = loadAi({ env: BOTH_KEYS, stubs: REGION_STUBS })
  const res = await post(ai, { task: 'generate-prompt', country: 'DE' })
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.provider, 'openrouter')
  assert.deepEqual(hosts(ai), ['openrouter.ai'])
})

test('an anonymous POST from Germany still gets 401, so the gate tells a stranger nothing', async () => {
  const ai = loadAi({ env: BOTH_KEYS, stubs: REGION_STUBS })
  for (const task of ['alt-text', 'generate-prompt']) {
    const res = await post(ai, { task, country: 'DE', auth: false })
    assert.equal(res.statusCode, 401, `${task}: an anonymous caller from DE got ${res.statusCode}`)
    assert.notEqual(res.body.code, 'region-unavailable')
  }
  assert.deepEqual(ai.fetches, [])
})

test('generate-prompt skips the Gemini fallback for a French visitor whose OpenRouter call fails', async () => {
  const ai = loadAi({ openrouter: fail(401, 'bad key') })
  const res = ai.response()
  await ai.runGeneratePrompt({ body: { description: 'a red bicycle at dusk' }, headers: from('FR') }, res, FREE_METER)
  assert.equal(res.statusCode, 502)
  assert.deepEqual(hosts(ai), ['openrouter.ai'], 'a French visitor was sent to generativelanguage.googleapis.com')
})

test('generate-prompt still falls back to Gemini for an Australian visitor whose OpenRouter call fails', async () => {
  const ai = loadAi({ openrouter: fail(401, 'bad key') })
  const res = ai.response()
  const result = await ai.runGeneratePrompt({ body: { description: 'a red bicycle at dusk' }, headers: from('AU') }, res, FREE_METER)
  assert.equal(result.provider, 'gemini')
  assert.deepEqual(hosts(ai), ['openrouter.ai', 'generativelanguage.googleapis.com'])
})

test('brand-starter skips the Gemini fallback for a French visitor, and keeps it for an Australian one', async () => {
  const run = async (country) => {
    const ai = loadAi({ openrouter: fail(401, 'bad key'), stubs: REGION_STUBS })
    const res = ai.response()
    const result = await ai.TASKS['brand-starter'].run(
      { body: { description: 'a calm booking app for dog groomers' }, headers: from(country) },
      res, { plan: { id: 'free' }, bucket: { limit: 1, period: 'life' }, used: 0 },
    )
    return { ai, res, result }
  }
  const fr = await run('FR')
  assert.equal(fr.res.statusCode, 502)
  assert.deepEqual(hosts(fr.ai), ['openrouter.ai'], 'a French visitor was sent to Gemini by the Brand Starter')
  const au = await run('AU')
  assert.equal(au.result.provider, 'gemini')
  assert.deepEqual(hosts(au.ai), ['openrouter.ai', 'generativelanguage.googleapis.com'])
})

test('a plain GET with no query is still a 405 whatever the country, so the region check is opt-in', async () => {
  const ai = loadAi({ env: BOTH_KEYS })
  const res = ai.response()
  await ai.handler({ method: 'GET', query: {}, headers: from('DE') }, res)
  assert.equal(res.statusCode, 405)
})
