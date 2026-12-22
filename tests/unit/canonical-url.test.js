// Only an absolute http or https address with a host may reach the canonical
// link and og:url on /seo.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canonicalUrl } from '../../src/utils/canonicalUrl.js'

test('an empty field is neither a URL nor an error', () => {
  assert.deepEqual(canonicalUrl('   '), { url: '', error: '' })
})

test('valid addresses are kept as typed, trimmed', () => {
  for (const ok of [
    'https://example.com',
    'http://example.com/a/b?c=1&d=2#e',
    '  https://example.com/page  ',
    'HTTPS://Example.com/Page',
    'https://example.com/caf%C3%A9%20menu?q=a%26b',
    'https://example.com/café',
    'http://localhost:3000/x',
    'http://[::1]:8080/',
  ]) {
    assert.deepEqual(canonicalUrl(ok), { url: ok.trim(), error: '' }, ok)
  }
})

test('everything else is refused with an explanation', () => {
  for (const bad of [
    'not a url with spaces',
    'example.com/page',
    '/relative/path',
    '//example.com',
    'https://',
    'https:///path',
    'https://?q=1',
    'https:example.com',
    'https://exa mple.com',
    'https://example.com/a page',
    'https://example.com/\u0007',
    'https:\\\\example.com',
    'javascript:alert(1)',
    'data:text/html,hi',
    'ftp://example.com',
    'mailto:someone@example.com',
    'https://:80/x',
  ]) {
    const out = canonicalUrl(bad)
    assert.equal(out.url, '', bad)
    assert.ok(out.error.length > 0, bad)
  }
})
