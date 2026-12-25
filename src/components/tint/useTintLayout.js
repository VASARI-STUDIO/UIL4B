import useMediaQuery from '../../hooks/useMediaQuery'

// em, so enlarged text gets the roomier layout rather than a cramped one.
export default function useTintLayout() {
  const wide = useMediaQuery('(min-width: 68.75em)')
  const mid = useMediaQuery('(min-width: 48em)')
  return wide ? 'desk' : mid ? 'tab' : 'phone'
}
