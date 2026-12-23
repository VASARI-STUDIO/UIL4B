import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { transformWithOxc } from 'vite'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Compile the actual JSX in memory. No generated source files or browser needed.
const modules = new Map()
async function load(name) {
  if (modules.has(name)) return modules.get(name)
  const path = new URL(`../../src/components/tool-previews/${name}.jsx`, import.meta.url)
  let source = await readFile(path, 'utf8')
  source = source.replace(/^import ['"].*\.css['"];?\s*$/gm, '')
  source = source.replace(/from ['"]react['"]/g, `from '${import.meta.resolve('react')}'`)
  // PreviewStage pulls in app modules (icons, the Escape stack). Stand them in so the frame itself runs here.
  const react = import.meta.resolve('react')
  // Classic JSX needs React in scope; the app builds with the automatic runtime and imports only hooks.
  if (!/import React\b/.test(source)) source = `import React from '${react}'\n${source}`
  const stub = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
  source = source.replace(/from ['"]\.\.\/tool\/ToolIcon['"]/, `from '${stub(
    `import React from '${react}'; export default function ToolIcon({ name }) { return React.createElement('svg', { 'data-icon': name }) }`)}'`)
  source = source.replace(/from ['"]\.\.\/palette\/escapeLayer['"]/, `from '${stub('export function useEscapeLayer() {}')}'`)
  source = source.replace(/from ['"]\.\.\/\.\.\/hooks\/useToolSheet['"]/, `from '${stub('export default function useToolSheet() { return { current: null } }')}'`)
  source = source.replace(/from ['"]\.\/sceneShrink\.js['"]/, `from '${new URL('../../src/components/tool-previews/sceneShrink.js', import.meta.url)}'`)
  for (const match of [...source.matchAll(/from ['"]\.\/([^'"]+)\.jsx['"]/g)]) {
    const dependency = await load(match[1])
    source = source.replace(match[0], `from '${dependency.url}'`)
  }
  const { code } = await transformWithOxc(source, path.pathname, {
    lang: 'jsx', jsx: { runtime: 'classic' },
  })
  const url = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
  const result = { url, exports: await import(url) }
  modules.set(name, result)
  return result
}

test('logical viewports reject every non-finite or non-positive dimension', async () => {
  const { validateViewport } = (await load('SceneFrame')).exports
  for (const value of [0, -1, NaN, Infinity, -Infinity, '1440', null, undefined]) {
    assert.throws(() => validateViewport({ width: value, height: 900 }), /finite positive/)
    assert.throws(() => validateViewport({ width: 1440, height: value }), /finite positive/)
  }
  assert.throws(() => validateViewport(null), /finite positive/)
  assert.deepEqual(validateViewport({ width: 1440, height: 900 }), { width: 1440, height: 900 })
})

test('fit uses one scale for both axes and letterboxes unused space', async () => {
  const { fitViewport } = (await load('SceneFrame')).exports
  assert.equal(fitViewport({ width: 1440, height: 900 }, { width: 360, height: 600 }), 0.25)
  assert.equal(fitViewport({ width: 390, height: 844 }, { width: 1000, height: 422 }), 0.5)
  assert.equal(fitViewport({ width: 1440, height: 900 }, { width: 0, height: 900 }), 0)
})

test('action readiness needs explicit ready, a callback and no external busy state', async () => {
  const { isActionReady, default: ExportFooter } = (await load('ExportFooter')).exports
  const action = { label: 'Copy CSS', description: 'Copy the stylesheet.', callback() {}, ready: true }
  assert.equal(isActionReady(action), true)
  for (const invalid of [null, {}, { ...action, ready: false }, { ...action, ready: undefined },
    { ...action, callback: null }, { ...action, busy: true }]) {
    assert.equal(isActionReady(invalid), false)
  }
  const render = (value) => renderToStaticMarkup(React.createElement(ExportFooter, { action: value }))
  assert.match(render({ ...action, ready: false }), /disabled=""/)
  assert.doesNotMatch(render(action), /disabled=""/)
  assert.match(render({ ...action, busy: true }), /aria-busy="true"/)
})

test('export awaits the page once and distinguishes failure and cancellation', async () => {
  const { performAction } = (await load('ExportFooter')).exports
  let finish
  let calls = 0
  const pending = performAction({ ready: true, callback: () => {
    calls += 1
    return new Promise((resolve) => { finish = resolve })
  } })
  let settled = false
  pending.then(() => { settled = true })
  await Promise.resolve()
  assert.equal(settled, false)
  finish(undefined)
  assert.equal(await pending, 'success')
  assert.equal(calls, 1)
  for (const result of [false, { ok: false }]) {
    await assert.rejects(performAction({ ready: true, callback: () => result }), /Export failed/)
  }
  await assert.rejects(performAction({ ready: true, callback: () => { throw new Error('Clipboard unavailable') } }), /Clipboard unavailable/)
  assert.equal(await performAction({ ready: true, callback: () => ({ cancelled: true }) }), 'idle')
  assert.equal(await performAction({ ready: false, callback: () => { throw new Error('Must not run') } }), 'idle')
})

test('composition renders only the active scene from the live model', async () => {
  const { default: ToolPreview } = (await load('ToolPreview')).exports
  const uses = ['hero', 'article', 'app'].map((id) => ({
    id, label: id, scene: id, viewport: { width: 1440, height: 900 },
    exportId: 'css', caption: 'Demonstrates the stylesheet.',
  }))
  const calls = []
  const model = { text: 'Read the article' }
  const html = renderToStaticMarkup(React.createElement(ToolPreview, {
    toolId: 'fixture', uses, activeUseId: 'article', model, onUseChange() {},
    renderScene: (use, current) => { calls.push([use.id, current]); return current.text },
    action: { label: 'Copy CSS', description: 'Copy the stylesheet.', ready: false },
  }))
  assert.deepEqual(calls, [['article', model]])
  assert.match(html, /Sample/)
  assert.match(html, /Read the article/)
  assert.match(html, /aria-label="Preview uses"/)
})

test('custom scene dimensions resolve from the current model', async () => {
  const { default: ToolPreview } = (await load('ToolPreview')).exports
  const uses = ['video', 'social', 'print'].map((id) => ({
    id, label: id, scene: id, viewport: (model) => ({ width: model.width, height: model.height }),
    exportId: 'size', caption: 'Demonstrates the dimensions.',
  }))
  const render = (model) => renderToStaticMarkup(React.createElement(ToolPreview, {
    toolId: 'aspect', uses, activeUseId: 'video', model, onUseChange() {},
    renderScene: () => 'Dimension proof',
    action: { label: 'Copy size', description: 'Copy the dimensions.', ready: false },
  }))
  assert.match(render({ width: 1920, height: 1080 }), /data-logical-width="1920" data-logical-height="1080"/)
  assert.match(render({ width: 1080, height: 1350 }), /data-logical-width="1080" data-logical-height="1350"/)
  assert.throws(() => render({ width: NaN, height: 1350 }), /finite positive/)
})

// ---- PreviewStage props (the shared frame) -------------------------------------------------
// Seen to fail (break the prop in PreviewStage.jsx, watch the named test fail, restore):
//   defaultCheck: change `useState(defaultCheck)` to `useState(false)`
//   controlled check: make `rolesOn` always `ownCheck`
//   onCheckChange: drop the `onCheckChange?.(v)` call
//   flag ok: make the icon always 'warning', or drop the `is-ok` class
//   inline: drop the `!inline &&` guards on the title and close button
//   footerActions: drop the `.ps-acts` line from the footer
//   overlay: drop the `.ps-overlay` line from the stage
const frame = async (props = {}) => {
  const { default: PreviewStage } = (await load('PreviewStage')).exports
  const base = {
    onClose() {}, layout: 'rail', scenes: [{ id: 'a', name: 'Alpha' }], sceneId: 'a', onScene() {},
    theme: 'light', onTheme() {}, panes: [{ key: 'a', node: 'Scene body' }],
    viewport: { width: 1000, height: 600 }, sceneName: 'Alpha',
    legend: [{ key: 'p', name: 'Primary', colour: '#123456' }],
  }
  return { PreviewStage, props: { ...base, ...props } }
}
const html = async (props) => {
  const { PreviewStage, props: p } = await frame(props)
  return renderToStaticMarkup(React.createElement(PreviewStage, p))
}
const toggle = (markup) => markup.match(/<button[^>]*class="ps-tog"[^>]*>/)?.[0] ?? ''

// Runs the component once with a minimal hooks dispatcher so a click handler can be called without a DOM.
async function click(props, finder) {
  const { PreviewStage, props: p } = await frame(props)
  const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE
  const slots = []
  let i = 0
  const slot = (init) => (slots[i] ??= { v: init })
  const dispatcher = {
    useState(init) { const s = slot(typeof init === 'function' ? init() : init); const set = (v) => { s.v = v }; i += 1; return [s.v, set] },
    useRef(init) { const s = slot({ current: init }); i += 1; return s.v },
    useCallback(fn) { i += 1; return fn },
    useMemo(fn) { i += 1; return fn() },
    useId() { i += 1; return 'id' },
    useEffect() { i += 1 }, useLayoutEffect() { i += 1 },
  }
  const prev = internals.H
  internals.H = dispatcher
  let tree
  try { tree = PreviewStage(p) } finally { internals.H = prev }
  const find = (node) => {
    if (!node || typeof node !== 'object') return null
    if (Array.isArray(node)) { for (const n of node) { const r = find(n); if (r) return r } return null }
    if (finder(node)) return node
    return find(node.props?.children)
  }
  const found = find(tree)
  assert.ok(found, 'the control is in the tree')
  found.props.onClick()
}
const isToggle = (n) => n.type === 'button' && n.props.className === 'ps-tog'

test('defaultCheck starts the check on, and it is off without it', async () => {
  assert.match(toggle(await html({ defaultCheck: true })), /aria-pressed="true"/)
  assert.match(toggle(await html()), /aria-pressed="false"/)
})

test('a controlled check wins over defaultCheck and checkLabel names the toggle', async () => {
  assert.match(toggle(await html({ check: true })), /aria-pressed="true"/)
  assert.match(toggle(await html({ check: false, defaultCheck: true })), /aria-pressed="false"/)
  assert.match(await html({ checkLabel: 'Show contrast' }), /<i aria-hidden="true"><\/i>Show contrast<\/button>/)
  assert.doesNotMatch(await html({ checkLabel: 'Show contrast' }), /Show roles/)
})

test('toggling the check calls onCheckChange with the new value, controlled or not', async () => {
  const seen = []
  await click({ check: false, onCheckChange: (v) => seen.push(v) }, isToggle)
  await click({ check: true, onCheckChange: (v) => seen.push(v) }, isToggle)
  await click({ onCheckChange: (v) => seen.push(v) }, isToggle)
  assert.deepEqual(seen, [true, false, true])
})

test('a flag with tone ok uses the ok style and the check icon, not the warning icon', async () => {
  const ok = await html({ flag: { tone: 'ok', text: 'All pairs pass' } })
  assert.match(ok, /class="ps-flag is-ok"/)
  assert.match(ok, /data-icon="check"/)
  assert.doesNotMatch(ok, /data-icon="warning"/)
  assert.match(ok, /All pairs pass/)
})

test('a flag string or error tone keeps the error style and the warning icon', async () => {
  for (const flag of ['2 pairs fail', { tone: 'error', text: '2 pairs fail' }]) {
    const out = await html({ flag })
    assert.match(out, /class="ps-flag"/)
    assert.doesNotMatch(out, /is-ok/)
    assert.match(out, /data-icon="warning"/)
    assert.match(out, /2 pairs fail/)
  }
})

test('inline drops the title and close button in every layout; default keeps them', async () => {
  for (const layout of ['rail', 'tabs', 'phone']) {
    const inline = await html({ layout, inline: true })
    assert.doesNotMatch(inline, /Close preview/, layout)
    assert.doesNotMatch(inline, /class="ps-title"/, layout)
    assert.match(inline, /ps--inline/, layout)
    const normal = await html({ layout })
    assert.match(normal, /aria-label="Close preview"/, layout)
    assert.match(normal, /class="ps-title"/, layout)
    assert.doesNotMatch(normal, /ps--inline/, layout)
  }
})

// Seen to fail: drop `!inline &&` before the phone ps-head, or the `single` guards on the tabs and the list.
test('an inline phone has no head row; the theme switch sits in the scene sheet, and the picker shows the state', async () => {
  const two = [{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta' }]
  const inline = await html({ layout: 'phone', inline: true, scenes: two, theme: 'dark', siteTheme: 'light' })
  assert.doesNotMatch(inline, /class="ps-head"/)
  assert.match(inline, /<span class="ps-pick-n">Alpha, Dark<\/span>/)
  assert.match(await html({ layout: 'phone', inline: true, scenes: two, theme: 'dark', siteTheme: 'dark' }), /<span class="ps-pick-n">Alpha<\/span>/)
  assert.match(await html({ layout: 'phone', scenes: two }), /class="ps-head"/)
})

test('one scene hides the tabs and the list; an inline phone picker becomes Theme', async () => {
  assert.doesNotMatch(await html({ layout: 'tabs' }), /role="tablist"/)
  assert.doesNotMatch(await html({ layout: 'rail' }), /role="tablist"/)
  assert.match(await html({ layout: 'tabs', scenes: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] }), /role="tablist"/)
  assert.match(await html({ layout: 'phone', inline: true }), /<span class="ps-pick-n">Theme<\/span>/)
  assert.doesNotMatch(await html({ layout: 'phone' }), /class="ps-pick"/)
})

test('footerActions render in the footer row, before the legend', async () => {
  const out = await html({ footerActions: React.createElement('button', { id: 'copy-css' }, 'Copy CSS') })
  const foot = out.slice(out.indexOf('class="ps-foot"'))
  assert.match(foot, /class="ps-acts"><button id="copy-css">Copy CSS<\/button><\/div>/)
  assert.ok(foot.indexOf('ps-acts') < foot.indexOf('ps-legend'))
  assert.doesNotMatch(await html(), /ps-acts/)
})

test('overlay renders its children inside the stage panel', async () => {
  const out = await html({ overlay: React.createElement('button', { id: 'fix' }, 'Fix it') })
  const stage = out.slice(out.indexOf('role="tabpanel"'), out.indexOf('class="ps-foot"'))
  assert.match(stage, /class="ps-overlay"><button id="fix">Fix it<\/button><\/div>/)
  assert.doesNotMatch(await html(), /ps-overlay/)
})

test('legendLabel names the phone dock button that opens the legend, "Colours" by default', async () => {
  // Seen to fail: change `{legendLabel}` in the dock button back to the literal "Colours".
  const dock = (out) => out.slice(out.indexOf('class="ps-dock"'))
  const fallback = dock(await html({ layout: 'phone' }))
  assert.match(fallback, /data-icon="swatches"[^>]*><\/svg>Colours<\/button>/)
  const custom = dock(await html({ layout: 'phone', legendLabel: 'Steps' }))
  assert.match(custom, /data-icon="swatches"[^>]*><\/svg>Steps<\/button>/)
  assert.doesNotMatch(custom, />Colours</)
})

// ---- the opt-in `index` layout --------------------------------------------------------------
// Seen to fail (break it in PreviewStage.jsx, watch the named test fail, restore):
//   group labels: drop the `s.group !== scenes[i - 1]?.group` check in Tabs
//   subtitle: drop the `{subtitle && ...}` line in the index head
//   legend where: drop `showWhere` from the index LegendMore call
const indexScenes = [
  { id: 'a', name: 'Alpha', group: 'Pages', line2: 'First line two' },
  { id: 'b', name: 'Beta', group: 'Pages', line2: 'Second line two' },
  { id: 'c', name: 'Gamma', group: 'Parts' },
]
const indexHtml = (props) => html({ layout: 'index', scenes: indexScenes, sceneName: 'Alpha', ...props })

test('index layout renders its own frame, and the other layouts do not carry it', async () => {
  const out = await indexHtml()
  assert.match(out, /class="ps ps--index"/)
  assert.match(out, /class="ps-ilist"/)
  assert.match(out, /class="ps-stagewrap"/)
  for (const layout of ['rail', 'tabs', 'phone']) {
    const other = await html({ layout })
    assert.doesNotMatch(other, /ps--index|ps-ilist|ps-glabel|ps-tab-2|ps-key/, layout)
  }
})

test('index tabs keep the scene name and the second line together inside the tab', async () => {
  const out = await indexHtml()
  const tab = out.match(/<button[^>]*role="tab"[^>]*data-scene-id="a"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? ''
  assert.match(tab, /<span class="ps-tab-n">Alpha<\/span><small class="ps-tab-2">First line two<\/small>/)
  const gamma = out.match(/<button[^>]*data-scene-id="c"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? ''
  assert.doesNotMatch(gamma, /ps-tab-2/, 'a scene with no line2 must not render an empty second line')
})

test('index groups: one hidden label per run of scenes, and each tab points at its label', async () => {
  const out = await indexHtml()
  const labels = [...out.matchAll(/<div class="ps-glabel" id="([^"]+)" aria-hidden="true">([^<]+)<\/div>/g)]
  assert.deepEqual(labels.map((m) => m[2]), ['Pages', 'Parts'])
  const describedBy = [...out.matchAll(/data-scene-id="([abc])"[^>]*aria-describedby="([^"]+)"/g)].map((m) => [m[1], m[2]])
  assert.deepEqual(describedBy, [['a', labels[0][1]], ['b', labels[0][1]], ['c', labels[1][1]]])
  assert.doesNotMatch(out, /class="ps-rail-h"/, 'grouped scenes replace the "Scenes" heading')
})

test('index without groups keeps the rail heading and no group labels', async () => {
  const out = await indexHtml({ scenes: [{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta' }], railHeading: 'Pages' })
  assert.match(out, /<p class="ps-rail-h">Pages<\/p>/)
  assert.doesNotMatch(out, /ps-glabel|aria-describedby/)
})

test('index renderKey draws a decorative key per scene, and none without it', async () => {
  const withKey = await indexHtml({ renderKey: (s, size) => React.createElement('i', { 'data-k': `${s.id}-${size}` }) })
  assert.equal([...withKey.matchAll(/<span class="ps-key" aria-hidden="true"><i data-k="[abc]-list">/g)].length, 3)
  assert.doesNotMatch(await indexHtml(), /ps-key/)
})

test('index subtitle shows after the title only when given', async () => {
  assert.match(await indexHtml({ subtitle: 'Six scenes' }), /<h2 class="ps-title">Preview<\/h2><span class="ps-sub">Six scenes<\/span>/)
  assert.doesNotMatch(await indexHtml(), /ps-sub/)
})

test('index legend is one row: where text shows on chips, and the measuring probe is hidden from assistive tech', async () => {
  const out = await indexHtml({ legend: [{ key: 'p', name: 'Primary', colour: '#123456', where: 'Buttons', ratio: '4.5' }], legendTitle: 'Colours' })
  assert.match(out, /class="ps-lrow"/)
  assert.match(out, /<span>Primary<\/span><i>Buttons<\/i><em>4\.5<\/em>/)
  assert.match(out, /class="ps-more ps-more-probe" aria-hidden="true"/)
  assert.doesNotMatch(await html({ layout: 'rail', legend: [{ key: 'p', name: 'Primary', colour: '#123456', where: 'Buttons' }] }), /<i>Buttons<\/i>/, 'other layouts must not show where')
})

test('index puts the host extra and note under the list and has a close button', async () => {
  const out = await indexHtml({ extra: React.createElement('button', { id: 'use' }, 'Use'), note: 'A note' })
  assert.match(out, /class="ps-ifoot"><button id="use">Use<\/button><p class="ps-note">A note<\/p>/)
  assert.match(out, /class="ps-x ps-x--head" aria-label="Close preview"/)
})

// ---- the opt-in props of the phone layout: absent means unchanged -------------------------------
// Seen to fail (break it in PreviewStage.jsx, watch the named test fail, restore):
//   no ps--keyed without renderKey: make `keyed` always true
//   no More / Device without devices: drop the `&& devices` from the head More button
//   vertical sheet without group: drop the `scenes.some((s) => s.group)` check on the sheet's Tabs
test('phone without renderKey has no ps--keyed mode, and with it gains the mode', async () => {
  const plain = await html({ layout: 'phone' })
  assert.doesNotMatch(plain, /ps--keyed|ps-title--keyed|ps-key|ps-dock--2|ps-swatches/)
  const keyed = await html({ layout: 'phone', renderKey: () => React.createElement('i') })
  assert.match(keyed, /class="ps ps--phone ps--keyed"/)
})

test('phone without devices has no More button and no Device control, keyed or not', async () => {
  for (const renderKey of [undefined, () => React.createElement('i')]) {
    const out = await html({ layout: 'phone', renderKey })
    assert.doesNotMatch(out, /aria-label="More"/)
    assert.doesNotMatch(out, /aria-label="Device"/)
  }
  const withDevices = await html({
    layout: 'phone', renderKey: () => React.createElement('i'), devices: [{ id: 'desktop', label: 'Desktop' }, { id: 'phone', label: 'Phone' }], device: 'phone', onDevice() {},
  })
  assert.match(withDevices, /aria-label="More"/)
})

// Open the scene sheet by calling the dock button's handler, render again with the same state, and
// return the orientation of the sheet's tab list.
async function sheetOrientation(props) {
  const { PreviewStage, props: p } = await frame(props)
  const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE
  const slots = []
  let i = 0
  const slot = (init) => (slots[i] ??= { v: init })
  const dispatcher = {
    useState(init) { const s = slot(typeof init === 'function' ? init() : init); const set = (v) => { s.v = v }; i += 1; return [s.v, set] },
    useRef(init) { const s = slot({ current: init }); i += 1; return s.v },
    useCallback(fn) { i += 1; return fn },
    useMemo(fn) { i += 1; return fn() },
    useId() { i += 1; return 'id' },
    useEffect() { i += 1 }, useLayoutEffect() { i += 1 },
  }
  const walk = (node, fn) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach((n) => walk(n, fn)); return }
    fn(node)
    walk(node.props?.children, fn)
  }
  const render = () => { i = 0; return PreviewStage(p) }
  const prev = internals.H
  internals.H = dispatcher
  try {
    let pick = null
    walk(render(), (n) => { if (n.type === 'button' && n.props.className === 'ps-pick') pick = n })
    assert.ok(pick, 'the dock has a scene button')
    pick.props.onClick()
    const found = []
    walk(render(), (n) => { if (n.props?.className?.includes?.('ps-list')) found.push(n.props.orientation) })
    return found
  } finally { internals.H = prev }
}

test('the phone scene sheet is a grid only when keyed and grouped; otherwise the vertical list', async () => {
  const renderKey = () => React.createElement('i')
  const grouped = [{ id: 'a', name: 'A', group: 'G' }, { id: 'b', name: 'B', group: 'G' }]
  assert.deepEqual(await sheetOrientation({ layout: 'phone', scenes: grouped, renderKey }), ['grid'])
  assert.deepEqual(await sheetOrientation({ layout: 'phone', scenes: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], renderKey }), ['vertical'])
  assert.deepEqual(await sheetOrientation({ layout: 'phone', scenes: grouped }), ['vertical'], 'no renderKey keeps the vertical list even when scenes carry a group')
})
