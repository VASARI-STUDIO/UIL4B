// The Pro code files, built on the server (api/_lib/exportDocument.js, formats `tailwind-v3`
// and `ios-swift`). Each format id names a group: the framework colours (Tailwind v3, SCSS,
// Tokens Studio) and the native colours (Swift, Android XML, Compose). The group's id is what
// the browser asks for, and the answer carries every file of the group by id, so the panel's
// variants (SCSS beside Tailwind) are one request and one plan check.
//
// The generators are the pure writers in src/utils/. They load here, one at a time and only
// when the plan check has passed (the import paths are literal so the function bundle
// carries them). A Pro account's files carry no credit line, so `watermark` is always false.

const WRITERS = Object.freeze({
  'tailwind-v3': async () => (await import('../../src/utils/tailwindV3Theme.js')).buildTailwindV3Config,
  scss: async () => (await import('../../src/utils/scssTokens.js')).buildScssTokens,
  'tokens-studio': async () => (await import('../../src/utils/tokensStudio.js')).buildTokensStudio,
  'ios-swift': async () => (await import('../../src/utils/iosColors.js')).buildIosColors,
  'android-xml': async () => (await import('../../src/utils/androidColors.js')).buildAndroidXml,
  'android-compose': async () => (await import('../../src/utils/androidColors.js')).buildAndroidCompose,
})

/** The group ids and the file ids each one answers with. */
export const CODE_GROUPS = Object.freeze({
  'tailwind-v3': Object.freeze(['tailwind-v3', 'scss', 'tokens-studio']),
  'ios-swift': Object.freeze(['ios-swift', 'android-xml', 'android-compose']),
})

/** `scope` is the token list's: 'system' (everything) or 'semantic' (the semantic colours and roles only). */
async function groupFiles(group, design, { projectName, scope }) {
  const files = {}
  for (const id of CODE_GROUPS[group]) {
    const write = await WRITERS[id]()
    files[id] = write(design, { projectName, watermark: false, scope })
  }
  return files
}

export const frameworkFiles = (design, opts) => groupFiles('tailwind-v3', design, opts)
export const nativeFiles = (design, opts) => groupFiles('ios-swift', design, opts)
