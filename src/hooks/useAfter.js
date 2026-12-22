import { useEffect, useState } from 'react'

/** True once `on` has been true for `ms`, and false again as soon as it is not. */
export default function useAfter(on, ms) {
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (!on) return undefined
    const id = setTimeout(() => setLate(true), ms)
    return () => { clearTimeout(id); setLate(false) }
  }, [on, ms])
  return late
}
