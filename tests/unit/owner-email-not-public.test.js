// NO PERSONAL EMAIL ADDRESS MAY SHIP IN THE BUNDLE.
//
// ── The defect this ends ────────────────────────────────────────────────────
//
// Measured against LIVE production on 2026-09-13, with no credentials sent:
//
//   curl https://uil4b.com/assets/constants-KnpCfm5i.js
//   -> 200, 1945 bytes, containing a personal address TWICE
//
// `src/utils/constants.js` held a personal address twice: once as
// the only entry of ADMIN_EMAILS, and once as the KEY of OWNER_HANDLES. Its
// chunk is in the `modulepreload` list of every prerendered shell, so it was
// fetched in the first request wave by every anonymous visitor, on every route,
// signed in or not — a personal address harvestable by any scraper on every
// page, and the exact account to phish in order to reach /admin, named for the
// attacker.
//
// ── Why this reads dist/ and not src/ ───────────────────────────────────────
//
// The source can be clean and the address can still ship: through a re-export,
// a fixture that became an entry, a generated file, a prerendered shell, or a
// locale bundle nobody thought of as code. The only statement worth making is
// about the BYTES a visitor receives, so everything below walks dist/ — all of
// it, HTML, JS, CSS, JSON, txt and xml alike — and never src/.
//
// ── Written as a PATTERN, not as a search for one address ───────────────────
//
// A grep for one particular address would go green the day somebody pastes
// a different address in. So the probe matches anything ADDRESS-SHAPED and then
// requires every hit to be on a short, explicit allowlist:
//
//   · two role addresses at the site's own domain, in Terms and Privacy, which
//     are legally required contact points and must keep shipping;
//   · RFC 2606 / RFC 6761 reserved domains (example.com, .test, .invalid, …),
//     which cannot route mail and exist in order to be placeholders.
//
// The allowlist names EXACT addresses for the uil4b.com pair rather than
// allowing the domain, because a personal mailbox on the site's own domain is
// exactly as harvestable as one on gmail.com.
//
// ── Every group carries a positive control ──────────────────────────────────
//
// "No address found" is what a working guard, a moved directory, a broken regex
// and an empty dist/ all look like. That failure has happened on this repo — ten
// unit tests went vacuous reading the wrong file and 17 assertions ran against
// nothing. So the controls are not counts of convenience:
//
//   · scanning an EMPTY directory must throw, and this file proves it by
//     scanning one;
//   · the pattern must FIND a planted third-party address in a fixture
//     directory, and the allowlist must refuse it;
//   · the real scan must find the allowlisted addresses, so "none of the hits
//     is forbidden" is a claim about a non-empty set;
//   · the raw substring search for the owner's address must FIND it in a
//     fixture, before it is trusted to report dist/ clean.
//
// ── And the public identity must survive ────────────────────────────────────
//
// The owner's NAME is deliberately public; the address is not. A future
// "cleanup" that deleted the crown, the handle, the tooltip or the publicId
// along with the address would be a product regression, so the last groups
// EXECUTE the shipped chunk and require the owner record to come back whole.
//
// ── AND THE ADDRESS IS NO LONGER IN THE REPOSITORY TO TEST WITH ─────────────
//
// This file used to read the owner's address out of api/_lib/plans.js — "the
// one copy that is allowed to hold it, because api/_lib is never bundled". That
// stopped being true when the repository went public: a plaintext address in
// tracked source is published whether or not a browser ever fetches it. The
// server allowlist is now the ADMIN_EMAILS environment variable, and no file in
// this repository holds the address.
//
// So the probe asks the same questions through the DIGEST, which
// src/utils/constants.js already carries as a constant and which is not
// reversible by a scraper:
//
//   · dist/ is still swept for address-shaped strings, and any hit whose digest
//     is the owner's fails. That is the same guarantee as the old raw substring
//     search, because a plaintext address in the bundle is address-shaped by
//     definition;
//   · the stronger sweep is unchanged and needs no address at all: every hit
//     must be a published role address or an RFC 2606 placeholder, so the
//     owner's gmail would fail it twice over;
//   · the shipped chunk is exercised through the PUBLIC owner id, which reaches
//     the same record by the other door.
//
// What can no longer be checked here is whether the client digest and the
// server allowlist still name the SAME person — the server's copy is in Vercel.
// Those two groups run when ADMIN_EMAILS is set in the environment and SKIP
// WITH A REASON when it is not, rather than passing on nothing.
//
// MUTATION-VERIFIED: restoring the plaintext key at the OWNER_HANDLES call site
// turns the dist/ groups red; the evidence is in the pull request.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import zlib from 'node:zlib'
import { pathToFileURL } from 'node:url'
import { adminEmails as serverAdminEmails } from '../../api/_lib/adminEmails.js'
import {
  ADMIN_EMAILS,
  ADMIN_EMAIL_DIGESTS,
  isAdminEmail,
  ownerEmailDigest,
  getOwnerHandle,
  getPublicOwner,
  OWNER_HANDLES,
  PUBLIC_OWNER_ID,
} from '../../src/utils/constants.js'
import { prerenderRoutes } from '../../scripts/route-matrix.mjs'

const REPO = process.cwd()
// DIST_DIR lets this test target a build output directory other than the
// default, so more than one build can exist without overwriting another.
const DIST = path.join(REPO, process.env.DIST_DIR || 'dist')

// These read dist/, so they only mean anything after a build; skip rather than
// fail when run standalone, the way tests/unit/canonical-host.test.js does.
// `npm run build` runs before `npm run test:unit`.
const built = fs.existsSync(path.join(DIST, 'index.html'))
const skip = !built && 'run `npm run build` first'

// ── The probe ───────────────────────────────────────────────────────────────

// Address-shaped. The final label is required to be ALPHABETIC and at least two
// characters, so that version strings — `@ffmpeg/core@0.12.6` reaches the bundle
// as `core@0.12.6` — are not reported as email addresses. Everything else about
// the shape is deliberately loose: this is a net, not a validator.
const ADDRESS_SOURCE = '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,24}'
const addressPattern = () => new RegExp(ADDRESS_SOURCE, 'g')

