// Fetches the Pro library data into api/_lib/pro/ so the build bundles it into
// the API function. The files are NEVER committed.
//
// WHY A BUILD STEP AND NOT A FILE IN THE REPO
// This repository is public. The Pro libraries (palette and brand colours,
// gradient stops, prompt text and their previews) are what a Pro plan pays
// for, so they live in a private repository, VASARI-STUDIO/UIL4B-pro-data, and
// arrive here at build time. api/_lib/pro/ is gitignored and eslint-ignored.
//
// WHAT IT FETCHES
// Exactly the commit named in pro-data.lock (one 40-hex SHA). Bumping the data
// is a one-line change to that file, which vercel.json's ignoreCommand watches,
// so a bump deploys. The tarball comes from the GitHub REST API with the token
// in an Authorization header, never in a URL, and the token is never printed.
// Every file is checked against the sha256 in the tarball's manifest.json, and
// manifest.json must carry the UIL4B-PRO-DATA marker.
//
// THE PREVIEWS
// The locked prompts' previews (poster, animation and live page) are in the
// same tarball. emitPreviewModules turns them into api/_lib/pro/assets/*.js,
// one module per kind mapping each prompt id to its bytes (base64) or page
// text, so api/_lib/library/proAssets.js can import them by literal path and
// the file tracer bundles them; vercel.json's includeFiles has no room left.
//
// THE SCENES
// A Pro tool preview scene is one self-contained page, previews/scenes/<tool>-<name>.html,
// emitted the same way. One over SCENE_MAX_BYTES is left out with a warning: it would be
// slow on a phone, and Vercel refuses a function response over 4.5 MB.
// What a visitor without Pro may see of a scene (its row in the list, its small stills and its
// one-piece page) comes from previews/scenes/shown/. emitShownScenes copies the files to
// public/scene-stills/ (gitignored) and writes the rows to api/_lib/pro/scenes-shown.json, which
// vite.config.js reads. So a build without the Pro data lists no scene, and never offers one
// that the server could not send.
//
// WHERE IT RUNS: `npm run build` (the `prebuild` hook, so Vercel and CI get it)
// and `npm run test:users`.
//
// WITHOUT A TOKEN
// Local and CI builds have no token; the script says so and exits 0, and the
// API serves the in-tree data (until it moves out) or, outside production, the
// generated fixtures (api/_lib/library/fixtures.js). On Vercel, once
// REQUIRED_ON_VERCEL is true, a missing token or a failed fetch fails the build,
// so production can never ship without the libraries.
//
// Environment:
//   PRO_DATA_TOKEN  fine-grained, read-only token for the private repository
//   PRO_DATA_DIR    copy from a local checkout instead of fetching (tests, dev)
//   PRO_DATA_REPO   owner/name override (default VASARI-STUDIO/UIL4B-pro-data)
// Flags:
//   --force         fetch again even if api/_lib/pro/ already matches the lock
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = path.join(ROOT, 'api', '_lib', 'pro')
const LOCK_FILE = path.join(ROOT, 'pro-data.lock')
const STAMP = path.join(OUT_DIR, '.lock')
const STILLS_DIR = path.join(ROOT, 'public', 'scene-stills')
const REPO = process.env.PRO_DATA_REPO || 'VASARI-STUDIO/UIL4B-pro-data'
const MARKER = 'UIL4B-PRO-DATA'
const ATTEMPTS = 3
const TIMEOUT_MS = 60_000
// While it is false, a Vercel build takes only the preview scenes (onlyScenes).
// Flipped to true by the switch-over change, once PRO_DATA_TOKEN is set in
// Vercel and the in-tree copies are gone.
const REQUIRED_ON_VERCEL = false

const log = (msg) => console.log(`[pro-data] ${msg}`)

export function readLock(file = LOCK_FILE) {
  const sha = fs.readFileSync(file, 'utf8').split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('#'))
  if (!/^[0-9a-f]{40}$/.test(sha || '')) throw new Error('pro-data.lock must hold one 40-character commit SHA')
  return sha
}

const cString = (buf) => {
  const end = buf.indexOf(0)
  return buf.toString('utf8', 0, end === -1 ? buf.length : end)
}

