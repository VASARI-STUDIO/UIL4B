import { mainShapeFor } from './iconMainShapes.js'
import { stemWord } from '../utils/iconSearch.js'

// Everyday meanings, with the most recognisable glyph first. Aliases trigger a
// concept; stems are the icon-name vocabulary searched and used for relevance.
export const ICON_CONCEPTS = [
  { key: 'cold', aliases: ['cold', 'freezing', 'winter', 'chill', 'chilly', 'frozen', 'frost', 'icy', 'cooling', 'chiller', 'hvac-cold', 'snowflake'], stems: ['snowflake', 'snow', 'thermometer-cold', 'ice', 'cloud-snow', 'freeze', 'winter', 'air-conditioner', 'fan', 'cool'] },
  { key: 'hot', aliases: ['hot', 'heat', 'heating', 'warm', 'burning', 'summer'], stems: ['fire', 'flame', 'thermometer-hot', 'sun', 'temperature-high', 'heater'] },
  { key: 'weather', aliases: ['weather', 'forecast', 'climate'], stems: ['cloud-sun', 'sun', 'cloud', 'cloud-rain', 'rainbow'] },
  { key: 'rain', aliases: ['rain', 'rainy', 'drizzle', 'shower', 'wet'], stems: ['cloud-rain', 'rain', 'umbrella', 'droplet', 'cloud-drizzle'] },
  { key: 'sun', aliases: ['sun', 'sunny', 'sunshine', 'daylight'], stems: ['sun', 'sunrise', 'sunset', 'brightness', 'cloud-sun'] },
  { key: 'wind', aliases: ['wind', 'windy', 'breeze', 'airflow'], stems: ['wind', 'air', 'fan', 'tornado', 'windsock'] },
  { key: 'storm', aliases: ['storm', 'thunder', 'lightning', 'hurricane'], stems: ['cloud-lightning', 'lightning', 'bolt', 'cloud-storm', 'tornado'] },
  { key: 'temperature', aliases: ['temperature', 'thermometer', 'thermostat'], stems: ['thermometer', 'temperature', 'thermometer-half', 'gauge', 'thermostat'] },
  { key: 'money', aliases: ['money', 'cash', 'currency', 'dollar', 'finance', 'payment'], stems: ['currency-dollar', 'dollar-sign', 'banknote', 'wallet', 'coins', 'credit-card'] },
  { key: 'bank', aliases: ['bank', 'banking', 'savings', 'deposit'], stems: ['bank', 'landmark', 'piggy-bank', 'vault', 'coins'] },
  { key: 'shopping', aliases: ['shopping', 'shop', 'store', 'retail', 'purchase'], stems: ['shopping-bag', 'store', 'shopping-cart', 'basket', 'receipt'] },
  { key: 'cart', aliases: ['cart', 'shopping-cart', 'shopping cart', 'checkout', 'trolley'], stems: ['shopping-cart', 'cart', 'basket', 'shopping-bag', 'cart-check'] },
  { key: 'price', aliases: ['price', 'discount', 'sale', 'coupon', 'deal'], stems: ['tag', 'tags', 'percent', 'ticket', 'badge-percent'] },
  { key: 'gift', aliases: ['gift', 'present', 'birthday', 'reward'], stems: ['gift', 'gift-box', 'party-popper', 'cake', 'ribbon'] },
  { key: 'home', aliases: ['home', 'house', 'household', 'residence'], stems: ['home', 'house', 'building', 'door', 'roof'] },
  { key: 'building', aliases: ['building', 'property', 'apartment', 'office-building'], stems: ['building', 'buildings', 'building-office', 'landmark', 'house'] },
  { key: 'furniture', aliases: ['furniture', 'sofa', 'chair', 'interior'], stems: ['sofa', 'armchair', 'chair', 'lamp', 'bed'] },
  { key: 'user', aliases: ['user', 'person', 'profile', 'account', 'avatar'], stems: ['user', 'person', 'account', 'user-circle', 'contact'] },
  { key: 'team', aliases: ['team', 'people', 'users', 'group', 'community'], stems: ['users', 'people', 'user-group', 'team', 'handshake'] },
  { key: 'settings', aliases: ['settings', 'setting', 'preferences', 'config', 'configuration', 'gear'], stems: ['settings', 'gear', 'cog', 'sliders', 'adjustments'] },
  { key: 'search', aliases: ['search', 'find', 'lookup', 'magnify'], stems: ['search', 'magnifying-glass', 'zoom-in', 'scan', 'binoculars'] },
  { key: 'mail', aliases: ['mail', 'email', 'e-mail', 'envelope', 'inbox'], stems: ['mail', 'envelope', 'inbox', 'mail-open', 'at-sign'] },
  { key: 'phone', aliases: ['phone', 'call', 'telephone', 'dial'], stems: ['phone', 'telephone', 'phone-call', 'phone-incoming', 'headset'] },
  { key: 'chat', aliases: ['chat', 'message', 'messaging', 'conversation', 'comment'], stems: ['message', 'message-circle', 'chat', 'comment', 'messages'] },
  { key: 'notification', aliases: ['notification', 'notifications', 'alert', 'bell'], stems: ['bell', 'notification', 'bell-ring', 'alarm', 'megaphone'] },
  { key: 'calendar', aliases: ['calendar', 'date', 'schedule', 'appointment', 'event'], stems: ['calendar', 'calendar-days', 'calendar-check', 'date', 'calendar-clock'] },
  { key: 'time', aliases: ['time', 'clock', 'hour', 'watch'], stems: ['clock', 'time', 'watch', 'hourglass', 'history'] },
  { key: 'timer', aliases: ['timer', 'stopwatch', 'countdown', 'duration'], stems: ['timer', 'stopwatch', 'hourglass', 'alarm-clock', 'clock'] },
  { key: 'location', aliases: ['location', 'place', 'map', 'address', 'pin', 'gps'], stems: ['map-pin', 'location', 'map-marker', 'pin', 'map', 'navigation'] },
  { key: 'direction', aliases: ['direction', 'navigation', 'compass', 'route'], stems: ['compass', 'navigation', 'route', 'signpost', 'map'] },
  { key: 'arrow', aliases: ['arrow', 'arrows', 'next', 'forward'], stems: ['arrow-right', 'arrow-left', 'arrow-up', 'arrow-down', 'chevron-right'] },
  { key: 'back', aliases: ['back', 'previous', 'return', 'undo'], stems: ['arrow-left', 'chevron-left', 'undo', 'arrow-back', 'corner-up-left'] },
  { key: 'refresh', aliases: ['refresh', 'reload', 'sync', 'synchronize', 'repeat'], stems: ['refresh', 'refresh-cw', 'arrows-rotate', 'rotate', 'repeat'] },
  { key: 'play', aliases: ['play', 'start', 'playback'], stems: ['play', 'player-play', 'play-circle', 'circle-play', 'video'] },
  { key: 'pause', aliases: ['pause', 'stop', 'halt'], stems: ['pause', 'player-pause', 'stop', 'player-stop', 'circle-pause'] },
  { key: 'music', aliases: ['music', 'audio', 'song', 'sound'], stems: ['music', 'music-note', 'headphones', 'volume', 'speaker'] },
  { key: 'video', aliases: ['video', 'movie', 'film', 'cinema'], stems: ['video', 'film', 'clapperboard', 'movie', 'camera-video'] },
  { key: 'camera', aliases: ['camera', 'photo', 'photography', 'picture', 'image'], stems: ['camera', 'image', 'photo', 'aperture', 'images'] },
  { key: 'file', aliases: ['file', 'document', 'doc', 'paper'], stems: ['file', 'file-text', 'document', 'files', 'clipboard'] },
  { key: 'folder', aliases: ['folder', 'directory', 'archive'], stems: ['folder', 'folder-open', 'folders', 'archive', 'folder-archive'] },
  { key: 'download', aliases: ['download', 'save', 'export'], stems: ['download', 'arrow-down-to-line', 'cloud-download', 'save', 'file-down'] },
  { key: 'upload', aliases: ['upload', 'import'], stems: ['upload', 'arrow-up-from-line', 'cloud-upload', 'file-up', 'share'] },
  { key: 'delete', aliases: ['delete', 'trash', 'bin', 'remove', 'discard'], stems: ['trash', 'trash-2', 'delete', 'recycle', 'x'] },
  { key: 'edit', aliases: ['edit', 'pencil', 'write', 'compose'], stems: ['pencil', 'edit', 'pen', 'square-pen', 'file-pen'] },
  { key: 'lock', aliases: ['lock', 'locked', 'password', 'private', 'privacy'], stems: ['lock', 'lock-keyhole', 'key', 'shield-lock', 'fingerprint'] },
  { key: 'security', aliases: ['security', 'secure', 'protection', 'shield', 'safety'], stems: ['shield', 'shield-check', 'lock', 'fingerprint', 'key'] },
  { key: 'health', aliases: ['health', 'medical', 'hospital', 'doctor', 'medicine'], stems: ['heart-pulse', 'stethoscope', 'hospital', 'cross', 'pill'] },
  { key: 'heart', aliases: ['heart', 'love', 'like', 'favourite', 'favorite'], stems: ['heart', 'heart-handshake', 'thumbs-up', 'star', 'heart-pulse'] },
  { key: 'fitness', aliases: ['fitness', 'exercise', 'gym', 'workout', 'sport'], stems: ['dumbbell', 'activity', 'running', 'trophy', 'medal'] },
  { key: 'food', aliases: ['food', 'eat', 'meal', 'restaurant', 'dining'], stems: ['utensils', 'fork-knife', 'pizza', 'chef-hat', 'cooking-pot'] },
  { key: 'drink', aliases: ['drink', 'coffee', 'tea', 'beverage', 'cafe'], stems: ['coffee', 'cup', 'mug', 'glass-water', 'wine'] },
  { key: 'fruit', aliases: ['fruit', 'healthy', 'vegetable'], stems: ['apple', 'cherry', 'carrot', 'banana', 'salad'] },
  { key: 'travel', aliases: ['travel', 'trip', 'holiday', 'vacation', 'tourism'], stems: ['plane', 'suitcase', 'luggage', 'globe', 'passport'] },
  { key: 'transport', aliases: ['transport', 'transportation', 'commute', 'transit'], stems: ['bus', 'train', 'car', 'bike', 'tram'] },
  { key: 'car', aliases: ['car', 'driving', 'vehicle', 'automobile', 'taxi'], stems: ['car', 'car-front', 'steering-wheel', 'taxi', 'parking'] },
  { key: 'bike', aliases: ['bike', 'bicycle', 'cycling', 'cycle'], stems: ['bike', 'bicycle', 'bike-pedal', 'helmet', 'route'] },
  { key: 'delivery', aliases: ['delivery', 'shipping', 'parcel', 'package', 'logistics'], stems: ['truck', 'package', 'box', 'package-check', 'container'] },
  { key: 'energy', aliases: ['energy', 'electricity', 'power', 'electric', 'voltage'], stems: ['bolt', 'zap', 'lightning', 'plug', 'battery'] },
  { key: 'battery', aliases: ['battery', 'charging', 'charge'], stems: ['battery', 'battery-charging', 'battery-full', 'plug', 'zap'] },
  { key: 'light', aliases: ['light', 'lighting', 'bulb', 'idea'], stems: ['lightbulb', 'bulb', 'lamp', 'sun', 'sparkles'] },
  { key: 'tools', aliases: ['tools', 'tool', 'repair', 'maintenance', 'fix'], stems: ['wrench', 'tool', 'hammer', 'screwdriver', 'construction'] },
  { key: 'social', aliases: ['social', 'share', 'network', 'connect'], stems: ['share', 'share-2', 'network', 'users', 'link'] },
  { key: 'education', aliases: ['education', 'school', 'learn', 'study', 'university'], stems: ['graduation-cap', 'school', 'book-open', 'pencil', 'backpack'] },
  { key: 'book', aliases: ['book', 'reading', 'library', 'read'], stems: ['book', 'book-open', 'books', 'library', 'notebook'] },
  { key: 'work', aliases: ['work', 'job', 'business', 'career', 'office'], stems: ['briefcase', 'building-office', 'presentation', 'clipboard', 'laptop'] },
  { key: 'task', aliases: ['task', 'tasks', 'todo', 'checklist', 'project'], stems: ['list-checks', 'clipboard-check', 'check-square', 'list-todo', 'kanban'] },
  { key: 'nature', aliases: ['nature', 'environment', 'eco', 'ecology', 'green'], stems: ['leaf', 'tree', 'sprout', 'flower', 'recycle'] },
  { key: 'tree', aliases: ['tree', 'forest', 'wood', 'park'], stems: ['tree', 'trees', 'tree-pine', 'leaf', 'forest'] },
  { key: 'flower', aliases: ['flower', 'garden', 'plant', 'bloom'], stems: ['flower', 'flower-2', 'sprout', 'leaf', 'seedling'] },
  { key: 'water', aliases: ['water', 'ocean', 'sea', 'river', 'liquid'], stems: ['droplet', 'water', 'waves', 'droplets', 'glass-water'] },
  { key: 'animal', aliases: ['animal', 'animals', 'pet', 'pets', 'wildlife'], stems: ['paw', 'paw-print', 'dog', 'cat', 'bird'] },
  { key: 'dog', aliases: ['dog', 'puppy', 'canine'], stems: ['dog', 'paw', 'bone', 'paw-print', 'kennel'] },
  { key: 'cat', aliases: ['cat', 'kitten', 'feline'], stems: ['cat', 'paw', 'paw-print', 'fish', 'animal'] },
  { key: 'device', aliases: ['device', 'computer', 'desktop', 'hardware'], stems: ['monitor', 'laptop', 'computer', 'desktop', 'tablet'] },
  { key: 'mobile', aliases: ['mobile', 'smartphone', 'cellphone', 'handset'], stems: ['smartphone', 'device-mobile', 'phone', 'tablet', 'vibrate'] },
  { key: 'wifi', aliases: ['wifi', 'wi-fi', 'internet', 'wireless', 'connection'], stems: ['wifi', 'signal', 'router', 'antenna', 'globe'] },
  { key: 'chart', aliases: ['chart', 'graph', 'analytics', 'statistics', 'stats'], stems: ['chart-bar', 'bar-chart', 'chart-line', 'chart-pie', 'trending-up'] },
  { key: 'success', aliases: ['success', 'done', 'complete', 'check', 'approved', 'correct'], stems: ['check', 'circle-check', 'check-circle', 'badge-check', 'thumbs-up'] },
  { key: 'error', aliases: ['error', 'failure', 'failed', 'wrong', 'cancel', 'close'], stems: ['circle-x', 'x-circle', 'x', 'ban', 'octagon-x'] },
  { key: 'warning', aliases: ['warning', 'caution', 'danger', 'attention'], stems: ['triangle-alert', 'alert-triangle', 'warning', 'circle-alert', 'octagon-alert'] },
  { key: 'info', aliases: ['info', 'information', 'help', 'support', 'question'], stems: ['info', 'circle-info', 'info-circle', 'circle-help', 'question-mark'] },
]

