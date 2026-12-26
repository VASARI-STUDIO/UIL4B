import BoardIcon from './BoardIcon'

// The three buttons at the foot of a phone.
export default function PhoneBar({ dirty, onAdjust, onRoll, save }) {
  return (
    <div className="pal-foot" data-pal-keep="">
      <button type="button" className="pal-b pal-b--out" data-dot={dirty || undefined} onClick={onAdjust}>Adjust all</button>
      <button type="button" className="pal-b pal-b--out pal-go-roll" onClick={onRoll}><BoardIcon name="shuffle" />Randomise</button>
      {save}
    </div>
  )
}
