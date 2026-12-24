import { useEffect, useMemo, useState } from 'react'
import { loadAuthSdk } from '../../utils/firebaseAccess'
import { requestKitPage } from '../../utils/exportThemeRequest'
import { documentDesign } from '../../utils/exportDocument'
import { kitPageFor } from '../../config/kitToolPages'

// The palette's page in a kit, drawn by the server. The wall and "This palette" both show it, so an answer is kept and a request
// already on its way is shared: the same picture is never asked for twice. Failures are not kept.

const drawn = new Map()
const asking = new Map()
const KEEP = 8

function ask(key, request) {
  if (drawn.has(key)) return Promise.resolve({ status: 'ok', html: drawn.get(key) })
  if (!asking.has(key)) {
    asking.set(key, requestKitPage(request, { loadAuth: loadAuthSdk }).then((answer) => {
      asking.delete(key)
      if (answer.status === 'ok') {
        drawn.set(key, answer.html)
        if (drawn.size > KEEP) drawn.delete(drawn.keys().next().value)
      }
      return answer
    }))
  }
  return asking.get(key)
}

/** `page` is the size key when it isn’t 16:9. `owner` names the account and plan the answer is for. Nothing is asked unless `allowed`. */
export default function useColourPage({ kit, allowed, design, name, owner, page }) {
  const [state, setState] = useState({ key: '', html: '' })
  const [failed, setFailed] = useState('')
  const [attempt, setAttempt] = useState(0)
  const json = useMemo(() => JSON.stringify(documentDesign(design)), [design])
  const key = `${owner}|${kit}|${page || ''}|${name}|${json}`
  useEffect(() => {
    if (!allowed) return undefined
    let live = true
    ask(key, { theme: kit, pageId: kitPageFor('palette', kit), design: JSON.parse(json), projectName: name, preview: true, page }).then((answer) => {
      if (!live) return
      if (answer.status === 'ok') { setState({ key, html: answer.html }); setFailed('') }
      else setFailed(key)
    })
    return () => { live = false }
  }, [allowed, kit, json, name, page, key, attempt])
  return {
    html: state.key === key ? state.html : drawn.get(key) || '',
    failed: failed === key,
    retry: () => { setFailed(''); setAttempt((n) => n + 1) },
  }
}