const normalise = value => String(value ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
const aliases = ICON_CONCEPTS.flatMap(concept => concept.aliases.map(alias => ({ concept, alias: normalise(alias) })))
  .sort((a, b) => b.alias.length - a.alias.length)

const MAX_FETCHED_STEMS = 2
// Phrases whose words name something else, so a word inside them must not trigger a concept.
const NOT_CONCEPT = new Set(['hot-dog', 'hot-dogs'])

/** Match whole words/phrases, preferring a complete alias and then the longest alias. */
export function expandQuery(q) {
  const query = String(q ?? '')
  const normal = normalise(query)
  let concept = (aliases.find(item => item.alias === normal)
    || (NOT_CONCEPT.has(normal) ? null : aliases.find(item => `-${normal}-`.includes(`-${item.alias}-`))))?.concept ?? null
  const words = normal.split('-').filter(Boolean)
  if (concept && words.length > 1) {
    const hasWords = stem => words.every(word => stem.split('-').includes(word))
    concept = { ...concept, stems: [...concept.stems.filter(hasWords), ...concept.stems.filter(stem => !hasWords(stem))] }
  }
  const terms = words.length > 1 ? [...new Set([normal, [...words].reverse().join('-')])] : [query]
  const seen = new Set(terms.map(normalise))
  // The main drawing is asked for first. A concept query fetches two extra names (three requests with
  // the literal), another curated word one, unless its singular is asked for anyway; ranking uses
  // the whole lists.
  const main = mainShapeFor(normal)?.main[0]
  const extra = [...new Set([words.map(stemWord).join('-') === main ? null : main, ...(concept?.stems.slice(0, MAX_FETCHED_STEMS) ?? [])])]
    .filter(stem => stem && !seen.has(stem))
  for (const stem of extra.slice(0, concept ? MAX_FETCHED_STEMS : 1)) { seen.add(stem); terms.push(stem) }
  return { concept, terms }
}

/** Queries offered on the first screen and under an empty result. Each one is a real search. */
export const POPULAR_ICON_QUERIES = ['cold', 'arrow', 'home', 'user', 'check', 'star', 'chart', 'money']

/** The built-in outline icon that pictures a suggested word, or undefined. */
export function builtinIconFor(word, icons) {
  const outline = (icons || []).filter(icon => icon.p === 'L' || icon.p === 'T')
  const names = [word, ...(ICON_CONCEPTS.find(concept => concept.key === word)?.stems || [])]
  for (const name of names) {
    const hit = outline.find(icon => icon.n === name) || outline.find(icon => icon.n.startsWith(`${name}-`))
    if (hit) return hit
  }
  return undefined
}

/**
 * Suggestions for a query that found nothing: concepts whose name or an alias shares a word
 * (or a prefix of at least three letters) with it, then the popular queries, never repeating
 * the query itself. Returns plain words, each a search that has a concept behind it.
 */
export function suggestIconQueries(q, limit = 8) {
  const normal = normalise(q)
  const words = normal.split('-').filter(word => word.length > 1)
  const related = []
  if (words.length) {
    for (const concept of ICON_CONCEPTS) {
      const names = [concept.key, ...concept.aliases].map(normalise)
      const near = names.some(name => words.some(word => name === word
        || (word.length >= 3 && (name.startsWith(word.slice(0, 3)) || word.startsWith(name.slice(0, 3)) && name.length >= 3))))
      if (near) related.push(concept.key)
    }
  }
  return [...new Set([...related.slice(0, 4), ...POPULAR_ICON_QUERIES])].filter(word => normalise(word) !== normal).slice(0, limit)
}
