import { useEffect, useRef } from 'react'

const SAMPLE = '0000000000'
const SIZE = 16
// Below this the ordinary layout still has room.
const LARGE = 1.25
// From here a phone held sideways needs a wider side column.
const LARGEST = 1.6

/**
 * Phones can enlarge text without telling the page: no media query changes and no width does.
 * This measures a few hidden characters and marks the document while the reader's text is enlarged,
 * so styles/pages/semantic-large-text.css can stack the page and let it scroll.
 */
export default function LargeText({ editing, phone }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    const root = document.documentElement
    const ink = document.createElement('canvas').getContext?.('2d')
    if (!el || !ink || typeof ResizeObserver === 'undefined') return undefined
    ink.font = `${SIZE}px ${getComputedStyle(el).fontFamily}`
    const usual = ink.measureText(SAMPLE).width
    if (!usual) return undefined
    const read = () => {
      const scale = el.getBoundingClientRect().width / usual
      if (scale >= LARGE) root.setAttribute('data-large-text', scale >= LARGEST ? 'most' : '')
      else root.removeAttribute('data-large-text')
    }
    const watch = new ResizeObserver(read)
    watch.observe(el)
    read()
    return () => { watch.disconnect(); root.removeAttribute('data-large-text') }
  }, [])
  // Closing the editor gives focus back to the colour, which enlarged rows or a very short screen can leave out of sight.
  const last = useRef(null)
  useEffect(() => {
    const scrolls = document.documentElement.hasAttribute('data-large-text') || matchMedia('(min-width: 540px) and (max-width: 767px) and (max-height: 479px)').matches
    if (!editing && last.current && scrolls) document.getElementById(`sc-edit-${last.current}`)?.scrollIntoView({ block: 'nearest' })
    last.current = editing
  }, [editing])
  // The strip covers the lower half of a long page, so the colour being changed moves above it.
  useEffect(() => {
    if (!editing) return undefined
    const large = document.documentElement.hasAttribute('data-large-text')
    if (large) document.querySelector('.sc-phone-role[aria-pressed="true"]')?.scrollIntoView({ block: 'start' })
    if (!large && !matchMedia('(min-width: 768px) and (max-height: 480px)').matches) return undefined
    // On a phone held sideways the list scrolls by itself, and its rows grow for a moment after a colour opens.
    const row = document.querySelector('.sc-colour[data-selected]')
    if (!row || typeof ResizeObserver === 'undefined') return undefined
    const grow = new ResizeObserver(() => row.scrollIntoView({ block: 'nearest' }))
    // The list itself gets shorter when the editor below it opens.
    grow.observe(row.parentElement)
    for (const each of row.parentElement.children) grow.observe(each)
    return () => grow.disconnect()
    // Turning the phone draws the other layout, with rows of its own.
  }, [editing, phone])
  return <span ref={ref} className="sc-text-probe" aria-hidden="true">{SAMPLE}</span>
}
