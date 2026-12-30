import { createContext, useContext, useEffect, useRef, useState, useCallback, Suspense } from 'react'
import { lazyRoute } from '../utils/lazyRoute'
import { useAuth } from './AuthContext'
import { isLocalPath } from '../utils/localPath'
import { readSessionHint } from '../utils/sessionHint'

// The popup, its stylesheet and its artwork load on demand, not with the first
// paint, and are fetched once the page is idle so the first open does not wait.
const loadPopup = () => import('../components/LoginPopup')
const LoginPopup = lazyRoute(loadPopup)

// Single-click sign-in, app-wide. Any feature can call
//   const { requireLogin } = useLoginPrompt()
//   const user = await requireLogin('save this palette')  // null if dismissed
// to open the login popup OVER the current page and get a promise that resolves
// with the signed-in user (or null if the user closed the popup). Nothing here
// navigates, so callers resume exactly where they were on success. Composes the
// HVZ auth functions via <LoginPopup>; it does not touch AuthContext itself.
const LoginPromptContext = createContext(null)

// A brand-new sign-up is intercepted into /onboarding by AppInner the moment
// auth resolves, which would otherwise discard wherever the user actually was.
// Onboarding reads this key on finish (see Onboarding.jsx takeResumeTarget), so
// the stash has to happen wherever the popup is OPENED. The /login page is
// the other opener: it calls this itself, with the page the visitor was sent
// from.
const RESUME_KEY = 'vs-resume-after-onboarding'
// Paths that are not destinations: /home is already the post-onboarding default,
// /login is where this starts, /onboarding is the flow itself, / redirects,
// /reset-password carries a one-time code and is a dead end once it is used.
const NON_RESUMABLE = new Set(['/', '/home', '/login', '/onboarding', '/reset-password'])

