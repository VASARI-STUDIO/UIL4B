import { DOT, FOLDERS, TOOLS } from './bookmarksData.js'

// THE BOOKMARKS AS ONE FLAT LIST, shared by every drawing of the section: each name, the tool that
// does its job, and its folder's colour on a dark and on a light page. BookmarkSample.jsx draws a
// small picture of what each tool makes, by the same `key`.

/** The folder colours as text: DOT reads on the dark page, these on the light one (4.5:1 or more). */
export const DOT_ON_LIGHT = ['#A9452A', '#7C5A00', '#44693B', '#4360A6']

// A name has to be a job its tool does. Palette lists real brands' colours; it ranks nothing by trend.
const NAMED = { 'Trending palettes': 'Brand colour palettes' }

/** Every bookmark in folder order: { title, group, key, tool, href, dark, light }. */
export const MARKS = FOLDERS.flatMap((folder, group) => folder.items.map(([title, j]) => ({
  title: NAMED[title] || title,
  group,
  key: TOOLS[j].key,
  tool: TOOLS[j].name,
  href: TOOLS[j].href,
  dark: DOT[group],
  light: DOT_ON_LIGHT[group],
})))
