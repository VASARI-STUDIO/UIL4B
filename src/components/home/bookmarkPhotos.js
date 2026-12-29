// The two sample photographs the bookmarks section draws.
const photo = (name, w) => ({ src: `/home-bookmarks/${name}-${w}.webp`, srcSet: `/home-bookmarks/${name}-${w}.webp 1x, /home-bookmarks/${name}-${w * 2}.webp 2x` })
export const WALL = photo('white-wall', 322)
export const JACKET = photo('blue-jacket', 224)

/** Fetch the two photographs once the section is on screen, so a tool never opens on a blank. */
export function preloadToolPictures() {
  for (const { srcSet } of [WALL, JACKET]) new Image().srcset = srcSet
}
