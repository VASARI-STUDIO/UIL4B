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
// Everything here fails open: no site key, test mode, localhost without a debug
// token, a blocked reCAPTCHA script, or a failed import all leave the app
// working exactly as it did without App Check.
//
// reCAPTCHA Enterprise rather than v3: it is the provider Firebase recommends
// for new web apps, it scores requests, and it needs no separate secret key.
//
// The site key is public. App Check is loaded with a dynamic import so the
// reCAPTCHA code stays out of the main bundle's critical path.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export function startAppCheck(app) {
  try {
    if (typeof window === 'undefined') return Promise.resolve(null)
    if (import.meta.env.MODE === 'test') return Promise.resolve(null)

    const siteKey = import.meta.env.VITE_APPCHECK_SITE_KEY
    if (!siteKey) return Promise.resolve(null)

    const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN
    const isLocal = LOCAL_HOSTS.has(window.location.hostname)
    // Local builds never load reCAPTCHA: they use a debug token or nothing.
    if (isLocal && !debugToken) return Promise.resolve(null)
    if (isLocal) self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken

    return import('firebase/app-check')
      .then(({ initializeAppCheck, ReCaptchaEnterpriseProvider }) =>
        initializeAppCheck(app, {
          provider: new ReCaptchaEnterpriseProvider(siteKey),
          isTokenAutoRefreshEnabled: true,
        }))
      .catch(() => null)
  } catch {
    return Promise.resolve(null)
  }
}
