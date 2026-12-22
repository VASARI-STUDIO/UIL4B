// Above the foot in Edit mode: an unsaved colour change and the button that saves it, and the way back when the one-page
// PNG can't be drawn with the new colours.
export default function ColourSave({ colours }) {
  const { unsaved, note, refused } = colours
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
          <button type="button" className="xk-quiet xk-cs-save" onClick={colours.save}>{colours.saveLabel}</button>
        </>
      )}
      {note && <p>{note}</p>}
    </div>
  )
}
