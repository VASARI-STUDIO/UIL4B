import { TOOL_COUNT } from '../spectrum/spectrumFacts.js'
import { BOOKMARK_COUNT } from './bookmarkFolders.js'

// The one figure the community band prints is a fact about the product, derived
// from the tool list and from the bookmark folders the bookmarks section draws.
// Counts of people or exports belong here only once they are measured.
export const TOOLS_FOR_BOOKMARKS = { n: TOOL_COUNT, label: `tools in place of ${BOOKMARK_COUNT} bookmarks` }

// The rows in the order the band prints them.
export const PROOF_ROWS = [TOOLS_FOR_BOOKMARKS]
