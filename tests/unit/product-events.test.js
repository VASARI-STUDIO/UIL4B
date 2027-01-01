// The activation funnel sent to Vercel Web Analytics (src/utils/productEvents.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EVENTS, beforeSend, cleanProps, cleanUrl, clearOldMarkers, exportMade, optOutAsked, purchaseKind, readOptOut,
  sendEvent, sendOnce, toolFromPath,
} from '../../src/utils/productEvents.js'
import { read, stripComments } from './helpers/source-text.js'
import { ONE_TAP_ROUTES } from '../../src/components/oneTapRoutes.js'

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size },
  }
}

test('properties are allowlisted, short, and never an address', () => {
  assert.deepEqual(
    cleanProps({ tool: 'palette', email: 'a@b.test', uid: 'abc', gate: 'x'.repeat(100), plan: 'someone@x.test' }),
    { tool: 'palette', gate: 'x'.repeat(48) },
  )
  assert.deepEqual(cleanProps(null), {})
})

test('a first_ event is sent once per tab, and nothing is written to storage', () => {
  const sent = []
  const seen = new Set()
  const send = (n, p) => sent.push([n, p])
  assert.equal(sendOnce(EVENTS.firstToolUsed, { tool: 'palette' }, { seen, send }), true)
  assert.equal(sendOnce(EVENTS.firstToolUsed, { tool: 'contrast' }, { seen, send }), false)
  assert.deepEqual(sent, [['first_tool_used', { tool: 'palette' }]])
  const src = stripComments(read('src/utils/productEvents.js'))
  const writes = src.match(/setItem\([^)]*\)/g) || []
  assert.deepEqual(writes, ["setItem(OPT_OUT_KEY, '1')"], 'productEvents.js stores something other than the opt-out')
})

test('markers left by earlier builds are removed, and nothing else is', () => {
  const storage = memoryStorage()
  storage.setItem('uil4b-event-once:first_tool_used', '1')
  storage.setItem('uil4b-theme', 'dark')
  clearOldMarkers(storage)
  assert.equal(storage.getItem('uil4b-event-once:first_tool_used'), null)
  assert.equal(storage.getItem('uil4b-theme'), 'dark')
})

test('a failing sender never throws into the product', () => {
  assert.equal(sendEvent('x', {}, { send: () => { throw new Error('blocked') } }), false)
  assert.equal(sendOnce('y', {}, { seen: new Set(), send: () => { throw new Error('blocked') } }), false)
})