// Reserved by RFC 2606 / RFC 6761, plus this project's own `.test` fixtures.
// Nothing here can receive mail, which is the entire point of using them.
const UNROUTABLE = /(?:^|\.)(?:example\.(?:com|net|org)|example|invalid|test|localhost)$/i

// EXACT addresses, not a uil4b.com wildcard. These three are the role aliases
// that exist (hello@, help@, support@), so any of them MAY appear.
// `someone@uil4b.com` would still fail.
const ALLOWED = new Set([
  'hello@uil4b.com',
  'help@uil4b.com',
  'support@uil4b.com',
])

// The subset that MUST appear: Terms and Privacy publish support@ only. This
// is the presence check, so a scan that stopped reading those chunks goes red.
const MUST_SHIP = new Set([
  'support@uil4b.com',
])

// A font's own SIL Open Font License file names the foundry that published it,
// sometimes with a contact address, and the licence has to ship beside the font.
// Only a file called OFL.txt directly inside a family folder under fonts/ is
// exempt here, and only from the third-party sweep. The owner's address is
// still searched for in every file, these included.
const FONT_LICENCE = /^fonts\/[^/]+\/OFL\.txt$/

function allowed(address) {
  const lower = address.toLowerCase()
  if (ALLOWED.has(lower)) return true
  return UNROUTABLE.test(lower.slice(lower.lastIndexOf('@') + 1))
}

// ── Images: read the metadata, not the pixels ───────────────────────────────
//
// Compressed pixel data is noise to a text scan, and megabytes of it will spell
// something address-shaped by chance sooner or later. For WebP and PNG, which
// are recognised by their signature bytes rather than their file name, the
// scan reads every chunk EXCEPT the ones holding pixels: XMP, EXIF, ICC
// profiles, PNG text chunks (inflated where compressed), any chunk the parser
// does not recognise, and anything trailing the container are all still read.
// AVIF and HEIC keep their pixels in the same `mdat` box as their EXIF and XMP
// items, so those are cut out by the byte ranges the file's own item table
// gives for coded-image items, and every other byte is still read.
// A file that does not parse as its container is read whole, so a malformed
// image can only make the scan stricter. Every other format is read whole.
const WEBP_PIXELS = new Set(['VP8 ', 'VP8L', 'ALPH'])
const PNG_PIXELS = new Set(['IDAT', 'fdAT'])
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
// Brands an AVIF or HEIC file declares in its `ftyp` box, and the item types
// that are coded pixels. Grid, overlay and identity items hold a few bytes of
// layout and stay readable, as does every item type not listed here.
const HEIF_BRANDS = new Set(['avif', 'avis', 'heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'])
const HEIF_PIXEL_ITEMS = new Set(['av01', 'hvc1', 'hev1', 'avc1', 'vvc1', 'j2k1', 'jpeg'])

/** RIFF chunks under `buf`, minus pixel chunks, pushed onto `out`. Animation
 *  frames (ANMF) are descended into past their 16-byte frame header. */
function webpChunks(buf, out) {
  let at = 0
  while (at < buf.length) {
    if (at + 8 > buf.length) throw new Error('truncated WebP chunk header')
    const id = buf.toString('latin1', at, at + 4)
    const size = buf.readUInt32LE(at + 4)
    const end = at + 8 + size
    if (end > buf.length) throw new Error(`WebP chunk ${id} overruns the file`)
    const body = buf.subarray(at + 8, end)
    if (id === 'ANMF') {
      if (size < 16) throw new Error('truncated WebP frame header')
      webpChunks(body.subarray(16), out)
    } else if (!WEBP_PIXELS.has(id)) {
      out.push(body)
    }
    at = end + (size & 1)
  }
}

function webpText(bytes) {
  const riffEnd = 8 + bytes.readUInt32LE(4)
  if (riffEnd > bytes.length) throw new Error('WebP RIFF size overruns the file')
  const out = []
  webpChunks(bytes.subarray(12, riffEnd), out)
  if (riffEnd < bytes.length) out.push(bytes.subarray(riffEnd))
  return out
}

/** The deflated payload of a PNG zTXt, iTXt or iCCP chunk, or nothing. */
function pngInflated(id, body) {
  const nul = body.indexOf(0)
  if (nul < 0) return []
  let data = null
  if (id === 'zTXt' || id === 'iCCP') data = body.subarray(nul + 2)
  if (id === 'iTXt' && body[nul + 1] === 1) {
    const lang = body.indexOf(0, nul + 3)
    const keyword = lang < 0 ? -1 : body.indexOf(0, lang + 1)
    if (keyword >= 0) data = body.subarray(keyword + 1)
  }
  if (!data) return []
  try {
    return [zlib.inflateSync(data)]
  } catch {
    return []
  }
}

function pngText(bytes) {
  const out = []
  let at = PNG_SIGNATURE.length
  while (at < bytes.length) {
    if (at + 12 > bytes.length) throw new Error('truncated PNG chunk')
    const size = bytes.readUInt32BE(at)
    const id = bytes.toString('latin1', at + 4, at + 8)
    const end = at + 12 + size
    if (end > bytes.length) throw new Error(`PNG chunk ${id} overruns the file`)
    const body = bytes.subarray(at + 8, at + 8 + size)
    if (!PNG_PIXELS.has(id)) out.push(body, ...pngInflated(id, body))
    at = end
    if (id === 'IEND') break
  }
  if (at < bytes.length) out.push(bytes.subarray(at))
  return out
}

/** The boxes laid end to end between `start` and `end`, as `{ type, from, to }`
 *  where `from`..`to` is the box body. THROWS on a box that does not fit. */
function isoBoxes(buf, start, end) {
  const out = []
  let at = start
  while (at < end) {
    if (at + 8 > end) throw new Error('truncated HEIF box header')
    let size = buf.readUInt32BE(at)
    const type = buf.toString('latin1', at + 4, at + 8)
    let head = 8
    if (size === 1) {
      if (at + 16 > end) throw new Error('truncated HEIF large-size box header')
      size = Number(buf.readBigUInt64BE(at + 8))
      head = 16
    } else if (size === 0) {
      size = end - at
    }
    if (size < head || at + size > end) throw new Error(`HEIF box ${type} overruns the file`)
    out.push({ type, from: at + head, to: at + size })
    at += size
  }
  return out
}

