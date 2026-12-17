// Firebase App Check. Proves to Firebase that a request comes from this app on
// our domains, not a script calling the Auth REST API directly. Once this runs,
// the Auth SDK attaches the token to sign-up, email sign-in and Google sign-in
// requests by itself (it looks the provider up at request time, so it does not
// matter that getAuth ran first).
//
// This only SENDS tokens. Whether Firebase rejects requests that lack one is a
// switch in the Firebase console (App Check > Authentication > Enforce), so
// this code is safe to ship before, and unchanged after, that switch.
//
// It starts only when someone reaches for auth (an auth form mounts, Google
// sign-in is used, a saved session is restored), never at page load: the
// reCAPTCHA script is Google code that sets Google cookies, and a visitor who
// never touches auth should not receive it.
//
// Everything here fails open: no site key, test mode, localhost without a debug
// token, a blocked reCAPTCHA script, a slow network or a failed import all
// leave the app working exactly as it did without App Check.
//
// reCAPTCHA Enterprise rather than v3: it is the provider Firebase recommends
// for new web apps, it scores requests, and it needs no separate secret key.
//
// This module imports no Firebase SDK statically. `firebase/app-check` is a
// dynamic import, and the Firebase app is handed in by utils/firebase.js.

import { readSessionHint } from './sessionHint.js'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
const TOKEN_WAIT_MS = 3000
// Read only in a dev build, and only when asked (never at import): Vite inlines env values, so an unguarded read would
// write the token into the shipped bundle. Production builds drop this branch.
const debugToken = () => import.meta.env.DEV ? import.meta.env.VITE_APPCHECK_DEBUG_TOKEN : undefined

let resolveApp = null
const appReady = new Promise((resolve) => { resolveApp = resolve })
let started = null
let retried = false

/** Called by utils/firebase.js once the Firebase app exists. Starts App Check only for a saved session. */
export function registerAppCheckApp(app) {
  if (resolveApp) resolveApp(app)
  // A browser with a saved session has already used auth, so it starts at once,
  // right after the app exists. The import is async, so this lands just after
  // getAuth() and before the first request (the auth listener waits for it).
  if (readSessionHint()) ensureAppCheck()
}

function skipReason() {
  if (typeof window === 'undefined') return 'no window'
  if (import.meta.env.MODE === 'test') return 'test mode'
  if (!import.meta.env.VITE_APPCHECK_SITE_KEY) return 'no site key'
  const isLocal = LOCAL_HOSTS.has(window.location.hostname)
  if (isLocal && !debugToken()) return 'local without debug token'
  return null
}

function warn(err) {
  // The code or message only; never a token.
  console.warn('[App Check] could not start, continuing without it:', err?.code || err?.message || 'unknown error')
}

/**
 * Start App Check once. Idempotent: every call returns the same promise, which
 * resolves to the App Check instance, or null when skipped or failed. Never
 * rejects. If the Firebase app is not loaded yet it waits for it, so call it
 * alongside (or after) loadAuthSdk().
 */
export function ensureAppCheck() {
  if (started) return started
  if (skipReason()) {
    started = Promise.resolve(null)
    return started
  }
  started = appReady
    .then((app) => import('firebase/app-check').then(({ initializeAppCheck, ReCaptchaEnterpriseProvider, getToken }) => {
      // Debug token: dev builds only. The static DEV test comes first so a production build folds the whole block away; a local host is a second layer.
      if (import.meta.env.DEV && debugToken() && LOCAL_HOSTS.has(window.location.hostname)) {
        self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken()
      }
      const appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_APPCHECK_SITE_KEY),
        isTokenAutoRefreshEnabled: true,
      })
      // Fetch a token now so the SDK has one cached for the user's next click
      // (the Google popups cannot await one). Best effort.
      getToken(appCheck, false).catch(() => {})
      return appCheck
    }))
    .catch((err) => {
      warn(err)
      // A failed start is retried once by the next caller (e.g. the next auth form).
      if (!retried) { retried = true; started = null }
      return null
    })
  return started
}

/**
 * Run `fn` once App Check has a token, or once `timeoutMs` has passed, or at
 * once if App Check is skipped or fails. Fails open: it never throws and never
 * makes the caller wait longer than `timeoutMs`. Use it before an Auth call
 * that creates or proves an identity.
 */
export async function withAppCheck(fn, timeoutMs = TOKEN_WAIT_MS) {
  let timer
  try {
    await Promise.race([
      ensureAppCheck().then(async (appCheck) => {
        if (!appCheck) return
        const { getToken } = await import('firebase/app-check')
        await getToken(appCheck, false)
      }),
      new Promise((resolve) => { timer = setTimeout(resolve, timeoutMs) }),
    ])
  } catch (err) {
    warn(err)
  } finally {
    clearTimeout(timer)
  }
  return fn()
}
