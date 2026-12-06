export function ContrastChip({ m }) {
  if (!m) return null
  const low = m.ratio < 4.5
  return <div className={`gu-badge${low ? ' gu-warn' : ''}`} data-warn={low ? '' : undefined}>
    <svg className="gu-i" viewBox="0 0 16 16" aria-hidden="true">
      {low
        ? <path d="M8 2.5 14 13H2L8 2.5ZM8 6.5v3M8 11.2v.1" />
        : <><circle cx="8" cy="8" r="6" /><path d="m5.5 8.2 1.8 1.8 3.2-3.8" /></>}
    </svg>
    <b>{m.ratio.toFixed(1)}:1 {low ? 'Low contrast' : 'AA'}</b>
  </div>
}