/** A big-endian unsigned integer of 0, 4 or 8 bytes, the widths an item table allows. */
function isoUint(buf, at, width) {
  if (width === 0) return 0
  if (width === 4) return buf.readUInt32BE(at)
  if (width === 8) {
    const v = buf.readBigUInt64BE(at)
    if (v > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('HEIF offset beyond 2^53')
    return Number(v)
  }
  throw new Error(`unsupported HEIF field width ${width}`)
}

/** Item id -> four-character item type, from the `iinf` box. */
function heifItemTypes(bytes, iinf) {
  const types = new Map()
  const version = bytes[iinf.from]
  const entries = isoBoxes(bytes, iinf.from + 4 + (version === 0 ? 2 : 4), iinf.to)
  for (const infe of entries) {
    if (infe.type !== 'infe') continue
    const v = bytes[infe.from]
    if (v < 2) continue // versions 0 and 1 carry no item type; such items are read
    const idWidth = v === 2 ? 2 : 4
    const at = infe.from + 4
    const id = idWidth === 2 ? bytes.readUInt16BE(at) : bytes.readUInt32BE(at)
    types.set(id, bytes.toString('latin1', at + idWidth + 2, at + idWidth + 6))
  }
  return types
}

/** The `[from, to)` file ranges of coded-image items, or null when `bytes` is
 *  not an AVIF/HEIC file. THROWS on one whose item table does not hold together.
 *  Only items stored in this file's own `mdat` are located (construction
 *  method 0); anything else is not excluded, so it is read. */
function heifPixelRanges(bytes) {
  const top = isoBoxes(bytes, 0, bytes.length)
  const ftyp = top.find((b) => b.type === 'ftyp')
  if (!ftyp) return null
  const brands = [bytes.toString('latin1', ftyp.from, ftyp.from + 4)]
  for (let at = ftyp.from + 8; at + 4 <= ftyp.to; at += 4) brands.push(bytes.toString('latin1', at, at + 4))
  if (!brands.some((b) => HEIF_BRANDS.has(b))) return null

  const meta = top.find((b) => b.type === 'meta')
  if (!meta) throw new Error('HEIF file without a meta box')
  const inside = isoBoxes(bytes, meta.from + 4, meta.to)
  const iinf = inside.find((b) => b.type === 'iinf')
  const iloc = inside.find((b) => b.type === 'iloc')
  if (!iinf || !iloc) throw new Error('HEIF file without an item table')
  const types = heifItemTypes(bytes, iinf)

  const version = bytes[iloc.from]
  let at = iloc.from + 4
  const offsetWidth = bytes[at] >> 4
  const lengthWidth = bytes[at] & 15
  const baseWidth = bytes[at + 1] >> 4
  const indexWidth = version === 0 ? 0 : bytes[at + 1] & 15
  at += 2
  const count = version < 2 ? bytes.readUInt16BE(at) : bytes.readUInt32BE(at)
  at += version < 2 ? 2 : 4

  const ranges = []
  for (let n = 0; n < count; n++) {
    const id = version < 2 ? bytes.readUInt16BE(at) : bytes.readUInt32BE(at)
    at += version < 2 ? 2 : 4
    let method = 0
    if (version >= 1) { method = bytes.readUInt16BE(at) & 15; at += 2 }
    const dataReference = bytes.readUInt16BE(at)
    at += 2
    const base = isoUint(bytes, at, baseWidth)
    at += baseWidth
    const extents = bytes.readUInt16BE(at)
    at += 2
    for (let e = 0; e < extents; e++) {
      if (version >= 1) at += indexWidth
      const offset = isoUint(bytes, at, offsetWidth)
      at += offsetWidth
      const length = isoUint(bytes, at, lengthWidth)
      at += lengthWidth
      if (at > iloc.to) throw new Error('HEIF item table overruns its box')
      if (!HEIF_PIXEL_ITEMS.has(types.get(id)) || method !== 0 || dataReference !== 0) continue
      // A zero length means "to the end of the item", which this walk cannot
      // bound, so it refuses rather than guesses.
      if (length === 0) throw new Error('HEIF pixel extent of unknown length')
      if (base + offset + length > bytes.length) throw new Error('HEIF pixel extent overruns the file')
      ranges.push([base + offset, base + offset + length])
    }
  }
  return ranges
}

/** Everything in an AVIF/HEIC file outside its coded-image items, or null when
 *  it is not one. */
function heifText(bytes) {
  const ranges = heifPixelRanges(bytes)
  if (!ranges) return null
  ranges.sort((a, b) => a[0] - b[0])
  const out = []
  let at = 0
  for (const [from, to] of ranges) {
    if (from > at) out.push(bytes.subarray(at, from))
    at = Math.max(at, to)
  }
  if (at < bytes.length) out.push(bytes.subarray(at))
  return out
}

/** The text a file carries, and which container parser (if any) read it. */
function readableText(bytes) {
  const isWebp = bytes.length >= 12
    && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP'
  const isPng = bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
  const isIsoBmff = bytes.length >= 12 && bytes.toString('latin1', 4, 8) === 'ftyp'
  try {
    // Joined with a newline, which the address pattern cannot cross, so no hit
    // is stitched together from the end of one chunk and the start of the next.
    if (isWebp) return { text: webpText(bytes).map((b) => b.toString('utf8')).join('\n'), container: 'webp' }
    if (isPng) return { text: pngText(bytes).map((b) => b.toString('utf8')).join('\n'), container: 'png' }
    if (isIsoBmff) {
      const parts = heifText(bytes)
      if (parts) return { text: parts.map((b) => b.toString('utf8')).join('\n'), container: 'heif' }
    }
  } catch {
    // Not a well-formed container: fall through and read every byte.
  }
  return { text: bytes.toString('utf8'), container: null }
}

/** Every file under `dir`, as text, plus the address-shaped strings in them.
 *  THROWS on a directory that does not exist, and on one holding no files — a
 *  probe reading nothing is the exact failure mode this file guards against. */
function scan(dir, { label = dir } = {}) {
  const files = []
  const walk = (at) => {
    for (const entry of fs.readdirSync(at, { withFileTypes: true })) {
      const p = path.join(at, entry.name)
      if (entry.isDirectory()) { walk(p); continue }
      const bytes = fs.readFileSync(p)
      files.push({
        rel: path.relative(dir, p).split(path.sep).join('/'),
        ...readableText(bytes),
        bytes: bytes.length,
      })
    }
  }
  walk(dir)
  if (!files.length) throw new Error(`the probe read no files at all under ${label} — it is proving nothing`)

  const addresses = new Map()
  for (const file of files) {
    for (const [hit] of file.text.matchAll(addressPattern())) {
      if (!addresses.has(hit)) addresses.set(hit, [])
      if (!addresses.get(hit).includes(file.rel)) addresses.get(hit).push(file.rel)
    }
  }
  return { files, addresses, bytes: files.reduce((n, f) => n + f.bytes, 0) }
}

/** A throwaway directory holding exactly the files given. */
function fixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uil4b-address-probe-'))
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), body, 'utf8')
  return dir
}