/** Minimal ustar reader: regular files only, pax and GNU long names honoured. */
export function untar(buf) {
  const files = new Map()
  let offset = 0
  let longName = null
  let paxPath = null
  while (offset + 512 <= buf.length) {
    const header = buf.subarray(offset, offset + 512)
    if (header.every((b) => b === 0)) break
    const field = (start, len) => cString(header.subarray(start, start + len))
    const size = parseInt(field(124, 12).trim() || '0', 8)
    const type = header[156] === 0 ? '0' : String.fromCharCode(header[156])
    const prefix = field(345, 155)
    let name = prefix ? `${prefix}/${field(0, 100)}` : field(0, 100)
    const body = buf.subarray(offset + 512, offset + 512 + size)
    offset += 512 + Math.ceil(size / 512) * 512
    if (type === 'x') {
      const m = body.toString('utf8').match(/\d+ path=([^\n]*)\n/)
      paxPath = m ? m[1] : null
      continue
    }
    if (type === 'g') continue
    if (type === 'L') { longName = cString(body); continue }
    if (paxPath) { name = paxPath; paxPath = null }
    if (longName) { name = longName; longName = null }
    if (type !== '0') continue
    // GitHub tarballs wrap everything in one <owner>-<repo>-<sha>/ directory.
    const rel = name.split('/').slice(1).join('/')
    if (rel) files.set(rel, Buffer.from(body))
  }
  return files
}

/** Checks the marker and every listed file's hash; returns the manifest. */
export function verify(files) {
  const raw = files.get('manifest.json')
  if (!raw) throw new Error('manifest.json is missing from the Pro data')
  const manifest = JSON.parse(raw.toString('utf8'))
  if (manifest.marker !== MARKER) throw new Error('manifest.json does not carry the UIL4B-PRO-DATA marker')
  if (!Array.isArray(manifest.files) || manifest.files.length === 0) throw new Error('manifest.json lists no files')
  for (const { path: rel, sha256 } of manifest.files) {
    if (typeof rel !== 'string' || rel.startsWith('/') || rel.includes('\\') || rel.split('/').includes('..')) {
      throw new Error(`manifest.json lists an unsafe path: ${rel}`)
    }
    const body = files.get(rel)
    if (!body) throw new Error(`${rel} is in manifest.json but not in the Pro data`)
    const got = crypto.createHash('sha256').update(body).digest('hex')
    if (got !== sha256) throw new Error(`${rel} does not match its sha256 in manifest.json`)
  }
  return manifest
}

export function readDir(dir) {
  const files = new Map()
  const walk = (abs, rel) => {
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue
      const a = path.join(abs, entry.name)
      const r = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) walk(a, r)
      else if (entry.isFile()) files.set(r, fs.readFileSync(a))
    }
  }
  walk(dir, '')
  return files
}

async function download(sha, token) {
  const url = `https://api.github.com/repos/${REPO}/tarball/${sha}`
  let lastError
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: 'follow',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'uil4b-build',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      })
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} ${res.statusText}`)
        // A bad token or a missing repository will not fix itself on a retry.
        if (res.status === 401 || res.status === 403 || res.status === 404) err.final = true
        throw err
      }
      return zlib.gunzipSync(Buffer.from(await res.arrayBuffer()))
    } catch (err) {
      lastError = err
      log(`download attempt ${attempt}/${ATTEMPTS} failed: ${err.message}`)
      if (err.final) break
      if (attempt < ATTEMPTS) await new Promise((r) => setTimeout(r, 1500 * attempt))
    }
  }
  throw new Error(`could not fetch ${REPO} at the locked commit: ${lastError?.message}`)
}

// Which manifest files become which preview module. A page is a direct child
// of previews/prompts/; posters and animations sit one folder down.
export const PREVIEW_MODULES = {
  poster: { dir: 'previews/prompts/poster/', ext: '.webp', encoding: 'base64' },
  anim: { dir: 'previews/prompts/anim/', ext: '.webp', encoding: 'base64' },
  page: { dir: 'previews/prompts/', ext: '.html', encoding: 'utf8' },
  scene: { dir: 'previews/scenes/', ext: '.html', encoding: 'utf8', id: /^[a-z]{3,12}(-[a-z0-9]{1,20}){1,4}$/, max: 1_500_000 },
}
export const SCENE_MAX_BYTES = PREVIEW_MODULES.scene.max
const PREVIEW_ID = /^c-\d{1,4}$/

/** The preview modules' sources, { poster: '<js>', anim, page }, from the verified files. */
export function previewModules(files, manifest) {
  const out = {}
  for (const [kind, { dir, ext, encoding, id: idRule = PREVIEW_ID, max = Infinity }] of Object.entries(PREVIEW_MODULES)) {
    const entries = {}
    for (const { path: rel } of manifest.files) {
      if (!rel.startsWith(dir) || !rel.endsWith(ext)) continue
      const id = rel.slice(dir.length, -ext.length)
      if (!idRule.test(id)) continue
      const size = files.get(rel).length
      if (size > max) {
        log(`WARNING: one ${kind} is ${size} bytes, over the ${max} limit, and was left out`)
        continue
      }
      entries[id] = files.get(rel).toString(encoding)
    }
    const sorted = Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })))
    out[kind] = `// Generated by scripts/fetch-pro-data.mjs from the Pro data. Never committed.
