// A scene's small colour key for the index list: a drawing of the scene in the palette's own roles.
// Everything is a percentage of the key box, so one drawing serves every size (the host sizes it).
// Decorative: the scene's name carries the meaning.
const bar = (left, bottom, width, height, background) => ({ position: 'absolute', left: `${left}%`, bottom: `${bottom}%`, width: `${width}%`, height: `${height}%`, background })

export default function SceneKey({ id, t }) {
  let parts = null
  if (id === 'kettlebird-site') {
    // Three cans, tallest in front: Accent, Primary, Secondary, as the scene's plate stands them.
    parts = [
      <i key="a" style={bar(18, 14, 20, 56, t.accent)} />,
      <i key="b" style={bar(40, 14, 22, 68, t.primary)} />,
      <i key="c" style={bar(64, 14, 20, 56, t.secondary)} />,
    ]
  } else if (id === 'tidemark') {
    // The booking bar (Primary), the Slow days band (Secondary) and the close band (Deep), top to bottom.
    parts = [
      <i key="a" style={{ position: 'absolute', left: '14%', top: '22%', width: '60%', height: '14%', background: t.primary }} />,
      <i key="b" style={{ position: 'absolute', left: 0, top: '50%', width: '100%', height: '24%', background: t.secondary }} />,
      <i key="c" style={{ position: 'absolute', left: 0, top: '74%', width: '100%', height: '26%', background: t.deep }} />,
    ]
  } else if (id === 'trade') {
    // The stacked bar: Primary, Secondary, Accent, with a Deep bulk bar under it.
    parts = [
      <i key="a" style={{ position: 'absolute', left: '12%', top: '32%', width: '38%', height: '16%', background: t.primary }} />,
      <i key="b" style={{ position: 'absolute', left: '51%', top: '32%', width: '20%', height: '16%', background: t.secondary }} />,
      <i key="c" style={{ position: 'absolute', left: '72%', top: '32%', width: '16%', height: '16%', background: t.accent }} />,
      <i key="d" style={{ position: 'absolute', left: '12%', top: '68%', width: '76%', height: '14%', background: t.deep }} />,
    ]
  } else if (id === 'lowtide') {
    // The sheet: Secondary sky over a Deep sea, with the Primary sun on the horizon.
    parts = [
      <i key="a" style={{ position: 'absolute', left: '30%', top: '8%', width: '40%', height: '52%', background: t.secondary }} />,
      <i key="b" style={{ position: 'absolute', left: '30%', top: '60%', width: '40%', height: '32%', background: t.deep }} />,
      <i key="c" style={{ position: 'absolute', left: '44%', top: '48%', width: '12%', height: '12%', borderRadius: '50% 50% 0 0', background: t.primary }} />,
    ]
  } else if (id === 'bigtuesday') {
    // The logo slide: Primary, with a Deep pie and Tuesday's big Secondary slice.
    parts = [
      <i key="a" style={{ position: 'absolute', inset: 0, background: t.primary }} />,
      <i key="b" style={{ position: 'absolute', left: '26%', top: '22%', width: '48%', aspectRatio: '1', borderRadius: '50%', background: `conic-gradient(transparent 0 25.7deg, transparent 77deg, ${t.deep} 77deg 385deg)`, boxSizing: 'border-box' }} />,
      <i key="c" style={{ position: 'absolute', left: '18%', top: '8%', width: '68%', aspectRatio: '1', borderRadius: '50%', background: `conic-gradient(transparent 25.7deg, ${t.secondary} 25.7deg 77deg, transparent 77deg)` }} />,
    ]
  } else if (id === 'app') {
    parts = [
      <i key="a" style={bar(15, 12, 18, 45, t.primary)} />,
      <i key="b" style={bar(41, 12, 18, 75, t.secondary)} />,
      <i key="c" style={bar(67, 12, 18, 60, t.accent)} />,
    ]
  } else if (id === 'page') {
    parts = [
      <i key="a" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '42%', background: t.deep }} />,
      <i key="b" style={bar(60, 12, 30, 16, t.primary)} />,
    ]
  } else if (id === 'card') {
    parts = [
      <i key="a" style={{ position: 'absolute', left: '12%', top: '30%', width: '56%', height: '22%', background: t.deep }} />,
      <i key="b" style={{ position: 'absolute', left: '12%', top: '58%', width: '56%', height: '6%', background: t.accent }} />,
    ]
  }
  return (
    <span className="ps-key-art" aria-hidden="true" style={{ background: t.bg }}>
      {parts}
    </span>
  )
}