// The owner, named by digest rather than by address. This is the constant
// src/utils/constants.js gates the /admin route on, so it is the one the
// product actually uses — pointing this file at anything else would make every
// group below vacuous. It is a SHA-256 and cannot be turned back into an
// address by anyone reading this repository.
const FOUNDER_DIGEST = ADMIN_EMAIL_DIGESTS[0]

// The server allowlist, if this machine has one configured. It lives in Vercel
// now, so it is usually absent here — and the two groups that compare the
// client's digest against it say so and skip rather than pass on nothing.
const CONFIGURED = serverAdminEmails()[0]
const NO_SERVER_LIST = !CONFIGURED
  && 'ADMIN_EMAILS is not set in this environment — the server allowlist lives in Vercel since the '
  + 'address left the source tree, so whether the client digest still names the same person cannot be '
  + 'checked here. Run with ADMIN_EMAILS set to check it.'

// ── Positive controls, first, so a broken probe fails before it reports ─────

test('the probe refuses to report on a directory it read nothing from', () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'uil4b-address-empty-'))
  assert.throws(() => scan(empty, { label: 'an empty directory' }), /read no files at all/,
    'scanning an empty directory came back clean instead of throwing — this probe could report a green dist/ '
    + 'while reading nothing, which is the exact failure this file exists to prevent')
  assert.throws(() => scan(path.join(empty, 'does-not-exist')), /ENOENT/,
    'scanning a path that does not exist came back clean')
  fs.rmSync(empty, { recursive: true, force: true })
})

test('the address pattern finds a planted address, and the allowlist refuses it', () => {
  const dir = fixture({
    'leak.js': 'const owner="ceo.person@contractor-co.co.uk";export default owner\n',
    'fine.js': 'const hint="you@example.com";const dep="@ffmpeg/core@0.12.6"\n',
  })
  const { addresses } = scan(dir)
  assert.ok(addresses.has('ceo.person@contractor-co.co.uk'),
    'the pattern did not find a plainly-shaped address — every "dist/ is clean" below would be vacuous')
  assert.equal(allowed('ceo.person@contractor-co.co.uk'), false,
    'the allowlist accepts an arbitrary third-party address')
  assert.ok(addresses.has('you@example.com'), 'the pattern missed a reserved-domain placeholder')
  assert.equal(allowed('you@example.com'), true, 'RFC 2606 placeholders are meant to be allowed')
  assert.ok(!addresses.has('core@0.12.6'), 'a package version string is being reported as an email address')
  assert.equal(allowed('someone@uil4b.com'), false,
    'the allowlist is a domain wildcard — a personal mailbox on the site\'s own domain would pass')
  assert.equal(allowed('somebody.personal@gmail.com'), false,
    'a personal mailbox at a consumer provider — the shape the leak had — is on the allowlist')
  fs.rmSync(dir, { recursive: true, force: true })
})

test('the digest search finds a planted address when it is there', () => {
  // The control for the dist/ group below, which can no longer search for the
  // owner's address as a string because the repository no longer holds it. What
  // it does instead is digest every address-shaped hit and compare. So this
  // plants an address, digests THAT, and requires the mechanism to find it —
  // the same positive control, one indirection along.
  const planted = 'planted.owner@contractor-co.co.uk'
  const dir = fixture({ 'leak.js': `const owner=${JSON.stringify(planted)}\n` })
  const { addresses } = scan(dir)
  const digests = [...addresses.keys()].map((hit) => ownerEmailDigest(hit))
  assert.ok(digests.includes(ownerEmailDigest(planted)),
    'the digest search cannot see an address in a file that plainly contains it — every "dist/ carries no owner '
    + 'address" below would be vacuous')
  assert.ok(!digests.includes(FOUNDER_DIGEST),
    'a fixture containing somebody else\'s address digested to the owner\'s — the comparison is not comparing')
  fs.rmSync(dir, { recursive: true, force: true })
})

// ── The chunk walk is only trusted once it has been made to fail ───────────
//
// The pixel-exclusion logic above cannot be verified by reading dist/: a real
// build either has a false positive today or it doesn't. So these build their
// own minimal WebP and PNG containers — real enough for scan()'s own parser,
// never decoded as images — to prove both directions: text living in a
// metadata chunk is still found, and bytes living in a pixel chunk are not
// text at all as far as the scan is concerned.

/** A throwaway directory holding exactly the raw bytes given, unlike
 *  fixture() above, which always writes utf8 text. */
function binaryFixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uil4b-address-probe-bin-'))
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), body)
  return dir
}

function webpChunk(id, body) {
  const size = Buffer.alloc(4)
  size.writeUInt32LE(body.length, 0)
  const pad = body.length % 2 ? Buffer.from([0]) : Buffer.alloc(0)
  return Buffer.concat([Buffer.from(id, 'latin1'), size, body, pad])
}

/** A minimal container the chunk walk above reads as a WebP file. It is never
 *  passed to an image decoder, so it does not need to be a displayable one. */
