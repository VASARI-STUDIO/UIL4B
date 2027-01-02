// The real Type Scale, Font Pair and Font Gallery pages, save hook and project store,
// run without a browser. Vite bundles the source as it ships; only what surrounds the
// save is replaced: React by a one-component version of its hooks, the account and
// plan by a free one, the font list by a short fixed one, and the drawing components
// by empty ones. A test finds a control in the page's output and presses it.
import { build } from 'vite'
import { fileURLToPath } from 'node:url'

const SRC = fileURLToPath(new URL('../../../src/', import.meta.url)).replaceAll('\\', '/')

const REACT = `
let slots, at, effects
export const run = (host, fn) => { slots = host.slots; at = 0; effects = []; const out = fn(); host.effects = effects; return out }
const slot = (make) => { const i = at++, own = slots; if (!(i in own)) own[i] = make(own, i); return own[i] }
export const useState = (init) => slot((own, i) => [typeof init === 'function' ? init() : init, (v) => { own[i] = [typeof v === 'function' ? v(own[i][0]) : v, own[i][1]] }])
export const useRef = (current) => slot(() => ({ current }))
export const useId = () => slot((_, i) => 'id' + i)
export const useMemo = (fn) => { at++; return fn() }
export const useCallback = (fn) => { at++; return fn }
export const useSyncExternalStore = (_, get) => { at++; return get() }
export const useDeferredValue = (v) => v
export const useEffect = (fn) => { effects.push(fn) }
export const useLayoutEffect = () => {}
export const createContext = () => { const c = {}; c.Provider = c; return c }
export const useContext = (c) => c.value
export const memo = (c) => c
export const forwardRef = (c) => c
export const lazy = () => 'lazy'
export const Fragment = 'fragment'
export const jsx = (type, props) => ({ type, props })
export const jsxs = jsx
export default {}
`
const FONTS = ['Instrument Sans', 'Inter', 'Lora', 'Poppins', 'Sora'].map((family, popularity) => ({
  family, popularity, category: family === 'Lora' ? 'serif' : 'sans-serif', variants: [300, 400, 600, 700, 800],
}))
const none = (names) => names.map((n) => `export const ${n} = () => {}`).join('\n')
// The first pattern that fits an import replaces the module.
const STUBS = [
  [/^react(\/jsx-runtime)?$/, REACT],
  [/^react-router-dom$/, 'export const useNavigate = () => () => {}; export const useSearchParams = () => [new URLSearchParams(), () => {}]; export const useLocation = () => ({ search: "", state: null })'],
  [/^(react-dom|gsap|lenis|firebase)/, 'export const createPortal = (x) => x'],
  [/contexts\/AuthContext|\.\/AuthContext/, 'export const useAuth = () => ({ user: globalThis.typeTools.user })'],
  [/SubscriptionContext/, 'export const useSubscription = () => ({ isPro: false, plan: { limits: { projects: 9 } } })'],
  [/LoginPromptContext/, 'export const useLoginPrompt = () => ({ requireLogin: async () => null })'],
  [/(ProModal|Appearance|Theme)Context/, 'export const useProModal = () => ({ openProModal() {} }); export const reportUpgradeGate = () => {}; export const useAppearance = () => ({}); export const useTheme = () => ({ setTheme() {} })'],
  [/hooks\/useFontCatalog/, `const fonts = ${JSON.stringify(FONTS)}; export const useFontCatalog = () => ({ fonts, status: 'ready', online: true })`],
  [/\/usePopover/, 'export default () => ({ triggerRef: {}, popRef: {} })'],
  [/hooks\/(?!useSaveTypeSystem)/, `export default () => ({ current: null })\n${none(['registerAccountFlush', 'registerUnsentCheck', 'getLenis', 'useLayoutName', 'useBackOnPhone', 'registerUnstoredCheck', 'whenSettled'])}`],
  [/useFitHeight/, none(['useFitPanel'])],
  [/utils\/googleFonts/, `export { headingWeight, bodyWeight } from '${SRC}utils/fontPairing.js'; export const fontStack = (f) => f.family; export const getFontImportUrl = () => ''; export const suggestPairings = async () => []\n${none(['loadFont', 'reloadFont', 'verifyFontLoaded'])}`],
  [/utils\/(analytics|firebaseAccess)/, none(['trackActivation', 'trackFontCopy', 'loadFirestore'])],
  [/components\/(?!SaveTypeSystem|home\/uil4bKit|tool\/TypeToolsBar|typescale\/useTypeFormat)/, 'export default () => null'],
  [/\.css$/, ''],
]

const ENTRY = `
export { run } from 'react'
export { ProjectProvider } from '${SRC}contexts/ProjectContext.jsx'
export { default as FontMatcher } from '${SRC}pages/FontMatcher.jsx'
export { default as TypeScale } from '${SRC}pages/TypeScale.jsx'
export { default as FontGallery } from '${SRC}pages/FontGallery.jsx'
export { default as SaveTypeSystem } from '${SRC}components/SaveTypeSystem.jsx'
`

