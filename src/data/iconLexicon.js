// The words behind the icon search: what people call an icon, and the words icon names are
// made of. One module so the search loads both with a single dynamic import, the first time
// the search field is focused or typed in. Nothing the app shell loads may import this file
// statically (tests/unit/home-asset-budget.test.js keeps the entry chunk small).

export { ICON_SYNONYM_GROUPS } from './iconSynonymGroups.js'
export { ICON_VOCABULARY } from './iconVocabulary.js'