function buildWebp(chunks) {
  const payload = Buffer.concat([Buffer.from('WEBP', 'latin1'), ...chunks])
  const size = Buffer.alloc(4)
  size.writeUInt32LE(payload.length, 0)
  return Buffer.concat([Buffer.from('RIFF', 'latin1'), size, payload])
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  return Buffer.concat([len, Buffer.from(type, 'latin1'), data, Buffer.alloc(4)])
}

function buildPng(chunks) {
  return Buffer.concat([PNG_SIGNATURE, ...chunks])
}

test('a personal address in a WebP XMP chunk is still caught', () => {
  const email = 'someone@gmail.com'
  const xmp = Buffer.from(`<?xpacket begin?><x:xmpmeta creator="${email}"/>`, 'utf8')
  const pixels = crypto.randomBytes(64) // stands in for a real VP8L bitstream
  const webp = buildWebp([webpChunk('VP8L', pixels), webpChunk('XMP ', xmp)])
  const dir = binaryFixture({ 'planted.webp': webp })
  const { addresses } = scan(dir)
  assert.ok(addresses.has(email), 'an address planted in a WebP XMP chunk was not found by the scan')
  assert.equal(allowed(email), false, 'a gmail.com address is being treated as an allowed one')
  fs.rmSync(dir, { recursive: true, force: true })
})

test('random bytes in a WebP pixel chunk are never read as text', () => {
  // The defect this file exists to fix: compressed pixel data is address-shaped
  // by chance often enough to raise a false alarm on a real shipped animation.
  // Excluding the pixel chunk by id (rather than by trying to tell noise from
  // text) means this holds for ANY bytes in that chunk, not just ones this run
  // of random.randomBytes happened to produce.
  const pixels = crypto.randomBytes(200_000)
  const webp = buildWebp([webpChunk('VP8L', pixels)])
  const dir = binaryFixture({ 'noise.webp': webp })
  const { files } = scan(dir)
  assert.equal(files[0].text, '',
    'bytes from a WebP pixel chunk reached the text scan — the false positive this file fixes can still happen')
  fs.rmSync(dir, { recursive: true, force: true })
})

test('a personal address in a PNG tEXt chunk is still caught', () => {
  const email = 'someone@gmail.com'
  const text = Buffer.concat([Buffer.from('Author\0', 'latin1'), Buffer.from(email, 'utf8')])
  const png = buildPng([
    pngChunk('IHDR', Buffer.alloc(13)),
    pngChunk('tEXt', text),
    pngChunk('IDAT', crypto.randomBytes(64)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
  const dir = binaryFixture({ 'planted.png': png })
  const { addresses } = scan(dir)
  assert.ok(addresses.has(email), 'an address planted in a PNG tEXt chunk was not found by the scan')
  fs.rmSync(dir, { recursive: true, force: true })
})

// AVIF and HEIC share one container (ISO base media): a `meta` box holds an
// item table, and a single `mdat` box holds the bytes of every item, pixels
// and EXIF/XMP alike. So unlike WebP and PNG there is no chunk to skip by id;
// the item table says which byte ranges are pixels.

const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n, 0); return b }
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n, 0); return b }

function isoBox(type, ...parts) {
  const body = Buffer.concat(parts)
  return Buffer.concat([u32(8 + body.length), Buffer.from(type, 'latin1'), body])
}

function isoFullBox(type, version, ...parts) {
  return isoBox(type, Buffer.from([version, 0, 0, 0]), ...parts)
}

/** An AVIF/HEIC-shaped file: `items` are `{ id, type, data }`, stored in `mdat`
 *  in order and located by a version-0 `iloc` table. Never decoded as an image. */
function buildHeif(brand, items) {
  const ftyp = isoBox('ftyp', Buffer.from(brand, 'latin1'), u32(0), Buffer.from(brand, 'latin1'), Buffer.from('mif1', 'latin1'))
  const meta = (offsets) => isoFullBox('meta', 0,
    isoFullBox('iinf', 0, u16(items.length),
      ...items.map((it) => isoFullBox('infe', 2, u16(it.id), u16(0), Buffer.from(it.type, 'latin1'), Buffer.from([0])))),
    isoFullBox('iloc', 0, Buffer.from([0x44, 0x00]), u16(items.length),
      ...items.map((it, n) => Buffer.concat([u16(it.id), u16(0), u16(1), u32(offsets[n]), u32(it.data.length)]))))
  // Offsets are absolute and the table's size does not depend on them, so lay
  // the file out once with zeros to learn where `mdat` starts.
  let at = ftyp.length + meta(items.map(() => 0)).length + 8
  const offsets = items.map((it) => { const here = at; at += it.data.length; return here })
  return Buffer.concat([ftyp, meta(offsets), isoBox('mdat', ...items.map((it) => it.data))])
}

for (const [brand, pixelType] of [['avif', 'av01'], ['heic', 'hvc1']]) {
  test(`a personal address in a ${brand} file's Exif item is still caught, and its pixel item is not read`, () => {
    const email = 'someone@gmail.com'
    const decoy = 'pixels@gmail.com'
    // The decoy sits inside the pixel item: address-shaped bytes by design, so
    // the only way it stays out of the scan is the item being excluded.
    const pixels = Buffer.concat([crypto.randomBytes(64), Buffer.from(decoy, 'utf8'), crypto.randomBytes(64)])
    const exif = Buffer.from(`Exif\0\0Artist=${email}`, 'utf8')
    const file = buildHeif(brand, [
      { id: 1, type: pixelType, data: pixels },
      { id: 2, type: 'Exif', data: exif },
    ])
    const dir = binaryFixture({ [`planted.${brand}`]: file })
    const { files, addresses } = scan(dir)
    assert.equal(files[0].container, 'heif', `a well-formed ${brand} file was not read by the container parser`)
    assert.ok(addresses.has(email), `an address planted in a ${brand} Exif item was not found by the scan`)
    assert.ok(!addresses.has(decoy),
      `address-shaped bytes inside a ${brand} pixel item reached the text scan — the false positive this fixes can still happen`)
    fs.rmSync(dir, { recursive: true, force: true })
  })
}

