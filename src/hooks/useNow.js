import { useCallback, useEffect, useRef } from 'react'

/** A function that answers with the newest `value`, for a handler that runs long after it was made. */
export default function useNow(value) {
  const ref = useRef(value)
  useEffect(() => { ref.current = value })
  return useCallback(() => ref.current, [])
}
