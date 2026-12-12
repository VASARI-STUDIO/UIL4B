// "Paints stop 1" and the colours that paint it. On a wide screen it sits under the rail;
// on a phone it is the top of the sheet's Colours tab.
export function PaletteStrip({ paints, strip, onPaint }) {
  return <div className="gu-pal">
    <span className="gu-pal-s" aria-live="polite">{paints}</span>
    <div className="gu-pal-c" role="group" aria-label={strip.name}>
      {strip.colours.map(([name, hex]) => <button
        key={`${name}${hex}`}
        type="button"
        className="gu-chip"
        style={{ '--c': hex }}
        aria-label={`${name} ${hex}`}
        title={`${name} ${hex}`}
        onClick={() => onPaint(hex)}
      />)}
    </div>
  </div>
}
