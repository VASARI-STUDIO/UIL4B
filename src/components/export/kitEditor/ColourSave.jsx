// Above the foot in Edit mode: an unsaved colour change and the button that saves it, and the way back when the one-page
// PNG can't be drawn with the new colours.
export default function ColourSave({ colours }) {
  const { unsaved, note, refused, pending = [] } = colours
  const [first] = pending
  if (!unsaved && !note && !refused) return null
  return (
    <div className="xk-sv-line xk-cs" role="status">
      {refused && (
        <>
          <p>The one-page PNG can’t be drawn with these colours.</p>
          <button type="button" className="xk-quiet" onClick={colours.undo}>Undo the last change</button>
        </>
      )}
      {unsaved && (
        <>
          <p>Colour not saved yet</p>
          {first && (
            <span className="xk-cs-pair" role="img" aria-label={`${first.from} is now ${first.to}${pending.length > 1 ? `, and ${pending.length - 1} more` : ''}`}>
              <span style={{ background: first.from }} />
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>
              <span style={{ background: first.to }} />
              {pending.length > 1 && <b>+{pending.length - 1} more</b>}
            </span>
          )}
          <button type="button" className="xk-quiet xk-cs-save" onClick={colours.save}>{colours.saveLabel}</button>
        </>
      )}
      {note && <p>{note}</p>}
    </div>
  )
}
