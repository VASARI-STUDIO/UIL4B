import { useEffect, useState } from 'react'
import { loadLikes, watchLikes } from '../utils/likes'

/** The liked ids under `key`, kept current. */
export default function useLikes(key) {
  const [likes, setLikes] = useState(() => loadLikes(key))
  useEffect(() => watchLikes(key, setLikes), [key])
  return likes
}

/**
 * The liked ids for a list that must not move under an open preview: while
 * `holdLikes(true)` stands, the set stays as it was, so unliking the open item
 * keeps it on screen. `holdLikes(false)` catches up.
 */
export function useHeldLikes(key) {
  const likes = useLikes(key)
  const [holding, holdLikes] = useState(false)
  const [held, setHeld] = useState(likes)
  if (!holding && held !== likes) setHeld(likes)
  return [holding ? held : likes, holdLikes]
}
