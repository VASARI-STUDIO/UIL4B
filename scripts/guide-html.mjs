// Render every Learn guide's body component, and the pages that are mostly
// words, to static HTML for the prerender.
//
// The guides are JSX and bare Node cannot import them, so this starts a Vite
// server in middleware mode (no port opened, no file watcher) and loads
// scripts/guide-render.entry.jsx through its SSR loader. That uses the same JSX
// and React plugin the real build does, and each guide renders from the same
// component LearnArticle.jsx mounts — nothing is scraped or retyped.
//
// Vite is imported inside the function so a test that only wants
// scripts/prerender.mjs's pure helpers does not pay for it.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { LEARN_ARTICLES } from '../src/data/learnIndex.js'
import { pageText } from './page-text.mjs'
import { prerenderRoutes } from './route-matrix.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/*
 * The pages read who is signed in from context providers that need a browser.
 * The build renders for a signed-out visitor, so each of those hooks is replaced
 * and everything else the context module exports stays as it is.
 */
const SIGNED_OUT = {
  AuthContext: 'export const useAuth = () => ({ user: null, userProfile: null, loading: false, authLoading: false, profileLoaded: true })',
  SubscriptionContext: 'export const useSubscription = () => ({ isPro: false, loading: false, subscription: null })',
  ProjectContext: 'export const useProject = () => ({ projects: [], activeProject: null })',
  ThemeContext: "export const useTheme = () => ({ theme: 'light', resolvedTheme: 'light', toggle() {}, setTheme() {} })",
  AppearanceContext: 'export const useAppearance = () => ({})',
  ExportContext: 'export const useExport = () => ({ exportActions: null })',
  ProLayerContext: 'export const useProLayer = () => ({})',
  WorkspaceContext: 'export const useWorkspace = () => ({})',
  LoginPromptContext: 'export const useLoginPrompt = () => ({ requireAuth() {}, promptLogin() {} })',
  ProModalContext: 'export const useProModal = () => ({ openProModal() {} })',
}

const signedOut = {
  name: 'prerender-signed-out',
  enforce: 'pre',
  async resolveId(id, importer) {
    if (id.startsWith('virtual:')) return `\0empty:${id}`
    const name = /\/(\w+Context)(?:\.jsx)?$/.exec(id)?.[1]
    if (!SIGNED_OUT[name] || importer?.startsWith('\0signed-out:')) return null
    const real = await this.resolve(id, importer, { skipSelf: true })
    return real && `\0signed-out:${name}:${real.id}`
  },
  load(id) {
    if (id.startsWith('\0empty:')) return "export default ''"
    const m = /^\0signed-out:(\w+):(.*)$/.exec(id)
    if (!m) return null
    return `export * from ${JSON.stringify(m[2])}\n${SIGNED_OUT[m[1]]}`
  },
}

/** `{ [slug]: html }` for every registered guide, plus `{ [route]: html }` for the word pages. */
export async function renderGuideBodies() {
  const { createServer } = await import('vite')
  const { default: react } = await import('@vitejs/plugin-react')
  const server = await createServer({
    root,
    configFile: false,
    plugins: [signedOut, react()],
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null },
  })
  try {
    const mod = await server.ssrLoadModule('/scripts/guide-render.entry.jsx')
    const pages = await server.ssrLoadModule('/scripts/page-render.entry.jsx')
    return Object.fromEntries([
      ...LEARN_ARTICLES.map((a) => [a.slug, mod.renderGuideBody(a.file)]),
      ...prerenderRoutes().filter((r) => pages.pagePatternFor(r))
        .map((r) => [r, pageText(pages.renderPage(r))]),
    ])
  } finally {
    await server.close()
  }
}
