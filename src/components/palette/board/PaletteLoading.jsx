import './palette-loading.css'

// The Palette page before its code arrives, in the page's own layout so nothing jumps.
const FIVE = [0, 1, 2, 3, 4]

export default function PaletteLoading() {
  return (
    <div className="pal-load" aria-hidden="true">
      <div className="pal-load-bar"><i /><i /><i /><span /><i /><i /></div>
      <div className="pal-load-board">{FIVE.map((k) => <i key={k} />)}</div>
      <div className="pal-load-dock">{FIVE.map((k) => <i key={k} />)}</div>
    </div>
  )
}