// id -> ${encoding === 'base64' ? 'base64 bytes' : 'page text'}
export default ${JSON.stringify(sorted, null, 1)}
`
  }
  return out
}

function writeAtomic(dest, body) {
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(`${dest}.part`, body)
  fs.renameSync(`${dest}.part`, dest)
}

export function emitPreviewModules(files, manifest, outDir = OUT_DIR) {
  for (const [kind, source] of Object.entries(previewModules(files, manifest))) {
    writeAtomic(path.join(outDir, 'assets', `${kind}.js`), source)
  }
}

/**
 * The same data with only the preview scenes in it. Until the switch-over the app has its own copy
 * of everything else, so a production build takes the scenes and leaves the libraries as they are.
 */
export function onlyScenes(files, manifest) {
  const kept = { ...manifest, files: manifest.files.filter((f) => f.path.startsWith(PREVIEW_MODULES.scene.dir)) }
  const out = new Map(kept.files.map((f) => [f.path, files.get(f.path)]))
  out.set('manifest.json', Buffer.from(JSON.stringify(kept)))
  return [out, kept]
}

const SHOWN_DIR = 'previews/scenes/shown/'
const SHOWN_FILE = /^[a-z0-9-]+\.(webp|html)$/
const SHOWN_KEYS = new Set(['id', 'name', 'line2', 'line', 'still', 'stillPhone', 'width', 'height', 'oneTheme', 'piece', 'title', 'mockups', 'art'])
const STILL_MAX_BYTES = 4_000
const PIECE_MAX_BYTES = 500_000
// What a whole scene listens for. A piece has its own message, so a scene saved as a piece is caught.
const SCENE_MESSAGE = 'uil4b-scene'

/**
 * The rows a visitor may see and the public files they name, from the verified files.
 * Throws on a row that is not safe or not whole, so a mistake in the data never ships half a scene.
 */
export function shownScenes(files, manifest) {
  const listed = new Set(manifest.files.map((f) => f.path))
  const listPath = `${SHOWN_DIR}list.json`
  if (!listed.has(listPath)) return { rows: {}, assets: new Map() }
  // `stop`: the data itself is wrong and the lock pins it, so no build may carry on without it.
  const bad = (why) => { throw Object.assign(new Error(`a shown scene ${why}`), { stop: true }) }
  let scenes
  try { scenes = JSON.parse(files.get(listPath).toString('utf8')).scenes } catch { bad('list cannot be read') }
  if (!scenes || typeof scenes !== 'object') bad('list has no scenes')
  const assets = new Map()
  for (const row of Object.values(scenes).flat()) {
    if (!PREVIEW_MODULES.scene.id.test(row?.id)) bad('has a bad id')
    const extra = Object.keys(row).filter((k) => !SHOWN_KEYS.has(k))
    if (extra.length) bad(`has fields it must not have: ${extra.join(', ')}`)
    const page = `${PREVIEW_MODULES.scene.dir}${row.id}.html`
    if (!listed.has(page) || files.get(page).length > SCENE_MAX_BYTES) bad('has no page the server can send')
    if (!row.still) bad('has no still')
    for (const url of [row.still, row.stillPhone, row.piece].filter(Boolean)) {
      const name = String(url).startsWith('/scene-stills/') ? url.slice('/scene-stills/'.length) : ''
      if (!SHOWN_FILE.test(name) || name.endsWith('.html') !== (url === row.piece)) bad('names a file outside /scene-stills/')
      if (!listed.has(SHOWN_DIR + name)) bad('names a file that is not there')
      let body = files.get(SHOWN_DIR + name)
      if (url !== row.piece && body.length > STILL_MAX_BYTES) bad('has a still too big to be the small one')
      // The marker says "private data"; this file is the part that is meant to be seen.
      if (url === row.piece) body = Buffer.from(body.toString('utf8').replace(`<!-- ${MARKER} -->\n`, ''))
      if (url === row.piece && (body.length > PIECE_MAX_BYTES || body.includes(SCENE_MESSAGE))) bad('has a piece that is more than one piece')
      if (body.includes(MARKER)) bad('piece still carries the private marker')
      assets.set(name, body)
    }
  }
  return { rows: scenes, assets }
}

export function emitShownScenes(files, manifest, { outDir = OUT_DIR, publicDir = STILLS_DIR } = {}) {
  const { rows, assets } = shownScenes(files, manifest)
  fs.rmSync(publicDir, { recursive: true, force: true })
  for (const [name, body] of assets) writeAtomic(path.join(publicDir, name), body)
  writeAtomic(path.join(outDir, 'scenes-shown.json'), JSON.stringify(rows))
}

function write(files, manifest, sha) {
  fs.rmSync(OUT_DIR, { recursive: true, force: true })
  for (const { path: rel } of manifest.files) {
    // Written under a temporary name and renamed, so an interrupted run never
    // leaves a truncated module behind.
    writeAtomic(path.join(OUT_DIR, ...rel.split('/')), files.get(rel))
  }
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), files.get('manifest.json'))
  emitPreviewModules(files, manifest)
  emitShownScenes(files, manifest)
  // The stamp goes last: it is what tells the next run the copy is whole.
  fs.writeFileSync(STAMP, `${sha}\n`)
}

export async function fetchProData({ force = false, env = process.env } = {}) {
  const sha = readLock()
  const localDir = env.PRO_DATA_DIR
  // On Vercel a copy left in the folder was not cut down to the scenes, so it is never reused there.
  if (!force && !localDir && env.VERCEL !== '1') {
    try {
      if (fs.readFileSync(STAMP, 'utf8').trim() === sha) {
        const present = readDir(OUT_DIR)
        // Regenerated every time, so a copy written by an older version of
        // this script still gets the current modules.
        const manifest = verify(present)
        emitPreviewModules(present, manifest)
        emitShownScenes(present, manifest)
        log('api/_lib/pro/ already matches pro-data.lock, skipping')
        return 'present'
      }
    } catch { /* absent or stale: fetch */ }
  }

  let files
  if (localDir) {
    log('copying from PRO_DATA_DIR')
    files = readDir(path.resolve(localDir))
  } else {
    const token = env.PRO_DATA_TOKEN?.trim()
    if (!token) {
      const msg = 'PRO_DATA_TOKEN is not set, so the Pro library data was not fetched'
      if (env.VERCEL === '1' && REQUIRED_ON_VERCEL) throw new Error(msg)
      log(`${msg}. The API will use the in-tree data or, outside production, fixtures.`)
      return 'skipped'
    }
    // fetch() quotes a header it cannot send, and this output is a build log.
    if (!/^\w+$/.test(token)) throw new Error('PRO_DATA_TOKEN is not in the shape of a GitHub token')
    log(`fetching ${REPO} at ${sha.slice(0, 12)}`)
    files = untar(await download(sha, token))
  }
  let manifest = verify(files)
  if (env.VERCEL === '1' && !REQUIRED_ON_VERCEL) [files, manifest] = onlyScenes(files, manifest)
  write(files, manifest, sha)
  log(`wrote ${manifest.files.length} files to api/_lib/pro/`)
  return 'written'
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  fetchProData({ force: process.argv.includes('--force') }).catch((err) => {
    // A local copy that fails its checks is always an error, and so is a scene row that is wrong. On Vercel, once
    // the data is required, so is any failure. Before the switch-over the
    // build still has the in-tree data, so a failed fetch is a warning.
    if (err.stop || process.env.PRO_DATA_DIR || (process.env.VERCEL === '1' && REQUIRED_ON_VERCEL)) {
      console.error(`\n[pro-data] FAILED: ${err.message}`)
      process.exit(1)
    }
    console.warn(`[pro-data] WARNING: ${err.message}. Continuing without the fetched data.`)
  })
}