async function bundle() {
  const out = await build({
    configFile: false,
    logLevel: 'silent',
    oxc: { jsx: { runtime: 'automatic', development: false } },
    build: { write: false, minify: false, ssr: true, rollupOptions: { input: 'type-tools-entry', shimMissingExports: true, output: { codeSplitting: false } } },
    ssr: { noExternal: true },
    plugins: [{
      name: 'type-tools',
      enforce: 'pre',
      resolveId(id) {
        if (id.endsWith('type-tools-entry')) return '\0entry'
        const hit = STUBS.findIndex(([re]) => re.test(id))
        return hit < 0 ? null : `\0stub:${hit}`
      },
      load(id) {
        if (id === '\0entry') return ENTRY
        return id.startsWith('\0stub:') ? STUBS[Number(id.slice(6))][1] : null
      },
    }],
  })
  const { code } = [out].flat()[0].output[0]
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
}

/** Every object in a page's output that `match` accepts: elements, their props and toolbar items alike. */
function findAll(tree, match, found = [], seen = new Set()) {
  if (!tree || typeof tree !== 'object' || seen.has(tree)) return found
  seen.add(tree)
  if (match(tree)) found.push(tree)
  for (const v of Object.values(tree)) findAll(v, match, found, seen)
  return found
}

const store = new Map()
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }
// `typeTools.phone` picks the layout: a phone matches max-width queries, a desktop min-width ones.
globalThis.window ??= { matchMedia: (q) => ({ matches: q.includes(globalThis.typeTools.phone ? 'max-width' : 'min-width'), addEventListener() {} }), dispatchEvent() {}, addEventListener() {}, removeEventListener() {} }
globalThis.document ??= { documentElement: { dataset: {}, getAttribute: () => null }, querySelector: () => null, createElement: () => ({ style: {}, getContext: () => null }), addEventListener() {}, removeEventListener() {} }
globalThis.typeTools = {}
const modules = await bundle()
const USER = { uid: 'u', email: 'u@example.com' }

/** A fresh browser holding `projects`, as { id: design }. */
export function openApp(projects, { signedIn = true, phone = false } = {}) {
  store.clear()
  store.set('vs-projects', JSON.stringify({ [USER.email]: Object.entries(projects).map(([id, design]) => ({ id, name: id, design, updatedAt: '2026-09-01T09:00:00.000Z' })) }))
  globalThis.typeTools.user = signedIn ? USER : null
  globalThis.typeTools.phone = phone
  const app = { slots: [] }
  const toasts = []
  let page = null
  const context = () => {
    const provider = modules.run(app, () => modules.ProjectProvider({}))
    provider.type.value = provider.props.value
    return provider.props.value
  }
  const draw = () => { context(); return modules.run(page, () => modules[page.name]({ toast: (m) => toasts.push(m) })) }
  const find = (match, what) => {
    const hit = findAll(draw(), match)[0]
    if (!hit) throw new Error(`${what} is not on ${page.name}`)
    return hit
  }
  // Font Pair mounts the save control as a component; Type Scale calls its hook in the page.
  const menu = () => {
    let tree = draw()
    if (page.name === 'FontMatcher') {
      const own = findAll(tree, (o) => o.type === modules.SaveTypeSystem)[0]
      modules.run(page.save, () => modules.SaveTypeSystem(own.props))
      page.save.slots[0][1](true)
      tree = modules.run(page.save, () => modules.SaveTypeSystem(own.props))
    }
    const hit = findAll(tree, (o) => typeof o.onOverwrite === 'function')[0]
    if (!hit) throw new Error(`No save menu on ${page.name}`)
    return hit
  }
  const open = (name) => {
    page = { name, slots: [], save: { slots: [] } }
    draw()
    // The mount effects, for the one that empties the hand-off. The gallery has none.
    if (name !== 'FontGallery') for (const effect of page.effects) { try { effect() } catch { /* no document here */ } }
  }
  const press = { target: { closest: () => ({}) } }
  return {
    toasts,
    context,
    find,
    open,
    signIn() { globalThis.typeTools.user = USER },
    choose(label) { const hit = find((o) => (o.label === label && o.onSelect) || (o.children === label && o.onClick), label); (hit.onSelect || hit.onClick)() },
    /** Press the switcher's Font Pair link in Type Scale. */
    switchToFontPair() {
      find((o) => o.id === 'ttb-switcher', 'The switcher').render().props.onClickCapture(press)
      open('FontMatcher')
    },
    pressSaveSignedOut() { find((o) => o.className === 'fpr-dock-save', 'Save').onClickCapture(press) },
    saveAs(name) {
      menu().onName(name)
      menu().onSave()
      return context().projects.at(-1)
    },
    /** `elsewhere` edits the stored list, as another tab would, between opening the menu and pressing. */
    overwrite(id, elsewhere) {
      const project = context().projects.find((p) => p.id === id)
      const { onOverwrite } = menu()
      if (elsewhere) store.set('vs-projects', JSON.stringify({ [USER.email]: elsewhere(JSON.parse(store.get('vs-projects'))[USER.email]) }))
      onOverwrite(project)
      return JSON.parse(store.get('vs-projects'))[USER.email].find((p) => p.id === id)?.design
    },
  }
}
