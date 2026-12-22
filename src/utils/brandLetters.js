// The letters a brand name keeps on an exported page, shared by the server (brandFromProject.js) and the kit editor's name field so the
// two never disagree. Beyond A-Z, 0-9 and " .,&'-" these are the accented Latin letters every font the exports draw with has a
// glyph for (tests/unit/brand-letters.test.js reads the fonts). Any other accented letter becomes its plain letter; markup,
// control, direction and invisible characters are never kept.
const KEPT = 'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝßàáâãäåæçèéêëìíîïñòóôõöøùúûüýÿ'
  + 'ĂăĄąĆćĊċČčĎďĖėĘęĚěĞğĠġĢİıĶķĹĺĻļĽľŁłŃńŅņŇňŐőŒœŔŕŘřŚśŞşŠšŤťŮůŰűŴŵŶŷŸŹźŻżŽžȘșȚț'
const PLAIN = Object.freeze({ Ð: 'D', ð: 'd', Þ: 'Th', þ: 'th', Đ: 'D', đ: 'd', Ħ: 'H', ħ: 'h', Ŧ: 'T', ŧ: 't', ẞ: 'SS', '’': "'", '‘': "'", '–': '-', '—': '-' })
const kept = new Set(KEPT)
const basic = (ch) => /^[A-Za-z0-9 .,&'-]$/.test(ch)

/** A brand name as the pages can draw it: `{ text, dropped }`, `dropped` being the characters with nothing to stand for them. */
export function brandLetters(value) {
  let text = ''
  const dropped = []
  for (const ch of String(value ?? '').normalize('NFC')) {
    if (basic(ch) || kept.has(ch)) { text += ch; continue }
    if (Object.hasOwn(PLAIN, ch)) { text += PLAIN[ch]; continue }
    // An accent with no single-letter form is dropped quietly; its letter was already read.
    if (/^\p{M}$/u.test(ch)) continue
    const base = [...ch.normalize('NFD')][0]
    if (base !== ch && basic(base)) text += base
    else dropped.push(ch)
  }
  return { text, dropped }
}

const SPELT = Object.freeze({ ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', ı: 'i', đ: 'd', ð: 'd', þ: 'th', ħ: 'h', ŧ: 't' })
/** Plain lowercase letters for a file name or an id: Crème & Söhne is "creme & sohne", Łódź is "lodz". */
export const plainLetters = (value) => String(value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '').replace(/[^\0-\x7f]/g, (ch) => (Object.hasOwn(SPELT, ch) ? SPELT[ch] : ch))

/** `ch` as `font` (an opentype.js font) can draw it: itself, else its plain letter, never the empty box of a missing glyph. */
export const drawable = (font, ch) => {
  if (font.charToGlyphIndex(ch)) return ch
  const plain = plainLetters(ch)
  return ch === ch.toLowerCase() ? plain : plain.toUpperCase()
}
