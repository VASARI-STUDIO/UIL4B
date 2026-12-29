import { findCreateGroup } from '../../data/toolTree.js'

// The bar takes the colour of the page it sits on. Most pages open on the page
// colour; these open on a white working surface that starts right under the bar.
const PAGE_COLOURED_TOOLS = /^\/create\/(?:contrast|semantic-color|palette|tint|icons|emoji|gradient)(?:\/|$)/

/** True where the surface that meets the bar is the card colour. An address with no tool behind it opens on the page colour. */
export const opensOnCard = (path) => /^\/seo(?:\/|$)/.test(path) || (path.startsWith('/create/') && !PAGE_COLOURED_TOOLS.test(path) && Boolean(findCreateGroup(path)))
