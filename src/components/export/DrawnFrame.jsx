import { useState } from 'react'

/**
 * A drawn page in its own frame. A frame given new content in place adds a step to the browser's history, so the next Back does
 * nothing. Each new page gets a new frame instead, and the last one stays on screen until it has loaded.
 */
export default function DrawnFrame({ doc, title, style, ...rest }) {
  const [shown, setShown] = useState('')
  const docs = shown && shown !== doc ? [shown, doc] : [doc]
  return docs.map((d) => {
    const next = docs.length > 1 && d === doc
    return <iframe key={d} title={title} srcDoc={d} tabIndex={-1} {...rest} style={next ? { ...style, position: 'absolute', visibility: 'hidden' } : style} onLoad={() => { if (d === doc) setShown(d) }} />
  })
}
