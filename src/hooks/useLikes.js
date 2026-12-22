import { useEffect, useState } from 'react'
import { loadLikes, watchLikes } from '../utils/likes'

/** The liked ids under `key`, kept current. */
export default function useLikes(key) {
  const [likes, setLikes] = useState(() => loadLikes(key))
  useEffect(() => watchLikes(key, setLikes), [key])
  return likes
}
