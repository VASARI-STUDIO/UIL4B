// The colour tokens as the code writers for other platforms read them (Tailwind v3,
// SCSS, Tokens Studio, Swift, Android). One list from designTokens(), so a name
// that is in the CSS file is the same token here with the same value.
//
// Each entry: { path, key, light, dark, moded, lightAlias, darkAlias }
//   key         the path joined with dots and `$root` dropped: color.success.500
//   light/dark  lower-case hex; a token with no dark value has the same one in both
//   hasDark     true when the token carries a dark value (the state colours and interface roles)
//   moded       true when the dark value differs from the light one
//   *Alias      the key of the token an identical value comes from, or null
//
// Names for each platform are made from the path by the functions below. Every one
// is unique within a design; assertUnique() is for the tests and the checks.
//
// Pure functions: no React, no DOM.

import { designTokens, CREDIT } from './designTokens.js'

export { CREDIT }

const keyOf = (path) => path.filter((p) => p !== '$root').join('.')

/** The colour tokens of a design, in file order. `scope` is designTokens()'s. */
export function colorEntries(design, { scope = 'system' } = {}) {
  return designTokens(design, { scope })
    .filter((t) => t.type === 'color')
    .map((t) => {
      const dark = t.dark?.value ?? t.value
      return {
        path: t.path,
        key: keyOf(t.path),
        light: t.value,
        dark,
        hasDark: Boolean(t.dark),
        moded: dark !== t.value,
        lightAlias: t.alias ? keyOf(t.alias) : null,
        darkAlias: t.dark?.alias ? keyOf(t.dark.alias) : null,
        section: t.section || null,
      }
    })
}

// The path below `color`, `$root` dropped: ['success', '500'], ['on-surface', 'muted'].
const parts = (path) => path.slice(1).filter((p) => p !== '$root')
const words = (path) => parts(path).flatMap((p) => String(p).split('-'))
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1)
// Two number words side by side keep an underscore between them, so `alternative-1` 950
// and `alternative-19` 50 do not both become `alternative1950`.
const joinWords = (ws) => ws.reduce((out, x, i) => out + (i > 0 && /^\d+$/.test(ws[i - 1]) && /^\d/.test(x) ? '_' : '') + x, '')

// Names the platforms already use for something else: a Swift or Compose token with
// one of these would shadow the platform's own, so the palette's plain role gets Base.
const RESERVED = new Set(['primary', 'secondary', 'accent', 'black', 'white', 'clear', 'gray', 'red', 'orange', 'yellow', 'green', 'mint', 'teal', 'cyan', 'blue', 'indigo', 'purple', 'pink', 'brown'])

/** `successOnDisabled`, `onSurfaceMuted`, `alternative1500`: a Swift property name. */
export function camelName(path) {
  const w = words(path)
  const name = joinWords(w.map((x, i) => (i === 0 ? x : cap(x))))
  return RESERVED.has(name) ? `${name}Base` : name
}

/** `SuccessOnDisabled`: a Kotlin property name. */
export function pascalName(path) {
  const name = joinWords(words(path).map(cap))
  return RESERVED.has(name.toLowerCase()) ? `${name}Base` : name
}

/** `success_on_disabled`: an Android colour resource name. */
export const snakeName = (path) => words(path).join('_')

/** `color-success-on-disabled` (the CSS custom property without the dashes in front, and the SCSS variable after `$`). */
export const kebabName = (path) => `color-${parts(path).join('-')}`

/** Throws when two tokens would get the same name. */
export function assertUnique(entries, nameOf, label) {
  const seen = new Map()
  for (const e of entries) {
    const n = nameOf(e.path)
    if (seen.has(n)) throw new Error(`${label}: ${seen.get(n)} and ${e.key} are both ${n}`)
    seen.set(n, e.key)
  }
}

/** `0x16A34A` from '#16a34a'. */
export const hexNumber = (hex) => `0x${String(hex).slice(1).toUpperCase()}`

// Text placed in a block comment must not close it.
// Control and line-separator characters become spaces (a form feed ends a `//` comment in
// Sass), and a run of hyphens becomes one, so no `--` is left to close an XML comment.
// eslint-disable-next-line no-control-regex -- strips control characters on purpose
export const safe = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\*\//g, '* /').replace(/-{2,}/g, '-')

/** The date the files are stamped with: the calendar date where the person is, not the UTC date. */
export const stamp = (date) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
