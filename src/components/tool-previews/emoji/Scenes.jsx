export default function EmojiScene({ use, model }) {
  const glyph = <span className="ep-glyph" role="img" aria-label={model.name || 'Selected emoji'}>{model.shown}</span>
  return <div className={`ep-scene ep-${use.scene}`}>
    {use.scene === 'message' ? <><p>Message</p><div className="ep-composer">Thanks for your help {glyph}</div><span>Send message</span></> :
      use.scene === 'button' ? <><span>React to this note</span><strong>{glyph} {model.name || 'React'}</strong></> :
        <><p>Notes</p><h1>{glyph} {model.text}</h1></>}
  </div>
}
