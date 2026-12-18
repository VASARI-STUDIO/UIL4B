// Kit document requests delegate to the canonical themed route after the existing session check.
import { planForUser } from './plans.js'

export const MAX_DESIGN_CHARS = 256 * 1024
const MAX_NAME_CHARS = 200

// The most colours either document will be asked to lay out, counted separately
// for the palette and for the gradient's stops. MAX_DESIGN_CHARS bounds the INPUT
// and not the OUTPUT: a colour is about 9 characters in, and the book prints a
// specimen, three notations and a row and column of the contrast matrix for it.
// The logic review measured 5,000 colours making a 17 MB document from a request
// well under the cap. A real palette is a handful of colours; 200 is far above
// any the tools produce.
export const MAX_COLOURS = 200

// The Firebase Admin error codes that are a verdict on the token itself (expired,
// revoked, malformed, or its account disabled or gone). Anything else thrown by
// verifyIdToken is the server's problem, not the caller's.
const TOKEN_REFUSALS = new Set([
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/argument-error',
  'auth/invalid-id-token',
  'auth/user-disabled',
  'auth/user-not-found',
  'auth/invalid-user-token',
  'auth/user-token-expired',
])

// firebase-admin reports a failed fetch of Google's public signing keys as
// `auth/argument-error`, the same code as a malformed token. The code alone cannot
// tell them apart, so the message does. A Google outage is not a verdict on the
// caller, so it must not reach the 401 branch (the browser answers a 401 by
// sending the caller to /plans).
const KEY_FETCH_FAILURE = /fetching public keys|Error while making request|timeout of \d+ms|ETIMEDOUT|ENOTFOUND|ECONNRESET|ECONNREFUSED|EAI_AGAIN/i

export function isTokenRefusal(err) {
  if (!TOKEN_REFUSALS.has(err?.code)) return false
  if (err.code === 'auth/argument-error' && KEY_FETCH_FAILURE.test(String(err.message || ''))) return false
  return true
}

/**
 * @param req   needs headers.authorization and body { format, projectName, design }
 * @param res   a Vercel/Express-style response
 * @param deps  { verifyIdToken(token, checkRevoked) -> decoded, readUser(uid) -> user doc data,
 *                credentialProblem?() -> a string while the service credential is broken,
 *                builders? -> a BUILDERS-shaped table (tests) }
 */
// The caller's plan, from their user document. Only a Firebase-verified email may claim an admin entitlement.
export async function planOf(decoded, readUser) {
  const user = (await readUser(decoded.uid)) || {}
  return planForUser({
    subscription: user.subscription || null,
    lifetimeEntitlement: user.lifetimeEntitlement || null,
    email: decoded.email_verified ? decoded.email : null,
  })
}

export async function serveExportDocument(req, res, { verifyIdToken, readUser, credentialProblem, consume, engine }) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Vary', 'Authorization')

  const header = req.headers?.authorization
  const hasPageId = req.body && typeof req.body === 'object' && req.body.pageId !== undefined
  if (!header?.startsWith('Bearer ')) {
    // One page of a guideline kit (a tool's PNG) may be asked for signed out. The gate (assertKitPageAccess) lets that through for
    // the free kit only, or for a preview; anything else it answers 401, and a request with no pageId never gets here.
    if (hasPageId) {
      const { serveKitPage } = await import('./exportKitPage.js')
      return serveKitPage(req, res, { body: req.body, decoded: null, plan: null, consume })
    }
    return res.status(401).json({ error: 'Authentication required', code: 'auth_required' })
  }

  let decoded
  try {
    // checkRevoked: a disabled or revoked account loses Pro exports at once.
    decoded = await verifyIdToken(header.slice(7), true)
  } catch (err) {
    // 401 means "this session is not valid", and the browser answers it by sending
    // the caller to /plans. So only a verdict on the TOKEN gets it. A broken
    // service credential or a failed revocation lookup says nothing about the
    // caller, and a paying user must not be sent to buy what they already have:
    // those are server faults (500 for the credential, 503 for anything else).
    if (isTokenRefusal(err)) {
      return res.status(401).json({ error: 'Invalid or expired session', code: 'auth_required' })
    }
    let credential
    try { credential = credentialProblem?.() } catch { credential = 'unreadable' }
    if (credential) return res.status(500).json({ error: 'Could not check your session', code: 'auth_unavailable' })
    return res.status(503).json({ error: 'Could not check your session', code: 'auth_unavailable' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {}

  // One page of a guideline kit for a tool's PNG: api/_lib/exportKitPage.js owns its allow-list, gate and limits.
  if (body.pageId !== undefined) {
    const { serveKitPage, kitPageProblem } = await import('./exportKitPage.js')
    const problem = kitPageProblem(body)
    if (problem) return res.status(400).json(problem)
    let kitPlan
    try { kitPlan = await planOf(decoded, readUser) } catch {
      return res.status(500).json({ error: 'Could not check your plan' })
    }
    return serveKitPage(req, res, { body, decoded, plan: kitPlan, consume, engine })
  }

  // A request that names a theme or a row is a themed export: api/_lib/exportThemeRoute.js owns its allowlist, gate and
  // limits. The session is already verified. A theme, row or format outside its table is refused before the plan is read, so it
  // costs no account read; the plan gate itself runs after the plan read, as below.
  if (body.theme !== undefined || body.row !== undefined) {
    const { serveThemeExport, themeRequestProblem } = await import('./exportThemeRoute.js')
    const problem = themeRequestProblem(body)
    if (problem) return res.status(400).json(problem)
    let themePlan
    try { themePlan = await planOf(decoded, readUser) } catch {
      return res.status(500).json({ error: 'Could not check your plan' })
    }
    return serveThemeExport(req, res, { body, decoded, plan: themePlan, consume, engine })
  }

  return res.status(400).json({ error: 'Unknown export format', code: 'unknown_format' })
}