// Each event is raised where the thing actually happens. Asserted on the call
// sites, because a helper nobody calls measures nothing.
test('the first five events are wired to their moments', () => {
  const at = (file) => stripComments(read(file))
  assert.match(at('src/pages/CreateTool.jsx'), /sendOnce\(EVENTS\.firstToolUsed/)
  assert.match(at('src/utils/analytics.js'), /sendOnce\(EVENTS\.firstCopyExport/)
  assert.match(at('src/utils/analytics.js'), /sendEvent\(EVENTS\.upgradeGateShown/)
  assert.match(at('src/App.jsx'), /sendEvent\(EVENTS\.signUp\)/)
  assert.match(at('src/pages/Checkout.jsx'), /sendEvent\(EVENTS\.checkoutStarted/)
})

test('the new events are wired to their moments', () => {
  const at = (file) => stripComments(read(file))
  assert.match(at('src/pages/CreateTool.jsx'), /sendOnce\(EVENTS\.toolUsed, \{ tool: toolSlug \}, \{ key: /)
  const analytics = at('src/utils/analytics.js')
  for (const name of ['kitExported', 'projectSaved', 'upgradeGateClicked']) {
    assert.match(analytics, new RegExp(`sendEvent\\(EVENTS\\.${name}`), `${name} is not sent`)
  }
  for (const [file, call] of [
    ['palette/PalettePreviewDialog', "usePreviewOpened('palette', pro ? 'pro' : 'free')"],
    ['tool-previews/contrast/ContrastPreviewDialog', "usePreviewOpened('contrast')"],
    ['tool-previews/gradient/GradientPreviewDialog', "usePreviewOpened('gradient')"],
    ['tool-previews/type-scale/TypeScalePreviewDialog', "usePreviewOpened('type-scale')"],
  ]) assert.ok(at(`src/components/${file}.jsx`).includes(call), `${file} does not report its preview`)
  for (const file of ['ButtonLibrary', 'EmojiLibrary', 'GradientGallery', 'PaletteGallery', 'PromptLibrary', 'FontGallery']) {
    assert.match(at(`src/pages/${file}.jsx`), /tool="[a-z-]+" searched=\{/, `${file} does not report an empty search`)
  }
  assert.match(at('src/pages/IconLibrary.jsx'), /useSearchEmpty\('icons', /)
  assert.match(at('src/components/ProUpgradeModal.jsx'), /reportUpgradeClick\(gate\)/)
})

test('a purchase is sent only when the server has confirmed the plan, and not on a reload', () => {
  const src = stripComments(read('src/pages/CheckoutReturn.jsx'))
  assert.equal(src.match(/reportPurchase\(data\)/g)?.length, 1)
  assert.match(src, /setState\('success'\)\s*if \(!pending\) reportPurchase\(data\)/)
  assert.match(src, /\['reload', 'back_forward'\]\.includes\([^\n]*\) return\s*sendOnce\(EVENTS\.purchaseCompleted/)
})

test('tool_used is sent once per tool per tab', () => {
  const sent = []
  const seen = new Set()
  const use = (tool) => sendOnce(EVENTS.toolUsed, { tool }, { key: `${EVENTS.toolUsed}:${tool}`, seen, send: (n, p) => sent.push(p.tool) })
  assert.deepEqual(['palette', 'palette', 'gradient', 'palette'].map(use), [true, false, true, false])
  assert.deepEqual(sent, ['palette', 'gradient'])
})

test('a scene is sent as free or pro, never by its own name, and search words have no key', () => {
  assert.deepEqual(cleanProps({ tool: 'palette', scene: 'pro' }), { tool: 'palette', scene: 'pro' })
  assert.deepEqual(cleanProps({ tool: 'palette', scene: 'private-scene' }), { tool: 'palette' })
  assert.deepEqual(cleanProps({ tool: 'icons', query: 'words', q: 'words', name: 'x' }), { tool: 'icons' })
  assert.match(stripComments(read('src/hooks/useEventOnShow.js')), /sendEvent\(EVENTS\.searchEmpty, \{ tool \}\)/)
})

test('a copy or a file is counted by tool, kind and nothing else, and only for a tool', () => {
  const sent = []
  const send = (name, props) => sent.push([name, props])
  exportMade('copy', { tool: 'gradient', send })
  exportMade('My secret project.SVG', { tool: 'gradient', send })
  exportMade('no ending', { tool: 'icons', send })
  exportMade('cover.png', { tool: 'brand-guidelines', kit: 'foundry', send })
  exportMade('copy', { tool: toolFromPath('/settings'), send })
  assert.deepEqual(sent, [
    ['export_made', { tool: 'gradient', kind: 'copy' }],
    ['export_made', { tool: 'gradient', kind: 'svg' }],
    ['export_made', { tool: 'icons', kind: 'file' }],
    ['export_made', { tool: 'brand-guidelines', kind: 'png' }],
    ['kit_exported', { kit: 'foundry' }],
  ])
})

test('every place that saves a file or writes a copy for a tool counts it', () => {
  for (const file of ['utils/saveBlobAs.js', 'components/converter/shared.js', 'pages/ModelConverter.jsx', 'pages/AltTextGenerator.jsx',
    'pages/IconGroups.jsx', 'pages/GradientGenerator.jsx', 'hooks/useKitPageExport.js']) {
    const src = stripComments(read(`src/${file}`))
    assert.ok(/\.download = /.test(src) && /exportMade\(/.test(src), `${file} saves a file and does not count it`)
  }
  assert.equal(stripComments(read('src/hooks/useClipboard.js')).match(/exportMade\('copy'\)/g)?.length, 2)
  // The server loads iconDownload.js, so the browser's analytics stays out of it.
  assert.doesNotMatch(read('src/utils/iconDownload.js'), /productEvents/)
})

test('a purchase says paid or trial only when the checkout does', () => {
  assert.equal(purchaseKind('paid'), 'paid')
  assert.equal(purchaseKind('no_payment_required'), 'trial')
  assert.equal(purchaseKind('unpaid'), undefined)
  assert.equal(purchaseKind(undefined), undefined)
})

test('only a Create tool name is ever read from an address', () => {
  assert.equal(toolFromPath('/create/palette'), 'palette')
  assert.equal(toolFromPath('/create/icons/groups'), 'icons')
  assert.equal(toolFromPath('/discover/palettes'), 'palette-library')
  assert.equal(toolFromPath('/discover/someone'), 'other')
  assert.equal(toolFromPath('/projects/abc123'), 'other')
  assert.equal(toolFromPath(undefined), 'other')
})

test('automated browsers and opted-out browsers send nothing', () => {
  const event = { type: 'pageview', url: 'https://uil4b.com/create/palette' }
  assert.equal(beforeSend(event, { automated: true, off: false }), null)
  assert.equal(beforeSend(event, { automated: false, off: true }), null)
  assert.deepEqual(beforeSend(event, { automated: false, off: false }), event)
  const main = stripComments(read('src/main.jsx'))
  assert.match(main, /<Analytics beforeSend=\{analyticsBeforeSend\} \/>/)
  // The filter joins the queue before the first event can.
  assert.match(stripComments(read('src/utils/productEvents.js')), /window\.va\('beforeSend', analyticsBeforeSend\)/)
})

test('?analytics=off is remembered, ?analytics=on forgets it, and blocked storage still holds for the tab', () => {
  const storage = memoryStorage()
  assert.equal(readOptOut('', storage), false)
  assert.equal(readOptOut('?analytics=off', storage), true)
  assert.equal(readOptOut('', storage), true)
  assert.equal(readOptOut('?analytics=on', storage), false)
  assert.equal(readOptOut('', storage), false)
  assert.equal(storage.length, 0)
  const blocked = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } }
  assert.equal(readOptOut('?analytics=off', blocked), true)
  assert.deepEqual(['?analytics=off', '?analytics=on', '?analytics=maybe', ''].map(optOutAsked), ['off', 'on', null, null])
  assert.equal(readOptOut('', null), false)
})

test('addresses lose every query but utm_ tags, the fragment and project ids', () => {
  const at = (path) => cleanUrl(`https://uil4b.com${path}`)?.replace('https://uil4b.com', '')
  assert.equal(at('/checkout/return?session_id=cs_live_abc&from=kit-gallery'), '/checkout/return')
  assert.equal(at('/reset-password?oobCode=secret&mode=resetPassword'), '/reset-password')
  assert.equal(at('/create/palette?c=14224A,249EAF#share'), '/create/palette')
  assert.equal(at('/create/icons?q=typed+words&utm_source=instagram&utm_campaign=launch'), '/create/icons?utm_source=instagram&utm_campaign=launch')
  assert.equal(at('/?utm_content=someone@example.test'), '/')
  assert.equal(at('/projects/abc123/export'), '/projects/[id]/export')
  assert.equal(at('/projects'), '/projects')
  assert.equal(at('/Projects/abc123'), '/projects/[id]')
  assert.equal(at('/u/someone'), '/u/[name]')
  assert.equal(cleanUrl('not an address'), null)
  assert.equal(beforeSend({ url: 'not an address' }, { automated: false, off: false }), null)
})

test('the Privacy page names every event, no other, and how to turn them off', () => {
  const src = read('src/pages/Privacy.jsx')
  const section = src.slice(src.indexOf('function VercelSection'), src.indexOf('Cookies.</strong>'))
  const named = [...section.matchAll(/<li><span className="storage-key">([a-z_]+)<\/span>/g)].map((m) => m[1])
  assert.deepEqual(named.sort(), Object.values(EVENTS).sort())
  assert.match(section, /\?analytics=off/)
  assert.match(section, /\?analytics=on/)
})

test('`from` is kept only for our own surfaces', () => {
  assert.deepEqual(cleanProps({ plan: 'yearly', from: 'kit-gallery' }), { plan: 'yearly', from: 'kit-gallery' })
  assert.deepEqual(cleanProps({ plan: 'yearly', from: 'https://example.test/x' }), { plan: 'yearly' })
})

test('One Tap mounts on no route, so Google\'s sign-in script never loads on a page view', () => {
  for (const file of ['src/components/oneTapMount.jsx', 'src/components/oneTapMount.lazy.jsx']) {
    assert.match(stripComments(read(file)), /oneTapAllowed\(pathname\)/, `${file} mounts One Tap on every route again`)
  }
  assert.deepEqual([...ONE_TAP_ROUTES], [], 'a route was added to oneTapRoutes.js: Google\'s script now loads on a page view, which needs a consent choice first')
})
