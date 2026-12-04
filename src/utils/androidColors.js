// Android colours: the colour tokens as `colors.xml` (light and night) and as a
// Jetpack Compose `Color.kt`.
//
// colors.xml is one file with the two resource files in it. The light block is
// live: save it as res/values/colors.xml. The night block follows in an XML comment,
// so the whole file stays one well-formed document; remove the comment markers and
// save it as res/values-night/colors.xml. The night block lists only the colours that
// change with the mode. Names are the CSS file's in snake case
// (--color-success-on-disabled is success_on_disabled).
//
// Color.kt has a LightColors and a DarkColors object with the same members (every
// colour, Compose's Color(0xFFRRGGBB)), and lightColorScheme and darkColorScheme
// stubs that wire the interface and error roles into Material 3.
// Pure functions over a plain design object.

import { colorEntries, snakeName, pascalName, assertUnique, safe, stamp, CREDIT } from './tokenColors.js'

const rgb = (hex) => String(hex).toUpperCase()
const argb = (hex) => `Color(0xFF${String(hex).slice(1).toUpperCase()})`
// Text inside an XML comment cannot hold `--` or end with `-`.
const note = (s) => `${safe(s)} `

// The element name is a constant so the closing tag is not a literal `/color` in source.
const ELEMENT = 'color'
const resources = (entries, mode) => [
  '<resources>',
  ...entries.map((e) => `    <${ELEMENT} name="${snakeName(e.path)}">${rgb(e[mode])}</${ELEMENT}>`),
  '</resources>',
]

/**
 * The colors.xml file as a string. `scope` 'semantic' keeps the semantic colours and
 * interface roles. `watermark` adds the free-tier credit as the last line.
 */
export function buildAndroidXml(design, { projectName = 'Design System', watermark = true, date = new Date(), scope = 'system' } = {}) {
  const entries = colorEntries(design, { scope })
  assertUnique(entries, snakeName, 'android xml')
  const lines = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<!--',
    `  ${note(projectName)}: colours for Android`,
    `  Generated ${stamp(date)}.`,
    '',
    '  This file holds two resource files.',
    '  1. The block below is res/values/colors.xml (light).',
    '  2. The last block is res/values-night/colors.xml (dark), in a comment so this',
    '     file stays one XML document. Remove the comment markers and save it there.',
    '     It lists only the colours that change in dark mode.',
    '-->',
    '',
    '<!-- res/values/colors.xml -->',
    ...resources(entries, 'light'),
    '',
    '<!-- res/values-night/colors.xml',
    '<?xml version="1.0" encoding="utf-8"?>',
    ...resources(entries.filter((e) => e.moded), 'dark'),
    '-->',
  ]
  if (watermark) lines.push(`<!-- ${note(CREDIT)}-->`)
  return `${lines.join('\n')}\n`
}

const objectOf = (name, entries, mode) => [
  `object ${name} {`,
  ...entries.map((e) => `    val ${pascalName(e.path)} = ${argb(e[mode])}`),
  '}',
]

// Material 3 colour roles and the token each one reads. A role whose token is not in
// the file (the palette's primary, in a semantic-only file) is left out; the scheme
// functions have a default for every role.
const SCHEME = Object.freeze([
  ['primary', 'color.primary'],
  ['onPrimary', 'color.on-primary'],
  ['background', 'color.background'],
  ['onBackground', 'color.on-surface'],
  ['surface', 'color.surface'],
  ['onSurface', 'color.on-surface'],
  ['onSurfaceVariant', 'color.on-surface.muted'],
  ['outline', 'color.border'],
  ['error', 'color.error'],
  ['onError', 'color.error.on'],
  ['errorContainer', 'color.error.wash'],
  ['onErrorContainer', 'color.error.text'],
])

function schemeOf(fn, owner, entries) {
  const byKey = new Map(entries.map((e) => [e.key, e]))
  const rows = SCHEME.filter(([, key]) => byKey.has(key)).map(([role, key]) => `    ${role} = ${owner}.${pascalName(byKey.get(key).path)},`)
  return [`val ${fn === 'lightColorScheme' ? 'LightColorScheme' : 'DarkColorScheme'} = ${fn}(`, ...rows, ')']
}

/**
 * The Compose Color.kt file as a string. Options as buildAndroidXml.
 */
export function buildAndroidCompose(design, { projectName = 'Design System', watermark = true, date = new Date(), scope = 'system' } = {}) {
  const entries = colorEntries(design, { scope })
  assertUnique(entries, pascalName, 'android compose')
  const lines = [
    `// ${safe(projectName)}: colours for Jetpack Compose`,
    `// Generated ${stamp(date)}.`,
    '//',
    '// Save as Color.kt in your theme package and change the package line to match.',
    '// LightColors and DarkColors have the same members. The two scheme values below wire',
    '// the interface and error roles into Material 3; pass them to MaterialTheme.',
    'package com.example.app.ui.theme',
    '',
    'import androidx.compose.material3.darkColorScheme',
    'import androidx.compose.material3.lightColorScheme',
    'import androidx.compose.ui.graphics.Color',
    '',
    ...objectOf('LightColors', entries, 'light'),
    '',
    ...objectOf('DarkColors', entries, 'dark'),
    '',
    ...schemeOf('lightColorScheme', 'LightColors', entries),
    '',
    ...schemeOf('darkColorScheme', 'DarkColors', entries),
  ]
  if (watermark) lines.push('', `// ${CREDIT}`)
  return `${lines.join('\n')}\n`
}
