// The browser half of the Pro icon PNG and emoji art exports: ask the server
// (POST /api/ai?export=glyph, api/_lib/library/glyphExport.js) and save what it
// answers with. A PNG is drawn on the server, so the browser has no PNG path of its
// own: without the server's answer there is no file. The Pro decision is the
// server's; the client's plan is a hint for which button to show, so a forged
// `isPro` here buys a 403.
//
// Never throws. requestGlyphExport resolves one of:
//   { status: 'ok', svg?, png?, px?, file? }
//                                      the server's file: `svg` is markup, `png` is base64 bytes
//                                      (turn it into a Blob with glyphPngBlob)
//   { status: 'signed-out' }           no account, or the session refused twice in a row
//   { status: 'pro-required' }         signed in, not Pro (403)
//   { status: 'missing' }              the set draws no such emoji (404)
//   { status: 'error' }                anything else (network, 5xx, a bad body)
//
// `loadAuth` and `fetchImpl` are injected so a test runs this without Firebase or a network.

export const GLYPH_EXPORT_URL = '/api/ai?export=glyph'

// Every PNG starts with these 8 bytes; in base64 they are this prefix.
const PNG_BASE64_PREFIX = 'iVBORw0KGgo'

/** The PNG bytes of an ok answer as a Blob, or null when it carries none. */
export function glyphPngBlob(made) {
  if (typeof made?.png !== 'string' || !made.png.startsWith(PNG_BASE64_PREFIX)) return null
  try {
    const bin = atob(made.png)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new Blob([bytes], { type: 'image/png' })
  } catch {
    return null
  }
}

export async function requestGlyphExport(body, { loadAuth, fetchImpl } = {}) {
  try {
    const sdk = await (loadAuth || (async () => (await import('./firebaseAccess')).loadAuthSdk()))()
    const user = sdk?.auth?.currentUser
    const token = user ? await user.getIdToken() : null
    if (!token) return { status: 'signed-out' }

    const doFetch = fetchImpl || globalThis.fetch
    const payload = JSON.stringify(body)
    const ask = (idToken) => doFetch(GLYPH_EXPORT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: payload,
    })
    let response = await ask(token)
    if (response.status === 401) {
      // A cached token can be just past its expiry on a good account: refresh once.
      const fresh = await user.getIdToken(true)
      if (!fresh) return { status: 'signed-out' }
      response = await ask(fresh)
      if (response.status === 401) return { status: 'signed-out' }
    }
    if (response.status === 403) return { status: 'pro-required' }
    if (response.status === 404) return { status: 'missing' }
    if (!response.ok) return { status: 'error' }
    const out = await response.json().catch(() => null)
    const wantsPng = body.kind === 'icon-png' || body.format === 'png'
    const carried = wantsPng
      ? typeof out?.png === 'string' && out.png.startsWith(PNG_BASE64_PREFIX)
      : typeof out?.svg === 'string' && out.svg
    if (out?.ok === true && out.kind === body.kind && carried) {
      return {
        status: 'ok',
        ...(wantsPng ? { png: out.png } : { svg: out.svg }),
        ...(Number.isInteger(out.px) ? { px: out.px } : {}),
        ...(typeof out.file === 'string' ? { file: out.file } : {}),
      }
    }
    return { status: 'error' }
  } catch {
    return { status: 'error' }
  }
}
