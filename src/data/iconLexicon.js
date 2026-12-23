// The words behind the icon search: what people call an icon, and the words icon names are
// made of. One module so the search loads both with a single dynamic import, the first time
// the search field is focused or typed in. Nothing the app shell loads may import this file
// statically (tests/unit/home-asset-budget.test.js keeps the entry chunk small).

import { ICON_CONCEPTS } from './iconConcepts.js'
import { MAIN_SHAPE_WORDS } from './iconMainShapes.js'

export { ICON_SYNONYM_GROUPS } from './iconSynonymGroups.js'
export { ICON_VOCABULARY } from './iconVocabulary.js'
export { ICON_REAL_WORDS, ICON_EVERYDAY_WORDS } from './iconRealWords.js'
export { ICON_MISSPELT_NAMES } from './iconMisfiled.js'
export { ICON_KEPT_WORDS, ICON_KEPT_SALT } from './iconKeptWords.js'

// The words the curated lists already hold ("chiller"), which no icon need be named after.
export const ICON_CURATED_WORDS = [...new Set([...ICON_CONCEPTS.flatMap((c) => [c.key, ...c.aliases, ...c.stems]), ...MAIN_SHAPE_WORDS]
  .flatMap((term) => term.split(/[ -]/)))]
