import BoardIcon from './BoardIcon'

// The three buttons at the foot of a phone. On its side the row at the top
// already holds Randomise and Save, so only Adjust all is here.
export default function PhoneBar({ dirty, onAdjust, onRoll, save }) {
  return (
    <div className="pal-foot" data-pal-keep="">
      <button type="button" className="pal-b pal-b--out" data-pal="adjust" data-dot={dirty || undefined} onClick={onAdjust}>Adjust all</button>
      {save && <button type="button" className="pal-b pal-b--out pal-go-roll" onClick={onRoll}><BoardIcon name="shuffle" /><span className="pal-foot-word">Randomise</span></button>}
      {save}
    </div>
  )
}
