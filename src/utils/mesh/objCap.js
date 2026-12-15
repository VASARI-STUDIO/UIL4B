// A cheap pre-scan for an OBJ's face count, run before OBJLoader parses it.
// OBJLoader builds every face into arrays in one synchronous pass, so a file
// that claims tens of millions of faces (or one face with millions of corners)
// freezes the tab before any later triangle check could run. This counts the
// triangles the faces would fan into and stops as soon as the cap is passed,
// so refusing a hostile file costs a few milliseconds, not the whole parse.

export const OBJ_TRIANGLE_CAP = 5_000_000
export const OBJ_TOO_MANY_FACES = 'obj-too-many-faces'

/** Count the triangles an OBJ's `f` lines fan into, stopping once over `cap`. */
export function countObjTriangles(text, cap = OBJ_TRIANGLE_CAP) {
  const faceLine = /^[ \t]*f[ \t]+([^\r\n]*)/gm
  let triangles = 0
  let m
  while ((m = faceLine.exec(text)) !== null) {
    const line = m[1]
    // Corners are whitespace-separated; count them without splitting the line.
    let corners = 0
    let inToken = false
    for (let i = 0; i < line.length; i++) {
      const c = line.charCodeAt(i)
      const space = c === 32 || c === 9
      if (!space && !inToken) corners++
      inToken = !space
    }
    if (corners > 2) triangles += corners - 2
    if (triangles > cap) return triangles
  }
  return triangles
}

/** Throw the sentinel that describeLoadError turns into a sentence. */
export function assertObjWithinCap(text, cap = OBJ_TRIANGLE_CAP) {
  if (countObjTriangles(text, cap) > cap) {
    const err = new Error(OBJ_TOO_MANY_FACES)
    err.limit = cap
    throw err
  }
}