test('an item type the HEIF walk does not know as pixels is still read', () => {
  // The same decoy as above, in an item whose type is not a coded image. It
  // must be found, which is what makes the exclusion above a property of the
  // item type and not of "anything inside mdat".
  const decoy = 'pixels@gmail.com'
  // Spaces keep the box name `mdat`, which sits right before the item, out of the address.
  const file = buildHeif('avif', [{ id: 1, type: 'xyz1', data: Buffer.from(` ${decoy} `, 'utf8') }])
  const dir = binaryFixture({ 'unknown-item.avif': file })
  const { addresses } = scan(dir)
  assert.ok(addresses.has(decoy), 'bytes in an item of unknown type were skipped — the exclusion is wider than the pixel items')
  fs.rmSync(dir, { recursive: true, force: true })
})

test('an AVIF whose item table is cut short is read whole, not trusted', () => {
  const decoy = 'pixels@gmail.com'
  const whole = buildHeif('avif', [{ id: 1, type: 'av01', data: Buffer.from(decoy, 'utf8') }])
  // Chop the file inside the `iloc` box: the walk throws, the scan falls back
  // to reading every byte, and the address-shaped bytes are found.
  const cut = whole.subarray(0, whole.indexOf('iloc', 0, 'latin1') + 6)
  const dir = binaryFixture({ 'truncated.avif': Buffer.concat([cut, Buffer.from(decoy, 'utf8')]) })
  const { files, addresses } = scan(dir)
  assert.equal(files[0].container, null, 'a malformed AVIF was treated as a parsed container')
  assert.ok(addresses.has(decoy), 'a malformed AVIF was not read whole')
  fs.rmSync(dir, { recursive: true, force: true })
})

test('the AVIF files this site ships parse as containers and shed their pixels', () => {
  // The synthetic files above prove the walk on bytes written to match it. This
  // proves it on what a real encoder wrote, so an encoder that lays its item
  // table out differently fails here instead of silently falling back to a
  // whole-file read.
  const found = []
  const walk = (at) => {
    for (const entry of fs.readdirSync(at, { withFileTypes: true })) {
      const p = path.join(at, entry.name)
      if (entry.isDirectory()) walk(p)
      else if (/\.avif$/i.test(entry.name)) found.push(p)
    }
  }
  walk(path.join(REPO, 'public'))
  assert.ok(found.length > 0, 'no .avif files under public/ — this check is reading nothing')
  for (const file of found) {
    const bytes = fs.readFileSync(file)
    const read = readableText(bytes)
    const rel = path.relative(REPO, file)
    assert.equal(read.container, 'heif', `${rel} did not parse as an AVIF container`)
    // Characters, not re-encoded bytes: the non-pixel remainder of a small photo
    // derivative is mostly an embedded colour profile, binary that UTF-8 decoding
    // turns into three-byte replacement characters, which would count it three
    // times over. One character per byte read keeps this a measure of what was
    // skipped. Pixels left in would put it near the whole file.
    assert.ok(read.text.length < bytes.length / 2,
      `${rel}: ${read.text.length} of ${bytes.length} bytes were read — the pixel data is not being excluded`)
  }
})

// ── The real build ──────────────────────────────────────────────────────────

/** Every document the build publishes, addressed by the ROUTE it serves rather
 *  than by walking whatever happens to be on disk: one shell per matrix route,
 *  plus dist/index.html and the 404 shell.
 *
 *  THE COUNT USED TO BE A LITERAL 38, with a message saying "the counts in this
 *  file are calibrated against 38 route shells". Adding ONE public route
 *  (/credits, 2026-09-23) turned a correct build into a red test in a file whose
 *  subject is whether the owner's email address is in dist/ — a failure that
 *  tells the next reader nothing about what it guards. The floor keeps the walk
 *  from passing on a build that produced almost nothing; the relationship
 *  survives the next route. */
function publishedDocuments(files) {
  const byRel = new Map(files.map((f) => [f.rel, f]))
  const routes = prerenderRoutes()
  assert.ok(routes.length >= 30,
    `the route matrix lists only ${routes.length} routes — this walk would be nearly vacuous`)
  const wanted = [
    ['/', 'index.html'],
    ...routes.map((route) => [route, [...route.split('/').filter(Boolean), 'index.html'].join('/')]),
    ['/404', '404.html'],
  ]
  return wanted.map(([route, rel]) => {
    const file = byRel.get(rel)
    assert.ok(file, `dist/${rel} was not scanned — the walk is missing the prerendered shells`)
    return { route, ...file }
  })
}

test('the probe is holding the real build', { skip }, () => {
  const { files, bytes, addresses } = scan(DIST)
  assert.ok(files.length >= 150, `dist/ holds only ${files.length} files — this is not a full build`)
  assert.ok(bytes >= 2_000_000, `dist/ is only ${bytes} bytes — this is not a full build`)

  const docs = publishedDocuments(files)
  // One shell per matrix route, + index + 404 — derived for the reason recorded
  // on publishedDocuments above.
  assert.equal(docs.length, prerenderRoutes().length + 2,
    'the published document set is not one shell per matrix route + index + 404')
  for (const doc of docs) {
    assert.ok(doc.bytes > 2000, `${doc.route} is a stub, not a built shell (${doc.bytes} bytes)`)
  }

  // And the chunk this whole item is about is the one that ships in the first
  // request wave. If it stops being preloaded the leak changes shape, and the
  // numbers in the header stop describing reality.
  const preloaded = docs.filter((d) =>
    /<link rel="modulepreload"[^>]*href="\/assets\/constants-[A-Za-z0-9_-]+\.js"/.test(d.text))
  assert.equal(preloaded.length, docs.length,
    `the constants chunk is modulepreloaded by only ${preloaded.length} of ${docs.length} published documents`)

  // The scan produced addresses. "None of them is forbidden" below is a claim
  // about this set, and an empty set would make it vacuous.
  assert.ok(addresses.size >= 3,
    `the scan found only ${addresses.size} address-shaped strings in a ${bytes}-byte build — is it reading text at all?`)
})

