import { useEffect, useState } from 'react'

// Is a phone's on-screen keyboard open: the visual viewport is much shorter than the layout viewport (judgement: 150px). Also gives the
// visible height, so the window can shrink to what is left above the keyboard.
export default function useKeyboardOpen(active) {
  const [s, setS] = useState({ open: false, height: 0 })
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null
    if (!active || !vv) return undefined
    const read = () => {
      const open = vv.height < window.innerHeight - 150
      setS((p) => (p.open === open && p.height === Math.round(vv.height) ? p : { open, height: Math.round(vv.height) }))
    }
    read()
    vv.addEventListener('resize', read)
    return () => vv.removeEventListener('resize', read)
  }, [active])
  return active ? s : { open: false, height: 0 }
}
