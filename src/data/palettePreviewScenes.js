// The Palette Builder's preview scenes: the Kettlebird drinks website, the Tidemark House hotel site, the Kettlebird Trade orders
// dashboard, the Low Tide poster and the Big Tuesday post, then UI L4B's own Brand kits
// screen, Learn article and social card, painted with the user's palette
// (src/components/tool-previews/palette/scenes.jsx).
// All of these are free. This is content, not behaviour: no React.
// The Pro scenes are listed in proScenes.js; their pages are never in this bundle.
// `group` and `line2` feed the grouped scene list; the order here is the list's order.
import { proSceneById, proScenesFor } from './proScenes.js'

export const PREVIEW_SCENES = [
  { id: 'kettlebird-site', name: 'Website', hint: 'Kettlebird', free: true, group: 'Web', line2: 'Kettlebird, 1280 px' },
  { id: 'tidemark', name: 'Hotel site', hint: 'Tidemark', free: true, group: 'Web', line2: 'Tidemark House, 1280 px' },
  { id: 'trade', name: 'Orders dashboard', hint: 'Kettlebird Trade', free: true, group: 'Web', line2: 'Kettlebird Trade, 1280 px' },
  { id: 'lowtide', name: 'Poster', hint: 'Low Tide', free: true, group: 'Print and social', line2: 'Low Tide Sessions, A2' },
  { id: 'bigtuesday', name: 'Social post', hint: 'Big Tuesday', free: true, group: 'Print and social', line2: 'Big Tuesday, 4 pictures' },
  { id: 'page', name: 'Web page', hint: 'Article', free: true, group: 'UI L4B', line2: 'Learn article, 1280 px' },
  { id: 'app', name: 'App screen', hint: 'UI', free: true, group: 'UI L4B', line2: 'Brand kits, 1280 px' },
  { id: 'card', name: 'Social card', hint: '1200 × 630', free: true, group: 'UI L4B', line2: '1200 × 630' },
]

export const PRO_PREVIEW_SCENES = proScenesFor('palette')
const proScene = (id) => proSceneById(PRO_PREVIEW_SCENES, id)

export const DEFAULT_SCENE = 'kettlebird-site'

// The open scene's row, Pro scenes included. An unknown id falls back to the default scene, never to whichever scene is listed first.
export const sceneById = (id) => PREVIEW_SCENES.find((s) => s.id === id) || proScene(id) || PREVIEW_SCENES.find((s) => s.id === DEFAULT_SCENE)

// The scene the viewer opens on: the last one viewed, else the Kettlebird website. A remembered Pro
// scene opens only for an account known to be Pro.
export const openingScene = (lastId, canOpenPro = false) => (proScene(lastId) && !canOpenPro ? DEFAULT_SCENE : sceneById(lastId).id)
