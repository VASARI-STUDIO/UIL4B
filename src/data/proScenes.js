// The Pro preview scenes each tool lists: what a visitor without Pro may know about them.
//
// A row is a name, one line and the address of a still only 64 px wide. The scene itself (its page, artwork and photos) is not in this repository or this
// bundle: a Pro account asks GET /api/ai?proAsset=scene&id=<id> for it (hooks/useProScene.js).
//
//   { id: '<tool>-<name>', name, line2, line, still, stillPhone?, width, height, oneTheme?, piece?, title?, mockups?, art? }
//
// `oneTheme` is for a photographed scene that has one light, so no Light and Dark switch.
// `stillPhone` is an upright still for phones.
// `piece` is a page that draws one object from the scene in the visitor's colours, shown with the offer.
// `title` is the offer's heading; without one it is the scene's name.
// `art` is two SVG paths for the row's small picture; without it the row shows a plain one.
// `mockups` is how many products the scene shows; the Plans page adds them up (config/planFacts.js).
// `line` is the sentence the locked screen shows. scripts/library/scene-still.mjs makes both stills.
//
// The rows are private data too, so they are not in this file: vite.config.js puts in the ones
// scripts/fetch-pro-data.mjs brought with their scenes. A build without them lists none.
const PRO_SCENES = import.meta.env?.PRO_SCENES || {}

// A test build may supply its own rows before the app loads, so the locked and open states can be
// tested without a real scene. Vite drops this branch from every other build.
const testRows = import.meta.env?.MODE === 'test' ? globalThis.__UIL4B_PRO_SCENES__ : null

export const proScenesFor = (tool) => ((testRows || PRO_SCENES)[tool] || []).map((s) => ({ ...s, pro: true, group: 'Pro' }))

/** How many Pro mockups the listed scenes hold. None listed, none promised. */
export const proMockupCount = () => Object.values(testRows || PRO_SCENES).flat().reduce((n, s) => n + (s.mockups || 0), 0)

export const proSceneById = (scenes, id) => scenes.find((s) => s.id === id) || null