export function stashResumeTarget(explicitFrom) {
  let target = explicitFrom
  if (!target && typeof window !== 'undefined') {
    target = window.location.pathname + window.location.search + window.location.hash
  }
  // Anything that is not a local path is dropped, and clears the old stash too.
  if (!isLocalPath(target)) target = ''
  const path = String(target || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  try {
    // Clearing on a non-resumable open matters as much as setting: a dismissed
    // prompt from an earlier page must not resurface as a later sign-up's
    // destination.
    if (!target || NON_RESUMABLE.has(path)) sessionStorage.removeItem(RESUME_KEY)
    else sessionStorage.setItem(RESUME_KEY, target)
  } catch { /* ignore */ }
}

// How long the app gets to read a saved sign-in before a tap opens the popup after all. Counted from when the app
// started, not from the tap, so it never adds to a wait a page has already made.
const ACCOUNT_WAIT_MS = 8000

export function LoginPromptProvider({ children }) {
  const { user, loading } = useAuth()
  const [prompt, setPrompt] = useState(null)
  // Hold the pending promise's resolver plus a live view of the current user so
  // the success/dismiss handlers never close over a stale value. The user ref is
  // synced in an effect (not during render) so it stays current for the
  // event-driven callbacks below.
  const resolverRef = useRef(null)
  const pendingPromiseRef = useRef(null)
  // The opener's ANCESTOR CHAIN, captured synchronously inside the click that
  // asked for the prompt. See the note on finish() for why it cannot be left to
  // useModalDialog on this surface.
  const openerChainRef = useRef([])
  const promptIdRef = useRef(0)
  const userRef = useRef(user)
  // Taps made while a saved sign-in is still being read. Each goes on by itself once the answer is in.
  const [startedAt] = useState(() => performance.now())
  const loadingRef = useRef(loading)
  const waitingRef = useRef(new Map())
  useEffect(() => {
    userRef.current = user
    loadingRef.current = loading
    if (user || !loading) [...waitingRef.current.keys()].forEach((go) => go())
  }, [user, loading])
  useEffect(() => {
    const warm = () => { loadPopup().catch(() => {}) }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 4000 })
      return () => window.cancelIdleCallback?.(id)
    }
    const t = setTimeout(warm, 2000)
    return () => clearTimeout(t)
  }, [])

  const finish = useCallback((result) => {
    const resolve = resolverRef.current
    resolverRef.current = null
    pendingPromiseRef.current = null
    setPrompt(null)
    if (resolve) resolve(result)

    // Focus restoration. This used to call .focus() on the exact node captured
    // at open time — which does nothing at all, and reports nothing, once that
    // node has unmounted. PillNav's startLogin() is `closeAll(); openLogin()`,
    // so the popover holding the button that was clicked is torn down on the
    // way in and the commonest opener into this dialog was always detached by
    // the time we got here. The user landed on <body>.
    //
    // LoginPopup now takes useModalDialog, which walks the opener's ancestor
    // chain for exactly this reason — but it cannot help HERE. The hook
    // captures document.activeElement in its mount effect, and React has
    // already removed the menu and dropped focus to <body> by then: there is no
    // chain left to walk. The capture has to happen synchronously inside the
    // click, which is what requireLogin() does, so the restore has to happen
    // here too.
    //
    // The rAF is load-bearing. setPrompt(null) above is async, so a synchronous
    // focus() here would run BEFORE the dialog unmounts and the hook's own
    // cleanup would immediately take focus back. One frame later the commit is
    // done and this is the last word.
    requestAnimationFrame(() => {
      const chain = openerChainRef.current
      openerChainRef.current = []
      const restore = chain.find(el => el.isConnected && typeof el.focus === 'function')
      if (!restore) return
      // A surviving ANCESTOR is usually a container, which is not focusable on
      // its own. The attribute is deliberately left in place: removing it right
      // after focus() blurs the element straight back to <body>, which is a
      // silent no-op that looks like a working restore. tabindex="-1" means
      // "reachable by script, never by Tab", so leaving it costs nothing.
      if (restore.tabIndex < 0 && !restore.hasAttribute('tabindex')) {
        restore.setAttribute('tabindex', '-1')
      }
      restore.focus({ preventScroll: true })
    })
  }, [])

  const requireLoginRef = useRef(null)
  const requireLogin = useCallback((reason, opts = {}) => {
    // Already signed in — nothing to prompt for.
    if (userRef.current && !opts.force) return Promise.resolve(userRef.current)
    if (pendingPromiseRef.current) return pendingPromiseRef.current
    // Not signed out, only not read yet: this browser holds a sign-in, so a person who has an account is never asked
    // for it because they were quick.
    if (loadingRef.current && !opts.force && !opts.waited && readSessionHint()) {
      // The control itself: Safari gives a pressed button no focus, so the event is asked first.
      const opener = window.event?.target?.closest?.('button, a, [role]') || document.activeElement
      // Pressed again because nothing had happened yet: the first press stands and this one is dropped. It is left
      // unanswered, not answered null, which callers read as "changed my mind" and would undo the first.
      const again = opener && opener !== document.body
        && [...waitingRef.current.values()].some((w) => w.opener === opener && w.reason === reason)
      if (again) return new Promise(() => {})
      return new Promise((resolve) => {
        const go = () => {
          clearTimeout(timer)
          waitingRef.current.delete(go)
          resolve(requireLoginRef.current(reason, { ...opts, waited: true, opener }))
        }
        const timer = setTimeout(go, Math.max(0, startedAt + ACCOUNT_WAIT_MS - performance.now()))
        waitingRef.current.set(go, { opener, reason })
      })
    }
    // Account switching never creates an account, so it never reaches
    // onboarding — leave whatever is stashed alone.
    if (opts.mode !== 'switch') stashResumeTarget(opts.from)
    // Synchronous, and before any setState: this is the last moment at which
    // the control that asked for the prompt is guaranteed to still be in the
    // document.
    const chain = []
    for (let n = opts.opener || document.activeElement; n && n !== document.body; n = n.parentElement) chain.push(n)
    openerChainRef.current = chain
    const promise = new Promise((resolve) => {
      resolverRef.current = resolve
      setPrompt({
        id: ++promptIdRef.current,
        reason,
        // Optional plain-language "why an account is needed" list. Callers that
        // pass nothing get exactly the popup they got before.
        reasons: Array.isArray(opts.reasons) ? opts.reasons : undefined,
        // What signing in unlocks, in the caller's own words. Undefined lets
        // LoginPopup fall back to its honest default list.
        unlocks: Array.isArray(opts.unlocks) ? opts.unlocks : undefined,
        free: opts.free !== false,
        initialEmail: typeof opts.email === 'string' ? opts.email : '',
        lockEmail: !!opts.lockEmail,
        passwordOnly: opts.mode === 'switch',
        // Which form the popup OPENS on. Every "Start for Free" / "Start
        // building free" control promised a new free account and delivered a
        // "Welcome Back" sign-in form, with signup demoted to a small text link
        // underneath — on the four highest-traffic paths into the product.
        // Callers that pass nothing still get sign-in, so nothing else moves.
        signup: !!opts.signup,
        // Which picture the popup shows beside the form (export, save, switch);
        // anything else falls back to the popup's own default.
        gate: typeof opts.gate === 'string' ? opts.gate : undefined,
        // Opens on the password-reset form instead.
        reset: !!opts.reset,
      })
    })
    pendingPromiseRef.current = promise
    return promise
  }, [startedAt])
  useEffect(() => { requireLoginRef.current = requireLogin }, [requireLogin])

  // Imperative, reason-less variant for plain "Log in" affordances
  // (nav links). Same promise contract as requireLogin.
  const openLogin = useCallback((opts = {}) => requireLogin(opts.reason || '', opts), [requireLogin])

  return (
    <LoginPromptContext.Provider value={{ requireLogin, openLogin }}>
      {children}
      {prompt && (
        <Suspense fallback={null}>
        <LoginPopup
          key={prompt.id}
          reason={prompt.reason}
          reasons={prompt.reasons}
          unlocks={prompt.unlocks}
          free={prompt.free}
          initialEmail={prompt.initialEmail}
          lockEmail={prompt.lockEmail}
          passwordOnly={prompt.passwordOnly}
          signup={prompt.signup}
          gate={prompt.gate}
          reset={prompt.reset}
          onSuccess={(u) => finish(u || userRef.current || null)}
          onDismiss={() => finish(null)}
        />
        </Suspense>
      )}
    </LoginPromptContext.Provider>
  )
}

export function useLoginPrompt() {
  const ctx = useContext(LoginPromptContext)
  if (!ctx) throw new Error('useLoginPrompt must be used within a LoginPromptProvider')
  return ctx
}
