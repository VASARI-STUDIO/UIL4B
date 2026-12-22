// The address allowed into a canonical link and og:url: an absolute http or
// https URL with a host. The text is kept as typed (trimmed), so an encoded path
// is not re-encoded. Callers still escape it for the HTML they write it into.
const HELP = 'Enter a full web address with no spaces, starting with https:// or http://, such as https://example.com/page.'

export function canonicalUrl(raw) {
  const url = String(raw ?? '').trim()
  if (!url) return { url: '', error: '' }
  const bad = { url: '', error: HELP }
  // The URL parser repairs spaces, backslashes and missing slashes, so the
  // shape is checked on the text before it is parsed.
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f\u007f\\]/.test(url) || !/^https?:\/\/[^/?#]/i.test(url)) return bad
  try {
    return new URL(url).hostname ? { url, error: '' } : bad
  } catch {
    return bad
  }
}
