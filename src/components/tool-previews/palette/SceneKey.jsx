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
