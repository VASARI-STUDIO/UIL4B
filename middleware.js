// The one address whose status depends on its contents. A real icon's styles
// page is served the app shell, as the other client-rendered routes are in
// vercel.json; anything else falls through, matches no rewrite and is a 404.
import { specimenExists } from './api/_lib/icons/specimenStatus.js'

export const config = { matcher: '/create/icons/:name/styles' }

export default async function middleware(request) {
  const url = new URL(request.url)
  if (!(await specimenExists(url.pathname))) return undefined
  return new Response(null, { headers: { 'x-middleware-rewrite': new URL('/404.html', url).toString() } })
}
