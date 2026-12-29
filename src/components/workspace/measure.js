// How wide a name is in its own font, so it can be set as large as its box allows without being cut.

// The words that have to stay whole. Scripts that break between any two characters do not count.
export const wholeWords = (name = '') => name.split(/[\s\-/]+/).map((word) => (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(word) ? [...word][0] : [...word].slice(0, 20).join('')))
// The widest word in ems: a safe guess until its font has arrived, then measured.
export const guess = (words) => Math.max(1, ...words.map((word) => [...word].reduce((sum, c) => sum + (c === c.toLowerCase() ? 0.6 : 0.8), 0)))
let ruler
/** `face` is a CSS font at 100px. */
export const measure = (words, face) => {
  ruler ??= document.createElement('canvas').getContext('2d')
  ruler.font = face
  return Math.max(1, ...words.map((word) => ruler.measureText(word).width / 100))
}
