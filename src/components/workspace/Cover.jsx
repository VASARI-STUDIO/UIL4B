// One project cover: the name set once on the project's light colour, beside blocks of its others.

import { useEffect, useState } from 'react'
import { loadFont } from '../../utils/googleFonts'
import { coverPlan, headingWeight } from './coverArt'
import './cover.css'

const PLACE = { split: 'cv-right', fields: 'cv-band', letter: 'cv-side' }

// A word too long for any cover gets places to break with a hyphen.
const soft = (name, wide) => {
  const [least, keep] = wide > 9 ? [9, 4] : [17, 6]
  return name?.replace(/\p{L}+/gu, (word) => {
    const all = [...word]
    return all.length < least ? word : all.map((c, i) => (i >= keep - 1 && i < all.length - keep ? `${c}\u00AD` : c)).join('')
  })
}

// The words that have to stay whole. Scripts that break between any two characters do not count.
const wholeWords = (name = '') => name.split(/[\s\-/]+/).map((word) => (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(word) ? [...word][0] : [...word].slice(0, 20).join('')))
// The widest word in ems: a safe guess until its font has arrived, then measured.
const guess = (words) => Math.max(1, ...words.map((word) => [...word].reduce((sum, c) => sum + (c === c.toLowerCase() ? 0.6 : 0.8), 0)))
let ruler
const measure = (words, face) => {
  ruler ??= document.createElement('canvas').getContext('2d')
  ruler.font = face
  return Math.max(1, ...words.map((word) => ruler.measureText(word).width / 100))
}

/** `view` is coverView(project) or a sample. `ownFaces`: the page serves the sample's face itself, so Google Fonts is not asked. */
export default function Cover({ view, className = '', ownFaces = false }) {
  const { name, long, full, layout, font, pair, field, ink, blocks } = coverPlan(view)
  const face = `${font ? headingWeight(font) : 600} 100px ${font ? `'${font}',` : ''}Switzer,sans-serif`
  const [measured, setMeasured] = useState(null)
  useEffect(() => {
    let live = true
    // A face that never arrives leaves the fallback in place, and the fallback is what gets measured.
    const arrive = async () => {
      try { if (font && !ownFaces) await loadFont(font, [headingWeight(font)]); await document.fonts.load(face, name || 'a') } catch { /* measured as it stands */ }
      if (live) setMeasured({ face, name, width: measure(wholeWords(name), face) })
    }
    arrive()
    return () => { live = false }
  }, [font, face, name, ownFaces])

  const wide = measured?.face === face && measured.name === name ? measured.width : guess(wholeWords(name))
  const set = font ? { fontFamily: `'${font}',Switzer,sans-serif`, fontWeight: headingWeight(font) } : undefined
  return (
    <span className={`cover-art ${PLACE[layout]}${long ? ' cv-long' : ''}${full ? ' cv-full' : ''}${wide > 5.4 ? ' cv-word' : ''}${wide > 8 ? ' cv-wide' : ''}${field ? '' : ' cv-blank'} ${className}`.trim()} aria-hidden="true">
      <span className="cv-field" style={{ '--w': wide.toFixed(2), ...set, ...(field && { background: field, color: ink }) }}><b>{soft(name, wide)}</b>{!field && !pair && <small><i>No colours yet</i></small>}{pair && <small><i>{pair.split(', ').map((f, i) => <span key={f}>{i ? `, ${f}` : f}</span>)}</i></small>}</span>
      {blocks.length > 0 && <span className="cv-cols">{blocks.map((c, i) => <i key={`${c}-${i}`} style={{ background: c, flexGrow: i ? 1 : 3 }} />)}</span>}
    </span>
  )
}
