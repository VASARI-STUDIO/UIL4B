// The Palette Builder's preview scenes: UI L4B's own Brand kits screen, Learn article and social
// card, painted with the user's palette (src/components/tool-previews/palette/scenes.jsx).
// All three are free; only exports are Pro. This is content, not behaviour: no React.
export const PREVIEW_SCENES = [
  { id: 'app', name: 'App screen', hint: 'UI', free: true },
  { id: 'page', name: 'Web page', hint: 'Article', free: true },
  { id: 'card', name: 'Social card', hint: '1200 × 630', free: true },
]

export const DEFAULT_SCENE = 'app'

export const sceneById = (id) => PREVIEW_SCENES.find((s) => s.id === id) || PREVIEW_SCENES[0]

// The scene the viewer opens on: the last one viewed, else the App screen.
export const openingScene = (lastId) => sceneById(lastId).id
