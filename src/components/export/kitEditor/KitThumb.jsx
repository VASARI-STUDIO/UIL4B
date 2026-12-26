import { useEffect, useMemo, useRef, useState } from 'react'
import { BOOK_FRAME_SANDBOX, KIT_SHAPES, samplePageUrl } from '../../../config/exportKitMenu'
import { thumbDoc } from '../../../utils/kitEdits/thumbs.js'

// One small page picture. With no book (still loading, or the stage shows the sample) it is UI L4B's sample page. With a book it is the
// person's own page in a sealed frame (no script, opaque origin), made only while near view; a page the book has never held is blank.
// Decoration only: the button or row around it carries the name.
export default function KitThumb({ kit, ed, id, shape, width, height, className }) {
  const box = useRef(null)
  const [near, setNear] = useState(false)
  const [shown, setShown] = useState('') // the last document that finished loading: it stays until the next one has
  const source = ed.book?.seen[id]
  const size = KIT_SHAPES[shape]
  const own = Boolean(ed.book)

  useEffect(() => {
    const el = box.current
    if (!own || !el) return undefined
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return undefined }
    const io = new IntersectionObserver((entries) => setNear(entries[entries.length - 1].isIntersecting), { root: el.closest('.xk-sl, .xk-pk'), rootMargin: '120px 240px' })
    io.observe(el)
    return () => io.disconnect()
  }, [own])

  const doc = useMemo(() => (near && source ? thumbDoc(source, size, width) : ''), [near, source, size, width])
  useEffect(() => { if (!doc) setShown('') }, [doc])
  const tall = Math.round(width * (size.h / size.w))
  const style = { width, height: tall, top: Math.round((height - tall) / 2) }
  const docs = doc && shown && shown !== doc ? [shown, doc] : doc ? [doc] : []

  return (
    <span ref={box} className={`xk-kt ${className || ''}`} aria-hidden="true">
      {!own && <img alt="" loading="lazy" decoding="async" src={samplePageUrl(kit, shape, Math.max(1, ed.reg.pages.indexOf(id) + 1))} />}
      {own && docs.map((d) => (
        <iframe
          key={d}
          title="Page picture"
          tabIndex={-1}
          sandbox={BOOK_FRAME_SANDBOX}
          srcDoc={d}
          style={docs.length > 1 && d === doc ? { ...style, visibility: 'hidden' } : style}
          onLoad={() => { if (d === doc) setShown(d) }}
        />
      ))}
    </span>
  )
}
