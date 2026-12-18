// Answers the document route (/api/ai?export=document) for a kit page from the real route handler, in node.
// The preview server has no /api, so a spec that opens the kit page sheet routes the call here. The handler
// is the one the deploy runs (serveKitPage: gate, one page, credit); only the plan and the rate limiter are
// stood in: `plan` is what the signed-in account would have (null signed out) and the limiter always allows.
import { serveKitPage } from '../../api/_lib/exportKitPage.js'
import { loadEngine } from '../../api/_lib/exportThemeRoute.js'

let engine
export async function routeKitPage(page, { plan = null } = {}) {
  engine ||= await loadEngine()
  const seen = []
  await page.route(/\/api\/ai\?export=document/, async (route) => {
    const request = route.request()
    const reply = { status: 200, headers: {}, body: null }
    const res = {
      setHeader: (k, v) => { reply.headers[k] = v },
      status(n) { reply.status = n; return this },
      json(b) { reply.body = b; return this },
    }
    let body = {}
    try { body = JSON.parse(request.postData() || '{}') } catch { body = {} }
    seen.push({ theme: body.theme, pageId: body.pageId, preview: body.preview === true })
    await serveKitPage({ headers: { 'x-vercel-forwarded-for': '203.0.113.9' } }, res, {
      body, decoded: plan ? { uid: 'sim-user' } : null, plan,
      consume: async () => ({ allowed: true, retryAfter: 1 }), engine,
    })
    await route.fulfill({ status: reply.status, headers: reply.headers, contentType: 'application/json', body: JSON.stringify(reply.body) })
  })
  return seen
}

/** Width and height of a PNG from its header (bytes 16 to 24), or null if it is not a PNG. */
export function pngSize(buffer) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (buffer.length < 24 || sig.some((b, i) => buffer[i] !== b)) return null
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}
