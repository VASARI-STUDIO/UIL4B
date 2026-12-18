// Builds the kit copy as it stood before the slot layer (a git ref) and puts the layer on it: the slot patches, then the ids from the table.
// Used to re-plan the ids table and to check that a re-sync reproduces the committed files.
//
//   node scripts/kit-slot-layer.mjs <git ref> <folder> [--no-ids]   writes <folder>/api/_lib/exportThemes/fonts/v2
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { LAYER_PATCHES, applyIds, applyPatches } from './sync-v2-kits.mjs'

export const V2_REL = 'api/_lib/exportThemes/fonts/v2'
// the commit the kit copy had before the slot layer; a repository that no longer has it cannot run the round trip
export const BASE_REF = '9969b3986'

/** Extracts the v2 folder at `ref` into `dest`, applies the layer patches and (unless ids is false) the ids table; returns the v2 root. */
export function layerFromGit(ref, dest, { ids = true } = {}) {
  mkdirSync(dest, { recursive: true })
  const tar = join(dest, 'base.tar')
  execFileSync('git', ['archive', '--format=tar', '-o', tar, ref, V2_REL])
  execFileSync('tar', ['-xf', 'base.tar'], { cwd: dest })
  rmSync(tar, { force: true })
  const root = join(dest, V2_REL)
  // the patches are written with LF endings; a checkout that converts line endings must not stop them matching
  for (const [p, text] of Object.entries(readTree(root))) writeFileSync(join(root, p), text)
  applyPatches(root, LAYER_PATCHES)
  if (ids) applyIds(root)
  return root
}

/** Every file under a folder as { relative path: text with LF endings }. */
export function readTree(root, rel = '') {
  const out = {}
  for (const name of readdirSync(join(root, rel))) {
    const p = rel ? `${rel}/${name}` : name
    if (statSync(join(root, p)).isDirectory()) Object.assign(out, readTree(root, p))
    else if (/\.(m?js|json|css|html|txt|svg)$/i.test(name)) out[p] = readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
  }
  return out
}

if (process.argv[1] && process.argv[1].endsWith('kit-slot-layer.mjs')) {
  const [ref, dest] = process.argv.slice(2)
  console.log('built', layerFromGit(ref, dest, { ids: !process.argv.includes('--no-ids') }))
}
