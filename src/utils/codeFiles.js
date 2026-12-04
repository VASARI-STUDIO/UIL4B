// The Code files of the export dialog: how each is named, typed and built. The
// download, the copy and the preview all read this one table, so they cannot
// disagree about what a file is called or holds. Plain functions with no React
// in them; the generators load on demand, so nobody pays for one they never open.
// The names come from exportFileName.js, the one source for every file name.
//
//   css, json       designTokens.js   {p}.tokens.css / {p}.tokens.json
//   tailwind        tailwindTheme.js  {p}-tailwind.css
//   tailwind-v3     tailwindV3Theme.js {p}-tailwind.config.js   (Pro)
//   scss            scssTokens.js     {p}.tokens.scss           (Pro)
//   tokens-studio   tokensStudio.js   {p}.tokens-studio.json    (Pro)
//   ios-swift       iosColors.js      {p}-colors.swift          (Pro)
//   android-xml     androidColors.js  {p}-colors.xml            (Pro)
//   android-compose androidColors.js  {p}-Color.kt              (Pro)
//   contrast        contrastPairs.js  {p}-contrast-pairs.csv
//   contrast-json   contrastPairs.js  {p}-contrast-pairs.json

import { fileName } from './exportFileName.js'

export const CODE_FILES = Object.freeze({
  css: Object.freeze({
    mime: 'text/css;charset=utf-8',
    name: (project) => fileName(project, 'tokens', 'css'),
    // Dark values are in every Free file: the stylesheet gets its .dark block and the JSON its dark extension.
    build: async (design, o) => (await import('./designTokens.js')).buildTokensCss(design, { ...o, modes: true }),
  }),
  json: Object.freeze({
    mime: 'application/json;charset=utf-8',
    name: (project) => fileName(project, 'tokens', 'json'),
    build: async (design, o) => (await import('./designTokens.js')).buildTokensJson(design, { ...o, modes: true }),
  }),
  tailwind: Object.freeze({
    mime: 'text/css;charset=utf-8',
    name: (project) => fileName(project, 'tailwind', 'css'),
    build: async (design, o) => (await import('./tailwindTheme.js')).buildTailwindCss(design, o),
  }),
  'tailwind-v3': Object.freeze({
    mime: 'text/javascript;charset=utf-8',
    name: (project) => fileName(project, 'tailwind', 'config.js'),
    build: async (design, o) => (await import('./tailwindV3Theme.js')).buildTailwindV3Config(design, o),
  }),
  scss: Object.freeze({
    mime: 'text/x-scss;charset=utf-8',
    name: (project) => fileName(project, 'tokens', 'scss'),
    build: async (design, o) => (await import('./scssTokens.js')).buildScssTokens(design, o),
  }),
  'tokens-studio': Object.freeze({
    mime: 'application/json;charset=utf-8',
    name: (project) => fileName(project, 'tokens-studio', 'json'),
    build: async (design, o) => (await import('./tokensStudio.js')).buildTokensStudio(design, o),
  }),
  'ios-swift': Object.freeze({
    mime: 'text/x-swift;charset=utf-8',
    name: (project) => fileName(project, 'colors', 'swift'),
    build: async (design, o) => (await import('./iosColors.js')).buildIosColors(design, o),
  }),
  'android-xml': Object.freeze({
    mime: 'application/xml;charset=utf-8',
    name: (project) => fileName(project, 'colors', 'xml'),
    build: async (design, o) => (await import('./androidColors.js')).buildAndroidXml(design, o),
  }),
  'android-compose': Object.freeze({
    mime: 'text/x-kotlin;charset=utf-8',
    name: (project) => fileName(project, 'Color', 'kt'),
    build: async (design, o) => (await import('./androidColors.js')).buildAndroidCompose(design, o),
  }),
  contrast: Object.freeze({
    mime: 'text/csv;charset=utf-8',
    name: (project) => fileName(project, 'contrast-pairs', 'csv'),
    // A CSV has no place for a credit line, so the watermark is not read.
    build: async (design) => (await import('./contrastPairs.js')).buildContrastPairsCsv(design),
  }),
  'contrast-json': Object.freeze({
    mime: 'application/json;charset=utf-8',
    name: (project) => fileName(project, 'contrast-pairs', 'json'),
    build: async (design, { projectName }) => (await import('./contrastPairs.js')).buildContrastPairsJson(design, { projectName }),
  }),
})

/** True for a format id this module builds. */
export const isCodeFile = (id) => Object.hasOwn(CODE_FILES, id)

/** The file's name for a project, given by the name as typed. */
export const codeFileName = (id, project) => CODE_FILES[id].name(project)

/**
 * The file's text. `watermark` adds the free-tier credit where the file has a place for it.
 * `scope` is 'system' (everything, today's output) or 'semantic' (the semantic colours and
 * interface roles only).
 */
export const buildCodeFile = (id, design, { projectName = 'Design System', watermark = true, scope = 'system' } = {}) =>
  CODE_FILES[id].build(design, { projectName, watermark, scope })