test('no personal or third-party email address ships in dist/', { skip }, () => {
  const { addresses } = scan(DIST)
  const offenders = [...addresses]
    .map(([address, where]) => [address, where.filter((rel) => !FONT_LICENCE.test(rel))])
    .filter(([address, where]) => where.length > 0 && !allowed(address))
    .map(([address, where]) =>
      `${address}  <- dist/${where.slice(0, 3).join(', dist/')}${where.length > 3 ? ` (+${where.length - 3} more)` : ''}`)
  assert.deepEqual(offenders, [],
    'an email address that is neither a published role address nor an RFC 2606 placeholder is being served to '
    + 'every visitor of this site:\n  ' + offenders.join('\n  '))

  // The required ones ARE there, so the filter above ran over real hits.
  for (const expected of MUST_SHIP) {
    assert.ok(addresses.has(expected),
      `${expected} is no longer in the build — the scan is not reading the Terms and Privacy chunks`)
  }
})

test('the owner\'s own address appears nowhere in dist/, in any file', { skip }, () => {
  // Named by digest, because the repository no longer holds the address — and
  // this is no weaker than the substring search it replaces: a plaintext
  // address in the bundle is address-shaped by definition, so the scan above
  // sees it, and the digest tells us whose it is.
  const { addresses } = scan(DIST)
  const carrying = [...addresses]
    .filter(([address]) => ownerEmailDigest(address) === FOUNDER_DIGEST)
    .map(([address, where]) => `${address}  <- dist/${where.join(', dist/')}`)
  assert.deepEqual(carrying, [],
    'the owner\'s personal address is published to every visitor by:\n  ' + carrying.join('\n  '))
})

// ── The replacement is what actually shipped ────────────────────────────────
//
// Reading src/utils/constants.js would prove the source and nothing about the
// bundle. These EXECUTE the built chunk. It is minified, so its exports are
// single letters and none can be addressed by name — each is called and kept
// for what it returns, the way canonical-host.test.js exercises the built
// export chunk.

/** The shipped constants chunk, imported. */
async function builtConstants() {
  const dir = path.join(DIST, 'assets')
  const names = fs.readdirSync(dir).filter((f) => /^constants-[A-Za-z0-9_-]+\.js$/.test(f))
  assert.equal(names.length, 1,
    `expected exactly one built constants chunk, found ${names.length} — this test is reading the wrong file`)
  return import(pathToFileURL(path.join(dir, names[0])).href)
}

/** Everything the chunk's exported single-argument functions return for `input`. */
function answersFor(mod, input) {
  const out = []
  for (const value of Object.values(mod)) {
    if (typeof value !== 'function') continue
    try {
      out.push(value(input))
    } catch {
      // Not one of the lookups — the chunk exports other helpers too.
    }
  }
  return out
}

// The owner's deliberate public identity, spelled with escapes so that a file
// whose encoding was mangled fails here rather than comparing mojibake to
// mojibake.
const OWNER_RECORD = {
  name: 'Dylan Coleman',
  crown: '\u{1F451}',
  publicHandle: 'Dylan Coleman \u{1F451}',
  title: 'UI L4B founder',
  publicId: 'uil4b-founder',
}

test('the SHIPPED chunk still carries the guard it recognises the founder by', { skip }, async () => {
  // It cannot be asked about the ADDRESS any more — that is the point of the
  // change — so it is asked about the constant the address resolves to. If the
  // digest stops shipping, the /admin route guard, the nav item, the command
  // palette and the Pro entitlement all go dark for him, which is the failure
  // this group has always been about.
  const dir = path.join(DIST, 'assets')
  const chunk = fs.readdirSync(dir).find((f) => /^constants-[A-Za-z0-9_-]+\.js$/.test(f))
  const text = fs.readFileSync(path.join(dir, chunk), 'utf8')
  assert.ok(text.includes(FOUNDER_DIGEST),
    'the founder digest is not in the shipped constants chunk — every surface gated on isAdminEmail() is dark for him')

  const mod = await builtConstants()
  assert.ok(Object.values(mod).some((v) => typeof v === 'function'),
    'the built chunk exports nothing callable — this test is exercising nothing')
  // And the check is a real one, not a function that says true to anybody.
  assert.ok(!answersFor(mod, 'mallory@not-the-founder.example').includes(true),
    'the shipped admin check answers true for an arbitrary address')
  assert.ok(!answersFor(mod, '').includes(true), 'the shipped admin check answers true for an empty string')
})

test('the SHIPPED chunk still resolves the crown and the public handle', { skip }, async () => {
  const mod = await builtConstants()
  // A public submission carries an ownerId, not an address, and Community and
  // PaletteBuilder render through it — so this door into the record needs no
  // address and is the one the test can still open.
  const byId = answersFor(mod, PUBLIC_OWNER_ID).find((v) => v && typeof v === 'object' && 'crown' in v)
  assert.ok(byId, 'the shipped chunk no longer resolves the public owner id — community posts lose the crown')
  assert.deepEqual({ ...byId }, OWNER_RECORD,
    'the shipped owner record is not the public identity it is supposed to be')
})

// ── The source-level contract ───────────────────────────────────────────────

test('the public identity is intact in source, field by field', () => {
  // Reached by the public id and by the digest key — the two doors that do not
  // need the address. getOwnerHandle() is the third, and it is exercised in the
  // drift group below whenever a server allowlist is configured.
  assert.deepEqual({ ...getPublicOwner(PUBLIC_OWNER_ID) }, OWNER_RECORD,
    'a field of the owner\'s deliberate public identity was changed or removed — the name, crown, handle, tooltip '
    + 'and public id are product, not incidental')
  assert.deepEqual({ ...OWNER_HANDLES[FOUNDER_DIGEST] }, OWNER_RECORD)
  assert.equal(PUBLIC_OWNER_ID, 'uil4b-founder')
})

test('OWNER_HANDLES is keyed by a digest, not by an address', () => {
  const keys = Object.keys(OWNER_HANDLES)
  assert.equal(keys.length, 1, 'the owner map gained or lost an entry')
  const key = keys[0]
  assert.match(key, /^[0-9a-f]{64}$/,
    `OWNER_HANDLES is keyed by ${key} — a key that is not a digest is a key that ships in the bundle`)
  assert.equal(addressPattern().test(key), false, 'OWNER_HANDLES is keyed by something address-shaped')
  assert.equal(key, FOUNDER_DIGEST,
    'the crown is keyed by one digest and the /admin guard by another, so the owner gets exactly one of the two')
  assert.match(FOUNDER_DIGEST, /^[0-9a-f]{64}$/)
})

