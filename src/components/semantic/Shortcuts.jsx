// The keys this page answers to, one action a row. A row with two ways lists both.
const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '')
const MOD = mac ? 'Cmd' : 'Ctrl'
const KEYS = [
  ['Undo', [MOD, 'Z']],
  ['Redo', [MOD, 'Shift', 'Z'], ...(mac ? [] : [['Ctrl', 'Y']])],
  ['Finish typing a colour', ['Enter']],
  ['Close a menu, window or editor', ['Esc']],
  ['Move through a menu', ['\u2191'], ['\u2193']],
  ['First or last in a menu', ['Home'], ['End']],
  ['Change the Preview screen', ['\u2190'], ['\u2192']],
]
const SPOKEN = { '\u2191': 'Up arrow', '\u2193': 'Down arrow', '\u2190': 'Left arrow', '\u2192': 'Right arrow' }

export default function Shortcuts() {
  return (
    <dl className="sc-keys">
      {KEYS.map(([what, ...ways]) => (
        <div key={what}>
          <dt>{what}</dt>
          <dd>{ways.map((keys, i) => (
            <span key={keys.join('+')}>{i > 0 && <span className="sc-keys-or">or</span>}{keys.map((k) => <kbd key={k} aria-label={SPOKEN[k]}>{k}</kbd>)}</span>
          ))}</dd>
        </div>
      ))}
    </dl>
  )
}
