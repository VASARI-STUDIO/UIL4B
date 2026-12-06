export default function AltTextScene({ use, model }) {
  const { item, outputRows, context, onEdit } = model
  if (use.scene === 'handoff') return <div className="atp-scene atp-handoff"><h1>Image handoff</h1><table><thead><tr><th>Filename</th><th>Alternative text</th></tr></thead><tbody>{outputRows.map(row => <tr key={row.id}><td>{row.name}</td><td>{row.decorative ? 'Decorative: alt=""' : row.altText}</td></tr>)}</tbody></table></div>
  return <div className={`atp-scene atp-${use.scene}`}>
    <img src={item.previewUrl} alt={item.decorative ? '' : item.altText} />
    {use.scene === 'cms' && <div><h1>Image details</h1><p>{item.name}</p><label>Alternative text<textarea value={item.decorative ? '' : item.altText} disabled={item.decorative || item.status === 'generating'} onChange={e => onEdit(e.target.value)} /></label><p>{item.decorative ? 'Decorative image: screen readers skip this image.' : 'Describe what matters in this context.'}</p>{context && <p>Page context: {context}</p>}</div>}
  </div>
}