test('the client check agrees with the server allowlist it mirrors', { skip: NO_SERVER_LIST }, () => {
  // THE DRIFT CHECK, and it can only run where both halves exist. The client
  // decides what to RENDER from a digest compiled into the bundle; the server
  // decides what is GRANTED from ADMIN_EMAILS in the deployment environment.
  // Nothing holds them together any more except this assertion, and this
  // assertion is only possible where the variable is set — on the owner's
  // machine, or in a CI job given it. Where it is not, the skip above says so.
  //
  // A disagreement is not fatal, and is worth knowing: the server would grant
  // an administrator that every client surface hides the door from.
  for (const address of serverAdminEmails()) {
    assert.equal(isAdminEmail(address), true,
      `ADMIN_EMAILS grants ${address} admin server-side and src/utils/constants.js does not recognise them — `
      + '/admin, the nav item and the command palette are hidden from an account the server calls an administrator')
    assert.equal(isAdminEmail(address.toUpperCase()), true, 'the client check stopped being case-insensitive')
    assert.ok(getOwnerHandle(address), 'the configured administrator resolves to no owner record')
  }
})

test('the client check says no to everybody else', () => {
  for (const address of ['mallory@not-the-founder.example', 'somebody@gmail.com', '', null, undefined, 0, {}]) {
    assert.equal(isAdminEmail(address), false, `isAdminEmail said yes to ${JSON.stringify(address)}`)
  }
  // A near-miss of whoever IS the owner, built from the digest rather than
  // from an address: no string the test can construct may be accepted.
  assert.equal(ADMIN_EMAIL_DIGESTS.includes(ownerEmailDigest('mallory@not-the-founder.example')), false)
})

test('the founder-gated call site still gets a working admin check', () => {
  // src/contexts/SubscriptionContext.jsx is one of the four approval-gated files
  // (tests/unit/firebase-deferral.test.js), so it still writes
  // `ADMIN_EMAILS.includes(user.email.toLowerCase())` and could not be rewritten
  // on this branch. If that stops answering true the owner silently loses their
  // Pro entitlement — a downgraded owner on a green build — and if it starts
  // holding addresses again the leak is back.
  // The positive half needs an address the shim should say yes to, and the
  // only one this repository can name is a configured server allowlist entry —
  // absent, it is skipped inside rather than asserted on nothing.
  if (CONFIGURED) {
    assert.equal(ADMIN_EMAILS.includes(CONFIGURED.toLowerCase()), true,
      'the gated call site no longer recognises the configured administrator: he loses Pro on every surface '
      + 'useSubscription gates')
  }
  assert.equal(ADMIN_EMAILS.includes('mallory@not-the-founder.example'), false,
    'the gated call site says yes to anybody')
  // It delegates rather than holding its own answer — asserted without an
  // address by requiring the two to agree wherever they can be asked.
  for (const address of ['mallory@not-the-founder.example', 'somebody@gmail.com', '']) {
    assert.equal(ADMIN_EMAILS.includes(address), isAdminEmail(address),
      `the shim and isAdminEmail disagree about ${JSON.stringify(address)} — the shim is a second implementation`)
  }

  // It is a membership test, not a list. Nothing address-shaped can be read out
  // of it, by JSON, by iteration, or out of the source of its own method.
  const readable = JSON.stringify(ADMIN_EMAILS) + Object.keys(ADMIN_EMAILS).join(' ') + String(ADMIN_EMAILS.includes)
  assert.equal(addressPattern().test(readable), false,
    `ADMIN_EMAILS is holding an address again: ${readable}`)
  assert.equal(ADMIN_EMAILS[0], undefined, 'ADMIN_EMAILS is indexable, so it is a list of something')

  // And a cleanup note rather than a trap: when the gate lifts and that call
  // site becomes isAdminEmail(), this shim should go with it.
  const gated = fs.readFileSync(path.join(REPO, 'src', 'contexts', 'SubscriptionContext.jsx'), 'utf8')
  assert.match(gated, /ADMIN_EMAILS\.includes\(user\.email\.toLowerCase\(\)\)/,
    'the founder-gated call site changed shape — if it calls isAdminEmail() now, delete the ADMIN_EMAILS shim in '
    + 'src/utils/constants.js rather than leaving a footgun behind')
})

test('the hand-written SHA-256 is a real SHA-256', () => {
  // The digest constant is only worth anything if the function that produced it
  // is the algorithm it claims to be. Checked against node:crypto across the
  // padding boundaries a hand-rolled implementation gets wrong. The scope prefix
  // is 21 bytes, so the interesting input lengths are 34, 35 and 43: they put
  // the message at 55, 56 and 64 bytes, either side of the point where the
  // 64-bit length word no longer fits in the final block. Multibyte input is in
  // there too, which a naive charCodeAt loop would encode differently.
  const scoped = (s) => 'uil4b/owner-email/v1:' + String(s).toLowerCase()
  const cases = [
    '', 'a', 'abc', 'somebody.personal@gmail.com',
    'x'.repeat(34), 'y'.repeat(35), 'z'.repeat(43), 'q'.repeat(44),
    'w'.repeat(1000), 'naïve\u{1F451}',
  ]
  for (const value of cases) {
    assert.equal(ownerEmailDigest(value), crypto.createHash('sha256').update(scoped(value), 'utf8').digest('hex'),
      `ownerEmailDigest disagrees with node:crypto for a ${value.length}-character input`)
  }
  // Positive control: identical wrong answers on both sides would still pass
  // the loop above if the digest collapsed to a constant.
  assert.notEqual(ownerEmailDigest('a'), ownerEmailDigest('b'))
  assert.match(ownerEmailDigest('somebody@example.com'), /^[0-9a-f]{64}$/)
  // And the constant the whole file hangs on is that function's output shape.
  assert.match(FOUNDER_DIGEST, /^[0-9a-f]{64}$/)
})
