// Which page of each guideline kit a tool's PNG is. One table, read by the server (the allow-list for a `pageId`) and by the
// client (which page to ask for). Every id is a page id in the kit's own book (`own.names` in src/config/exportKitMenu.js).
//
//   KIT_TOOL_PAGES[tool][theme] -> page id
//
// `semantic` also serves the contrast tool.

export const KIT_TOOL_PAGES = Object.freeze({
  palette: Object.freeze({ '45-uil4b': 'palette', '38-foundry': 'palette', '42-fieldwork': 'palette', '43-daybook': 'palette' }),
  tints: Object.freeze({ '45-uil4b': 'colour-roles', '38-foundry': 'tints', '42-fieldwork': 'tints', '43-daybook': 'tone-scale' }),
  semantic: Object.freeze({ '45-uil4b': 'colour-roles', '38-foundry': 'pairs', '42-fieldwork': 'pairs', '43-daybook': 'pairs' }),
  'type-scale': Object.freeze({ '45-uil4b': 'type', '38-foundry': 'scale', '42-fieldwork': 'scale', '43-daybook': 'type-roles' }),
  'font-pair': Object.freeze({ '45-uil4b': 'type', '38-foundry': 'faces', '42-fieldwork': 'faces', '43-daybook': 'type' }),
})

/** The tool a PNG can be asked for, as the sheet names it. */
export const KIT_PAGE_TOOLS = Object.freeze(Object.keys(KIT_TOOL_PAGES))

/** The page of `theme` that `tool`'s PNG is, or undefined. */
export const kitPageFor = (tool, theme) => (Object.hasOwn(KIT_TOOL_PAGES, tool) ? KIT_TOOL_PAGES[tool][theme] : undefined)

/** True when `pageId` is a page some tool's PNG is for this kit (the server's allow-list). */
export const isKitToolPage = (theme, pageId) => typeof pageId === 'string'
  && Object.values(KIT_TOOL_PAGES).some((byKit) => Object.hasOwn(byKit, theme) && byKit[theme] === pageId)
