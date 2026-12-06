import './preview.css'
export default function AspectScene({ use, model }) {
  const { out, simplified, orientation, physical } = model
  return <div className={`tap-aspect tap-aspect-${use.scene}`} role="img" aria-label={`${use.label}, ${out.width} by ${out.height}, ${simplified}`}>
    <div className="tap-aspect-measure"><strong>{simplified}</strong><span>{out.width} × {out.height} px</span><span>{orientation}</span>{use.id === 'print' && <span>{physical || 'Enter a valid PPI for physical size'}</span>}</div>
    {use.id === 'video' && <div className="tap-aspect-player" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9 5 10 7-10 7Z" fill="currentColor" /></svg><span /></div>}
  </div>
}
